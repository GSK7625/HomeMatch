"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { getRememberedEmail } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Checkbox } from "@/components/Checkbox";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { AuthAlert, AuthShell } from "@/features/auth/AuthShell";
import { Home, Mail, Lock, LogIn, Eye, EyeOff, Send } from "lucide-react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect");
  const isSessionExpired = searchParams.get("reason") === "expired";
  const { login, resendConfirmationEmail } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [emailFieldError, setEmailFieldError] = useState<string | undefined>(undefined);
  const [passwordFieldError, setPasswordFieldError] = useState<string | undefined>(undefined);

  useEffect(() => {
    const savedEmail = getRememberedEmail();
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // Error & Status states matching Identity errors
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Resend confirmation email state
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  const validateEmailField = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailFieldError("Vui lòng nhập địa chỉ email.");
      return false;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailFieldError("Địa chỉ email chưa đúng định dạng.");
      return false;
    }
    setEmailFieldError(undefined);
    return true;
  };

  const validatePasswordField = (val: string) => {
    if (!val) {
      setPasswordFieldError("Vui lòng nhập mật khẩu.");
      return false;
    }
    setPasswordFieldError(undefined);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEmailValid = validateEmailField(email);
    const isPasswordValid = validatePasswordField(password);

    if (!isEmailValid || !isPasswordValid) {
      setErrorMessage("Vui lòng kiểm tra lại thông tin đăng nhập bên dưới.");
      setErrorCode(null);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setErrorCode(null);
    setResendSuccess(null);

    const res = await login(email.trim(), password, rememberMe);
    setLoading(false);

    if (res.success) {
      showToast("Đăng nhập thành công!", "success");

      // Smart redirect based on query param or user role
      if (redirectUrl && redirectUrl !== "/") {
        router.push(redirectUrl);
      } else if (res.user?.role === "Landlord") {
        router.push("/landlord/dashboard");
      } else if (res.user?.role === "Admin") {
        router.push("/admin/dashboard");
      } else {
        router.push("/");
      }
    } else {
      setErrorCode(res.errorCode || null);
      if (res.errorCode === "Identity.InvalidCredentials") {
        setErrorMessage("Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.");
      } else if (res.errorCode === "Identity.EmailNotVerified") {
        setErrorMessage(
          "Địa chỉ email chưa được xác thực. Bạn cần kích hoạt tài khoản qua email trước khi đăng nhập."
        );
      } else if (res.errorCode === "Identity.AccountSuspended") {
        setErrorMessage(
          "Tài khoản của bạn đã bị khóa hoặc tạm ngừng hoạt động. Vui lòng liên hệ ban quản trị để được hỗ trợ."
        );
      } else if (res.errorCode === "Identity.RateLimitExceeded" || res.errorCode === "HTTP_429") {
        setErrorMessage("Bạn đã gửi yêu cầu quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.");
      } else {
        setErrorMessage(res.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin kết nối.");
      }
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      showToast("Vui lòng nhập địa chỉ email để gửi lại xác thực.", "info");
      return;
    }
    setResendingEmail(true);
    setResendSuccess(null);
    const result = await resendConfirmationEmail(email.trim());
    setResendingEmail(false);

    if (result.success) {
      setResendSuccess(result.message || "Đã gửi lại email kích hoạt! Vui lòng kiểm tra hộp thư của bạn.");
      showToast("Đã gửi email kích hoạt tài khoản!", "success");
    } else {
      showToast(result.message || "Gửi email thất bại. Vui lòng thử lại sau.", "error");
    }
  };

  return (
    <AuthShell
      variant="split"
      backHref="/"
      backLabel="Về trang chủ HomeMatch"
      sideTitle="Quay lại không gian tìm phòng & quản lý minh bạch"
      sideSubtitle="Theo dõi lịch hẹn xem phòng, hợp đồng điện tử và hóa đơn hàng tháng tại một nơi duy nhất."
    >
      <div className="space-y-6">
        {/* Form Header */}
        <div className="space-y-2">
          <div className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl bg-primary-600 text-white shadow-card">
            <Home className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-ink-primary tracking-tight">
            Chào mừng trở lại
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            Đăng nhập để tiếp tục tìm kiếm phòng trọ hoặc quản lý nhà cho thuê.
          </p>
        </div>

        {/* Session Expired Notice */}
        {isSessionExpired && !errorMessage && !errorCode && (
          <AuthAlert variant="warning">
            Phiên làm việc của bạn đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.
          </AuthAlert>
        )}

        {/* Email Not Verified Special Warning Banner */}
        {errorCode === "Identity.EmailNotVerified" && (
          <AuthAlert variant="warning" title="Email chưa được xác thực">
            <p>{errorMessage}</p>
            {resendSuccess ? (
              <AuthAlert variant="success" className="mt-2">
                {resendSuccess}
              </AuthAlert>
            ) : (
              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={resendingEmail}
                  onClick={handleResendConfirmation}
                  leftIcon={<Send className="w-3.5 h-3.5" aria-hidden="true" />}
                  className="bg-surface border-amber-300 text-amber-900 hover:bg-amber-100/70"
                >
                  {resendingEmail ? "Đang gửi lại email..." : "Gửi lại email kích hoạt"}
                </Button>
              </div>
            )}
          </AuthAlert>
        )}

        {/* General Error Notice */}
        {errorMessage && errorCode !== "Identity.EmailNotVerified" && (
          <AuthAlert variant="error">{errorMessage}</AuthAlert>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            id="login-email"
            type="email"
            label="Địa chỉ Email"
            required
            autoComplete="email"
            placeholder="nguoidung@homematch.vn"
            value={email}
            error={emailFieldError}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailFieldError) setEmailFieldError(undefined);
            }}
            onBlur={(e) => validateEmailField(e.target.value)}
            leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
          />

          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            label="Mật khẩu"
            required
            autoComplete="current-password"
            placeholder="Nhập mật khẩu của bạn"
            value={password}
            error={passwordFieldError}
            className="pr-11"
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordFieldError) setPasswordFieldError(undefined);
            }}
            onBlur={(e) => validatePasswordField(e.target.value)}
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

          {/* Natural Tab Order Row: Remember Me -> Forgot Password */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <Checkbox
              id="remember-me"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              label={<span className="text-xs font-medium text-ink-secondary">Ghi nhớ đăng nhập</span>}
            />
            <Link
              href="/auth/forgot-password"
              className="text-xs font-semibold text-primary-700 hover:text-primary-800 hover:underline py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              Quên mật khẩu?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            leftIcon={<LogIn className="w-4 h-4" aria-hidden="true" />}
            className="mt-2"
          >
            {loading ? "Đang xác thực thông tin..." : "Đăng nhập"}
          </Button>
        </form>

        {/* Link to Register */}
        <p className="pt-2 border-t border-stone-200 text-center text-sm text-ink-secondary">
          Chưa có tài khoản HomeMatch?{" "}
          <Link
            href="/auth/register"
            className="font-semibold text-accent-600 hover:text-accent-700 hover:underline whitespace-nowrap rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
          >
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center bg-canvas p-8">
          <LoadingSpinner label="Đang tải biểu mẫu đăng nhập..." />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
