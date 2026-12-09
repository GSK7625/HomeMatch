"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { PropertyListing } from "@/types";
import { compareSelection } from "@/lib/compare-selection";
import { listingsApi, parseListingNumericId, getStoredToken } from "@/lib/api-client";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import {
  Heart,
  Scale,
  MapPin,
  Maximize2,
  Zap,
  Droplet,
  Star,
  ShieldCheck,
  Flame,
  Building2,
  ArrowRight,
} from "lucide-react";
import { cn, getListingDetailPath } from "@/lib/utils";

export interface ListingCardProps {
  listing: PropertyListing;
  variant?: "grid" | "list";
  onFavoriteChange?: () => void;
  isFavorite?: boolean;
}

/**
 * Editorial listing card using stretched-link navigation so action buttons stay detached and accessible.
 */
export const ListingCard = React.memo(function ListingCard({
  listing,
  onFavoriteChange,
  isFavorite: isFavoriteProp,
  variant = "grid",
}: ListingCardProps) {
  const { user, role, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [isFav, setIsFav] = useState(() => Boolean(isFavoriteProp));
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCompared, setIsCompared] = useState(false);
  const [isComparing, setIsComparing] = useState(false);

  const isList = variant === "list";
  const detailHref = getListingDetailPath(listing.id, listing.slug);

  useEffect(() => {
    const numericId = parseListingNumericId(listing.id);
    if (numericId <= 0) {
      setIsCompared(false);
      return;
    }
    const targetId = String(numericId);
    const syncCompare = () => {
      if (typeof compareSelection.getIds === "function") {
        setIsCompared(compareSelection.getIds().includes(targetId));
      }
    };
    syncCompare();
    const handleCompareUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ ids?: string[] }>;
      if (Array.isArray(customEvent.detail?.ids)) {
        setIsCompared(customEvent.detail.ids.includes(targetId));
      } else {
        syncCompare();
      }
    };
    window.addEventListener("homematch:compare-updated", handleCompareUpdated);
    return () => {
      window.removeEventListener("homematch:compare-updated", handleCompareUpdated);
    };
  }, [listing.id]);

  useEffect(() => {
    if (typeof isFavoriteProp === "boolean") {
      setIsFav(isFavoriteProp);
    } else if (role !== "Tenant") {
      setIsFav(false);
    }
  }, [isFavoriteProp, listing.id, role]);

  useEffect(() => {
    const handleFavUpdated = (e: Event) => {
      if (role !== "Tenant") {
        setIsFav(false);
        return;
      }
      const customEvent = e as CustomEvent<{ id?: string; isFavorite?: boolean; ids?: string[] }>;
      if (
        customEvent.detail?.id === listing.id &&
        typeof customEvent.detail?.isFavorite === "boolean"
      ) {
        setIsFav(customEvent.detail.isFavorite);
      } else if (Array.isArray(customEvent.detail?.ids)) {
        setIsFav(customEvent.detail.ids.includes(listing.id));
      }
    };
    window.addEventListener("homematch:favorites-updated", handleFavUpdated);
    return () => {
      window.removeEventListener("homematch:favorites-updated", handleFavUpdated);
    };
  }, [listing.id, role]);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSyncing) return;

    const token = getStoredToken();
    if (!token || !user) {
      showToast("Vui lòng đăng nhập tài khoản Người thuê để lưu tin yêu thích.", "info");
      return;
    }
    if (role !== "Tenant") {
      showToast("Chỉ tài khoản Người thuê mới có thể lưu tin yêu thích.", "error");
      return;
    }

    const numericId = parseListingNumericId(listing.id);
    if (numericId <= 0) {
      showToast("Tin đăng không hợp lệ.", "error");
      return;
    }

    const previousState = isFav;
    const nextState = !previousState;

    setIsFav(nextState);
    setIsSyncing(true);

    try {
      const res = await listingsApi.toggleSaveListing(numericId);
      if (res.isSuccess && typeof res.data === "boolean") {
        const serverState = res.data;
        setIsFav(serverState);
        window.dispatchEvent(
          new CustomEvent("homematch:favorites-updated", {
            detail: { id: listing.id, isFavorite: serverState },
          })
        );
        showToast(
          serverState
            ? "Đã lưu vào danh sách phòng yêu thích!"
            : "Đã xóa khỏi danh sách yêu thích",
          serverState ? "success" : "info"
        );
        if (onFavoriteChange) onFavoriteChange();
      } else {
        setIsFav(previousState);
        const errorMsg =
          res.error?.message || "Không thể đồng bộ trạng thái yêu thích với máy chủ";
        showToast(errorMsg, "error");
      }
    } catch (err) {
      console.warn("Could not sync favorite to backend", err);
      setIsFav(previousState);
      showToast("Lỗi kết nối máy chủ khi lưu tin", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCompareClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (authLoading || isComparing) return;
    if (!user || !getStoredToken()) {
      showToast("Vui lòng đăng nhập để so sánh phòng.", "info");
      return;
    }
    setIsComparing(true);
    try {
      const res = await compareSelection.add(listing.id);
      showToast(res.message, res.success ? "success" : "error");
    } finally {
      setIsComparing(false);
    }
  };

  const formattedMonthlyPrice = (price: number) =>
    `${(price / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;

  const statusStyles: Record<PropertyListing["status"], string> = {
    "Còn trống": "bg-emerald-600 text-white border-transparent",
    "Đã thuê": "bg-stone-800 text-stone-100 border-transparent",
    "Tạm ngừng": "bg-rose-700 text-white border-transparent",
  };

  const coverImage = listing.images && listing.images.length > 0 ? listing.images[0] : null;

  return (
    <article
      className={cn(
        "group relative bg-surface rounded-xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-stone-300 transition-all duration-200 overflow-hidden flex",
        isList ? "flex-col sm:flex-row sm:max-h-64" : "flex-col"
      )}
    >
      {/* Photo Container (non-interactive; card click handled by stretched Link on title) */}
      <div
        className={cn(
          "relative overflow-hidden bg-subtle shrink-0",
          isList ? "aspect-[16/10] sm:aspect-auto sm:w-64 sm:min-h-56 sm:max-h-64" : "aspect-[16/10]"
        )}
      >
        {coverImage ? (() => {
          const safeSrc = /^(https?:\/\/|data:|blob:|\/)/.test(coverImage)
            ? coverImage
            : `/${coverImage}`;
          const isExternalHttp = safeSrc.startsWith("http://") || safeSrc.startsWith("https://");
          return (
            <Image
              src={safeSrc}
              alt={listing.title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
              unoptimized={!isExternalHttp}
              className="object-cover group-hover:scale-105 transition-transform duration-500"
            />
          );
        })() : (
          <div className="w-full h-full flex flex-col items-center justify-center text-ink-muted bg-subtle gap-1.5">
            <Building2 className="w-8 h-8 opacity-50" aria-hidden="true" />
            <span className="text-xs font-medium">Chưa có ảnh</span>
          </div>
        )}

        {/* Top-left Badges (Max 2 pills per Design System override) */}
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-112px)] pointer-events-none">
          <span className="inline-flex items-center h-6 px-2.5 rounded-md text-xs font-semibold bg-surface/95 text-ink-primary border border-stone-200/80 shadow-card whitespace-nowrap">
            {listing.roomType}
          </span>
          <span
            className={cn(
              "inline-flex items-center h-6 px-2.5 rounded-md text-xs font-semibold border shadow-card whitespace-nowrap",
              statusStyles[listing.status] || statusStyles["Còn trống"]
            )}
          >
            {listing.status}
          </span>
        </div>

        {/* Top-right Detached Action Buttons (44x44px touch target, z-20 above stretched link) */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCompareClick}
            aria-label={`So sánh ${listing.title}`}
            aria-pressed={isCompared}
            title="Thêm vào bảng so sánh"
            className={cn(
              "w-11 h-11 rounded-full bg-surface/95 border border-stone-200/80 shadow-card flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
              isCompared
                ? "text-primary-700 bg-primary-50 border-primary-200"
                : "text-ink-secondary hover:text-primary-700 hover:bg-surface"
            )}
          >
            <Scale className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleFavoriteClick}
            disabled={isSyncing}
            aria-label={isFav ? `Bỏ lưu ${listing.title}` : `Lưu ${listing.title} vào yêu thích`}
            aria-pressed={isFav}
            title={isFav ? "Bỏ lưu yêu thích" : "Lưu tin yêu thích"}
            className={cn(
              "w-11 h-11 rounded-full bg-surface/95 border border-stone-200/80 shadow-card flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1 disabled:opacity-60",
              isFav
                ? "text-rose-600 border-rose-200 bg-rose-50/90"
                : "text-ink-secondary hover:text-rose-600 hover:bg-surface"
            )}
          >
            <Heart className={cn("w-4 h-4", isFav && "fill-current")} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="p-4 min-w-0 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Price & Area Header */}
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="font-heading text-lg font-bold text-primary-700 tabular-nums whitespace-nowrap">
                {formattedMonthlyPrice(listing.price)}
              </span>
              <span className="text-xs font-medium text-ink-muted whitespace-nowrap">/tháng</span>
            </div>

            {listing.area != null && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle border border-stone-200 text-xs font-semibold text-ink-secondary tabular-nums whitespace-nowrap">
                <Maximize2 className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                <span>{listing.area} m²</span>
              </span>
            )}
          </div>

          {/* Deposit & Distance secondary note */}
          {(listing.deposit > 0 || listing.distanceMeters != null || listing.isVerifiedLandlord) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
              <span>
                {listing.deposit > 0
                  ? `Cọc ${(listing.deposit / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`
                  : "Không cọc"}
              </span>
              {listing.distanceMeters != null && (
                <span>Cách bạn {(listing.distanceMeters / 1000).toFixed(1)} km</span>
              )}
              {listing.isVerifiedLandlord && (
                <span className="inline-flex items-center gap-1 font-medium text-primary-700">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Xác thực</span>
                </span>
              )}
            </div>
          )}

          {/* Promo / Discount banner if available */}
          {listing.discountTag && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700 bg-accent-50 px-2.5 py-1 rounded-md border border-accent-100 max-w-full">
              <Flame className="w-3.5 h-3.5 text-accent-600 shrink-0" aria-hidden="true" />
              <span className="truncate">{listing.discountTag}</span>
            </div>
          )}

          {/* Title with Stretched Link covering the entire card */}
          <h3 className="font-heading font-semibold text-ink-primary text-[15px] leading-snug line-clamp-2 group-hover:text-primary-700 transition-colors">
            <Link
              href={detailHref}
              className="after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded-sm"
            >
              {listing.title}
            </Link>
          </h3>

          {/* Address */}
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <MapPin className="w-3.5 h-3.5 text-primary-600 shrink-0" aria-hidden="true" />
            <span className="line-clamp-1 font-medium">{listing.address}</span>
          </div>

          {/* Rating & Commercial Tags */}
          {(listing.rating || (listing.tags && listing.tags.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {listing.rating && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-current text-amber-500" aria-hidden="true" />
                  <span>{listing.rating}</span>
                  {listing.reviewCount != null && (
                    <span className="text-ink-muted font-normal">({listing.reviewCount})</span>
                  )}
                </span>
              )}
              {listing.tags?.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-xs font-medium bg-subtle text-ink-secondary border border-stone-200 rounded-md"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer: Transparent Utility Rates & Detail Affordance */}
        <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <div className="flex items-center gap-2.5 tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
              <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>
                {listing.electricityPrice != null
                  ? `${listing.electricityPrice.toLocaleString("vi-VN")}đ`
                  : "--"}
              </span>
            </span>
            <span className="text-stone-300" aria-hidden="true">
              •
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
              <Droplet className="w-3.5 h-3.5 text-primary-600 shrink-0" aria-hidden="true" />
              <span>
                {listing.waterPrice != null
                  ? `${listing.waterPrice.toLocaleString("vi-VN")}đ`
                  : "--"}
              </span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 font-semibold text-primary-700 group-hover:text-primary-800 whitespace-nowrap">
            <span>Xem chi tiết</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
});
