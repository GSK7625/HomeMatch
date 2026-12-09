"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { ErrorState, LoadingSpinner } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { useToast } from "@/components/Toast";
import { billingApi } from "@/lib/billing-api";
import { BillingInvoiceDetailDto } from "@/types";
import {
  ContractDisplayInfo,
  findActivePendingPayment,
  formatDate,
  formatDateTime,
  formatVnd,
  getInvoiceStatusMeta,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
  getRemainingDebt,
  isInvoicePayable,
  resolveVnPayCheckoutUrl,
} from "@/features/billing/billing-helpers";
import { cn } from "@/lib/utils";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  History,
  Receipt,
  Zap,
  Droplet,
} from "lucide-react";

interface InvoiceDetailModalProps {
  invoiceId: number | null;
  isOpen: boolean;
  onClose: () => void;
  contractMap: Record<number, ContractDisplayInfo>;
  onPaymentUpdated?: () => void;
  readOnlyPayment?: boolean;
}

export function InvoiceDetailModal({
  invoiceId,
  isOpen,
  onClose,
  contractMap,
  onPaymentUpdated,
  readOnlyPayment = false,
}: InvoiceDetailModalProps) {
  const { showToast } = useToast();
  const [detail, setDetail] = useState<BillingInvoiceDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!invoiceId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await billingApi.getInvoiceById(invoiceId);
      if (res.isSuccess && res.data) {
        setDetail(res.data);
      } else {
        setDetail(null);
        setErrorMsg(res.error?.message || "Không thể tải chi tiết hóa đơn.");
      }
    } catch {
      setDetail(null);
      setErrorMsg("Lỗi kết nối khi tải chi tiết hóa đơn.");
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    if (isOpen && invoiceId) {
      loadDetail();
    } else if (!isOpen) {
      setDetail(null);
      setErrorMsg(null);
    }
  }, [isOpen, invoiceId, loadDetail]);

  const handlePayNow = async () => {
    if (!detail) return;

    setPaying(true);
    try {
      const outcome = await resolveVnPayCheckoutUrl(detail.id, detail.payments);
      if (outcome.kind === "redirect") {
        if (!outcome.resumed) {
          onPaymentUpdated?.();
        }
        window.location.href = outcome.paymentUrl;
        return;
      }

      showToast(outcome.message, "error");
      await loadDetail();
    } catch {
      showToast("Không thể kết nối cổng thanh toán VNPay. Vui lòng thử lại.", "error");
    } finally {
      setPaying(false);
    }
  };

  const contractInfo = detail ? contractMap[detail.contractId] : undefined;
  const statusMeta = detail ? getInvoiceStatusMeta(detail.status) : null;
  const remainingDebt = detail ? getRemainingDebt(detail) : 0;
  const activePending = detail ? findActivePendingPayment(detail.payments) : null;
  const payable = detail && !readOnlyPayment ? isInvoicePayable(detail) : false;
  const reading = detail?.utilityReading ?? null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={detail ? `Chi tiết hóa đơn ${detail.invoiceCode}` : "Chi tiết hóa đơn"}
      description={
        detail
          ? `Kỳ tháng ${String(detail.billingMonth).padStart(2, "0")}/${detail.billingYear} · ${
              contractInfo?.roomName || `Phòng #${detail.roomId}`
            }`
          : "Thông tin các khoản thu và lịch sử giao dịch thanh toán"
      }
      maxWidth="2xl"
    >
      {loading ? (
        <LoadingSpinner label="Đang tải chi tiết hóa đơn..." className="py-12" />
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={loadDetail} />
      ) : detail && statusMeta ? (
        <div className="space-y-6">
          {/* Header Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-subtle border border-stone-200">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-surface border border-stone-200 text-ink-primary">
                  {detail.invoiceCode}
                </span>
                <Badge variant={statusMeta.badgeVariant}>
                  <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} />
                  {statusMeta.label}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary pt-1">
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Hợp đồng: </span>
                  <strong className="text-ink-primary">
                    {detail.contractCode || contractInfo?.contractCode || `#${detail.contractId}`}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Hạn thanh toán: </span>
                  <strong className={detail.status === "OVERDUE" ? "text-rose-700" : "text-ink-primary"}>
                    {formatDate(detail.dueDate)}
                  </strong>
                </span>
              </div>
            </div>

            {detail.paidAt && (
              <div className="text-right text-xs">
                <span className="text-ink-muted block">Thanh toán lúc</span>
                <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {formatDateTime(detail.paidAt)}
                </span>
              </div>
            )}
          </div>

          {detail.status === "CANCELLED" && detail.cancelReason && (
            <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs text-ink-secondary">
              <strong className="font-bold">Lý do hủy hóa đơn:</strong> {detail.cancelReason}
              {detail.cancelledAt && (
                <span className="block text-xs text-ink-muted mt-0.5">
                  Thời điểm hủy: {formatDateTime(detail.cancelledAt)}
                </span>
              )}
            </div>
          )}

          {/* Breakdown & Payment Summary */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-primary-600" />
              <span>Chi tiết các khoản trong kỳ</span>
            </h4>

            <div className="rounded-2xl border border-stone-200 overflow-hidden">
              <div className="divide-y divide-stone-100 text-xs bg-surface">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-ink-secondary">Tiền thuê phòng</span>
                  <span className="font-semibold text-ink-primary tabular-nums">{formatVnd(detail.rentAmount)}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <span className="text-ink-secondary">Tiền điện</span>
                    {reading && (
                      <span className="block text-xs text-ink-muted">
                        Chỉ số: {reading.electricityOld} → {reading.electricityNew} ({reading.electricityUsage} kWh × {formatVnd(reading.electricityUnitPrice)}/kWh)
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-ink-primary tabular-nums">{formatVnd(detail.electricityAmount)}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <span className="text-ink-secondary">Tiền nước</span>
                    {reading && (
                      <span className="block text-xs text-ink-muted">
                        Chỉ số: {reading.waterOld} → {reading.waterNew} ({reading.waterUsage} m³ × {formatVnd(reading.waterUnitPrice)}/m³)
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-ink-primary tabular-nums">{formatVnd(detail.waterAmount)}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-ink-secondary">Phí dịch vụ khác</span>
                  <span className="font-semibold text-ink-primary tabular-nums">{formatVnd(detail.serviceAmount)}</span>
                </div>
                {detail.discountAmount > 0 && (
                  <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-50/40">
                    <span className="text-emerald-700 font-medium">Giảm trừ / Khấu trừ</span>
                    <span className="font-bold text-emerald-700 tabular-nums">-{formatVnd(detail.discountAmount)}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-2 bg-subtle border-t border-stone-200 px-4 py-3 text-xs">
                <div>
                  <span className="text-ink-muted block text-xs">Tổng phải trả</span>
                  <span className="font-black text-ink-primary text-sm tabular-nums">{formatVnd(detail.totalAmount)}</span>
                </div>
                <div>
                  <span className="text-ink-muted block text-xs">Đã thanh toán</span>
                  <span className="font-black text-emerald-700 text-sm tabular-nums">{formatVnd(detail.paidAmount)}</span>
                </div>
                <div>
                  <span className="text-ink-muted block text-xs">Còn nợ</span>
                  <span
                    className={cn(
                      "font-black text-sm tabular-nums",
                      remainingDebt > 0 ? "text-rose-700" : "text-ink-secondary"
                    )}
                  >
                    {formatVnd(remainingDebt)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Utility Meter Reading Breakdown Table (if available) */}
          {reading && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>Bảng chỉ số tiêu thụ điện nước trong kỳ (Chốt ngày {formatDate(reading.readingDate)})</span>
              </h4>
              {/* Mobile Summary Cards (< sm) */}
              <div className="sm:hidden space-y-2">
                <div className="p-3 rounded-xl border border-amber-200/70 bg-amber-50/40 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink-primary inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-600" />
                      Điện sinh hoạt ({reading.electricityUsage} kWh)
                    </span>
                    <span className="font-bold text-ink-primary tabular-nums">{formatVnd(reading.electricityCost)}</span>
                  </div>
                  <div className="text-xs text-ink-secondary font-mono">
                    {reading.electricityOld} → {reading.electricityNew} · {formatVnd(reading.electricityUnitPrice)}/kWh
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-blue-200/70 bg-blue-50/40 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink-primary inline-flex items-center gap-1.5">
                      <Droplet className="w-3.5 h-3.5 text-blue-600" />
                      Nước sinh hoạt ({reading.waterUsage} m³)
                    </span>
                    <span className="font-bold text-ink-primary tabular-nums">{formatVnd(reading.waterCost)}</span>
                  </div>
                  <div className="text-xs text-ink-secondary font-mono">
                    {reading.waterOld} → {reading.waterNew} · {formatVnd(reading.waterUnitPrice)}/m³
                  </div>
                </div>
              </div>

              {/* Desktop Table (>= sm) */}
              <div className="hidden sm:block">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-3 py-2">Khoản mục</TableHead>
                      <TableHead numeric className="px-3 py-2">Chỉ số đầu</TableHead>
                      <TableHead numeric className="px-3 py-2">Chỉ số cuối</TableHead>
                      <TableHead numeric className="px-3 py-2">Tiêu thụ</TableHead>
                      <TableHead numeric className="px-3 py-2">Đơn giá</TableHead>
                      <TableHead numeric className="px-3 py-2">Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="px-3 py-2.5 text-xs font-bold text-ink-primary flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                        <span>Điện sinh hoạt (kWh)</span>
                      </TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-mono font-normal">{reading.electricityOld}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-mono font-bold">{reading.electricityNew}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-bold text-amber-700">{reading.electricityUsage} kWh</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-normal">{formatVnd(reading.electricityUnitPrice)}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-bold text-ink-primary">{formatVnd(reading.electricityCost)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="px-3 py-2.5 text-xs font-bold text-ink-primary flex items-center gap-1.5">
                        <Droplet className="w-3.5 h-3.5 text-blue-600" />
                        <span>Nước sinh hoạt (m³)</span>
                      </TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-mono font-normal">{reading.waterOld}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-mono font-bold">{reading.waterNew}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-bold text-blue-700">{reading.waterUsage} m³</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-normal">{formatVnd(reading.waterUnitPrice)}</TableCell>
                      <TableCell numeric className="px-3 py-2.5 text-xs font-bold text-ink-primary">{formatVnd(reading.waterCost)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Payment CTA */}
          {payable && (
            <div className="p-4 rounded-2xl bg-primary-50/70 border border-primary-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-primary-900">
                  {activePending
                    ? "Bạn đang có phiên thanh toán VNPay chờ hoàn tất"
                    : "Thanh toán hóa đơn trực tuyến qua cổng VNPay"}
                </p>
                <p className="text-xs text-primary-700">
                  {activePending ? (
                    <>
                      Mã giao dịch <span className="font-mono font-bold">{activePending.paymentCode}</span> còn hiệu lực đến{" "}
                      <strong>{formatDateTime(activePending.expiredAt)}</strong>.
                    </>
                  ) : (
                    <>Số tiền cần thanh toán toàn phần: <strong>{formatVnd(remainingDebt)}</strong>.</>
                  )}
                </p>
              </div>

              <Button
                variant="primary"
                size="md"
                loading={paying}
                onClick={handlePayNow}
                leftIcon={<CreditCard className="w-4 h-4" />}
                className="shrink-0"
              >
                {paying
                  ? "Đang chuyển hướng..."
                  : activePending
                  ? "Tiếp tục thanh toán VNPay"
                  : "Thanh toán qua VNPay"}
              </Button>
            </div>
          )}

          {/* Payment History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-primary-600" />
                <span>Lịch sử giao dịch thanh toán ({detail.payments.length})</span>
              </h4>
            </div>

            {detail.payments.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-subtle border border-stone-200 text-xs text-ink-muted">
                Chưa có giao dịch thanh toán nào cho hóa đơn này.
              </div>
            ) : (
              <div className="space-y-2.5">
                {detail.payments.map((payment) => {
                  const pMeta = getPaymentStatusMeta(payment.status);
                  const canResume =
                    payment.status === "PENDING" &&
                    Boolean(payment.paymentUrl) &&
                    new Date(payment.expiredAt).getTime() > Date.now();

                  return (
                    <div
                      key={payment.id}
                      className="p-3.5 rounded-xl border border-stone-200 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-ink-primary break-all">
                            {payment.paymentCode}
                          </span>
                          <Badge variant={pMeta.badgeVariant}>
                            <span className={cn("w-1.5 h-1.5 rounded-full", pMeta.dotClass)} />
                            {pMeta.label}
                          </Badge>
                          <span className="text-xs font-semibold text-ink-muted">
                            • {getPaymentMethodLabel(payment.paymentMethod)}
                            {payment.bankCode ? ` (${payment.bankCode})` : ""}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Tạo lúc: {formatDateTime(payment.createdAt)}
                          </span>
                          {payment.completedAt ? (
                            <span className="text-emerald-700 font-medium">
                              Hoàn tất: {formatDateTime(payment.completedAt)}
                            </span>
                          ) : (
                            <span>Hết hạn: {formatDateTime(payment.expiredAt)}</span>
                          )}
                          {payment.gatewayTransactionNo && (
                            <span className="font-mono break-all">Mã GD cổng: {payment.gatewayTransactionNo}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                        <span className="font-black text-sm text-ink-primary tabular-nums">
                          {formatVnd(payment.amount)}
                        </span>
                        {canResume && payment.paymentUrl && (
                          <a
                            href={payment.paymentUrl}
                            className="inline-flex items-center gap-1 text-xs font-bold text-primary-700 hover:text-primary-800"
                          >
                            <span>Mở lại VNPay</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
