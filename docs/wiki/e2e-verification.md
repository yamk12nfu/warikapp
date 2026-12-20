# E2E の経路と制約

## 入口

- **現行**: アプリを起動して画面から確かめる手順は、[verify-warikapp スキル](../../.claude/skills/verify-warikapp/SKILL.md) にまとまっている。起動・ログイン・2人の切り替え・証跡の残し方はスキルを見る。機能ごとの手順は [features/](../../.claude/skills/verify-warikapp/features/README.md) にある。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)。
- **現行**: 相手は開発用の環境(ローカルの `next dev`、Convex の開発用デプロイ、Clerk の開発インスタンス)だけ。本番には向けない。根拠: [SKILL.md](../../.claude/skills/verify-warikapp/SKILL.md)。
- 主な経路(PR #129 で通したもの): 起動 → ログイン → 手入力で支出を登録 → ホームの一覧 → 精算の開始 → 相手が確認して完了 → 開始者の差額が ¥0 → 固定費 → 月次。仕様のチェックリストは [verification-checklist.md](../verification-checklist.md) にある。

## 2人の切り替えで気をつけること

- **現行**: Clerk の画面を開いたまま cookie を消すと、1 秒ほどで Clerk が `__session` を書き戻す。するとサインイン用のチケットが使われず、1人目のままになる。cookie を消す前に `about:blank` へ移ると、cookie は 0 件のままになる。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129) で実機で確かめた。スキルの切り替えの関数(`to_partner` / `to_starter`)は、この順で動く([SKILL.md の Drive](../../.claude/skills/verify-warikapp/SKILL.md#drive))。
- **現行**: 表示名では、2人が同じ世帯にいることを証明できない。切り替えのたびに、Clerk の利用者と DB の世帯を確かめる。根拠: PR #129、[SKILL.md](../../.claude/skills/verify-warikapp/SKILL.md)。

## 実機で通していない分岐

**未確認**。PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)の時点で、次の3つは実機の E2E で通していない。開発用の環境で状態を作れないか、外部のサービスに頼るため。

1. 精算の対象が 200 件の上限に当たったときの先行精算(古い 200 件に下書きがあって開始できない場合を含む)。上限の仕組みは [精算の対象と上限件数](settlement-scope.md)。
2. 2人目がすでに別の世帯にいるときに止まる分岐と、`/settings` が読み込み中のときに止まる分岐(どちらもスキルの切り替えの分岐)。
3. レシートからの登録。実際のレシート画像と、AI による読み取りが要る。

## 原因が確定していない現象

- **未確認**: 以前の E2E で一度だけ、精算の後に開始者へ戻った直後のホームに、古い「確認待ち」の枠が出た。原因は確定していない。上の `__session` の書き戻しで、切り替えが効いていなかった可能性がある。アプリの不具合とは判断していない。根拠: PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)。

## 開発で得た知見

- **`next dev` が一度止まる**: Next.js の版にセキュリティ勧告があると、エージェントから起動した `next dev` は更新の案内を出して一度止まる。スキルの `launch` はこれを検知して1回だけ起動し直す。根拠: PR #129、[SKILL.md の Launch](../../.claude/skills/verify-warikapp/SKILL.md#launch)。
