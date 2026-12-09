"use client";

import React, { Suspense } from "react";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { useLandlordAnalytics } from "@/features/billing/useLandlordAnalytics";
import { LandlordAnalyticsShell } from "@/features/billing/LandlordAnalyticsShell";
import { RevenueReportSection } from "@/features/billing/RevenueReportSection";
import { DebtAgingSection } from "@/features/billing/DebtAgingSection";
import { DepositTrackingSection } from "@/features/billing/DepositTrackingSection";

function LandlordReportsContent() {
  const analytics = useLandlordAnalytics();

  return (
    <LandlordAnalyticsShell
      title="Báo cáo tài chính"
      subtitle="Doanh thu, công nợ và tiền cọc theo kỳ"
      redirectPath="/landlord/reports"
      user={analytics.user}
      role={analytics.role}
      properties={analytics.properties}
      periodOptions={analytics.periodOptions}
      selectedBuilding={analytics.selectedBuilding}
      onBuildingChange={analytics.setSelectedBuilding}
      selectedPeriod={analytics.selectedPeriod}
      onPeriodChange={analytics.setSelectedPeriod}
      loading={analytics.loading}
      error={analytics.error}
      data={analytics.data}
      onRefresh={analytics.refresh}
    >
      {(data) => (
        <div className="space-y-6">
          <RevenueReportSection data={data} selectedPeriod={analytics.selectedPeriod} />
          <DebtAgingSection data={data} />
          <DepositTrackingSection data={data} />
        </div>
      )}
    </LandlordAnalyticsShell>
  );
}

export default function LandlordReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20">
          <LoadingSpinner label="Đang tải Báo cáo tài chính..." />
        </div>
      }
    >
      <LandlordReportsContent />
    </Suspense>
  );
}
