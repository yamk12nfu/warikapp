# 用語

画面に出る言葉と、コード・DB の名前の対応。
言葉の定義(世帯・支出・品目・負担区分・立て替え額・未精算差額・精算・ドラフト)は [requirements.md §7 用語集](../requirements.md#7-用語集) にある。ここには、その対応と、用語集に無い言葉だけを書く。

すべて **現行**。2026-12-21 に main で確かめた。

## 世帯とメンバー

| 画面の言葉 | コード・DB | 要点 | 根拠 |
|---|---|---|---|
| 世帯 | `couples` テーブル | 名前を省略すると「わたしたち」。全データの区切り | [convex/schema.ts](../../convex/schema.ts) |
| メンバー | `members` テーブル | 1世帯2名まで(`MAX_MEMBERS`)。本人は Clerk の `tokenIdentifier` で引く | [convex/schema.ts](../../convex/schema.ts)、[convex/couples.ts](../../convex/couples.ts) |
| 退出 | `members.leftAt` | 世帯が残っている間は、退出したメンバーの行も残る。最後の1人が抜けると世帯ごと消える(`couples.purgeCouple`)。退出の条件は [architecture.md §3.4](../architecture.md#34-そのほかの流れ要点のみ) | [convex/schema.ts](../../convex/schema.ts)、[convex/couples.ts](../../convex/couples.ts) |
| 招待コード | `invitations` テーブル | 英数字8文字、発行から72時間有効。2人目が参加するとコードは使えなくなる | [convex/couples.ts](../../convex/couples.ts)(`INVITATION_CODE_LENGTH`、`INVITATION_TTL_MS`) |

## 支出

| 画面の言葉 | コード・DB | 要点 | 根拠 |
|---|---|---|---|
| 支出 | `expenses` テーブル | 品目は支出の行の中に配列で持つ(`items`) | [convex/schema.ts](../../convex/schema.ts) |
| 下書き / 未確定 | `expenses.status = "draft"` | 確定前の状態。画面では、レシートの読み取りに成功したときに下書きで保存される | [convex/schema.ts](../../convex/schema.ts)、[app/(app)/expenses/new/receipt/receipt-client.tsx](<../../app/(app)/expenses/new/receipt/receipt-client.tsx>) |
| 確定 | `expenses.status = "confirmed"` | | [convex/schema.ts](../../convex/schema.ts) |
| レシート / 手入力 | `expenses.source = "receipt"` / `"manual"` | 登録の入口を表す。レシート画面で読み取りをやめて手入力に切り替えた支出は、画像を付けたまま `receipt` になる。固定費から計上した支出は `manual` | [convex/schema.ts](../../convex/schema.ts)、[app/(app)/expenses/new/receipt/receipt-client.tsx](<../../app/(app)/expenses/new/receipt/receipt-client.tsx>)、[lib/fixed-cost.ts](../../lib/fixed-cost.ts) |
| 未精算 | `expenses.settlementId` が未設定 | 精算に入ると、その精算の ID が付く | [convex/schema.ts](../../convex/schema.ts)、[lib/settlement.ts](../../lib/settlement.ts)(`settlementStateOf`) |
| 削除 | `expenses.deletedAt` | 論理削除。画面から削除しても行は残る(世帯ごと消えるときは消える) | [convex/schema.ts](../../convex/schema.ts)、[convex/couples.ts](../../convex/couples.ts) |
| 分類 | `category` | 「食費」「日用品」「交通」「住居・光熱」「医療」「娯楽」「その他」の7つと、未設定を表す「未分類」。品目の分類が未設定なら支出の分類に従う | [lib/category.ts](../../lib/category.ts) |

## 精算

| 画面の言葉 | コード・DB | 要点 | 根拠 |
|---|---|---|---|
| 精算 | `settlements` テーブル | 支払う側(`fromMemberId`)、受け取る側(`toMemberId`)、金額、対象件数(`expenseCount`)を持つ | [convex/schema.ts](../../convex/schema.ts) |
| 確認待ち | `settlements.status = "pending"` | 世帯に1つまで | [convex/lib/settlementScope.ts](../../convex/lib/settlementScope.ts)(`findPendingSettlement`) |
| 完了 | `settlements.status = "completed"` | `status` が無い古い行も完了として扱う | [convex/lib/settlementScope.ts](../../convex/lib/settlementScope.ts)(`phaseOf`) |
| 取り下げる / 差し戻す | `settlements.release` | 確認待ちをやめ、対象を未精算に戻す。開始した人は「取り下げる」、相手は「差し戻す」 | [convex/settlements.ts](../../convex/settlements.ts) |
| 取り消す | `settlements.cancel` | 完了した精算を取り消す。条件は [architecture.md §3.1](../architecture.md#31-支出の登録--一覧--精算) | [convex/settlements.ts](../../convex/settlements.ts) |
| 次回の精算に回る | `collectUnsettled` の `truncated` | 対象の上限を超えた分。[精算の対象と上限件数](settlement-scope.md) | [convex/settlements.ts](../../convex/settlements.ts) |
| お知らせ | `notices` テーブル | 種類は `settlementRejected`(差し戻し)と `settlementCancelled`(取り消し)の2つ | [convex/schema.ts](../../convex/schema.ts) |

## 固定費・月次・予算

| 画面の言葉 | コード・DB | 要点 | 根拠 |
|---|---|---|---|
| 固定費 | `fixedCosts` テーブル | 毎月の支出のひな形。開始月は `startMonth` | [convex/schema.ts](../../convex/schema.ts) |
| 計上 | `expenses.fixedCost = { id, month }` | ひな形から作った支出には、ひな形の ID と対象月が付く。論理削除した行も「その月は計上済み」の印に使うので、消した月は作り直さない | [convex/schema.ts](../../convex/schema.ts)(`by_fixedCost_id_and_fixedCost_month` のコメント) |
| 停止 | `fixedCosts.stoppedAt` / `stoppedReason` | 止めた理由は `user`(利用者が止めた)か `memberLeft`(支払う人か負担する人が退出した)の2つ | [convex/schema.ts](../../convex/schema.ts)、[convex/fixedCosts.ts](../../convex/fixedCosts.ts) |
| 月次 / 家計簿 | `monthBook`、画面は `/months` | 選んだ月を含む直近6か月(`MONTH_BOOK_WINDOW`)を扱う。1か月の上限は [精算の対象と上限件数](settlement-scope.md#月次の上限) | [lib/month-book.ts](../../lib/month-book.ts)、[convex/monthBook.ts](../../convex/monthBook.ts) |
| 予算 | `budgets` テーブル | 月(`YYYY-MM`)ごとに持つ。その月以前の行を新しい順に最大500件読み、その中で月全体と分類ごとに一番新しい設定を使う。分類が未設定の行は月全体の予算。0円は解除 | [convex/schema.ts](../../convex/schema.ts)、[convex/budgets.ts](../../convex/budgets.ts)、[lib/budget.ts](../../lib/budget.ts) |
