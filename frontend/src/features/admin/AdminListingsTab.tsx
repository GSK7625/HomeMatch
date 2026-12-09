"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ExternalLink, Eye, EyeOff, FileText, Search, X } from "lucide-react";
import { AdminListingItemDto } from "@/types";
import { getListingStatusMeta } from "@/features/admin/admin-helpers";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { cn, getListingDetailPath } from "@/lib/utils";

interface AdminListingsTabProps {
  listings: AdminListingItemDto[];
  keyword: string;
  onKeywordChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onResetFilters: () => void;
  onOpenReviewDetail: (listingId: number) => void;
  onApprove: (listingId: number) => void;
  onOpenReject: (listingId: number) => void;
  onOpenHide: (listing: AdminListingItemDto) => void;
}

const FALLBACK_COVER =
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80";

/**
 * Listings moderation & approval tab supporting desktop table and mobile stacked cards.
 */
export function AdminListingsTab({
  listings,
  keyword,
  onKeywordChange,
  statusFilter,
  onStatusFilterChange,
  loading,
  error,
  onRetry,
  onResetFilters,
  onOpenReviewDetail,
  onApprove,
  onOpenReject,
  onOpenHide,
}: AdminListingsTabProps) {
  const hasFilters = Boolean(keyword.trim() || statusFilter);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card flex flex-col sm:flex-row gap-3">
        <Input
          type="text"
          containerClassName="flex-1"
          aria-label="Tìm tin đăng theo tiêu đề, mô tả hoặc ID"
          placeholder="Tìm theo tiêu đề tin, mô tả hoặc ID tin / phòng / chủ nhà..."
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
          rightIcon={
            keyword ? (
              <button
                type="button"
                onClick={() => onKeywordChange("")}
                aria-label="Xóa từ khóa tìm tin đăng"
                className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : undefined
          }
        />

        <Select
          containerClassName="sm:w-56"
          aria-label="Lọc theo trạng thái tin đăng"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING_APPROVAL">Chờ phê duyệt</option>
          <option value="PUBLISHED">Đã duyệt công khai</option>
          <option value="HIDDEN">Đã ẩn</option>
          <option value="REJECTED">Đã từ chối</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="EXPIRED">Hết hạn</option>
        </Select>
      </div>

      {/* Content Area */}
      {loading && listings.length === 0 ? (
        <div
          className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 space-y-3"
          aria-busy="true"
          aria-label="Đang tải danh sách tin đăng"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-3 flex-1">
                <Skeleton className="w-12 h-9 shrink-0" rounded="md" />
                <div className="space-y-1.5 flex-1 max-w-sm">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3.5 w-1/2" />
                </div>
              </div>
              <Skeleton className="h-6 w-28" rounded="full" />
              <Skeleton className="h-9 w-24" rounded="md" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Không thể tải danh sách tin đăng"
          message={error}
          onRetry={onRetry}
        />
      ) : listings.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" aria-hidden="true" />}
          title="Không tìm thấy tin đăng phù hợp"
          description={
            hasFilters
              ? "Không có tin đăng nào khớp với bộ lọc hiện tại."
              : "Chưa có tin đăng nào trong hệ thống."
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="md" onClick={onResetFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table (>= lg) */}
          <div className="hidden lg:block">
            <Table className="w-full min-w-0">
              <TableHeader>
                <tr>
                  <TableHead>Tin đăng</TableHead>
                  <TableHead>Chủ nhà</TableHead>
                  <TableHead>Giá &amp; Lượt xem</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead numeric>Hành động</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {listings.map((item) => {
                  const statusMeta = getListingStatusMeta(item.status);
                  const isPending = item.status === "PENDING_APPROVAL";
                  const canHide = item.status === "PUBLISHED" || item.status === "PENDING_APPROVAL";

                  return (
                    <TableRow key={item.id}>
                      <TableCell className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          {(() => {
                            const rawSrc = item.coverImageUrl || FALLBACK_COVER;
                            const safeSrc = /^(https?:\/\/|data:|blob:|\/)/.test(rawSrc) ? rawSrc : `/${rawSrc}`;
                            return (
                              <Image
                                src={safeSrc}
                                alt={item.title}
                                width={44}
                                height={36}
                                unoptimized={!safeSrc.startsWith("http://") && !safeSrc.startsWith("https://")}
                                className="w-11 h-9 rounded-lg object-cover border border-stone-200 shrink-0"
                              />
                            );
                          })()}
                          <div className="max-w-[210px] xl:max-w-[260px] min-w-0">
                            <h4
                              className="font-heading font-semibold text-sm text-ink-primary truncate"
                              title={item.title}
                            >
                              {item.title}
                            </h4>
                            <span className="text-xs text-ink-muted block truncate tabular-nums">
                              #{item.id} • Phòng #{item.roomId}
                              {item.addressDetail ? ` • ${item.addressDetail}` : ""}
                            </span>
                            {item.rejectionReason && (
                              <span className="text-xs text-rose-700 block truncate">
                                Ghi chú: {item.rejectionReason}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <span className="font-semibold text-ink-primary block max-w-[160px] truncate" title={item.landlordName}>
                          {item.landlordName}
                        </span>
                        <span className="text-xs text-ink-muted block tabular-nums">
                          ID #{item.landlordId}
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3 whitespace-nowrap tabular-nums">
                        <span className="font-semibold text-primary-700 block">
                          {item.price.toLocaleString("vi-VN")} đ/tháng
                        </span>
                        <span className="text-xs text-ink-muted block">
                          {item.areaSqm ? `${item.areaSqm} m² • ` : ""}
                          {item.viewCount.toLocaleString("vi-VN")} lượt xem
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3 whitespace-nowrap">
                        <Badge variant={statusMeta.variant}>
                          <span
                            className={cn("w-1.5 h-1.5 rounded-full shrink-0", statusMeta.dotClass)}
                            aria-hidden="true"
                          />
                          <span>{statusMeta.label}</span>
                        </Badge>
                      </TableCell>
                      <TableCell numeric className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onOpenReviewDetail(item.id)}
                            leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                          >
                            Chi tiết
                          </Button>

                          {item.status === "PUBLISHED" && (
                            <Link
                              href={getListingDetailPath(item.id, item.slug)}
                              target="_blank"
                              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-stone-300 bg-surface text-ink-primary hover:bg-subtle text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mở tin</span>
                            </Link>
                          )}

                          {isPending && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => onApprove(item.id)}
                              >
                                Phê duyệt
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onOpenReject(item.id)}
                                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
                              >
                                Từ chối
                              </Button>
                            </>
                          )}

                          {canHide && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onOpenHide(item)}
                              leftIcon={<EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                              className="border-amber-200 text-amber-800 hover:bg-amber-50 hover:border-amber-300"
                            >
                              Ẩn vi phạm
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile & Tablet Stacked Cards (< lg) */}
          <div className="lg:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200">
            {listings.map((item) => {
              const statusMeta = getListingStatusMeta(item.status);
              const isPending = item.status === "PENDING_APPROVAL";
              const canHide = item.status === "PUBLISHED" || item.status === "PENDING_APPROVAL";
              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-heading font-semibold text-sm text-ink-primary line-clamp-2">
                        {item.title}
                      </h4>
                      <p className="text-xs text-ink-muted mt-1 tabular-nums">
                        #{item.id} • {item.landlordName} •{" "}
                        <span className="font-semibold text-primary-700">
                          {item.price.toLocaleString("vi-VN")} đ/tháng
                        </span>
                      </p>
                    </div>
                    <Badge variant={statusMeta.variant} className="shrink-0">
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() => onOpenReviewDetail(item.id)}
                      leftIcon={<Eye className="w-4 h-4" aria-hidden="true" />}
                    >
                      Chi tiết
                    </Button>
                    {item.status === "PUBLISHED" && (
                      <Link
                        href={getListingDetailPath(item.id, item.slug)}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-stone-300 bg-surface text-ink-primary hover:bg-subtle text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>Mở tin</span>
                      </Link>
                    )}
                    {isPending && (
                      <>
                        <Button
                          variant="primary"
                          size="md"
                          onClick={() => onApprove(item.id)}
                        >
                          Phê duyệt
                        </Button>
                        <Button
                          variant="outline"
                          size="md"
                          onClick={() => onOpenReject(item.id)}
                          className="border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          Từ chối
                        </Button>
                      </>
                    )}
                    {canHide && (
                      <Button
                        variant="outline"
                        size="md"
                        onClick={() => onOpenHide(item)}
                        leftIcon={<EyeOff className="w-4 h-4" aria-hidden="true" />}
                        className="border-amber-200 text-amber-800 hover:bg-amber-50"
                      >
                        Ẩn vi phạm
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
