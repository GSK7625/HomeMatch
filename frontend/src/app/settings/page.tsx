"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { authApi, setStoredToken, setStoredUser } from "@/lib/api-client";
import { ProfileInfoForm } from "@/features/settings/ProfileInfoForm";
import { PasswordSecurityForm } from "@/features/settings/PasswordSecurityForm";
import { NotificationSettingsPanel } from "@/features/settings/NotificationSettingsPanel";
import { Badge } from "@/components/Badge";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { cn, formatFriendlyNetworkError } from "@/lib/utils";
import { User, Lock, Bell, ShieldCheck, AlertCircle } from "lucide-react";

type SettingsTab = "profile" | "password" | "notifications";

function formatFriendlySettingsError(raw?: string | null): string {
  return formatFriendlyNetworkError(
    raw,
    "Không thể tải cài đặt thông báo từ máy chủ. Vui lòng thử lại.",
    "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại."
  );
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const { user, role, isLoading, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // 1. Hồ sơ tài khoản
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({});

  // 2. Đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string>>({});

  // 3. Cài đặt thông báo
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifUpdatedAt, setNotifUpdatedAt] = useState<string | null>(null);
  const [loadingNotif, setLoadingNotif] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [savingNotif, setSavingNotif] = useState(false);

  // Chuyển hướng nếu chưa đăng nhập
  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/auth/login?redirect=/settings");
    }
  }, [isLoading, user, router]);

  // Đồng bộ dữ liệu hồ sơ từ AuthContext
  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || user.displayName || "");
    setPhoneNumber(user.phoneNumber || "");
    setDateOfBirth(user.dateOfBirth ? user.dateOfBirth.slice(0, 10) : "");
    setGender(user.gender || "");
    if (typeof user.notifyPush === "boolean") {
      setNotifyPush(user.notifyPush);
    }
  }, [user]);

  const loadNotificationSettings = useCallback(async () => {
    if (!user) return;
    setLoadingNotif(true);
    setNotifError(null);
    try {
      const res = await authApi.getNotificationSettings();
      if (res.isSuccess && res.data) {
        setNotifyPush(res.data.notifyPush);
        setNotifUpdatedAt(res.data.updatedAt);
      } else {
        setNotifError(formatFriendlySettingsError(res.error?.message));
      }
    } catch {
      setNotifError(formatFriendlySettingsError(null));
    } finally {
      setLoadingNotif(false);
    }
  }, [user]);

  // Tải cấu hình thông báo mới nhất khi mở tab Thông báo
  useEffect(() => {
    if (!user || activeTab !== "notifications") return;
    loadNotificationSettings();
  }, [user, activeTab, loadNotificationSettings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileFieldErrors({});

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setProfileFieldErrors({ fullName: "Họ và tên phải có độ dài từ 2 đến 100 ký tự." });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({
        fullName: trimmedName,
        phoneNumber: phoneNumber.trim() || null,
        dateOfBirth: dateOfBirth || null,
        gender: gender || null,
      });

      if (res.isSuccess) {
        await refreshProfile();
        showToast("Đã cập nhật thông tin hồ sơ tài khoản.", "success");
      } else {
        if (res.error?.details?.length) {
          const map: Record<string, string> = {};
          res.error.details.forEach((d) => {
            map[d.field] = d.message;
          });
          setProfileFieldErrors(map);
        }
        setProfileError(res.error?.message || "Không thể cập nhật hồ sơ. Vui lòng thử lại.");
      }
    } catch {
      setProfileError("Lỗi kết nối máy chủ khi cập nhật hồ sơ.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordFieldErrors({});

    const clientErrors: Record<string, string> = {};
    if (!currentPassword) {
      clientErrors.currentPassword = "Vui lòng nhập mật khẩu hiện tại.";
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      clientErrors.newPassword = "Mật khẩu mới phải có độ dài từ 8 đến 128 ký tự.";
    } else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      clientErrors.newPassword = "Mật khẩu mới phải chứa ít nhất một chữ cái và một chữ số.";
    } else if (newPassword === currentPassword) {
      clientErrors.newPassword = "Mật khẩu mới không được trùng với mật khẩu hiện tại.";
    }
    if (!confirmNewPassword) {
      clientErrors.confirmNewPassword = "Vui lòng xác nhận mật khẩu mới.";
    } else if (confirmNewPassword !== newPassword) {
      clientErrors.confirmNewPassword = "Mật khẩu xác nhận không khớp với mật khẩu mới.";
    }

    if (Object.keys(clientErrors).length > 0) {
      setPasswordFieldErrors(clientErrors);
      return;
    }

    setChangingPassword(true);
    try {
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });

      if (res.isSuccess) {
        showToast(
          res.data?.message || "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.",
          "success"
        );
        setStoredToken(null);
        setStoredUser(null);
        window.location.href = "/auth/login";
      } else {
        if (res.error?.details?.length) {
          const map: Record<string, string> = {};
          res.error.details.forEach((d) => {
            map[d.field] = d.message;
          });
          setPasswordFieldErrors(map);
        }
        setPasswordError(res.error?.message || "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại.");
      }
    } catch {
      setPasswordError("Lỗi kết nối máy chủ khi đổi mật khẩu.");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSaveNotificationSettings = async () => {
    setSavingNotif(true);
    try {
      const res = await authApi.updateNotificationSettings(notifyPush);
      if (res.isSuccess && res.data) {
        setNotifyPush(res.data.notifyPush);
        setNotifUpdatedAt(res.data.updatedAt);
        await refreshProfile();
        showToast("Đã lưu cấu hình thông báo.", "success");
      } else {
        showToast(res.error?.message || "Không thể lưu cấu hình thông báo.", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ khi lưu cấu hình thông báo.", "error");
    } finally {
      setSavingNotif(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="bg-canvas min-h-[60vh] flex items-center justify-center px-4">
        <LoadingSpinner
          label={isLoading ? "Đang tải thông tin tài khoản..." : "Đang chuyển đến trang đăng nhập..."}
          size="lg"
        />
      </div>
    );
  }

  const roleLabel =
    role === "Landlord" ? "Chủ nhà" : role === "Admin" ? "Quản trị viên" : "Người thuê";

  const displayName = user.fullName || user.displayName || "Tài khoản HomeMatch";
  const accountInitial = displayName.charAt(0).toUpperCase();

  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "profile", label: "Quản lý hồ sơ", icon: User },
    { id: "password", label: "Đổi mật khẩu", icon: Lock },
    { id: "notifications", label: "Cài đặt thông báo", icon: Bell },
  ];

  return (
    <div className="bg-canvas flex-1 w-full">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Header */}
        <header className="space-y-1.5">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Cài đặt tài khoản
          </h1>
          <p className="text-sm text-ink-muted">
            Quản lý thông tin hồ sơ cá nhân, bảo mật mật khẩu và tùy chọn nhận thông báo.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Sidebar: Account Identity Card & Tab Navigation */}
          <aside className="md:col-span-4 space-y-4">
            {/* Identity Summary Card */}
            <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center font-heading font-bold text-base shrink-0 shadow-card",
                    role === "Landlord"
                      ? "bg-accent-600 text-white"
                      : "bg-primary-600 text-white"
                  )}
                  aria-hidden="true"
                >
                  {accountInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-sm font-bold text-ink-primary truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-ink-muted truncate">{user.email}</p>
                </div>
              </div>

              <div className="pt-3.5 border-t border-stone-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted font-medium">Vai trò</span>
                  <Badge variant={role === "Landlord" ? "warning" : role === "Admin" ? "info" : "primary"}>
                    {roleLabel}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted font-medium">Xác thực email</span>
                  <Badge variant={user.emailVerified ? "success" : "warning"}>
                    {user.emailVerified ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đã xác thực</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chưa xác thực</span>
                      </>
                    )}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-2">
              <div
                role="tablist"
                aria-label="Danh mục cài đặt tài khoản"
                className="flex md:flex-col gap-1 overflow-x-auto no-scrollbar"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`panel-${tab.id}`}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors text-left whitespace-nowrap shrink-0 md:w-full cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                        isActive
                          ? "bg-primary-50 text-primary-800 border-primary-100"
                          : "bg-transparent text-ink-secondary border-transparent hover:bg-subtle hover:text-ink-primary"
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-4 h-4 shrink-0",
                          isActive ? "text-primary-600" : "text-ink-muted"
                        )}
                        aria-hidden="true"
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Main Tab Panel */}
          <section
            id={`panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
            className="md:col-span-8 bg-surface rounded-xl border border-stone-200 shadow-card p-5 sm:p-6"
          >
            {activeTab === "profile" && (
              <ProfileInfoForm
                email={user.email}
                fullName={fullName}
                onFullNameChange={setFullName}
                phoneNumber={phoneNumber}
                onPhoneNumberChange={setPhoneNumber}
                dateOfBirth={dateOfBirth}
                onDateOfBirthChange={setDateOfBirth}
                gender={gender}
                onGenderChange={setGender}
                saving={savingProfile}
                error={profileError}
                fieldErrors={profileFieldErrors}
                onSubmit={handleSaveProfile}
              />
            )}

            {activeTab === "password" && (
              <PasswordSecurityForm
                currentPassword={currentPassword}
                onCurrentPasswordChange={setCurrentPassword}
                newPassword={newPassword}
                onNewPasswordChange={setNewPassword}
                confirmNewPassword={confirmNewPassword}
                onConfirmNewPasswordChange={setConfirmNewPassword}
                changing={changingPassword}
                error={passwordError}
                fieldErrors={passwordFieldErrors}
                onSubmit={handleChangePassword}
              />
            )}

            {activeTab === "notifications" && (
              <NotificationSettingsPanel
                notifyPush={notifyPush}
                onToggleNotifyPush={() => setNotifyPush((prev) => !prev)}
                updatedAt={notifUpdatedAt}
                loading={loadingNotif}
                error={notifError}
                onRetry={loadNotificationSettings}
                saving={savingNotif}
                onSave={handleSaveNotificationSettings}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
