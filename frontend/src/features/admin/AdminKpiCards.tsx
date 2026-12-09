"use client";

import React from "react";
import { AlertTriangle, Building, FileText, Users } from "lucide-react";
import { AdminDashboardSummaryDto } from "@/types";
import { AdminPeriod } from "@/features/admin/admin-helpers";
import { ErrorState, Skeleton } from "@/components/FeedbackStates";

interface AdminKpiCardsProps {
  dashboard: AdminDashboardSummaryDto | null;
  period: AdminPeriod;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * 4-card KPI summary strip for system administration with tabular numerals and loading/error states.
 */
export function AdminKpiCards({
  dashboard,
  period,
  loading,
  error,
  onRetry,
}: AdminKpiCardsProps) {
  if (error && !dashboard) {
    return (
      <ErrorState
        title="Không thể tải số liệu tổng quan"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  const pendingReportsCount = dashboard?.reports.pendingReports ?? 0;

  if (loading && !dashboard) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
        {Array.from({ length: 4 }, (_, idx) => (
          <div
            key={idx}
            className="bg-surface p-5 rounded-xl border border-stone-200 shadow-card space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="w-9 h-9" rounded="lg" />
            </div>
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-surface p-5 rounded-xl border border-stone-200 shadow-card space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Người dùng
          </span>
          <div className="w-9 h-9 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-heading text-2xl font-bold text-ink-primary tabular-nums">
            {dashboard?.users.totalUsers ?? 0}
          </span>
          {period !== "all" && (
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              +{dashboard?.users.newUsersInPeriod ?? 0} trong kỳ
            </span>
          )}
        </div>
      </div>

      <div className="bg-surface p-5 rounded-xl border border-stone-200 shadow-card space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Tin đăng
          </span>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-heading text-2xl font-bold text-ink-primary tabular-nums">
            {dashboard?.listings.totalListings ?? 0}
          </span>
          {period !== "all" && (
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              +{dashboard?.listings.newListingsInPeriod ?? 0} trong kỳ
            </span>
          )}
        </div>
      </div>

      <div className="bg-surface p-5 rounded-xl border border-stone-200 shadow-card space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Phòng &amp; Tòa nhà
          </span>
          <div className="w-9 h-9 rounded-lg bg-subtle border border-stone-200 text-ink-primary flex items-center justify-center shrink-0">
            <Building className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-heading text-2xl font-bold text-ink-primary tabular-nums">
            {dashboard?.properties.totalRooms ?? 0} phòng
          </span>
          {period !== "all" && (
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              +{dashboard?.properties.newRoomsInPeriod ?? 0} mới
            </span>
          )}
        </div>
      </div>

      <div className="bg-surface p-5 rounded-xl border border-stone-200 shadow-card space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
            Báo cáo &amp; Lượt xem
          </span>
          <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-heading text-2xl font-bold text-ink-primary tabular-nums">
            {pendingReportsCount} chờ xử lý
          </span>
          <span className="text-xs text-ink-muted tabular-nums">
            / {dashboard?.reports.totalReports ?? 0} báo cáo
          </span>
        </div>
      </div>
    </div>
  );
}
