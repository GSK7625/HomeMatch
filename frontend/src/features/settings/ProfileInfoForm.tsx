"use client";

import React from "react";
import { AlertCircle, Save } from "lucide-react";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";

interface ProfileInfoFormProps {
  email: string;
  fullName: string;
  onFullNameChange: (value: string) => void;
  phoneNumber: string;
  onPhoneNumberChange: (value: string) => void;
  dateOfBirth: string;
  onDateOfBirthChange: (value: string) => void;
  gender: string;
  onGenderChange: (value: string) => void;
  saving: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Profile editing form reusing shared Input, Select, and Button primitives.
 */
export function ProfileInfoForm({
  email,
  fullName,
  onFullNameChange,
  phoneNumber,
  onPhoneNumberChange,
  dateOfBirth,
  onDateOfBirthChange,
  gender,
  onGenderChange,
  saving,
  error,
  fieldErrors,
  onSubmit,
}: ProfileInfoFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-1">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Thông tin hồ sơ</h2>
        <p className="text-xs sm:text-sm text-ink-muted">
          Cập nhật thông tin cá nhân hiển thị trên tài khoản HomeMatch của bạn.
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
        id="settings-email"
        label="Email đăng nhập"
        type="email"
        value={email}
        disabled
        hint="Email đăng nhập được dùng để xác thực tài khoản và không thể tự thay đổi."
      />

      <Input
        id="settings-fullname"
        label="Họ và tên"
        type="text"
        value={fullName}
        onChange={(e) => onFullNameChange(e.target.value)}
        maxLength={100}
        required
        placeholder="Nhập họ và tên"
        error={fieldErrors.fullName}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="settings-phone"
          label="Số điện thoại"
          type="tel"
          value={phoneNumber}
          onChange={(e) => onPhoneNumberChange(e.target.value)}
          placeholder="Ví dụ: 0912345678"
          error={fieldErrors.phoneNumber}
        />

        <Input
          id="settings-dob"
          label="Ngày sinh"
          type="date"
          value={dateOfBirth}
          onChange={(e) => onDateOfBirthChange(e.target.value)}
          max={new Date().toISOString().slice(0, 10)}
          error={fieldErrors.dateOfBirth}
        />
      </div>

      <Select
        id="settings-gender"
        label="Giới tính"
        value={gender}
        onChange={(e) => onGenderChange(e.target.value)}
        error={fieldErrors.gender}
      >
        <option value="">Chưa cập nhật</option>
        <option value="MALE">Nam</option>
        <option value="FEMALE">Nữ</option>
        <option value="OTHER">Khác</option>
      </Select>

      <div className="pt-4 border-t border-stone-200 flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={saving}
          leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
        >
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
