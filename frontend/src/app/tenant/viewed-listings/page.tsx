"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/components/Button";
import { CardSkeleton, EmptyState } from "@/components/FeedbackStates";
import {
  getStoredToken,
  tenantOverviewApi,
} from "@/lib/api-client";
import { ViewedListingContractItem } from "@/types";
import {
  Eye,
  MapPin,
  Maximize2,
  Calendar,
  MessageSquare,
  ArrowRight,
  User,
  Clock,
} from "lucide-react";

function TenantViewedListingsPageContent() {
  const { user } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<ViewedListingContractItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadViewedListings = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const token = getStoredToken();
      if (token) {
        const res = await tenantOverviewApi.getViewedListings(1, 30);
        if (res.isSuccess && res.data) {
          setItems(res.data.items);
          setTotalCount(res.data.totalCount);
          return;
        }
        setItems([]);
        setTotalCount(0);
        return;
      }
      setItems([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadViewedListings();
  }, [loadViewedListings]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<Eye className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Danh Sách Phòng Đã Xem"
          description="Vui lòng đăng nhập để xem lại lịch sử các phòng trọ bạn đã tìm hiểu và đối chiếu."
          action={
            <Link
              href="/auth/login?redirect=/tenant/viewed-listings"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card transition-all"
            >
              <span>Đăng nhập ngay</span>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-black text-ink-primary tracking-tight">
            Lịch Sử Phòng Đã Xem ({totalCount})
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Tra cứu nhanh các phòng bạn đã từng truy cập, đặt lịch hẹn xem trực tiếp hoặc nhắn tin cho chủ nhà.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <Link
            href="/tenant/dashboard"
            className="px-4 py-2 rounded-xl border border-stone-300 bg-surface hover:bg-subtle text-ink-primary text-xs font-bold transition-colors"
          >
            Về Dashboard
          </Link>

          <Link
            href="/listings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-card transition-colors"
          >
            <span>Khám phá thêm phòng</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Viewed Listings Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((s) => (
            <CardSkeleton key={s} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Eye className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title="Chưa có phòng đã xem nào"
          description="Hãy khám phá các phòng trọ trên sàn để hệ thống lưu lại lịch sử tìm kiếm cho bạn."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const listingSlug = String(item.listingId);
            const defaultImg =
              item.primaryImageUrl ||
              "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80";

            return (
              <div
                key={item.viewId}
                className="bg-surface rounded-2xl border border-stone-200 shadow-card hover:shadow-card-hover transition-all overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-subtle relative overflow-hidden">
                    <Image
                      src={defaultImg}
                      alt={item.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      unoptimized={defaultImg.startsWith("data:") || defaultImg.startsWith("blob:")}
                      className="object-cover hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-900/80 text-white backdrop-blur-md text-xs font-bold">
                      <Clock className="w-3 h-3 text-primary-400" />
                      <span>
                        Đã xem:{" "}
                        {new Date(item.viewedAt).toLocaleDateString("vi-VN", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="absolute bottom-3 right-3 px-3 py-1 rounded-xl bg-primary-600 text-white text-xs font-black shadow-card tabular-nums">
                      {item.price.toLocaleString("vi-VN")} đ/tháng
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <Link href={`/listings/${listingSlug}`}>
                      <h3 className="font-heading font-bold text-ink-primary text-sm hover:text-primary-700 transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                    </Link>

                    <div className="flex items-start gap-1.5 text-xs text-ink-muted">
                      <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        {item.address || "TP. Hồ Chí Minh"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                        <Maximize2 className="w-3.5 h-3.5 text-primary-600" />
                        <span>{item.areaSqm} m²</span>
                      </span>

                      <span className="inline-flex items-center gap-1 text-ink-muted truncate min-w-0">
                        <User className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="truncate">{item.landlordName}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push(`/messages?listingId=${item.listingId}`)}
                    leftIcon={<MessageSquare className="w-3.5 h-3.5 text-primary-600" />}
                    className="flex-1"
                  >
                    Chat chủ nhà
                  </Button>

                  <Link
                    href={`/listings/${listingSlug}`}
                    className="flex-1 h-9 px-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Đặt lịch xem</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TenantViewedListingsPage() {
  return <RoleGuard role="Tenant"><TenantViewedListingsPageContent /></RoleGuard>;
}
