"server-only";

import { PLAN_ENUM, type PlanEnumType } from "./constant";

export type BillingPlan = {
  id: number;
  name: PlanEnumType;
  price: number;
  priceId?: string;
  features: string[];
  limits: {
    generations: number;
  };
};

export type PublicBillingPlan = Omit<BillingPlan, "priceId">;

const getRequiredEnv = (key: string): string => {
  const value = process.env[key];
  if (!value || !value.trim()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return "placeholder_" + key.toLowerCase();
  }

  return value.trim().replace(/^['"]|['"]$/g, "");
};

const billingPlans: BillingPlan[] = [
  {
    id: 1,
    name: PLAN_ENUM.FREE,
    price: 0,
    features: [
      "10 AI generations per month",
      "Basic assistant access",
      "Limited notes creation",
      "Access to core features",
      "Community access",
      "Single user only",
    ],
    limits: {
      generations: 10,
    },
  },
  {
    id: 2,
    name: PLAN_ENUM.PLUS,
    price: 12,
    priceId: getRequiredEnv("LEMONSQUEEZY_PLUS_VARIANT_ID"),
    features: [
      "300 AI generations per month",
      "Unlimited notes creation",
      "Priority assistant access",
      "Access to all features",
      "AI Advanced search & web tools",
    ],
    limits: {
      generations: 300,
    },
  },
  {
    id: 3,
    name: PLAN_ENUM.PREMIUM,
    price: 24,
    priceId: getRequiredEnv("LEMONSQUEEZY_PREMIUM_VARIANT_ID"),
    features: [
      "1,000 AI generations per month",
      "Unlimited notes creation",
      "Priority support",
      "Access to all features",
      "AI Advanced search & web tools",
      "Dedicated model routing",
    ],
    limits: {
      generations: 1000,
    },
  },
];

export const getBillingPlans = (): BillingPlan[] => billingPlans;

export const getPublicBillingPlans = (): PublicBillingPlan[] =>
  billingPlans.map(({ priceId, ...plan }) => plan);

export const getBillingPlanByName = (name: PlanEnumType): BillingPlan => {
  const plan = billingPlans.find((entry) => entry.name === name);
  if (!plan) {
    throw new Error(`Unknown billing plan: ${name}`);
  }

  return plan;
};