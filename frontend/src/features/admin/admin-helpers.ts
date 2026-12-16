import { formatFriendlyNetworkError } from "@/lib/utils";

export type AdminTab = "listings" | "users" | "reports" | "catalogs";
export type AdminPeriod = "all" | "today" | "week" | "month" | "year";

export function formatFriendlyAdminError(
  raw?: string | null,
  fallback = "Không thể tải dữ liệu từ máy chủ. Vui lòng thử lại."
): string {
  return formatFriendlyNetworkError(
    raw,
    fallback,
    "Không thể kết nối đến máy chủ quản trị. Vui lòng kiểm tra kết nối mạng hoặc thử lại."
  );
}

export function getListingStatusMeta(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "neutral";
  dotClass: string;
} {
  const norm = (status || "").toUpperCase();
  if (norm === "PUBLISHED") {
    return { label: "Đã duyệt công khai", variant: "success", dotClass: "bg-emerald-500" };
  }
  if (norm === "PENDING_APPROVAL") {
    return { label: "Chờ phê duyệt", variant: "warning", dotClass: "bg-amber-500" };
  }
  if (norm === "DRAFT") {
    return { label: "Bản nháp", variant: "neutral", dotClass: "bg-stone-400" };
  }
  if (norm === "REJECTED") {
    return { label: "Đã từ chối", variant: "danger", dotClass: "bg-rose-500" };
  }
  if (norm === "EXPIRED") {
    return { label: "Hết hạn", variant: "neutral", dotClass: "bg-stone-500" };
  }
  return {
    label: norm === "HIDDEN" ? "Đã ẩn" : norm === "BANNED" ? "Đã khóa" : "Chưa xác định",
    variant: "danger",
    dotClass: "bg-rose-500",
  };
}

export function getUserRoleMeta(role: string): {
  label: string;
  variant: "primary" | "warning" | "danger" | "info";
} {
  if (role === "Landlord") {
    return { label: "Chủ nhà", variant: "warning" };
  }
  if (role === "Admin") {
    return { label: "Admin", variant: "danger" };
  }
  return { label: "Khách thuê", variant: "primary" };
}

export function getReportStatusMeta(status: string): {
  label: string;
  variant: "warning" | "danger" | "neutral";
} {
  if (status === "PENDING") {
    return { label: "Chờ xử lý", variant: "warning" };
  }
  if (status === "RESOLVED") {
    return { label: "Đã xác nhận vi phạm", variant: "danger" };
  }
  return { label: "Đã bác bỏ", variant: "neutral" };
}
