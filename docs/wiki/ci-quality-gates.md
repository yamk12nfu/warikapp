# CI の品質の関門

## 現行

根拠: [.github/workflows/ci.yml](../../.github/workflows/ci.yml)(2026-12-21 に main で確認)

- **いつ動くか**: すべての pull request と、main への push。同じ PR の古い実行は、新しい push で取り消される(`concurrency`)。
- **ジョブ**: `quality-gates` の1つ。ubuntu、Node 22。
- **手順**(この順に実行し、どれかが失敗するとそこで止まる):

  | 順 | コマンド | 見るもの |
  |---|---|---|
  | 1 | `npm ci` | lockfile どおりに入るか |
  | 2 | `npm audit --audit-level=high` | 依存に high か critical の勧告が無いか |
  | 3 | `npm run lint` | ESLint |
  | 4 | `npx tsc --noEmit` | 型 |
  | 5 | `npm test` | vitest |
  | 6 | `npm run build` | Next.js のビルド |

- **ダミーの環境変数**: `next build` はプリレンダーのときに Convex と Clerk のクライアントを作るので、形式だけ正しいダミーの値を渡している。本番の値は Vercel の環境変数から入る(ci.yml のコメント)。

## main で audit が赤いと、関係のない PR も赤くなる

- **現行**: `npm audit` は PR の差分ではなく、lockfile にある依存の全体を見る。そのため、新しい勧告が出て main の依存が引っかかると、依存に触れていない PR の `quality-gates` も手順2で落ちる。根拠: [ci.yml](../../.github/workflows/ci.yml) の手順、PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)・[#132](https://github.com/yamk12nfu/warikapp/pull/132)。
- **実例**(2026-12):
  - 検証スキルだけを変える PR [#129](https://github.com/yamk12nfu/warikapp/pull/129) は、main の audit が落ちていたため、直す PR を待った(PR #130 本文)。
  - PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)(2026-12-17 merge)で convex・ws・cross-spawn の勧告を解消した。
  - その後も、vitest 経由で入る `vite` 8.3.5 に critical の勧告が出て、main は落ちたままだった。PR [#132](https://github.com/yamk12nfu/warikapp/pull/132)(2026-12-19 merge)で vite を 8.3.8 に上げて解消した。
- **直し方としてやったこと**(PR #130・#132):
  - 勧告を解消できる最小の更新にとどめ、`overrides` は使わない。
  - 間接依存を上げたいときは、固定している親を見る。`ws` は convex が版を完全一致で固定していて、convex 自身にも high の勧告があったので、convex 本体を上げた(PR #130)。
  - `vite` は `package.json` を変えずに lockfile だけで上げた。`npm update vite` だと 8.4 系まで上がるので、8.3 系の最新パッチに留めた(PR #132)。
  - moderate の勧告は high 未満なので、どちらの PR でも扱わなかった。

## 開発で得た知見

- **lockfile は npm 11 の形式で更新する**: npm 10 で作ると `libc` の欄が落ちて、関係のない差分が出る。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)(2026-12-17 merge)。
- **負荷が高いと vitest がタイムアウトで落ちることがある**: マシンの負荷が非常に高いとき、5 秒のタイムアウトに当たって数件落ち、負荷が下がると全件通った。根拠: PR [#130](https://github.com/yamk12nfu/warikapp/pull/130)。
- エージェントから `next build` を起動したときに一度止まる件は [デプロイと Node の版](deploy-node.md#開発で得た知見) を参照。

## 未確認

- `quality-gates` が main のブランチ保護で必須の check になっているかは、リポジトリからは確かめられない。
