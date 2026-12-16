"use client";

import React from "react";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import { AlertCircle } from "lucide-react";

interface ListingBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingTitle: string;
  listingAddress: string;
  tenantName: string;
  onTenantNameChange: (val: string) => void;
  tenantPhone: string;
  onTenantPhoneChange: (val: string) => void;
  bookingDate: string;
  onBookingDateChange: (val: string) => void;
  bookingTime: string;
  onBookingTimeChange: (val: string) => void;
  durationMinutes: number;
  onDurationChange: (val: number) => void;
  isVirtualViewing: boolean;
  onVirtualChange: (val: boolean) => void;
  note: string;
  onNoteChange: (val: string) => void;
  submitting: boolean;
  errorMsg: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function ListingBookingModal({
  isOpen,
  onClose,
  listingTitle,
  listingAddress,
  tenantName,
  onTenantNameChange,
  tenantPhone,
  onTenantPhoneChange,
  bookingDate,
  onBookingDateChange,
  bookingTime,
  onBookingTimeChange,
  durationMinutes,
  onDurationChange,
  isVirtualViewing,
  onVirtualChange,
  note,
  onNoteChange,
  submitting,
  errorMsg,
  onSubmit,
}: ListingBookingModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Đặt Lịch Hẹn Xem Phòng Trực Tiếp (Miễn Phí)"
      description="Điền thông tin và thời gian mong muốn, chủ nhà sẽ liên hệ xác nhận trong vòng 15 phút."
      maxWidth="md"
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs space-y-1">
          <span className="font-semibold text-sm text-ink-primary block line-clamp-1">
            {listingTitle}
          </span>
          <span className="text-ink-muted block">{listingAddress}</span>
        </div>

        <Input
          label="Họ tên người xem"
          type="text"
          autoComplete="name"
          required
          value={tenantName}
          onChange={(e) => onTenantNameChange(e.target.value)}
        />

        <Input
          label="Số điện thoại liên hệ"
          type="tel"
          autoComplete="tel"
          required
          value={tenantPhone}
          onChange={(e) => onTenantPhoneChange(e.target.value)}
          className="tabular-nums"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Ngày muốn xem"
            type="date"
            required
            value={bookingDate}
            onChange={(e) => onBookingDateChange(e.target.value)}
          />
          <Input
            label="Giờ xem"
            type="time"
            required
            value={bookingTime}
            onChange={(e) => onBookingTimeChange(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Thời lượng xem"
            value={durationMinutes}
            onChange={(e) => onDurationChange(Number(e.target.value))}
          >
            <option value={30}>30 phút (Tiêu chuẩn)</option>
            <option value={45}>45 phút</option>
            <option value={60}>60 phút (Xem kỹ)</option>
          </Select>

          <Select
            label="Hình thức xem phòng"
            value={isVirtualViewing ? "virtual" : "inperson"}
            onChange={(e) => onVirtualChange(e.target.value === "virtual")}
          >
            <option value="inperson">Xem trực tiếp tại phòng</option>
            <option value="virtual">Xem online (Video Call)</option>
          </Select>
        </div>

        <Textarea
          label="Ghi chú thêm cho chủ nhà"
          rows={2}
          placeholder="Ví dụ: Mình đi xe máy, có cần mang CMND/CCCD khi đến xem không ạ..."
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
        />

        <div className="flex gap-2.5 pt-2 border-t border-stone-200">
          <Button
            variant="outline"
            size="md"
            disabled={submitting}
            onClick={onClose}
            className="flex-1"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="cta"
            size="md"
            loading={submitting}
            className="flex-1"
          >
            Xác nhận gửi lịch hẹn
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface ListingReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: "LISTING" | "LANDLORD";
  onTargetTypeChange: (val: "LISTING" | "LANDLORD") => void;
  reason: string;
  onReasonChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  evidenceUrl: string;
  onEvidenceUrlChange: (val: string) => void;
  submitting: boolean;
  errorMsg: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function ListingReportModal({
  isOpen,
  onClose,
  targetType,
  onTargetTypeChange,
  reason,
  onReasonChange,
  description,
  onDescriptionChange,
  evidenceUrl,
  onEvidenceUrlChange,
  submitting,
  errorMsg,
  onSubmit,
}: ListingReportModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Báo Cáo Vi Phạm"
      description="Phản ánh tin đăng sai sự thật, lừa đảo hoặc hành vi vi phạm của chủ nhà để quản trị viên xử lý."
      maxWidth="md"
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <Select
          label="Đối tượng báo cáo"
          value={targetType}
          onChange={(e) => onTargetTypeChange(e.target.value as "LISTING" | "LANDLORD")}
        >
          <option value="LISTING">Tin đăng này</option>
          <option value="LANDLORD">Chủ nhà của tin đăng</option>
        </Select>

        <Input
          label="Lý do vi phạm"
          type="text"
          required
          minLength={3}
          maxLength={255}
          placeholder="VD: Tin đăng giả mạo giá / Yêu cầu đặt cọc trước khi xem..."
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
        />

        <Textarea
          label="Mô tả chi tiết"
          rows={3}
          maxLength={2000}
          placeholder="Mô tả cụ thể sự việc bạn gặp phải..."
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
        />

        <Input
          label="Link ảnh / bằng chứng (nếu có)"
          type="url"
          maxLength={500}
          placeholder="https://..."
          value={evidenceUrl}
          onChange={(e) => onEvidenceUrlChange(e.target.value)}
        />

        <div className="flex gap-2.5 pt-2 border-t border-stone-200">
          <Button
            variant="outline"
            size="md"
            disabled={submitting}
            onClick={onClose}
            className="flex-1"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="md"
            loading={submitting}
            className="flex-1"
          >
            Gửi báo cáo
          </Button>
        </div>
      </form>
    </Modal>
  );
}
