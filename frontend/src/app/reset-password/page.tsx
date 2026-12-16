"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { AuthAlert, AuthShell, PasswordChecklist } from "@/features/auth/AuthShell";
import { Lock, Eye, EyeOff, CheckCircle2, LogIn, KeyRound } from "lucide-react";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const userIdParam = searchParams.get("userId");
  const tokenParam = searchParams.get("token");

  const [userId, setUserId] = useState<number | null>(null);
  const [token, setToken] = useState<string>("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [newPasswordError, setNewPasswordError] = useState<string | undefined>(undefined);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (!userIdParam || !tokenParam) {
      setErrorMessage("Liên kết đặt lại mật khẩu không hợp lệ hoặc thiếu thông tin xác thực.");
      return;
    }

    const parsedId = parseInt(userIdParam, 10);
    if (isNaN(parsedId)) {
      setErrorMessage("Mã người dùng không hợp lệ.");
      return;
    }

    setUserId(parsedId);
    setToken(tokenParam);
  }, [userIdParam, tokenParam]);

  // Countdown auto redirect on success
  useEffect(() => {
    if (!isSuccess) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.push("/auth/login");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isSuccess, router]);

  const validateNewPassword = (val: string) => {
    if (val.length < 8) {
      setNewPasswordError("Mật khẩu mới phải có độ dài tối thiểu 8 ký tự.");
      return false;
    }
    if (!/[a-zA-Z]/.test(val) || !/\d/.test(val)) {
      setNewPasswordError("Mật khẩu mới phải bao gồm cả chữ cái và chữ số.");
      return false;
    }
    setNewPasswordError(undefined);
    return true;
  };

  const validateConfirmPassword = (pwd: string, confirmPwd: string) => {
    if (!confirmPwd) {
      setConfirmPasswordError("Vui lòng nhập lại mật khẩu mới.");
      return false;
    }
    if (pwd !== confirmPwd) {
      setConfirmPasswordError("Mật khẩu xác nhận không khớp.");
      return false;
    }
    setConfirmPasswordError(undefined);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !token) {
      setErrorMessage(
        "Thông tin token hoặc người dùng không hợp lệ. Vui lòng thử yêu cầu lại liên kết mới."
      );
      return;
    }

    const isPwdOk = validateNewPassword(newPassword);
    const isConfirmOk = validateConfirmPassword(newPassword, confirmPassword);
    if (!isPwdOk || !isConfirmOk) {
      setErrorMessage("Vui lòng kiểm tra lại mật khẩu mới bên dưới.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await authApi.resetPassword(userId, token, newPassword);
      setLoading(false);

      if (res.isSuccess) {
        setIsSuccess(true);
        showToast("Đặt lại mật khẩu thành công!", "success");
      } else {
        setErrorMessage(
          res.error?.message ||
            "Mã token đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu lại."
        );
      }
    } catch {
      setLoading(false);
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại sau.");
    }
  };

  return (
    <AuthShell variant="centered" backHref="/auth/login" backLabel="Quay lại trang đăng nhập">
      {isSuccess ? (
        <div role="status" className="text-center py-2 space-y-5 animate-hm-fade-in">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
              Đặt lại mật khẩu thành công
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Mật khẩu mới của bạn đã được cập nhật. Toàn bộ các phiên đăng nhập cũ trên các thiết bị khác đã được thu hồi vì lý do an toàn.
            </p>
          </div>

          <AuthAlert variant="success">
            Tự động chuyển về trang đăng nhập sau{" "}
            <span className="font-bold tabular-nums">{countdown}s</span>...
          </AuthAlert>

          <Link
            href="/auth/login"
            className="w-full h-11 px-5 rounded-lg font-semibold text-sm text-white bg-primary-600 hover:bg-primary-700 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary-600 text-white shadow-card">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
              Đặt lại mật khẩu mới
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Tạo mật khẩu an toàn mới cho tài khoản HomeMatch của bạn.
            </p>
          </div>

          {/* Error Notice */}
          {errorMessage && (
            <AuthAlert variant="error">
              <div className="space-y-1.5">
                <p>{errorMessage}</p>
                {(!userId || !token) && (
                  <Link
                    href="/auth/forgot-password"
                    className="inline-block font-semibold text-rose-900 underline hover:text-rose-950 text-xs"
                  >
                    Yêu cầu liên kết đặt lại mật khẩu mới
                  </Link>
                )}
              </div>
            </AuthAlert>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              id="reset-new-password"
              type={showPassword ? "text" : "password"}
              label="Mật khẩu mới"
              required
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              value={newPassword}
              error={newPasswordError}
              className="pr-11"
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (newPasswordError) setNewPasswordError(undefined);
                if (confirmPasswordError && confirmPassword === e.target.value) {
                  setConfirmPasswordError(undefined);
                }
              }}
              onBlur={(e) => validateNewPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                  className="min-h-[36px] min-w-[36px] -mr-1.5 flex items-center justify-center rounded-md text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <Input
              id="reset-confirm-password"
              type={showPassword ? "text" : "password"}
              label="Xác nhận mật khẩu mới"
              required
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmPassword}
              error={confirmPasswordError}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (confirmPasswordError) setConfirmPasswordError(undefined);
              }}
              onBlur={(e) => validateConfirmPassword(newPassword, e.target.value)}
              leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
            />

            <PasswordChecklist
              password={newPassword}
              confirmPassword={confirmPassword}
              showConfirmCheck
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              disabled={!userId || !token}
              className="mt-2"
            >
              {loading ? "Đang cập nhật mật khẩu..." : "Cập nhật mật khẩu"}
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center bg-canvas p-8">
          <LoadingSpinner label="Đang tải biểu mẫu..." />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
