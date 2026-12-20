# 既知の未対応

気づいているが、まだ直していないこと。状態の「現行」は、その問題が今の main にあることを表す。直したら、その PR 番号を書いて「廃止」に移す。

## エージェント向けの案内まわり

PR [#131](https://github.com/yamk12nfu/warikapp/pull/131)(2026-12-19 merge)で、AGENTS.md の Convex の案内を convex 1.51 の CLI が書く形に揃えた。そのときに範囲外として残した4件。

| # | 状態 | 内容 | 根拠 |
|---|---|---|---|
| 1 | 現行 | **clone の直後は案内先が無い**: AGENTS.md は `node_modules/convex/docs/` と Next.js の `node_modules/next/dist/docs/` を読むよう案内している。どちらも `npm ci` をするまで無い | PR #131、[AGENTS.md](../../AGENTS.md)(2026-12-21 確認) |
| 2 | 現行 | **使われなくなった `convex/_generated/ai/guidelines.md` が残っている**: `npx convex ai-files status` が「no longer used」と出す。`npx convex ai-files update` で消える | PR #131。2026-12-21 に同じ警告が出ることを確かめた |
| 3 | 現行 | **implement-phase スキルが古い案内先を読ませている**: [.claude/skills/implement-phase/SKILL.md](../../.claude/skills/implement-phase/SKILL.md) は、まだ `convex/_generated/ai/guidelines.md` を読むよう書いている。2 でファイルを消すなら、合わせて直す必要がある | PR #131。2026-12-21 に記述が残っていることを確かめた |
| 4 | 現行 | **Convex のエージェント用スキルが古い**: `npx convex ai-files status` が「Agent skills: installed, out of date」と出す | PR #131。2026-12-21 に同じ警告が出ることを確かめた |

- **計画**: PR #131 は、2〜4 を別の PR で扱う想定と書いている。扱う時期は未記載。
- 1 をどう解くかは未記載。
