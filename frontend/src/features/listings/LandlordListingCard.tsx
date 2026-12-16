"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ListingSummaryDto } from "@/types";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { cn, getListingDetailPath } from "@/lib/utils";
import {
  FALLBACK_COVER_IMAGE,
  formatListingAddress,
  formatListingPrice,
  getLandlordListingStatusMeta,
  normalizeListingStatus,
} from "@/features/listings/landlord-listing-helpers";
import {
  Edit2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  MapPin,
  Send,
  Trash2,
} from "lucide-react";

interface LandlordListingCardProps {
  item: ListingSummaryDto;
  deleting: boolean;
  onManageImages: (id: number) => void;
  onEdit: (id: number) => void;
  onDelete: (item: ListingSummaryDto) => void;
  onSubmitApproval: (id: number) => void;
  onToggleHide: (item: ListingSummaryDto) => void;
}

export const LandlordListingCard = React.memo(function LandlordListingCard({
  item,
  deleting,
  onManageImages,
  onEdit,
  onDelete,
  onSubmitApproval,
  onToggleHide,
}: LandlordListingCardProps) {
  const status = normalizeListingStatus(item.status);
  const statusMeta = getLandlordListingStatusMeta(item.status);
  const fullAddress = formatListingAddress(item);
  const canDelete = ["DRAFT", "HIDDEN", "EXPIRED", "REJECTED"].includes(status);
  const canSubmit = status === "DRAFT" || status === "REJECTED";

  return (
    <article className="bg-surface rounded-xl border border-stone-200 shadow-card hover:shadow-card-hover hover:border-primary-200 transition-all overflow-hidden flex flex-col justify-between">
      <div>
        <div className="relative aspect-[16/10] bg-subtle">
          {(() => {
            const rawSrc = item.coverImageUrl || FALLBACK_COVER_IMAGE;
            const safeSrc = /^(https?:\/\/|data:|blob:|\/)/.test(rawSrc) ? rawSrc : `/${rawSrc}`;
            return (
              <Image
                src={safeSrc}
                alt={item.title}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                unoptimized={!safeSrc.startsWith("http://") && !safeSrc.startsWith("https://")}
                className="object-cover"
              />
            );
          })()}

          <div className="absolute top-3 left-3 flex gap-2">
            <Badge variant={statusMeta.badgeVariant} className="shadow-card">
              <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
              <span>{statusMeta.label}</span>
            </Badge>
          </div>

          <button
            type="button"
            onClick={() => onManageImages(item.id)}
            aria-label={`Quản lý ảnh và video cho tin #${item.id}`}
            className="absolute bottom-3 right-3 px-3 py-1.5 bg-stone-900/80 hover:bg-stone-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quản lý ảnh</span>
          </button>
        </div>

        <div className="p-4 space-y-2">
          <h2 className="font-heading font-bold text-ink-primary text-base leading-snug line-clamp-2">
            {item.title}
          </h2>

          {fullAddress && (
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <MapPin className="w-3.5 h-3.5 text-primary-700 shrink-0" aria-hidden="true" />
              <span className="truncate">{fullAddress}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <span className="text-primary-700 font-bold text-base tabular-nums">
              {formatListingPrice(item.price)}
            </span>
            <span className="text-ink-muted text-xs font-medium tabular-nums shrink-0">
              ID: #{item.id} · Phòng #{item.roomId}
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link
            href={getListingDetailPath(item.id, item.slug)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-1 text-xs font-semibold text-primary-700 hover:text-primary-800 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xem</span>
          </Link>

          <button
            type="button"
            onClick={() => onEdit(item.id)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-1 text-xs font-semibold text-ink-secondary hover:text-primary-700 hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sửa / Chi tiết</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canDelete && (
            <Button
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => onDelete(item)}
              leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
            >
              Xóa tin
            </Button>
          )}

          {canSubmit && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onSubmitApproval(item.id)}
              leftIcon={<Send className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Gửi duyệt
            </Button>
          )}

          {status === "PUBLISHED" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onToggleHide(item)}
              leftIcon={<EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Ẩn tin
            </Button>
          )}

          {status === "HIDDEN" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleHide(item)}
              leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
              className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            >
              Hiện lại
            </Button>
          )}
        </div>
      </div>
    </article>
  );
});
