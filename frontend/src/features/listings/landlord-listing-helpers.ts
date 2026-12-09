import { ListingSummaryDto } from "@/types";

export type LandlordListingBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "primary";

export interface LandlordListingStatusMeta {
  label: string;
  badgeVariant: LandlordListingBadgeVariant;
  dotClass: string;
}

export const FALLBACK_COVER_IMAGE =
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80";

const STATUS_ALIASES: Record<string, string> = {
  PUBLISHED: "PUBLISHED",
  PENDING_APPROVAL: "PENDING_APPROVAL",
  PENDINGAPPROVAL: "PENDING_APPROVAL",
  DRAFT: "DRAFT",
  HIDDEN: "HIDDEN",
  REJECTED: "REJECTED",
  BANNED: "BANNED",
  EXPIRED: "EXPIRED",
};

export function normalizeListingStatus(status?: string | null): string {
  const key = (status || "").trim().toUpperCase();
  return STATUS_ALIASES[key] || key || "DRAFT";
}

const STATUS_META_MAP: Record<string, LandlordListingStatusMeta> = {
  PUBLISHED: {
    label: "Đang công khai",
    badgeVariant: "success",
    dotClass: "bg-emerald-600",
  },
  PENDING_APPROVAL: {
    label: "Chờ Admin duyệt",
    badgeVariant: "warning",
    dotClass: "bg-amber-600",
  },
  DRAFT: {
    label: "Bản nháp",
    badgeVariant: "neutral",
    dotClass: "bg-stone-500",
  },
  HIDDEN: {
    label: "Đã ẩn tin",
    badgeVariant: "danger",
    dotClass: "bg-rose-600",
  },
  REJECTED: {
    label: "Bị từ chối",
    badgeVariant: "danger",
    dotClass: "bg-rose-600",
  },
  BANNED: {
    label: "Bị khóa",
    badgeVariant: "neutral",
    dotClass: "bg-stone-700",
  },
  EXPIRED: {
    label: "Hết hạn",
    badgeVariant: "warning",
    dotClass: "bg-amber-600",
  },
};

export function getLandlordListingStatusMeta(status?: string | null): LandlordListingStatusMeta {
  const normalized = normalizeListingStatus(status);
  return (
    STATUS_META_MAP[normalized] ?? {
      label: status || "Không rõ",
      badgeVariant: "neutral",
      dotClass: "bg-stone-500",
    }
  );
}

export const LANDLORD_LISTING_FILTER_TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "PUBLISHED", label: "Đang công khai" },
  { key: "PENDING_APPROVAL", label: "Chờ duyệt" },
  { key: "DRAFT", label: "Bản nháp" },
  { key: "HIDDEN", label: "Đã ẩn" },
  { key: "REJECTED", label: "Bị từ chối" },
];

export function formatListingAddress(
  item: Pick<ListingSummaryDto, "addressDetail" | "districtName" | "provinceName">
): string {
  return [item.addressDetail, item.districtName, item.provinceName]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .filter(
      (part, idx, arr) =>
        arr.findIndex((existing) => existing.toLowerCase() === part.toLowerCase()) === idx
    )
    .join(", ");
}

export function formatListingPrice(price: number): string {
  return `${Math.round(price || 0).toLocaleString("vi-VN")} đ/tháng`;
}
