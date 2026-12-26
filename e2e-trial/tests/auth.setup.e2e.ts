import { test } from '@e2e-dev/web';
import { currentMember, signIn } from './support.ts';

test.setup('2人が同じ世帯だと確かめ、検証エージェントでログインする', { sessions: ['starter'] }, async ({ app, browser, session }) => {
  // 表示名は世帯の証明にならない。書き込む前に coupleId で確かめる(SKILL.md の Drive)
  await signIn(browser, app.baseUrl!, 'partner');
  const partner = await currentMember(browser);
  await signIn(browser, app.baseUrl!, 'starter');
  const starter = await currentMember(browser);
  if (partner.coupleId !== starter.coupleId) throw new Error('検証用の2人が同じ世帯にいない');
  await session.save('starter');
});
