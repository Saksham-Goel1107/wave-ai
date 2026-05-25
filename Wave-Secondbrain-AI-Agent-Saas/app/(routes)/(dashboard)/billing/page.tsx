"use client";
import React, { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "../_common/header";
import PricingSection from "./_common/pricing-section";

const Billing = () => {
  const router = useRouter();
  const searchParams = useSearchParams();

  // After a successful payment redirect (LemonSqueezy appends ?success=true),
  // wait 3 seconds then refresh the page so the server re-fetches the latest plan.
  useEffect(() => {
    if (searchParams.get("success") === "true") {
      const timer = setTimeout(() => {
        router.refresh();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [searchParams, router]);

  return (
    <>
      <Header title="Billings" />
      <div className="w-full max-w-6xl mx-auto">
        <div className="w-full">
          <PricingSection />
        </div>
      </div>
    </>
  );
};

export default Billing;
