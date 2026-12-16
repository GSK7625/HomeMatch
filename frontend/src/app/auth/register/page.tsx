"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { AuthAlert, AuthShell, PasswordChecklist } from "@/features/auth/AuthShell";
import {
  Home,
  Mail,
  Lock,
  User,
  Building,
  CheckCircle2,
  Eye,
  EyeOff,
  Send,
  LogIn,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { register, resendConfirmationEmail } = useAuth();
  const { showToast } = useToast();

  const [role, setRole] = useState<"Tenant" | "Landlord">("Tenant");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [fullNameError, setFullNameError] = useState<string | undefined>(undefined);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Success state after registration
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  const validateFullName = (val: string) => {
    if (val.trim().length < 2) {
      setFullNameError("Họ và tên phải có tối thiểu 2 ký tự.");
      return false;
    }
    setFullNameError(undefined);
    return true;
  };

  const validateEmail = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailError("Vui lòng nhập địa chỉ email.");
      return false;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError("Địa chỉ email chưa đúng định dạng.");
      return false;
    }
    setEmailError(undefined);
    return true;
  };

  const validatePassword = (val: string) => {
    if (val.length < 8) {
      setPasswordError("Mật khẩu phải có độ dài tối thiểu 8 ký tự.");
      return false;
    }
    if (!/[a-zA-Z]/.test(val) || !/\d/.test(val)) {
      setPasswordError("Mật khẩu phải bao gồm cả chữ cái và chữ số.");
      return false;
    }
    setPasswordError(undefined);
    return true;
  };

  const validateConfirmPassword = (pwd: string, confirmPwd: string) => {
    if (!confirmPwd) {
      setConfirmPasswordError("Vui lòng nhập lại mật khẩu để xác nhận.");
      return false;
    }
    if (pwd !== confirmPwd) {
      setConfirmPasswordError("Mật khẩu xác nhận không khớp.");
      return false;
    }
    setConfirmPasswordError(undefined);
    return true;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const isNameOk = validateFullName(fullName);
    const isEmailOk = validateEmail(email);
    const isPwdOk = validatePassword(password);
    const isConfirmOk = validateConfirmPassword(password, confirmPassword);

    if (!isNameOk || !isEmailOk || !isPwdOk || !isConfirmOk) {
      setErrorMessage("Vui lòng hoàn thiện các thông tin được đánh dấu bên dưới.");
      return;
    }

    setLoading(true);

    const res = await register({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      role,
    });

    setLoading(false);

    if (res.success) {
      setIsSuccess(true);
      setSuccessMessage(
        res.message || "Đăng ký thành công. Vui lòng kiểm tra email để kích hoạt tài khoản."
      );
      showToast("Đăng ký thành công!", "success");
    } else {
      let msg = res.message || "Đăng ký không thành công. Vui lòng thử lại.";
      if (msg === "Dữ liệu yêu cầu không hợp lệ.") {
        msg =
          "Thông tin không hợp lệ. Vui lòng đảm bảo họ tên từ 2 ký tự và mật khẩu từ 8 ký tự gồm cả chữ và số.";
      }
      setErrorMessage(msg);
    }
  };

  const handleResendEmail = async () => {
    setResending(true);
    setResendStatus(null);
    const res = await resendConfirmationEmail(email.trim());
    setResending(false);
    if (res.success) {
      setResendStatus(res.message || "Đã gửi lại email kích hoạt mới thành công!");
      showToast("Đã gửi lại email kích hoạt!", "success");
    } else {
      showToast(res.message || "Gửi email thất bại. Vui lòng thử lại sau.", "error");
    }
  };

  return (
    <AuthShell
      variant="split"
      backHref="/"
      backLabel="Về trang chủ HomeMatch"
      sideTitle="Khởi đầu hành trình thuê & cho thuê an tâm"
      sideSubtitle="Tài khoản miễn phí cho cả Người thuê tìm phòng xác thực và Chủ nhà vận hành nhà trọ chuyên nghiệp."
    >
      {isSuccess ? (
        <div role="status" className="text-center py-2 space-y-5 animate-hm-fade-in">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
              Đăng ký thành công
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {successMessage ||
                "Hệ thống HomeMatch đã gửi một liên kết kích hoạt đến địa chỉ email:"}
            </p>
            <p className="text-sm font-semibold text-primary-700 break-all bg-primary-50 border border-primary-100 py-1.5 px-3 rounded-lg inline-block">
              {email}
            </p>
          </div>

          <div className="p-4 bg-subtle border border-stone-200 rounded-xl text-xs text-ink-secondary text-left space-y-2">
            <p className="font-semibold text-ink-primary text-sm">Các bước tiếp theo:</p>
            <ul className="list-disc list-inside space-y-1.5 leading-relaxed">
              <li>Mở hộp thư đến của bạn (kiểm tra thêm thư mục Spam/Quảng cáo nếu chưa thấy).</li>
              <li>
                Nhấp vào nút <span className="font-semibold text-ink-primary">&ldquo;Kích hoạt tài khoản&rdquo;</span> trong email.
              </li>
              <li>Sau khi kích hoạt hoàn tất, bạn có thể đăng nhập ngay vào hệ thống.</li>
            </ul>
          </div>

          {resendStatus && <AuthAlert variant="success">{resendStatus}</AuthAlert>}

          <div className="space-y-2.5 pt-1">
            <Link
              href="/auth/login"
              className="w-full h-11 px-5 rounded-lg font-semibold text-sm text-white bg-primary-600 hover:bg-primary-700 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Đi đến đăng nhập</span>
            </Link>

            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              loading={resending}
              onClick={handleResendEmail}
              leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}
            >
              {resending ? "Đang gửi lại..." : "Chưa nhận được email? Gửi lại"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="space-y-2">
            <div className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl bg-primary-600 text-white shadow-card">
              <Home className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-ink-primary tracking-tight">
              Tạo tài khoản HomeMatch
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Chọn vai trò phù hợp để sử dụng đầy đủ tính năng tìm phòng hoặc quản lý cho thuê.
            </p>
          </div>

          {/* Accessible Role Selector */}
          <div
            role="radiogroup"
            aria-label="Chọn vai trò tài khoản"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          >
            <button
              type="button"
              role="radio"
              aria-checked={role === "Tenant"}
              onClick={() => setRole("Tenant")}
              className={cn(
                "min-h-[60px] px-3.5 py-2.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                role === "Tenant"
                  ? "bg-primary-50 border-primary-600 text-primary-800 shadow-card"
                  : "bg-surface border-stone-200 text-ink-secondary hover:bg-subtle hover:border-stone-300"
              )}
            >
              <div
                className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                  role === "Tenant" ? "bg-primary-600 text-white" : "bg-subtle text-ink-muted"
                )}
              >
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold block leading-snug">Tôi là Người thuê</span>
                <span className="text-xs text-ink-muted block leading-snug">
                  Tìm phòng &amp; ký hợp đồng
                </span>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={role === "Landlord"}
              onClick={() => setRole("Landlord")}
              className={cn(
                "min-h-[60px] px-3.5 py-2.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                role === "Landlord"
                  ? "bg-primary-50 border-primary-600 text-primary-800 shadow-card"
                  : "bg-surface border-stone-200 text-ink-secondary hover:bg-subtle hover:border-stone-300"
              )}
            >
              <div
                className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                  role === "Landlord" ? "bg-primary-600 text-white" : "bg-subtle text-ink-muted"
                )}
              >
                <Building className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold block leading-snug">Tôi là Chủ nhà</span>
                <span className="text-xs text-ink-muted block leading-snug">
                  Đăng tin &amp; quản lý trọ
                </span>
              </div>
            </button>
          </div>

          {/* Error Notice */}
          {errorMessage && <AuthAlert variant="error">{errorMessage}</AuthAlert>}

          {/* Form */}
          <form onSubmit={handleRegister} noValidate className="space-y-4">
            <Input
              id="register-fullname"
              type="text"
              label="Họ và tên"
              required
              autoComplete="name"
              placeholder="Ví dụ: Nguyễn Văn An"
              value={fullName}
              error={fullNameError}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fullNameError) setFullNameError(undefined);
              }}
              onBlur={(e) => validateFullName(e.target.value)}
              leftIcon={<User className="w-4 h-4" aria-hidden="true" />}
            />

            <Input
              id="register-email"
              type="email"
              label="Địa chỉ Email"
              required
              autoComplete="email"
              placeholder="nguoidung@homematch.vn"
              value={email}
              error={emailError}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
              }}
              onBlur={(e) => validateEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                id="register-password"
                type={showPassword ? "text" : "password"}
                label="Mật khẩu"
                required
                autoComplete="new-password"
                placeholder="Tối thiểu 8 ký tự"
                value={password}
                error={passwordError}
                className="pr-11"
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(undefined);
                  if (confirmPasswordError && confirmPassword === e.target.value) {
                    setConfirmPasswordError(undefined);
                  }
                }}
                onBlur={(e) => validatePassword(e.target.value)}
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
                id="register-confirm-password"
                type={showPassword ? "text" : "password"}
                label="Xác nhận mật khẩu"
                required
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                error={confirmPasswordError}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (confirmPasswordError) setConfirmPasswordError(undefined);
                }}
                onBlur={(e) => validateConfirmPassword(password, e.target.value)}
                leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
              />
            </div>

            <PasswordChecklist
              password={password}
              confirmPassword={confirmPassword}
              showConfirmCheck
            />

            <Button
              type="submit"
              variant="cta"
              size="lg"
              fullWidth
              loading={loading}
              className="mt-2"
            >
              {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
            </Button>
          </form>

          {/* Link to Login */}
          <p className="pt-2 border-t border-stone-200 text-center text-sm text-ink-secondary">
            Đã có tài khoản HomeMatch?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-primary-700 hover:text-primary-800 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              Đăng nhập ngay
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
