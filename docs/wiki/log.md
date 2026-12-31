# 更新の記録

新しいものを上に書く。

| 日付 | 要点 | リンク |
|---|---|---|
| 2026-12-31 | `ws` と `js-yaml` の high の脆弱性を直し、親の部品が版を固定しているときの上書きの手順を足した | [依存の入れ方](dependency-install.md) |
| 2026-12-29 | `quality-gates` が main へのマージに必須になったことを書き、「未確認」から外した | [CI の品質の関門](ci-quality-gates.md) |
| 2026-12-29 | Node を 26、CI の npm と、Vercel で部品を入れる npm を 12.2.3 に上げた | [デプロイと Node の版](deploy-node.md)、[CI の品質の関門](ci-quality-gates.md) |
| 2026-12-29 | 依存の入れ方のページを足した(install スクリプトを止める、公開から7日待つ) | [依存の入れ方](dependency-install.md)、[CI の品質の関門](ci-quality-gates.md) |
| 2026-12-27 | 精算をうながす通知([#122](https://github.com/yamk12nfu/warikapp/issues/122))のページを足した | [精算をうながす通知](settlement-reminder.md) |
| 2026-12-26 | PR [#135](https://github.com/yamk12nfu/warikapp/pull/135) で既知の未対応の4件を直し、「廃止」に移した。CI のページに `parse5` の例を足した | [既知の未対応](known-gaps.md)、[CI の品質の関門](ci-quality-gates.md) |
| 2026-12-21 | PR #134 の E2E の結果(古い「確認待ち」の枠は出なかった)を E2E のページに足した | [E2E の経路と制約](e2e-verification.md) |
| 2026-12-21 | Wiki を作った。用語、精算の対象と上限件数、デプロイと Node の版、CI の品質の関門、E2E の経路と制約、既知の未対応の6ページ。材料は PR #129〜#132 の本文と main のコード・docs | [index](index.md) |
