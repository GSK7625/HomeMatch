"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Checkbox } from "@/components/Checkbox";
import { Input } from "@/components/Input";
import { ConfirmDialog } from "@/components/Modal";
import { leasingApi } from "@/lib/leasing-api";
import {
  formatDate,
  formatDateTime,
  formatVnd,
  getDepositMeta,
  isDeletableContractStatus,
  isHandoverStatus,
  isRestorableContractStatus,
} from "@/features/leasing/leasing-helpers";
import { LeasingContractDetailDto } from "@/types";
import { SignaturePad } from "@/features/leasing/SignaturePad";
import { EditDraftModal } from "@/features/leasing/EditDraftModal";
import { cn } from "@/lib/utils";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Fingerprint,
  KeyRound,
  Lock,
  Pencil,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";

interface OtpSignPanelProps {
  detail: LeasingContractDetailDto;
  role: "LANDLORD" | "TENANT";
  onUpdated: () => Promise<void> | void;
}

export function OtpSignPanel({ detail, role, onUpdated }: OtpSignPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isLandlord = role === "LANDLORD";
  const backHref = isLandlord ? "/landlord/contracts" : "/tenant/contracts";
  const mySignedAt = isLandlord ? detail.landlordSignedAt : detail.tenantSignedAt;

  // 6 individual OTP inputs + signature image
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [otpEmailHint, setOtpEmailHint] = useState<string | null>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);

  // Reject / Cancel / Terminate / Handover states
  const [showReasonBox, setShowReasonBox] = useState<"reject" | "cancel" | "terminate" | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [handoverDate, setHandoverDate] = useState(new Date().toISOString().slice(0, 10));

  // Deposit quick form
  const [showDepositForm, setShowDepositForm] = useState(false);
  const [depositType, setDepositType] = useState<"RECEIVED" | "DEDUCTED" | "REFUNDED">("RECEIVED");
  const [depositAmount, setDepositAmount] = useState(String(detail.depositAmount));
  const [depositReason, setDepositReason] = useState("");
  const [depositErrors, setDepositErrors] = useState<{ amount?: string; reason?: string }>({});

  const [busy, setBusy] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    setDepositAmount(String(detail.depositAmount));
  }, [detail.depositAmount]);

  useEffect(() => {
    setShowReasonBox(null);
    setReason("");
    setReasonError(null);
    setShowDepositForm(false);
    setDepositErrors({});
  }, [detail.status]);

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const t = setInterval(() => setOtpCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [otpCountdown]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }
    // Support pasting full 6 digits
    if (clean.length > 1) {
      const next = ["", "", "", "", "", ""];
      clean
        .slice(0, 6)
        .split("")
        .forEach((ch, i) => {
          next[i] = ch;
        });
      setDigits(next);
      inputRefs.current[Math.min(5, clean.length - 1)]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) inputRefs.current[idx + 1]?.focus();
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleRequestOtp = () =>
    run("otp", async () => {
      const res = await leasingApi.requestOtp(detail.id);
      if (res.isSuccess && res.data) {
        setOtpCountdown(300);
        setOtpEmailHint(res.data.maskedEmail);
        showToast(`Đã gửi mã OTP 6 số tới ${res.data.maskedEmail}`, "success");
        inputRefs.current[0]?.focus();
      } else {
        showToast(res.error?.message || "Không thể gửi mã OTP.", "error");
      }
    });

  const handleSign = (e: React.FormEvent) => {
    e.preventDefault();
    const otp = digits.join("");
    if (otp.length !== 6) {
      showToast("Vui lòng nhập đầy đủ 6 chữ số mã OTP.", "error");
      return;
    }
    if (!signatureData) {
      showToast("Vui lòng ký tay hoặc tạo chữ ký tên điện tử trước khi xác nhận.", "error");
      return;
    }
    if (!agreed) {
      showToast("Vui lòng tích xác nhận đồng ý toàn văn hợp đồng.", "error");
      return;
    }
    run("sign", async () => {
      const hash = detail.signedDocumentHash || "";
      const res = await leasingApi.signContract(detail.id, hash, otp, signatureData);
      if (res.isSuccess) {
        showToast("Ký hợp đồng điện tử & lưu chữ ký thành công!", "success");
        setDigits(["", "", "", "", "", ""]);
        setSignatureData(null);
        await onUpdated();
      } else {
        showToast(res.error?.message || "Mã OTP không đúng hoặc đã hết hạn.", "error");
      }
    });
  };

  const handleSendForSignature = () =>
    run("send", async () => {
      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
      const res = await leasingApi.sendForSignature(detail.id, expiresAt);
      if (res.isSuccess) {
        showToast("Đã gửi hợp đồng sang trạng thái Chờ ký OTP!", "success");
        await onUpdated();
      } else {
        showToast(res.error?.message || "Không thể gửi ký hợp đồng.", "error");
      }
    });

  const handleRestore = () =>
    run("restore", async () => {
      const res = await leasingApi.restoreContract(detail.id);
      if (res.isSuccess) {
        showToast(`Đã khôi phục hợp đồng ${detail.contractCode} về Bản nháp!`, "success");
        await onUpdated();
      } else {
        showToast(res.error?.message || "Không thể khôi phục hợp đồng (có thể bị trùng lịch phòng).", "error");
      }
    });

  const confirmDeleteContract = () =>
    run("delete", async () => {
      const res = await leasingApi.deleteContract(detail.id);
      if (res.isSuccess) {
        setDeleteConfirmOpen(false);
        showToast(`Đã xóa vĩnh viễn hợp đồng ${detail.contractCode}!`, "success");
        router.push(backHref);
      } else {
        showToast(res.error?.message || "Không thể xóa hợp đồng này.", "error");
      }
    });

  const handleConfirmHandover = () => {
    if (handoverDate && handoverDate < detail.startDate) {
      showToast("Ngày bàn giao thực tế không thể trước ngày bắt đầu thuê.", "error");
      return;
    }
    run("handover", async () => {
      const res = await leasingApi.confirmHandover(detail.id, handoverDate || undefined);
      if (res.isSuccess) {
        showToast("Đã xác nhận bàn giao phòng & hoàn tất hợp đồng!", "success");
        await onUpdated();
      } else {
        showToast(res.error?.message || "Không thể xác nhận bàn giao.", "error");
      }
    });
  };

  const handleReasonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showReasonBox) return;
    if (!reason.trim()) {
      setReasonError("Vui lòng nhập lý do thực hiện thao tác.");
      return;
    }
    setReasonError(null);
    const action = showReasonBox;
    run(action, async () => {
      const res =
        action === "reject"
          ? await leasingApi.rejectContract(detail.id, reason.trim())
          : action === "cancel"
          ? await leasingApi.cancelContract(detail.id, reason.trim())
          : await leasingApi.terminateContract(detail.id, reason.trim());
      if (res.isSuccess) {
        setReason("");
        setShowReasonBox(null);
        if (action === "cancel" || action === "reject") {
          showToast(
            action === "cancel" ? "Đã hủy hợp đồng thành công!" : "Đã từ chối ký hợp đồng!",
            "success"
          );
          router.push(backHref);
          return;
        }
        showToast("Đã chấm dứt hợp đồng sớm. Vui lòng xác nhận bàn giao phòng.", "success");
        await onUpdated();
      } else {
        showToast(res.error?.message || "Thao tác thất bại.", "error");
      }
    });
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(depositAmount);
    const errors: { amount?: string; reason?: string } = {};

    if (!Number.isFinite(amount) || amount <= 0) {
      errors.amount = "Số tiền phải lớn hơn 0.";
    } else if (depositType === "DEDUCTED" || depositType === "REFUNDED") {
      if (detail.currentDepositBalance <= 0) {
        errors.amount = "Số dư cọc bằng 0 đ, không thể khấu trừ hoặc hoàn cọc.";
      } else if (amount > detail.currentDepositBalance) {
        errors.amount = `Vượt quá số dư cọc đang giữ (${formatVnd(detail.currentDepositBalance)}).`;
      }
    }

    if (depositType === "DEDUCTED" && !depositReason.trim()) {
      errors.reason = "Khấu trừ cọc bắt buộc phải nhập lý do.";
    }

    if (errors.amount || errors.reason) {
      setDepositErrors(errors);
      return;
    }
    setDepositErrors({});
    run("deposit", async () => {
      const res =
        depositType === "RECEIVED"
          ? await leasingApi.recordDepositReceived(detail.id, amount)
          : depositType === "DEDUCTED"
          ? await leasingApi.recordDepositDeduction(detail.id, amount, depositReason.trim())
          : await leasingApi.recordDepositRefund(detail.id, amount, depositReason.trim());
      if (res.isSuccess) {
        showToast("Đã ghi nhận giao dịch tiền cọc vào sổ cái!", "success");
        setDepositReason("");
        setShowDepositForm(false);
        await onUpdated();
      } else {
        showToast(res.error?.message || "Không thể ghi nhận giao dịch cọc.", "error");
      }
    });
  };

  const depositMeta = getDepositMeta(detail.depositStatus);
  const mm = String(Math.floor(otpCountdown / 60)).padStart(2, "0");
  const ss = String(otpCountdown % 60).padStart(2, "0");
  const isTerminalDanger = ["CANCELLED", "REJECTED", "SIGNATURE_EXPIRED"].includes(detail.status);
  const canManageDeposit =
    isLandlord &&
    ["SIGNED", "ACTIVE", "EXPIRED_PENDING_HANDOVER", "HANDOVER_OVERDUE", "TERMINATED"].includes(
      detail.status
    );

  return (
    <div className="space-y-4 print:hidden">
      {/* CARD 1: OTP SIGNING / LIFECYCLE ACTION */}
      <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={isTerminalDanger ? "danger" : "primary"} className="uppercase tracking-wider">
            {detail.status === "PENDING_SIGNATURE"
              ? "Bước cuối: Ký xác thực"
              : detail.status === "DRAFT"
              ? "Bản nháp hợp đồng"
              : detail.status === "SIGNED"
              ? "Đã đủ chữ ký 2 bên"
              : detail.status === "CANCELLED"
              ? "Hợp đồng đã hủy"
              : detail.status === "REJECTED"
              ? "Đã bị từ chối ký"
              : detail.status === "SIGNATURE_EXPIRED"
              ? "Đã quá hạn ký"
              : detail.status === "COMPLETED"
              ? "Đã hoàn tất"
              : "Quản lý hiệu lực"}
          </Badge>
          <Lock className="w-4 h-4 text-primary-700" aria-hidden="true" />
        </div>

        {/* DRAFT -> Send for signature or Cancel */}
        {detail.status === "DRAFT" && isLandlord && (
          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-ink-primary">
              Gửi Ký Hợp Đồng Điện Tử
            </h2>
            <p className="text-xs text-ink-muted leading-relaxed">
              Hợp đồng đang ở dạng nháp. Gửi ký để mở cổng xác thực OTP cho cả Chủ nhà và Người thuê trong 72 giờ.
            </p>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleSendForSignature}
              loading={busy === "send"}
              leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}
            >
              Gửi Ký Hợp Đồng (72h)
            </Button>
            <Button
              variant="outline"
              size="md"
              fullWidth
              onClick={() => setIsEditOpen(true)}
              leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border-primary-200 bg-primary-50/70 hover:bg-primary-100/70 text-primary-700"
            >
              Chỉnh sửa thông tin bản nháp
            </Button>
            <Button
              variant="outline"
              size="md"
              fullWidth
              onClick={() => setShowReasonBox("cancel")}
              leftIcon={<XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border-rose-200 bg-rose-50/60 hover:bg-rose-100/70 text-rose-700 hover:text-rose-800"
            >
              Hủy bản nháp này
            </Button>
            <Button
              variant="outline"
              size="md"
              fullWidth
              onClick={() => setDeleteConfirmOpen(true)}
              loading={busy === "delete"}
              leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border-stone-300 bg-surface hover:border-rose-300 hover:bg-rose-50 text-ink-secondary hover:text-rose-700"
            >
              Xóa vĩnh viễn bản nháp
            </Button>
          </div>
        )}

        {/* DRAFT (Tenant view) */}
        {detail.status === "DRAFT" && !isLandlord && (
          <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs text-ink-secondary space-y-1.5">
            <div className="font-bold text-ink-primary text-sm flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
              <span>Hợp đồng đang ở trạng thái Bản nháp</span>
            </div>
            <p className="leading-relaxed">
              Chủ nhà đang hoàn thiện thông tin bản thảo và sẽ gửi yêu cầu xác thực ký OTP cho bạn khi sẵn sàng.
            </p>
          </div>
        )}

        {/* Terminal states: CANCELLED / REJECTED / SIGNATURE_EXPIRED / COMPLETED */}
        {["CANCELLED", "REJECTED", "SIGNATURE_EXPIRED", "COMPLETED"].includes(detail.status) && (
          <div className="space-y-3">
            <div
              className={cn(
                "p-3.5 rounded-xl border text-xs space-y-1.5",
                detail.status === "COMPLETED"
                  ? "bg-primary-50 border-primary-100 text-primary-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              )}
            >
              <div className="font-bold flex items-center gap-1.5 text-sm">
                {detail.status === "COMPLETED" ? (
                  <CheckCircle2 className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {detail.status === "CANCELLED"
                    ? "Hợp đồng này đã được hủy bỏ"
                    : detail.status === "REJECTED"
                    ? "Hợp đồng đã bị từ chối ký"
                    : detail.status === "SIGNATURE_EXPIRED"
                    ? "Hợp đồng đã hết thời hạn ký OTP"
                    : "Hợp đồng đã hoàn tất & bàn giao phòng"}
                </span>
              </div>
              <p className="text-xs opacity-90 leading-relaxed">
                Hợp đồng đã đóng và không thể thực hiện ký số hay thay đổi trạng thái nữa.
              </p>
            </div>

            <Link
              href={backHref}
              className="w-full min-h-[42px] px-4 rounded-lg bg-ink-primary hover:bg-stone-800 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay lại danh sách hợp đồng</span>
            </Link>

            {isLandlord && isRestorableContractStatus(detail.status) && (
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={handleRestore}
                loading={busy === "restore"}
                leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
              >
                Khôi phục về Bản nháp
              </Button>
            )}

            {isLandlord && isDeletableContractStatus(detail.status) && (
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() => setDeleteConfirmOpen(true)}
                loading={busy === "delete"}
                leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                className="border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                Xóa vĩnh viễn hợp đồng này
              </Button>
            )}
          </div>
        )}

        {/* PENDING_SIGNATURE -> 6-box OTP Signing */}
        {detail.status === "PENDING_SIGNATURE" && !mySignedAt && (
          <form onSubmit={handleSign} noValidate className="space-y-4">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">
                Xác Thực Ký Điện Tử Bằng OTP
              </h2>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                {otpEmailHint
                  ? `Mã OTP 6 chữ số đã được gửi tới ${otpEmailHint}.`
                  : "Bấm gửi mã để nhận OTP 6 chữ số xác thực ký số qua Email đã đăng ký."}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink-secondary">Nhập 6 số xác thực:</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Bảo mật 256-bit
                </span>
              </div>

              {/* 6 OTP Boxes */}
              <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    aria-label={`Chữ số OTP thứ ${i + 1} trên 6`}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(i, e)}
                    placeholder="•"
                    className="h-12 min-w-0 px-0 text-center text-base sm:text-lg font-bold font-mono tabular-nums rounded-xl border border-stone-300 bg-subtle text-ink-primary focus:bg-surface focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20 focus:outline-none transition-all"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <span
                  aria-live="polite"
                  className={cn(
                    "font-semibold flex items-center gap-1 tabular-nums",
                    otpCountdown > 0 ? "text-amber-700" : "text-ink-muted"
                  )}
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {otpCountdown > 0 ? `Hết hạn sau: ${mm}:${ss}` : "Chưa gửi hoặc đã hết hạn"}
                </span>
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={busy === "otp"}
                  className="font-semibold text-primary-700 hover:text-primary-800 hover:underline inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded"
                >
                  <span>{busy === "otp" ? "Đang gửi..." : otpEmailHint ? "Gửi lại mã OTP" : "Gửi mã OTP"}</span>
                </button>
              </div>
            </div>

            <SignaturePad onChange={setSignatureData} />

            <div className="p-3 rounded-xl bg-subtle border border-stone-200">
              <Checkbox
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                label={
                  <span className="text-xs font-normal text-ink-secondary leading-relaxed block">
                    Tôi đã đọc kỹ toàn văn hợp đồng, hiểu rõ các điều khoản về giá, biểu phí điện nước và đồng ý ký kết
                    hợp đồng điện tử có giá trị ràng buộc tương đương văn bản giấy.
                  </span>
                }
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={busy === "sign"}
              leftIcon={<Fingerprint className="w-4 h-4" aria-hidden="true" />}
            >
              Ký Hợp Đồng Bằng OTP
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => setShowReasonBox(isLandlord ? "cancel" : "reject")}
              leftIcon={<XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            >
              {isLandlord ? "Hủy hợp đồng này" : "Từ chối ký hợp đồng"}
            </Button>
          </form>
        )}

        {/* Already signed by current party, waiting for other */}
        {detail.status === "PENDING_SIGNATURE" && mySignedAt && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Bạn đã hoàn tất ký số điện tử</span>
            </div>
            <p className="text-xs leading-relaxed tabular-nums">
              Thời gian ký: {formatDateTime(mySignedAt)}. Hệ thống đang chờ bên còn lại xác nhận OTP.
            </p>
          </div>
        )}

        {/* SIGNED -> Auto activate message */}
        {detail.status === "SIGNED" && (
          <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100 text-xs text-primary-900 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-sm text-primary-900">
              <CheckCircle2 className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
              <span>Hai bên đã hoàn tất ký hợp đồng điện tử</span>
            </div>
            <p className="text-xs text-primary-800 leading-relaxed tabular-nums">
              Hợp đồng đã có chữ ký số xác thực của cả hai bên. Hệ thống sẽ{" "}
              <strong>tự động kích hoạt (ACTIVE)</strong> khi đến ngày bắt đầu thuê ({formatDate(detail.startDate)}).
            </p>
            {isLandlord && (
              <p className="text-xs text-primary-700 pt-1.5 border-t border-primary-100">
                * Chủ nhà vui lòng theo dõi và cập nhật giao dịch tiền cọc tại mục Sổ Cái Tiền Cọc bên dưới nếu có phát sinh.
              </p>
            )}
          </div>
        )}

        {/* ACTIVE -> Terminate early */}
        {detail.status === "ACTIVE" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>Hợp đồng đang có hiệu lực pháp lý đầy đủ.</span>
            </div>
            {isLandlord && (
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() => setShowReasonBox("terminate")}
                leftIcon={<Ban className="w-3.5 h-3.5" aria-hidden="true" />}
                className="border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                Chấm dứt hợp đồng trước hạn
              </Button>
            )}
          </div>
        )}

        {/* HANDOVER -> Confirm Handover */}
        {isHandoverStatus(detail.status) && isLandlord && (
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-bold text-ink-primary flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-primary-700" aria-hidden="true" />
              <span>Xác Nhận Bàn Giao Phòng</span>
            </h2>
            <Input
              type="date"
              label="Ngày bàn giao thực tế"
              min={detail.startDate}
              value={handoverDate}
              onChange={(e) => setHandoverDate(e.target.value)}
            />
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={handleConfirmHandover}
              loading={busy === "handover"}
            >
              Xác nhận trả phòng &amp; Hoàn tất
            </Button>
          </div>
        )}

        {/* Inline Reason Box (Reject / Cancel / Terminate) */}
        {showReasonBox && (
          <form onSubmit={handleReasonSubmit} noValidate className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
            <div className="text-xs font-bold text-rose-900">
              {showReasonBox === "reject"
                ? "Lý do từ chối ký hợp đồng"
                : showReasonBox === "cancel"
                ? "Lý do hủy hợp đồng"
                : "Lý do chấm dứt trước hạn"}
            </div>
            <Input
              type="text"
              required
              aria-label="Lý do thực hiện thao tác"
              placeholder="Nhập lý do cụ thể..."
              value={reason}
              error={reasonError || undefined}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowReasonBox(null);
                  setReasonError(null);
                }}
                className="flex-1"
              >
                Đóng
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                loading={busy === showReasonBox}
                className="flex-1"
              >
                Xác nhận
              </Button>
            </div>
          </form>
        )}

        <div className="pt-3 border-t border-stone-200 flex items-start gap-2 text-xs text-ink-muted leading-relaxed">
          <KeyRound className="w-3.5 h-3.5 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
          <span>Chữ ký số lưu kèm dấu thời gian (Timestamp) và mã băm SHA-256 chống giả mạo trên HomeMatch.</span>
        </div>
      </div>

      {/* CARD 2: SAFE DEPOSIT LEDGER */}
      <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-ink-primary font-heading">
            <Wallet className="w-4 h-4 text-primary-700" aria-hidden="true" />
            <span>Sổ Cái Tiền Cọc An Toàn</span>
          </div>
          {canManageDeposit && (
            <button
              type="button"
              onClick={() => {
                setShowDepositForm((v) => !v);
                setDepositErrors({});
              }}
              className="text-xs font-semibold text-primary-700 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded"
            >
              {showDepositForm ? "Đóng" : "+ Ghi giao dịch"}
            </button>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-ink-muted">Tiền cọc thỏa thuận:</span>
            <strong className="text-ink-primary text-sm tabular-nums">{formatVnd(detail.depositAmount)}</strong>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-ink-muted">Trạng thái quỹ cọc:</span>
            <Badge variant={depositMeta.badgeVariant || "neutral"}>
              {depositMeta.label}
            </Badge>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-ink-muted">Số dư đang giữ:</span>
            <strong className="text-emerald-700 text-sm tabular-nums">
              {formatVnd(detail.currentDepositBalance)}
            </strong>
          </div>
        </div>

        {/* Quick Deposit Transaction Form (Landlord only on active/signed/handover contracts) */}
        {canManageDeposit && showDepositForm && (
          <form onSubmit={handleDepositSubmit} noValidate className="p-3.5 rounded-xl bg-subtle border border-stone-200 space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Loại giao dịch tiền cọc">
              {[
                { key: "RECEIVED" as const, label: "Thu cọc" },
                { key: "DEDUCTED" as const, label: "Khấu trừ" },
                { key: "REFUNDED" as const, label: "Hoàn cọc" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={depositType === t.key}
                  onClick={() => {
                    setDepositType(t.key);
                    setDepositErrors({});
                  }}
                  className={cn(
                    "py-2 px-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap truncate cursor-pointer",
                    depositType === t.key
                      ? "bg-ink-primary text-white border-ink-primary"
                      : "bg-surface text-ink-secondary border-stone-200 hover:bg-canvas"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Input
              type="number"
              aria-label="Số tiền giao dịch (VNĐ)"
              min={1000}
              step={50000}
              required
              value={depositAmount}
              error={depositErrors.amount}
              onChange={(e) => {
                setDepositAmount(e.target.value);
                if (depositErrors.amount) setDepositErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              placeholder="Số tiền (VNĐ)"
              className="tabular-nums font-semibold"
            />
            <Input
              type="text"
              aria-label="Lý do hoặc ghi chú giao dịch tiền cọc"
              required={depositType === "DEDUCTED"}
              value={depositReason}
              error={depositErrors.reason}
              onChange={(e) => {
                setDepositReason(e.target.value);
                if (depositErrors.reason) setDepositErrors((prev) => ({ ...prev, reason: undefined }));
              }}
              placeholder={depositType === "DEDUCTED" ? "Lý do khấu trừ (bắt buộc)..." : "Ghi chú (tùy chọn)..."}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={busy === "deposit"}
            >
              Lưu giao dịch cọc
            </Button>
          </form>
        )}

        {/* Recent Deposit Transactions */}
        {detail.depositTransactions.length > 0 && (
          <div className="pt-2.5 border-t border-stone-200 space-y-2 max-h-48 overflow-y-auto">
            {detail.depositTransactions.map((tx) => {
              const isIn = tx.transactionType === "RECEIVED";
              return (
                <div key={tx.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isIn ? (
                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate text-ink-secondary font-medium">
                      {tx.reason || (isIn ? "Thu tiền cọc" : tx.transactionType === "DEDUCTED" ? "Khấu trừ" : "Hoàn cọc")}
                    </span>
                  </div>
                  <span className={cn("font-semibold shrink-0 tabular-nums", isIn ? "text-emerald-700" : "text-rose-700")}>
                    {isIn ? "+" : "-"}
                    {formatVnd(tx.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900 leading-relaxed flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
          <span>Mọi biến động tiền cọc được lưu vết bất biến và đối soát minh bạch giữa Chủ nhà và Người thuê.</span>
        </div>
      </div>

      {isLandlord && detail.status === "DRAFT" && (
        <EditDraftModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          detail={detail}
          onSaved={onUpdated}
        />
      )}

      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => {
          if (busy !== "delete") setDeleteConfirmOpen(false);
        }}
        onConfirm={confirmDeleteContract}
        title="Xác nhận xóa hợp đồng"
        description={`Bạn có chắc chắn muốn xóa vĩnh viễn hợp đồng ${detail.contractCode}? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Giữ lại"
        variant="danger"
        loading={busy === "delete"}
      />
    </div>
  );
}
