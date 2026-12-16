"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Phone, Search, X } from "lucide-react";
import { Badge } from "@/components/Badge";
import { Input } from "@/components/Input";
import { EmptyState } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { LandlordDashboardData } from "@/types";

interface DebtAgingSectionProps {
  data: LandlordDashboardData;
}

function getAgingVariant(bucket: string): "success" | "warning" | "danger" | "neutral" {
  if (bucket === "Trong hạn") return "success";
  if (bucket === "1-30 ngày" || bucket === "31-60 ngày") return "warning";
  return "danger";
}

export function DebtAgingSection({ data }: DebtAgingSectionProps) {
  const [debtFilter, setDebtFilter] = useState<string>("all");
  const [debtSearch, setDebtSearch] = useState("");

  const filteredDebtItems = useMemo(() => {
    if (!data.debtAging.items) return [];
    const query = debtSearch.trim().toLowerCase();
    return data.debtAging.items.filter((item) => {
      const matchBucket = debtFilter === "all" || item.agingBucket === debtFilter;
      const matchSearch =
        !query ||
        item.roomName.toLowerCase().includes(query) ||
        item.tenantName.toLowerCase().includes(query) ||
        item.tenantPhone.includes(debtSearch.trim());
      return matchBucket && matchSearch;
    });
  }, [data.debtAging.items, debtFilter, debtSearch]);

  return (
    <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-card space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Báo Cáo Công Nợ &amp; Phân Loại Nhóm Tuổi Nợ</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Theo dõi số tiền nợ còn lại, nợ quá hạn và phân loại theo 4 nhóm tuổi nợ để có kế hoạch
            thu hồi kịp thời.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted font-medium">Tổng nợ quá hạn: </span>
          <span className="text-sm sm:text-base font-black text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 tabular-nums">
            {data.debtAging.overdueDebt.toLocaleString("vi-VN")} đ
          </span>
        </div>
      </div>

      {/* 4 Nhóm tuổi nợ tương tác */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setDebtFilter(debtFilter === "Trong hạn" ? "all" : "Trong hạn")}
          className={`p-3.5 sm:p-4 rounded-xl text-left border transition-all cursor-pointer ${
            debtFilter === "Trong hạn"
              ? "bg-emerald-100/70 border-emerald-400 ring-2 ring-emerald-400/20"
              : "bg-emerald-50/50 border-emerald-200/60 hover:bg-emerald-100/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-emerald-800">Trong hạn</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>
          <span className="text-base sm:text-lg font-black text-ink-primary block tabular-nums">
            {data.debtAging.currentAmount.toLocaleString("vi-VN")} đ
          </span>
          <span className="text-xs text-emerald-700">Chưa đến hạn thanh toán</span>
        </button>

        <button
          type="button"
          onClick={() => setDebtFilter(debtFilter === "1-30 ngày" ? "all" : "1-30 ngày")}
          className={`p-3.5 sm:p-4 rounded-xl text-left border transition-all cursor-pointer ${
            debtFilter === "1-30 ngày"
              ? "bg-amber-100/70 border-amber-400 ring-2 ring-amber-400/20"
              : "bg-amber-50/50 border-amber-200/60 hover:bg-amber-100/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-amber-800">Quá hạn 1 - 30 ngày</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          </div>
          <span className="text-base sm:text-lg font-black text-ink-primary block tabular-nums">
            {data.debtAging.overdue1To30Days.toLocaleString("vi-VN")} đ
          </span>
          <span className="text-xs text-amber-800">Cần gửi nhắc nợ định kỳ</span>
        </button>

        <button
          type="button"
          onClick={() => setDebtFilter(debtFilter === "31-60 ngày" ? "all" : "31-60 ngày")}
          className={`p-3.5 sm:p-4 rounded-xl text-left border transition-all cursor-pointer ${
            debtFilter === "31-60 ngày"
              ? "bg-accent-100/80 border-accent-500 ring-2 ring-accent-500/20"
              : "bg-accent-50/60 border-accent-200 hover:bg-accent-100/50"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-accent-800">Quá hạn 31 - 60 ngày</span>
            <span className="w-2.5 h-2.5 rounded-full bg-accent-500" />
          </div>
          <span className="text-base sm:text-lg font-black text-ink-primary block tabular-nums">
            {data.debtAging.overdue31To60Days.toLocaleString("vi-VN")} đ
          </span>
          <span className="text-xs text-accent-700">Cảnh báo nhắc nhở trực tiếp</span>
        </button>

        <button
          type="button"
          onClick={() => setDebtFilter(debtFilter === ">60 ngày" ? "all" : ">60 ngày")}
          className={`p-3.5 sm:p-4 rounded-xl text-left border transition-all cursor-pointer ${
            debtFilter === ">60 ngày"
              ? "bg-rose-100/70 border-rose-400 ring-2 ring-rose-400/20"
              : "bg-rose-50/50 border-rose-200/60 hover:bg-rose-100/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-rose-800">Quá hạn &gt; 60 ngày</span>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          </div>
          <span className="text-base sm:text-lg font-black text-ink-primary block tabular-nums">
            {data.debtAging.overdueOver60Days.toLocaleString("vi-VN")} đ
          </span>
          <span className="text-xs text-rose-700 font-semibold">
            Nguy cơ nợ xấu, xem xét cấn cọc
          </span>
        </button>
      </div>

      {/* Danh sách các khoản nợ chi tiết & Search Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink-primary">
              Danh Sách Khoản Nợ Cần Thu Hồi ({filteredDebtItems.length})
            </span>
            {debtFilter !== "all" && (
              <span className="text-xs bg-subtle text-ink-secondary px-2 py-0.5 rounded-md border border-stone-200 flex items-center gap-1">
                Lọc: <strong>{debtFilter}</strong>
                <button
                  type="button"
                  onClick={() => setDebtFilter("all")}
                  aria-label="Xóa bộ lọc"
                  className="hover:text-rose-700 ml-1 cursor-pointer inline-flex items-center justify-center p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>

          <Input
            type="text"
            aria-label="Tìm khoản nợ theo phòng hoặc tên khách"
            value={debtSearch}
            onChange={(e) => setDebtSearch(e.target.value)}
            placeholder="Tìm theo phòng, tên khách..."
            leftIcon={<Search className="w-3.5 h-3.5" />}
            containerClassName="w-full sm:w-64"
            className="h-9 sm:h-9 text-xs sm:text-xs"
          />
        </div>

        {filteredDebtItems.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" aria-hidden="true" />}
            title="Không có hóa đơn nợ nào phù hợp với bộ lọc hiện tại."
            description="Tất cả khách thuê trong nhóm này đã thanh toán đầy đủ."
            className="p-6 sm:p-8"
          />
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredDebtItems.map((item) => (
                <div
                  key={item.invoiceId}
                  className="p-3.5 rounded-xl border border-stone-200 bg-surface space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-ink-primary block truncate">{item.roomName}</span>
                      <span className="text-xs font-semibold text-ink-secondary block">
                        {item.tenantName}
                      </span>
                      <span className="text-xs text-ink-muted inline-flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-ink-muted" />
                        {item.tenantPhone}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-rose-700 text-sm block tabular-nums">
                        {item.amount.toLocaleString("vi-VN")} đ
                      </span>
                      <span className="text-xs text-ink-muted block">Hạn: {item.dueDate}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
                    <Badge variant={getAgingVariant(item.agingBucket)}>
                      {item.agingBucket} {item.overdueDays > 0 ? `(${item.overdueDays} ngày)` : ""}
                    </Badge>
                    <span className="text-xs text-ink-muted font-medium">Chờ API nhắc nợ</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Phòng / Tòa nhà</TableHead>
                    <TableHead>Khách thuê</TableHead>
                    <TableHead>Hạn chót</TableHead>
                    <TableHead>Số tiền nợ</TableHead>
                    <TableHead>Nhóm tuổi nợ</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDebtItems.map((item) => (
                    <TableRow key={item.invoiceId}>
                      <TableCell className="font-bold text-xs text-ink-primary">{item.roomName}</TableCell>
                      <TableCell className="text-xs">
                        <span className="font-semibold text-ink-primary block">{item.tenantName}</span>
                        <span className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-ink-muted" />
                          {item.tenantPhone}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-ink-muted">{item.dueDate}</TableCell>
                      <TableCell className="text-xs font-black text-rose-700 tabular-nums">
                        {item.amount.toLocaleString("vi-VN")} đ
                      </TableCell>
                      <TableCell>
                        <Badge variant={getAgingVariant(item.agingBucket)}>
                          {item.agingBucket} {item.overdueDays > 0 ? `(${item.overdueDays} ngày)` : ""}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-xs text-ink-muted font-medium">Chờ API nhắc nợ</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
