"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import Link from "next/link";
import Image from "next/image";
import { compareSelection } from "@/lib/compare-selection";
import { listingsApi, getStoredToken } from "@/lib/api-client";
import { PropertyListing } from "@/types";
import { useToast } from "@/components/Toast";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { EmptyState, LoadingSpinner } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import {
  Scale,
  X,
  Trash2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Calendar,
  Building2,
} from "lucide-react";
import { getListingDetailPath, mapPublicDetailToCard } from "@/lib/utils";

export default function ComparePage() {
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [comparedListings, setComparedListings] = useState<PropertyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const requestVersion = useRef(0);

  const loadData = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!getStoredToken()) return;
    const ids = compareSelection
      .getIds()
      .map((id) => parseInt(id, 10))
      .filter((id) => !isNaN(id) && id > 0)
      .slice(0, 3);

    if (ids.length === 0) {
      setComparedListings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await listingsApi.compareRooms(ids);
      if (version !== requestVersion.current || !getStoredToken()) return;
      if (res.isSuccess && Array.isArray(res.data)) {
        const mapped = res.data.map(mapPublicDetailToCard);
        setComparedListings(mapped);
      } else {
        setComparedListings([]);
        if (res.error?.message) {
          showToast(res.error.message, "error");
        }
      }
    } catch {
      if (version !== requestVersion.current || !getStoredToken()) return;
      setComparedListings([]);
      showToast("Không thể tải dữ liệu so sánh từ máy chủ.", "error");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const versionRef = requestVersion;
    if (authLoading) return;
    if (!user || !getStoredToken()) {
      setComparedListings([]);
      return;
    }
    loadData();
    return () => { versionRef.current++; };
  }, [authLoading, user, loadData]);

  const allAmenities = React.useMemo(() => {
    return Array.from(
      new Set(comparedListings.flatMap((item) => item.amenities))
    ).sort((a, b) => a.localeCompare(b, "vi"));
  }, [comparedListings]);

  const handleRemove = (roomId: number | string) => {
    compareSelection.remove(roomId);
    loadData();
    showToast("Đã bỏ phòng khỏi danh sách so sánh.", "info");
  };

  const handleClearAll = () => {
    requestVersion.current++;
    compareSelection.clear();
    setComparedListings([]);
    setLoading(false);
    showToast("Đã xóa toàn bộ danh sách so sánh.", "info");
  };

  if (authLoading) {
    return <LoadingSpinner label="Đang tải..." className="py-16" />;
  }

  if (!user || !getStoredToken()) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 w-full flex-1">
        <EmptyState
          icon={<Scale className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Vui lòng đăng nhập để so sánh phòng"
          action={
            <Link
              href="/auth/login?redirect=/compare"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700"
            >
              <span>Đăng nhập</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Scale className="w-4 h-4" />
            <span>Đối chiếu trực quan</span>
          </div>
          <h1 className="font-heading text-2xl font-black text-ink-primary tracking-tight">
            So Sánh Đối Chiếu Phòng Trọ
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Hỗ trợ so sánh tối đa 3 phòng cùng lúc theo tiêu chuẩn hệ thống HomeMatch.
          </p>
        </div>

        {comparedListings.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearAll}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            className="text-rose-700 border-rose-200 hover:bg-rose-50 hover:border-rose-300"
          >
            Xóa danh sách so sánh
          </Button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Đang tải dữ liệu so sánh từ máy chủ..." className="py-16" />
      ) : comparedListings.length === 0 ? (
        <EmptyState
          icon={<Scale className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Chưa có phòng nào trong danh sách so sánh"
          description="Nhấn vào biểu tượng cân (So sánh) ở góc ảnh của bất kỳ phòng nào tại trang khám phá để thêm vào đối chiếu."
          action={
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card"
            >
              <span>Khám phá phòng ngay</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {/* Mobile Horizontal Scroll Hint */}
          <div className="sm:hidden flex items-center justify-between px-1 text-xs text-ink-muted font-medium">
            <span className="inline-flex items-center gap-1.5">
              <ArrowRight className="w-3.5 h-3.5 text-primary-600 shrink-0" aria-hidden="true" />
              <span>Vuốt ngang để so sánh các phòng</span>
            </span>
            <span className="font-bold text-primary-700">{comparedListings.length} phòng</span>
          </div>

          <Table className="text-xs min-w-[520px] sm:min-w-[650px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="p-2.5 sm:p-4 w-28 sm:w-48 font-bold text-ink-muted uppercase tracking-wider sticky left-0 z-20 bg-subtle shadow-[2px_0_5px_rgba(28,25,23,0.04)]">
                  Tiêu chí đối chiếu
                </TableHead>
                {comparedListings.map((room) => (
                  <TableHead key={room.id} className="p-2.5 sm:p-4 w-44 sm:w-72 align-top font-normal whitespace-normal">
                    <div className="relative space-y-3">
                      <button
                        type="button"
                        onClick={() => handleRemove(room.roomId ?? room.id)}
                        className="absolute -top-1 -right-1 p-1 rounded-full bg-stone-200 text-ink-secondary hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer"
                        title="Bỏ phòng này"
                        aria-label="Bỏ phòng này"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-subtle">
                        {room.images[0] ? (
                          <Image
                            src={room.images[0]}
                            alt={room.title}
                            fill
                            sizes="280px"
                            unoptimized={room.images[0].startsWith("data:") || room.images[0].startsWith("blob:")}
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-ink-muted gap-1">
                            <Building2 className="w-6 h-6 opacity-50" />
                            <span className="text-xs">Chưa có ảnh</span>
                          </div>
                        )}
                      </div>

                      <Link href={getListingDetailPath(room.id, room.slug)}>
                        <h3 className="font-bold text-ink-primary line-clamp-2 hover:text-primary-700">
                          {room.title}
                        </h3>
                      </Link>

                      <Link
                        href={getListingDetailPath(room.id, room.slug)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card"
                      >
                        <Calendar className="w-3 h-3" />
                        <span>Xem &amp; Đặt lịch</span>
                      </Link>
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {/* Row: Giá thuê */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Giá thuê / tháng</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 font-black text-primary-700 text-xs sm:text-sm tabular-nums">
                    {(r.price / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu đ
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Tiền cọc */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Tiền đặt cọc</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-semibold text-ink-primary tabular-nums">
                    {r.deposit > 0
                      ? `${(r.deposit / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu đ`
                      : "Không yêu cầu cọc"}
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Diện tích */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Diện tích sử dụng</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-bold text-ink-primary tabular-nums">
                    {r.area != null ? `${r.area} m²` : "Chưa cập nhật"}
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Loại hình */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Loại hình phòng</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs">
                    <Badge variant="neutral">{r.roomType}</Badge>
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Vị trí */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Khu vực / Địa chỉ</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-medium text-ink-secondary">
                    {[r.district, r.city].filter(Boolean).join(", ") || r.address}
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Giá điện */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Giá điện (đ/kWh)</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-semibold text-amber-700 tabular-nums">
                    {r.electricityPrice != null ? `${r.electricityPrice.toLocaleString()} đ` : "Chưa cập nhật"}
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Giá nước */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Giá nước (đ/m³)</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-semibold text-blue-700 tabular-nums">
                    {r.waterPrice != null ? `${r.waterPrice.toLocaleString()} đ` : "Chưa cập nhật"}
                  </TableCell>
                ))}
              </TableRow>

              {/* Row: Phí dịch vụ */}
              <TableRow>
                <TableCell className="p-2.5 sm:p-4 text-xs font-bold text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">Phí dịch vụ / tháng</TableCell>
                {comparedListings.map((r) => (
                  <TableCell key={r.id} className="p-2.5 sm:p-4 text-xs font-semibold text-ink-primary tabular-nums">
                    {r.serviceFee != null ? `${r.serviceFee.toLocaleString()} đ` : "Chưa cập nhật"}
                  </TableCell>
                ))}
              </TableRow>

              {/* Section Header: Tiện ích */}
              <TableRow className="bg-subtle font-bold text-ink-primary hover:bg-subtle">
                <TableCell colSpan={comparedListings.length + 1} className="p-2.5 sm:p-3 text-xs uppercase tracking-wider font-bold">
                  Bảng đối chiếu tiện ích đi kèm
                </TableCell>
              </TableRow>

              {allAmenities.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={comparedListings.length + 1} className="p-4 text-center text-xs text-ink-muted">
                    Các phòng đang so sánh chưa có thông tin tiện ích.
                  </TableCell>
                </TableRow>
              ) : (
                allAmenities.map((amenity) => (
                  <TableRow key={amenity}>
                    <TableCell className="p-2.5 sm:p-3.5 text-xs font-medium text-ink-secondary bg-subtle sticky left-0 z-10 shadow-[2px_0_5px_rgba(28,25,23,0.04)]">{amenity}</TableCell>
                    {comparedListings.map((r) => {
                      const hasAmenity = r.amenities.includes(amenity);
                      return (
                        <TableCell key={r.id} className="p-2.5 sm:p-3.5 text-xs">
                          {hasAmenity ? (
                            <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Có</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-stone-400 font-normal">
                              <XCircle className="w-4 h-4" />
                              <span>Không</span>
                            </div>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
