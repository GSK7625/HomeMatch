"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { AuthAlert, AuthShell } from "@/features/auth/AuthShell";
import {
  Home,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Mail,
  Send,
  LogIn,
} from "lucide-react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const userIdParam = searchParams.get("userId");
  const tokenParam = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState<string>("Đang kích hoạt tài khoản của bạn...");
  const [countdown, setCountdown] = useState<number>(3);

  // Resend state for error fallback
  const [resendEmail, setResendEmail] = useState("");
  const [resendEmailError, setResendEmailError] = useState<string | undefined>(undefined);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!userIdParam || !tokenParam) {
      setStatus("error");
      setMessage("Đường dẫn kích hoạt không hợp lệ hoặc thiếu thông tin mã xác thực.");
      return;
    }

    const userId = parseInt(userIdParam, 10);
    if (isNaN(userId)) {
      setStatus("error");
      setMessage("Mã định danh người dùng không hợp lệ.");
      return;
    }

    let isMounted = true;

    async function executeVerification() {
      try {
        const res = await authApi.confirmEmail(userId, tokenParam || "");
        if (!isMounted) return;

        if (res.isSuccess) {
          setStatus("success");
          setMessage(res.data?.message || "Tài khoản của bạn đã được kích hoạt thành công!");
          showToast("Kích hoạt tài khoản thành công!", "success");
        } else {
          setStatus("error");
          setMessage(
            res.error?.message || "Mã kích hoạt không hợp lệ, đã hết hạn hoặc đã được sử dụng."
          );
        }
      } catch {
        if (!isMounted) return;
        setStatus("error");
        setMessage("Lỗi kết nối máy chủ khi xác thực email. Vui lòng thử lại sau.");
      }
    }

    executeVerification();

    return () => {
      isMounted = false;
    };
  }, [userIdParam, tokenParam, showToast]);

  // Auto-redirect countdown on success
  useEffect(() => {
    if (status !== "success") return;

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
  }, [status, router]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = resendEmail.trim();
    if (!trimmed) {
      setResendEmailError("Vui lòng nhập email để gửi lại link kích hoạt.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setResendEmailError("Địa chỉ email chưa đúng định dạng.");
      return;
    }
    setResendEmailError(undefined);

    setResending(true);
    setResendSuccess(null);
    try {
      const res = await authApi.resendConfirmation(trimmed);
      setResending(false);
      if (res.isSuccess) {
        setResendSuccess(
          res.data?.message || "Đã gửi email kích hoạt mới. Vui lòng kiểm tra hộp thư!"
        );
        showToast("Đã gửi email kích hoạt!", "success");
      } else {
        showToast(
          res.error?.message || "Không thể gửi email. Vui lòng kiểm tra lại địa chỉ email.",
          "error"
        );
      }
    } catch {
      setResending(false);
      showToast("Lỗi kết nối máy chủ.", "error");
    }
  };

  return (
    <AuthShell variant="centered" backHref="/auth/login" backLabel="Về trang đăng nhập">
      <div className="text-center space-y-5">
        {/* Brand Logo */}
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary-600 text-white shadow-card">
          <Home className="w-5 h-5" aria-hidden="true" />
        </div>

        {/* Status: Loading */}
        {status === "loading" && (
          <div role="status" className="space-y-3 py-2 animate-hm-fade-in">
            <LoadingSpinner label="" className="py-2" />
            <h1 className="font-heading text-xl font-bold text-ink-primary tracking-tight">
              Đang kích hoạt tài khoản
            </h1>
            <p className="text-sm text-ink-muted max-w-xs mx-auto leading-relaxed">
              Hệ thống đang đối chiếu mã xác thực và kích hoạt quyền truy cập cho bạn...
            </p>
          </div>
        )}

        {/* Status: Success */}
        {status === "success" && (
          <div role="status" className="space-y-4 py-1 animate-hm-fade-in">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
                Kích hoạt thành công
              </h1>
              <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
            </div>

            <AuthAlert variant="success" className="text-left">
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
        )}

        {/* Status: Error */}
        {status === "error" && (
          <div className="space-y-5 py-1 animate-hm-fade-in text-left">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-rose-50 border border-rose-200 text-rose-700">
                <XCircle className="w-8 h-8" aria-hidden="true" />
              </div>
              <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
                Kích hoạt thất bại
              </h1>
              <p role="alert" className="text-sm text-rose-800 leading-relaxed">
                {message}
              </p>
            </div>

            {/* Resend Link Box */}
            <div className="p-4 bg-subtle border border-stone-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Bạn cần gửi lại link kích hoạt mới?</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Nhập địa chỉ email tài khoản của bạn để nhận liên kết xác thực mới:
              </p>

              {resendSuccess ? (
                <AuthAlert variant="success">{resendSuccess}</AuthAlert>
              ) : (
                <form onSubmit={handleResend} noValidate className="space-y-3">
                  <Input
                    id="verify-resend-email"
                    type="email"
                    label="Địa chỉ Email"
                    required
                    autoComplete="email"
                    placeholder="nguoidung@homematch.vn"
                    value={resendEmail}
                    error={resendEmailError}
                    onChange={(e) => {
                      setResendEmail(e.target.value);
                      if (resendEmailError) setResendEmailError(undefined);
                    }}
                    leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={resending}
                    leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}
                  >
                    {resending ? "Đang gửi email..." : "Gửi lại email kích hoạt"}
                  </Button>
                </form>
              )}
            </div>

            <div className="pt-1 text-center">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:text-primary-800 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <span>Về trang đăng nhập</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center bg-canvas p-8">
          <LoadingSpinner label="Đang tải trang xác thực..." />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
