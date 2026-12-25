# e2e の回帰テスト(手元だけ)

[e2e](https://github.com/e2e-inc/e2e) で「支出の手入力」と「精算」の2本を通す。AI のモデルは呼ばない。CI では動かさない。

PR の証拠は、これまでどおり [verify-warikapp](../.claude/skills/verify-warikapp/SKILL.md) で残す。このテストは、決まった手順が壊れていないかを短い時間で確かめるためのもの。

## 動かす

リポジトリの直下に、開発用の `.env.local` が要る(Convex は `dev:`、Clerk は `sk_test_`)。

```bash
(cd e2e-trial && npm ci --ignore-scripts && npx playwright-core install --only-shell chromium)   # 初回だけ
V=.claude/skills/verify-warikapp/scripts/verify.sh
$V launch && $V doctor
(cd e2e-trial && npm run e2e)
$V cleanup
```

- 別の port で起動したときは `APP_URL=http://localhost:3101` を付ける。localhost 以外は拒否する。
- `npm run e2e` は利用データの送信を切って(`E2E_TELEMETRY_DISABLED=1`)実行する。
- 失敗すると `e2e-trial/.e2e/results/` に画面と記録が残る(gitignore 済み)。検証用世帯の画面が写るので、PR や Issue に貼る前に中身を見る。

## 注意

- 1回ごとに、dev の検証用世帯に支出2件と完了した精算1件が増える。精算は、その世帯の未精算の支出をまとめて対象にする。verify-warikapp と同時に動かさない。
- 未精算の支出が200件を超えていると、精算のテストは対象に入らず失敗する。先に [settlement.md](../.claude/skills/verify-warikapp/features/settlement.md) の手順で精算する。
- 精算の途中で落ちると、確認待ちの精算が残り、次の実行も失敗する。画面から取り下げるか、相手側で確認する。
- e2e は 1.0 前で、書き方が変わりうる。バージョンは `package.json` で固定している。
- ログイン用のチケットは URL に載せない。載せると失敗時の記録に残る。
