# 既知の未対応

気づいているが、まだ直していないこと。状態の「現行」は、その問題が今の main にあることを表す。直したら、その PR 番号を書いて「廃止」に移す。

## 現行

| # | 状態 | 内容 | 根拠 |
|---|---|---|---|
| 5 | 現行 | **配布元の Convex スキルに、無いものへの案内がある**: `convex-sentinel` は npm に無い `@convex-dev/sentinel` を入れるよう書き、`convex` は入っていない `convex-add` スキルを案内する。`convex-create-component` の `advanced-patterns.md` には、handler の引数に無い `args` を使う例がある。`npx convex ai-files update` が管理するファイルなので、手では直していない | [convex-sentinel](../../.agents/skills/convex-sentinel/SKILL.md)、[convex](../../.agents/skills/convex/SKILL.md)、`npm view @convex-dev/sentinel` が 404(2026-12-26 確認) |

## 廃止(直したもの)

### エージェント向けの案内まわり

PR [#131](https://github.com/yamk12nfu/warikapp/pull/131)(2026-12-19 merge)で、AGENTS.md の Convex の案内を convex 1.51 の CLI が書く形に揃えたとき、範囲外として残した4件。PR [#135](https://github.com/yamk12nfu/warikapp/pull/135) で直した。

| # | 状態 | 内容 | 直し方 |
|---|---|---|---|
| 1 | 廃止 | clone の直後は、AGENTS.md が案内する `node_modules/` の中の docs(Next.js・Convex)が無い | [AGENTS.md](../../AGENTS.md) に、無ければ先に `npm ci` をするよう書いた。CLI が書き換えるブロックの外に置いた |
| 2 | 廃止 | 使われなくなった `convex/_generated/ai/guidelines.md` が残っていた | `npx convex ai-files update` で消した |
| 3 | 廃止 | implement-phase スキルが 2 のファイルを読ませていた | [SKILL.md](../../.claude/skills/implement-phase/SKILL.md) の案内先を `node_modules/convex/docs/` に変えた |
| 4 | 廃止 | Convex のエージェント用スキルが古かった | `npx convex ai-files update` で更新した。配布元の構成が変わり、4つが無くなって29が増えた(一覧は [skills-lock.json](../../skills-lock.json)) |
