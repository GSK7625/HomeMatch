"use client";

import React, { useState } from "react";
import Link from "next/link";
import { authApi } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { AuthAlert, AuthShell } from "@/features/auth/AuthShell";
import { Mail, KeyRound, Send, LogIn } from "lucide-react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverMessage, setServerMessage] = useState("");

  const validateEmail = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailError("Vui lòng nhập địa chỉ email của bạn.");
      return false;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError("Địa chỉ email chưa đúng định dạng.");
      return false;
    }
    setEmailError(undefined);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!validateEmail(email)) {
      return;
    }

    setLoading(true);

    try {
      const res = await authApi.forgotPassword(email.trim());
      setLoading(false);

      if (res.isSuccess) {
        setIsSuccess(true);
        setServerMessage(
          res.data?.message ||
            "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi liên kết đặt lại mật khẩu tới hộp thư của bạn."
        );
        showToast("Đã gửi yêu cầu khôi phục mật khẩu!", "success");
      } else {
        setErrorMessage(
          res.error?.message ||
            "Không thể gửi yêu cầu khôi phục mật khẩu. Vui lòng kiểm tra lại địa chỉ email."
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
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-50 border border-primary-100 text-primary-700">
            <Mail className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
              Kiểm tra hộp thư của bạn
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">{serverMessage}</p>
            <p className="text-sm font-semibold text-primary-700 break-all bg-primary-50 border border-primary-100 py-1.5 px-3 rounded-lg inline-block">
              {email}
            </p>
          </div>

          <div className="p-4 bg-subtle border border-stone-200 rounded-xl text-xs text-ink-secondary text-left space-y-2">
            <p className="font-semibold text-ink-primary text-sm">Lưu ý bảo mật:</p>
            <ul className="list-disc list-inside space-y-1.5 leading-relaxed">
              <li>Vui lòng kiểm tra cả mục Spam / Thư rác nếu chưa thấy email.</li>
              <li>Liên kết đổi mật khẩu chỉ có hiệu lực một lần trong vòng 15 phút.</li>
              <li>Nếu bạn không yêu cầu hành động này, bạn có thể bỏ qua email.</li>
            </ul>
          </div>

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
              onClick={() => setIsSuccess(false)}
              leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}
            >
              Gửi lại yêu cầu với email khác
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary-600 text-white shadow-card">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold text-ink-primary tracking-tight">
              Khôi phục mật khẩu
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Nhập email tài khoản của bạn để nhận liên kết đặt lại mật khẩu mới.
            </p>
          </div>

          {/* Error Notice */}
          {errorMessage && <AuthAlert variant="error">{errorMessage}</AuthAlert>}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              id="forgot-email"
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

            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
              {loading ? "Đang gửi liên kết..." : "Gửi liên kết đặt lại mật khẩu"}
            </Button>
          </form>

          {/* Back to Login */}
          <p className="pt-2 border-t border-stone-200 text-center text-sm text-ink-secondary">
            Nhớ mật khẩu của bạn?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-primary-700 hover:text-primary-800 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            >
              Đăng nhập
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
