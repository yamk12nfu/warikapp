import { v } from "convex/values";
import { dateInJst } from "../lib/date";
import { calcNetBalance } from "../lib/settlement";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { listActiveMembers } from "./lib/members";
import { phaseOf } from "./lib/settlementScope";
import { collectUnsettled } from "./settlements";

const REMINDER_INTERVAL_DAYS = 30;

async function hasSubscription(ctx: MutationCtx, coupleId: Id<"couples">) {
  const subscription = await ctx.db
    .query("pushSubscriptions")
    .withIndex("by_coupleId", (q) => q.eq("coupleId", coupleId))
    .first();
  return subscription !== null;
}

export const sweep = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("couples")
      .paginate({ numItems: 25, cursor: cursor ?? null });
    for (const { _id: coupleId } of page.page) {
      if (!(await hasSubscription(ctx, coupleId))) continue;
      // 未精算支出だけで最大約7MB読むため、世帯ごとにトランザクションを分ける。
      await ctx.scheduler.runAfter(
        0,
        internal.settlementReminders.remindCouple,
        { coupleId },
      );
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.settlementReminders.sweep, {
        cursor: page.continueCursor,
      });
    }
    return null;
  },
});

export const remindCouple = internalMutation({
  args: { coupleId: v.id("couples") },
  handler: async (ctx, { coupleId }) => {
    const couple = await ctx.db.get("couples", coupleId);
    if (couple === null) return null;

    const now = Date.now();
    const cutoff = dateInJst(now, -REMINDER_INTERVAL_DAYS);
    if (
      couple.settlementReminderSentAt !== undefined &&
      dateInJst(couple.settlementReminderSentAt) > cutoff
    ) {
      return null;
    }

    const members = await listActiveMembers(ctx, coupleId);
    if (members.length < 2 || !(await hasSubscription(ctx, coupleId))) {
      return null;
    }

    // 確認待ちの間は次の精算を開始できないため、最新の1件だけで判定できる。
    const latest = await ctx.db
      .query("settlements")
      .withIndex("by_coupleId", (q) => q.eq("coupleId", coupleId))
      .order("desc")
      .first();
    if (latest !== null) {
      if (phaseOf(latest) === "pending") return null;
      if (dateInJst(latest.confirmedAt ?? latest._creationTime) > cutoff) {
        return null;
      }
    }

    const { expenses } = await collectUnsettled(ctx, coupleId);
    const confirmed = expenses.filter(
      (expense) => expense.status === "confirmed",
    );
    if (confirmed.length === 0) return null;
    // 初回の精算までは、購入日順に並んだ確定支出の先頭を起点にする。
    if (latest === null && confirmed[0].purchasedAt > cutoff) return null;
    const memberIds = members.map((member) => member._id);
    if (calcNetBalance(memberIds[0], memberIds[1], confirmed).amount === 0) {
      return null;
    }

    await ctx.db.patch("couples", coupleId, { settlementReminderSentAt: now });
    await ctx.scheduler.runAfter(0, internal.pushSend.settlementReminder, {
      memberIds,
    });
    return null;
  },
});
