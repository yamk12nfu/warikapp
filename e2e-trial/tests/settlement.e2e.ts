import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { addExpense, convexRow, newMark, signIn } from './support.ts';

// features/settlement.md の settle-start → settle-confirm
test('精算: 開始して相手が確認すると完了する', { session: 'starter' }, async ({ app, browser, screen }) => {
  const mark = newMark();
  const target = screen.getByRole('listitem').filter({ hasText: `${mark} ストア` });
  await app.open('/');
  await addExpense(screen, browser, mark, 250);

  // 開始: 対象に入っていることを見てから、金額を控えて始める
  await browser.goto('/settlement');
  await expect(screen.getByRole('heading', '精算', { level: 1 })).toBeVisible();
  await expect(target).toContainText('立て替え ¥125');
  const amount = (await screen.getByText(/^¥[\d,]+$/).first().textContent())!;
  await screen.getByLabel('メモ(任意)').fill(`${mark} 精算`);
  await screen.getByRole('button', '精算する').tap();
  await expect(browser).toHaveURL('/');
  const waiting = screen.getByRole('link').filter({ hasText: '検証パートナーさんの確認待ちです' });
  await expect(waiting).toContainText(amount);

  // 確認: 相手に切り替える。同じマーカーの支出が見えることが、同じ世帯にいる証拠になる
  await signIn(browser, app.baseUrl!, 'partner');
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
  await expect(done.getByRole('button', 'この精算を取り消す')).toBeVisible();
  const href = (await done.getByRole('link').getAttribute('href'))!;
  expect(await convexRow('settlements', href.split('/').pop()!)).toMatchObject({
    status: 'completed', memo: `${mark} 精算`,
  });
});
