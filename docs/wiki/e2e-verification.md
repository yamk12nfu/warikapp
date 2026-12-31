# E2E の経路と制約

## 入口

- **現行**: アプリを起動して画面から確かめる手順は [verify-warikapp スキル](../../.claude/skills/verify-warikapp/SKILL.md) にある。対象の環境、起動([Launch](../../.claude/skills/verify-warikapp/SKILL.md#launch))、ログインと2人の切り替え([Drive](../../.claude/skills/verify-warikapp/SKILL.md#drive))、証跡の残し方はスキルを見る。機能ごとの手順は [features/](../../.claude/skills/verify-warikapp/features/README.md)。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)。
- **現行**: PR #129 が通した経路は、起動 → ログイン → 手入力で支出を登録 → ホームの一覧 → 精算の開始 → 相手が確認して完了 → 開始者の差額 ¥0 → 固定費 → 月次(PR #129 の E2E 節)。仕様のチェックリストは [verification-checklist.md](../verification-checklist.md)。
- **現行**: 手入力の登録と精算の2本は、手元で動かす自動テストもある。AI のモデルは呼ばず、CI では動かさない。PR の証拠は、このテストではなく verify-warikapp で残す。動かし方と注意は [e2e-trial の README](../../e2e-trial/README.md)(2026-12-26 確認)。

## 2人の切り替えで気をつけること

- **現行**: Clerk の画面を開いたまま cookie を消すと、1 秒ほどで `__session` が書き戻され、サインイン用のチケットでの切り替えが効かず1人目のままになる。`about:blank` に移ってから消すと、cookie は 0 件のままだった。PR #129 で実機で確かめ、スキルの切り替えの手順をこの順にした。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)。
- **現行**: 相手へ切り替える `to_partner` は、本人(Clerk の external_id)と、2人が同じ世帯にいること(`members` の `coupleId`)を確かめる。開始者に戻す `to_starter` が確かめるのは本人だけ。根拠: [SKILL.md の Drive](../../.claude/skills/verify-warikapp/SKILL.md#drive)(2026-12-21 確認)。

## 実機で通していない分岐

**未確認**。PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)の時点で、次の3つは実機の E2E で通していない。開発用の環境で状態を作れないか、外部のサービスに頼るため(PR #129 本文)。

1. 精算の対象が 200 件の上限に当たったときの先行精算(古い 200 件に下書きがあって開始できない場合を含む)。上限の仕組みは [精算の対象と上限件数](settlement-scope.md)。
2. 2人目がすでに別の世帯にいるときに止まる分岐と、`/settings` が読み込み中のときに止まる分岐(どちらもスキルの切り替えの分岐)。
3. レシートからの登録。実際のレシート画像と、AI による読み取りが要る。

## 原因が確定していない現象

- **未確認**: PR #129 の本文で報告された以前の E2E で一度だけ、精算の後に開始者へ戻った直後のホームに、古い「確認待ち」の枠が出た。原因は確定していない。上の `__session` の書き戻しで、切り替えが効いていなかった可能性がある。PR #129 はアプリの不具合とは判断していない。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)。
- 2026-12-21 に PR [#134](https://github.com/yamk12nfu/warikapp/pull/134) で同じ経路(固定費・月次を含む)を通したときは、`to_starter` で戻った直後のホームは未精算差額 ¥0 で、古い枠は出なかった。根拠: PR #134 の E2E 節。
