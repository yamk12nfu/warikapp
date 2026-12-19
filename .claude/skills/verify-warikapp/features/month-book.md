# 月別サマリー

`/months` は今月の `/months/<YYYY-MM>` にリダイレクトする。月の画面は、見出しの左右に `前の月` / `次の月`、`この月の合計`(予算との比較、未精算額、自分と相手の `支払` / `負担`)、`分類` ごとの内訳(押すと品目の一覧が開く)、`予算を編集`、直近 6 か月の `負担の推移` を表示する。MCP の `monthly_summary` と同じ集計。

## Sub-features

- `month-redirect` `/months` が JST の今月に飛ぶ。
- `month-totals` `この月の合計` に月内の確定済み支出の合計、予算があれば `予算 ¥N(P%)` と `残り` / `超過`、未精算があれば `未精算 ¥N`、メンバーごとの `支払` / `負担` が出る。
- `month-categories` `分類` に、支出か予算のある分類と `未分類` がボタンで並ぶ。押すと(`aria-expanded`)その分類の品目一覧が開き、各行が支出詳細へのリンクになる。
- `month-expense-link` 開いた品目一覧の行(`<支出名> <品目名> ¥N`)から `/expenses/<id>` に入れる。月の画面に支出の一覧そのものは無い。
- `month-budget` `予算を編集` で `月全体` と分類ごとの予算を入れて `保存`(空欄はその月から予算なし)。`予算を保存しました` が `status` に数秒出る。
- `month-nav` `前の月` / `次の月` リンクで月が動く。今月は `次の月` がリンクではなく文字だけ(未来には進めない)。支出も分類別の予算も無い月は `確定した支出はありません`(分類別の予算がある月は、支出が無くても `食費 ¥0 予算 …` のように分類が並ぶ)。
- `month-trend` `負担の推移` に表示中の月までの 6 か月の自分・相手の負担が並び、表示中の月以外はその月へのリンク。

## How to get to it (user POV)

- ヘッダーのメニュー(`メニューを開く`)から「月次」。
- URL 直打ち `http://localhost:3100/months`、`http://localhost:3100/months/2026-09`。
- 月の画面の `前の月` / `次の月`、`負担の推移` の月リンク。

## Driving it with playwright-cli

Preconditions:

- `$V login` 済み。今月にマーカー付きの確定済み支出が 1 件以上ある(manual-expense.md)。

- **リダイレクト。** `$V pw goto http://localhost:3100/months`。5 秒後 `$V pw --raw eval "location.pathname"` が `"/months/$(TZ=Asia/Tokyo date +%Y-%m)"`。
- **合計。** 見出しが `2026年12月` のような月ラベル、`heading "この月の合計"` の次の段落が今月の確定済み支出の合計(照合は Proof の手順)。今月は `次の月` が `link` ではなく文字だけ。`$V pw --raw snapshot > $E/01-month.yml`。
- **分類と支出へのリンク。** マーカー付き支出は分類を付けていなければ `未分類` に入る。`$V pw click "getByRole('button', { name: /^未分類/ })"` → 2 秒後の snapshot に `link "$MARK ストア $MARK 牛乳 ¥250"` が出る。`$V pw click "getByRole('link', { name: /^$MARK/ })"` で `/expenses/<id>` に入る。`P=$($V pw --raw eval "location.pathname" | tr -d '"')`、`EID=${P#/expenses/}` を控える(Proof で世帯を決めるのに使う)。
- **分類の反映。** expense-detail.md の「分類を変える」を行う(支出詳細の画面に留まる)。`$V pw goto http://localhost:3100/months` で月の画面に戻ると、金額が該当分類のボタンに移っている。
- **予算(任意)。** `$V pw click "getByRole('button', { name: '予算を編集' })"` で `月全体` と分類名(`食費` など)のテキストボックス、`保存` / `キャンセル` が出る。値を入れて `保存` すると、`status` に `予算を保存しました` が数秒だけ出て(保存直後に snapshot する)、`この月の合計` の下に `予算 ¥N(P%)` が出る。予算は世帯で共有され「その月から」効くので、検証で変えたら元の値に戻す(見るだけなら `キャンセル`)。
- **前後の月。** `$V pw click "getByRole('link', { name: '前の月' })"`。URL の月が 1 つ減り、見出しも変わる。前月では `次の月` がリンクになり、押すと戻る。支出も分類別の予算も無い月(例: `/months/2026-07`)は `確定した支出はありません`。
- **Proof。** `E=$($V evidence month-book)` に、今月・分類を開いた状態・前月の snapshot / screenshot。合計は検証世帯の月内の確定済み支出すべてで突き合わせる(過去の run の支出も合計に入るので、マーカー付き行だけでは一致しない)。他世帯の行を証跡に入れないよう、画面で開いた支出(`EID`)の行から世帯 ID を取り、その世帯の行だけを残す:
  `npx convex data expenses --limit 10000 --order desc --format jsonl > .verify-run/all-expenses.jsonl` → `wc -l < .verify-run/all-expenses.jsonl` が 10000 未満であること(未満なら全件取れている。10000 以上なら `--limit` を増やしてやり直す。全世帯の行を含むので `.verify-run/` に置き、証跡には入れない) →
  `CID=$(jq -r --arg id "$EID" 'select(._id == $id) | .coupleId' .verify-run/all-expenses.jsonl)`。ちょうど 1 行(世帯 ID が 1 つ)であることを確かめる(支出 ID で引くので、マーカーが他世帯と重なっても他世帯を選ばない) →
  `jq -c --arg c "$CID" 'select(.coupleId == $c)' .verify-run/all-expenses.jsonl > $E/db-expenses-household.jsonl` →
  `jq -s --arg m "$(TZ=Asia/Tokyo date +%Y-%m)" '[.[] | select(.status == "confirmed" and .deletedAt == null and (.purchasedAt | startswith($m))) | .totalAmount] | add' $E/db-expenses-household.jsonl`。
  この値が `この月の合計` と一致し、マーカー付き行が含まれることを README.txt に書く(月内が 200 件を超えると画面は打ち切り表示になる)。

## Gotchas

- 月の境界は JST。UTC の日付で今月を決めると月末・月初にずれる。
- 下書き(draft)の支出は合計に入らない。レシート検証の下書きが残っていると合計が期待とずれる。
- 検証ユーザーの世帯には他の run の支出も溜まる。合計の照合は「マーカー付き支出を含むか」「DB の月内合計と一致するか」で行い、固定値を期待しない。
- 既定の世帯には過去の run が入れた予算(月全体・食費など)が残っていることがある。`予算 … 超過` の表示は検証の失敗ではない。
