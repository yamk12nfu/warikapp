import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { addExpense, convexRow, currentMember, newMark, signedBalance } from './support.ts';

// features/manual-expense.md の manual-save(入口 = URL 直打ち)
test('支出の手入力: 登録するとホーム・詳細・DB に出る', { session: 'starter' }, async ({ app, browser, screen }) => {
  const mark = newMark();
  await app.open('/');
  const before = await signedBalance(screen);

  await addExpense(screen, browser, mark, 250);

  const row = screen.getByRole('link').filter({ hasText: `${mark} ストア` });
  await expect(row).toContainText('検証エージェント(あなた)が支払い');
  await expect(row).toContainText('¥250');
  // 200件の上限に当たっているときは差額が動かなくても正しい(手順書のとおり)
  if (!(await screen.getByText(/未精算の支出が多いため/).isVisible())) {
    await expect.poll(() => signedBalance(screen)).toBe(before + 125);
  }

  await row.tap();
  await expect(browser).toHaveURL(/\/expenses\/[a-z0-9]+$/);
  const id = new URL(await browser.url()).pathname.split('/').pop()!;
  await expect(screen.getByText(`${mark} ストア`).first()).toBeVisible();
  const item = screen.getByRole('listitem').filter({ hasText: `${mark} 牛乳` }).first();
  await expect(item).toContainText('¥250');
  const { coupleId } = await currentMember(browser);
  expect(await convexRow('expenses', id, coupleId)).toMatchObject({
    storeName: `${mark} ストア`, totalAmount: 250, status: 'confirmed', items: [{ name: `${mark} 牛乳`, price: 250 }],
  });
});
