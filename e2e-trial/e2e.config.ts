import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// サーバーは verify-warikapp の `verify.sh launch` で起動したものを使う(dev の Convex / Clerk だけを見る)。
const url = process.env.APP_URL ?? 'http://localhost:3100';
if (new URL(url).hostname !== 'localhost') throw new Error('APP_URL は localhost だけ。本番には向けない');

// agents を書かないので、AI のモデルは設定されない。
export default {
  targets: [{ engine: web({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo' }), app: { url } }],
  timeout: 120_000,
  assertionTimeout: 15_000,
  retries: 0,
  workers: 1,
} satisfies E2EConfig;
