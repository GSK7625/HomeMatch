"use client";

import React from "react";
import Link from "next/link";
import { PropertyListing } from "@/types";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Calculator, Calendar, Flag, MessageSquare, ShieldCheck } from "lucide-react";

interface ListingDetailSidebarProps {
  listing: PropertyListing;
  numericListingId: number;
  isLandlord: boolean;
  isPreview: boolean;
  estElecUsage: number;
  estWaterUsage: number;
  estElecCost: number;
  estWaterCost: number;
  estServiceFee: number;
  firstMonthTotal: number;
  onOpenBooking: () => void;
  onOpenReport: () => void;
}

export function ListingDetailSidebar({
  listing,
  numericListingId,
  isLandlord,
  isPreview,
  estElecUsage,
  estWaterUsage,
  estElecCost,
  estWaterCost,
  estServiceFee,
  firstMonthTotal,
  onOpenBooking,
  onOpenReport,
}: ListingDetailSidebarProps) {
  return (
    <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
      <div className="bg-surface p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-card-hover space-y-5">
        {/* Price & Status Summary */}
        <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-stone-200">
          <div>
            <span className="text-xs font-medium text-ink-muted block">Giá thuê niêm yết</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-heading text-2xl font-bold text-primary-700 tabular-nums">
                {listing.price.toLocaleString("vi-VN")} đ
              </span>
              <span className="text-xs font-medium text-ink-muted">/tháng</span>
            </div>
          </div>
          <Badge variant={listing.status === "Còn trống" ? "success" : "neutral"}>
            {listing.status}
          </Badge>
        </div>

        {/* Action CTAs */}
        <div className="space-y-2.5">
          {!isLandlord ? (
            <Button
              variant="cta"
              size="lg"
              fullWidth
              onClick={onOpenBooking}
              disabled={listing.status !== "Còn trống"}
              leftIcon={<Calendar className="w-4 h-4" aria-hidden="true" />}
              className="min-h-[46px]"
            >
              Đặt Lịch Xem Phòng Miễn Phí
            </Button>
          ) : (
            <div className="w-full py-3 px-3.5 rounded-xl text-xs font-semibold text-ink-secondary bg-subtle border border-stone-200 text-center flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              <span>Tài khoản Chủ nhà không đặt lịch xem phòng</span>
            </div>
          )}

          <Link
            href={`/messages?listingId=${numericListingId}`}
            className="w-full min-h-[44px] px-4 rounded-lg font-semibold text-sm text-white bg-primary-600 hover:bg-primary-700 shadow-card transition-colors flex items-center justify-center gap-2"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Chat với chủ trọ</span>
          </Link>

          {!isPreview && (
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              onClick={onOpenReport}
              leftIcon={<Flag className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            >
              Báo cáo tin đăng / chủ nhà vi phạm
            </Button>
          )}
        </div>

        {/* First Month Budget Estimator Widget */}
        <div className="pt-4 border-t border-stone-200 space-y-3">
          <div className="flex items-center gap-2 text-ink-primary font-heading font-bold text-xs uppercase tracking-wider">
            <Calculator className="w-4 h-4 text-primary-700" aria-hidden="true" />
            <span>Dự tính chi phí tháng đầu vào ở</span>
          </div>

          <div className="p-4 bg-primary-50/50 rounded-xl border border-primary-100 space-y-2 text-xs">
            <div className="flex justify-between gap-2 text-ink-secondary">
              <span>Tiền thuê tháng đầu:</span>
              <span className="font-semibold text-ink-primary tabular-nums">
                {listing.price.toLocaleString("vi-VN")} đ
              </span>
            </div>
            <div className="flex justify-between gap-2 text-ink-secondary">
              <span>Tiền cọc giữ chỗ:</span>
              <span className="font-semibold text-ink-primary tabular-nums">
                {listing.deposit.toLocaleString("vi-VN")} đ
              </span>
            </div>
            {listing.electricityPrice != null && (
              <div className="flex justify-between gap-2 text-ink-secondary">
                <span>Dự kiến điện ({estElecUsage} kWh):</span>
                <span className="font-semibold text-ink-primary tabular-nums">
                  {estElecCost.toLocaleString("vi-VN")} đ
                </span>
              </div>
            )}
            {listing.waterPrice != null && (
              <div className="flex justify-between gap-2 text-ink-secondary">
                <span>Dự kiến nước ({estWaterUsage} m³):</span>
                <span className="font-semibold text-ink-primary tabular-nums">
                  {estWaterCost.toLocaleString("vi-VN")} đ
                </span>
              </div>
            )}
            {listing.serviceFee != null && (
              <div className="flex justify-between gap-2 text-ink-secondary">
                <span>Phí dịch vụ:</span>
                <span className="font-semibold text-ink-primary tabular-nums">
                  {estServiceFee.toLocaleString("vi-VN")} đ
                </span>
              </div>
            )}

            <div className="pt-2.5 border-t border-primary-200 flex justify-between gap-2 font-bold text-sm text-ink-primary">
              <span>Tổng ước tính ban đầu:</span>
              <span className="text-primary-700 tabular-nums">
                {firstMonthTotal.toLocaleString("vi-VN")} VNĐ
              </span>
            </div>
          </div>

          <p className="text-xs text-ink-muted text-center leading-relaxed">
            * Tính theo các biểu phí đã công bố từ hệ thống cho tin đăng này.
          </p>
        </div>
      </div>
    </aside>
  );
}

interface ListingMobileCtaBarProps {
  listing: PropertyListing;
  numericListingId: number;
  isLandlord: boolean;
  onOpenBooking: () => void;
}

export function ListingMobileCtaBar({
  listing,
  numericListingId,
  isLandlord,
  onOpenBooking,
}: ListingMobileCtaBarProps) {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-stone-200 shadow-[0_-4px_16px_rgba(28,25,23,0.08)] px-4 py-2.5 flex items-center justify-between gap-3 safe-bottom">
      <div className="min-w-0">
        <span className="text-xs font-medium text-ink-muted block">Giá thuê</span>
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-base sm:text-lg font-bold text-primary-700 tabular-nums">
            {(listing.price / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr
          </span>
          <span className="text-xs text-ink-muted font-medium">/tháng</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href={`/messages?listingId=${numericListingId}`}
          aria-label="Chat với chủ trọ"
          title="Chat với chủ trọ"
          className="min-h-[44px] min-w-[44px] px-3 rounded-xl font-semibold text-xs text-white bg-primary-600 hover:bg-primary-700 shadow-card transition-colors inline-flex items-center justify-center shrink-0"
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
        </Link>

        {!isLandlord ? (
          <Button
            variant="cta"
            size="md"
            onClick={onOpenBooking}
            disabled={listing.status !== "Còn trống"}
            leftIcon={<Calendar className="w-4 h-4" aria-hidden="true" />}
            className="min-h-[44px] px-4 whitespace-nowrap"
          >
            Đặt lịch xem
          </Button>
        ) : (
          <span className="text-xs text-ink-muted font-semibold px-2">Kênh chủ nhà</span>
        )}
      </div>
    </div>
  );
}
