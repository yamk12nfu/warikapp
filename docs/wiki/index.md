# warikapp 製品 Wiki

warikapp の仕様・用語・設計判断とその理由・開発で得た技術的な知見・動作確認の経路と制約を置く場所。
製品についての新しい知見は、このディレクトリのページに書き足す。

## ページ

| ページ | 1行の説明 |
|---|---|
| [用語](glossary.md) | 画面の言葉と、コード・DB の名前の対応 |
| [精算の対象と上限件数](settlement-scope.md) | 精算の対象を古いほうから 200 件に切り出す仕組みと、その理由 |
| [精算をうながす通知](settlement-reminder.md) | 精算が30日以上あいた世帯の二人に送る通知の条件と、その理由 |
| [デプロイと Node の版](deploy-node.md) | Vercel のビルドが `convex deploy` を通ること、convex 1.49 以降は Node 22 以上が要ること |
| [CI の品質の関門](ci-quality-gates.md) | `quality-gates` の手順と、main で audit が赤いと関係のない PR も赤くなること |
| [依存の入れ方と、install スクリプト](dependency-install.md) | 入れた瞬間に動くコードを止める設定、公開から7日待つ設定、急ぎの修正の例外 |
| [E2E の経路と制約](e2e-verification.md) | verify-warikapp で通す経路、切り替えの注意、実機で通していない分岐 |
| [既知の未対応](known-gaps.md) | 気づいているが、まだ直していないこと |
| [更新の記録](log.md) | この Wiki を更新した日付と要点 |

## 書き方の約束

- **根拠**: 各記述に、裏付けとなるファイルのパスか PR 番号を付ける。リポジトリのコード・docs・merge 済み PR の本文で確かめられることだけを書く。
- **日付**: PR が根拠のときは、その PR の merge 日。ファイルが根拠のときは、main でその記述を確かめた日。
- **状態**: 記述ごとに次のどれかを付ける。
  - **現行**: 今の main にある。
  - **計画**: まだ無いが、するとどこかに書かれている。
  - **廃止**: 前はあったが、今は使わない。
  - **未確認**: リポジトリからは確かめられない。
- **理由**: 理由が書かれていないものは推測せず、「理由は未記載」と書く。
- **重複しない**: 既存の docs と同じ内容は繰り返さず、リンクでつなぐ。

## 既存の docs

| 文書 | 中身 |
|---|---|
| [architecture.md](../architecture.md) | 今の全体図。部品・つながり・主な流れ |
| [requirements.md](../requirements.md) | 要件定義。機能・画面・用語集・未確定事項 |
| [deployment.md](../deployment.md) | 本番デプロイの手順 |
| [verification-checklist.md](../verification-checklist.md) | 動作確認のチェックリスト |
| [implementation-plan.md](../implementation-plan.md) | 実装計画 |
| [mcp-server-plan.md](../mcp-server-plan.md) | リモート MCP サーバーの設計 |
| [verify-warikapp スキル](../../.claude/skills/verify-warikapp/SKILL.md) | アプリを起動して E2E で確かめる手順 |
