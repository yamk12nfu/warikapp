import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { STORED_CATEGORY_IDS } from "../lib/category";

const storedCategoryLiterals = STORED_CATEGORY_IDS.map((id) => v.literal(id));
const [firstCategory, secondCategory, ...restCategories] =
  storedCategoryLiterals;
if (firstCategory === undefined || secondCategory === undefined) {
  throw new Error("STORED_CATEGORY_IDS must contain at least two ids");
}
export const storedCategoryValidator = v.union(
  firstCategory,
  secondCategory,
  ...restCategories,
);

// 負担割合: 2名で合計100%になること(検証はアプリ層で行う)
export const shareValidator = v.object({
  memberId: v.id("members"),
  ratioPercent: v.number(), // 0〜100の整数
});

// 品目。常に支出単位で読み書きするため expenses ドキュメントに内包する。
// レシート1枚ぶん(高々数十件)の有界な配列なので1MB上限に対して十分小さい。
// expenses.save の引数バリデータとしても再利用する(定義を1箇所に保つ)。
export const itemValidator = v.object({
  name: v.string(), // 1〜50文字
  price: v.number(), // 税込・円・整数(1〜9,999,999)
  quantity: v.number(), // 1〜999の整数
  category: v.optional(storedCategoryValidator), // 未設定なら支出の分類を継承
  shares: v.array(shareValidator),
});

export default defineSchema({
  couples: defineTable({
    name: v.string(), // 省略時「わたしたち」
    settlementReminderSentAt: v.optional(v.number()), // 前回の精算リマインダー送信日時(エポックms)
  }),

  members: defineTable({
    coupleId: v.id("couples"),
    // 認証プロバイダ発行の安定ID(identity.tokenIdentifier)
    tokenIdentifier: v.optional(v.string()),
    displayName: v.string(), // 1〜20文字
    leftAt: v.optional(v.number()),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_coupleId", ["coupleId"])
    .index("by_coupleId_and_leftAt", ["coupleId", "leftAt"]),

  fixedCosts: defineTable({
    coupleId: v.id("couples"),
    name: v.string(),
    amount: v.number(),
    paidBy: v.id("members"),
    shares: v.array(shareValidator),
    category: v.optional(storedCategoryValidator),
    startMonth: v.string(),
    stoppedAt: v.optional(v.number()),
    stoppedReason: v.optional(
      v.union(v.literal("user"), v.literal("memberLeft")),
    ),
  })
    .index("by_coupleId_and_stoppedAt", ["coupleId", "stoppedAt"])
    .index("by_stoppedAt", ["stoppedAt"]),

  budgets: defineTable({
    coupleId: v.id("couples"),
    month: v.string(), // YYYY-MM。以降の月に引き継ぐ
    category: v.optional(storedCategoryValidator), // 未設定は月全体の予算
    amount: v.number(), // 整数円 0〜99,999,999。0 は解除
  }).index("by_coupleId_and_month", ["coupleId", "month"]),

  invitations: defineTable({
    coupleId: v.id("couples"),
    code: v.string(), // 8文字英数字
    expiresAt: v.number(), // 発行から72時間(エポックms)
    usedAt: v.optional(v.number()),
  })
    .index("by_code", ["code"])
    // 設定画面での有効なコードの表示・再発行時の旧コード削除に使う
    .index("by_coupleId", ["coupleId"]),

  expenses: defineTable({
    coupleId: v.id("couples"),
    paidBy: v.id("members"),
    storeName: v.optional(v.string()),
    purchasedAt: v.string(), // "YYYY-MM-DD"
    totalAmount: v.number(), // 品目合計から算出して保存
    category: v.optional(storedCategoryValidator),
    items: v.array(itemValidator), // 1件以上
    imageStorageId: v.optional(v.id("_storage")), // レシート画像。手入力は未設定
    source: v.union(v.literal("receipt"), v.literal("manual")),
    status: v.union(v.literal("draft"), v.literal("confirmed")),
    settlementId: v.optional(v.id("settlements")), // 未設定なら未精算
    deletedAt: v.optional(v.number()), // 論理削除
    fixedCost: v.optional(
      v.object({ id: v.id("fixedCosts"), month: v.string() }),
    ),
  })
    // 「すべて」表示用: 世帯内を購入日順に読む
    .index("by_coupleId_and_purchasedAt", ["coupleId", "purchasedAt"])
    // 「未精算のみ」(デフォルト表示)と精算対象の収集用。
    // deletedAt もインデックスに含める: 論理削除された支出は settlementId が
    // 未設定のまま永久にこの範囲に残るため、.filter() で落とす作りだと
    // 削除が積み上がるほど走査行数が増えていく(取得件数は有界でも走査は有界でない)
    .index("by_coupleId_and_settlementId_and_deletedAt_and_purchasedAt", [
      "coupleId",
      "settlementId",
      "deletedAt",
      "purchasedAt",
    ])
    // MCP(convex/mcp.ts)の "all" 一覧・月次サマリー用。
    // 論理削除の除外 + 購入日範囲の両方をインデックス範囲で表現するために追加した。
    // 上の by_coupleId_and_purchasedAt だけだと deletedAt を .filter() で
    // 落とすしかなく、削除が積み上がるほど走査行数が増えていく(取得件数は
    // 有界でも走査は有界でない)。理屈は settlementId 版のインデックスと同じ
    .index("by_coupleId_and_deletedAt_and_purchasedAt", [
      "coupleId",
      "deletedAt",
      "purchasedAt",
    ])
    // 退出ブロッカー(下書きが1件でも残っているか)の1行判定と、ホームの「未確定のみ」一覧用
    .index("by_coupleId_and_status_and_deletedAt_and_purchasedAt", [
      "coupleId",
      "status",
      "deletedAt",
      "purchasedAt",
    ])
    // 固定費テンプレート×対象月で1行を引く。deletedAt は含めない:
    // 削除した月を再計上しないよう、論理削除済みの行も「計上済みの印」として使う
    .index("by_fixedCost_id_and_fixedCost_month", [
      "fixedCost.id",
      "fixedCost.month",
    ]),

  settlements: defineTable({
    coupleId: v.id("couples"),
    fromMemberId: v.id("members"), // 支払う側
    toMemberId: v.id("members"), // 受け取る側
    amount: v.number(),
    memo: v.optional(v.string()), // 100文字以内
    settledBy: v.id("members"),
    // 精算履歴(S-008)に出す対象支出数。行を数えるためだけに expenses を全件
    // 読み直すのを避けるため、精算実行時に確定した件数をここに持たせる。
    // 精算済み支出は編集・削除ができず、取り消しは精算ごと消すので値はずれない
    expenseCount: v.number(),
    status: v.optional(v.union(v.literal("pending"), v.literal("completed"))),
    confirmedBy: v.optional(v.id("members")),
    confirmedAt: v.optional(v.number()),
  })
    .index("by_coupleId", ["coupleId"])
    .index("by_coupleId_and_status", ["coupleId", "status"]),

  notices: defineTable({
    coupleId: v.id("couples"),
    recipientId: v.id("members"),
    actorId: v.id("members"),
    kind: v.union(
      v.literal("settlementRejected"),
      v.literal("settlementCancelled"),
    ),
    amount: v.number(),
    expenseCount: v.number(),
  })
    .index("by_recipientId", ["recipientId"])
    .index("by_coupleId", ["coupleId"]),

  pushSubscriptions: defineTable({
    coupleId: v.id("couples"),
    memberId: v.id("members"),
    endpoint: v.string(),
    keys: v.object({ p256dh: v.string(), auth: v.string() }),
  })
    .index("by_endpoint", ["endpoint"])
    .index("by_memberId", ["memberId"])
    .index("by_coupleId", ["coupleId"]),

  // アップロードした画像の世帯帰属台帳(Phase 8)。
  // Convexのstorage IDはURLを知っていれば誰でも指定できてしまうため、
  // 「このstorageIdはどの世帯がアップロードしたか」をここに記録し、
  // receipts.parse / expenses.save で自世帯のものかを検証する。
  uploads: defineTable({
    coupleId: v.id("couples"),
    storageId: v.id("_storage"),
    uploadedBy: v.id("members"),
    // この画像を使っている支出。未設定なら「どの支出からも参照されていない」ので
    // 撮り直しのときに破棄してよい(uploads.discard)。
    // 時刻ではなく参照元のIDを持つのは、支出の画像が差し替わったときに
    // 「その支出のものだった画像」だけを安全に消せるようにするため
    usedByExpenseId: v.optional(v.id("expenses")),
  })
    .index("by_storageId", ["storageId"])
    .index("by_coupleId", ["coupleId"])
    // 未使用画像の掃除で _creationTime まで範囲指定し、.filter() の全走査を避ける
    .index("by_usedByExpenseId", ["usedByExpenseId"]),
});

// レート制限(要件: AI読み取り30回/時/世帯、アップロードURL発行60回/時/世帯)は
// @convex-dev/rate-limiter コンポーネントが自前のテーブルで持つため、
// ここにはテーブルを置かない。経緯は convex/rateLimits.ts のコメントを参照。
