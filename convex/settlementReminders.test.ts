/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sendNotification, WebPushError } from "web-push";
import { api, internal } from "./_generated/api";
import schema from "./schema";

vi.mock("web-push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("web-push")>()),
  sendNotification: vi.fn(),
}));

const modules = import.meta.glob("./**/*.ts");
const aliceEndpoint = "https://push.example.com/alice";
const bobEndpoint = "https://push.example.com/bob";
const keys = { p256dh: "public-key", auth: "auth-key" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-30T12:00:00+09:00"));
  vi.stubEnv("VAPID_PUBLIC_KEY", "public");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
  vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.mocked(sendNotification).mockReset();
});

async function setupCouple() {
  const t = convexTest(schema, modules);
  const alice = t.withIdentity({ subject: "alice" });
  const bob = t.withIdentity({ subject: "bob" });
  const { code } = await alice.mutation(api.couples.createCouple, {
    displayName: "あきこ",
  });
  await bob.mutation(api.couples.joinCouple, { code, displayName: "ぼぶ" });
  const { self, partner } = await alice.query(api.couples.household, {});
  if (!partner) throw new Error("パートナーが参加できていない");

  async function subscribeBoth() {
    await alice.mutation(api.push.subscribe, { endpoint: aliceEndpoint, keys });
    await bob.mutation(api.push.subscribe, { endpoint: bobEndpoint, keys });
  }

  const shares = [self, partner].map(({ _id }) => ({
    memberId: _id,
    ratioPercent: 50,
  }));
  function addExpense(
    purchasedAt: string,
    paidBy = self._id,
    status: "confirmed" | "draft" = "confirmed",
  ) {
    return alice.mutation(api.expenses.save, {
      paidBy,
      purchasedAt,
      items: [{ name: "食材", price: 5000, quantity: 1, shares }],
      source: "manual",
      status,
    });
  }

  async function startSettlement() {
    const balance = await alice.query(api.settlements.currentBalance, {});
    const { settlementId } = await alice.mutation(api.settlements.start, {
      expectedAmount: balance.amount,
      expectedFromMemberId: balance.fromMemberId,
      expectedExpenseCount: balance.expenseCount,
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    return settlementId;
  }

  return { t, alice, bob, partner, subscribeBoth, addExpense, startSettlement };
}

function notifications() {
  return vi
    .mocked(sendNotification)
    .mock.calls.map(([subscription, payload]) => ({
      endpoint: subscription.endpoint,
      payload: JSON.parse(String(payload)),
    }));
}

test("精算の確認依頼は開始した人の相手だけに従来の文面で届く", async () => {
  const { subscribeBoth, addExpense, startSettlement } = await setupCouple();
  await subscribeBoth();
  await addExpense("2026-01-01");
  await startSettlement();

  expect(notifications()).toEqual([
    {
      endpoint: bobEndpoint,
      payload: {
        title: "精算の確認依頼",
        body: "あきこさんが ¥2,500(1件)の精算を開始しました。内容を確認してください",
        url: "/settlement",
        tag: "settlement-request",
      },
    },
  ]);
});

async function sweep(t: ReturnType<typeof convexTest>, when: string) {
  vi.setSystemTime(new Date(when + "+09:00"));
  await t.mutation(internal.settlementReminders.sweep, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

const reminder = {
  title: "そろそろ精算しませんか",
  body: "前回の精算から1か月以上たちました。差額を確認できます",
  url: "/settlement",
  tag: "settlement-reminder",
};

test("初回は最古の確定支出から日本時間で29日は送らず、30日に二人へ同じ通知を送る", async () => {
  const { t, subscribeBoth, addExpense, partner } = await setupCouple();
  await subscribeBoth();
  await addExpense("2026-01-29");
  await addExpense("2025-12-01", partner._id, "draft");
  await addExpense("2026-01-01");

  await sweep(t, "2026-01-30T23:59");
  expect(sendNotification).not.toHaveBeenCalled();
  await sweep(t, "2026-01-31T00:00");
  const sent = notifications();
  expect(sent).toHaveLength(2);
  expect(sent).toContainEqual({ endpoint: aliceEndpoint, payload: reminder });
  expect(sent).toContainEqual({ endpoint: bobEndpoint, payload: reminder });
});

test("精算開始日や購入日によらず、確認日から日本時間で29日は送らず、30日に送る", async () => {
  vi.setSystemTime(new Date("2025-12-20T12:00:00+09:00"));
  const { t, bob, subscribeBoth, addExpense, startSettlement } =
    await setupCouple();
  await addExpense("2025-12-20");
  const settlementId = await startSettlement();
  vi.setSystemTime(new Date("2026-01-01T23:59:00+09:00"));
  await bob.mutation(api.settlements.confirm, { settlementId });
  await subscribeBoth();
  vi.setSystemTime(new Date("2026-01-30T12:00:00+09:00"));
  await addExpense("2026-01-30");

  await sweep(t, "2026-01-30T23:59");
  expect(sendNotification).not.toHaveBeenCalled();
  await sweep(t, "2026-01-31T00:00");
  expect(sendNotification).toHaveBeenCalledTimes(2);
});

test("差額ゼロで即時完了した精算は作成日を起点にする", async () => {
  vi.setSystemTime(new Date("2026-01-01T23:59:00+09:00"));
  const { t, partner, subscribeBoth, addExpense, startSettlement } =
    await setupCouple();
  await addExpense("2026-01-01");
  await addExpense("2026-01-01", partner._id);
  await startSettlement();
  await subscribeBoth();
  await addExpense("2025-12-01");

  await sweep(t, "2026-01-30T23:59");
  expect(sendNotification).not.toHaveBeenCalled();
  await sweep(t, "2026-01-31T00:00");
  expect(sendNotification).toHaveBeenCalledTimes(2);
});

test("下書きを除いた差額がゼロなら送らない", async () => {
  const { t, partner, subscribeBoth, addExpense } = await setupCouple();
  await subscribeBoth();
  await addExpense("2026-01-01");
  await addExpense("2026-01-01", partner._id);
  await addExpense("2026-01-01", partner._id, "draft");
  await sweep(t, "2026-01-31T20:00");
  expect(sendNotification).not.toHaveBeenCalled();
});

test("確認待ちの精算がある間は別の未精算支出があっても送らない", async () => {
  vi.setSystemTime(new Date("2026-01-01T12:00:00+09:00"));
  const { t, subscribeBoth, addExpense, startSettlement } = await setupCouple();
  await addExpense("2026-01-01");
  await startSettlement();
  await subscribeBoth();
  await addExpense("2026-01-01");
  await sweep(t, "2026-01-31T20:00");
  expect(sendNotification).not.toHaveBeenCalled();
});

test("一人の世帯には送らない", async () => {
  const t = convexTest(schema, modules);
  const alice = t.withIdentity({ subject: "alice" });
  await alice.mutation(api.couples.createCouple, { displayName: "あきこ" });
  await alice.mutation(api.push.subscribe, { endpoint: aliceEndpoint, keys });
  const { self } = await alice.query(api.couples.household, {});
  await alice.mutation(api.expenses.save, {
    paidBy: self._id,
    purchasedAt: "2026-01-01",
    items: [
      {
        name: "食材",
        price: 5000,
        quantity: 1,
        shares: [{ memberId: self._id, ratioPercent: 100 }],
      },
    ],
    status: "confirmed",
  });
  await sweep(t, "2026-03-02T20:00");
  expect(sendNotification).not.toHaveBeenCalled();
});

test("送信日から日本時間で29日は再送せず、30日に再送する", async () => {
  const { t, subscribeBoth, addExpense } = await setupCouple();
  await subscribeBoth();
  await addExpense("2026-01-01");
  await sweep(t, "2026-01-31T23:59");
  expect(sendNotification).toHaveBeenCalledTimes(2);
  await sweep(t, "2026-03-01T23:59");
  expect(sendNotification).toHaveBeenCalledTimes(2);
  await sweep(t, "2026-03-02T00:00");
  expect(sendNotification).toHaveBeenCalledTimes(4);
});

test("購読のない世帯は送信済みにならず、同日でも購読後に届く", async () => {
  const { t, alice, addExpense } = await setupCouple();
  await addExpense("2026-01-01");
  await sweep(t, "2026-01-31T20:00");
  expect(sendNotification).not.toHaveBeenCalled();
  await alice.mutation(api.push.subscribe, { endpoint: aliceEndpoint, keys });
  await sweep(t, "2026-01-31T20:01");
  expect(notifications()).toEqual([
    { endpoint: aliceEndpoint, payload: reminder },
  ]);
});

test.each([404, 410])(
  "期限切れ(%i)の購読だけを削除し、相手にも送る",
  async (status) => {
    const { t, alice, bob, subscribeBoth, addExpense } = await setupCouple();
    await subscribeBoth();
    await addExpense("2026-01-01");
    vi.mocked(sendNotification).mockImplementation(async ({ endpoint }) => {
      if (endpoint === aliceEndpoint) {
        throw new WebPushError("期限切れ", status, {}, "", endpoint);
      }
      return { statusCode: 201, headers: {}, body: "" };
    });
    await sweep(t, "2026-01-31T20:00");
    expect(notifications()).toContainEqual({
      endpoint: bobEndpoint,
      payload: reminder,
    });
    expect(
      await alice.query(api.push.isSubscribed, { endpoint: aliceEndpoint }),
    ).toBe(false);
    expect(
      await bob.query(api.push.isSubscribed, { endpoint: bobEndpoint }),
    ).toBe(true);
  },
);

test("片方の通知先が応答しなくても相手に送る", async () => {
  const { t, subscribeBoth, addExpense } = await setupCouple();
  await subscribeBoth();
  await addExpense("2026-01-01");
  let release = () => {};
  vi.mocked(sendNotification).mockImplementation(({ endpoint }) => {
    const sent = { statusCode: 201, headers: {}, body: "" };
    if (endpoint !== aliceEndpoint) return Promise.resolve(sent);
    return new Promise((resolve) => {
      release = () => resolve(sent);
    });
  });

  const swept = sweep(t, "2026-01-31T20:00");
  await vi.waitFor(() =>
    expect(notifications()).toContainEqual({
      endpoint: bobEndpoint,
      payload: reminder,
    }),
  );
  release();
  await swept;
});
