"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Circle, Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";

interface PasswordSecurityFormProps {
  currentPassword: string;
  onCurrentPasswordChange: (value: string) => void;
  newPassword: string;
  onNewPasswordChange: (value: string) => void;
  confirmNewPassword: string;
  onConfirmNewPasswordChange: (value: string) => void;
  changing: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Password change form with accessible visibility toggles and live complexity checklist.
 */
export function PasswordSecurityForm({
  currentPassword,
  onCurrentPasswordChange,
  newPassword,
  onNewPasswordChange,
  confirmNewPassword,
  onConfirmNewPasswordChange,
  changing,
  error,
  fieldErrors,
  onSubmit,
}: PasswordSecurityFormProps) {
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const hasValidLength = newPassword.length >= 8 && newPassword.length <= 128;
  const hasLetterAndDigit = /[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const matchesConfirm = Boolean(confirmNewPassword) && confirmNewPassword === newPassword;

  const requirements = [
    { met: hasValidLength, label: "Độ dài từ 8 đến 128 ký tự" },
    { met: hasLetterAndDigit, label: "Chứa ít nhất một chữ cái và một chữ số" },
    { met: matchesConfirm, label: "Trùng khớp với ô xác nhận mật khẩu mới" },
  ];

  const toggleButtonClass =
    "w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-1">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Đổi mật khẩu</h2>
        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
          Mật khẩu mới cần dài 8–128 ký tự và bao gồm cả chữ cái lẫn chữ số. Sau khi đổi mật khẩu, bạn sẽ được yêu cầu đăng nhập lại.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-medium text-rose-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <Input
        id="current-password"
        label="Mật khẩu hiện tại"
        type={showCurrentPassword ? "text" : "password"}
        value={currentPassword}
        onChange={(e) => onCurrentPasswordChange(e.target.value)}
        required
        autoComplete="current-password"
        placeholder="Nhập mật khẩu hiện tại"
        error={fieldErrors.currentPassword}
        rightIcon={
          <button
            type="button"
            onClick={() => setShowCurrentPassword((v) => !v)}
            aria-label={showCurrentPassword ? "Ẩn mật khẩu hiện tại" : "Hiện mật khẩu hiện tại"}
            aria-pressed={showCurrentPassword}
            className={toggleButtonClass}
          >
            {showCurrentPassword ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        }
      />

      <Input
        id="new-password"
        label="Mật khẩu mới"
        type={showNewPassword ? "text" : "password"}
        value={newPassword}
        onChange={(e) => onNewPasswordChange(e.target.value)}
        required
        autoComplete="new-password"
        placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
        error={fieldErrors.newPassword}
        rightIcon={
          <button
            type="button"
            onClick={() => setShowNewPassword((v) => !v)}
            aria-label={showNewPassword ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
            aria-pressed={showNewPassword}
            className={toggleButtonClass}
          >
            {showNewPassword ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        }
      />

      <Input
        id="confirm-new-password"
        label="Xác nhận mật khẩu mới"
        type={showConfirmPassword ? "text" : "password"}
        value={confirmNewPassword}
        onChange={(e) => onConfirmNewPasswordChange(e.target.value)}
        required
        autoComplete="new-password"
        placeholder="Nhập lại mật khẩu mới"
        error={fieldErrors.confirmNewPassword}
        rightIcon={
          <button
            type="button"
            onClick={() => setShowConfirmPassword((v) => !v)}
            aria-label={
              showConfirmPassword ? "Ẩn xác nhận mật khẩu" : "Hiện xác nhận mật khẩu"
            }
            aria-pressed={showConfirmPassword}
            className={toggleButtonClass}
          >
            {showConfirmPassword ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        }
      />

      {/* Password requirements guidance */}
      <div className="bg-subtle/70 border border-stone-200 rounded-xl p-3.5 space-y-2">
        <p className="text-xs font-semibold text-ink-secondary">Yêu cầu mật khẩu mới:</p>
        <ul className="space-y-1.5">
          {requirements.map((item) => (
            <li
              key={item.label}
              className={cn(
                "flex items-center gap-2 text-xs font-medium",
                item.met ? "text-emerald-700" : "text-ink-muted"
              )}
            >
              {item.met ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="pt-4 border-t border-stone-200 flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={changing}
          leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
        >
          {changing ? "Đang cập nhật..." : "Đổi mật khẩu"}
        </Button>
      </div>
    </form>
  );
}
