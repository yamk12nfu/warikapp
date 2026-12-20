# 精算の対象と上限件数

1回の精算が、どの支出を対象にするか。

- 画面での見え方: [architecture.md §3.1](../architecture.md#31-支出の登録--一覧--精算)
- 要件: [requirements.md F-007](../requirements.md#f-007-精算)
- 上限を200件にした理由(読み取りバイト数と Convex の読み取り上限)と、エラーにせず次回に回す方式にした理由: [implementation-plan.md §9.1](../implementation-plan.md#91-差額計算)。同じ説明が [convex/settlements.ts](../../convex/settlements.ts) の `MAX_UNSETTLED_EXPENSES` のコメントにもある。

ここには、上の文書に無い、コードの中のつながりだけを書く。

## 現行

2026-12-21 に main で確かめた。

- **1つの関数で集める**: 対象は `collectUnsettled`([convex/settlements.ts](../../convex/settlements.ts))が集める。未精算差額の表示(`currentBalance`)、精算の開始(`start`)、MCP の未精算差額(`/mcp/balance`、[convex/mcp.ts](../../convex/mcp.ts))が、どれもこの関数を呼ぶ。表示される差額と、開始したときの対象がずれないようにするため(関数のコメント)。
- **下書きも上限の数に入る**: `collectUnsettled` は状態(`status`)で絞らない。差額の計算では下書きを除く(`summarize`)が、古い200件の中に下書きがあると `start` が「未確定のレシートがあります」で止まる([convex/settlements.ts](../../convex/settlements.ts) の `start`)。
- **普段は届かない見込み**: 2人の世帯なら、200件は2か月以上の支出にあたり、普段の使い方では上限に届かないと見ている(convex/settlements.ts のコメント)。
- **MCP の月次集計も同じ上限**: [convex/mcp.ts](../../convex/mcp.ts) は定数 `MAX_UNSETTLED_EXPENSES` を読み込んで使う。上限の定数を2か所で別々に定義してずれるのを防ぐため(convex/settlements.ts のコメント)。

## 月次の上限

- **現行**: 月次の家計簿の1か月の上限 `MAX_MONTH_EXPENSES`([lib/month-book.ts](../../lib/month-book.ts))は、精算の上限と同じ値であることを型(`satisfies`)で確かめている([convex/monthBook.ts](../../convex/monthBook.ts)、2026-12-21 確認)。上限を超えたときの見え方は [architecture.md §3.4](../architecture.md#34-そのほかの流れ要点のみ)。
- **未確認**: 月次の上限を精算と同じ値にした理由は未記載([lib/month-book.ts](../../lib/month-book.ts)・[convex/monthBook.ts](../../convex/monthBook.ts) にコメントが無い。2026-12-21 確認)。

## 未確認

- 上限の200件に当たったときの先行精算は、PR [#129](https://github.com/yamk12nfu/warikapp/pull/129)(2026-12-19 merge)の時点で実機の E2E では通していない。[E2E の経路と制約](e2e-verification.md#実機で通していない分岐) を参照。
