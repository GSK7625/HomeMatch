import { LeasingContractStatus, LeasingDepositStatus } from "@/types";

export type LeasingBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "primary";

export interface StatusMeta {
  label: string;
  dotClass: string;
  badgeVariant: LeasingBadgeVariant;
  step: number; // 0..4 for lifecycle stepper, -1 for aborted
}

export const CONTRACT_STATUS_META: Record<string, StatusMeta> = {
  DRAFT: {
    label: "Bản nháp",
    dotClass: "bg-stone-500",
    badgeVariant: "neutral",
    step: 0,
  },
  PENDING_SIGNATURE: {
    label: "Chờ ký OTP",
    dotClass: "bg-amber-600",
    badgeVariant: "warning",
    step: 1,
  },
  SIGNED: {
    label: "Đã ký 2 bên",
    dotClass: "bg-primary-600",
    badgeVariant: "primary",
    step: 2,
  },
  ACTIVE: {
    label: "Đang hiệu lực",
    dotClass: "bg-emerald-600",
    badgeVariant: "success",
    step: 3,
  },
  EXPIRED_PENDING_HANDOVER: {
    label: "Hết hạn · Chờ bàn giao",
    dotClass: "bg-amber-600",
    badgeVariant: "warning",
    step: 3,
  },
  HANDOVER_OVERDUE: {
    label: "Quá hạn bàn giao",
    dotClass: "bg-rose-600",
    badgeVariant: "danger",
    step: 3,
  },
  TERMINATED: {
    label: "Chấm dứt · Chờ bàn giao",
    dotClass: "bg-rose-600",
    badgeVariant: "danger",
    step: 3,
  },
  COMPLETED: {
    label: "Đã hoàn tất",
    dotClass: "bg-primary-600",
    badgeVariant: "primary",
    step: 4,
  },
  REJECTED: {
    label: "Bị từ chối",
    dotClass: "bg-rose-600",
    badgeVariant: "danger",
    step: -1,
  },
  SIGNATURE_EXPIRED: {
    label: "Quá hạn ký",
    dotClass: "bg-stone-500",
    badgeVariant: "neutral",
    step: -1,
  },
  CANCELLED: {
    label: "Đã hủy",
    dotClass: "bg-stone-400",
    badgeVariant: "neutral",
    step: -1,
  },
};

export const DEPOSIT_STATUS_META: Record<
  string,
  { label: string; badgeVariant: LeasingBadgeVariant }
> = {
  PENDING: {
    label: "Chưa thu cọc",
    badgeVariant: "warning",
  },
  PAID: {
    label: "Đã thu cọc",
    badgeVariant: "success",
  },
  REFUNDED: {
    label: "Đã hoàn cọc",
    badgeVariant: "info",
  },
  FORFEITED: {
    label: "Đã khấu trừ hết",
    badgeVariant: "danger",
  },
};

export const STATUS_FILTER_TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "DRAFT", label: "Bản nháp" },
  { key: "PENDING_SIGNATURE", label: "Chờ ký OTP" },
  { key: "SIGNED", label: "Đã ký" },
  { key: "ACTIVE", label: "Đang hiệu lực" },
  { key: "EXPIRING", label: "Sắp hết hạn" },
  { key: "HANDOVER", label: "Chờ bàn giao" },
  { key: "COMPLETED", label: "Hoàn tất" },
  { key: "CANCELLED", label: "Đã hủy" },
];

export const LIFECYCLE_STEPS = ["Nháp", "Chờ ký OTP", "Đã ký", "Hiệu lực", "Hoàn tất"];

export function getStatusMeta(status: LeasingContractStatus): StatusMeta {
  return (
    CONTRACT_STATUS_META[status] ?? {
      label: status,
      dotClass: "bg-stone-500",
      badgeVariant: "neutral",
      step: 0,
    }
  );
}

export function getDepositMeta(status: LeasingDepositStatus) {
  return (
    DEPOSIT_STATUS_META[status] ?? {
      label: status,
      badgeVariant: "neutral" as LeasingBadgeVariant,
    }
  );
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")} đ`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("vi-VN");
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getDaysRemaining(endDateStr: string): number {
  const end = new Date(endDateStr);
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function isHandoverStatus(status: LeasingContractStatus): boolean {
  return (
    status === "EXPIRED_PENDING_HANDOVER" ||
    status === "HANDOVER_OVERDUE" ||
    status === "TERMINATED"
  );
}

export function isDeletableContractStatus(status: LeasingContractStatus): boolean {
  return (
    status === "DRAFT" ||
    status === "CANCELLED" ||
    status === "REJECTED" ||
    status === "SIGNATURE_EXPIRED"
  );
}

export function isRestorableContractStatus(status: LeasingContractStatus): boolean {
  return status === "CANCELLED" || status === "REJECTED" || status === "SIGNATURE_EXPIRED";
}
