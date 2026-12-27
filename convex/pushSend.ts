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
  return { vapidDetails: { subject, publicKey, privateKey } };
}

async function sendToMembers(
  ctx: ActionCtx,
  memberIds: Id<"members">[],
  notification: ReturnType<typeof buildSettlementRequestPayload>,
  options: RequestOptions,
) {
  const payload = JSON.stringify(notification);
  for (const memberId of memberIds) {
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
  return null;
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
    return await sendToMembers(
      ctx,
      [details.memberId],
      buildSettlementRequestPayload(details),
      options,
    );
  },
});

export const settlementReminder = internalAction({
  args: { memberIds: v.array(v.id("members")) },
  handler: async (ctx, { memberIds }): Promise<null> => {
    const options = pushOptions();
    if (!options) return null;
    return await sendToMembers(
      ctx,
      memberIds,
      buildSettlementReminderPayload(),
      options,
    );
  },
});
