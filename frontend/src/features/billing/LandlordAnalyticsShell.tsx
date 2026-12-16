"use client";

import React from "react";
import Link from "next/link";
import { Building2, Filter } from "lucide-react";
import { Select } from "@/components/Select";
import { ErrorState, LoadingSpinner } from "@/components/FeedbackStates";
import { LandlordDashboardData, PropertyDto } from "@/types";
import { PeriodOption } from "./useLandlordAnalytics";

interface LandlordAnalyticsShellProps {
  title: string;
  subtitle: string;
  redirectPath: string;
  user: { displayName: string } | null;
  role: string | null;
  properties: PropertyDto[];
  periodOptions: PeriodOption[];
  selectedBuilding: string;
  onBuildingChange: (value: string) => void;
  selectedPeriod: string;
  onPeriodChange: (value: string) => void;
  loading: boolean;
  error: string | null;
  data: LandlordDashboardData | null;
  onRefresh: () => void;
  children: (data: LandlordDashboardData) => React.ReactNode;
}

export function LandlordAnalyticsShell({
  title,
  subtitle,
  redirectPath,
  user,
  role,
  properties,
  periodOptions,
  selectedBuilding,
  onBuildingChange,
  selectedPeriod,
  onPeriodChange,
  loading,
  error,
  data,
  onRefresh,
  children,
}: LandlordAnalyticsShellProps) {
  if (!user || role !== "Landlord") {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-20 h-20 rounded-2xl bg-primary-50 text-primary-600 border border-primary-100 flex items-center justify-center mx-auto shadow-card">
          <Building2 className="w-10 h-10" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Kênh Quản Lý Dành Cho Chủ Nhà
          </h1>
          <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
            {role === "Tenant"
              ? "Bạn hiện đang ở vai trò Người thuê (Tenant). Vui lòng chuyển sang tài khoản Chủ nhà để truy cập bảng điều khiển vận hành, báo cáo tài chính và công nợ."
              : "Vui lòng đăng nhập với tài khoản Chủ nhà để theo dõi số phòng trống, doanh thu, phân loại công nợ theo tuổi nợ và quản lý tiền cọc."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <Link
            href={`/auth/login?redirect=${encodeURIComponent(redirectPath)}`}
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            Đăng nhập tài khoản Chủ nhà
          </Link>
          <Link
            href="/auth/register"
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl border border-stone-300 bg-surface hover:bg-subtle text-ink-primary font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            Đăng ký tài khoản mới
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6">
      {/* Header Banner & Filter Bar */}
      <div className="bg-surface px-4 py-4 sm:px-5 sm:py-4 rounded-2xl border border-stone-200 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tracking-tight truncate">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted truncate mt-0.5">{subtitle}</p>
          </div>
        </div>

        {/* Single-row Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:flex-nowrap sm:items-center gap-2 shrink-0">
          <Filter className="hidden sm:block w-4 h-4 text-ink-muted shrink-0 mr-0.5" aria-hidden="true" />

          <Select
            aria-label="Lọc theo tòa nhà"
            value={selectedBuilding}
            onChange={(e) => onBuildingChange(e.target.value)}
            containerClassName="w-full sm:w-auto sm:min-w-[180px]"
            className="h-9 sm:h-9 text-xs sm:text-sm bg-subtle/60 hover:bg-surface border-stone-200"
          >
            <option value="all">Tất cả tòa nhà</option>
            {properties.map((prop) => (
              <option key={prop.id} value={String(prop.id)}>
                {prop.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo kỳ báo cáo"
            value={selectedPeriod}
            onChange={(e) => onPeriodChange(e.target.value)}
            containerClassName="w-full sm:w-auto sm:min-w-[165px]"
            className="h-9 sm:h-9 text-xs sm:text-sm bg-subtle/60 hover:bg-surface border-stone-200"
          >
            {periodOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading && !data ? (
        <LoadingSpinner label="Đang tải dữ liệu..." className="py-20" />
      ) : error ? (
        <div className="max-w-xl mx-auto">
          <ErrorState
            title="Chưa tải được dữ liệu"
            message={error}
            onRetry={onRefresh}
            retryLabel="Thử lại kết nối"
          />
        </div>
      ) : data ? (
        children(data)
      ) : null}
    </div>
  );
}
