"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/Button";
import { FormField, Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { leasingApi, LeasingTenantOption } from "@/lib/leasing-api";
import { serializeContractSnapshot } from "@/features/leasing/contract-snapshot";
import { formatVnd } from "@/features/leasing/leasing-helpers";
import { LeasingContractDto, PropertyDto, RoomDto } from "@/types";
import {
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  FileUp,
  Info,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";

export interface RoomOption {
  room: RoomDto;
  property: PropertyDto;
}

interface CreateContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomOptions: RoomOption[];
  onCreated: (contract: LeasingContractDto) => void;
}

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const isValidVnPhone = (phone: string) => /^0\d{9,10}$/.test(phone.replace(/\s+/g, ""));

function getDefaultDates() {
  const today = new Date();
  const end = new Date(today);
  end.setFullYear(end.getFullYear() + 1);
  return {
    start: today.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export function CreateContractModal({
  isOpen,
  onClose,
  roomOptions,
  onCreated,
}: CreateContractModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const defaults = useMemo(() => getDefaultDates(), []);
  const roomControlId = useId();
  const tenantControlId = useId();
  const pdfControlId = useId();

  const availableRooms = useMemo(
    () => roomOptions.filter((o) => o.room.status === "AVAILABLE"),
    [roomOptions]
  );

  const [roomId, setRoomId] = useState<string>("");
  const [landlordCccd, setLandlordCccd] = useState<string>("");
  const [landlordBank, setLandlordBank] = useState<string>("");
  const [tenants, setTenants] = useState<LeasingTenantOption[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [tenantId, setTenantId] = useState<string>("");
  const [tenantName, setTenantName] = useState<string>("");
  const [tenantPhone, setTenantPhone] = useState<string>("");
  const [tenantCccd, setTenantCccd] = useState<string>("");
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);
  const [monthlyRent, setMonthlyRent] = useState<number>(4500000);
  const [depositAmount, setDepositAmount] = useState<number>(4500000);
  const [billingDueDay, setBillingDueDay] = useState<number>(5);
  const [notes, setNotes] = useState(
    "Hợp đồng thuê 12 tháng. Đặt cọc 01 tháng tiền thuê. Thanh toán tiền nhà đúng hạn hàng tháng."
  );
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) =>
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setErrorMsg(null);
    setFieldErrors({});
    setPdfFile(null);
    setRoomId("");
    setLandlordCccd("");
    setLandlordBank("");
    setTenantId("");
    setTenantName("");
    setTenantPhone("");
    setTenantCccd("");

    let active = true;
    setLoadingTenants(true);
    leasingApi
      .getTenants()
      .then((res) => {
        if (!active) return;
        if (res.isSuccess && res.data) {
          setTenants(res.data);
        } else {
          setTenants([]);
        }
      })
      .finally(() => {
        if (active) setLoadingTenants(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleTenantChange = (val: string) => {
    setTenantId(val);
    setFieldErrors((prev) => ({
      ...prev,
      tenantId: "",
      tenantName: "",
      tenantPhone: "",
    }));
    if (!val) {
      setTenantName("");
      setTenantPhone("");
      return;
    }
    const found = tenants.find((t) => String(t.id) === val);
    if (found) {
      setTenantName(found.fullName.replace(/\s*\([^)]*\)\s*/g, "").trim());
      setTenantPhone(found.phoneNumber || "");
    }
  };

  const selectedRoom = roomOptions.find((o) => String(o.room.id) === roomId);

  const leaseMonths = useMemo(() => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return 0;
    return Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24 * 30)));
  }, [startDate, endDate]);

  const handleRoomChange = (val: string) => {
    setRoomId(val);
    clearFieldError("roomId");
    const found = roomOptions.find((o) => String(o.room.id) === val);
    if (found?.room.basePrice) {
      setMonthlyRent(found.room.basePrice);
      setDepositAmount(found.room.basePrice);
      clearFieldError("monthlyRent");
      clearFieldError("depositAmount");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      showToast("Vui lòng chỉ tải lên file định dạng PDF (.pdf).", "error");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      showToast("Dung lượng file PDF tối đa là 10MB.", "error");
      e.target.value = "";
      return;
    }
    setPdfFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedRoomId = Number(roomId);
    const parsedTenantId = Number(tenantId);
    const errors: Record<string, string> = {};

    if (!parsedRoomId || parsedRoomId <= 0) {
      errors.roomId = "Vui lòng chọn phòng cho thuê.";
    } else if (selectedRoom && selectedRoom.room.status !== "AVAILABLE") {
      errors.roomId = "Phòng đã chọn không còn trống.";
    }
    if (!/^\d{12}$/.test(landlordCccd.trim())) {
      errors.landlordCccd = "Nhập đúng 12 chữ số CCCD.";
    }
    if (!landlordBank.trim()) {
      errors.landlordBank = "Vui lòng nhập tài khoản nhận tiền.";
    }
    if (!parsedTenantId || parsedTenantId <= 0) {
      errors.tenantId = "Vui lòng chọn khách thuê.";
    }
    if (!tenantName.trim()) {
      errors.tenantName = "Vui lòng nhập họ tên khách thuê.";
    }
    if (!tenantPhone.trim() || !isValidVnPhone(tenantPhone.trim())) {
      errors.tenantPhone = "Nhập SĐT hợp lệ (10–11 số, bắt đầu bằng 0).";
    }
    if (!/^\d{12}$/.test(tenantCccd.trim())) {
      errors.tenantCccd = "Nhập đúng 12 chữ số CCCD.";
    }
    if (!Number.isFinite(monthlyRent) || monthlyRent <= 0) {
      errors.monthlyRent = "Giá thuê phải lớn hơn 0.";
    }
    if (!Number.isFinite(depositAmount) || depositAmount < 0) {
      errors.depositAmount = "Tiền cọc không được âm.";
    }
    if (!Number.isFinite(billingDueDay) || billingDueDay < 1 || billingDueDay > 28) {
      errors.billingDueDay = "Từ ngày 1 đến 28.";
    }
    if (!startDate || !endDate || startDate >= endDate) {
      errors.endDate = "Ngày kết thúc phải sau ngày bắt đầu.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const snapshotJson = serializeContractSnapshot({
      roomName: selectedRoom ? `Phòng ${selectedRoom.room.roomNumber}` : undefined,
      propertyName: selectedRoom?.property.name,
      areaSqm: selectedRoom?.room.areaSqm,
      floor: selectedRoom?.room.floor,
      maxOccupants: selectedRoom?.room.maxOccupants,
      landlord: {
        fullName: (user?.fullName || user?.displayName || "").replace(/\s*\([^)]*\)\s*/g, "").trim() || undefined,
        phone: user?.phoneNumber || undefined,
        email: user?.email || undefined,
        cccd: landlordCccd.trim() || undefined,
        bankAccount: landlordBank.trim() || undefined,
      },
      tenant: {
        fullName: tenantName.trim() || undefined,
        phone: tenantPhone.trim() || undefined,
        cccd: tenantCccd.trim() || undefined,
      },
      terms: notes.trim() || undefined,
    });

    setSubmitting(true);
    try {
      const signatureExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
      const res = await leasingApi.createContract(
        {
          roomId: parsedRoomId,
          tenantId: parsedTenantId,
          startDate,
          endDate,
          monthlyRent: Number(monthlyRent),
          depositAmount: Number(depositAmount),
          billingDueDay: Number(billingDueDay),
          documentSnapshot: snapshotJson,
          signatureExpiresAt: pdfFile ? signatureExpiresAt : undefined,
        },
        pdfFile
      );

      if (!res.isSuccess || !res.data) {
        const detail = res.error?.details?.[0]?.message;
        setErrorMsg(detail || res.error?.message || "Không thể tạo hợp đồng. Vui lòng kiểm tra lại.");
        return;
      }

      showToast(
        pdfFile
          ? `Đã tạo hợp đồng ${res.data.contractCode} và chuyển sang Chờ ký OTP!`
          : `Đã lưu bản nháp hợp đồng ${res.data.contractCode}!`,
        "success"
      );
      setPdfFile(null);
      onCreated(res.data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Soạn Hợp Đồng Thuê Nhà Điện Tử"
      description="Tự động điền vào bản thảo pháp lý A4 · Hỗ trợ lưu nháp hoặc đính kèm PDF gửi ký OTP ngay"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Form Inputs */}
        <div className="lg:col-span-3 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-start gap-2"
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Room Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={roomControlId}
                className="text-[13px] font-semibold text-ink-secondary flex items-center gap-1.5"
              >
                <Building2 className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Phòng cho thuê</span>
                <span className="text-rose-700" aria-hidden="true">*</span>
              </label>
              <Link href="/landlord/properties" className="text-xs font-semibold text-primary-700 hover:underline">
                + Quản lý phòng
              </Link>
            </div>

            {roomOptions.length > 0 ? (
              <>
                <Select
                  id={roomControlId}
                  value={roomId}
                  onChange={(e) => handleRoomChange(e.target.value)}
                  error={fieldErrors.roomId || undefined}
                  required
                >
                  <option value="">-- Chọn phòng cho thuê --</option>
                  {roomOptions.map(({ room, property }) => {
                    const statusLabel =
                      room.status === "AVAILABLE"
                        ? "Trống"
                        : room.status === "RENTED"
                        ? "Đã thuê"
                        : room.status === "MAINTENANCE"
                        ? "Bảo trì"
                        : room.status;
                    return (
                      <option
                        key={room.id}
                        value={room.id}
                        disabled={room.status !== "AVAILABLE"}
                      >
                        [{statusLabel}] {property.name} · Phòng {room.roomNumber} (#{room.id})
                        {room.basePrice ? ` — ${formatVnd(room.basePrice)}` : ""}
                      </option>
                    );
                  })}
                </Select>
                {availableRooms.length === 0 && (
                  <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Tất cả phòng hiện đã được thuê hoặc đang bảo trì. Vui lòng trả phòng hoặc tạo phòng mới trước khi lập hợp đồng.
                  </p>
                )}
              </>
            ) : (
              <Input
                id={roomControlId}
                type="number"
                min={1}
                required
                placeholder="Nhập mã phòng (Room ID)..."
                value={roomId}
                error={fieldErrors.roomId || undefined}
                onChange={(e) => {
                  setRoomId(e.target.value);
                  clearFieldError("roomId");
                }}
              />
            )}
          </div>

          {/* Landlord (Bên A) Legal Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start p-3.5 rounded-xl bg-subtle border border-stone-200">
            <Input
              label="CCCD Chủ nhà (12 số)"
              type="text"
              inputMode="numeric"
              maxLength={12}
              required
              value={landlordCccd}
              error={fieldErrors.landlordCccd || undefined}
              onChange={(e) => {
                setLandlordCccd(e.target.value.replace(/\D/g, "").slice(0, 12));
                clearFieldError("landlordCccd");
              }}
              placeholder="001085019822"
              className="font-mono tabular-nums"
            />
            <Input
              label="Tài khoản nhận tiền"
              type="text"
              required
              value={landlordBank}
              error={fieldErrors.landlordBank || undefined}
              onChange={(e) => {
                setLandlordBank(e.target.value);
                clearFieldError("landlordBank");
              }}
              placeholder="190366889999 - Techcombank"
            />
          </div>

          {/* Tenant Selector */}
          <FormField
            label="Chọn khách thuê (Đã liên hệ / đặt lịch / từng thuê)"
            htmlFor={tenantControlId}
            error={fieldErrors.tenantId || undefined}
            required
          >
            {loadingTenants ? (
              <div className="h-11 sm:h-10 px-3.5 rounded-lg border border-stone-200 bg-subtle flex items-center text-xs sm:text-sm text-ink-muted">
                Đang tải danh sách khách thuê đã tương tác...
              </div>
            ) : tenants.length > 0 ? (
              <Select
                id={tenantControlId}
                leftIcon={<User className="w-4 h-4" aria-hidden="true" />}
                value={tenantId}
                onChange={(e) => handleTenantChange(e.target.value)}
                required
              >
                <option value="">-- Chọn tài khoản khách thuê --</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {(t.fullName || `Khách #${t.id}`).replace(/\s*\([^)]*\)\s*/g, "").trim()} — {t.email}
                    {t.phoneNumber ? ` (${t.phoneNumber})` : ""}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 leading-relaxed">
                Chưa có khách thuê nào từng nhắn tin, đặt lịch xem phòng hoặc ký hợp đồng với bạn. Khi có khách liên hệ hoặc đặt lịch xem phòng, họ sẽ tự động xuất hiện tại đây.
              </div>
            )}
          </FormField>

          <Input
            label="Họ tên khách thuê"
            type="text"
            required
            value={tenantName}
            error={fieldErrors.tenantName || undefined}
            onChange={(e) => {
              setTenantName(e.target.value);
              clearFieldError("tenantName");
            }}
            placeholder="Nguyễn Văn An"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <Input
              label="SĐT khách thuê"
              type="tel"
              required
              value={tenantPhone}
              error={fieldErrors.tenantPhone || undefined}
              onChange={(e) => {
                setTenantPhone(e.target.value.replace(/[^\d\s]/g, ""));
                clearFieldError("tenantPhone");
              }}
              placeholder="0912 345 678"
              className="tabular-nums"
            />
            <Input
              label="CCCD khách thuê (12 số)"
              type="text"
              inputMode="numeric"
              maxLength={12}
              required
              value={tenantCccd}
              error={fieldErrors.tenantCccd || undefined}
              onChange={(e) => {
                setTenantCccd(e.target.value.replace(/\D/g, "").slice(0, 12));
                clearFieldError("tenantCccd");
              }}
              placeholder="036201000182"
              className="font-mono tabular-nums"
            />
          </div>

          {/* Rent, Deposit, Billing Day */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <Input
              label="Giá thuê / tháng"
              type="number"
              min={100000}
              step={100000}
              required
              value={monthlyRent}
              error={fieldErrors.monthlyRent || undefined}
              onChange={(e) => {
                setMonthlyRent(Number(e.target.value));
                clearFieldError("monthlyRent");
              }}
              className="font-semibold tabular-nums"
            />

            <Input
              label="Tiền đặt cọc"
              type="number"
              min={0}
              step={100000}
              required
              value={depositAmount}
              error={fieldErrors.depositAmount || undefined}
              onChange={(e) => {
                setDepositAmount(Number(e.target.value));
                clearFieldError("depositAmount");
              }}
              className="font-semibold tabular-nums"
            />

            <Select
              label="Ngày đóng tiền"
              value={billingDueDay}
              error={fieldErrors.billingDueDay || undefined}
              onChange={(e) => {
                setBillingDueDay(Number(e.target.value));
                clearFieldError("billingDueDay");
              }}
            >
              {[1, 5, 10, 15, 20, 25, 28].map((day) => (
                <option key={day} value={day}>
                  Ngày {day}
                </option>
              ))}
            </Select>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <Input
              label="Ngày bắt đầu thuê"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                clearFieldError("endDate");
              }}
            />
            <Input
              label="Ngày kết thúc hợp đồng"
              type="date"
              required
              value={endDate}
              error={fieldErrors.endDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value);
                clearFieldError("endDate");
              }}
            />
          </div>

          {/* PDF Upload */}
          <FormField label="File PDF đính kèm (tùy chọn)" htmlFor={pdfControlId}>
            {pdfFile ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-primary-50 border border-primary-200 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-primary-900 truncate">{pdfFile.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPdfFile(null)}
                  aria-label="Xóa file PDF đã chọn"
                  title="Xóa file PDF"
                  className="p-1.5 text-primary-700 hover:bg-primary-100 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label
                htmlFor={pdfControlId}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-stone-300 hover:border-primary-500 hover:bg-primary-50/40 cursor-pointer transition-colors text-xs text-ink-secondary font-semibold"
              >
                <FileUp className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Tải lên bản PDF gốc (tự sinh mã SHA-256)</span>
                <input
                  id={pdfControlId}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </FormField>

          {/* Terms */}
          <Textarea
            label="Điều khoản bổ sung"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Right: Live Summary Preview */}
        <div className="lg:col-span-2 flex flex-col justify-between bg-subtle rounded-xl border border-stone-200 p-4 space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-ink-primary font-heading font-bold text-sm">
              <Sparkles className="w-4 h-4 text-primary-700" aria-hidden="true" />
              <span>Tóm tắt hợp đồng điện tử</span>
            </div>

            <div className="bg-surface rounded-xl border border-stone-200 p-3.5 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Phòng</span>
                <span className="font-semibold text-ink-primary text-right">
                  {selectedRoom
                    ? `${selectedRoom.property.name} · P.${selectedRoom.room.roomNumber}`
                    : roomId
                    ? `Room #${roomId}`
                    : "Chưa chọn"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Khách thuê</span>
                <span className="font-semibold text-ink-primary">
                  {tenantName.trim() || `Tenant #${tenantId || "—"}`}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-ink-muted">Thời hạn</span>
                <span className="font-semibold text-ink-primary flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                  {leaseMonths > 0 ? `~${leaseMonths} tháng` : "Không hợp lệ"}
                </span>
              </div>
              <div className="border-t border-stone-200 pt-2.5 flex justify-between items-center gap-2">
                <span className="text-ink-muted">Tiền thuê / tháng</span>
                <span className="font-bold text-primary-700 text-sm tabular-nums whitespace-nowrap shrink-0">
                  {formatVnd(monthlyRent)}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-ink-muted">Tiền đặt cọc</span>
                <span className="font-semibold text-ink-primary tabular-nums whitespace-nowrap shrink-0">
                  {formatVnd(depositAmount)}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-ink-muted">Hạn đóng hàng tháng</span>
                <span className="font-semibold text-ink-primary tabular-nums whitespace-nowrap shrink-0">
                  Ngày {billingDueDay}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-surface border border-stone-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Sau khi tạo hợp đồng</span>
              </div>
              {pdfFile ? (
                <p className="text-xs text-emerald-800 leading-relaxed flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                  <span>
                    Mở ngay <strong>Phòng Ký Hợp Đồng Điện Tử A4</strong> ở trạng thái <strong>Chờ ký OTP</strong>.
                  </span>
                </p>
              ) : (
                <p className="text-xs text-ink-muted leading-relaxed">
                  Lưu ở trạng thái <strong>Bản nháp (DRAFT)</strong> và mở thẳng bản thảo pháp lý A4 để soát &amp; gửi ký.
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-2.5 pt-3 border-t border-stone-200">
            <Button
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={submitting}
              className="flex-1"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              className="flex-1"
            >
              {pdfFile ? "Tạo & Ký OTP" : "Tạo & Xem HĐ"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
