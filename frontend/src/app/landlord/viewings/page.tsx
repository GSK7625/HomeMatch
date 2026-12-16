"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { ViewingAppointmentCard } from "@/features/viewings/ViewingAppointmentCard";
import {
  CancelViewingModal,
  ConfirmVirtualViewingModal,
} from "@/features/viewings/ViewingModals";
import { viewingsApi, getStoredToken } from "@/lib/api-client";
import { ViewingAppointmentDto } from "@/types";
import { cn, NOTIFICATION_OPENED_EVENT } from "@/lib/utils";
import {
  ArrowRight,
  Building2,
  Calendar,
  Eye,
  ShieldAlert,
} from "lucide-react";

function LandlordViewingsPageContent() {
  const { user, role } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [appointments, setAppointments] = useState<ViewingAppointmentDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Reject / Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<ViewingAppointmentDto | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  // Confirm Viewing Modal (supports virtualRoomUrl for PATCH /api/v1/viewings/appointments/{id}/confirm)
  const [confirmTarget, setConfirmTarget] = useState<ViewingAppointmentDto | null>(null);
  const [virtualRoomUrl, setVirtualRoomUrl] = useState("");

  const refreshAppointments = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) {
        setIsLoading(true);
        setLoadError(null);
      }
      try {
        const token = getStoredToken();
        if (!token) {
          setAppointments([]);
          setTotalCount(0);
          return;
        }

        const res = await viewingsApi.getAppointments({
          status: statusFilter,
          roleView: "LANDLORD",
          page: 1,
          pageSize: 50,
        });

        if (res.isSuccess && res.data) {
          setAppointments(res.data.items);
          setTotalCount(res.data.totalCount);
          setLoadError(null);
        } else if (!silent) {
          const msg = res.error?.message || "Không tải được danh sách lịch hẹn xem phòng.";
          setLoadError(msg);
          showToast(msg, "error");
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [user, statusFilter, showToast]
  );

  const loadAppointments = useCallback(() => refreshAppointments(false), [refreshAppointments]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    const handleNotificationOpened = () => {
      refreshAppointments(true);
    };
    window.addEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    return () => {
      window.removeEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    };
  }, [refreshAppointments]);

  const handleConfirmViewing = async (item: ViewingAppointmentDto, customVirtualUrl?: string) => {
    setActionLoadingId(item.id);
    try {
      const res = await viewingsApi.confirmAppointment(
        item.id,
        customVirtualUrl?.trim() || undefined
      );
      if (res.isSuccess) {
        showToast("Đã xác nhận lịch hẹn! Khách thuê đã nhận được thông báo.", "success");
        setConfirmTarget(null);
        setVirtualRoomUrl("");
        await loadAppointments();
      } else {
        showToast(res.error?.message || "Không thể xác nhận lịch hẹn.", "error");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCompleteViewing = async (item: ViewingAppointmentDto) => {
    setActionLoadingId(item.id);
    try {
      const res = await viewingsApi.completeAppointment(item.id);
      if (res.isSuccess) {
        showToast("Đã đánh dấu hoàn thành buổi xem phòng!", "success");
        await loadAppointments();
      } else {
        showToast(res.error?.message || "Không thể cập nhật trạng thái hoàn thành.", "error");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setActionLoadingId(cancelTarget.id);
    try {
      const token = getStoredToken();
      if (!token) {
        showToast("Vui lòng đăng nhập lại để thực hiện thao tác.", "error");
        return;
      }

      const res = await viewingsApi.cancelAppointment(
        cancelTarget.id,
        cancelReason.trim() || undefined
      );
      if (res.isSuccess) {
        showToast("Đã hủy lịch hẹn xem phòng thành công.", "success");
        setCancelTarget(null);
        setCancelReason("");
        await loadAppointments();
      } else {
        showToast(res.error?.message || "Không thể hủy lịch hẹn.", "error");
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <Calendar className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Kênh Quản Lý Dành Cho Chủ Nhà
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Vui lòng đăng nhập với tài khoản Chủ nhà để xem và phê duyệt các lịch hẹn xem phòng của khách thuê.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/landlord/viewings"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            <span>Đăng nhập tài khoản Chủ nhà</span>
          </Link>
        </div>
      </div>
    );
  }

  if (role === "Tenant") {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto shadow-card">
          <ShieldAlert className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Yêu Cầu Quyền Chủ Nhà
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Tài khoản của bạn hiện là <strong className="text-ink-primary">Người thuê (Tenant)</strong>. Trang này chỉ dành cho Chủ nhà quản lý các lịch hẹn xem phòng thuộc quyền sở hữu của mình.
        </p>
        <div className="pt-2">
          <Link
            href="/tenant/viewings"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            <span>Về trang Lịch xem phòng người thuê</span>
          </Link>
        </div>
      </div>
    );
  }

  const pendingCount = appointments.filter((x) => x.status === "PENDING").length;
  const filterTabs = [
    { key: "ALL", label: `Tất cả (${totalCount})`, highlight: false },
    { key: "PENDING", label: `Chờ duyệt (${pendingCount})`, highlight: pendingCount > 0 },
    { key: "CONFIRMED", label: "Đã xác nhận", highlight: false },
    { key: "COMPLETED", label: "Đã hoàn thành", highlight: false },
    { key: "CANCELLED", label: "Đã hủy", highlight: false },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10 w-full flex-1 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>Kênh Chủ Nhà · Quản lý lịch hẹn</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight tabular-nums">
            Lịch Hẹn Xem Phòng ({totalCount})
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Theo dõi yêu cầu đặt lịch xem phòng từ khách thuê cho các phòng thuộc sở hữu của bạn, phê duyệt và liên hệ trực tiếp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">

          <Link
            href="/landlord/listings"
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[40px] rounded-lg border border-stone-300 bg-surface hover:bg-subtle text-ink-primary text-xs sm:text-sm font-semibold transition-colors"
          >
            <Eye className="w-4 h-4 text-ink-muted" aria-hidden="true" />
            <span>Xem tin đăng của tôi</span>
          </Link>

          <Link
            href="/landlord/dashboard"
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] sm:min-h-[40px] rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs sm:text-sm font-semibold shadow-card transition-colors"
          >
            <span>Tổng quan tài chính</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Lọc lịch hẹn xem phòng theo trạng thái"
        className="flex flex-wrap items-center gap-2"
      >
        {filterTabs.map((tab) => {
          const isSelected = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                "px-4 min-h-[40px] rounded-xl text-xs font-semibold border transition-all relative cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2",
                isSelected
                  ? "bg-primary-600 text-white border-primary-600 shadow-card"
                  : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary",
                tab.highlight && !isSelected && "border-amber-300 text-amber-800 bg-amber-50/70"
              )}
            >
              {tab.label}
              {tab.highlight && !isSelected && (
                <span className="w-2 h-2 rounded-full bg-amber-600 absolute -top-1 -right-1" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Appointments List */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-surface rounded-xl border border-stone-200 shadow-card p-5 space-y-3"
            >
              <Skeleton className="h-5 w-1/3" rounded="sm" />
              <Skeleton className="h-5 w-2/3" rounded="sm" />
              <Skeleton className="h-20 w-full" rounded="lg" />
              <Skeleton className="h-10 w-1/2" rounded="lg" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Không tải được danh sách lịch hẹn"
          message={loadError}
          onRetry={loadAppointments}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" aria-hidden="true" />}
          title="Không có lịch hẹn xem phòng nào"
          description={
            statusFilter === "ALL"
              ? "Hiện chưa có khách thuê nào đặt lịch xem các phòng trọ của bạn."
              : "Không có lịch hẹn nào ở trạng thái đã chọn."
          }
          action={
            statusFilter !== "ALL" ? (
              <Button variant="outline" size="md" onClick={() => setStatusFilter("ALL")}>
                Xem tất cả lịch hẹn
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {appointments.map((item) => (
            <ViewingAppointmentCard
              key={item.id}
              item={item}
              role="LANDLORD"
              isBusy={actionLoadingId === item.id}
              onMessage={(target) => router.push(`/messages?listingId=${target.listingId}`)}
              onApprove={(target) => {
                if (target.virtualViewing) {
                  setConfirmTarget(target);
                  setVirtualRoomUrl(target.virtualViewing.roomUrl || "");
                } else {
                  handleConfirmViewing(target);
                }
              }}
              onComplete={handleCompleteViewing}
              onCancel={(target) => {
                setCancelTarget(target);
                setIsRejecting(target.status === "PENDING");
                setCancelReason("");
              }}
            />
          ))}
        </div>
      )}

      {/* Confirm Virtual Viewing Modal */}
      <ConfirmVirtualViewingModal
        target={confirmTarget}
        virtualRoomUrl={virtualRoomUrl}
        onVirtualRoomUrlChange={setVirtualRoomUrl}
        onClose={() => setConfirmTarget(null)}
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmTarget) handleConfirmViewing(confirmTarget, virtualRoomUrl);
        }}
        submitting={confirmTarget ? actionLoadingId === confirmTarget.id : false}
      />

      {/* Reject / Cancel Modal */}
      <CancelViewingModal
        target={cancelTarget}
        role="LANDLORD"
        isRejecting={isRejecting}
        reason={cancelReason}
        onReasonChange={setCancelReason}
        onClose={() => setCancelTarget(null)}
        onSubmit={handleConfirmCancel}
        submitting={cancelTarget ? actionLoadingId === cancelTarget.id : false}
      />
    </div>
  );
}

export default function LandlordViewingsPage() {
  return (
    <RoleGuard role="Landlord">
      <LandlordViewingsPageContent />
    </RoleGuard>
  );
}
