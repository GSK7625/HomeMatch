"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import { useToast } from "@/components/Toast";
import { leasingApi } from "@/lib/leasing-api";
import {
  parseContractSnapshot,
  serializeContractSnapshot,
} from "@/features/leasing/contract-snapshot";
import { LeasingContractDetailDto } from "@/types";
import { Info, Save } from "lucide-react";

const isValidVnPhone = (phone: string) => /^0\d{9,10}$/.test(phone.replace(/\s+/g, ""));

interface EditDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  detail: LeasingContractDetailDto;
  onSaved: () => Promise<void> | void;
}

export function EditDraftModal({ isOpen, onClose, detail, onSaved }: EditDraftModalProps) {
  const { showToast } = useToast();

  const [startDate, setStartDate] = useState(detail.startDate);
  const [endDate, setEndDate] = useState(detail.endDate);
  const [monthlyRent, setMonthlyRent] = useState(detail.monthlyRent);
  const [depositAmount, setDepositAmount] = useState(detail.depositAmount);
  const [billingDueDay, setBillingDueDay] = useState(detail.billingDueDay);

  const [landlordCccd, setLandlordCccd] = useState("");
  const [landlordBank, setLandlordBank] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [tenantCccd, setTenantCccd] = useState("");
  const [terms, setTerms] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) =>
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setFieldErrors({});
    const snap = parseContractSnapshot(detail.documentSnapshot);
    setStartDate(detail.startDate);
    setEndDate(detail.endDate);
    setMonthlyRent(detail.monthlyRent);
    setDepositAmount(detail.depositAmount);
    setBillingDueDay(detail.billingDueDay);
    setLandlordCccd(snap.landlord?.cccd || "");
    setLandlordBank(snap.landlord?.bankAccount || "");
    setTenantName(snap.tenant?.fullName || "");
    setTenantPhone(snap.tenant?.phone || "");
    setTenantCccd(snap.tenant?.cccd || "");
    setTerms(snap.terms || "");
  }, [isOpen, detail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const errors: Record<string, string> = {};
    if (!/^\d{12}$/.test(landlordCccd.trim())) {
      errors.landlordCccd = "Nhập đúng 12 chữ số CCCD.";
    }
    if (!landlordBank.trim()) {
      errors.landlordBank = "Vui lòng nhập tài khoản nhận tiền.";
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
    if (!startDate || !endDate || startDate >= endDate) {
      errors.endDate = "Ngày kết thúc phải sau ngày bắt đầu.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const existing = parseContractSnapshot(detail.documentSnapshot);
    const updatedSnapshot = serializeContractSnapshot({
      ...existing,
      landlord: {
        ...existing.landlord,
        cccd: landlordCccd.trim() || undefined,
        bankAccount: landlordBank.trim() || undefined,
      },
      tenant: {
        ...existing.tenant,
        fullName: tenantName.trim() || existing.tenant?.fullName,
        phone: tenantPhone.trim() || existing.tenant?.phone,
        cccd: tenantCccd.trim() || undefined,
      },
      terms: terms.trim() || undefined,
    });

    setSubmitting(true);
    try {
      const res = await leasingApi.updateDraft(detail.id, {
        startDate,
        endDate,
        monthlyRent: Number(monthlyRent),
        depositAmount: Number(depositAmount),
        billingDueDay: Number(billingDueDay),
        documentSnapshot: updatedSnapshot,
      });

      if (!res.isSuccess) {
        const detailErr = res.error?.details?.[0]?.message;
        setErrorMsg(detailErr || res.error?.message || "Không thể cập nhật bản nháp.");
        return;
      }

      showToast(`Đã cập nhật bản nháp ${detail.contractCode}!`, "success");
      await onSaved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Chỉnh Sửa Bản Nháp #${detail.contractCode}`}
      description="Chỉ cho phép sửa khi hợp đồng ở trạng thái Nháp (chưa gửi ký OTP)"
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-start gap-2"
          >
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
          <Input
            label="Giá thuê / tháng (VNĐ)"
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
            label="Tiền đặt cọc (VNĐ)"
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
            onChange={(e) => setBillingDueDay(Number(e.target.value))}
          >
            {[1, 5, 10, 15, 20, 25, 28].map((day) => (
              <option key={day} value={day}>
                Ngày {day}
              </option>
            ))}
          </Select>
        </div>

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

        <Textarea
          label="Điều khoản bổ sung"
          rows={3}
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
        />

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
            leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
            className="flex-1"
          >
            Lưu thay đổi bản nháp
          </Button>
        </div>
      </form>
    </Modal>
  );
}
