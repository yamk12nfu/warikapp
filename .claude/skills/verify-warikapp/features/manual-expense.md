# 支出の手入力

`/expenses/new/manual` で店名・購入日・支払者・分類・品目(名前・金額・負担区分)を入れて登録する。登録後はホームの「支出」一覧に現れ、未精算差額に反映される。

## Sub-features

- `manual-open` ホームの `手入力` ボタンからフォームが開き、支払者が自分、購入日が今日、品目 1 行が初期表示される。
- `manual-save` 品目が 1 行以上あり、すべての行に品目名と 1 円以上の整数の金額が入り、各行の負担割合の合計が 100% なら `この支出を登録する` が有効になり(店名・名目は任意)、登録後 `/` に戻る。
- `manual-share` 品目ごとの負担区分(折半 / 自分 / 相手 / カスタム割合)で `立て替え額` が変わる。
- `manual-items` 品目の追加・削除ができる。
- `manual-validate` 金額 0 や品目名空は `role="alert"` のエラーになり登録できない。

## How to get to it (user POV)

- ホーム(`/`)の `手入力` リンク。
- `/expenses/new/receipt` の下部にある「手入力に切り替える」系のリンク(`/expenses/new/manual`)。
- URL 直打ち `http://localhost:3100/expenses/new/manual`。

## Driving it with playwright-cli

Preconditions:

- `$V login` 済みで `/` にいる(世帯あり)。
- `MARK="検証$(TZ=Asia/Tokyo date +%m%d%H%M%S)"` を決めてある。

- **フォームを開く。** `$V pw goto http://localhost:3100/expenses/new/manual`。5 秒後、見出し `支出を手入力`、`#store-name`(ラベル `店名・名目(任意)`)、`#purchased-at`(今日の日付)、`#paid-by`(自分が選択)、`#expense-category`、`品目名` と `金額` のテキストボックス、無効な `この支出を登録する` ボタンが snapshot に出る。`$V pw --raw snapshot > $E/01-form.yml`。
- **入力する。** `$V pw fill "#store-name" "$MARK ストア"` → `$V pw fill "getByLabel('品目名')" "$MARK 牛乳"` → `$V pw fill "getByLabel('金額')" "250"`。`合計` が `¥250`、`立て替え額` が `あなた → 検証パートナー ¥125`(折半)になり、登録ボタンが有効になる。`$V pw screenshot --filename=$E/02-filled.png`。
- **負担区分を変える(任意)。** `$V pw click "getByRole('button', { name: '負担区分: 折半' })"` で区分が循環し(折半 → 自分 → 相手 → …)、`立て替え額` が追従する。`カスタム割合を入力` ボタンで割合欄が出る。
- **登録する。** `$V pw click "getByRole('button', { name: 'この支出を登録する' })"`。5 秒後 `$V pw --raw eval "location.pathname"` が `"/"`。
- **一覧で確認。** `$V pw --raw snapshot > $E/03-home.yml` に `link "$MARK ストア … 検証エージェント(あなた)が支払い ¥250"` がある。`未精算差額` は登録前から立て替え額(折半なら ¥125)だけ自分の受け取り側へ動く(既定の世帯のように自分の受け取りが残っていれば ¥125 増え、自分の支払いが残っていれば ¥125 減って文言の向きが変わることもある。1 人の世帯では `¥0` / `貸し借りはありません` のまま。これは仕様)。差額は購入日の古い順に 200 件までしか集計しないので、ホームに `未精算の支出が多いため、古いN件ぶんの差額を表示しています` が出ているときは(N は古い 200 件のうち確定済みの件数なので、下書きが混じると 200 未満になる)差額が動かなくても失敗ではない(登録の確認は一覧と DB で行う)。`$V pw screenshot --filename=$E/04-home.png`。
- **DB 確認。** 支出の ID は画面の支出詳細の URL から取る(SKILL.md の証拠の基準 4): `$V pw click "getByRole('link', { name: /$MARK ストア/ })"`(同じマーカーの行が 2 つあると playwright が曖昧として失敗するので、そこで止まる)→ 3 秒後 `P=$($V pw --raw eval "location.pathname" | tr -d '"')` が `/expenses/<id>` の形であることを確かめ、`EID=${P#/expenses/}`。`npx convex data expenses --limit 50 --order desc --format jsonl | jq -c --arg id "$EID" 'select(._id == $id)' > .verify-run/expenses.jsonl` → `wc -l < .verify-run/expenses.jsonl` が `1` なら `cp .verify-run/expenses.jsonl $E/05-db-expenses.jsonl`。`--limit` は全世帯の新しい順なので、同じ dev デプロイメントで他の操作が続いていると対象行が外れうる。`0` なら成功扱いにせず、`--limit` を増やして取り直し、それでも `0` なら失敗として止める。行の `storeName` がマーカー付き店名、`items[0].price` と `totalAmount` が 250。
- **Proof。** `$E` に `marker.txt`(`$MARK`)と `README.txt`(feature `manual-save`、入口 = URL 直打ち)を書く。

## Gotchas

- 登録ボタンは品目名か金額が空の行が 1 行でもあると無効のまま(ボタンの上に `品目名と金額を入力すると登録できます` が出る)。金額が 1 円以上の整数でない行(`1.5` など)も無効で、`金額は1円以上の整数で入力してください` が出る。カスタム割合の合計が 100% でない行があっても無効(`負担割合の合計を100%にしてください`)。押せない場合は先に snapshot で `disabled` を確認する。
- ref 番号(`e75` など)は snapshot ごとに変わる。`getByLabel` / `getByRole` を使う。
- `npx convex data expenses` は世帯をまたいで全行を返す。画面の支出詳細の URL から取った ID で絞らないと、他世帯の行を証拠にしてしまうことがある。
- 購入日は JST の今日。日付境界(23:00〜翌 9:00 UTC)に走らせると日付の期待値がずれる。
- 1 人だけの世帯では未精算差額が常に `¥0`。既定の世帯はパートナー参加済みなので差額が動く。
- ホームの一覧は既定で `未精算のみ` フィルタ。精算済みにした支出を探すときは `表示する支出` グループの `すべて` を押す。
