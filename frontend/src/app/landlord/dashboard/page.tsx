"use client";

import React, { Suspense } from "react";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { useLandlordAnalytics } from "@/features/billing/useLandlordAnalytics";
import { LandlordAnalyticsShell } from "@/features/billing/LandlordAnalyticsShell";
import { DashboardOverviewSection } from "@/features/billing/DashboardOverviewSection";
import { MarketingAndViewingsSection } from "@/features/billing/MarketingAndViewingsSection";

function LandlordDashboardContent() {
  const analytics = useLandlordAnalytics();
  const filterQuery = analytics.buildFilterQuery();

  return (
    <LandlordAnalyticsShell
      title="Tổng quan cho thuê"
      subtitle="Phòng trống, lượt quan tâm và lịch xem phòng"
      redirectPath="/landlord/dashboard"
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
          <DashboardOverviewSection
            data={data}
            selectedPeriod={analytics.selectedPeriod}
            filterQuery={filterQuery}
          />
          <MarketingAndViewingsSection data={data} filterQuery={filterQuery} />
        </div>
      )}
    </LandlordAnalyticsShell>
  );
}

export default function LandlordDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20">
          <LoadingSpinner label="Đang tải Dashboard Chủ nhà..." />
        </div>
      }
    >
      <LandlordDashboardContent />
    </Suspense>
  );
}
