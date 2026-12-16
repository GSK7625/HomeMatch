"use client";

import React from "react";
import Link from "next/link";
import { ViewingAppointmentDto } from "@/types";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";
import {
  formatViewingCreatedDate,
  formatViewingDate,
  formatViewingPrice,
  formatViewingTime,
  getViewingStatusMeta,
} from "@/features/viewings/viewing-helpers";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Phone,
  User,
  Video,
  XCircle,
} from "lucide-react";

interface ViewingAppointmentCardProps {
  item: ViewingAppointmentDto;
  role: "LANDLORD" | "TENANT";
  isBusy: boolean;
  onMessage: (item: ViewingAppointmentDto) => void;
  onApprove?: (item: ViewingAppointmentDto) => void;
  onComplete?: (item: ViewingAppointmentDto) => void;
  onCancel?: (item: ViewingAppointmentDto) => void;
}

export function ViewingAppointmentCard({
  item,
  role,
  isBusy,
  onMessage,
  onApprove,
  onComplete,
  onCancel,
}: ViewingAppointmentCardProps) {
  const isLandlord = role === "LANDLORD";
  const statusMeta = getViewingStatusMeta(item.status, role);
  const timeStr = formatViewingTime(item.appointmentTime);
  const dateStr = formatViewingDate(item.appointmentTime, isLandlord ? "short" : "long");

  return (
    <article className="bg-surface rounded-xl border border-stone-200 hover:border-primary-200 shadow-card hover:shadow-card-hover transition-all p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        {/* Top Row: Status + Format + Metadata */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={statusMeta.badgeVariant}>
              <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
              <span>{statusMeta.label}</span>
            </Badge>

            {item.virtualViewing ? (
              <Badge variant="info">
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isLandlord ? "Video Call Trực Tuyến" : "Video Call"}</span>
              </Badge>
            ) : isLandlord ? (
              <Badge variant="neutral">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xem Trực Tiếp Tại Phòng</span>
              </Badge>
            ) : null}
          </div>

          <span className="text-xs text-ink-muted font-medium tabular-nums">
            Mã #{item.id} · {formatViewingCreatedDate(item.createdAt)}
          </span>
        </div>

        {/* Listing Title, Address & Monthly Rent */}
        <div>
          <Link
            href={`/listings/${item.listingId}`}
            target={isLandlord ? "_blank" : undefined}
            rel={isLandlord ? "noopener noreferrer" : undefined}
            className="inline-block max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded"
          >
            <h2 className="font-heading font-bold text-ink-primary text-base hover:text-primary-700 transition-colors line-clamp-1">
              {item.listingTitle}
            </h2>
          </Link>

          <div className="flex items-center justify-between gap-2 mt-1">
            <div className="flex items-center gap-1.5 text-xs text-ink-muted min-w-0">
              <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <span className="truncate">{item.listingAddress || "TP. Hồ Chí Minh"}</span>
            </div>
            {item.listingPrice > 0 && (
              <span className="text-sm font-bold text-primary-700 shrink-0 tabular-nums">
                {formatViewingPrice(item.listingPrice)}
              </span>
            )}
          </div>
        </div>

        {/* Scheduled Time Box */}
        <div className="p-3.5 bg-primary-50/60 border border-primary-100 rounded-xl space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-ink-primary font-semibold">
            <div className="flex items-center gap-2 tabular-nums">
              <Clock className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
              <span>
                {timeStr} — {dateStr}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-surface border border-primary-200 text-primary-800 font-semibold tabular-nums">
              {item.durationMinutes} phút
            </span>
          </div>

          {item.notes && (
            <p className="text-xs text-ink-secondary bg-surface p-2.5 rounded-lg border border-stone-200 leading-relaxed">
              <span className="font-semibold text-ink-primary">
                {isLandlord ? "Ghi chú của khách:" : "Ghi chú:"}
              </span>{" "}
              {item.notes}
            </p>
          )}

          {item.virtualViewing && (
            <div className="p-2.5 rounded-lg bg-surface border border-blue-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Video className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-ink-primary truncate">
                  Phòng họp: {item.virtualViewing.roomUrl}
                </span>
              </div>
              <a
                href={item.virtualViewing.roomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <span>{isLandlord ? "Mở phòng họp" : "Vào phòng"}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>

        {/* Contact Info Block */}
        {isLandlord ? (
          <div className="p-3 rounded-xl bg-subtle border border-stone-200 text-xs space-y-1.5">
            <span className="text-xs font-semibold text-ink-muted block">Khách thuê đặt lịch</span>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-full bg-primary-100 text-primary-800 font-bold flex items-center justify-center text-xs shrink-0"
                  aria-hidden="true"
                >
                  {item.tenantName?.charAt(0) || "T"}
                </div>
                <div>
                  <span className="font-semibold text-ink-primary text-sm block">
                    {item.tenantName}
                  </span>
                  <span className="text-xs text-ink-muted block tabular-nums">
                    Mã khách thuê #{item.tenantId}
                  </span>
                </div>
              </div>

              {item.tenantPhone && (
                <a
                  href={`tel:${item.tenantPhone}`}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold transition-colors tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{item.tenantPhone}</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs">
            <div className="min-w-0 space-y-0.5">
              <span className="text-xs font-semibold text-ink-muted block">Chủ nhà phụ trách</span>
              <span className="font-semibold text-ink-primary text-sm block truncate">
                {item.landlordName}
              </span>
              {item.landlordPhone && (
                <a
                  href={`tel:${item.landlordPhone}`}
                  className="inline-flex items-center gap-1.5 text-xs text-emerald-700 hover:underline font-semibold mt-0.5 tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.landlordPhone}</span>
                </a>
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <span className="text-xs font-semibold text-ink-muted block">Người thuê đặt lịch</span>
              <span className="font-semibold text-ink-primary text-sm block truncate">
                {item.tenantName}
              </span>
              {item.tenantPhone && (
                <span className="text-xs text-ink-secondary font-medium flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <User className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                  <span>{item.tenantPhone}</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Cancellation Reason Callout */}
        {item.status === "CANCELLED" && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">
                Đã hủy bởi{" "}
                {isLandlord
                  ? item.cancelledBy === "LANDLORD"
                    ? "Bạn (Chủ nhà)"
                    : "Khách thuê"
                  : item.cancelledBy === "LANDLORD"
                  ? "Chủ nhà"
                  : "Người thuê"}
                :
              </span>{" "}
              <span>{item.cancelledReason || "Không có lý do cụ thể."}</span>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="pt-3.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onMessage(item)}
          leftIcon={<MessageSquare className="w-3.5 h-3.5 text-primary-700" aria-hidden="true" />}
          className="min-h-[38px]"
        >
          {isLandlord ? "Nhắn tin với khách" : "Nhắn tin trao đổi"}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {isLandlord && item.status === "PENDING" && onApprove && (
            <Button
              variant="primary"
              size="sm"
              loading={isBusy}
              onClick={() => onApprove(item)}
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              className="min-h-[38px]"
            >
              Duyệt lịch hẹn
            </Button>
          )}

          {isLandlord && item.status === "CONFIRMED" && onComplete && (
            <Button
              variant="primary"
              size="sm"
              loading={isBusy}
              onClick={() => onComplete(item)}
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              className="min-h-[38px]"
            >
              Đã xem xong
            </Button>
          )}

          {(item.status === "PENDING" || item.status === "CONFIRMED") && onCancel && (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => onCancel(item)}
              leftIcon={<XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              className="min-h-[38px] border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
            >
              {isLandlord
                ? item.status === "PENDING"
                  ? "Từ chối"
                  : "Hủy lịch"
                : "Hủy lịch hẹn"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
