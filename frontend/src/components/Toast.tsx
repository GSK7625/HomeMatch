"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "info";

export interface ShowToastOptions {
  onClick?: () => void;
  actionLabel?: string;
  durationMs?: number;
}

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  onClick?: () => void;
  actionLabel?: string;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, options?: ShowToastOptions) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success", options?: ShowToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToasts((prev) => [
        ...prev,
        {
          id,
          message,
          type,
          onClick: options?.onClick,
          actionLabel: options?.actionLabel,
        },
      ]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, options?.durationMs ?? 4000);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        role="region"
        aria-label="Thông báo hệ thống"
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-[76px] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-[110] flex flex-col gap-2 max-w-sm sm:w-full pointer-events-none"
      >
        {toasts.map((toast) => {
          const icon =
            toast.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : toast.type === "error" ? (
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 text-primary-600 shrink-0" aria-hidden="true" />
            );

          const bodyContent = (
            <>
              <p className="font-semibold text-sm text-ink-primary leading-snug">{toast.message}</p>
              {toast.onClick && (
                <span className="inline-block mt-1 text-xs font-semibold text-primary-600">
                  {toast.actionLabel || "Xem chi tiết"}
                </span>
              )}
            </>
          );

          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                "pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-xl shadow-popover border bg-surface text-sm transition-all animate-hm-slide-up",
                toast.type === "success" && "border-emerald-200",
                toast.type === "error" && "border-rose-200",
                toast.type === "info" && "border-primary-200"
              )}
            >
              <div className="mt-0.5">{icon}</div>
              {toast.onClick ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.onClick?.();
                    removeToast(toast.id);
                  }}
                  className="flex-1 min-w-0 text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  {bodyContent}
                </button>
              ) : (
                <div className="flex-1 min-w-0">{bodyContent}</div>
              )}
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Đóng thông báo"
                title="Đóng thông báo"
                className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1 flex items-center justify-center text-ink-muted hover:text-ink-primary rounded-lg hover:bg-subtle transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
