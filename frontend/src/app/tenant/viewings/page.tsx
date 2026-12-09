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
  BookViewingModal,
  CancelViewingModal,
} from "@/features/viewings/ViewingModals";
import { getStoredToken, viewingsApi, listingsApi } from "@/lib/api-client";
import { ViewingAppointmentDto, ListingSummaryDto } from "@/types";
import { cn, NOTIFICATION_OPENED_EVENT } from "@/lib/utils";
import { Calendar, Plus, Search } from "lucide-react";

function TenantViewingsPageContent() {
  const { user, role } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [appointments, setAppointments] = useState<ViewingAppointmentDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Book New Viewing Modal
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [publicListings, setPublicListings] = useState<ListingSummaryDto[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [selectedListingId, setSelectedListingId] = useState<number>(0);
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return tomorrow.toISOString().split("T")[0];
  });
  const [bookingTime, setBookingTime] = useState("10:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [isVirtualViewing, setIsVirtualViewing] = useState<boolean>(false);
  const [bookingNotes, setBookingNotes] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Cancel Viewing Modal
  const [cancelTarget, setCancelTarget] = useState<ViewingAppointmentDto | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (role === "Landlord") {
      router.replace("/landlord/viewings");
    }
  }, [role, router]);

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
          roleView: "TENANT",
          page: 1,
          pageSize: 30,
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
    setListingsLoading(true);
    listingsApi
      .getPublicListings(30)
      .then((res) => {
        if (res.isSuccess && res.data && res.data.length > 0) {
          setPublicListings(res.data);
          setSelectedListingId(res.data[0].id);
        }
      })
      .catch(() => null)
      .finally(() => setListingsLoading(false));
  }, []);

  useEffect(() => {
    const handleNotificationOpened = () => {
      refreshAppointments(true);
    };
    window.addEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    return () => {
      window.removeEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    };
  }, [refreshAppointments]);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);

    if (!selectedListingId) {
      setBookingError("Vui lòng chọn phòng cần đặt lịch xem.");
      return;
    }
    if (!bookingDate || !bookingTime) {
      setBookingError("Vui lòng chọn đầy đủ ngày và giờ hẹn xem phòng!");
      return;
    }

    setBookingSubmitting(true);
    try {
      const scheduledIso = new Date(`${bookingDate}T${bookingTime}:00`).toISOString();
      const token = getStoredToken();
      if (!token) {
        showToast("Vui lòng đăng nhập để đặt lịch xem phòng.", "error");
        return;
      }

      const res = await viewingsApi.bookAppointment({
        listingId: selectedListingId,
        appointmentTime: scheduledIso,
        durationMinutes,
        notes: bookingNotes.trim() || undefined,
        isVirtualViewing,
      });

      if (!res.isSuccess) {
        const msg = res.error?.message || "Đặt lịch xem phòng không thành công.";
        setBookingError(msg);
        showToast(msg, "error");
        return;
      }

      showToast("Đặt lịch xem phòng thành công! Đã gửi thông báo tới chủ nhà.", "success");
      setIsBookModalOpen(false);
      setBookingNotes("");
      await loadAppointments();
    } finally {
      setBookingSubmitting(false);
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
        showToast("Đã hủy lịch hẹn xem phòng thành công.", "info");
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
          Yêu Cầu Đăng Nhập
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Vui lòng đăng nhập để đặt và quản lý các lịch hẹn xem phòng trực tiếp hoặc qua Video Call.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/tenant/viewings"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      </div>
    );
  }

  if (role === "Landlord") {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <Calendar className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Kênh Lịch Hẹn Dành Cho Chủ Nhà
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Tài khoản của bạn mang vai trò <strong className="text-ink-primary">Chủ nhà</strong>. Vui lòng chuyển sang trang Quản lý lịch xem phòng dành riêng cho Chủ nhà để theo dõi và duyệt lịch hẹn của khách thuê.
        </p>
        <div className="pt-2">
          <Link
            href="/landlord/viewings"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            <span>Đến trang Quản lý lịch xem phòng chủ nhà</span>
          </Link>
        </div>
      </div>
    );
  }

  const filterTabs = [
    { key: "ALL", label: "Tất cả lịch hẹn" },
    { key: "PENDING", label: "Chờ xác nhận" },
    { key: "CONFIRMED", label: "Đã xác nhận" },
    { key: "COMPLETED", label: "Đã hoàn thành" },
    { key: "CANCELLED", label: "Đã hủy" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10 w-full flex-1 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Lịch hẹn xem phòng</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight tabular-nums">
            Quản Lý Lịch Hẹn Xem Phòng ({totalCount})
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Đặt lịch xem trực tiếp hoặc qua Video Call, theo dõi xác nhận từ chủ nhà và liên hệ nhanh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">

          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setBookingError(null);
              setIsBookModalOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px]"
          >
            Đặt lịch xem phòng mới
          </Button>
        </div>
      </div>

      {/* Status Filter Bar */}
      <div
        role="tablist"
        aria-label="Lọc lịch hẹn theo trạng thái"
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
                "px-3.5 min-h-[40px] rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2",
                isSelected
                  ? "bg-primary-600 text-white border-primary-600 shadow-card"
                  : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Appointments List */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-surface rounded-xl border border-stone-200 shadow-card p-5 space-y-4"
            >
              <Skeleton className="h-5 w-1/3" rounded="sm" />
              <Skeleton className="h-5 w-3/4" rounded="sm" />
              <Skeleton className="h-20 w-full" rounded="lg" />
              <Skeleton className="h-10 w-1/2" rounded="lg" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Không tải được lịch hẹn xem phòng"
          message={loadError}
          onRetry={loadAppointments}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" aria-hidden="true" />}
          title="Chưa có lịch hẹn xem phòng nào ở trạng thái này"
          description="Khám phá danh sách phòng trên sàn tin để lựa chọn căn phòng ưng ý và đặt lịch hẹn trực tiếp với chủ trọ."
          action={
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Tìm phòng để đặt lịch xem</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {appointments.map((item) => (
            <ViewingAppointmentCard
              key={item.id}
              item={item}
              role="TENANT"
              isBusy={actionLoadingId === item.id}
              onMessage={(target) => router.push(`/messages?listingId=${target.listingId}`)}
              onCancel={(target) => {
                setCancelTarget(target);
                setCancelReason("");
              }}
            />
          ))}
        </div>
      )}

      {/* Modal: Đặt lịch xem phòng mới */}
      <BookViewingModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        publicListings={publicListings}
        listingsLoading={listingsLoading}
        selectedListingId={selectedListingId}
        onListingChange={setSelectedListingId}
        bookingDate={bookingDate}
        onDateChange={setBookingDate}
        bookingTime={bookingTime}
        onTimeChange={setBookingTime}
        durationMinutes={durationMinutes}
        onDurationChange={setDurationMinutes}
        isVirtualViewing={isVirtualViewing}
        onVirtualChange={setIsVirtualViewing}
        bookingNotes={bookingNotes}
        onNotesChange={setBookingNotes}
        submitting={bookingSubmitting}
        errorMsg={bookingError}
        onSubmit={handleBookAppointment}
      />

      {/* Modal: Xác nhận hủy lịch hẹn */}
      <CancelViewingModal
        target={cancelTarget}
        role="TENANT"
        reason={cancelReason}
        onReasonChange={setCancelReason}
        onClose={() => setCancelTarget(null)}
        onSubmit={handleConfirmCancel}
        submitting={cancelTarget ? actionLoadingId === cancelTarget.id : false}
      />
    </div>
  );
}

export default function TenantViewingsPage() {
  return (
    <RoleGuard role="Tenant">
      <TenantViewingsPageContent />
    </RoleGuard>
  );
}
