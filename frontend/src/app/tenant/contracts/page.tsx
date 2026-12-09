"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Badge } from "@/components/Badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { leasingApi } from "@/lib/leasing-api";
import {
  formatDate,
  formatVnd,
  getDepositMeta,
  getStatusMeta,
} from "@/features/leasing/leasing-helpers";
import { parseContractSnapshot } from "@/features/leasing/contract-snapshot";
import { LeasingContractDto } from "@/types";
import { cn } from "@/lib/utils";
import { ArrowRight, Calendar, Eye, FileText, KeyRound } from "lucide-react";

function TenantContractsPageContent() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [contracts, setContracts] = useState<LeasingContractDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await leasingApi.getContracts({ roleView: "TENANT", page: 1, pageSize: 50 });
      if (res.isSuccess && res.data) {
        setContracts(res.data.items);
      } else {
        const msg = res.error?.message || "Không tải được danh sách hợp đồng.";
        setLoadError(msg);
        showToast(msg, "error");
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user) loadContracts();
  }, [user, loadContracts]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <FileText className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Hợp Đồng Thuê Phòng Của Tôi
        </h1>
        <p className="text-sm text-ink-muted leading-relaxed">
          Vui lòng đăng nhập để xem hợp đồng, ký điện tử OTP và theo dõi tiền cọc.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/tenant/contracts"
            className="inline-flex items-center justify-center px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10 w-full flex-1 space-y-6">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Hợp đồng điện tử · Người thuê</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Hợp Đồng Thuê Của Tôi
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Xem bản thảo pháp lý A4, ký điện tử bằng mã OTP 6 số và kiểm tra minh bạch sổ cái tiền cọc.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-48 w-full" rounded="lg" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Không tải được hợp đồng của bạn"
          message={loadError}
          onRetry={loadContracts}
        />
      ) : contracts.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" aria-hidden="true" />}
          title="Bạn chưa có hợp đồng thuê nào"
          description="Khi chủ nhà gửi hợp đồng mới, hợp đồng sẽ xuất hiện tại đây để bạn soát điều khoản và ký OTP."
          action={
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors"
            >
              Khám phá phòng trọ
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contracts.map((ctr) => {
            const statusMeta = getStatusMeta(ctr.status);
            const depositMeta = getDepositMeta(ctr.depositStatus);
            const snap = parseContractSnapshot(ctr.documentSnapshot);
            const needMySign = ctr.status === "PENDING_SIGNATURE" && !ctr.tenantSignedAt;

            return (
              <Link
                key={ctr.id}
                href={`/tenant/contracts/${ctr.id}`}
                className={cn(
                  "block p-4 sm:p-5 rounded-xl bg-surface border shadow-card hover:shadow-card-hover transition-all space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                  needMySign
                    ? "border-primary-200 ring-1 ring-primary-100"
                    : "border-stone-200 hover:border-primary-300"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-subtle border border-stone-200 text-ink-primary tabular-nums">
                      {ctr.contractCode}
                    </span>
                    <h2 className="font-heading text-base font-bold text-ink-primary mt-2 line-clamp-1">
                      {snap.roomName || `Phòng #${ctr.roomId}`}
                    </h2>
                    {snap.propertyName && (
                      <p className="text-xs text-ink-muted mt-0.5 line-clamp-1">{snap.propertyName}</p>
                    )}
                  </div>
                  <Badge variant={statusMeta.badgeVariant || "neutral"} className="shrink-0">
                    <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
                    {statusMeta.label}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-subtle border border-stone-200 p-3.5 rounded-xl">
                  <div>
                    <div className="text-xs text-ink-muted font-medium">Giá thuê / tháng</div>
                    <div className="font-bold text-primary-700 text-base mt-0.5 tabular-nums">
                      {formatVnd(ctr.monthlyRent)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted font-medium">Tiền cọc</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="font-semibold text-ink-primary tabular-nums">
                        {formatVnd(ctr.depositAmount)}
                      </span>
                      <Badge variant={depositMeta.badgeVariant || "neutral"}>
                        {depositMeta.label}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <span className="text-ink-muted inline-flex items-center gap-1.5 font-medium tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                    <span>{formatDate(ctr.startDate)}</span>
                    <ArrowRight className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                    <span>{formatDate(ctr.endDate)}</span>
                  </span>
                  {needMySign ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-600 text-white font-semibold text-xs shadow-card">
                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mở phòng ký OTP</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-primary-700 font-semibold text-xs">
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xem hợp đồng</span>
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TenantContractsPage() {
  return (
    <RoleGuard role="Tenant">
      <TenantContractsPageContent />
    </RoleGuard>
  );
}
