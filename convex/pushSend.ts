"use node";

import { v } from "convex/values";
import { WebPushError, sendNotification, type RequestOptions } from "web-push";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, type ActionCtx } from "./_generated/server";
import {
  buildSettlementReminderPayload,
  buildSettlementRequestPayload,
  shouldDropSubscription,
} from "../lib/push";

function pushOptions(): RequestOptions | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    console.warn("Web Push は VAPID 環境変数が未設定のため送信しません");
    return null;
  }
  return {
    vapidDetails: { subject, publicKey, privateKey },
    // 応答しない通知先で止まらず、残りの端末への送信に進む
    timeout: 10_000,
  };
}

async function sendToMember(
  ctx: ActionCtx,
  memberId: Id<"members">,
  payload: string,
  options: RequestOptions,
): Promise<void> {
  const subscriptions = await ctx.runQuery(internal.push.listForMember, {
    memberId,
  });
  for (const subscription of subscriptions) {
    try {
      await sendNotification(subscription, payload, options);
    } catch (error) {
      const statusCode =
        error instanceof WebPushError ? error.statusCode : undefined;
      if (shouldDropSubscription(statusCode)) {
        try {
          await ctx.runMutation(internal.push.removeByEndpoint, {
            endpoint: subscription.endpoint,
            memberId,
          });
        } catch (cleanupError) {
          console.error(
            "期限切れの Web Push 購読を削除できませんでした",
            cleanupError,
          );
        }
        continue;
      }
      console.error("Web Push 通知を送信できませんでした", error);
    }
  }
}

export const settlementRequested = internalAction({
  args: { settlementId: v.id("settlements") },
  handler: async (ctx, args): Promise<null> => {
    const options = pushOptions();
    if (!options) return null;

    const details = await ctx.runQuery(
      internal.push.settlementRequestDetails,
      args,
    );
    if (details === null) return null;
    await sendToMember(
      ctx,
      details.memberId,
      JSON.stringify(buildSettlementRequestPayload(details)),
      options,
    );
    return null;
  },
});

export const settlementReminder = internalAction({
  args: { memberIds: v.array(v.id("members")) },
  handler: async (ctx, { memberIds }): Promise<null> => {
    const options = pushOptions();
    if (!options) return null;
    const payload = JSON.stringify(buildSettlementReminderPayload());
    // 片方の通知先が応答しなくても、もう片方に届くよう並行して送る
    await Promise.all(
      memberIds.map((memberId) => sendToMember(ctx, memberId, payload, options)),
    );
    return null;
  },
});
