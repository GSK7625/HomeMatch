"use client";

import React from "react";
import { CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState, Skeleton } from "@/components/FeedbackStates";
import { cn } from "@/lib/utils";

interface NotificationSettingsPanelProps {
  notifyPush: boolean;
  onToggleNotifyPush: () => void;
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  saving: boolean;
  onSave: () => void;
}

/**
 * Notification preference panel with skeleton loading, retryable error recovery, and accessible switch.
 */
export function NotificationSettingsPanel({
  notifyPush,
  onToggleNotifyPush,
  updatedAt,
  loading,
  error,
  onRetry,
  saving,
  onSave,
}: NotificationSettingsPanelProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Cài đặt thông báo</h2>
        <p className="text-xs sm:text-sm text-ink-muted">
          Bật hoặc tắt thông báo liên quan đến tài khoản và hoạt động thuê nhà trên hệ thống.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Đang tải cài đặt thông báo">
          <div className="p-4 sm:p-5 rounded-xl border border-stone-200 bg-subtle/60 flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3.5 w-full max-w-md" />
              <Skeleton className="h-3.5 w-2/3 max-w-sm" />
            </div>
            <Skeleton className="h-7 w-12 shrink-0" rounded="full" />
          </div>
          <div className="pt-4 border-t border-stone-200 flex justify-end">
            <Skeleton className="h-11 w-36" rounded="md" />
          </div>
        </div>
      ) : error ? (
        <ErrorState
          title="Không thể tải cài đặt thông báo"
          message={error}
          onRetry={onRetry}
        />
      ) : (
        <>
          <div className="flex items-start justify-between gap-4 p-4 sm:p-5 rounded-xl border border-stone-200 bg-subtle/60">
            <div className="space-y-1 min-w-0">
              <p
                id="notify-push-label"
                className="font-heading text-sm font-semibold text-ink-primary"
              >
                Thông báo trên hệ thống
              </p>
              <p
                id="notify-push-desc"
                className="text-xs text-ink-muted leading-relaxed"
              >
                Nhận thông báo tức thời và lưu trong mục Thông báo về lịch xem phòng, tin nhắn mới và các hoạt động thuê nhà.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notifyPush}
              aria-labelledby="notify-push-label"
              aria-describedby="notify-push-desc"
              onClick={onToggleNotifyPush}
              className={cn(
                "relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2",
                notifyPush ? "bg-primary-600" : "bg-stone-300"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-6 w-6 transform rounded-full bg-surface shadow-card transition-transform duration-200",
                  notifyPush ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          {updatedAt && (
            <p className="text-xs text-ink-muted flex items-center gap-1.5 tabular-nums">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Cập nhật lần cuối: {new Date(updatedAt).toLocaleString("vi-VN")}</span>
            </p>
          )}

          <div className="pt-4 border-t border-stone-200 flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={saving}
              onClick={onSave}
              leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
            >
              {saving ? "Đang lưu..." : "Lưu cấu hình"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
