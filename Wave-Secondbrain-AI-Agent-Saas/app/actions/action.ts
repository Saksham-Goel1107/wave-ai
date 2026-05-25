"use server";
import { PLAN_ENUM } from "@/lib/constant";
import { AUTO_CHAT_MODEL_ID } from "@/lib/ai/models";
import { createOpenRouterChatModel } from "@/lib/ai/providers";
import { getBillingPlanByName } from "@/lib/billing-plans";
import prisma from "@/lib/prisma";
import { generateText, type UIMessage } from "ai";
import { HTTPException } from "hono/http-exception";

export async function generateTitleForUserMessage({
  message,
}: {
  message: UIMessage;
}) {
  try {
    const { text } = await generateText({
      model: createOpenRouterChatModel(AUTO_CHAT_MODEL_ID),
      system: `\n
    - you will generate a short title based on the first message a user begins a conversation with
    - ensure it is not more than 80 characters long
    - the title should be a summary of the user's message
    - do not use quotes or colons`,
      prompt: JSON.stringify(message),
    });
    return text;
  } catch (error) {
    console.log("Tile ai error", error);
    return "Untitled";
  }
}

export async function createDefaultSubscription(
  userId: string,
  lemonCustomerId?: string
) {
  try {
    const subscription = await prisma.subscription.upsert({
      where: {
        referenceId: userId,
      },
      update: {
        lemonCustomerId: lemonCustomerId ?? undefined,
      },
      create: {
        referenceId: userId,
        plan: PLAN_ENUM.FREE,
        lemonCustomerId,
        status: "active",
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return { success: true, subscription };
  } catch (error) {
    console.log(error);
    return {
      success: false,
      error: "Failed to create subscription",
    };
  }
}

export async function checkGenerationLimit(userId: string) {
  const subscription = await prisma.subscription.findFirst({
    where: {
      referenceId: userId,
      status: {
        in: ["active", "on_trial", "paid", "trialing"],
      },
    },
  });

  if (!subscription) {
    throw new HTTPException(404, { message: "No active subscription" });
  }

  const plan = getBillingPlanByName(subscription.plan);

  const periodStart = subscription.periodStart ?? new Date(0);
  const periodEnd = subscription.periodEnd ?? new Date();

  const generationCount = await prisma.message.count({
    where: {
      chat: { userId },
      role: "assistant",
      createdAt: {
        gte: periodStart,
        lte: periodEnd,
      },
    },
  });

  const isAllowed =
    plan.limits.generations === Infinity ||
    generationCount < plan.limits.generations;

  const maxLimit = Math.max(0, plan.limits.generations - generationCount);

  const hasPaidSubscription = !!(
    subscription.lemonSubscriptionId ?? subscription.stripeSubscriptionId
  );

  return {
    isAllowed,
    hasPaidSubscription,
    plan: subscription.plan,
    generationsUsed: generationCount,
    generationsLimit:
      plan.limits.generations === Infinity ? null : plan.limits.generations,
    remainingGenerations:
      plan.limits.generations === Number.POSITIVE_INFINITY
        ? "Unlimited"
        : maxLimit,
  };
}
