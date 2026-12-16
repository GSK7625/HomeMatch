"use client";

import React from "react";
import { DollarSign, Droplets, Home, Lightbulb, PieChart, Wrench, Zap } from "lucide-react";
import { Badge } from "@/components/Badge";
import { LandlordDashboardData } from "@/types";

interface RevenueReportSectionProps {
  data: LandlordDashboardData;
  selectedPeriod: string;
}

export function RevenueReportSection({ data, selectedPeriod }: RevenueReportSectionProps) {
  const { financials } = data;
  const totalReceivables = financials.totalReceivables;
  const widthPct = (amount: number) =>
    totalReceivables > 0 ? Math.min(100, (amount / totalReceivables) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Financial Overview & Progress (Chức năng 3) */}
      <div className="lg:col-span-2 bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <span>Báo Cáo Doanh Thu &amp; Thu Tiền ({selectedPeriod === "all" ? "Tất cả các kỳ" : `Kỳ ${selectedPeriod}`})</span>
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Tổng hợp khoản phải thu, số tiền thực tế đã thu và tỷ lệ hoàn thành thu hồi dòng tiền.
            </p>
          </div>
          <Badge variant="success" className="self-start sm:self-auto">
            Thu đạt {financials.collectionRate}%
          </Badge>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-ink-secondary">
            <span>Tiến độ thu hồi dòng tiền kỳ này</span>
            <span className="font-bold text-ink-primary tabular-nums">
              {financials.totalCollected.toLocaleString("vi-VN")} đ /{" "}
              {financials.totalReceivables.toLocaleString("vi-VN")} đ
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-subtle overflow-hidden flex p-0.5 border border-stone-200">
            <div
              className="bg-emerald-500 h-full transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, financials.collectionRate)}%` }}
            />
          </div>
        </div>

        {/* Metric Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-1">
          <div className="p-3.5 sm:p-4 rounded-xl bg-subtle border border-stone-200 space-y-1">
            <span className="text-xs font-semibold text-ink-muted block">
              Tổng Phải Thu (Doanh thu)
            </span>
            <span className="text-lg sm:text-xl font-black text-ink-primary block tabular-nums">
              {financials.totalReceivables.toLocaleString("vi-VN")} đ
            </span>
            <span className="text-xs text-ink-muted">Tiền phòng + dịch vụ phát sinh</span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/60 border border-emerald-100 space-y-1">
            <span className="text-xs font-semibold text-emerald-700 block">Số Tiền Đã Thu</span>
            <span className="text-lg sm:text-xl font-black text-emerald-800 block tabular-nums">
              {financials.totalCollected.toLocaleString("vi-VN")} đ
            </span>
            <span className="text-xs text-emerald-700 font-medium">
              Đã vào tài khoản / tiền mặt
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-rose-50/60 border border-rose-100 space-y-1">
            <span className="text-xs font-semibold text-rose-700 block">
              Tổng Còn Phải Thu (Nợ)
            </span>
            <span className="text-lg sm:text-xl font-black text-rose-700 block tabular-nums">
              {financials.remainingDebt.toLocaleString("vi-VN")} đ
            </span>
            <span className="text-xs text-rose-700 font-medium">
              Chưa thanh toán hoặc nợ tồn
            </span>
          </div>
        </div>
      </div>

      {/* Revenue Breakdown */}
      <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-4">
        <div className="flex items-center gap-2 font-heading text-ink-primary font-bold text-sm">
          <PieChart className="w-4 h-4 text-primary-600" />
          <span>Cơ Cấu Doanh Thu Kỳ Này</span>
        </div>

        <div className="space-y-3 pt-2">
          {/* Rent */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-ink-secondary font-medium">
                <Home className="w-3.5 h-3.5 text-primary-600" />
                <span>Tiền thuê phòng:</span>
              </span>
              <span className="font-bold text-ink-primary tabular-nums">
                {financials.breakdown.rentAmount.toLocaleString("vi-VN")} đ
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="bg-primary-500 h-full"
                style={{ width: `${widthPct(financials.breakdown.rentAmount)}%` }}
              />
            </div>
          </div>

          {/* Electricity */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-ink-secondary font-medium">
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>Tiền điện:</span>
              </span>
              <span className="font-bold text-ink-primary tabular-nums">
                {financials.breakdown.electricityAmount.toLocaleString("vi-VN")} đ
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="bg-amber-500 h-full"
                style={{ width: `${widthPct(financials.breakdown.electricityAmount)}%` }}
              />
            </div>
          </div>

          {/* Water */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-ink-secondary font-medium">
                <Droplets className="w-3.5 h-3.5 text-blue-600" />
                <span>Tiền nước:</span>
              </span>
              <span className="font-bold text-ink-primary tabular-nums">
                {financials.breakdown.waterAmount.toLocaleString("vi-VN")} đ
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="bg-blue-500 h-full"
                style={{ width: `${widthPct(financials.breakdown.waterAmount)}%` }}
              />
            </div>
          </div>

          {/* Services */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-ink-secondary font-medium">
                <Wrench className="w-3.5 h-3.5 text-accent-600" />
                <span>Phí dịch vụ:</span>
              </span>
              <span className="font-bold text-ink-primary tabular-nums">
                {financials.breakdown.serviceAmount.toLocaleString("vi-VN")} đ
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="bg-accent-500 h-full"
                style={{ width: `${widthPct(financials.breakdown.serviceAmount)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-subtle text-xs text-ink-secondary leading-relaxed border border-stone-200 mt-2 flex items-start gap-2">
          <Lightbulb className="w-4 h-4 shrink-0 text-primary-600 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Gợi ý:</strong> Tiền thuê chiếm phần lớn dòng tiền. Nên chốt chỉ số điện nước
            trước ngày 25 hàng tháng để phát hành hóa đơn đồng loạt.
          </span>
        </div>
      </div>
    </div>
  );
}
