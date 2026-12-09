"use client";

import React, { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { leasingApi } from "@/lib/leasing-api";
import { billingApi } from "@/lib/billing-api";
import {
  getStoredToken,
  notificationsApi,
  tenantOverviewApi,
  viewingsApi,
} from "@/lib/api-client";
import {
  formatDate,
  formatVnd,
  getStatusMeta,
} from "@/features/leasing/leasing-helpers";
import { parseContractSnapshot } from "@/features/leasing/contract-snapshot";
import { TenantBillingTab } from "@/features/billing/TenantBillingTab";
import {
  BillingDebtSummaryDto,
  LeasingContractDto,
  NotificationDto,
  ViewedListingContractItem,
  ViewingAppointmentDto,
} from "@/types";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { EmptyState, LoadingSpinner } from "@/components/FeedbackStates";
import { useToast } from "@/components/Toast";
import {
  FileText,
  DollarSign,
  Heart,
  Calendar,
  Eye,
  MessageSquare,
  Clock,
  Bell,
  ArrowRight,
  MapPin,
  Maximize2,
  Check,
  User,
  Search,
} from "lucide-react";
import {
  cn,
  dispatchNotificationRead,
  NOTIFICATION_OPENED_EVENT,
  NOTIFICATION_READ_EVENT,
  resolveNotificationTarget,
} from "@/lib/utils";

type TenantDashboardTab = "overview" | "history" | "contracts" | "bills";

function parseInitialTab(tabParam: string | null): TenantDashboardTab {
  if (tabParam === "history" || tabParam === "contracts" || tabParam === "bills") {
    return tabParam;
  }
  return "overview";
}

function TenantDashboardContent() {
  const { user, role } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<TenantDashboardTab>(() =>
    parseInitialTab(searchParams.get("tab"))
  );

  const [contracts, setContracts] = useState<LeasingContractDto[]>([]);
  const [viewedListings, setViewedListings] = useState<ViewedListingContractItem[]>([]);
  const [upcomingViewings, setUpcomingViewings] = useState<ViewingAppointmentDto[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<NotificationDto[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [unpaidInvoicesCount, setUnpaidInvoicesCount] = useState(0);

  const [stats, setStats] = useState({
    viewedCount: 0,
    favCount: 0,
    viewingCount: 0,
    chatCount: 0,
  });

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "overview" || tabParam === "history" || tabParam === "contracts" || tabParam === "bills") {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (role === "Landlord") {
      router.replace("/landlord/dashboard");
    }
  }, [role, router]);

  const handleDebtSummaryChange = useCallback((summary: BillingDebtSummaryDto | null) => {
    setUnpaidInvoicesCount(summary?.totalUnpaidInvoices ?? 0);
  }, []);

  const refreshDashboard = useCallback(
    async () => {
      if (!user) return;

      try {
        const token = getStoredToken();
        if (token) {
          const [dashRes, viewedRes, viewingsRes, notifRes, contractsRes, debtSummaryRes] = await Promise.all([
            tenantOverviewApi.getDashboard(),
            tenantOverviewApi.getViewedListings(1, 6),
            viewingsApi.getAppointments({ roleView: "TENANT", page: 1, pageSize: 6 }),
            notificationsApi.getNotifications({ page: 1, pageSize: 5 }),
            leasingApi.getContracts({ roleView: "TENANT", page: 1, pageSize: 20 }),
            billingApi.getDebtSummary(),
          ]);

          if (dashRes.isSuccess && dashRes.data) {
            setStats({
              viewedCount: dashRes.data.totalViewedListings,
              favCount: dashRes.data.totalSavedListings,
              viewingCount: dashRes.data.totalAppointments,
              chatCount: dashRes.data.totalConversations,
            });
          } else {
            // When no token: clean empty states, absolutely no mock listings or mock viewings
            setStats({
              viewedCount: 0,
              favCount: 0,
              viewingCount: 0,
              chatCount: 0,
            });
            setViewedListings([]);
            setUpcomingViewings([]);
            setRecentNotifications([]);
            setUnreadNotificationsCount(0);
          }

          setViewedListings(viewedRes.isSuccess && viewedRes.data ? viewedRes.data.items : []);
          setUpcomingViewings(viewingsRes.isSuccess && viewingsRes.data ? viewingsRes.data.items : []);
          setRecentNotifications(notifRes.isSuccess && notifRes.data ? notifRes.data.items : []);
          setUnreadNotificationsCount(notifRes.isSuccess && notifRes.data ? notifRes.data.unreadCount : 0);
          setContracts(contractsRes.isSuccess && contractsRes.data ? contractsRes.data.items : []);
          setUnpaidInvoicesCount(
            debtSummaryRes.isSuccess && debtSummaryRes.data
              ? debtSummaryRes.data.totalUnpaidInvoices
              : 0
          );
        } else {
          setStats({
            viewedCount: 0,
            favCount: 0,
            viewingCount: 0,
            chatCount: 0,
          });
          setViewedListings([]);
          setUpcomingViewings([]);
          setRecentNotifications([]);
          setUnreadNotificationsCount(0);
          setContracts([]);
          setUnpaidInvoicesCount(0);
        }
      } catch {
        showToast("Không thể tải thông tin Dashboard. Vui lòng tải lại trang.", "error");
      }
    },
    [user, showToast]
  );

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => {
    const handleNotificationOpened = () => {
      refreshDashboard();
    };
    const handleNotificationReadSync = (event: Event) => {
      const customEvent = event as CustomEvent<{ id?: number }>;
      const readId = customEvent.detail?.id;
      if (readId) {
        setRecentNotifications((prev) => {
          const existedUnread = prev.some((n) => n.id === readId && !n.isRead);
          if (existedUnread) {
            setUnreadNotificationsCount((count) => Math.max(0, count - 1));
          }
          return prev.map((n) => (n.id === readId ? { ...n, isRead: true } : n));
        });
      } else {
        setRecentNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadNotificationsCount(0);
      }
    };
    window.addEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    window.addEventListener(NOTIFICATION_READ_EVENT, handleNotificationReadSync);
    return () => {
      window.removeEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
      window.removeEventListener(NOTIFICATION_READ_EVENT, handleNotificationReadSync);
    };
  }, [refreshDashboard]);
  const handleMarkNotificationRead = async (notif: NotificationDto) => {
    if (notif.isRead) return;
    const token = getStoredToken();
    if (token) {
      await notificationsApi.markAsRead(notif.id);
    }
    setRecentNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
    );
    setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    dispatchNotificationRead(notif.id);
  };

  const handleOpenNotification = async (notif: NotificationDto) => {
    await handleMarkNotificationRead(notif);
    router.push(resolveNotificationTarget(notif, role));
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<FileText className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Yêu Cầu Đăng Nhập"
          description="Vui lòng đăng nhập tài khoản Người thuê để xem Dashboard tìm phòng, lịch sử xem phòng, thông báo và hợp đồng thuê nhà."
          action={
            <Link
              href="/auth/login?redirect=/tenant/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card transition-all"
            >
              <span>Đăng nhập tài khoản Người thuê</span>
            </Link>
          }
        />
      </div>
    );
  }

  if (role === "Landlord") {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<FileText className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Kênh Quản Lý Dành Cho Chủ Nhà"
          description="Tài khoản của bạn mang vai trò Chủ nhà (Landlord). Vui lòng chuyển sang trang Tổng quan quản lý tài chính và vận hành của chủ nhà."
          action={
            <Link
              href="/landlord/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card transition-all"
            >
              <span>Đến Dashboard Chủ Nhà</span>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6 sm:space-y-8">
      <h1 className="sr-only">Tổng quan người thuê</h1>

      {/* 4 KPI Stat Cards (Mục 3.4.1) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link
          href="/tenant/viewed-listings"
          className="bg-surface p-3.5 sm:p-5 rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-primary-300 transition-all flex items-center gap-2.5 sm:gap-4 group min-w-0"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary-50 text-primary-600 group-hover:bg-primary-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-xl sm:text-2xl font-black text-ink-primary tabular-nums">
              {stats.viewedCount}
            </span>
            <span className="text-xs text-ink-secondary font-medium group-hover:text-primary-700 block">
              Phòng đã xem →
            </span>
          </div>
        </Link>

        <Link
          href="/tenant/favorites"
          className="bg-surface p-3.5 sm:p-5 rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-rose-300 transition-all flex items-center gap-2.5 sm:gap-4 group min-w-0"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-xl sm:text-2xl font-black text-ink-primary tabular-nums">
              {stats.favCount}
            </span>
            <span className="text-xs text-ink-secondary font-medium group-hover:text-rose-700 block">
              Tin đã lưu →
            </span>
          </div>
        </Link>

        <Link
          href="/tenant/viewings"
          className="bg-surface p-3.5 sm:p-5 rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-amber-300 transition-all flex items-center gap-2.5 sm:gap-4 group min-w-0"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-xl sm:text-2xl font-black text-ink-primary tabular-nums">
              {stats.viewingCount}
            </span>
            <span className="text-xs text-ink-secondary font-medium group-hover:text-amber-700 block">
              Lịch hẹn xem →
            </span>
          </div>
        </Link>

        <Link
          href="/messages"
          className="bg-surface p-3.5 sm:p-5 rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-emerald-300 transition-all flex items-center gap-2.5 sm:gap-4 group min-w-0"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-xl sm:text-2xl font-black text-ink-primary tabular-nums">
              {stats.chatCount}
            </span>
            <span className="text-xs text-ink-secondary font-medium group-hover:text-emerald-700 block">
              Phiên chat →
            </span>
          </div>
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-stone-200 gap-4 sm:gap-5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={cn(
            "pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer",
            activeTab === "overview"
              ? "border-primary-600 text-primary-700"
              : "border-transparent text-ink-muted hover:text-ink-primary"
          )}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Tổng Quan Tìm Phòng &amp; Thông Báo</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer",
            activeTab === "history"
              ? "border-primary-600 text-primary-700"
              : "border-transparent text-ink-muted hover:text-ink-primary"
          )}
        >
          <Eye className="w-4 h-4 shrink-0" />
          <span>Danh Sách Phòng Đã Xem ({stats.viewedCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("contracts")}
          className={cn(
            "pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer",
            activeTab === "contracts"
              ? "border-primary-600 text-primary-700"
              : "border-transparent text-ink-muted hover:text-ink-primary"
          )}
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>Hợp Đồng Thuê Nhà ({contracts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("bills")}
          className={cn(
            "pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer",
            activeTab === "bills"
              ? "border-primary-600 text-primary-700"
              : "border-transparent text-ink-muted hover:text-ink-primary"
          )}
        >
          <DollarSign className="w-4 h-4 shrink-0" />
          <span>Hóa Đơn &amp; Điện Nước</span>
          {unpaidInvoicesCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black tabular-nums">
              {unpaidInvoicesCount}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: Overview (Upcoming Viewings + Recent Notifications) */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Lịch hẹn xem phòng gần đây (Mục 3.3.1) */}
          <div className="lg:col-span-7 bg-surface rounded-2xl border border-stone-200 shadow-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading font-bold text-ink-primary text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary-600" />
                  <span>Lịch Hẹn Xem Phòng Của Bạn</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Theo dõi trạng thái xác nhận từ chủ nhà cho các buổi hẹn sắp tới
                </p>
              </div>
              <Link
                href="/tenant/viewings"
                className="text-xs font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1"
              >
                <span>Quản lý tất cả</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingViewings.length === 0 ? (
              <EmptyState
                icon={<Calendar className="w-6 h-6" aria-hidden="true" />}
                title="Bạn chưa có lịch hẹn xem phòng nào"
                description="Hãy đặt lịch hẹn để chủ nhà chuẩn bị đón tiếp!"
                action={
                  <Link
                    href="/listings"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700 transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Tìm phòng để đặt lịch xem</span>
                  </Link>
                }
                className="p-6 sm:p-8"
              />
            ) : (
              <div className="space-y-3">
                {upcomingViewings.map((vw) => {
                  const statusVariant =
                    vw.status === "CONFIRMED"
                      ? ("success" as const)
                      : vw.status === "CANCELLED"
                      ? ("danger" as const)
                      : vw.status === "COMPLETED"
                      ? ("primary" as const)
                      : ("warning" as const);

                  const statusLabel =
                    vw.status === "CONFIRMED"
                      ? "Đã xác nhận"
                      : vw.status === "CANCELLED"
                      ? "Đã hủy"
                      : vw.status === "COMPLETED"
                      ? "Hoàn thành"
                      : "Chờ xác nhận";

                  return (
                    <div
                      key={vw.id}
                      className="p-4 rounded-xl border border-stone-200 hover:border-primary-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant={statusVariant}>{statusLabel}</Badge>
                          <span className="text-xs font-bold text-ink-primary truncate">
                            {vw.listingTitle}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1 font-semibold text-primary-700">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(vw.appointmentTime).toLocaleString("vi-VN")}
                          </span>
                          <span>• Chủ nhà: {vw.landlordName}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => router.push(`/messages?listingId=${vw.listingId}`)}
                        >
                          Nhắn tin
                        </Button>
                        <Link
                          href="/tenant/viewings"
                          className="h-9 px-3 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 text-xs font-semibold inline-flex items-center transition-colors"
                        >
                          Chi tiết
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Thông báo tài khoản mới nhất (Mục 3.4.3) */}
          <div className="lg:col-span-5 bg-surface rounded-2xl border border-stone-200 shadow-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary-600" />
                <h2 className="font-heading font-bold text-ink-primary text-base">
                  Thông Báo Mới Nhất
                </h2>
                {unreadNotificationsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </div>

              <Link
                href="/tenant/notifications"
                className="text-xs font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentNotifications.length === 0 ? (
              <EmptyState
                icon={<Bell className="w-6 h-6" aria-hidden="true" />}
                title="Chưa có thông báo mới"
                description="Hiện chưa có thông báo mới nào cho tài khoản của bạn."
                className="p-6 sm:p-8"
              />
            ) : (
              <div className="space-y-2.5">
                {recentNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenNotification(notif)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenNotification(notif);
                      }
                    }}
                    className={cn(
                      "p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 cursor-pointer hover:border-primary-300 hover:shadow-card",
                      notif.isRead
                        ? "bg-surface border-stone-200"
                        : "bg-primary-50/40 border-primary-200"
                    )}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {!notif.isRead && (
                          <span className="w-2 h-2 rounded-full bg-primary-600 shrink-0" />
                        )}
                        <h4 className="text-xs font-bold text-ink-primary truncate">
                          {notif.title}
                        </h4>
                      </div>
                      <p className="text-xs text-ink-secondary line-clamp-2">
                        {notif.content}
                      </p>
                      <span className="text-xs text-ink-muted block">
                        {new Date(notif.createdAt).toLocaleString("vi-VN")}
                      </span>
                    </div>

                    {!notif.isRead && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMarkNotificationRead(notif);
                        }}
                        aria-label="Đánh dấu đã đọc"
                        title="Đánh dấu đã đọc"
                        className="h-8 w-8 px-0 text-emerald-700 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Viewed Listings History (Mục 3.4.2) */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-muted">
              Danh sách các phòng trọ bạn đã truy cập gần đây.
            </p>
            <Link
              href="/tenant/viewed-listings"
              className="text-xs font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1"
            >
              <span>Mở trang Lịch sử xem phòng đầy đủ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {viewedListings.length === 0 ? (
            <EmptyState
              icon={<Eye className="w-6 h-6" aria-hidden="true" />}
              title="Chưa có lịch sử xem phòng"
              description="Chưa có lịch sử xem phòng nào được ghi nhận."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {viewedListings.map((item) => {
                const listingSlug = String(item.listingId);
                const defaultImg =
                  item.primaryImageUrl ||
                  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80";

                return (
                  <div
                    key={item.viewId}
                    className="bg-surface rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover transition-all overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-subtle relative overflow-hidden">
                        <Image
                          src={defaultImg}
                          alt={item.title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          unoptimized={defaultImg.startsWith("data:") || defaultImg.startsWith("blob:")}
                          className="object-cover"
                        />
                        <div className="absolute bottom-3 right-3 px-3 py-1 rounded-xl bg-primary-600 text-white text-xs font-black shadow-card tabular-nums">
                          {item.price.toLocaleString("vi-VN")} đ/tháng
                        </div>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <Link href={`/listings/${listingSlug}`}>
                          <h3 className="font-heading font-bold text-ink-primary text-sm hover:text-primary-700 line-clamp-1">
                            {item.title}
                          </h3>
                        </Link>

                        <div className="flex items-start gap-1.5 text-xs text-ink-muted">
                          <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0 mt-0.5" />
                          <span className="line-clamp-1">
                            {item.address || "TP. Hồ Chí Minh"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs text-ink-secondary">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Maximize2 className="w-3.5 h-3.5 text-primary-600" />
                            <span>{item.areaSqm} m²</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-ink-muted">
                            <User className="w-3.5 h-3.5 text-ink-muted" />
                            <span>{item.landlordName}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-1 flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          router.push(`/messages?listingId=${item.listingId}`)
                        }
                        leftIcon={<MessageSquare className="w-3.5 h-3.5 text-primary-600" />}
                        className="flex-1"
                      >
                        Chat chủ nhà
                      </Button>

                      <Link
                        href={`/listings/${listingSlug}`}
                        className="flex-1 h-9 px-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Đặt lịch</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Contracts */}
      {activeTab === "contracts" && (
        <div className="space-y-4">
          {contracts.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" aria-hidden="true" />}
              title="Chưa Có Hợp Đồng Thuê Nhà"
              description="Bạn hiện chưa có hợp đồng thuê nhà điện tử nào trên hệ thống. Khi bạn ký kết hợp đồng với chủ trọ, các thông tin hợp đồng, tiền cọc và thời hạn sẽ hiển thị tại đây."
            />
          ) : (
            contracts.map((ctr) => {
              const statusMeta = getStatusMeta(ctr.status);
              const snap = parseContractSnapshot(ctr.documentSnapshot);
              return (
                <Link
                  key={ctr.id}
                  href={`/tenant/contracts/${ctr.id}`}
                  className="block bg-surface rounded-2xl border border-stone-200 hover:border-primary-300 shadow-card p-4 sm:p-6 space-y-4 transition-all"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold bg-subtle px-2.5 py-1 rounded-md text-ink-primary">
                        {ctr.contractCode}
                      </span>
                      <h3 className="font-heading font-bold text-ink-primary text-base">
                        {snap.roomName || `Phòng #${ctr.roomId}`}
                      </h3>
                    </div>

                    <Badge variant={statusMeta.badgeVariant ?? "neutral"}>
                      <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} />
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-ink-muted block font-medium">Giá thuê hàng tháng</span>
                      <span className="font-black text-primary-700 text-sm tabular-nums">
                        {formatVnd(ctr.monthlyRent)}/tháng
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted block font-medium">Tiền cọc giữ chỗ</span>
                      <span className="font-bold text-ink-primary text-sm tabular-nums">
                        {formatVnd(ctr.depositAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted block font-medium">Thời hạn hợp đồng</span>
                      <span className="font-medium text-ink-secondary">
                        {formatDate(ctr.startDate)} → {formatDate(ctr.endDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted block font-medium">Ngày đóng tiền hàng tháng</span>
                      <span className="font-medium text-ink-secondary">
                        Ngày {ctr.billingDueDay}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: Monthly Bills */}
      {activeTab === "bills" && (
        <TenantBillingTab
          contracts={contracts}
          onDebtSummaryChange={handleDebtSummaryChange}
        />
      )}
    </div>
  );
}

export default function TenantDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <LoadingSpinner label="Đang tải Dashboard Người thuê..." />
        </div>
      }
    >
      <RoleGuard role="Tenant"><TenantDashboardContent /></RoleGuard>
    </Suspense>
  );
}
