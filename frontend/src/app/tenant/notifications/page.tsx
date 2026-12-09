"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { getStoredToken, notificationsApi } from "@/lib/api-client";
import { NotificationDto } from "@/types";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { EmptyState, Skeleton } from "@/components/FeedbackStates";
import { useToast } from "@/components/Toast";
import {
  Bell,
  Calendar,
  MessageSquare,
  CheckCheck,
  Check,
  ArrowRight,
  Sparkles,
  Home,
} from "lucide-react";
import {
  cn,
  dispatchNotificationRead,
  NOTIFICATION_OPENED_EVENT,
  resolveNotificationTarget,
} from "@/lib/utils";


function getNotificationMeta(type: string) {
  const upper = (type || "").toUpperCase();
  if (upper.includes("VIEWING")) {
    return {
      icon: Calendar,
      badgeText: "Lịch xem phòng",
      iconWrapClass: "bg-primary-50 text-primary-600",
      badgeVariant: "primary" as const,
    };
  }
  if (upper.includes("MESSAGE")) {
    return {
      icon: MessageSquare,
      badgeText: "Tin nhắn mới",
      iconWrapClass: "bg-emerald-50 text-emerald-700",
      badgeVariant: "success" as const,
    };
  }
  if (upper.includes("LISTING")) {
    return {
      icon: Home,
      badgeText: "Tin phòng trọ",
      iconWrapClass: "bg-amber-50 text-amber-700",
      badgeVariant: "warning" as const,
    };
  }
  return {
    icon: Sparkles,
    badgeText: "Hệ thống",
    iconWrapClass: "bg-subtle text-ink-secondary",
    badgeVariant: "neutral" as const,
  };
}

export default function TenantNotificationsPage() {
  const { user, role } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [filter, setFilter] = useState<"ALL" | "UNREAD" | "READ">("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const refreshNotifications = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setIsLoading(true);
      try {
        const token = getStoredToken();
        if (token) {
          const isReadParam =
            filter === "UNREAD" ? false : filter === "READ" ? true : undefined;
          const res = await notificationsApi.getNotifications({
            isRead: isReadParam,
            page: 1,
            pageSize: 30,
          });
          if (res.isSuccess && res.data) {
            setNotifications(res.data.items);
            setUnreadCount(res.data.unreadCount);
            setTotalCount(res.data.totalCount);
            return;
          }
          setNotifications([]);
          setUnreadCount(0);
          setTotalCount(0);
          return;
        }
        setNotifications([]);
        setUnreadCount(0);
        setTotalCount(0);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [user, filter]
  );

  const loadNotifications = useCallback(() => refreshNotifications(false), [refreshNotifications]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const handleNotificationOpened = () => {
      refreshNotifications(true);
    };
    window.addEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    return () => {
      window.removeEventListener(NOTIFICATION_OPENED_EVENT, handleNotificationOpened);
    };
  }, [refreshNotifications]);

  const handleMarkAsRead = async (item: NotificationDto) => {
    if (item.isRead) return;
    const token = getStoredToken();
    if (token) {
      const res = await notificationsApi.markAsRead(item.id);
      if (res.isSuccess) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        dispatchNotificationRead(item.id);
      }
    } else {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      dispatchNotificationRead(item.id);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const token = getStoredToken();
      if (token) {
        const res = await notificationsApi.markAllAsRead();
        if (res.isSuccess) {
          showToast(
            `Đã đánh dấu ${res.data?.markedReadCount ?? unreadCount} thông báo là đã đọc.`,
            "success"
          );
          dispatchNotificationRead();
          await loadNotifications();
          return;
        }
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      dispatchNotificationRead();
      showToast("Đã đánh dấu tất cả thông báo là đã đọc!", "success");
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenNotificationTarget = async (item: NotificationDto) => {
    await handleMarkAsRead(item);
    router.push(resolveNotificationTarget(item, role));
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 text-primary-600 border border-primary-100 flex items-center justify-center mx-auto shadow-card">
          <Bell className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-ink-primary">Trung Tâm Thông Báo</h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Vui lòng đăng nhập để xem thông báo xác nhận lịch hẹn xem phòng, tin nhắn và cập nhật tài khoản.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/tenant/notifications"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-card transition-colors"
          >
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-black text-ink-primary tracking-tight flex flex-wrap items-center gap-2 sm:gap-2.5">
            <span>Trung Tâm Thông Báo</span>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black tabular-nums">
                {unreadCount} chưa đọc
              </span>
            )}
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Cập nhật tức thời lịch hẹn xem phòng, tin nhắn trao đổi và cảnh báo tài khoản.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            size="sm"
            loading={markingAll}
            disabled={unreadCount === 0}
            onClick={handleMarkAllAsRead}
            leftIcon={<CheckCheck className="w-4 h-4" />}
          >
            {markingAll ? "Đang xử lý..." : "Đánh dấu tất cả đã đọc"}
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "ALL", label: `Tất cả (${totalCount})` },
            { key: "UNREAD", label: `Chưa đọc (${unreadCount})` },
            { key: "READ", label: "Đã đọc" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as "ALL" | "UNREAD" | "READ")}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                filter === tab.key
                  ? "bg-primary-600 text-white border-primary-600 shadow-card"
                  : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          href={
            role === "Admin"
              ? "/admin/dashboard"
              : role === "Landlord"
              ? "/landlord/dashboard"
              : "/tenant/dashboard"
          }
          className="text-xs font-bold text-primary-700 hover:text-primary-800 flex items-center gap-1"
        >
          <span>
            {role === "Admin"
              ? "Về Dashboard quản trị"
              : role === "Landlord"
              ? "Về Dashboard chủ nhà"
              : "Về Dashboard người thuê"}
          </span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Notifications List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="bg-surface rounded-2xl border border-stone-200 p-5 space-y-2.5"
            >
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" aria-hidden="true" />}
          title="Không có thông báo nào trong mục này"
          description="Khi bạn đặt lịch xem phòng hoặc nhắn tin với chủ nhà, mọi thông báo mới sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const meta = getNotificationMeta(item.type);
            const Icon = meta.icon;

            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-2xl border p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                  item.isRead
                    ? "bg-surface border-stone-200"
                    : "bg-primary-50/40 border-primary-200 shadow-card"
                )}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={cn(
                      "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                      meta.iconWrapClass
                    )}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={meta.badgeVariant}>{meta.badgeText}</Badge>
                      <span className="text-xs text-ink-muted">
                        {new Date(item.createdAt).toLocaleString("vi-VN")}
                      </span>
                      {!item.isRead && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-primary-700">
                          <span className="w-2 h-2 rounded-full bg-primary-600" />
                          MỚI
                        </span>
                      )}
                    </div>

                    <h3
                      className={cn(
                        "text-sm",
                        item.isRead
                          ? "font-bold text-ink-primary"
                          : "font-black text-ink-primary"
                      )}
                    >
                      {item.title}
                    </h3>

                    <p className="text-xs text-ink-secondary leading-relaxed">
                      {item.content}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {!item.isRead && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleMarkAsRead(item)}
                      leftIcon={<Check className="w-3.5 h-3.5 text-emerald-700" />}
                    >
                      Đã đọc
                    </Button>
                  )}

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenNotificationTarget(item)}
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Mở chi tiết
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
