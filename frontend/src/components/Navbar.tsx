"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import { compareSelection } from "@/lib/compare-selection";
import {
  getStoredToken,
  isTokenExpired,
  refreshAccessTokenSilently,
  notificationsApi,
  messagingApi,
} from "@/lib/api-client";
import { NotificationDto } from "@/types";
import { useToast } from "@/components/Toast";
import { ChatRealtimeClient } from "@/features/messaging/signalr-client";
import { Dropdown, DropdownItem } from "@/components/Dropdown";
import { BrandLogo } from "@/components/BrandLogo";
import {
  Home,
  Search,
  Heart,
  Scale,
  Calendar,
  MessageSquare,
  Building2,
  BarChart3,
  FileText,
  Zap,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Loader2,
  Bell,
  Eye,
  CheckCheck,
  Settings,
} from "lucide-react";
import {
  cn,
  dispatchNotificationOpened,
  getInitials,
  NOTIFICATION_READ_EVENT,
  resolveNotificationTarget,
} from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function Navbar() {
  const rawPathname = usePathname();
  const pathname = rawPathname || "";
  const router = useRouter();
  const { user, role, logout, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { favCount } = useFavorites();
  const [compareCount, setCompareCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [messageUnread, setMessageUnread] = useState<{ accountId: string; hasUnread: boolean } | null>(null);
  const messageRefreshRef = useRef<() => void>(() => {});
  const accountKey = user?.accountId || user?.email || "";

  useEffect(() => {
    let active = true;
    let request = 0;
    setMessageUnread(null);
    const refresh = async () => {
      const version = ++request;
      if (authLoading || !accountKey || role === "Admin" || !getStoredToken()) return;
      const res = await messagingApi.getConversations(1, 100);
      if (!active || version !== request) return;
      if (!res.isSuccess || !res.data) {
        setMessageUnread(null);
        return;
      }
      const hasUnread = res.data.items.some((item) => item.unreadCount > 0);
      setMessageUnread({ accountId: accountKey, hasUnread });
    };
    const refreshSafely = () => {
      refresh().catch(() => {
        if (active) setMessageUnread(null);
      });
    };
    messageRefreshRef.current = refreshSafely;
    refreshSafely();
    window.addEventListener("homematch:messages-read", refreshSafely);
    window.addEventListener("focus", refreshSafely);
    return () => {
      active = false;
      window.removeEventListener("homematch:messages-read", refreshSafely);
      window.removeEventListener("focus", refreshSafely);
    };
  }, [accountKey, role, authLoading]);

  const roleRef = useRef(role);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    pathnameRef.current = pathname;
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setNotifDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setUserDropdownOpen(false);
        setNotifDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleOpenNotification = useCallback(
    async (item: NotificationDto) => {
      if (!item.isRead) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadNotifCount((prev) => Math.max(0, prev - 1));
        notificationsApi.markAsRead(item.id).catch(() => null);
        window.dispatchEvent(
          new CustomEvent(NOTIFICATION_READ_EVENT, { detail: { id: item.id } })
        );
      }

      setNotifDropdownOpen(false);
      const targetHref = resolveNotificationTarget(item, roleRef.current);
      const targetPath = targetHref.split("?")[0];

      // Chỉ khi người dùng bấm trực tiếp vào thông báo ở đúng trang đích mới cập nhật lại dữ liệu trang đó
      if (pathnameRef.current === targetPath) {
        dispatchNotificationOpened(item);
      }
      router.push(targetHref);
    },
    [router]
  );

  const handleOpenNotificationRef = useRef(handleOpenNotification);
  useEffect(() => {
    handleOpenNotificationRef.current = handleOpenNotification;
  }, [handleOpenNotification]);

  const fetchNotificationsSummary = useCallback(async () => {
    const token = getStoredToken();
    if (!user || !token) {
      setNotifications([]);
      setUnreadNotifCount(0);
      return;
    }

    // Nếu token đã hết hạn, chủ động làm mới trước; nếu phiên đã chết thì dừng polling
    if (isTokenExpired(token)) {
      const refreshed = await refreshAccessTokenSilently();
      if (!refreshed) {
        setNotifications([]);
        setUnreadNotifCount(0);
        return;
      }
    }

    try {
      const res = await notificationsApi.getNotifications({ page: 1, pageSize: 6 });
      if (res.isSuccess && res.data) {
        setNotifications(res.data.items);
        setUnreadNotifCount(res.data.unreadCount);
      } else if (res.error?.code === "HTTP_401") {
        setNotifications([]);
        setUnreadNotifCount(0);
      }
    } catch {
      // Bỏ qua lỗi polling nền
    }
  }, [user]);

  useEffect(() => {
    const syncCompare = () => setCompareCount(compareSelection.getIds().length);
    syncCompare();

    const handleCompareUpdated = (e: Event) => {
      const ids = (e as CustomEvent<{ ids?: string[] }>).detail?.ids;
      setCompareCount(Array.isArray(ids) ? ids.length : compareSelection.getIds().length);
    };
    window.addEventListener("homematch:compare-updated", handleCompareUpdated);
    return () => window.removeEventListener("homematch:compare-updated", handleCompareUpdated);
  }, []);

  // Realtime SignalR notification listener (chấm dứt polling liên tục bằng HTTP interval)
  useEffect(() => {
    fetchNotificationsSummary();

    const token = getStoredToken();
    if (!user || !token) return;

    const realtimeClient = new ChatRealtimeClient({
      onReceiveMessage: () => messageRefreshRef.current(),
      onMessagesRead: () => messageRefreshRef.current(),
      onReceiveNotification: (notification) => {
        setNotifications((prev) =>
          [notification, ...prev.filter((n) => n.id !== notification.id)].slice(0, 6)
        );
        setUnreadNotifCount((prev) => prev + 1);
        showToast(`Thông báo mới: ${notification.title}`, "info", {
          actionLabel: "Xem chi tiết",
          durationMs: 7000,
          onClick: () => {
            handleOpenNotificationRef.current(notification);
          },
        });
      },
    });

    realtimeClient.start();

    const handleNotificationReadSync = (event: Event) => {
      const customEvent = event as CustomEvent<{ id?: number }>;
      const readId = customEvent.detail?.id;
      if (readId) {
        setNotifications((prev) => {
          const existedUnread = prev.some((n) => n.id === readId && !n.isRead);
          if (existedUnread) {
            setUnreadNotifCount((count) => Math.max(0, count - 1));
          }
          return prev.map((n) => (n.id === readId ? { ...n, isRead: true } : n));
        });
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadNotifCount(0);
      }
    };

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        fetchNotificationsSummary();
      }
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener(NOTIFICATION_READ_EVENT, handleNotificationReadSync);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      realtimeClient.stop();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener(NOTIFICATION_READ_EVENT, handleNotificationReadSync);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [user, fetchNotificationsSummary, showToast]);

  const guestNav: NavItem[] = [{ label: "Tìm phòng", href: "/listings", icon: Search }];
  const tenantNav: NavItem[] = [{ label: "Tìm phòng", href: "/listings", icon: Search }];
  const adminNav: NavItem[] = [
    { label: "Quản trị", href: "/admin/dashboard", icon: ShieldCheck },
    { label: "Sàn tin", href: "/listings", icon: Search },
  ];

  const standardNav =
    role === "Admin" ? adminNav : role === "Tenant" ? tenantNav : guestNav;

  const navLinkClass = (isActive: boolean) =>
    cn(
      "flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
      isActive
        ? "text-primary-700 bg-primary-50"
        : "text-ink-secondary hover:text-ink-primary hover:bg-subtle"
    );

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-surface/95 backdrop-blur-md shadow-card">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 xl:gap-3">
          {/* Brand Logo */}
          <Link
            href={role === "Landlord" ? "/landlord/dashboard" : "/"}
            className="flex items-center gap-2.5 shrink-0 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            <BrandLogo
              size="md"
              className="transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="flex flex-col">
              <span className="font-heading font-bold text-base sm:text-lg tracking-tight text-ink-primary group-hover:text-primary-700 transition-colors whitespace-nowrap leading-tight">
                HomeMatch
              </span>
              <span className="text-xs text-primary-700 font-semibold hidden sm:inline lg:hidden xl:inline whitespace-nowrap leading-tight">
                Sàn thuê &amp; quản lý trọ
              </span>
            </div>
          </Link>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1 xl:gap-2 min-w-0">
            {/* Desktop Main Navigation */}
            <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-0.5 xl:gap-1">
              {role === "Landlord" ? (
                <>
                  <Link
                    href="/landlord/dashboard"
                    className={navLinkClass(pathname === "/landlord/dashboard")}
                  >
                    <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tổng quan</span>
                  </Link>

                  <Dropdown
                    triggerClassName="px-2.5 xl:px-3"
                    isActive={
                      pathname.startsWith("/landlord/properties") ||
                      pathname.startsWith("/landlord/listings")
                    }
                    trigger={
                      <span className="inline-flex items-center gap-1.5">
                        <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Nhà &amp; Phòng</span>
                      </span>
                    }
                  >
                    {(close) => (
                      <>
                        <DropdownItem
                          href="/landlord/properties"
                          onClick={close}
                          active={pathname.startsWith("/landlord/properties")}
                          icon={<Home className="w-4 h-4" aria-hidden="true" />}
                        >
                          Phòng trọ &amp; Tòa nhà
                        </DropdownItem>
                        <DropdownItem
                          href="/landlord/listings"
                          onClick={close}
                          active={pathname.startsWith("/landlord/listings")}
                          icon={<FileText className="w-4 h-4" aria-hidden="true" />}
                        >
                          Quản lý tin đăng
                        </DropdownItem>
                      </>
                    )}
                  </Dropdown>

                  <Dropdown
                    triggerClassName="px-2.5 xl:px-3"
                    isActive={
                      pathname.startsWith("/landlord/viewings") ||
                      pathname.startsWith("/landlord/contracts")
                    }
                    trigger={
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Khách &amp; Hợp đồng</span>
                      </span>
                    }
                  >
                    {(close) => (
                      <>
                        <DropdownItem
                          href="/landlord/viewings"
                          onClick={close}
                          active={pathname.startsWith("/landlord/viewings")}
                          icon={<Calendar className="w-4 h-4" aria-hidden="true" />}
                        >
                          Lịch xem phòng
                        </DropdownItem>
                        <DropdownItem
                          href="/landlord/contracts"
                          onClick={close}
                          active={pathname.startsWith("/landlord/contracts")}
                          icon={<FileText className="w-4 h-4" aria-hidden="true" />}
                        >
                          Hợp đồng thuê &amp; Cọc
                        </DropdownItem>
                      </>
                    )}
                  </Dropdown>

                  <Dropdown
                    triggerClassName="px-2.5 xl:px-3"
                    isActive={
                      pathname.startsWith("/landlord/utilities") ||
                      pathname.startsWith("/landlord/reports")
                    }
                    trigger={
                      <span className="inline-flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Tài chính</span>
                      </span>
                    }
                  >
                    {(close) => (
                      <>
                        <DropdownItem
                          href="/landlord/utilities"
                          onClick={close}
                          active={pathname.startsWith("/landlord/utilities")}
                          icon={<Zap className="w-4 h-4" aria-hidden="true" />}
                        >
                          Điện nước &amp; Hóa đơn
                        </DropdownItem>
                        <DropdownItem
                          href="/landlord/reports"
                          onClick={close}
                          active={pathname.startsWith("/landlord/reports")}
                          icon={<BarChart3 className="w-4 h-4" aria-hidden="true" />}
                        >
                          Báo cáo &amp; Công nợ
                        </DropdownItem>
                      </>
                    )}
                  </Dropdown>
                </>
              ) : (
                standardNav.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                  return (
                    <Link key={item.href} href={item.href} className={navLinkClass(isActive)}>
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })
              )}
            </nav>

            {/* Compare Quick Button - Only for Tenant / Guest */}
            {role !== "Landlord" && role !== "Admin" && (
              <Link
                href="/compare"
                className={cn(navLinkClass(pathname === "/compare"), "hidden lg:flex relative shrink-0")}
                title="So sánh phòng đối chiếu"
              >
                <div className="relative flex items-center justify-center">
                  <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {compareCount > 0 && (
                    <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary-600 text-white text-xs font-bold flex items-center justify-center leading-none">
                      {compareCount}
                    </span>
                  )}
                </div>
                <span>So sánh</span>
              </Link>
            )}

            {/* Favorites Quick Button - Only for Tenant / Guest */}
            {role !== "Landlord" && role !== "Admin" && (
              <Link
                href="/tenant/favorites"
                className={cn(
                  pathname === "/tenant/favorites"
                    ? "items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                    : navLinkClass(false),
                  "hidden lg:flex relative shrink-0"
                )}
                title="Danh sách phòng đã lưu"
              >
                <div className="relative flex items-center justify-center">
                  <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {favCount > 0 && (
                    <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center leading-none">
                      {favCount}
                    </span>
                  )}
                </div>
                <span>Yêu thích</span>
              </Link>
            )}

            {/* Messages Quick Button - Hidden for Admin */}
            {role !== "Admin" && user?.role !== "Admin" && (
              <Link
                href="/messages"
                className={cn(navLinkClass(pathname === "/messages"), "hidden lg:flex relative shrink-0")}
                title="Hộp thư tin nhắn trực tiếp"
              >
                <div className="relative flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!authLoading &&
                    user &&
                    messageUnread?.accountId === (user.accountId || user.email) &&
                    messageUnread?.hasUnread && (
                      <span
                        aria-label="Có tin nhắn chưa đọc"
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-surface"
                      />
                    )}
                </div>
                <span>Tin nhắn</span>
              </Link>
            )}

            {/* Notifications Bell Dropdown */}
            {user && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNotifDropdownOpen(!notifDropdownOpen);
                    if (!notifDropdownOpen) fetchNotificationsSummary();
                  }}
                  aria-label="Thông báo tài khoản"
                  aria-expanded={notifDropdownOpen}
                  aria-haspopup="menu"
                  className={cn(
                    "flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap relative shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    pathname === "/tenant/notifications" || notifDropdownOpen
                      ? "text-primary-700 bg-primary-50"
                      : "text-ink-secondary hover:text-ink-primary hover:bg-subtle"
                  )}
                  title="Thông báo tài khoản"
                >
                  <div className="relative flex items-center justify-center">
                    <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center leading-none">
                        {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                      </span>
                    )}
                  </div>
                  <span className="hidden sm:inline">Thông báo</span>
                </button>

                {notifDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setNotifDropdownOpen(false)}
                    />
                    <div
                      role="menu"
                      aria-label="Danh sách thông báo"
                      className="fixed inset-x-3 top-16 sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 bg-surface rounded-2xl shadow-popover border border-stone-200 py-2 z-50 animate-hm-fade-in max-h-[80vh] flex flex-col"
                    >
                      <div className="px-4 py-2.5 border-b border-stone-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-ink-primary">
                            Thông báo của bạn
                          </span>
                          {unreadNotifCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
                              {unreadNotifCount} mới
                            </span>
                          )}
                        </div>
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              await notificationsApi.markAllAsRead();
                              setUnreadNotifCount(0);
                              setNotifications((prev) =>
                                prev.map((n) => ({ ...n, isRead: true }))
                              );
                            }}
                            className="text-xs font-semibold text-primary-600 hover:text-primary-700 inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded"
                          >
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đọc tất cả</span>
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-ink-muted">
                            Bạn chưa có thông báo mới nào.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              role="menuitem"
                              onClick={() => handleOpenNotification(n)}
                              className={cn(
                                "w-full px-4 py-3 text-left hover:bg-subtle transition-colors flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:bg-subtle",
                                !n.isRead ? "bg-primary-50/50" : ""
                              )}
                            >
                              <span
                                className={cn(
                                  "w-2 h-2 rounded-full mt-1.5 shrink-0",
                                  !n.isRead ? "bg-primary-600" : "bg-stone-300"
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p
                                  className={cn(
                                    "text-xs truncate",
                                    !n.isRead
                                      ? "font-bold text-ink-primary"
                                      : "font-medium text-ink-secondary"
                                  )}
                                >
                                  {n.title}
                                </p>
                                <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">
                                  {n.content}
                                </p>
                                <span className="text-xs text-ink-muted block mt-1">
                                  {new Date(n.createdAt).toLocaleString("vi-VN")}
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>

                      <div className="px-4 pt-2 pb-1 border-t border-stone-200 text-center">
                        <Link
                          href="/tenant/notifications"
                          onClick={() => setNotifDropdownOpen(false)}
                          className="text-xs font-semibold text-primary-600 hover:text-primary-700 block py-1.5"
                        >
                          Xem tất cả thông báo
                        </Link>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="h-5 w-px bg-stone-200 hidden lg:block mx-0.5" aria-hidden="true" />

            {/* Guest CTA Button */}
            {!user && (
              <Link
                href="/landlord/dashboard"
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 border border-primary-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <Building2 className="w-4 h-4 shrink-0 text-primary-600" aria-hidden="true" />
                <span>Kênh Chủ Nhà</span>
              </Link>
            )}

            {/* User Profile Menu or Auth Buttons */}
            {user ? (
              <div className="hidden lg:block relative shrink-0">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  aria-label={`Tài khoản ${user.displayName}`}
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-subtle text-ink-secondary transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                  title={user.displayName}
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs shrink-0 select-none tracking-tight",
                      role === "Landlord"
                        ? "bg-emerald-700"
                        : role === "Admin"
                        ? "bg-stone-800"
                        : "bg-primary-600"
                    )}
                  >
                    {getInitials(user.displayName)}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                </button>

                {userDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setUserDropdownOpen(false)}
                    />
                    <div
                      role="menu"
                      aria-label="Menu tài khoản"
                      className="fixed inset-x-3 top-16 sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-72 bg-surface rounded-2xl shadow-popover border border-stone-200 py-2 z-50 animate-hm-fade-in max-h-[80vh] overflow-y-auto"
                    >
                      <div className="px-4 py-3 border-b border-stone-200 flex items-center gap-3">
                        <div
                          className={cn(
                            "w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-xs shrink-0 select-none tracking-tight",
                            role === "Landlord"
                              ? "bg-emerald-700"
                              : role === "Admin"
                              ? "bg-stone-800"
                              : "bg-primary-600"
                          )}
                        >
                          {getInitials(user.displayName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-ink-primary truncate">{user.displayName}</p>
                            {user.emailConfirmed && (
                              <span title="Email đã xác thực" className="inline-flex text-emerald-700">
                                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-muted truncate">{user.email}</p>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-md text-xs font-semibold border",
                                role === "Landlord"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : role === "Admin"
                                  ? "bg-stone-100 text-stone-700 border-stone-200"
                                  : "bg-primary-50 text-primary-700 border-primary-100"
                              )}
                            >
                              {role === "Landlord"
                                ? "Tài khoản Chủ nhà"
                                : role === "Admin"
                                ? "Quản trị viên"
                                : "Tài khoản Người thuê"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {role === "Landlord" && (
                        <Link
                          href="/listings"
                          role="menuitem"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-primary-700"
                        >
                          <Search className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                          <span>Xem sàn tin (Khám phá phòng)</span>
                        </Link>
                      )}

                      {role === "Tenant" && (
                        <>
                          <Link
                            href="/tenant/dashboard"
                            role="menuitem"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-primary-700"
                          >
                            <FileText className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                            <span>Dashboard tìm phòng &amp; Hợp đồng</span>
                          </Link>
                          <Link
                            href="/tenant/viewings"
                            role="menuitem"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-primary-700"
                          >
                            <Calendar className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                            <span>Quản lý lịch xem phòng</span>
                          </Link>
                          <Link
                            href="/tenant/viewed-listings"
                            role="menuitem"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-primary-700"
                          >
                            <Eye className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                            <span>Danh sách phòng đã xem</span>
                          </Link>
                        </>
                      )}

                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-primary-700"
                      >
                        <Settings className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        <span>Cài đặt tài khoản</span>
                      </Link>

                      <div className="my-1 border-t border-stone-200" />

                      <button
                        type="button"
                        role="menuitem"
                        disabled={loggingOut}
                        onClick={async () => {
                          setLoggingOut(true);
                          await logout();
                          setUserDropdownOpen(false);
                          setLoggingOut(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      >
                        {loggingOut ? (
                          <Loader2 className="w-4 h-4 text-rose-600 animate-spin" aria-hidden="true" />
                        ) : (
                          <LogOut className="w-4 h-4 text-rose-600" aria-hidden="true" />
                        )}
                        <span>{loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2 ml-1">
                <Link
                  href="/auth/login"
                  className="px-3.5 py-2 text-xs font-semibold text-ink-primary bg-subtle hover:bg-stone-200 border border-stone-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/auth/register"
                  className="px-4 py-2 text-xs font-semibold text-white bg-accent-600 hover:bg-accent-700 rounded-lg shadow-card transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:ring-offset-2"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            {/* Mobile Menu Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-ink-secondary hover:text-ink-primary rounded-lg hover:bg-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-stone-200 py-3 space-y-1 max-h-[calc(100dvh-4rem)] overflow-y-auto animate-hm-fade-in">
            {user ? (
              <div className="px-3 py-2.5 bg-subtle rounded-xl mb-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "w-9 h-9 rounded-full text-white flex items-center justify-center font-bold text-xs shrink-0 select-none tracking-tight",
                      role === "Landlord"
                        ? "bg-emerald-700"
                        : role === "Admin"
                        ? "bg-stone-800"
                        : "bg-primary-600"
                    )}
                  >
                    {getInitials(user.displayName)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink-primary truncate">{user.displayName}</p>
                    <p className="text-xs text-ink-muted truncate">{user.email}</p>
                  </div>
                </div>
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 border",
                    role === "Landlord"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : role === "Admin"
                      ? "bg-stone-100 text-stone-700 border-stone-200"
                      : "bg-primary-50 text-primary-700 border-primary-100"
                  )}
                >
                  {role === "Landlord" ? "Chủ nhà" : role === "Admin" ? "Admin" : "Người thuê"}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 p-1 mb-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 text-center text-xs font-semibold text-ink-primary bg-subtle border border-stone-200 rounded-lg"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 text-center text-xs font-semibold text-white bg-accent-600 rounded-lg"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            <div className="py-1 space-y-0.5">
              {role === "Landlord" ? (
                <>
                  <Link
                    href="/landlord/reports"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <BarChart3 className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Báo cáo tài chính &amp; Công nợ</span>
                  </Link>
                  <Link
                    href="/landlord/contracts"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <FileText className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Hợp đồng thuê &amp; Cọc</span>
                  </Link>
                  <Link
                    href="/landlord/utilities"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <Zap className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Quản lý điện nước</span>
                  </Link>
                  <Link
                    href="/listings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <Search className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Khám phá sàn tin thuê</span>
                  </Link>
                </>
              ) : role === "Admin" ? (
                <>
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <ShieldCheck className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Quản trị hệ thống</span>
                  </Link>
                  <Link
                    href="/listings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <Search className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Sàn tin phòng</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/tenant/viewings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <Calendar className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Lịch hẹn xem phòng</span>
                  </Link>
                  <Link
                    href="/tenant/viewed-listings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <Eye className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                    <span>Phòng đã xem gần đây</span>
                  </Link>
                  <Link
                    href="/compare"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                  >
                    <div className="flex items-center gap-3">
                      <Scale className="w-4 h-4 text-primary-600" aria-hidden="true" />
                      <span>So sánh đối chiếu</span>
                    </div>
                    {compareCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-primary-600 text-white text-xs font-bold">
                        {compareCount}
                      </span>
                    )}
                  </Link>
                  {!user && (
                    <Link
                      href="/landlord/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                    >
                      <Building2 className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                      <span>Kênh dành cho Chủ nhà</span>
                    </Link>
                  )}
                </>
              )}
            </div>

            {user && (
              <div className="pt-2 border-t border-stone-200 space-y-2">
                <Link
                  href="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-ink-primary hover:bg-subtle border border-stone-200"
                >
                  <Settings className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                  <span>Cài đặt tài khoản</span>
                </Link>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={async () => {
                    setLoggingOut(true);
                    await logout();
                    setMobileMenuOpen(false);
                    setLoggingOut(false);
                  }}
                  className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 disabled:opacity-50 cursor-pointer"
                >
                  {loggingOut ? (
                    <Loader2 className="w-4 h-4 text-rose-600 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
