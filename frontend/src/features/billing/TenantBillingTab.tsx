"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/Toast";
import { Card } from "@/components/Card";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { EmptyState, Skeleton } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { billingApi } from "@/lib/billing-api";
import {
  BillingDebtInvoiceDto,
  BillingDebtSummaryDto,
  BillingInvoiceDto,
  BillingUtilityReadingDto,
  LeasingContractDto,
} from "@/types";
import {
  AGING_GROUP_BADGE_MAP,
  buildContractDisplayMap,
  formatDate,
  formatVnd,
  getInvoiceStatusMeta,
  getRemainingDebt,
  INVOICE_STATUS_FILTER_OPTIONS,
  isInvoicePayable,
  resolveVnPayCheckoutUrl,
} from "@/features/billing/billing-helpers";
import { InvoiceDetailModal } from "@/features/billing/InvoiceDetailModal";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  DollarSign,
  Eye,
  Filter,
  Receipt,
  RotateCcw,
  Wallet,
  Zap,
} from "lucide-react";

interface TenantBillingTabProps {
  contracts: LeasingContractDto[];
  onDebtSummaryChange?: (summary: BillingDebtSummaryDto | null) => void;
}

const PAGE_SIZE = 10;

export function TenantBillingTab({
  contracts,
  onDebtSummaryChange,
}: TenantBillingTabProps) {
  const { showToast } = useToast();
  const contractMap = useMemo(() => buildContractDisplayMap(contracts), [contracts]);

  // Filters
  const [selectedContractId, setSelectedContractId] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedAgingGroup, setSelectedAgingGroup] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);

  // Data state
  const [loading, setLoading] = useState<boolean>(true);
  const [debtSummary, setDebtSummary] = useState<BillingDebtSummaryDto | null>(null);
  const [summaryTotals, setSummaryTotals] = useState<{
    totalPayable: number;
    totalPaid: number;
    invoiceCount: number;
  }>({ totalPayable: 0, totalPaid: 0, invoiceCount: 0 });
  const [invoices, setInvoices] = useState<BillingInvoiceDto[]>([]);
  const [debtInvoices, setDebtInvoices] = useState<BillingDebtInvoiceDto[]>([]);
  const [utilityReadings, setUtilityReadings] = useState<BillingUtilityReadingDto[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [viewMode, setViewMode] = useState<"invoices" | "usage">("invoices");

  // Modal & action state
  const [detailInvoiceId, setDetailInvoiceId] = useState<number | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);

  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = currentYear + 1; y >= Math.max(2024, currentYear - 3); y--) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  const parsedContractId =
    selectedContractId !== "ALL" && Number.isFinite(Number(selectedContractId))
      ? Number(selectedContractId)
      : undefined;

  const loadSummaryAndTotals = useCallback(async () => {
    const [summaryRes, allInvoicesRes, readingsRes] = await Promise.all([
      billingApi.getDebtSummary({ contractId: parsedContractId }),
      billingApi.getInvoices({ contractId: parsedContractId, page: 1, pageSize: 100 }),
      billingApi.getUtilityReadings({
        contractId: parsedContractId,
        month: selectedMonth !== "ALL" ? Number(selectedMonth) : undefined,
        year: selectedYear !== "ALL" ? Number(selectedYear) : undefined,
      }),
    ]);

    if (readingsRes.isSuccess && readingsRes.data) {
      setUtilityReadings(readingsRes.data);
    } else {
      setUtilityReadings([]);
    }

    if (summaryRes.isSuccess && summaryRes.data) {
      setDebtSummary(summaryRes.data);
      onDebtSummaryChange?.(summaryRes.data);
    } else {
      setDebtSummary(null);
      onDebtSummaryChange?.(null);
    }

    if (allInvoicesRes.isSuccess && allInvoicesRes.data) {
      const validItems = allInvoicesRes.data.items.filter((i) => i.status !== "CANCELLED");
      const totalPayable = validItems.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
      const totalPaid = validItems.reduce((sum, i) => sum + (i.paidAmount || 0), 0);
      setSummaryTotals({
        totalPayable,
        totalPaid,
        invoiceCount: validItems.length,
      });
    }
  }, [parsedContractId, selectedMonth, selectedYear, onDebtSummaryChange]);

  const loadListData = useCallback(async () => {
    if (selectedAgingGroup) {
      const debtRes = await billingApi.getDebtInvoices({
        contractId: parsedContractId,
        agingGroup: selectedAgingGroup,
        page,
        pageSize: PAGE_SIZE,
      });
      if (debtRes.isSuccess && debtRes.data) {
        setDebtInvoices(debtRes.data.items);
        setInvoices([]);
        setTotalCount(debtRes.data.totalCount);
      } else {
        setDebtInvoices([]);
        setTotalCount(0);
        showToast(debtRes.error?.message || "Không thể tải danh sách hóa đơn công nợ.", "error");
      }
      return;
    }

    const invRes = await billingApi.getInvoices({
      contractId: parsedContractId,
      status: selectedStatus,
      month: selectedMonth !== "ALL" ? Number(selectedMonth) : undefined,
      year: selectedYear !== "ALL" ? Number(selectedYear) : undefined,
      page,
      pageSize: PAGE_SIZE,
    });

    if (invRes.isSuccess && invRes.data) {
      setInvoices(invRes.data.items);
      setDebtInvoices([]);
      setTotalCount(invRes.data.totalCount);
    } else {
      setInvoices([]);
      setTotalCount(0);
      showToast(invRes.error?.message || "Không thể tải danh sách hóa đơn.", "error");
    }
  }, [
    selectedAgingGroup,
    parsedContractId,
    selectedStatus,
    selectedMonth,
    selectedYear,
    page,
    showToast,
  ]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadSummaryAndTotals(), loadListData()]);
    } catch {
      showToast("Có lỗi xảy ra khi tải dữ liệu hóa đơn & thanh toán.", "error");
    } finally {
      setLoading(false);
    }
  }, [loadSummaryAndTotals, loadListData, showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleResetFilters = () => {
    setSelectedContractId("ALL");
    setSelectedStatus("ALL");
    setSelectedMonth("ALL");
    setSelectedYear("ALL");
    setSelectedAgingGroup(null);
    setPage(1);
  };

  const handleQuickPay = async (invoiceId: number) => {
    setPayingInvoiceId(invoiceId);
    try {
      const outcome = await resolveVnPayCheckoutUrl(invoiceId);
      if (outcome.kind === "redirect") {
        if (outcome.resumed) {
          showToast("Đang mở lại liên kết thanh toán VNPay còn hiệu lực...", "info");
        }
        window.location.href = outcome.paymentUrl;
        return;
      }

      showToast(outcome.message, "error");
    } catch {
      showToast("Lỗi kết nối khi khởi tạo thanh toán VNPay.", "error");
    } finally {
      setPayingInvoiceId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasActiveFilter =
    selectedContractId !== "ALL" ||
    selectedStatus !== "ALL" ||
    selectedMonth !== "ALL" ||
    selectedYear !== "ALL" ||
    selectedAgingGroup !== null;

  return (
    <div className="space-y-6">
      {/* 1. Payment & Debt Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-ink-muted block">
              Tổng tiền phải trả ({summaryTotals.invoiceCount} kỳ)
            </span>
            <span className="text-lg font-black text-ink-primary truncate block tabular-nums">
              {formatVnd(summaryTotals.totalPayable)}
            </span>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-ink-muted block">
              Đã thanh toán
            </span>
            <span className="text-lg font-black text-emerald-700 truncate block tabular-nums">
              {formatVnd(summaryTotals.totalPaid)}
            </span>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-ink-muted block">
              Còn nợ hiện tại ({debtSummary?.totalUnpaidInvoices ?? 0} hóa đơn)
            </span>
            <span className="text-lg font-black text-amber-700 truncate block tabular-nums">
              {formatVnd(debtSummary?.totalUnpaidDebt ?? 0)}
            </span>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-ink-muted block">
              Nợ quá hạn ({debtSummary?.totalOverdueInvoices ?? 0} hóa đơn)
            </span>
            <span className="text-lg font-black text-rose-700 truncate block tabular-nums">
              {formatVnd(debtSummary?.totalOverdueDebt ?? 0)}
            </span>
          </div>
        </Card>
      </div>

      {/* 2. Debt Aging Quick Filter Strip (only shown when tenant has unpaid debt) */}
      {debtSummary && debtSummary.totalUnpaidInvoices > 0 && (
        <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-amber-600" />
              <span>Theo dõi công nợ theo hạn thanh toán</span>
            </span>
            {selectedAgingGroup && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedAgingGroup(null);
                  setPage(1);
                }}
                className="text-primary-700 hover:text-primary-800 h-8"
              >
                Quay lại tất cả hóa đơn →
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {debtSummary.agingGroups.map((group) => {
              const isSelected = selectedAgingGroup === group.groupCode;
              const badgeStyle =
                AGING_GROUP_BADGE_MAP[group.groupCode] ??
                "bg-subtle text-ink-secondary border-stone-200";
              return (
                <button
                  key={group.groupCode}
                  type="button"
                  disabled={group.invoiceCount === 0}
                  onClick={() => {
                    setSelectedAgingGroup(isSelected ? null : group.groupCode);
                    setPage(1);
                  }}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed",
                    isSelected
                      ? "ring-2 ring-primary-500 border-primary-500 bg-primary-50/40"
                      : cn("hover:shadow-card cursor-pointer", badgeStyle)
                  )}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span className="truncate">{group.groupName}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-surface/90 text-xs tabular-nums">
                      {group.invoiceCount} HĐ
                    </span>
                  </div>
                  <div className="text-sm font-black mt-1 tabular-nums">
                    {formatVnd(group.totalAmount)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Filter Toolbar & Sub-tab Switcher */}
      <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div className="inline-flex p-1 rounded-xl bg-subtle border border-stone-200">
            <button
              type="button"
              onClick={() => setViewMode("invoices")}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                viewMode === "invoices"
                  ? "bg-surface text-primary-700 shadow-card"
                  : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Hóa đơn &amp; Thanh toán</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("usage")}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                viewMode === "usage"
                  ? "bg-surface text-primary-700 shadow-card"
                  : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              <Zap className="w-3.5 h-3.5 text-amber-600" />
              <span>Bảng chi phí sử dụng điện nước ({utilityReadings.length})</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
            <Filter className="w-4 h-4 text-primary-600" />
            <span>
              {selectedAgingGroup
                ? "Đang lọc hóa đơn còn nợ theo nhóm tuổi nợ"
                : "Lọc hóa đơn theo hợp đồng, trạng thái và kỳ thanh toán"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilter && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            aria-label="Lọc theo hợp đồng"
            value={selectedContractId}
            onChange={(e) => {
              setSelectedContractId(e.target.value);
              setPage(1);
            }}
            className="h-9 sm:h-9 text-xs sm:text-xs bg-subtle/70 border-stone-200"
          >
            <option value="ALL">Tất cả hợp đồng / phòng</option>
            {contracts.map((ctr) => {
              const info = contractMap[ctr.id];
              return (
                <option key={ctr.id} value={String(ctr.id)}>
                  {info?.roomName || `Phòng #${ctr.roomId}`} ({ctr.contractCode})
                </option>
              );
            })}
          </Select>

          <Select
            aria-label="Lọc theo trạng thái hóa đơn"
            value={selectedStatus}
            disabled={selectedAgingGroup !== null}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 sm:h-9 text-xs sm:text-xs bg-subtle/70 border-stone-200"
          >
            {INVOICE_STATUS_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo tháng"
            value={selectedMonth}
            disabled={selectedAgingGroup !== null}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setPage(1);
            }}
            className="h-9 sm:h-9 text-xs sm:text-xs bg-subtle/70 border-stone-200"
          >
            <option value="ALL">Tất cả các tháng</option>
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={String(m)}>
                Tháng {m}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo năm"
            value={selectedYear}
            disabled={selectedAgingGroup !== null}
            onChange={(e) => {
              setSelectedYear(e.target.value);
              setPage(1);
            }}
            className="h-9 sm:h-9 text-xs sm:text-xs bg-subtle/70 border-stone-200"
          >
            <option value="ALL">Tất cả các năm</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                Năm {y}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* 4. Invoice / Debt List OR Utility Usage Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" rounded="lg" />
          ))}
        </div>
      ) : viewMode === "usage" ? (
        <div className="bg-surface rounded-2xl border border-stone-200 shadow-card overflow-hidden">
          <div className="p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-black text-ink-primary flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-600" />
                <span>Bảng Chi Phí Sử Dụng Điện, Nước &amp; Dịch Vụ Theo Kỳ</span>
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Theo dõi chỉ số công tơ đầu kỳ, cuối kỳ, lượng tiêu thụ thực tế, đơn giá áp dụng và tổng chi phí sử dụng từng tháng.
              </p>
            </div>
          </div>

          {utilityReadings.length === 0 ? (
            <EmptyState
              icon={<Zap className="w-6 h-6" aria-hidden="true" />}
              title="Chưa có dữ liệu ghi chỉ số điện nước cho kỳ đã chọn"
              description="Khi chủ nhà ghi nhận chỉ số công tơ điện nước hàng tháng, bảng chi tiết chỉ số tiêu thụ, đơn giá và thành tiền sẽ hiển thị tại đây."
              className="border-0 rounded-none"
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="md:hidden divide-y divide-stone-100">
                {utilityReadings.map((r) => {
                  const info = contractMap[r.contractId];
                  const totalUtilityCost = r.electricityCost + r.waterCost + r.serviceCost;
                  return (
                    <div key={r.id} className="p-4 space-y-3 text-xs bg-surface">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-black text-ink-primary block">
                            Tháng {String(r.billingMonth).padStart(2, "0")}/{r.billingYear}
                          </span>
                          <span className="text-xs text-ink-muted block truncate">
                            {info?.roomName || `Phòng #${r.roomId}`} • Chốt: {formatDate(r.readingDate)}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs text-ink-muted uppercase font-semibold block">
                            Tổng DV
                          </span>
                          <span className="font-black text-primary-700 text-sm tabular-nums">
                            {formatVnd(totalUtilityCost)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-amber-900">Điện ({r.electricityUsage} kWh)</span>
                            <span className="font-black text-ink-primary tabular-nums">{formatVnd(r.electricityCost)}</span>
                          </div>
                          <div className="text-xs text-ink-secondary font-mono">
                            {r.electricityOld} → {r.electricityNew} · {formatVnd(r.electricityUnitPrice)}/kWh
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-blue-900">Nước ({r.waterUsage} m³)</span>
                            <span className="font-black text-ink-primary tabular-nums">{formatVnd(r.waterCost)}</span>
                          </div>
                          <div className="text-xs text-ink-secondary font-mono">
                            {r.waterOld} → {r.waterNew} · {formatVnd(r.waterUnitPrice)}/m³
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-100">
                        <span className="text-ink-muted">Phí dịch vụ khác</span>
                        <span className="font-bold text-ink-primary tabular-nums">{formatVnd(r.serviceCost)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kỳ / Phòng</TableHead>
                      <TableHead>Chỉ số Điện (kWh)</TableHead>
                      <TableHead numeric>Đơn giá Điện</TableHead>
                      <TableHead numeric>Tiền Điện</TableHead>
                      <TableHead>Chỉ số Nước (m³)</TableHead>
                      <TableHead numeric>Đơn giá Nước</TableHead>
                      <TableHead numeric>Tiền Nước</TableHead>
                      <TableHead numeric>Phí Dịch Vụ</TableHead>
                      <TableHead numeric>Tổng Chi Phí DV</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {utilityReadings.map((r) => {
                      const info = contractMap[r.contractId];
                      const totalUtilityCost = r.electricityCost + r.waterCost + r.serviceCost;
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="text-xs">
                            <span className="font-black text-ink-primary block">
                              Tháng {String(r.billingMonth).padStart(2, "0")}/{r.billingYear}
                            </span>
                            <span className="text-xs text-ink-muted">
                              {info?.roomName || `Phòng #${r.roomId}`} • Chốt: {formatDate(r.readingDate)}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono text-ink-secondary">
                              {r.electricityOld} → <strong>{r.electricityNew}</strong>
                            </span>
                            <Badge variant="warning" className="ml-1.5">
                              {r.electricityUsage} kWh
                            </Badge>
                          </TableCell>
                          <TableCell numeric className="text-xs text-ink-secondary font-normal">
                            {formatVnd(r.electricityUnitPrice)}/kWh
                          </TableCell>
                          <TableCell numeric className="text-xs font-bold text-ink-primary">
                            {formatVnd(r.electricityCost)}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono text-ink-secondary">
                              {r.waterOld} → <strong>{r.waterNew}</strong>
                            </span>
                            <Badge variant="info" className="ml-1.5">
                              {r.waterUsage} m³
                            </Badge>
                          </TableCell>
                          <TableCell numeric className="text-xs text-ink-secondary font-normal">
                            {formatVnd(r.waterUnitPrice)}/m³
                          </TableCell>
                          <TableCell numeric className="text-xs font-bold text-ink-primary">
                            {formatVnd(r.waterCost)}
                          </TableCell>
                          <TableCell numeric className="text-xs font-semibold text-ink-primary">
                            {formatVnd(r.serviceCost)}
                          </TableCell>
                          <TableCell numeric className="text-xs font-black text-primary-700">
                            {formatVnd(totalUtilityCost)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>
      ) : selectedAgingGroup ? (
        debtInvoices.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" aria-hidden="true" />}
            title="Không có hóa đơn nợ trong nhóm này"
            description="Bạn không có hóa đơn nào nằm trong nhóm tuổi nợ đã chọn."
          />
        ) : (
          <div className="space-y-3">
            {debtInvoices.map((debt) => {
              const meta = getInvoiceStatusMeta(debt.status);
              const info = contractMap[debt.contractId];
              const payable = debt.status === "UNPAID" || debt.status === "OVERDUE";

              return (
                <div
                  key={debt.id}
                  className="bg-surface rounded-2xl border border-stone-200 hover:border-primary-300 shadow-card p-5 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-xs font-bold bg-subtle px-2.5 py-0.5 rounded-md text-ink-primary">
                        {debt.invoiceCode}
                      </span>
                      <span className="text-sm font-black text-ink-primary">
                        Hóa đơn Tháng {String(debt.billingMonth).padStart(2, "0")}/{debt.billingYear}
                      </span>
                      <Badge variant={meta.badgeVariant}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", meta.dotClass)} />
                        {meta.label}
                      </Badge>
                      {debt.daysOverdue > 0 && (
                        <Badge variant="danger">Quá hạn {debt.daysOverdue} ngày</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                      <span>
                        Phòng:{" "}
                        <strong className="text-ink-primary">
                          {info?.roomName || `Phòng #${debt.roomId}`}
                        </strong>
                      </span>
                      {info?.contractCode && (
                        <span>
                          HĐ: <strong className="text-ink-secondary">{info.contractCode}</strong>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-ink-muted" />
                        Hạn đóng: <strong>{formatDate(debt.dueDate)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
                    <div className="text-left lg:text-right">
                      <span className="text-xs text-ink-muted block">Tổng phải trả</span>
                      <span className="text-base font-black text-rose-700 tabular-nums">
                        {formatVnd(debt.totalAmount)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDetailInvoiceId(debt.id)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Chi tiết
                      </Button>

                      {payable && (
                        <Button
                          variant="primary"
                          size="sm"
                          loading={payingInvoiceId === debt.id}
                          onClick={() => handleQuickPay(debt.id)}
                          leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                        >
                          Thanh toán VNPay
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
          title={hasActiveFilter ? "Không tìm thấy hóa đơn phù hợp" : "Chưa có hóa đơn tiền phòng nào"}
          description={
            hasActiveFilter
              ? "Thử thay đổi bộ lọc trạng thái, hợp đồng hoặc kỳ tháng/năm để xem các hóa đơn khác."
              : "Khi chủ nhà phát hành hóa đơn tiền thuê phòng và điện nước hàng tháng, thông tin chi tiết và nút thanh toán VNPay sẽ hiển thị tại đây."
          }
        />
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => {
            const meta = getInvoiceStatusMeta(inv.status);
            const info = contractMap[inv.contractId];
            const remaining = getRemainingDebt(inv);
            const payable = isInvoicePayable(inv);

            return (
              <div
                key={inv.id}
                className="bg-surface rounded-2xl border border-stone-200 hover:border-primary-300 shadow-card p-5 space-y-4 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-subtle px-2.5 py-1 rounded-md text-ink-primary">
                      {inv.invoiceCode}
                    </span>
                    <h3 className="font-heading font-bold text-ink-primary text-sm sm:text-base">
                      Kỳ tháng {String(inv.billingMonth).padStart(2, "0")}/{inv.billingYear} ·{" "}
                      {info?.roomName || `Phòng #${inv.roomId}`}
                    </h3>
                    {info?.contractCode && (
                      <span className="text-xs font-medium text-ink-muted">
                        ({info.contractCode})
                      </span>
                    )}
                  </div>

                  <Badge variant={meta.badgeVariant} className="self-start sm:self-auto">
                    <span className={cn("w-1.5 h-1.5 rounded-full", meta.dotClass)} />
                    {meta.label}
                  </Badge>
                </div>

                {/* Breakdown mini pills */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                  <span className="px-2.5 py-1 rounded-lg bg-subtle border border-stone-200">
                    Tiền phòng: <strong className="text-ink-primary tabular-nums">{formatVnd(inv.rentAmount)}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-subtle border border-stone-200">
                    Điện: <strong className="text-ink-primary tabular-nums">{formatVnd(inv.electricityAmount)}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-subtle border border-stone-200">
                    Nước: <strong className="text-ink-primary tabular-nums">{formatVnd(inv.waterAmount)}</strong>
                  </span>
                  {inv.serviceAmount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-subtle border border-stone-200">
                      Dịch vụ: <strong className="text-ink-primary tabular-nums">{formatVnd(inv.serviceAmount)}</strong>
                    </span>
                  )}
                  {inv.discountAmount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                      Giảm: <strong className="tabular-nums">-{formatVnd(inv.discountAmount)}</strong>
                    </span>
                  )}
                </div>

                {/* Payment Progress & Actions */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 items-center pt-1 text-xs">
                  <div>
                    <span className="text-ink-muted block font-medium">Phải trả</span>
                    <span className="font-black text-ink-primary text-sm tabular-nums">
                      {formatVnd(inv.totalAmount)}
                    </span>
                  </div>

                  <div>
                    <span className="text-ink-muted block font-medium">Đã trả</span>
                    <span className="font-bold text-emerald-700 text-sm tabular-nums">
                      {formatVnd(inv.paidAmount)}
                    </span>
                  </div>

                  <div>
                    <span className="text-ink-muted block font-medium">Còn nợ</span>
                    <span
                      className={cn(
                        "font-black text-sm tabular-nums",
                        remaining > 0 ? "text-rose-700" : "text-ink-secondary"
                      )}
                    >
                      {formatVnd(remaining)}
                    </span>
                  </div>

                  <div>
                    <span className="text-ink-muted block font-medium">Hạn thanh toán</span>
                    <span
                      className={cn(
                        "font-semibold",
                        inv.status === "OVERDUE" ? "text-rose-700" : "text-ink-secondary"
                      )}
                    >
                      {formatDate(inv.dueDate)}
                    </span>
                  </div>

                  <div className="col-span-2 lg:col-span-1 flex items-center justify-start lg:justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDetailInvoiceId(inv.id)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      Chi tiết
                    </Button>

                    {payable && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={payingInvoiceId === inv.id}
                        onClick={() => handleQuickPay(inv.id)}
                        leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                      >
                        Thanh toán
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Pagination */}
      {totalCount > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3 rounded-2xl border border-stone-200 text-xs">
          <span className="text-ink-muted">
            Trang <strong>{page}</strong> / {totalPages} · Tổng{" "}
            <strong>{totalCount}</strong> hóa đơn
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Trước
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Sau
            </Button>
          </div>
        </div>
      )}

      {/* Detail & Payment History Modal */}
      <InvoiceDetailModal
        invoiceId={detailInvoiceId}
        isOpen={detailInvoiceId !== null}
        onClose={() => setDetailInvoiceId(null)}
        contractMap={contractMap}
        onPaymentUpdated={refreshAll}
      />
    </div>
  );
}
