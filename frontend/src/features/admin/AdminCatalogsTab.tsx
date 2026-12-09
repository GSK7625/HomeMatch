"use client";

import React from "react";
import { Eye, EyeOff, Pencil, Plus, Tags } from "lucide-react";
import { AmenityDto, RoomTypeDto } from "@/types";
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
import { cn } from "@/lib/utils";

interface AdminCatalogsTabProps {
  subTab: "roomTypes" | "amenities";
  onSubTabChange: (tab: "roomTypes" | "amenities") => void;
  roomTypes: RoomTypeDto[];
  amenities: AmenityDto[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (item: RoomTypeDto | AmenityDto) => void;
  onToggleActive: (item: RoomTypeDto | AmenityDto) => void;
}

/**
 * Room types & amenities catalog management tab.
 */
export function AdminCatalogsTab({
  subTab,
  onSubTabChange,
  roomTypes,
  amenities,
  loading,
  error,
  onRetry,
  onOpenCreate,
  onOpenEdit,
  onToggleActive,
}: AdminCatalogsTabProps) {
  const items = subTab === "roomTypes" ? roomTypes : amenities;

  return (
    <div className="space-y-4">
      {/* Sub-tabs & Create Action Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div role="tablist" aria-label="Loại danh mục hệ thống" className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "roomTypes"}
            onClick={() => onSubTabChange("roomTypes")}
            className={cn(
              "min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
              subTab === "roomTypes"
                ? "bg-primary-600 text-white shadow-card"
                : "bg-subtle text-ink-secondary hover:bg-stone-200/70"
            )}
          >
            Loại phòng ({roomTypes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "amenities"}
            onClick={() => onSubTabChange("amenities")}
            className={cn(
              "min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
              subTab === "amenities"
                ? "bg-primary-600 text-white shadow-card"
                : "bg-subtle text-ink-secondary hover:bg-stone-200/70"
            )}
          >
            Tiện ích ({amenities.length})
          </button>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={onOpenCreate}
          leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          {subTab === "roomTypes" ? "Thêm loại phòng" : "Thêm tiện ích"}
        </Button>
      </div>

      {/* Content Area */}
      {loading && items.length === 0 ? (
        <div
          className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 space-y-3"
          aria-busy="true"
          aria-label="Đang tải danh mục hệ thống"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-6 w-24" rounded="full" />
              <Skeleton className="h-9 w-28" rounded="md" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Không thể tải danh mục hệ thống"
          message={error}
          onRetry={onRetry}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Tags className="w-6 h-6" aria-hidden="true" />}
          title="Chưa có mục danh mục nào"
          description="Nhấn nút thêm mới ở góc trên để tạo loại phòng hoặc tiện ích đầu tiên."
          action={
            <Button variant="primary" size="md" onClick={onOpenCreate}>
              {subTab === "roomTypes" ? "Thêm loại phòng" : "Thêm tiện ích"}
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table (>= md) */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>ID</TableHead>
                  <TableHead>Mã định danh (Code)</TableHead>
                  <TableHead>Tên hiển thị</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead numeric>Hành động</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const active = item.isActive ?? true;
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-ink-muted tabular-nums">
                        #{item.id}
                      </TableCell>
                      <TableCell className="font-mono font-semibold text-ink-primary">
                        {item.code}
                      </TableCell>
                      <TableCell className="font-semibold text-ink-primary">
                        {item.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant={active ? "success" : "neutral"}>
                          {active ? "Đang hiển thị" : "Đang ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell numeric className="whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onOpenEdit(item)}
                            leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                          >
                            Sửa
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onToggleActive(item)}
                            leftIcon={
                              active ? (
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              )
                            }
                            className={
                              active
                                ? "border-amber-200 text-amber-800 hover:bg-amber-50 hover:border-amber-300"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300"
                            }
                          >
                            {active ? "Ẩn" : "Hiện"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200">
            {items.map((item) => {
              const active = item.isActive ?? true;
              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-heading font-semibold text-sm text-ink-primary block">
                        {item.name}
                      </span>
                      <span className="text-xs font-mono text-ink-muted block tabular-nums mt-0.5">
                        #{item.id} • {item.code}
                      </span>
                    </div>
                    <Badge variant={active ? "success" : "neutral"} className="shrink-0">
                      {active ? "Đang hiển thị" : "Đang ẩn"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="md"
                      fullWidth
                      onClick={() => onOpenEdit(item)}
                      leftIcon={<Pencil className="w-4 h-4" aria-hidden="true" />}
                    >
                      Sửa
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      fullWidth
                      onClick={() => onToggleActive(item)}
                      leftIcon={
                        active ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )
                      }
                      className={
                        active
                          ? "border-amber-200 text-amber-800 hover:bg-amber-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }
                    >
                      {active ? "Ẩn" : "Hiện"}
                    </Button>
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
