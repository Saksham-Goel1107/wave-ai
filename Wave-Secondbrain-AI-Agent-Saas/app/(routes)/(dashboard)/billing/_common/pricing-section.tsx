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
