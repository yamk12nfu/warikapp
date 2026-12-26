import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, type Screen } from 'e2e';
import type { Browser } from '@e2e-dev/web';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));

export const USERS = {
  starter: 'warikapp-verify-agent',
  partner: 'warikapp-verify-stack-partner-0113',
} as const;

/** 登録のたびに作る一意マーカー(verify-warikapp の「証拠の基準 4」と同じ形)。 */
export function newMark(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  );
  return `検証${p.month}${p.day}${p.hour}${p.minute}${p.second}`;
}

interface ClerkLike {
  client: { signIn: { create(p: { strategy: 'ticket'; ticket: string }): Promise<{ createdSessionId: string | null }> } };
  setActive(p: { session: string | null }): Promise<void>;
}

/** 既存の検証用ユーザーでログインする。世帯が無ければ(/setup に着けば)作らずに失敗させる。 */
export async function signIn(browser: Browser, baseUrl: string, user: keyof typeof USERS): Promise<void> {
  // 先に Clerk の画面を離れる。開いたままだと、消した cookie を Clerk が書き戻す。
  await browser.goto('about:blank');
  await browser.clearCookies();
  const { stdout } = await run(
    'node', ['.claude/skills/verify-warikapp/scripts/clerk-login-url.mjs', new URL(baseUrl).origin],
    { cwd: root, env: { ...process.env, WARIKAPP_VERIFY_EXTERNAL_ID: USERS[user] } },
  );
  const ticket = new URL(stdout.trim()).searchParams.get('__clerk_ticket')!;
  await browser.goto('/login');
  await expect.poll(() => browser.evaluate<boolean>('window.Clerk?.loaded === true')).toBe(true);
  // 別の場所へ転送されていたら、チケットを渡さない
  if (new URL(await browser.url()).origin !== new URL(baseUrl).origin) throw new Error('/login がアプリの外へ転送された');
  // チケット付き URL を開くと、遷移先として report.json と trace.md に URL ごと残る。
  // そのため URL には載せず、画面の Clerk に直接渡す。
  await browser.evaluate(async (t: string) => {
    const clerk = (window as unknown as { Clerk: ClerkLike }).Clerk;
    const result = await clerk.client.signIn.create({ strategy: 'ticket', ticket: t });
    await clerk.setActive({ session: result.createdSessionId });
    return null;
  }, ticket);
  await browser.goto('/');
  await expect(browser).toHaveURL('/', { timeout: 30_000 });
  await expect
    .poll(() => browser.evaluate<string | null>('window.Clerk?.user?.externalId ?? null'))
    .toBe(USERS[user]);
}

async function convexData(table: string, ...args: string[]): Promise<Record<string, unknown>[]> {
  const { stdout } = await run(
    'npx', ['convex', 'data', table, ...args, '--format', 'jsonl'], { cwd: root, maxBuffer: 32 * 1024 * 1024 },
  );
  return stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Record<string, unknown>);
}

export interface Member { _id: string; coupleId: string }

/** 今ログインしている人の、有効な members の行。 */
export async function currentMember(browser: Browser): Promise<Member> {
  await expect.poll(() => browser.evaluate<boolean>('Boolean(window.Clerk?.user)')).toBe(true);
  const userId = await browser.evaluate<string>('window.Clerk.user.id');
  const mine = (await convexData('members', '--limit', '1000'))
    .filter((r) => r.leftAt == null && String(r.tokenIdentifier ?? '').endsWith(`|${userId}`));
  if (mine.length !== 1) throw new Error(`有効な members の行が ${mine.length} 件`);
  return { _id: String(mine[0]._id), coupleId: String(mine[0].coupleId) };
}

/** 画面から取った ID の行を Convex dev から読む。自分の世帯の行でなければ、中身を出さずに失敗させる。 */
export async function convexRow(
  table: 'expenses' | 'settlements', id: string, coupleId: string,
): Promise<Record<string, unknown>> {
  const row = (await convexData(table, '--limit', '50', '--order', 'desc'))
    .find((r) => r._id === id && r.coupleId === coupleId);
  if (!row) throw new Error(`${table} の新しい50行に、この世帯の対象の行が無い`);
  return row;
}

export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

/** ホームの未精算差額。検証エージェントの受け取り側を正とする。 */
export async function signedBalance(screen: Screen): Promise<number> {
  const card = screen.getByRole('link').filter({ hasText: '未精算差額' });
  await expect(card).toContainText(/¥[\d,]+/);
  const text = (await card.textContent()) ?? '';
  const amount = Number(/未精算差額\s*¥([\d,]+)/.exec(text)?.[1]?.replaceAll(',', ''));
  if (Number.isNaN(amount)) throw new Error('未精算差額を読み取れない');
  return text.includes('あなたが') ? -amount : amount;
}

/** 手入力フォームで折半の支出を1件登録し、ホームに戻るところまで。 */
export async function addExpense(screen: Screen, browser: Browser, mark: string, price: number): Promise<void> {
  await browser.goto('/expenses/new/manual');
  await expect(screen.getByRole('heading', '支出を手入力')).toBeVisible();
  const submit = screen.getByRole('button', 'この支出を登録する');
  await expect(submit).toBeDisabled();
  await screen.getByLabel('店名・名目(任意)').fill(`${mark} ストア`);
  await screen.getByLabel('品目名').fill(`${mark} 牛乳`);
  await screen.getByLabel('金額').fill(String(price));
  await expect(screen.getByText(`あなた → 検証パートナー ${yen(price / 2)}`)).toBeVisible();
  await submit.tap();
  await expect(browser).toHaveURL('/');
}
