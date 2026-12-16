"use client";

import React from "react";
import { ListingSummaryDto, ViewingAppointmentDto } from "@/types";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import {
  formatViewingDateTime,
  QUICK_CANCEL_REASONS,
} from "@/features/viewings/viewing-helpers";
import { AlertCircle } from "lucide-react";

interface ConfirmVirtualViewingModalProps {
  target: ViewingAppointmentDto | null;
  virtualRoomUrl: string;
  onVirtualRoomUrlChange: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
}

export function ConfirmVirtualViewingModal({
  target,
  virtualRoomUrl,
  onVirtualRoomUrlChange,
  onClose,
  onSubmit,
  submitting,
}: ConfirmVirtualViewingModalProps) {
  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title="Xác Nhận Lịch Hẹn Video Call"
      description={target ? `Mã lịch hẹn #${target.id} · ${target.listingTitle}` : undefined}
      maxWidth="md"
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          type="url"
          label="Đường dẫn phòng họp trực tuyến (Google Meet / Zoom / Jitsi)"
          hint="Có thể giữ nguyên đường dẫn tự động hoặc dán link Google Meet/Zoom của bạn."
          placeholder="https://meet.google.com/..."
          value={virtualRoomUrl}
          onChange={(e) => onVirtualRoomUrlChange(e.target.value)}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-200">
          <Button variant="outline" size="md" onClick={onClose} disabled={submitting}>
            Đóng
          </Button>
          <Button type="submit" variant="primary" size="md" loading={submitting}>
            Xác nhận duyệt lịch
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface CancelViewingModalProps {
  target: ViewingAppointmentDto | null;
  role: "LANDLORD" | "TENANT";
  isRejecting?: boolean;
  reason: string;
  onReasonChange: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
}

export function CancelViewingModal({
  target,
  role,
  isRejecting = false,
  reason,
  onReasonChange,
  onClose,
  onSubmit,
  submitting,
}: CancelViewingModalProps) {
  const isLandlord = role === "LANDLORD";
  const title = isLandlord
    ? isRejecting
      ? "Từ Chối Lịch Hẹn Xem Phòng"
      : "Hủy Lịch Hẹn Xem Phòng"
    : "Hủy Lịch Hẹn Xem Phòng";

  const description = target
    ? isLandlord
      ? `Mã lịch hẹn #${target.id}`
      : "Vui lòng nhập lý do hủy lịch để hệ thống thông báo lịch sự cho đối phương."
    : undefined;

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={title}
      description={description}
      maxWidth="md"
    >
      {target && (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {isLandlord ? (
            <p className="text-sm text-ink-secondary leading-relaxed">
              Bạn có chắc chắn muốn {isRejecting ? "từ chối" : "hủy"} lịch hẹn của khách thuê{" "}
              <strong className="text-ink-primary">{target.tenantName}</strong> vào lúc{" "}
              <strong className="text-ink-primary tabular-nums">
                {formatViewingDateTime(target.appointmentTime)}
              </strong>{" "}
              không? Khách thuê sẽ nhận được thông báo ngay lập tức.
            </p>
          ) : (
            <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs space-y-1">
              <span className="font-semibold text-sm text-ink-primary block">
                {target.listingTitle}
              </span>
              <span className="text-ink-muted tabular-nums block">
                Hẹn lúc: {formatViewingDateTime(target.appointmentTime)}
              </span>
            </div>
          )}

          <Textarea
            label={
              isLandlord
                ? `Lý do ${isRejecting ? "từ chối" : "hủy"} (tùy chọn nhưng nên có)`
                : "Lý do hủy lịch hẹn"
            }
            rows={3}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder={
              isLandlord
                ? isRejecting
                  ? "VD: Khung giờ này tôi bận việc đột xuất, xin vui lòng đổi sang 15h..."
                  : "VD: Phòng đã có khách cọc trước, xin phép hủy lịch hẹn..."
                : "Ví dụ: Mình có lịch công tác đột xuất, xin phép hẹn lại vào cuối tuần..."
            }
          />

          {isLandlord && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Gợi ý lý do nhanh">
              {QUICK_CANCEL_REASONS.map((quickReason) => (
                <button
                  key={quickReason}
                  type="button"
                  onClick={() => onReasonChange(quickReason)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-subtle hover:bg-stone-200 border border-stone-200 text-ink-secondary transition-colors cursor-pointer"
                >
                  + {quickReason}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-200">
            <Button variant="outline" size="md" onClick={onClose} disabled={submitting} className="flex-1 sm:flex-none">
              {isLandlord ? "Đóng" : "Quay lại"}
            </Button>
            <Button type="submit" variant="danger" size="md" loading={submitting} className="flex-1 sm:flex-none">
              {isLandlord
                ? isRejecting
                  ? "Xác nhận từ chối"
                  : "Xác nhận hủy lịch"
                : "Xác nhận hủy lịch"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

interface BookViewingModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicListings: ListingSummaryDto[];
  listingsLoading: boolean;
  selectedListingId: number;
  onListingChange: (id: number) => void;
  bookingDate: string;
  onDateChange: (val: string) => void;
  bookingTime: string;
  onTimeChange: (val: string) => void;
  durationMinutes: number;
  onDurationChange: (val: number) => void;
  isVirtualViewing: boolean;
  onVirtualChange: (val: boolean) => void;
  bookingNotes: string;
  onNotesChange: (val: string) => void;
  submitting: boolean;
  errorMsg: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function BookViewingModal({
  isOpen,
  onClose,
  publicListings,
  listingsLoading,
  selectedListingId,
  onListingChange,
  bookingDate,
  onDateChange,
  bookingTime,
  onTimeChange,
  durationMinutes,
  onDurationChange,
  isVirtualViewing,
  onVirtualChange,
  bookingNotes,
  onNotesChange,
  submitting,
  errorMsg,
  onSubmit,
}: BookViewingModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Đặt Lịch Hẹn Xem Phòng Mới"
      description="Chọn phòng trọ, ngày giờ và hình thức xem phòng (Trực tiếp hoặc Video Call)."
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
          label="Chọn phòng muốn đặt lịch xem"
          required
          disabled={listingsLoading || publicListings.length === 0}
          value={publicListings.length > 0 ? selectedListingId : ""}
          onChange={(e) => onListingChange(Number(e.target.value))}
          hint={
            !listingsLoading && publicListings.length === 0
              ? "Chưa tải được danh sách tin đăng công khai. Bạn có thể chọn trực tiếp phòng từ trang Tìm phòng."
              : undefined
          }
        >
          {listingsLoading ? (
            <option value="">Đang tải danh sách phòng...</option>
          ) : publicListings.length > 0 ? (
            publicListings.map((lst) => (
              <option key={lst.id} value={lst.id}>
                #{lst.id} — {lst.title} ({lst.price.toLocaleString("vi-VN")} đ/tháng)
              </option>
            ))
          ) : (
            <option value="">Không có tin đăng công khai khả dụng</option>
          )}
        </Select>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            type="date"
            label="Ngày hẹn xem"
            required
            value={bookingDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
          <Input
            type="time"
            label="Giờ hẹn xem"
            required
            value={bookingTime}
            onChange={(e) => onTimeChange(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Thời lượng buổi xem"
            value={durationMinutes}
            onChange={(e) => onDurationChange(Number(e.target.value))}
          >
            <option value={30}>30 phút (Tiêu chuẩn)</option>
            <option value={45}>45 phút</option>
            <option value={60}>60 phút (Xem chi tiết)</option>
          </Select>

          <Select
            label="Hình thức xem"
            value={isVirtualViewing ? "virtual" : "inperson"}
            onChange={(e) => onVirtualChange(e.target.value === "virtual")}
          >
            <option value="inperson">Xem trực tiếp tại phòng</option>
            <option value="virtual">Xem qua Video Call (Online)</option>
          </Select>
        </div>

        <Textarea
          label="Ghi chú gửi chủ nhà"
          rows={3}
          placeholder="Ví dụ: Mình muốn xem kỹ khu vực bếp, chỗ để xe máy và hỏi thêm về giờ giấc ra vào..."
          value={bookingNotes}
          onChange={(e) => onNotesChange(e.target.value)}
        />

        <div className="flex gap-2.5 pt-2 border-t border-stone-200">
          <Button
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={submitting}
            className="flex-1"
          >
            Đóng
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={submitting}
            disabled={listingsLoading || publicListings.length === 0}
            className="flex-1"
          >
            Xác nhận đặt lịch
          </Button>
        </div>
      </form>
    </Modal>
  );
}
