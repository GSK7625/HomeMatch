import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "cta" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

/**
 * Standard interactive button aligned with HomeMatch Warm Architectural Editorial design tokens.
 */
export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold rounded-lg border transition-colors duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-primary-600 text-white border-transparent hover:bg-primary-700 active:bg-primary-800 shadow-card",
    cta:
      "bg-accent-600 text-white border-transparent hover:bg-accent-700 active:bg-accent-800 shadow-card focus-visible:ring-accent-600",
    secondary:
      "bg-subtle text-ink-primary border-stone-200 hover:bg-stone-200/80 active:bg-stone-200",
    outline:
      "bg-surface text-ink-primary border-stone-300 hover:bg-subtle hover:border-stone-400 active:bg-stone-200/60",
    ghost:
      "bg-transparent text-ink-secondary border-transparent hover:bg-subtle hover:text-ink-primary",
    danger:
      "bg-rose-700 text-white border-transparent hover:bg-rose-800 active:bg-rose-900 shadow-card focus-visible:ring-rose-600",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-9 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm min-h-[44px]",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], sizes[size], fullWidth && "w-full", className)}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
