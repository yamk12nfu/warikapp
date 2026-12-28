<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

## Before reading the docs above

Both doc sets live in `node_modules/`, so they do not exist right after a clone
or in a new git worktree. If they are missing, run `npm ci` first.

## Adding or updating dependencies

Use npm 12 (`npx npm@12.2.3 install <pkg>`, then `npx npm@12.2.3 ci` to check the
lockfile), also for `update` and `audit fix`. npm 10 ignores the 7-day release-age rule in `.npmrc`. Exceptions: `docs/wiki/dependency-install.md`.

Next.js upgrade reminders (the managed block below) are not a request to
upgrade: tell the user, and apply the same rules when they agree.

## Convex skills and production

The `convex-*` skills are vendored from upstream, and several of them deploy,
migrate, seed or set env vars without asking first. This rule wins over them:
get the user's explicit yes, each time, before anything that touches the
production Convex deployment. Pass secrets to `npx convex env set NAME` without
the value on the command line.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
