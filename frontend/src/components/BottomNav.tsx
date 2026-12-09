"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import {
  Home,
  Search,
  Heart,
  MessageSquare,
  User,
  Building2,
  Calendar,
  FileText,
  ShieldCheck,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  badge?: number;
}

export function BottomNav() {
  const rawPathname = usePathname();
  const pathname = rawPathname || "";
  const { user, role } = useAuth();
  const { favCount } = useFavorites();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Hide bottom nav on auth screens and listing detail view
  if (pathname.startsWith("/auth") || /^\/listings\/[^\/]+$/.test(pathname)) {
    return null;
  }

  // Reserve frame height before hydration to avoid layout pop-in
  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-surface/95 border-t border-stone-200 safe-bottom"
      />
    );
  }

  let items: BottomNavItem[];
  let ariaLabel: string;
  let colsClass = "grid-cols-5";

  if (role === "Admin") {
    ariaLabel = "Thanh điều hướng quản trị";
    colsClass = "grid-cols-3";
    items = [
      {
        label: "Quản trị",
        href: "/admin/dashboard",
        icon: ShieldCheck,
        isActive: pathname.startsWith("/admin"),
      },
      {
        label: "Sàn tin",
        href: "/listings",
        icon: Search,
        isActive: pathname.startsWith("/listings"),
      },
      {
        label: "Cài đặt",
        href: "/settings",
        icon: Settings,
        isActive: pathname.startsWith("/settings"),
      },
    ];
  } else if (role === "Landlord") {
    ariaLabel = "Thanh điều hướng chủ nhà";
    items = [
      {
        label: "Tổng quan",
        href: "/landlord/dashboard",
        icon: Building2,
        isActive: pathname === "/landlord/dashboard",
      },
      {
        label: "Phòng trọ",
        href: "/landlord/properties",
        icon: Home,
        isActive: pathname.startsWith("/landlord/properties"),
      },
      {
        label: "Tin đăng",
        href: "/landlord/listings",
        icon: FileText,
        isActive: pathname.startsWith("/landlord/listings"),
      },
      {
        label: "Tin nhắn",
        href: "/messages",
        icon: MessageSquare,
        isActive: pathname.startsWith("/messages"),
      },
      {
        label: "Lịch hẹn",
        href: "/landlord/viewings",
        icon: Calendar,
        isActive: pathname.startsWith("/landlord/viewings"),
      },
    ];
  } else {
    ariaLabel = "Thanh điều hướng di động";
    items = [
      {
        label: "Trang chủ",
        href: "/",
        icon: Home,
        isActive: pathname === "/",
      },
      {
        label: "Tìm phòng",
        href: "/listings",
        icon: Search,
        isActive: pathname.startsWith("/listings"),
      },
      {
        label: "Yêu thích",
        href: "/tenant/favorites",
        icon: Heart,
        isActive: pathname === "/tenant/favorites",
        badge: favCount > 0 ? favCount : undefined,
      },
      {
        label: "Tin nhắn",
        href: "/messages",
        icon: MessageSquare,
        isActive: pathname.startsWith("/messages"),
      },
      {
        label: user ? "Cá nhân" : "Tài khoản",
        href: user ? "/tenant/dashboard" : "/auth/login",
        icon: User,
        isActive:
          pathname.startsWith("/tenant") && pathname !== "/tenant/favorites"
            ? true
            : pathname.startsWith("/auth"),
      },
    ];
  }

  return (
    <nav
      aria-label={ariaLabel}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-stone-200 shadow-[0_-4px_16px_rgba(28,25,23,0.06)] px-2 py-1 safe-bottom"
    >
      <div className={cn("grid items-center justify-around max-w-lg mx-auto", colsClass)}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center min-h-[48px] min-w-0 py-1.5 px-1 rounded-lg transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                item.isActive
                  ? "text-primary-700 bg-primary-50/70 font-bold"
                  : "text-ink-muted hover:text-ink-primary font-medium"
              )}
            >
              <div className="relative">
                <Icon
                  className={cn("w-5 h-5", item.isActive ? "stroke-[2.25]" : "stroke-[1.75]")}
                  aria-hidden="true"
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center leading-none">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                )}
              </div>
              <span className="text-xs mt-1 tracking-tight truncate max-w-full leading-none">
                {item.label}
              </span>
              {item.isActive && (
                <span className="absolute bottom-0 w-6 h-0.5 bg-primary-600 rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
