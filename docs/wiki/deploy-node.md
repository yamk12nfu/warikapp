# デプロイと Node の版

本番デプロイの手順そのものは [deployment.md](../deployment.md) にある。Vercel のビルド設定(`buildCommand` と `ignoreCommand`)の意味は [deployment.md §3-1](../deployment.md#3-1-import) を見る。ここには、その後にわかったことを書く。

## 現行

| 記述 | 根拠 | 日付 |
|---|---|---|
| Vercel のビルドは `npx convex deploy --cmd 'npm run build'` で動く。Convex の CLI が先に `npm run build` を実行し、成功したら Convex の関数・インデックス・スキーマを出す(途中で失敗すると後の段階は動かない)。そのため、Vercel のビルドの環境で Convex の CLI が動く必要がある | [vercel.json](../../vercel.json)、`node_modules/convex/src/cli/deploy.ts` のヘルプ文、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-21 確認 / 2026-12-17 merge |
| convex は `^1.51.2`。PR #130 で 1.42.3 から上げた。npm audit の high の勧告を解消するため | [package.json](../../package.json)、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130) | 2026-12-17 merge |
| convex の CLI は 1.49.0 から Node 22 以上を必須にしている(1.42.3 は 18 以上で動いた)。入っている convex 1.51.2 の `engines` も `node >=22.0.0` | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`node_modules/convex/package.json`(`npm ci` の後) | 2026-12-17 merge / 2026-12-21 確認 |
| CI は Node 22 で動く | [.github/workflows/ci.yml](../../.github/workflows/ci.yml) | 2026-12-21 確認 |
| convex 1.50.0 から、スケジュールされた mutation が自分を `ctx.scheduler.cancel` すると例外になる。このコードベースには `scheduler.cancel` の呼び出しが無いので影響しない | PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)、`convex/` を検索 | 2026-12-21 確認 |

## 未確認

- **Node 20 のままだとデプロイが失敗する**: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)(2026-12-17 merge)は、Vercel のビルドの Node が 20.x のままだと `convex deploy` の段階でデプロイが失敗すると書いている。実際に失敗した記録はリポジトリに無い。
- **Vercel の Node.js の版の設定**: リポジトリには Node の版の指定が無い(`package.json` に `engines` が無く、`.nvmrc` も無く、`vercel.json` にも書いていない。2026-12-21 確認)。Vercel のプロジェクト設定の値は、リポジトリからは確かめられない。PR #130 は merge 前に Project Settings の Node.js Version が 22 以上かを確かめるよう求めていたが、その結果はリポジトリに残っていない。
- リポジトリで Node の版を指定していない理由は未記載。

## 開発で得た知見

- **現行**: **AI エージェントから `next build` を起動すると一度止まる**: next 16.4.4 は、エージェントから起動されたときだけ更新の案内(`SecurityFatalError`)を出して一度止まる。すぐに再実行すると続く。CI では止まらない。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)・[#132](https://github.com/yamk12nfu/warikapp/pull/132)(2026-12-17・2026-12-19 merge)。`next dev` での同じ挙動と、その扱いは [verify-warikapp の Launch](../../.claude/skills/verify-warikapp/SKILL.md#launch) にある。
- **廃止(PR #131 で解消)**: convex を 1.51 に上げた直後は、手元で `npx convex dev` を走らせるたびに、AGENTS.md・CLAUDE.md の Convex の案内が新しい形に書き換わっていた(CI と Vercel では書き換えない)。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)(2026-12-17 merge)。
- **現行**: PR [#131](https://github.com/yamk12nfu/warikapp/pull/131)(2026-12-19 merge)で CLI が書く内容をそのまま取り込み、`convex dev` を走らせても書き込みが起きないことを確かめた。そのとき残した課題は PR [#135](https://github.com/yamk12nfu/warikapp/pull/135) で直した([既知の未対応](known-gaps.md))。
