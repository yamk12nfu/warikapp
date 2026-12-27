# warikapp 全体図(現状)

今の warikapp が「何でできていて」「どうつながり」「主な操作がどう流れるか」を1か所で見るための図。
仕様の正本は [requirements.md](requirements.md)、MCP の設計は [mcp-server-plan.md](mcp-server-plan.md)、本番構成の手順は [deployment.md](deployment.md)。
ここに書くのは **main にすでにある実装だけ**。構想中のものは末尾の「未実装の構想」に分けて置く。
用語・設計判断の理由・開発で得た知見は [製品 Wiki](wiki/index.md) にある。

> [requirements.md §6.3](requirements.md) のシステム構成図は MVP 設計時のもので、リモート MCP サーバー・Web Push・定期処理・CSV 出力などは載っていない。今の全体像はこの文書を見る。

## 1. 部品とつながり

```mermaid
flowchart TB
    subgraph Device["利用者の端末"]
        Browser["ブラウザ / PWA<br/>app/(app)/ の画面"]
        SW["Service Worker<br/>public/sw.js"]
    end

    Claude["claude.ai などの<br/>MCP クライアント"]

    subgraph Vercel["Vercel: Next.js 16"]
        Proxy["Proxy<br/>proxy.ts"]
        Pages["画面<br/>app/(app)/ ・ app/login/"]
        Action["Server Action: アカウント削除<br/>app/(app)/settings/actions.ts"]
        MCPRoute["MCP エンドポイント /mcp<br/>app/mcp/route.ts ・ lib/mcp/"]
        WellKnown["OAuth メタデータ<br/>app/.well-known/"]
    end

    subgraph ClerkBox["Clerk"]
        ClerkAuth["ログイン: Google OAuth<br/>Convex 用 JWT を発行"]
        ClerkOAuth["MCP 用の OAuth 認可サーバー"]
    end

    subgraph ConvexBox["Convex"]
        Public["公開関数 query / mutation / action<br/>convex/*.ts"]
        Http["HTTP action /mcp/*<br/>convex/http.ts → convex/mcp.ts"]
        NodeAct["Node action<br/>receipts.parse ・ pushSend"]
        Sched["定期処理<br/>convex/crons.ts"]
        RL["レート制限<br/>@convex-dev/rate-limiter"]
        DB[("DB<br/>convex/schema.ts")]
        Files[("File Storage<br/>レシート画像")]
    end

    AI["Gemini API 既定<br/>Claude API に切替可"]
    PushSvc["ブラウザの Web Push サービス"]

    Browser -->|ページ要求| Proxy --> Pages
    Browser -->|サインイン| ClerkAuth
    Browser <-->|JWT 付きの購読と関数呼び出し| Public
    Browser -->|receipts.parse を直接呼ぶ| NodeAct
    Browser <-->|画像のアップロードと表示| Files
    Browser -->|通知の購読: 設定画面| PushSvc
    Pages --> Action
    Action -->|leaveCouple| Public
    Action -->|ユーザー削除| ClerkAuth
    Public -->|JWT 検証| ClerkAuth
    Public --> DB
    Public --> Files
    Public --> RL
    Public -->|確認待ちのとき通知を予約| NodeAct
    Sched -->|固定費の計上と台帳の掃除| DB
    Sched -->|未使用画像の削除| Files
    NodeAct -->|画像を読む| Files
    NodeAct -->|レシート画像| AI
    Sched -->|週次の判定で通知を予約| NodeAct
    NodeAct -->|VAPID で送信| PushSvc
    SW <-->|通知を受け取る| PushSvc

    Claude -->|メタデータ取得| WellKnown
    Claude -->|ログインと同意| ClerkOAuth
    Claude -->|Bearer: OAuth トークン| MCPRoute
    MCPRoute -->|トークン検証| ClerkOAuth
    MCPRoute -->|内部シークレット + userId| Http
    Http --> RL
    Http -->|読み取りのみ| DB
```

| 箱 | 中身 | 主なファイル |
|---|---|---|
| ブラウザ / PWA | スマホ向けの画面。Convex の購読で即時に反映される | `app/(app)/`、`components/`、`components/ConvexClientProvider.tsx`、`app/manifest.ts` |
| Service Worker | 届いた精算の通知(確認依頼と、精算をうながす通知)を表示し、タップで画面を開く。購読そのものは設定画面がブラウザの Push API で行い、`push.subscribe` で Convex に保存する | `public/sw.js`、`components/ServiceWorkerRegistration.tsx`、`components/PushNotificationSettings.tsx` |
| Proxy | ページ要求(画像・manifest・`sw.js` などの静的ファイルは対象外)のうち、`/login` 配下と MCP 用の3パス以外は、未ログインなら `/login` へ戻す | `proxy.ts`(加えて各ページの `lib/server-auth.ts`) |
| Server Action | アカウント削除。世帯からの退出を Convex で行ってから Clerk のユーザーを消す | `app/(app)/settings/actions.ts` |
| MCP エンドポイント | 読み取り専用のツール4つ(未精算差額・支出一覧・月次集計・品目内訳)。Origin(付いている場合)と OAuth トークン(`profile` スコープ必須)を検証し、Convex の内部 API を呼ぶ | `app/mcp/route.ts`、`lib/mcp/`(`client.ts`、`tools/`) |
| OAuth メタデータ | MCP クライアントが認可サーバー(Clerk)を見つけるための公開情報 | `app/.well-known/oauth-protected-resource/mcp/`、`app/.well-known/oauth-authorization-server/` |
| Clerk | 画面のログイン(Google)と、MCP 用の OAuth。Convex は Clerk の JWT を検証する | `convex/auth.config.ts`、`lib/authorized-parties.ts` |
| 公開関数 | 世帯のデータを扱う関数は冒頭の `requireMember` で本人と世帯メンバーかを確かめる。例外は、未ログイン・未所属なら null、所属済みなら本人のメンバーID・世帯ID・表示名だけを返す `couples.currentMember` と、世帯の作成・参加・退出(ログインだけを確かめ、それぞれ個別の条件を見る) | `convex/couples.ts`、`expenses.ts`、`uploads.ts`、`receipts.ts`、`fixedCosts.ts`、`settlements.ts`、`monthBook.ts`、`budgets.ts`、`notices.ts`、`push.ts`、`export.ts`、`convex/lib/auth.ts` |
| HTTP action /mcp/* | Next.js からだけ呼ばれる内部 API。共有シークレットを確かめ、userId からメンバーと世帯を引き、メンバー単位のレート制限を掛けてから読む | `convex/http.ts`、`convex/mcp.ts` |
| Node action | `receipts.parse`(画面から直接呼ぶ公開 action。File Storage の画像を読んで AI に送る)と `pushSend`(scheduler で予約される内部 action。精算開始時の `settlementRequested` と、定期処理からの `settlementReminder`) | `convex/receipts.ts`、`convex/ai/`、`convex/pushSend.ts` |
| 定期処理 | 固定費の当月分の計上(毎日 00:05 JST)。アップロード台帳に登録済みで支出に使われないまま24時間を過ぎた画像の削除(毎日 03:30 JST、File Storage の実体と台帳の行を消す)。精算をうながす通知の判定(毎週日曜 20:00 JST、条件は [精算をうながす通知](wiki/settlement-reminder.md)) | `convex/crons.ts`、`convex/settlementReminders.ts` |
| レート制限 | AI 読み取り 30回/時/世帯、アップロード URL 発行 60回/時/世帯(いずれも固定窓)。MCP はメンバーごとのトークンバケットで 120回/時 補充、一度に最大20回 | `convex/rateLimits.ts`、`convex/convex.config.ts` |
| DB | 世帯・メンバー・招待・支出・固定費・予算・精算・お知らせ・プッシュ購読・アップロード台帳 | `convex/schema.ts` |

デプロイ: Vercel が main のコミットだけをビルドし、ビルドの中で `npx convex deploy` が Convex の関数も一緒に出す(`vercel.json`)。

## 2. 主な機能

| 機能 | 画面 | Convex の関数 | 主なファイル |
|---|---|---|---|
| ログイン | `/login` | — | `app/login/[[...rest]]/page.tsx`、`proxy.ts` |
| 世帯の作成・招待コードで参加 | `/setup` | `couples.createCouple` / `joinCouple` / `currentMember` / `household` | `app/(app)/setup/`、`components/InviteCodeCard.tsx` |
| 表示名・招待コード再発行・退出・アカウント削除 | `/settings` | `couples.updateDisplayName` / `reissueInvitation` / `leaveCouple` | `app/(app)/settings/`、`convex/lib/leave.ts` |
| 支出の手入力 | `/expenses/new/manual` | `expenses.save` | `app/(app)/expenses/new/manual/`、`components/ExpenseEditor.tsx` |
| レシートからの登録 | `/expenses/new/receipt` | `uploads.generateUploadUrl` / `registerUpload` / `discard`、`receipts.parse`、`expenses.suggestReceiptItemShares` / `save` | `app/(app)/expenses/new/receipt/`、`convex/ai/`、`lib/image.ts`、`lib/receipt.ts` |
| 支出の一覧(未精算 / 未確定 / すべて)と未精算差額 | `/` | `expenses.list`、`settlements.currentBalance`、`notices.mine` / `dismiss` | `app/(app)/home-client.tsx`、`lib/home-filter.ts` |
| 支出の詳細・編集・分類変更・削除 | `/expenses/[id]`、`/expenses/[id]/edit` | `expenses.get` / `getImageUrl` / `save` / `setCategory` / `remove` | `app/(app)/expenses/[id]/` |
| 固定費(登録・編集・停止・再開・当月分の計上) | `/fixed-costs`、`/fixed-costs/new`、`/fixed-costs/[id]` | `fixedCosts.list` / `get` / `save` / `stop` / `resume` / `postThisMonth`、定期処理 `postCurrentMonth` | `app/(app)/fixed-costs/`、`components/FixedCostEditor.tsx`、`lib/fixed-cost.ts` |
| 月次の家計簿(合計・二人の支払と負担・分類別・予算・直近6か月の負担の推移) | `/months`、`/months/[YYYY-MM]` | `monthBook.month` / `categoryItems`、`budgets.forMonth` / `setForMonth` | `app/(app)/months/`、`lib/use-month-book.ts`、`lib/month-book.ts`、`lib/budget.ts` |
| 精算(開始・確認・取り下げ・差し戻し) | `/settlement` | `settlements.current` / `start` / `confirm` / `release` | `app/(app)/settlement/`、`lib/settlement.ts`、`convex/lib/settlementScope.ts` |
| 精算履歴・内訳・直近の取り消し | `/settlements`、`/settlements/[id]` | `settlements.list` / `detail` / `cancel` | `app/(app)/settlements/` |
| 精算の通知(確認依頼と、精算をうながす通知) | `/settings` で ON/OFF(スイッチは1つ) | `push.vapidPublicKey` / `subscribe` / `unsubscribe` / `isSubscribed`、`pushSend.settlementRequested` / `settlementReminder`、`settlementReminders.sweep` / `remindCouple` | `components/PushNotificationSettings.tsx`、`convex/push.ts`、`convex/pushSend.ts`、`convex/settlementReminders.ts`、`lib/push.ts` |
| CSV 出力(支出と精算履歴) | `/settings` | `export.csv` | `components/CsvExport.tsx`、`convex/export.ts`、`lib/csv.ts` |
| Claude から読む(MCP) | `/mcp` | HTTP `/mcp/balance` ・ `/mcp/expenses` ・ `/mcp/summary` ・ `/mcp/expense` | `app/mcp/route.ts`、`lib/mcp/`、`convex/http.ts`、`convex/mcp.ts` |

画面のつながり: ヘッダーのメニュー(`components/AppHeader.tsx`)から ホーム・月次・固定費・精算・精算履歴・設定 へ移る。ヘッダーの「+」はレシート登録を開く。

## 3. 主な流れ

### 3.1 支出の登録 → 一覧 → 精算

手入力で登録し、ホームの一覧と未精算差額に反映され、片方が精算を始めてもう片方が確認すると完了する。

```mermaid
sequenceDiagram
    actor A as メンバーA
    participant UI as 画面
    participant CV as Convex 関数
    participant DB as Convex DB
    participant P as Web Push
    actor B as メンバーB

    A->>UI: /expenses/new/manual で品目・金額・負担区分を入力
    UI->>CV: expenses.save(status: confirmed)
    CV->>DB: expenses に1行追加(未精算)
    UI->>A: ホーム / へ戻る
    CV-->>UI: expenses.list と settlements.currentBalance の購読が更新
    Note over UI: 一覧に支出、上部に未精算差額

    A->>UI: /settlement で「精算する」
    UI->>CV: settlements.start
    CV->>DB: settlements を status: pending で追加し、対象の支出に settlementId を付ける
    CV->>P: scheduler → pushSend.settlementRequested
    P-->>B: 確認依頼の通知(購読している場合)
    Note over UI: 双方のホームに「確認待ち」

    B->>UI: /settlement で内容を見て「確認して完了」
    UI->>CV: settlements.confirm
    CV->>DB: status: completed
    UI->>B: /settlements(精算履歴)へ
```

- 1回の精算の対象は、未精算の支出のうち購入日の古い順に最大200件。残りは次回に回る(ホームと精算画面に注意が出る)。
- 相手がまだ参加していない場合や、対象の200件の中に下書きがある場合は、精算を始められない。
- 差額が0円なら確認待ちを経ずにその場で完了する。
- 精算に入った支出(確認待ち・完了)は、金額・品目の編集と削除ができない。分類だけは `expenses.setCategory` で直せる。
- 確認待ちの間、開始した人は「取り下げる」、相手は「差し戻す」を選べる(`settlements.release`)。精算の行を消して対象の支出を未精算に戻す。差し戻しのときは開始した人のホームにお知らせ(`notices`)が出る。
- 精算履歴から取り消せる(`settlements.cancel`)のは、世帯の最新の精算が完了済みで、相手がまだ世帯にいるときだけ。確認待ちの精算がある間は、その前の完了分も取り消せない。取り消すと支出は未精算に戻り、相手にお知らせが出る。

### 3.2 レシートからの登録

```mermaid
sequenceDiagram
    actor U as メンバー
    participant UI as 画面 /expenses/new/receipt
    participant CV as Convex 関数
    participant FS as File Storage
    participant AI as Gemini / Claude

    U->>UI: 撮影または画像を選ぶ(端末で縮小・JPEG 化)
    UI->>CV: uploads.generateUploadUrl(レート制限)
    UI->>FS: 画像をアップロード
    UI->>CV: uploads.registerUpload(画像を世帯に紐付け)
    UI->>CV: receipts.parse(公開の Node action、レート制限)
    CV->>FS: 画像を読む
    CV->>AI: 画像を送って店名・日付・品目を抽出
    AI-->>CV: 構造化した結果
    CV->>CV: 結果を整え、合計との差額(税・値引き)を品目に按分
    UI->>CV: expenses.suggestReceiptItemShares(過去の仕分けから負担区分を提案)
    UI->>CV: expenses.save(status: draft)
    U->>UI: 品目ごとに 自分 / 相手 / 折半 などを確認・修正
    UI->>CV: expenses.save(status: confirmed)
```

- 読み取りに成功すると、確定前でも下書きとして保存される。途中で離れても、ホームの「未確定のみ」から開いて `/expenses/[id]/edit` で確定できる。
- 読み取りに失敗したら同じ画面で手入力に切り替えられる。この場合は確定するまで保存されない。
- 撮り直した画像は `uploads.discard` で捨てる(支出に使われている画像は消さない)。台帳に登録済みで支出に使われないまま24時間を過ぎた画像は、定期処理(`uploads.purgeOrphans`)が消す。

### 3.3 Claude から読む(MCP)

```mermaid
sequenceDiagram
    participant C as claude.ai などの MCP クライアント
    participant N as Next.js /mcp
    participant K as Clerk
    participant X as Convex HTTP action /mcp/*
    participant DB as Convex DB

    Note over C,K: 初回だけ: .well-known でメタデータを取得し、Google でログインして同意
    C->>N: ツール呼び出し(Bearer: Clerk の OAuth トークン)
    N->>N: Origin を確認(付いている場合は許可リストと照合)
    N->>K: OAuth トークンを検証
    K-->>N: userId とスコープ
    N->>N: profile スコープを確認
    N->>X: 内部シークレット + userId で GET
    X->>X: シークレット照合
    X->>DB: userId → メンバー → 世帯を引き、メンバー単位のレート制限
    X->>DB: その世帯の範囲だけ読む
    X-->>N: JSON
    N-->>C: ツールの結果
```

- ツールは読み取りだけ。Clerk のトークンは Next.js で止め、Convex には渡さない。詳しくは [mcp-server-plan.md](mcp-server-plan.md)。

### 3.4 そのほかの流れ(要点のみ)

- **世帯**: 最初のログインで `/setup` に入り、世帯を作るか招待コードで参加する。1世帯2人まで。
- **月次の家計簿**: 選んだ月を含む直近6か月を1か月ずつ購読して推移を描く。1か月の支出が200件を超えると、その月は集計しない(推移では「—」、その月を開くと上限の案内が出る)。
- **退出**: 確認待ちの精算があると退出できない。パートナーがいる間は、下書きや未精算の支出が残っていると退出できない。最後の1人が抜けると世帯のデータは消える(`couples.purgeCouple`)。
- **固定費**: 登録したテンプレートから、毎月1日付けの支出を作る。開始月は今月か来月を選ぶ。当月分は、登録・編集の保存時、再開時、一覧画面の手動計上、毎日の定期処理のどれかで計上され、同じ月は二重に作らない。支払う人か負担する人が退出したテンプレートは、次の計上のときに自動で止まる。計上した支出は通常の支出と同じく一覧・精算の対象になる。

## 4. 未実装の構想(今の実装には含まれない)

以下は issue にある構想で、**上の図には入っていない**。親 issue は [#111](https://github.com/yamk12nfu/warikapp/issues/111)。

| issue | 内容 |
|---|---|
| [#112](https://github.com/yamk12nfu/warikapp/issues/112) | 仕分けの「いつものルール」(世帯の既定負担割合・ピン留め・慎重な前回提案) |
| [#113](https://github.com/yamk12nfu/warikapp/issues/113) | 品目に「これ違うかも・相手に確認したい」を付ける |
| [#114](https://github.com/yamk12nfu/warikapp/issues/114) | 同じレシート・支出の二重登録を警告する |
| [#115](https://github.com/yamk12nfu/warikapp/issues/115) | 固定費の計上日指定と、変動額(電気・ガス)の実額入力待ち |
| [#116](https://github.com/yamk12nfu/warikapp/issues/116) | レシートの軽減税率按分と、読み取り額→保存額の検算根拠(合計との差額を品目の金額比で按分する処理は実装済み。税率ごとの按分と検算根拠の表示が構想) |
| [#117](https://github.com/yamk12nfu/warikapp/issues/117) | 精算の差し戻しに一言理由を付ける |
| [#118](https://github.com/yamk12nfu/warikapp/issues/118) | 支出を「今回の精算から外す」 |
| [#119](https://github.com/yamk12nfu/warikapp/issues/119) | 月次に「記録した件数」を出す |
| [#120](https://github.com/yamk12nfu/warikapp/issues/120) | 返品・返金を次回精算で相殺する |
| [#121](https://github.com/yamk12nfu/warikapp/issues/121) | レシート品目の分類を履歴・AI で自動提案する |
| [#123](https://github.com/yamk12nfu/warikapp/issues/123) | 支出の検索と「前回いつ買った?」表示 |
| [#124](https://github.com/yamk12nfu/warikapp/issues/124) | MCP から下書き支出を登録するツール |
