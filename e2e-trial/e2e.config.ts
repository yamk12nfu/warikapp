import { readFileSync } from 'node:fs';
import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// サーバーは verify-warikapp の `verify.sh launch` で起動したものを使う(dev の Convex / Clerk だけを見る)。
const url = process.env.APP_URL ?? 'http://localhost:3100';
if (new URL(url).hostname !== 'localhost') throw new Error('APP_URL は localhost だけ。本番には向けない');

// Convex CLI は deploy key があると CONVEX_DEPLOYMENT=dev: より優先する。どちらの置き場所でも拒否する。
const envFile = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
for (const name of ['CONVEX_DEPLOY_KEY', 'CONVEX_DEPLOYMENT_TOKEN']) {
  if (process.env[name] || new RegExp(`^${name}=`, 'm').test(envFile)) throw new Error(`${name} があると dev 以外に向きうるので動かさない`);
}
if (!(process.env.CONVEX_DEPLOYMENT ?? 'dev:').startsWith('dev:')
  || !/^CONVEX_DEPLOYMENT=["']?dev:/m.test(envFile)
  || !/^NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=["']?pk_test_/m.test(envFile)) {
  throw new Error('Convex は dev:、Clerk は pk_test_ の設定だけで動かす');
}

// agents を書かないので、AI のモデルは設定されない。
export default {
  targets: [{ engine: web({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo' }), app: { url } }],
  timeout: 120_000,
  assertionTimeout: 15_000,
  retries: 0,
  workers: 1,
} satisfies E2EConfig;
