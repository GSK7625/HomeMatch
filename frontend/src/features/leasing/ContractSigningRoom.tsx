"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Badge } from "@/components/Badge";
import { ErrorState, LoadingSpinner } from "@/components/FeedbackStates";
import { leasingApi } from "@/lib/leasing-api";
import { billingApi } from "@/lib/billing-api";
import {
  formatDate,
  formatDateTime,
  formatVnd,
  getStatusMeta,
  LIFECYCLE_STEPS,
} from "@/features/leasing/leasing-helpers";
import { calcLeaseMonths, parseContractSnapshot } from "@/features/leasing/contract-snapshot";
import { ContractA4Document } from "@/features/leasing/ContractA4Document";
import { OtpSignPanel } from "@/features/leasing/OtpSignPanel";
import { LeasingContractDetailDto } from "@/types";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CreditCard,
  FileCheck2,
  User,
  Wallet,
} from "lucide-react";

interface ContractSigningRoomProps {
  contractId: number;
  role: "LANDLORD" | "TENANT";
}

export function ContractSigningRoom({ contractId, role }: ContractSigningRoomProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [detail, setDetail] = useState<LeasingContractDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyDoc, setBusyDoc] = useState(false);
  const [payingDeposit, setPayingDeposit] = useState(false);

  const backHref = role === "LANDLORD" ? "/landlord/contracts" : "/tenant/contracts";

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await leasingApi.getContractDetails(contractId);
      if (res.isSuccess && res.data) {
        setDetail(res.data);
      } else {
        const msg = res.error?.message || "Không tìm thấy hợp đồng.";
        setLoadError(msg);
        showToast(msg, "error");
      }
    } finally {
      setLoading(false);
    }
  }, [contractId, showToast]);

  useEffect(() => {
    if (user && contractId > 0) loadDetail();
  }, [user, contractId, loadDetail]);

  const snapshot = useMemo(
    () => parseContractSnapshot(detail?.documentSnapshot),
    [detail?.documentSnapshot]
  );

  const handleDownloadOriginal = async () => {
    setBusyDoc(true);
    try {
      const res = await leasingApi.getDocumentUrl(contractId);
      if (res.isSuccess && res.data?.downloadUrl) {
        window.open(res.data.downloadUrl, "_blank", "noopener,noreferrer");
      } else {
        showToast(res.error?.message || "Chưa có file PDF gốc đính kèm.", "info");
      }
    } finally {
      setBusyDoc(false);
    }
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard?.writeText(hash);
    showToast("Đã sao chép mã kiểm chứng SHA-256!", "info");
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 sm:py-20 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <FileCheck2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Hợp Đồng Thuê Nhà Điện Tử
        </h1>
        <p className="text-sm text-ink-muted leading-relaxed">
          Vui lòng đăng nhập để xem và ký xác thực hợp đồng.
        </p>
        <div className="pt-1">
          <Link
            href={`/auth/login?redirect=${backHref}/${contractId}`}
            className="inline-flex items-center justify-center px-5 min-h-[44px] rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold shadow-card transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20">
        <LoadingSpinner label="Đang tải bản thảo hợp đồng điện tử..." />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 space-y-4">
        <h1 className="sr-only">Chi tiết hợp đồng #{contractId}</h1>
        <ErrorState
          title={`Không thể tải hợp đồng #${contractId}`}
          message={
            loadError ||
            "Hợp đồng không tồn tại hoặc tài khoản của bạn không có quyền xem."
          }
          onRetry={loadDetail}
          action={
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg border border-stone-300 bg-surface hover:bg-subtle text-sm font-semibold text-ink-primary transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay lại danh sách</span>
            </Link>
          }
        />
      </div>
    );
  }

  const statusMeta = getStatusMeta(detail.status);
  const months = calcLeaseMonths(detail.startDate, detail.endDate);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 w-full flex-1 space-y-5 print:max-w-none print:p-0 print:m-0 print:space-y-0">
      {/* Back Link */}
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-primary-700 transition-colors print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Quay lại danh sách hợp đồng</span>
      </Link>

      {/* Top E-Contract Header Card */}
      <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-6 space-y-5 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-card shrink-0">
              <FileCheck2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary tracking-tight">
                  Hợp Đồng Thuê Nhà Điện Tử
                </h1>
                <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-subtle text-ink-primary border border-stone-200 tabular-nums">
                  #{detail.contractCode}
                </span>
              </div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Xác lập pháp lý theo Luật Nhà ở 2023, Bộ luật Dân sự 2015 &amp; Luật Giao dịch Điện tử 2023
              </p>
            </div>
          </div>

          <Badge variant={statusMeta.badgeVariant || "neutral"} className="self-start sm:self-center py-1 px-3">
            <span className={cn("w-2 h-2 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </Badge>
        </div>

        {/* Lifecycle Stepper */}
        {statusMeta.step >= 0 && (
          <nav aria-label="Tiến trình vòng đời hợp đồng" className="pt-1">
            <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {LIFECYCLE_STEPS.map((stepLabel, idx) => {
                const isDone = statusMeta.step > idx;
                const isCurrent = statusMeta.step === idx;
                return (
                  <li
                    key={stepLabel}
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "flex flex-col sm:flex-row items-center gap-1.5 px-2 py-2 rounded-lg border text-center sm:text-left transition-colors",
                      isCurrent
                        ? "bg-primary-50 border-primary-200 text-primary-800"
                        : isDone
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                        : "bg-subtle/60 border-stone-200 text-ink-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "w-5 h-5 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 tabular-nums",
                        isCurrent
                          ? "bg-primary-600 text-white"
                          : isDone
                          ? "bg-emerald-600 text-white"
                          : "bg-stone-200 text-ink-secondary"
                      )}
                    >
                      {isDone ? <Check className="w-3 h-3" aria-hidden="true" /> : idx + 1}
                    </span>
                    <span className="text-xs font-semibold truncate max-w-full">{stepLabel}</span>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        {/* 4 Summary Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <SummaryTile
            icon={Building2}
            label="Phòng thuê & Địa chỉ"
            primary={snapshot.roomName || `Phòng #${detail.roomId}`}
            secondary={snapshot.propertyName || snapshot.propertyAddress || "Tài sản xác thực HomeMatch"}
          />
          <SummaryTile
            icon={User}
            label="Đại diện Bên A (Chủ trọ)"
            primary={snapshot.landlord?.fullName || `Chủ nhà #${detail.landlordId}`}
            secondary={snapshot.landlord?.phone || "Chủ nhà trên HomeMatch"}
          />
          <SummaryTile
            icon={Wallet}
            label="Giá thuê & Tiền cọc"
            primary={`${formatVnd(detail.monthlyRent)} /tháng`}
            secondary={`Cọc ${formatVnd(detail.depositAmount)} · Đóng ngày ${detail.billingDueDay}`}
            highlight
          />
          <SummaryTile
            icon={Calendar}
            label="Thời hạn hợp đồng"
            primary={`${months} Tháng`}
            secondary={`${formatDate(detail.startDate)} – ${formatDate(detail.endDate)}`}
          />
        </div>

        {/* 2-Party Signing Progress Strip */}
        <div className="pt-3.5 border-t border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <PartyProgressItem
              label={`Chủ nhà (Bên A)${role === "LANDLORD" ? " · Bạn" : ""}`}
              signedAt={detail.landlordSignedAt}
            />
            <span className="hidden sm:block h-px w-8 bg-stone-300" aria-hidden="true" />
            <PartyProgressItem
              label={`Khách thuê (Bên B)${role === "TENANT" ? " · Bạn" : ""}`}
              signedAt={detail.tenantSignedAt}
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-stone-200 text-ink-secondary text-xs font-medium self-start md:self-auto">
            <Cloud className="w-3.5 h-3.5 text-primary-700" aria-hidden="true" />
            <span>Cloudflare R2 Presigned Document Safe</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: A4 Document (Left) + OTP & Deposit Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start print:block">
        <div className="lg:col-span-8 print:w-full">
          <ContractA4Document
            detail={detail}
            snapshot={snapshot}
            busyDoc={busyDoc}
            onDownloadOriginal={handleDownloadOriginal}
            onCopyHash={handleCopyHash}
          />
        </div>

        <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4 print:hidden">
          {role === "TENANT" && detail.status === "SIGNED" && (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-500/20 space-y-3">
              <div className="flex items-center gap-2 text-blue-100 text-[11px] font-bold uppercase tracking-wider">
                <CreditCard className="w-4 h-4" />
                <span>Bước cuối: Thanh toán kích hoạt</span>
              </div>
              <h3 className="text-base font-black leading-snug">
                Thanh toán tiền cọc & Kích hoạt hợp đồng
              </h3>
              <p className="text-xs text-blue-100 leading-relaxed">
                Cả hai bên đã hoàn tất ký số. Thanh toán khoản cọc{" "}
                <strong className="text-white">
                  {formatVnd(detail.depositAmount > 0 ? detail.depositAmount : detail.monthlyRent)}
                </strong>{" "}
                để hệ thống tự động chuyển hợp đồng sang trạng thái <strong>ACTIVE</strong>.
              </p>
              <button
                type="button"
                disabled={payingDeposit}
                onClick={async () => {
                  setPayingDeposit(true);
                  try {
                    const res = await billingApi.payContractDeposit(detail.id);
                    if (res.isSuccess && res.data?.paymentUrl) {
                      window.location.href = res.data.paymentUrl;
                    } else {
                      showToast(
                        res.error?.message || "Không thể khởi tạo giao dịch thanh toán.",
                        "error"
                      );
                    }
                  } finally {
                    setPayingDeposit(false);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60"
              >
                {payingDeposit ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang tạo cổng thanh toán...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>Thanh toán qua VNPay ngay</span>
                  </>
                )}
              </button>
            </div>
          )}

          {detail.status === "ACTIVE" && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-black text-emerald-900">Hợp đồng đã kích hoạt (ACTIVE)</div>
                <p className="text-emerald-700 mt-0.5">
                  Hợp đồng đang có hiệu lực pháp lý. Tiền cọc:{" "}
                  <span className="font-bold">{detail.depositStatus}</span>.
                </p>
              </div>
            </div>
          )}

          <OtpSignPanel detail={detail} role={role} onUpdated={loadDetail} />
        </div>
      </div>
    </div>
  );
}

function SummaryTile({
  icon: Icon,
  label,
  primary,
  secondary,
  highlight,
}: {
  icon: React.ElementType;
  label: string;
  primary: string;
  secondary: string;
  highlight?: boolean;
}) {
  return (
    <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
        <Icon className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className={cn("text-sm font-bold truncate tabular-nums", highlight ? "text-primary-700" : "text-ink-primary")}>
        {primary}
      </div>
      <div className="text-xs text-ink-muted truncate tabular-nums">{secondary}</div>
    </div>
  );
}

function PartyProgressItem({ label, signedAt }: { label: string; signedAt?: string | null }) {
  const signed = Boolean(signedAt);
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
          signed ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"
        )}
      >
        {signed ? (
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Clock className="w-4 h-4" aria-hidden="true" />
        )}
      </div>
      <div>
        <div className="font-semibold text-ink-primary text-xs">{label}</div>
        <div className={cn("text-xs font-medium tabular-nums", signed ? "text-emerald-700" : "text-amber-800")}>
          {signed ? `Đã ký số · ${formatDateTime(signedAt)}` : "Đang chờ ký OTP"}
        </div>
      </div>
    </div>
  );
}
