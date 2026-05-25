import { api } from "@/lib/hono/hono-rpc";
import { useMutation, useQuery } from "@tanstack/react-query";
import { InferRequestType, InferResponseType } from "hono";
import { toast } from "sonner";

type RequestUpgradeSubscriptionType = InferRequestType<
  typeof api.subscription.upgrade.$post
>["json"];

type ResponseUpgradeSubscriptionType = InferResponseType<
  typeof api.subscription.upgrade.$post
>;

export const useUpgradeSubscription = () => {
  return useMutation<
    ResponseUpgradeSubscriptionType,
    Error,
    RequestUpgradeSubscriptionType
  >({
    mutationFn: async (json) => {
      const response = await api.subscription.upgrade.$post({ json });
      return await response.json();
    },
    onSuccess: (data) => {
      if (data && "checkoutUrl" in data && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        toast.success("Plan updated successfully!");
        window.location.reload();
      }
    },
    onError: (error) => {
      toast.error(error?.message ?? "Failed to upgrade subscription");
    },
  });
};

export const useCheckGenerations = () => {
  return useQuery({
    queryKey: ["generations"],
    queryFn: async () => {
      const response = await api.subscription.generations.$get();
      if (!response.ok) throw new Error("Failed to fetch generation");
      const { data } = await response.json();
      return data;
    },
    refetchOnMount: true,
    refetchOnReconnect: true,
  });
};

type BillingPlan = {
  id: number;
  name: "free" | "plus" | "premium";
  price: number;
  features: string[];
  limits: {
    generations: number;
  };
};

export const useBillingPlans = () => {
  return useQuery({
    queryKey: ["billing-plans"],
    queryFn: async () => {
      const response = await api.subscription.plans.$get();
      if (!response.ok) throw new Error("Failed to load billing plans");
      const { data } = (await response.json()) as { data: BillingPlan[] };
      return data;
    },
    refetchOnMount: true,
    refetchOnReconnect: true,
  });
};

export const useManageSubscription = () => {
  return useMutation<{ success: boolean; portalUrl?: string }, Error>({
    mutationFn: async () => {
      const response = await api.subscription.portal.$get();
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          (data as { message?: string }).message ??
            "Failed to load subscription portal"
        );
      }

      return data;
    },
    onSuccess: (data) => {
      if (data.portalUrl) {
        window.location.href = data.portalUrl;
      }
    },
    onError: (error) => {
      toast.error(error?.message ?? "Failed to open subscription portal");
    },
  });
};
