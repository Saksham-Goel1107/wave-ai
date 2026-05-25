/* eslint-disable @typescript-eslint/no-explicit-any */
import { checkGenerationLimit } from "@/app/actions/action";
import { getPublicBillingPlans } from "@/lib/billing-plans";
import {
  createLemonSqueezyCheckout,
  getLemonSqueezyCustomerPortalUrl,
  updateLemonSqueezySubscription,
  getLemonSqueezyEnv,
} from "@/lib/lemonsqueezy";
import { PLAN_ENUM } from "@/lib/constant";
import { getAuthUser } from "@/lib/hono/hono-middlware";
import prisma from "@/lib/prisma";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

const upgradeSchema = z.object({
  plan: z.enum([PLAN_ENUM.PLUS, PLAN_ENUM.PREMIUM]),
  callbackUrl: z.string().min(1),
});

const getAllowedOrigin = () => {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  );
};

const getSafeCallbackUrl = (callbackUrl: string): string => {
  const fallback = getAllowedOrigin();

  try {
    const input = new URL(callbackUrl);
    const allowed = new URL(fallback);

    if (input.origin !== allowed.origin) {
      return `${allowed.origin}/billing`;
    }

    return input.toString();
  } catch {
    return `${new URL(fallback).origin}/billing`;
  }
};

export const subscriptionRoute = new Hono()
  .get("/plans", async (c) => {
    return c.json({
      success: true,
      data: getPublicBillingPlans(),
    });
  })
  .post(
    "/upgrade",
    zValidator("json", upgradeSchema),
    getAuthUser,
    async (c) => {
      try {
        const body = c.req.valid("json");
        const user = c.get("user");

        const existingSubscription = await prisma.subscription.findFirst({
          where: {
            referenceId: user.id,
          },
        });

        const isActivePaid = existingSubscription && 
          existingSubscription.lemonSubscriptionId && 
          (existingSubscription.status === "active" || existingSubscription.status === "on_trial" || existingSubscription.status === "paid");

        if (existingSubscription && existingSubscription.plan === body.plan && isActivePaid) {
          throw new HTTPException(400, {
            message: `You are already on the ${body.plan} plan`,
          });
        }

        const callbackUrl = getSafeCallbackUrl(body.callbackUrl);

        if (isActivePaid && existingSubscription.lemonSubscriptionId) {
          // Upgrade or downgrade subscription using the Lemon Squeezy API
          const variantId = body.plan === PLAN_ENUM.PLUS 
            ? getLemonSqueezyEnv().plusVariantId 
            : getLemonSqueezyEnv().premiumVariantId;
          
          try {
            await updateLemonSqueezySubscription(
              existingSubscription.lemonSubscriptionId,
              variantId
            );

            // Update the database record directly for immediate UX feedback
            await prisma.subscription.update({
              where: {
                referenceId: user.id,
              },
              data: {
                plan: body.plan,
              },
            });

            return c.json({
              success: true,
              checkoutUrl: undefined,
            });
          } catch (err) {
            console.error("Failed to update subscription in LemonSqueezy, falling back to checkout...", err);
          }
        }

        // First time subscription, redirect to checkout
        const checkoutUrl = await createLemonSqueezyCheckout({
          userId: user.id,
          userEmail: user.email,
          userName: user.name,
          plan: body.plan,
          successUrl: `${callbackUrl}?success=true`,
          cancelUrl: `${callbackUrl}?error=true`,
        });

        return c.json({
          success: true,
          checkoutUrl,
        });
      } catch (error: any) {
        console.log(error);
        if (error instanceof HTTPException) {
          throw error;
        }
        throw new HTTPException(500, {
          message: error?.message || "Failed to upgrade subscription, please try again.",
        });
      }
    }
  )
  .get("/generations", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const data = await checkGenerationLimit(user.id);
      return c.json({
        success: true,
        data,
      });
    } catch (error) {
      if (error instanceof HTTPException) {
        throw error;
      }
      throw new HTTPException(500, {
        message: "Failed to retrieve generations data.",
      });
    }
  })
  .get("/portal", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const subscription = await prisma.subscription.findFirst({
        where: {
          referenceId: user.id,
          status: {
            in: ["active", "on_trial", "paid"],
          },
        },
      });

      if (!subscription?.lemonSubscriptionId) {
        throw new HTTPException(404, {
          message: "No active paid subscription found",
        });
      }

      const portalUrl = await getLemonSqueezyCustomerPortalUrl(
        subscription.lemonSubscriptionId
      );

      if (!portalUrl) {
        throw new HTTPException(404, {
          message: "No customer portal URL available",
        });
      }

      return c.json({
        success: true,
        portalUrl,
      });
    } catch (error) {
      if (error instanceof HTTPException) {
        throw error;
      }

      throw new HTTPException(500, {
        message: "Failed to retrieve customer portal URL.",
      });
    }
  });
