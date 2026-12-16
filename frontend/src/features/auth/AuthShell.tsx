"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  FileText,
  Info,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Card } from "@/components/Card";
import { cn } from "@/lib/utils";

interface AuthShellProps {
  variant?: "split" | "centered";
  backHref?: string;
  backLabel?: string;
  sideTitle?: string;
  sideSubtitle?: string;
  children: React.ReactNode;
}

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Xác thực tin đăng thực địa",
    description: "Hình ảnh và thông tin phòng được đối chiếu trực tiếp, hạn chế tin ảo.",
  },
  {
    icon: Zap,
    title: "Minh bạch điện nước & chi phí",
    description: "Niêm yết rõ đơn giá điện, nước, dịch vụ trước khi đặt lịch hoặc ký cọc.",
  },
  {
    icon: FileText,
    title: "Hợp đồng điện tử bảo vệ cọc",
    description: "Lưu trữ lịch sử thanh toán và điều khoản rõ ràng cho cả hai bên.",
  },
];

/**
 * Shared Warm Architectural Editorial shell for Authentication pages.
 */
export function AuthShell({
  variant = "split",
  backHref = "/",
  backLabel = "Về trang chủ HomeMatch",
  sideTitle = "Thuê & quản lý phòng trọ minh bạch trên một nền tảng",
  sideSubtitle = "Kết nối trực tiếp giữa người thuê và chủ nhà, không qua môi giới trung gian.",
  children,
}: AuthShellProps) {
  const backLink = backHref ? (
    <div className="mb-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-primary-700 transition-colors rounded-md py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{backLabel}</span>
      </Link>
    </div>
  ) : null;

  if (variant === "centered") {
    return (
      <div className="flex-1 w-full bg-canvas py-6 sm:py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="w-full max-w-md">
          {backLink}
          <Card padding="lg" className="rounded-2xl">
            {children}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full bg-canvas py-6 sm:py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-5xl">
        {backLink}
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-surface rounded-2xl border border-stone-200 shadow-card overflow-hidden">
          {/* Left Architectural Brand Column (Desktop lg+) */}
          <aside
            aria-label="Thông tin nền tảng HomeMatch"
            className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-primary-800 text-white p-8 xl:p-10 relative overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage: "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
            <div className="relative space-y-6">
              <div className="inline-flex items-center gap-2.5">
                <BrandLogo size="lg" variant="glass" />
                <div>
                  <span className="font-heading font-bold text-lg tracking-tight block leading-tight">
                    HomeMatch
                  </span>
                  <span className="text-xs text-primary-100 font-medium block leading-tight">
                    Sàn thuê &amp; quản lý trọ
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <h2 className="font-heading text-2xl xl:text-[26px] font-bold leading-snug text-white">
                  {sideTitle}
                </h2>
                <p className="text-sm text-primary-100 leading-relaxed">{sideSubtitle}</p>
              </div>
            </div>

            <div className="relative space-y-4 pt-8 border-t border-white/15 mt-8">
              {TRUST_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-primary-200">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white leading-snug">{item.title}</p>
                      <p className="text-xs text-primary-100 mt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 xl:p-10 bg-surface">{children}</div>
        </div>
      </div>
    </div>
  );
}

interface AuthAlertProps {
  variant: "error" | "warning" | "success" | "info";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Semantic inline alert banner for Auth forms (uses role="alert" for errors/warnings).
 */
export function AuthAlert({ variant, title, children, className }: AuthAlertProps) {
  const styles: Record<AuthAlertProps["variant"], string> = {
    error: "bg-rose-50 border-rose-200 text-rose-800",
    warning: "bg-amber-50 border-amber-200 text-amber-900",
    success: "bg-emerald-50 border-emerald-200 text-emerald-900",
    info: "bg-primary-50 border-primary-100 text-primary-900",
  };

  const Icon =
    variant === "error"
      ? AlertCircle
      : variant === "warning"
      ? AlertTriangle
      : variant === "success"
      ? CheckCircle2
      : Info;

  const iconColor =
    variant === "error"
      ? "text-rose-700"
      : variant === "warning"
      ? "text-amber-700"
      : variant === "success"
      ? "text-emerald-700"
      : "text-primary-700";

  return (
    <div
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
      className={cn(
        "p-3.5 rounded-xl border text-xs sm:text-sm leading-relaxed flex items-start gap-2.5",
        styles[variant],
        className
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", iconColor)} aria-hidden="true" />
      <div className="flex-1 min-w-0 space-y-2">
        {title && <p className="font-semibold">{title}</p>}
        <div className="font-medium">{children}</div>
      </div>
    </div>
  );
}

interface PasswordChecklistProps {
  password: string;
  confirmPassword?: string;
  showConfirmCheck?: boolean;
}

/**
 * Live password requirements indicator using Lucide icons (no emojis, min 12px text).
 */
export function PasswordChecklist({
  password,
  confirmPassword = "",
  showConfirmCheck = false,
}: PasswordChecklistProps) {
  const rules = [
    { label: "Ít nhất 8 ký tự", met: password.length >= 8 },
    { label: "Có chữ cái (a-z)", met: /[a-zA-Z]/.test(password) },
    { label: "Có chữ số (0-9)", met: /\d/.test(password) },
    ...(showConfirmCheck
      ? [
          {
            label: "Mật khẩu xác nhận khớp",
            met: Boolean(confirmPassword) && password === confirmPassword,
          },
        ]
      : []),
  ];

  return (
    <div className="rounded-xl bg-subtle border border-stone-200 p-3 space-y-2">
      <p className="text-xs font-semibold text-ink-secondary">Yêu cầu mật khẩu an toàn:</p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {rules.map((rule) => (
          <li
            key={rule.label}
            className={cn(
              "flex items-center gap-1.5 text-xs font-medium transition-colors",
              rule.met ? "text-emerald-700" : "text-ink-muted"
            )}
          >
            {rule.met ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
