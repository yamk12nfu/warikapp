import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { addExpense, convexRow, currentMember, newMark, signIn, signedBalance, yen } from './support.ts';

// features/settlement.md の settle-start → settle-confirm
test('精算: 開始して相手が確認すると完了する', { session: 'starter' }, async ({ app, browser, screen }) => {
  const mark = newMark();
  const target = screen.getByRole('listitem').filter({ hasText: `${mark} ストア` });
  await app.open('/');
  const starter = await currentMember(browser);
  // 正なら検証エージェントの受け取り。期待する金額と向きは、画面の精算額ではなくここから決める
  const net = (await signedBalance(screen)) + 125;
  if (net === 0) throw new Error('差額が0円になり、確認待ちを挟まずに完了してしまう。先に別の支出を足す');
  const amount = yen(Math.abs(net));
  await addExpense(screen, browser, mark, 250);

  // 開始
  await browser.goto('/settlement');
  await expect(screen.getByRole('heading', '精算', { level: 1 })).toBeVisible();
  await expect(target).toContainText('立て替え ¥125');
  await expect(screen.getByText(/^¥[\d,]+$/).first()).toHaveText(amount);
  await screen.getByLabel('メモ(任意)').fill(`${mark} 精算`);
  await screen.getByRole('button', '精算する').tap();
  await expect(browser).toHaveURL('/');
  const waiting = screen.getByRole('link').filter({ hasText: '検証パートナーさんの確認待ちです' });
  await expect(waiting).toContainText(amount);

  // 確認: 相手に切り替える
  await signIn(browser, app.baseUrl!, 'partner');
  const partner = await currentMember(browser);
  await expect(
    screen.getByRole('link').filter({ hasText: 'あなたの確認待ちです。内容を確認してください' }),
  ).toContainText(amount);
  await browser.goto('/settlement');
  await expect(screen.getByRole('heading', '確認待ちの精算', { level: 1 })).toBeVisible();
  await expect(target).toBeVisible();
  await screen.getByRole('button', '確認して完了').tap();

  // 履歴と DB
  await expect(browser).toHaveURL('/settlements');
  const done = screen.getByRole('listitem').filter({ hasText: `${mark} 精算` });
  await expect(done).toContainText(amount);
  await expect(done).toContainText(net > 0 ? 'あなた → 検証エージェント' : '検証エージェント → あなた');
  await expect(done.getByRole('button', 'この精算を取り消す')).toBeVisible();
  const href = (await done.getByRole('link').getAttribute('href'))!;
  expect(await convexRow('settlements', href.split('/').pop()!, starter.coupleId)).toMatchObject({
    status: 'completed', memo: `${mark} 精算`, amount: Math.abs(net),
    fromMemberId: net > 0 ? partner._id : starter._id,
    toMemberId: net > 0 ? starter._id : partner._id,
  });

  // 開始者に戻ると、確認待ちが消えて差額も残らない
  await signIn(browser, app.baseUrl!, 'starter');
  await expect.poll(() => signedBalance(screen)).toBe(0);
  await expect(waiting).toBeHidden();
});
