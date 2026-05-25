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
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const billingPlans: BillingPlan[] = [
  {
    id: 1,
    name: PLAN_ENUM.FREE,
    price: 0,
    features: [
      "20 AI generations per month",
      "Basic support",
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
      "Priority support",
      "Access to all features",
      "AI Advanced search",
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
      "Unlimited AI generations",
      "Unlimited notes creation",
      "Priority support",
      "Early access to new features",
      "AI Advanced search",
      "Advanced admin & analytics",
      "Custom integrations & API access",
    ],
    limits: {
      generations: Number.POSITIVE_INFINITY,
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