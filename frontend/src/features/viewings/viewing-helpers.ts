import { BackendViewingStatus } from "@/types";

export type ViewingBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "primary";

export interface ViewingStatusMeta {
  label: string;
  badgeVariant: ViewingBadgeVariant;
  dotClass: string;
}

const LANDLORD_STATUS_META: Record<BackendViewingStatus, ViewingStatusMeta> = {
  PENDING: {
    label: "Chờ bạn duyệt",
    badgeVariant: "warning",
    dotClass: "bg-amber-600",
  },
  CONFIRMED: {
    label: "Đã duyệt lịch",
    badgeVariant: "success",
    dotClass: "bg-emerald-600",
  },
  COMPLETED: {
    label: "Đã hoàn thành",
    badgeVariant: "primary",
    dotClass: "bg-primary-600",
  },
  CANCELLED: {
    label: "Đã hủy",
    badgeVariant: "neutral",
    dotClass: "bg-stone-400",
  },
};

const TENANT_STATUS_META: Record<BackendViewingStatus, ViewingStatusMeta> = {
  PENDING: {
    label: "Chờ chủ nhà xác nhận",
    badgeVariant: "warning",
    dotClass: "bg-amber-600",
  },
  CONFIRMED: {
    label: "Đã xác nhận lịch hẹn",
    badgeVariant: "success",
    dotClass: "bg-emerald-600",
  },
  COMPLETED: {
    label: "Đã hoàn thành xem phòng",
    badgeVariant: "primary",
    dotClass: "bg-primary-600",
  },
  CANCELLED: {
    label: "Đã hủy lịch hẹn",
    badgeVariant: "danger",
    dotClass: "bg-rose-600",
  },
};

export function getViewingStatusMeta(
  status: BackendViewingStatus | string,
  role: "LANDLORD" | "TENANT"
): ViewingStatusMeta {
  const table = role === "LANDLORD" ? LANDLORD_STATUS_META : TENANT_STATUS_META;
  return (
    table[status as BackendViewingStatus] ?? {
      label: status,
      badgeVariant: "neutral",
      dotClass: "bg-stone-400",
    }
  );
}

export const QUICK_CANCEL_REASONS = [
  "Bận việc đột xuất",
  "Phòng đã có khách cọc giữ chỗ",
  "Xin đổi sang khung giờ khác",
];

const timeFormatter = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
});

const shortDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const longDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const createdDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatViewingTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : timeFormatter.format(d);
}

export function formatViewingDate(iso: string, style: "short" | "long" = "short"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return style === "long" ? longDateFormatter.format(d) : shortDateFormatter.format(d);
}

export function formatViewingCreatedDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : createdDateFormatter.format(d);
}

export function formatViewingDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : dateTimeFormatter.format(d);
}

export function formatViewingPrice(price: number): string {
  return `${Math.round(price || 0).toLocaleString("vi-VN")} đ/tháng`;
}
