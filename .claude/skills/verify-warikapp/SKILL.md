---
name: verify-warikapp
description: warikapp(同棲カップル向け割り勘Web UI / Next.js 16 + Convex + Clerk)を実際に起動し、検証用ユーザーでログインして機能をユーザー操作で動かし、証跡(スナップショット・スクリーンショット・Convexの行)を残す。変更が「本当に動く」ことを証明したいとき、レビューやPR前の動作確認、features/ にある機能の再検証に使う。ユニットテスト(vitest)の代わりではない。
---

# verify-warikapp

warikapp は Web UI が唯一のユーザー接面(ほかに `/mcp` のリモートMCPサーバーがあるが、Bearer認証が要るためこのスキルの対象外)。ここに書いた手順は Next dev サーバー + Convex **dev デプロイメント** + Clerk **開発インスタンス** に対して動く。本番(`.env.prod`)には絶対に向けない。

全操作は `.claude/skills/verify-warikapp/scripts/verify.sh` 経由で行う。以下 `V=.claude/skills/verify-warikapp/scripts/verify.sh` と略記。

## Launch

```bash
V=.claude/skills/verify-warikapp/scripts/verify.sh
$V launch          # npx convex dev --once で関数を push → next dev を port 3100 で起動
```

- 準備完了の合図: `ready: http://localhost:3100 (pid N)` が出る(`/login` が 200 を返した時点)。
- Next.js の版にセキュリティ勧告があると、AI エージェントから起動した `next dev` は更新の案内を出して一度だけ終了し、5 分以内に再実行すると続行する(`experimental.agentUpgrade` の既定 `security`)。`launch` はこれを検知して 1 回だけ起動し直し、案内は `.verify-run/next-dev.upgrade-nudge.log` に残す。`next upgrade` はこのスキルでは実行しない(必要ならユーザーに伝える)。
- port 3100 が別プロセスに使われていたら起動を拒否する(exit 3)。その場合は `VERIFY_PORT=3101 $V launch` のように別 port を使う。ユーザーが `npm run dev` で動かしている 3000 には一切触らない。
- 起動した pid は `.verify-run/next.pid` に、ログは `.verify-run/next-dev.log` / `convex-push.log` に残る。
- Convex の関数は `convex dev --once` で dev デプロイメントに push される。`convex/` を変更したら再度 `$V launch`(起動済みなら一度 `$V cleanup`)。
- 前提: `.env.local` に `CONVEX_DEPLOYMENT=dev:…`、`NEXT_PUBLIC_CONVEX_URL`、Clerk の `pk_test_` / `sk_test_` キーがあること(README「ローカル開発」のとおり)。
- 新しい git worktree の `.env.local`: Claude Code が作る worktree(`claude --worktree` など)には、リポジトリ直下の `.worktreeinclude` によって元のチェックアウトから自動で写る。`.worktreeinclude` は新しい worktree 側ではなく元のチェックアウトのものが読まれるので、元のチェックアウトがこのファイルの無い古いブランチだと写らない。`git worktree add` で作った worktree にも写らない。
- 写っていなければ、開発用の `.env.local`(上の前提どおり `dev:` / `pk_test_` / `sk_test_` のもの)に限り、持ち主の了承なしで元のチェックアウトからこの worktree の直下へ写してよい(権限は 600)。自動で写ったものも含め、`launch`(Convex へ push する)の前に開発用の値だけかを値を表示せずに確かめ、本番の値が混じる、または判断できないときは使わずに持ち主に聞く。`.env.prod` など、ほかの env ファイルは写さない。中身を証跡・ログ・PR に書かない。

## Doctor

```bash
$V doctor
```

読み取り専用。次を PASS/FAIL で出す: この run が起動した next dev が生きている / port 3100 の所有者がその pid ツリー / `/login` が 200 / 未ログインの `/settlement` がリダイレクト / 未ログインの `/manifest.webmanifest` が manifest の content-type で 200 / 未ログインの `/icon.png` と `/apple-icon.png` が image/png で 200 / Clerk キーが `sk_test_` / Convex が `dev:` / playwright-cli の解決先 / ブラウザセッション `verify` の有無。何かおかしいと感じたら、まずこれを走らせる。FAIL があるインスタンスは操作しない。

## Drive

ハーネスは `playwright-cli`(セッション名 `verify`)。`$V pw <playwright-cli の引数>` で呼ぶ。`playwright-cli` の shim は mise の node 22 でしか解決しないため、`verify.sh` が `~/.local/share/mise/installs/node/22*/bin/playwright-cli` を自動で探す(手動指定は `PLAYWRIGHT_CLI=`)。

**ログイン(必須の最初の一手):**

```bash
$V login
```

- ログイン画面は Google OAuth しか出さないので、UI からは入れない。`scripts/clerk-login-url.mjs` が Clerk Backend API で検証専用ユーザー(external_id `warikapp-verify-agent`、username `warikapp_verify_agent`、メールなし)を冪等に用意し、5分有効のサインイントークン付き URL `/login?__clerk_ticket=…` を作る。`login` はそれをブラウザで開く。
- 初回は世帯未所属で `/setup` に着くので、`login` が表示名「検証エージェント」で世帯を自動作成してホームへ移る。2回目以降は `/` に直接着く。
- 検証ユーザーの世帯は、開発者自身の Google アカウントの世帯とは別テナント。データは Convex dev デプロイメントに実際に書かれるが、他の世帯からは見えない(認可モデルは world = couple 単位)。
- 既定の検証ユーザーの世帯には、パートナー「検証パートナー」(external_id `warikapp-verify-stack-partner-0113`)が参加済み。精算の確認・差し戻しなど相手側の操作はこのユーザーで行う。表示名は世帯の証明にならない(別の世帯にも同じ名前の検証ユーザーがいる)ので、切り替えのたびに「今のブラウザが誰か」(Clerk の external_id)と「2 人が同じ世帯か」(Convex の `members` の `coupleId`)を確かめる。ブラウザセッションは 1 つなので、次の関数で切り替える。どの確認も失敗すると `STOP: …` を出して 0 以外で終わるので、`to_partner || exit 1` のように続けて、失敗したら先へ進まない:

  ```bash
  O="http://localhost:${VERIFY_PORT:-3100}"; PARTNER_ID=warikapp-verify-stack-partner-0113
  stop() { echo "STOP: $*" >&2; return 1; }
  # 今のブラウザのユーザー(external_id と Clerk の user id)
  who() { $V pw --raw eval "window.Clerk.user.externalId + ' ' + window.Clerk.user.id" | tr -d '"'; }
  # その Clerk user id が今いる世帯の ID(members.tokenIdentifier は「発行者|user id」)
  couple() { npx convex data members --limit 1000 --format jsonl | jq -r --arg u "$1" 'select(.leftAt == null and (.tokenIdentifier // "" | endswith("|" + $u))) | .coupleId'; }
  # 今のページの /settings のパートナー節: joined / missing を返す(読み込み中などはどちらでもなく失敗)
  partner_state() {
    $V pw goto "$O/settings" >/dev/null; sleep 5; local snap; snap=$($V pw --raw snapshot)
    if grep -qF 'まだ参加していません' <<< "$snap"; then echo missing
    elif grep -qE 'paragraph.*: .+ さん$' <<< "$snap"; then echo joined
    else stop "/settings のパートナー節が読み込まれていない"; fi
  }
  to_partner() {
    local xa ua xb ub out st
    read -r xa ua <<< "$(who)"; [ "$xa" = warikapp-verify-agent ] || { stop "1 人目ではない($xa)"; return 1; }
    st=$(partner_state) || return 1
    [ "$st" = joined ] || { stop "パートナー未参加。下の「パートナーが未参加のとき」へ"; return 1; }
    $V pw state-save .verify-run/user-a.json >/dev/null   # 1 人目(検証エージェント)を退避
    $V pw goto about:blank >/dev/null   # 先に Clerk の画面を離れる(開いたままだと、消した直後に Clerk が __session を書き戻す)
    $V pw cookie-clear >/dev/null       # Clerk のセッションを落とす(残っているとチケットが使われず 1 人目のまま)
    out=$(WARIKAPP_VERIFY_EXTERNAL_ID=$PARTNER_ID $V login) || { stop "login に失敗"; return 1; }; echo "$out"
    grep -qF "created the verification user's own household" <<< "$out" && { stop "2 人目が自分だけの世帯を作った"; return 1; }
    read -r xb ub <<< "$(who)"; [ "$xb" = "$PARTNER_ID" ] || { stop "2 人目に切り替わっていない($xb)"; return 1; }
    local ca cb; ca=$(couple "$ua"); cb=$(couple "$ub")
    [ -n "$ca" ] && [ "$ca" = "$cb" ] || { stop "2 人が同じ世帯にいない"; return 1; }
    $V pw state-save .verify-run/user-b.json >/dev/null
  }
  to_starter() {
    $V pw goto about:blank >/dev/null; $V pw cookie-clear >/dev/null; $V pw state-load .verify-run/user-a.json >/dev/null; $V pw goto "$O/" >/dev/null; sleep 5
    local xa; read -r xa _ <<< "$(who)"; [ "$xa" = warikapp-verify-agent ] || { stop "1 人目に戻っていない($xa)"; return 1; }
  }
  to_partner || exit 1    # 相手側の操作 …
  to_starter || exit 1
  ```

- **パートナーが未参加のとき。** 1 人目の `/settings` の `パートナー` 節が `まだ参加していません。招待コードを共有してください。` なら、2 人目は既定の世帯にいない。この状態で `login` に 2 人目の external_id を渡すと、2 人目が `/setup` に着いて自分だけの世帯を作ってしまうので、`login` は使わず招待コードで参加させる:
  1. 1 人目の `/settings` で `$V pw click "getByRole('button', { name: /招待コードを(再)?発行/ })"` を押し、表示されたコードを控える: `CODE=$($V pw --raw eval "document.querySelector('p.font-mono').textContent" | tr -d '"')`(英数字 8 文字であること)。DB の新しい順の招待は他の世帯のものでありうるので使わない。
  2. `read -r UA_X UA <<< "$(who)"`(1 人目の Clerk user id)→ `$V pw state-save .verify-run/user-a.json` → `$V pw goto about:blank` → `$V pw cookie-clear` → `url=$(WARIKAPP_VERIFY_EXTERNAL_ID=$PARTNER_ID node .claude/skills/verify-warikapp/scripts/clerk-login-url.mjs "$O")` → `$V pw goto "$url"`。5 秒後、`who` の external_id が `$PARTNER_ID` で(違えば STOP。1 人目のままの画面で退出などを押さない)、`location.pathname` が `/setup` であること。`/` なら 2 人目はすでに別の世帯にいる。退出は世帯のデータを消しうるので自分で判断せず、STOP してユーザーに伝える。
  3. `$V pw goto "$O/setup?code=$CODE"`(参加タブが初期選択になる)→ `$V pw fill "#join-display-name" "検証パートナー"` → `$V pw click "getByRole('button', { name: 'この世帯に参加する' })"`。3 秒後、`read -r _ UB <<< "$(who)"` → `[ -n "$(couple "$UA")" ] && [ "$(couple "$UA")" = "$(couple "$UB")" ]` が成り立つこと(成り立たなければ STOP)。
  4. `$V pw state-save .verify-run/user-b.json` → `to_starter`。以降の切り替えは `to_partner` / `to_starter` を使う。

- `login` は着地が `/setup` なら世帯を自動で作る。存在しない external_id を渡すと、新しいユーザーとその人だけの世帯ができてしまい、既定の世帯の相手にはならない(`created the verification user's own household` が出たらこれ)。招待コードでの参加を検証するときは `login` を使わず、features/setup-household.md のとおり `clerk-login-url.mjs` で URL だけ取る。

**操作の基本形:**

```bash
$V pw goto http://localhost:3100/expenses/new/manual
$V pw --raw snapshot                                   # ARIA スナップショット(ref 取得)
$V pw fill "#store-name" "スーパーやまだ"
$V pw fill "getByLabel('品目名')" "牛乳"
$V pw fill "getByLabel('金額')" "250"
$V pw click "getByRole('button', { name: 'この支出を登録する' })"
$V pw --raw eval "location.pathname"
```

- 安定したハンドルを使う: `getByRole` / `getByLabel` / `#store-name` `#purchased-at` `#paid-by` `#expense-category` `#display-name` `#memo` のような id、`aria-label`(`品目名`、`金額`、`負担区分: 折半` など)。座標や ref 番号の決め打ちは避ける(ref は snapshot ごとに変わる)。
- 画面遷移後は 3〜5 秒待ってから snapshot する(Clerk 初期化 + Convex 購読の反映に時間がかかる)。
- `window.confirm` を出す操作(支出削除、精算取り消し)は `$V pw dialog-accept` を続けて呼ぶ。
- 機能ごとの具体手順は `features/` を見る。

## Evidence

```bash
E=$($V evidence manual-expense)     # 例: .verify-evidence/20260922T231500-manual-expense
$V pw --raw snapshot > $E/01-form.yml
$V pw screenshot --filename=$E/02-filled.png
```

- 置き場所: リポジトリ直下 `.verify-evidence/<timestamp>-<feature>/`(gitignore 済み。cleanup では消さない)。
- 証拠の基準:
  1. **実際のユーザー経路**で動かす(Convex の mutation を直接叩いて状態を作らない。`npx convex run` は確認用の読み取りにだけ使う)。
  2. **操作前・操作直後・結果画面**を取る。最終画面だけでは不十分。
  3. **副作用**も確認する。UI の表示に加えて `npx convex data expenses --limit 3 --order desc` などでテーブルの行を見る(dev デプロイメントの管理読み取り。他世帯の行も見えるので、基準 4 のとおり画面から取った ID で絞った行だけを証跡に保存する。証跡に残すときは `--format jsonl` を付ける。既定の表形式だと列名が見出し行にしか無い)。
  4. 一意マーカー: `MARK="検証$(TZ=Asia/Tokyo date +%m%d%H%M%S)"`(JST の月日時分秒。別の日の run と重ならない)を店名や品目名に含め、画面での照合はそれで行う。マーカーの後ろには必ず空白を置き(`"$MARK ストア"` など)、grep も `grep -F "$MARK "` と空白込みで行う(`検証1219123456` が他の `検証12191234567` に一致しないように)。マーカーは登録のたびに作り直し、やり直しでも使い回さない。DB の行はマーカーではなく、**この run が画面で作ったものの ID** で絞る: 支出は詳細の URL `/expenses/<id>`、固定費は一覧で新しく増えたリンク `/fixed-costs/<id>`、精算は履歴の行のリンク `/settlements/<id>` から ID を取り、`npx convex data <table> … --format jsonl | jq -c --arg id "$ID" 'select(._id == $id)'` の結果をいったん `.verify-run/` に置き、ちょうど 1 行のときだけ証跡にコピーする(マーカーが他世帯と重なっても、一覧の新しい順の範囲から外れても、他世帯の行は入らない)。0 行なら `--limit` を増やして取り直し、それでも 0 行なら確認は失敗として止める。世帯全体の行が要るとき(月次の合計など)は、その 1 行の `coupleId` で絞る。
  5. モックは使わない。レシートAI(Gemini)だけは外部境界なので、`RECEIPT_AI_PROVIDER` を切り替えた結果を観測する形で扱う(features/receipt-expense.md)。
- 各証跡ディレクトリに `marker.txt`(使ったマーカー)と、どの feature ID・どの入口を使ったかを書いた `README.txt` を残す。

## Cleanup

```bash
$V cleanup
```

- ブラウザセッション `verify` を閉じ、`.verify-run/next.pid` の pid(とその子)だけを止める。プロセス名で kill しない。`.verify-run/` を消す。
- `.verify-evidence/` は残す。
- 検証ユーザーが作った支出・精算は Convex dev に残る。増えすぎたら UI(支出詳細 → 削除、精算 → 取り消し)から消す。ユーザーのアカウントも Clerk 開発インスタンスに残る(消す必要はない)。
- 失敗した試行の後も必ず `$V cleanup` を呼ぶ(port と pid を残さない)。

## Helpers

| ファイル | 役割 | 呼び方 |
|---|---|---|
| `scripts/verify.sh` | launch / doctor / login / pw / evidence / cleanup | 上記 |
| `scripts/clerk-login-url.mjs` | 検証ユーザーの用意とサインイン URL の発行(`sk_test_` 以外は拒否) | `node .claude/skills/verify-warikapp/scripts/clerk-login-url.mjs [origin]` |

## 制約

- 同時に 2 run は動かせるが(`VERIFY_PORT` を変える)、ブラウザセッション名は `verify` 固定なので 1 run ずつ。
- Convex dev デプロイメントは開発者と共用。スキーマ変更を含むブランチでは `convex dev --once` の push が開発者側のデータに影響しうる。その場合は先にユーザーへ伝える。
- 本番 URL(warikapp.yamk12nfu.com)は対象外。
