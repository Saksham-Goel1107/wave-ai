import { PLAN_ENUM, type PaidPlanEnumType } from "./constant";

type LemonSqueezyEnv = {
  apiKey: string;
  storeId: string;
  plusVariantId: string;
  premiumVariantId: string;
  webhookSecret: string;
};

type LemonSqueezyCheckoutResponse = {
  data?: {
    attributes?: {
      url?: string;
    };
  };
};

const LEMON_BASE_URL = "https://api.lemonsqueezy.com/v1";

const getRequiredEnv = (key: string): string => {
  const value = process.env[key];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value.trim().replace(/^['"]|['"]$/g, "");
};

export const getLemonSqueezyEnv = (): LemonSqueezyEnv => ({
  apiKey: getRequiredEnv("LEMONSQUEEZY_API_KEY"),
  storeId: getRequiredEnv("LEMONSQUEEZY_STORE_ID"),
  plusVariantId: getRequiredEnv("LEMONSQUEEZY_PLUS_VARIANT_ID"),
  premiumVariantId: getRequiredEnv("LEMONSQUEEZY_PREMIUM_VARIANT_ID"),
  webhookSecret: getRequiredEnv("LEMONSQUEEZY_WEBHOOK_SECRET"),
});

const getVariantIdForPlan = (plan: PaidPlanEnumType): string => {
  const env = getLemonSqueezyEnv();

  if (plan === PLAN_ENUM.PLUS) {
    return env.plusVariantId;
  }

  return env.premiumVariantId;
};

const lemonFetch = async <T>(
  path: string,
  init: RequestInit,
  apiKey: string
): Promise<T> => {
  const response = await fetch(`${LEMON_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LemonSqueezy API error (${response.status}): ${text}`);
  }

  return (await response.json()) as T;
};

export const createLemonSqueezyCheckout = async (params: {
  userId: string;
  userEmail: string;
  userName: string;
  plan: PaidPlanEnumType;
  successUrl: string;
  cancelUrl: string;
}): Promise<string> => {
  const env = getLemonSqueezyEnv();
  const variantId = getVariantIdForPlan(params.plan);

  const payload = {
    data: {
      type: "checkouts",
      attributes: {
        checkout_data: {
          email: params.userEmail,
          name: params.userName,
          custom: {
            user_id: params.userId,
            plan: params.plan,
          },
        },
        product_options: {
          redirect_url: params.successUrl,
        },
        checkout_options: {
          embed: false,
          media: false,
          logo: true,
        },
        expires_at: null,
      },
      relationships: {
        store: {
          data: {
            type: "stores",
            id: env.storeId,
          },
        },
        variant: {
          data: {
            type: "variants",
            id: variantId,
          },
        },
      },
    },
  };

  const response = await lemonFetch<LemonSqueezyCheckoutResponse>(
    "/checkouts",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    env.apiKey
  );

  const checkoutUrl = response.data?.attributes?.url;
  if (!checkoutUrl) {
    throw new Error("LemonSqueezy checkout URL was not returned");
  }

  return checkoutUrl;
};

export const getLemonSqueezySubscription = async (subscriptionId: string) => {
  const env = getLemonSqueezyEnv();
  return lemonFetch<unknown>(`/subscriptions/${subscriptionId}`, { method: "GET" }, env.apiKey);
};

export const getLemonSqueezyCustomerPortalUrl = async (
  subscriptionId: string
): Promise<string | null> => {
  const raw = await getLemonSqueezySubscription(subscriptionId);
  const data = raw as {
    data?: {
      attributes?: {
        urls?: {
          customer_portal?: string;
          update_payment_method?: string;
        };
      };
    };
  };

  return (
    data.data?.attributes?.urls?.customer_portal ??
    data.data?.attributes?.urls?.update_payment_method ??
    null
  );
};

export const updateLemonSqueezySubscription = async (
  subscriptionId: string,
  variantId: string
): Promise<unknown> => {
  const env = getLemonSqueezyEnv();
  const payload = {
    data: {
      type: "subscriptions",
      id: subscriptionId,
      attributes: {
        variant_id: parseInt(variantId, 10),
      },
    },
  };

  return lemonFetch<unknown>(
    `/subscriptions/${subscriptionId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    env.apiKey
  );
};
