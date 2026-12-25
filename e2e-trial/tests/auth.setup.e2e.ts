import { test } from '@e2e-dev/web';
import { signIn } from './support.ts';

test.setup('検証エージェントでログインする', { sessions: ['starter'] }, async ({ app, browser, session }) => {
  await signIn(browser, app.baseUrl!, 'starter');
  await session.save('starter');
});
