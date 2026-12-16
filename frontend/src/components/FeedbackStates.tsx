import React from "react";
import { AlertCircle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";

interface LoadingSpinnerProps {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function LoadingSpinner({
  label = "Đang tải dữ liệu...",
  size = "md",
  className,
}: LoadingSpinnerProps) {
  const iconSize = size === "sm" ? "w-5 h-5" : size === "lg" ? "w-10 h-10" : "w-7 h-7";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-3 py-10 text-center", className)}
    >
      <Loader2 className={cn(iconSize, "text-primary-600 animate-spin")} aria-hidden="true" />
      {label && <p className="text-sm font-medium text-ink-muted">{label}</p>}
    </div>
  );
}

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "full";
}

export function Skeleton({ className, rounded = "md", ...props }: SkeletonProps) {
  const radiusClass =
    rounded === "full"
      ? "rounded-full"
      : rounded === "lg"
      ? "rounded-xl"
      : rounded === "sm"
      ? "rounded"
      : "rounded-lg";

  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse bg-stone-200/80", radiusClass, className)}
      {...props}
    />
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-surface rounded-xl border border-stone-200 shadow-card overflow-hidden flex flex-col",
        className
      )}
    >
      <Skeleton className="w-full aspect-[16/10]" rounded="sm" />
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-14" />
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3.5 w-2/3" />
        <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "bg-surface border border-dashed border-stone-300 rounded-xl p-8 sm:p-12 text-center space-y-3",
        className
      )}
    >
      <div className="w-12 h-12 rounded-xl bg-subtle text-ink-muted flex items-center justify-center mx-auto">
        {icon || <Inbox className="w-6 h-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="font-heading text-base font-semibold text-ink-primary">{title}</h3>
        {description && <p className="text-sm text-ink-muted leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-2 flex items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: React.ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  message,
  onRetry,
  retryLabel = "Thử lại",
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "bg-rose-50/70 border border-rose-200 rounded-xl p-6 sm:p-10 text-center space-y-3",
        className
      )}
    >
      <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
        <AlertCircle className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="font-heading text-base font-semibold text-rose-900">{title}</h3>
        <p className="text-sm text-rose-800 leading-relaxed">{message}</p>
      </div>
      {(onRetry || action) && (
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          {onRetry && (
            <Button
              variant="danger"
              size="md"
              onClick={onRetry}
              leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
            >
              {retryLabel}
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
