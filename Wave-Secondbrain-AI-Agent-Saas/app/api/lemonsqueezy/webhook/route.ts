import { PLAN_ENUM, type PlanEnumType } from "@/lib/constant";
import { getLemonSqueezyEnv } from "@/lib/lemonsqueezy";
import prisma from "@/lib/prisma";
import crypto from "crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const parseDate = (value: unknown): Date | undefined => {
  if (!value || typeof value !== "string") {
    return undefined;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  return date;
};

const mapPlanFromVariant = (variantId: string): PlanEnumType => {
  const env = getLemonSqueezyEnv();

  if (variantId === env.plusVariantId) {
    return PLAN_ENUM.PLUS;
  }

  if (variantId === env.premiumVariantId) {
    return PLAN_ENUM.PREMIUM;
  }

  return PLAN_ENUM.FREE;
};

const isSignatureValid = (rawBody: string, signature: string): boolean => {
  const { webhookSecret } = getLemonSqueezyEnv();

  const digest = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const left = Buffer.from(digest, "hex");
  const right = Buffer.from(signature, "hex");

  if (left.length !== right.length) {
    return false;
  }

  return crypto.timingSafeEqual(left, right);
};

export async function POST(req: Request) {
  try {
    const signature = req.headers.get("x-signature");
    if (!signature) {
      return NextResponse.json({ message: "Missing signature" }, { status: 401 });
    }

    const rawBody = await req.text();
    if (!isSignatureValid(rawBody, signature)) {
      return NextResponse.json({ message: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      meta?: {
        event_name?: string;
        custom_data?: {
          user_id?: string;
        };
      };
      data?: {
        id?: string;
        attributes?: {
          status?: string;
          variant_id?: number | string;
          customer_id?: number | string;
          renews_at?: string;
          ends_at?: string;
          trial_ends_at?: string;
          created_at?: string;
          user_email?: string;
          cancelled?: boolean;
          // Present on invoice/payment events — the real subscription ID
          subscription_id?: number | string;
        };
      };
    };

    const event = payload.meta?.event_name;
    if (!event || !payload.data?.id) {
      return NextResponse.json({ message: "Ignored webhook" }, { status: 200 });
    }

    const attributes = payload.data.attributes ?? {};
    let lemonSubscriptionId = String(payload.data.id);

    // For payment/invoice events the top-level data.id is the INVOICE id.
    // The real subscription id is in attributes.subscription_id.
    const isPaymentEvent =
      event.startsWith("subscription_payment_") ||
      event.startsWith("subscription_invoice_");

    if (isPaymentEvent && attributes.subscription_id) {
      lemonSubscriptionId = String(attributes.subscription_id);
    }

    const lemonCustomerId = attributes.customer_id
      ? String(attributes.customer_id)
      : undefined;

    let userId = payload.meta?.custom_data?.user_id;

    // 1. Try to find subscription by lemonSubscriptionId or lemonCustomerId first
    let existingSub: { referenceId: string; plan: string } | null = null;
    if (!userId || isPaymentEvent) {
      existingSub = await prisma.subscription.findFirst({
        where: {
          OR: [
            { lemonSubscriptionId },
            ...(lemonCustomerId ? [{ lemonCustomerId }] : []),
          ],
        },
        select: { referenceId: true, plan: true },
      });
      if (existingSub && !userId) {
        userId = existingSub.referenceId;
      }
    }

    // 2. Fall back to email lookup
    if (!userId && attributes.user_email) {
      const user = await prisma.user.findUnique({
        where: {
          email: attributes.user_email,
        },
      });
      userId = user?.id;
    }

    if (!userId) {
      console.warn(`No user mapping found for LemonSqueezy subscription: ${lemonSubscriptionId}`);
      return NextResponse.json({ message: "No user mapping found" }, { status: 200 });
    }

    // For invoice/payment events, variant_id is not present in the payload.
    // Fall back to the plan already stored for this subscription in the DB.
    const variantId = attributes.variant_id ? String(attributes.variant_id) : "";
    const status = attributes.status ?? "active";

    // Revert to free if the subscription is not active or trialling
    const isActive = status === "active" || status === "on_trial" || status === "paid" || status === "trialing";

    // Resolve plan: prefer variant mapping; fall back to existing DB plan for payment events
    let plan: PlanEnumType;
    if (variantId) {
      plan = isActive ? mapPlanFromVariant(variantId) : PLAN_ENUM.FREE;
    } else if (isActive && isPaymentEvent && existingSub?.plan) {
      // Keep the plan that's already in the DB — don't downgrade on a payment success event
      plan = existingSub.plan as PlanEnumType;
    } else {
      plan = isActive ? PLAN_ENUM.FREE : PLAN_ENUM.FREE;
    }

    const dbStatus = isActive ? (status === "paid" ? "active" : status) : status;

    await prisma.subscription.upsert({
      where: {
        referenceId: userId,
      },
      update: {
        plan,
        status: dbStatus,
        lemonCustomerId: lemonCustomerId || undefined,
        lemonSubscriptionId: isActive ? lemonSubscriptionId : null,
        periodStart: parseDate(attributes.created_at),
        periodEnd: parseDate(attributes.renews_at ?? attributes.ends_at),
        trialEnd: parseDate(attributes.trial_ends_at),
        cancelAtPeriodEnd: attributes.cancelled ?? false,
      },
      create: {
        referenceId: userId,
        plan,
        status: dbStatus,
        lemonCustomerId: lemonCustomerId || undefined,
        lemonSubscriptionId: isActive ? lemonSubscriptionId : null,
        periodStart: parseDate(attributes.created_at) ?? new Date(),
        periodEnd: parseDate(attributes.renews_at ?? attributes.ends_at),
        trialEnd: parseDate(attributes.trial_ends_at),
        cancelAtPeriodEnd: attributes.cancelled ?? false,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("LemonSqueezy webhook error", error);
    return NextResponse.json(
      { message: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
