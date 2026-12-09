import {
  getStoredToken,
  listingsApi,
  parseListingNumericId,
} from "@/lib/api-client";
import type { PublicListingDetailDto } from "@/types";

let cachedItems: PublicListingDetailDto[] = [];
let hasSynced = false;
let syncPromise: Promise<PublicListingDetailDto[]> | null = null;
let mutating = false;

function emitUpdated(): void {
  if (typeof window === "undefined") return;
  const ids = cachedItems.map((item) => String(item.id));
  window.dispatchEvent(new CustomEvent("homematch:compare-updated", { detail: { ids } }));
}

export const compareSelection = {
  getIds: (): string[] => cachedItems.map((item) => String(item.id)),

  getItems: (): PublicListingDetailDto[] => cachedItems,

  syncFromServer: async (): Promise<PublicListingDetailDto[]> => {
    if (typeof window === "undefined" || !getStoredToken()) {
      cachedItems = [];
      hasSynced = false;
      emitUpdated();
      return [];
    }

    if (syncPromise) return syncPromise;

    syncPromise = (async () => {
      try {
        const res = await listingsApi.getComparisons();
        if (res.isSuccess && Array.isArray(res.data)) {
          cachedItems = res.data;
          hasSynced = true;
          emitUpdated();
          return cachedItems;
        }
        return cachedItems;
      } catch {
        return cachedItems;
      } finally {
        syncPromise = null;
      }
    })();

    return syncPromise;
  },

  add: async (listingId: string | number): Promise<{ success: boolean; message: string }> => {
    const numericId = parseListingNumericId(listingId);
    if (numericId <= 0) {
      return { success: false, message: "Tin đăng này không hợp lệ để so sánh." };
    }
    if (!getStoredToken()) {
      return { success: false, message: "Vui lòng đăng nhập để so sánh phòng." };
    }
    if (hasSynced && cachedItems.some((item) => item.id === numericId)) {
      return { success: false, message: "Phòng này đã có trong danh sách so sánh!" };
    }
    if (hasSynced && cachedItems.length >= 3) {
      return { success: false, message: "Chỉ được so sánh tối đa 3 phòng cùng lúc theo quy định!" };
    }
    if (mutating) {
      return { success: false, message: "Đang đồng bộ danh sách so sánh, vui lòng thử lại." };
    }

    mutating = true;
    try {
      const res = await listingsApi.addComparison(numericId);
      if (res.isSuccess && Array.isArray(res.data)) {
        cachedItems = res.data;
        hasSynced = true;
        emitUpdated();
        return { success: true, message: "Đã thêm vào danh sách so sánh." };
      }
      return {
        success: false,
        message: res.error?.message || "Không thể thêm phòng vào danh sách so sánh.",
      };
    } catch {
      return { success: false, message: "Lỗi kết nối máy chủ khi lưu danh sách so sánh." };
    } finally {
      mutating = false;
    }
  },

  remove: async (listingId: string | number): Promise<{ success: boolean; message?: string }> => {
    const numericId = parseListingNumericId(listingId);
    if (numericId <= 0 || !getStoredToken()) {
      return { success: false, message: "Không thể xóa phòng khỏi danh sách so sánh." };
    }
    if (mutating) {
      return { success: false, message: "Đang đồng bộ danh sách so sánh, vui lòng thử lại." };
    }

    mutating = true;
    try {
      const res = await listingsApi.removeComparison(numericId);
      if (res.isSuccess) {
        cachedItems = cachedItems.filter((item) => item.id !== numericId);
        hasSynced = true;
        emitUpdated();
        return { success: true };
      }
      return {
        success: false,
        message: res.error?.message || "Không thể bỏ phòng khỏi danh sách so sánh.",
      };
    } catch {
      return { success: false, message: "Lỗi kết nối máy chủ khi cập nhật danh sách so sánh." };
    } finally {
      mutating = false;
    }
  },

  clear: async (): Promise<boolean> => {
    if (!getStoredToken()) {
      compareSelection.resetLocal();
      return true;
    }
    if (mutating) return false;

    mutating = true;
    try {
      const res = await listingsApi.clearComparisons();
      if (res.isSuccess) {
        cachedItems = [];
        hasSynced = true;
        emitUpdated();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      mutating = false;
    }
  },

  resetLocal: (): void => {
    cachedItems = [];
    hasSynced = false;
    syncPromise = null;
    emitUpdated();
  },
};
