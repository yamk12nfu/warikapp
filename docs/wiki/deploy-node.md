# デプロイと Node の版

本番デプロイの手順そのものは [deployment.md](../deployment.md) にある。Vercel のビルド設定(`buildCommand` と `ignoreCommand`)の意味は [deployment.md §3-1](../deployment.md#3-1-import) を見る。ここには、その後にわかったことを書く。

## 現行

| 記述 | 根拠 | 日付 |
|---|---|---|
| Vercel のビルドは `npx convex deploy --cmd 'npm run build'` で動く。Next.js のビルドの前に、Convex の関数を本番に出す。そのため、ビルドの環境で Convex の CLI が動く必要がある | [vercel.json](../../vercel.json)、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-21 確認 / 2026-12-17 merge |
| convex は `^1.51.2`。PR #130 で 1.42.3 から上げた。npm audit の high の勧告を解消するため | [package.json](../../package.json)、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-17 merge |
| convex の CLI は 1.49.0 から Node 22 以上を必須にしている(1.42.3 は 18 以上で動いた)。入っている convex 1.51.2 の `engines` も `node >=22.0.0` | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`node_modules/convex/package.json`(`npm ci` の後) | 2026-12-17 merge / 2026-12-21 確認 |
| したがって、Vercel のビルドの Node が 20.x のままだと、`convex deploy` の段階でデプロイが失敗する | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-17 merge |
| CI は Node 22 で動く | [.github/workflows/ci.yml](../../.github/workflows/ci.yml) | 2026-12-21 確認 |
| convex 1.50.0 から、スケジュールされた mutation が自分を `ctx.scheduler.cancel` すると例外になる。このコードベースには `scheduler.cancel` の呼び出しが無いので影響しない | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`convex/` を検索 | 2026-12-21 確認 |

## 未確認

- **Vercel の Node.js の版の設定**: リポジトリには Node の版の指定が無い(`package.json` に `engines` が無く、`.nvmrc` も無く、`vercel.json` にも書いていない。2026-12-21 確認)。Vercel のプロジェクト設定の値は、リポジトリからは確かめられない。PR #130 は merge 前に Project Settings の Node.js Version が 22 以上かを確かめるよう求めていたが、その結果はリポジトリに残っていない。
- リポジトリで Node の版を指定していない理由は未記載。

## 開発で得た知見

- **AI エージェントから `next build` を起動すると一度止まる**: next 16.4.4 は、エージェントから起動されたときだけ更新の案内(`SecurityFatalError`)を出して一度止まる。すぐに再実行すると続く。CI では止まらない。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)・[#132](https://github.com/yamk12nfu/warikapp/pull/132)(2026-12-17・2026-12-19 merge)。`next dev` での同じ挙動と、その扱いは [verify-warikapp の Launch](../../.claude/skills/verify-warikapp/SKILL.md#launch) にある。
- **`npx convex dev` は AGENTS.md・CLAUDE.md を書き換える**: convex 1.51 の CLI は、手元で `convex dev` を走らせると、エージェント向けの Convex の案内を書き換える(CI と Vercel では書き換えない)。PR [#131](https://github.com/yamk12nfu/warikapp/pull/131)(2026-12-19 merge)で CLI が書く内容をそのまま取り込み、差分が出ないようにした。残った課題は [既知の未対応](known-gaps.md)。
