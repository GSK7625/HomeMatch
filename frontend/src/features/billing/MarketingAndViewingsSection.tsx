"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Home,
  Phone,
  Users,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/Badge";
import { LandlordDashboardData } from "@/types";

interface MarketingAndViewingsSectionProps {
  data: LandlordDashboardData;
  filterQuery: string;
}

export function MarketingAndViewingsSection({
  data,
  filterQuery,
}: MarketingAndViewingsSectionProps) {
  const newLeads = data.marketingAndLeads.newLeads;
  const pct = (value: number) => (newLeads > 0 ? Math.round((value / newLeads) * 100) : 0);
  const pctLabel = (value: number) => (newLeads > 0 ? `${pct(value)}%` : "—");

  return (
    <div className="space-y-6">
      {/* SECTION 6: Thống Kê Tin Đăng, Phễu Khách & Lịch Xem Phòng (Chức năng 6) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Phễu Khách Quan Tâm */}
        <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
                <Users className="w-4 h-4 text-primary-600" />
                <span>Phễu Khách Quan Tâm (Leads Funnel)</span>
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Hiệu quả chuyển đổi từ tin đăng đến hợp đồng đã ký.
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <div>
                <span className="text-xs text-ink-muted block">Tin đang hiển thị</span>
                <span className="text-xs font-black text-primary-700">
                  {data.overview.activeListings} tin
                </span>
              </div>
              <Link
                href="/landlord/contracts?tab=leads"
                className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-700 hover:underline"
              >
                <span>Xem danh sách khách</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {/* Stage 1 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-ink-secondary">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-primary-600" />
                  <span>1. Khách mới quan tâm</span>
                </span>
                <span className="font-bold text-ink-primary tabular-nums">{newLeads} khách ({pctLabel(newLeads)})</span>
              </div>
              <div className="w-full h-2 rounded-full bg-subtle overflow-hidden">
                <div
                  className="bg-primary-500 h-full rounded-full"
                  style={{ width: `${pct(newLeads)}%` }}
                />
              </div>
            </div>

            {/* Stage 2 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-ink-secondary">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  <span>2. Đã liên hệ tư vấn</span>
                </span>
                <span className="font-bold text-ink-primary tabular-nums">
                  {data.marketingAndLeads.contactedLeads} khách ({pctLabel(data.marketingAndLeads.contactedLeads)})
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-subtle overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full"
                  style={{ width: `${pct(data.marketingAndLeads.contactedLeads)}%` }}
                />
              </div>
            </div>

            {/* Stage 3 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-ink-secondary">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>3. Đặt lịch xem phòng</span>
                </span>
                <span className="font-bold text-ink-primary tabular-nums">
                  {data.marketingAndLeads.viewingScheduledLeads} khách ({pctLabel(data.marketingAndLeads.viewingScheduledLeads)})
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-subtle overflow-hidden">
                <div
                  className="bg-amber-500 h-full rounded-full"
                  style={{ width: `${pct(data.marketingAndLeads.viewingScheduledLeads)}%` }}
                />
              </div>
            </div>

            {/* Stage 4 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-ink-secondary">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>4. Đã ký hợp đồng thuê</span>
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {data.marketingAndLeads.contractSignedLeads} hợp đồng ({pctLabel(data.marketingAndLeads.contractSignedLeads)})
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-subtle overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full"
                  style={{ width: `${pct(data.marketingAndLeads.contractSignedLeads)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Lịch Xem Phòng Hôm Nay */}
        <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>Lịch Xem Phòng Trong Ngày</span>
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Các cuộc hẹn với khách thuê phòng hôm nay.
              </p>
            </div>
            <Badge variant="success">{data.viewingsToday.length} cuộc hẹn</Badge>
          </div>

          <div className="space-y-2.5 pt-1">
            {data.viewingsToday.length === 0 ? (
              <div className="p-6 text-center text-ink-muted text-xs bg-subtle rounded-xl">
                Hôm nay chưa có lịch hẹn xem phòng nào.
              </div>
            ) : (
              data.viewingsToday.map((vw) => (
                <div
                  key={vw.appointmentId}
                  className="p-3.5 rounded-xl border border-stone-200 hover:border-stone-300 bg-subtle/50 hover:bg-surface transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-lg bg-primary-100 text-primary-700 font-bold text-xs shrink-0 flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{vw.scheduledTime}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-xs text-ink-primary block truncate">{vw.roomName}</span>
                      <span className="text-xs text-ink-muted block truncate">
                        Khách: <strong>{vw.tenantName}</strong> • {vw.tenantPhone}
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <Badge variant="primary" className="mb-1">
                      {vw.viewingType}
                    </Badge>
                    <span className="text-xs text-emerald-700 font-bold">{vw.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Operation Navigators */}
      <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-4">
        <h3 className="font-heading font-bold text-sm text-ink-primary">Lối Tắt Vận Hành Nghiệp Vụ</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Link
            href={`/landlord/reports${filterQuery}`}
            className="p-4 rounded-xl border border-stone-200 hover:border-primary-400 hover:bg-primary-50/30 transition-all flex items-start gap-3 group"
          >
            <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-700 group-hover:scale-110 transition-transform">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-ink-primary group-hover:text-primary-700 flex items-center gap-1">
                Báo cáo tài chính <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="text-xs text-ink-muted mt-0.5 block">
                Doanh thu, phân nhóm tuổi nợ và theo dõi tiền cọc.
              </span>
            </div>
          </Link>

          <Link
            href="/landlord/properties"
            className="p-4 rounded-xl border border-stone-200 hover:border-primary-400 hover:bg-primary-50/30 transition-all flex items-start gap-3 group"
          >
            <div className="p-2.5 rounded-lg bg-primary-100 text-primary-700 group-hover:scale-110 transition-transform">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-ink-primary group-hover:text-primary-700 flex items-center gap-1">
                Quản lý căn &amp; phòng <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="text-xs text-ink-muted mt-0.5 block">
                Cập nhật trạng thái Còn trống, Đã thuê hoặc Tạm ngưng.
              </span>
            </div>
          </Link>

          <Link
            href="/landlord/utilities"
            className="p-4 rounded-xl border border-stone-200 hover:border-primary-400 hover:bg-primary-50/30 transition-all flex items-start gap-3 group"
          >
            <div className="p-2.5 rounded-lg bg-amber-100 text-amber-700 group-hover:scale-110 transition-transform">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-ink-primary group-hover:text-primary-700 flex items-center gap-1">
                Ghi chỉ số &amp; Hóa đơn <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="text-xs text-ink-muted mt-0.5 block">
                Nhập số công tơ điện nước và tự động tính hóa đơn.
              </span>
            </div>
          </Link>

          <Link
            href="/landlord/listings"
            className="p-4 rounded-xl border border-stone-200 hover:border-primary-400 hover:bg-primary-50/30 transition-all flex items-start gap-3 group"
          >
            <div className="p-2.5 rounded-lg bg-accent-100 text-accent-700 group-hover:scale-110 transition-transform">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-ink-primary group-hover:text-primary-700 flex items-center gap-1">
                Đăng tin cho thuê mới <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="text-xs text-ink-muted mt-0.5 block">
                Soạn tin đăng, đính kèm ảnh, bảng tiện ích và biểu phí.
              </span>
            </div>
          </Link>

          <Link
            href="/landlord/contracts"
            className="p-4 rounded-xl border border-stone-200 hover:border-primary-400 hover:bg-primary-50/30 transition-all flex items-start gap-3 group"
          >
            <div className="p-2.5 rounded-lg bg-primary-100 text-primary-700 group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-ink-primary group-hover:text-primary-700 flex items-center gap-1">
                Hợp đồng &amp; Khách thuê <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
              <span className="text-xs text-ink-muted mt-0.5 block">
                Lập hợp đồng điện tử và theo dõi thời hạn hợp đồng.
              </span>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
