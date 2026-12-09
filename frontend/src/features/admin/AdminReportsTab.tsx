"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { ViolationReportDto } from "@/types";
import { getReportStatusMeta } from "@/features/admin/admin-helpers";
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

interface AdminReportsTabProps {
  reports: ViolationReportDto[];
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  targetFilter: string;
  onTargetFilterChange: (value: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onResetFilters: () => void;
  onOpenResolve: (report: ViolationReportDto) => void;
}

/**
 * Violation reports moderation tab supporting desktop table and mobile stacked cards.
 */
export function AdminReportsTab({
  reports,
  statusFilter,
  onStatusFilterChange,
  targetFilter,
  onTargetFilterChange,
  loading,
  error,
  onRetry,
  onResetFilters,
  onOpenResolve,
}: AdminReportsTabProps) {
  const hasFilters = Boolean(statusFilter || targetFilter);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card flex flex-col sm:flex-row gap-3">
        <Select
          containerClassName="sm:w-56"
          aria-label="Lọc theo trạng thái xử lý báo cáo"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="">Tất cả trạng thái xử lý</option>
          <option value="PENDING">Chờ xử lý</option>
          <option value="RESOLVED">Đã xác nhận vi phạm</option>
          <option value="DISMISSED">Đã bác bỏ</option>
        </Select>

        <Select
          containerClassName="sm:w-52"
          aria-label="Lọc theo đối tượng bị báo cáo"
          value={targetFilter}
          onChange={(e) => onTargetFilterChange(e.target.value)}
        >
          <option value="">Tất cả đối tượng</option>
          <option value="LISTING">Tin đăng</option>
          <option value="LANDLORD">Chủ nhà</option>
        </Select>
      </div>

      {/* Content Area */}
      {loading && reports.length === 0 ? (
        <div
          className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 space-y-3"
          aria-busy="true"
          aria-label="Đang tải danh sách báo cáo"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2">
              <div className="space-y-1.5 flex-1 max-w-md">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
              <Skeleton className="h-6 w-28" rounded="full" />
              <Skeleton className="h-9 w-28" rounded="md" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Không thể tải danh sách báo cáo vi phạm"
          message={error}
          onRetry={onRetry}
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="w-6 h-6" aria-hidden="true" />}
          title="Chưa có báo cáo vi phạm nào"
          description={
            hasFilters
              ? "Không có báo cáo nào khớp với bộ lọc hiện tại."
              : "Hệ thống hiện không có báo cáo vi phạm mới."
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
          {/* Desktop Table (>= md) */}
          <div className="hidden md:block">
            <Table className="min-w-[860px]">
              <TableHeader>
                <tr>
                  <TableHead>Đối tượng bị báo cáo</TableHead>
                  <TableHead>Người báo cáo</TableHead>
                  <TableHead>Lý do &amp; Bằng chứng</TableHead>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead numeric>Phán quyết</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {reports.map((rep) => {
                  const statusMeta = getReportStatusMeta(rep.status);
                  return (
                    <TableRow key={rep.id}>
                      <TableCell>
                        <Badge variant="neutral" className="mb-1 tabular-nums">
                          {rep.targetType === "LISTING" ? "Tin đăng" : "Chủ nhà"} #{rep.targetId}
                        </Badge>
                        <span
                          className="font-heading font-semibold text-ink-primary block max-w-[240px] truncate"
                          title={rep.targetTitle}
                        >
                          {rep.targetTitle}
                        </span>
                        {rep.listingId && (
                          <Link
                            href={`/listings/${rep.listingId}`}
                            target="_blank"
                            className="text-xs font-semibold text-primary-700 hover:underline inline-flex items-center gap-1 mt-1 tabular-nums"
                          >
                            <span>Xem tin #{rep.listingId}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-ink-primary block">
                          {rep.reporterName}
                        </span>
                        <span className="text-xs text-ink-muted">{rep.reporterEmail}</span>
                      </TableCell>
                      <TableCell className="max-w-[280px]">
                        <span className="text-rose-700 font-semibold block">{rep.reason}</span>
                        {rep.description && (
                          <p className="text-xs text-ink-secondary line-clamp-2 mt-0.5">
                            {rep.description}
                          </p>
                        )}
                        {rep.evidenceUrl && (
                          <a
                            href={rep.evidenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-primary-700 hover:underline inline-flex items-center gap-1 mt-1"
                          >
                            <span>Xem bằng chứng</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {rep.adminNote && (
                          <p className="text-xs text-ink-muted italic mt-1">
                            Ghi chú Admin: {rep.adminNote}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                        {new Date(rep.createdAt).toLocaleString("vi-VN")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </TableCell>
                      <TableCell numeric className="whitespace-nowrap">
                        {rep.status === "PENDING" ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => onOpenResolve(rep)}
                          >
                            Xem xét &amp; Xử lý
                          </Button>
                        ) : (
                          <span className="text-xs text-ink-muted">Đã đóng</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200">
            {reports.map((rep) => {
              const statusMeta = getReportStatusMeta(rep.status);
              return (
                <div key={rep.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <Badge variant="neutral" className="tabular-nums">
                        {rep.targetType === "LISTING" ? "Tin đăng" : "Chủ nhà"} #{rep.targetId}
                      </Badge>
                      <span className="font-heading font-semibold text-sm text-ink-primary block line-clamp-2">
                        {rep.targetTitle}
                      </span>
                    </div>
                    <Badge variant={statusMeta.variant} className="shrink-0">
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div className="p-3 rounded-lg bg-subtle border border-stone-200 space-y-1">
                    <span className="text-xs text-rose-700 font-semibold block">{rep.reason}</span>
                    {rep.description && (
                      <p className="text-xs text-ink-secondary line-clamp-2">{rep.description}</p>
                    )}
                    {rep.adminNote && (
                      <p className="text-xs text-ink-muted italic">
                        Ghi chú Admin: {rep.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate">
                      Báo cáo: <strong className="text-ink-primary">{rep.reporterName}</strong>
                    </span>
                    <span className="tabular-nums">
                      {new Date(rep.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {rep.listingId && (
                      <Link
                        href={`/listings/${rep.listingId}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg border border-stone-300 text-primary-700 hover:bg-subtle font-semibold text-xs tabular-nums"
                      >
                        <span>Xem tin #{rep.listingId}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    )}
                    {rep.evidenceUrl && (
                      <a
                        href={rep.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg border border-stone-300 text-ink-primary hover:bg-subtle font-semibold text-xs"
                      >
                        <span>Bằng chứng</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {rep.status === "PENDING" && (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => onOpenResolve(rep)}
                        className="flex-1"
                      >
                        Xem xét &amp; Xử lý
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
