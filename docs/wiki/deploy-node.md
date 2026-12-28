# デプロイと Node の版

本番デプロイの手順そのものは [deployment.md](../deployment.md) にある。Vercel のビルド設定(`buildCommand` と `ignoreCommand`)の意味は [deployment.md §3-1](../deployment.md#3-1-import) を見る。ここには、その後にわかったことを書く。

## 現行

| 記述 | 根拠 | 日付 |
|---|---|---|
| Vercel のビルドは `npx convex deploy --cmd 'npm run build'` で動く。Convex の CLI が先に `npm run build` を実行し、成功したら Convex の関数・インデックス・スキーマを出す(途中で失敗すると後の段階は動かない)。そのため、Vercel のビルドの環境で Convex の CLI が動く必要がある | [vercel.json](../../vercel.json)、`node_modules/convex/src/cli/deploy.ts` のヘルプ文、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-21 確認 / 2026-12-17 merge |
| convex は `^1.51.2`。PR #130 で 1.42.3 から上げた。npm audit の high の勧告を解消するため | [package.json](../../package.json)、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-17 merge |
| convex の CLI は 1.49.0 から Node 22 以上を必須にしている(1.42.3 は 18 以上で動いた)。入っている convex 1.51.2 の `engines` も `node >=22.0.0` | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`node_modules/convex/package.json`(`npm ci` の後) | 2026-12-17 merge / 2026-12-21 確認 |
| Node は 26(2026-10-28 から長期サポート、2029-04-30 まで)。`package.json` の `engines.node` が正本で、CI は `node-version-file` でそれを読み、Vercel は管理画面の設定より優先する。Convex の Node で動く関数(`"use node"`)だけは `convex.json` に別に書く | [package.json](../../package.json)、[ci.yml](../../.github/workflows/ci.yml)、[convex.json](../../convex.json)、[Vercel の資料](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) | 2026-12-29 確認 |
| npm は CI も Vercel も 12.2.3 で部品を入れる。Vercel では、そのあとの `npm run build` は Node に付いてくる npm 11 で動く。版は `ci.yml` と `vercel.json` の `installCommand` にあり、上げるときは両方直す。手元で使う手順([AGENTS.md](../../AGENTS.md)、[部品の入れ方](dependency-install.md))の版も合わせる | [ci.yml](../../.github/workflows/ci.yml)、[vercel.json](../../vercel.json) | 2026-12-29 確認 |
| convex 1.50.0 から、スケジュールされた mutation が自分を `ctx.scheduler.cancel` すると例外になる。このコードベースには `scheduler.cancel` の呼び出しが無いので影響しない | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`convex/` を検索 | 2026-12-21 確認 |

## 未確認

- Vercel のビルドはふだん main でしか動かず、`CONVEX_DEPLOY_KEY` も本番だけに絞る決まりなので、`vercel.json` や Node の版の変更は、マージした後の本番のビルドで初めて確かめられる([vercel.json](../../vercel.json) の `ignoreCommand`、[deployment.md](../deployment.md))。

## 開発で得た知見

- **現行**: **AI エージェントから `next build` を起動すると一度止まる**: next 16.4.4 は、エージェントから起動されたときだけ更新の案内(`SecurityFatalError`)を出して一度止まる。すぐに再実行すると続く。CI では止まらない。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)・[#132](https://github.com/yamk12nfu/warikapp/pull/132)(2026-12-17・2026-12-19 merge)。`next dev` での同じ挙動と、その扱いは [verify-warikapp の Launch](../../.claude/skills/verify-warikapp/SKILL.md#launch) にある。
- **廃止(PR #131 で解消)**: convex を 1.51 に上げた直後は、手元で `npx convex dev` を走らせるたびに、AGENTS.md・CLAUDE.md の Convex の案内が新しい形に書き換わっていた(CI と Vercel では書き換えない)。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)(2026-12-17 merge)。
- **現行**: PR [#131](https://github.com/yamk12nfu/warikapp/pull/131)(2026-12-19 merge)で CLI が書く内容をそのまま取り込み、`convex dev` を走らせても書き込みが起きないことを確かめた。そのとき残した課題は PR [#135](https://github.com/yamk12nfu/warikapp/pull/135) で直した([既知の未対応](known-gaps.md))。
