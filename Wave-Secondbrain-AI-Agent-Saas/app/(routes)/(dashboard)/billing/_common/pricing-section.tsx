"use client";
import React from "react";
import {
  useBillingPlans,
  useCheckGenerations,
  useManageSubscription,
  useUpgradeSubscription,
} from "@/features/use-subscription";
import { PaidPlanEnumType } from "@/lib/constant";
import PlanCard, { FeatureRow } from "./plan-card";
import { Skeleton } from "@/components/ui/skeleton";

const PricingSection = () => {
  const {
    data: subscription,
    isPending,
    isError,
    error,
  } = useCheckGenerations();
  const { data: plans, isPending: arePlansPending } = useBillingPlans();
  const { mutate, isPending: isUpgrading } = useUpgradeSubscription();
  const { mutate: manageSubscription, isPending: isManaging } =
    useManageSubscription();

  const onUpgrade = (plan: PaidPlanEnumType) => {
    if (isUpgrading) return;
    mutate({
      plan: plan,
      callbackUrl: `${window.location.origin}/billing`,
    });
  };

  if (isPending || arePlansPending) {
    return (
      <div>
        <div className="w-full pl-3 mt-16 mb-1">
          <Skeleton className="h-6 w-32 rounded" />
        </div>
        <div className="rounded-lg border">
          <div className="grid grid-cols-4 border-b">
            <div className="p-6"></div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col p-6 border-l space-y-4">
                <Skeleton className="h-6 w-24 rounded" />
                <Skeleton className="h-8 w-20 rounded" />
                <Skeleton className="h-4 w-full rounded" />
                <Skeleton className="h-10 w-full rounded mt-4" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 bg-gray-50/80 dark:bg-secondary/40 min-h-56 pb-5">
            <div className="p-6">
              <Skeleton className="h-5 w-20 rounded" />
            </div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-6 space-y-3">
                {[1, 2, 3, 4, 5].map((j) => (
                  <div key={j} className="flex items-center gap-2">
                    <Skeleton className="h-4 w-4 rounded-full shrink-0" />
                    <Skeleton className="h-4 w-full rounded" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="w-full pl-3 mt-16 mb-1">
        <h2 className="text-lg lg:text-xl font-medium">All plans</h2>
      </div>

      <div className="rounded-lg border">
        <div className="grid grid-cols-4 border-b">
          <div className="lg:p-6"></div>
          {(plans ?? []).map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              subscription={subscription}
              loading={isPending || arePlansPending}
              error={isError ? error?.message ?? "Failed to load" : null}
              isUpgrading={isUpgrading}
              isManaging={isManaging}
              onUpgrade={onUpgrade}
              onManage={manageSubscription}
            />
          ))}
        </div>

        <div className="grid grid-cols-4 bg-gray-50/80 dark:bg-secondary/40 min-h-56 pb-5">
          <div className="p-6">
            <h4 className="font-medium">Highlights</h4>
          </div>
          {(plans ?? []).map((plan) => {
            return <FeatureRow key={plan.name} features={plan.features} />;
          })}
        </div>
      </div>
    </div>
  );
};

export default PricingSection;
