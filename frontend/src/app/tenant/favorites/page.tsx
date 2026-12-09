"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { getStoredToken } from "@/lib/api-client";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import { PropertyListing } from "@/types";
import { ListingCard } from "@/features/listings/ListingCard";
import { EmptyState, ErrorState } from "@/components/FeedbackStates";
import { Heart, ArrowRight, LogIn } from "lucide-react";
import { mapListingSummaryToCard } from "@/lib/utils";

export default function FavoritesPage() {
  const { user, role, isLoading: authLoading } = useAuth();
  const {
    savedItems,
    loading,
    error: errorMsg,
    needsDetailSync,
    refreshFavorites,
  } = useFavorites();

  const isTenant = Boolean(user && role === "Tenant" && getStoredToken());

  useEffect(() => {
    if (!authLoading && isTenant && needsDetailSync) {
      refreshFavorites(true);
    }
  }, [authLoading, isTenant, needsDetailSync, refreshFavorites]);

  const favListings: PropertyListing[] = useMemo(
    () =>
      savedItems.map((s) => ({
        ...mapListingSummaryToCard(s.listing),
        id: String(s.listingId),
        createdAt: s.createdAt,
      })),
    [savedItems]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-rose-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Heart className="w-4 h-4 fill-current" />
            <span>Bộ sưu tập cá nhân (Saved Listings)</span>
          </div>
          <h1 className="font-heading text-2xl font-black text-ink-primary tracking-tight">
            Danh Sách Phòng Đã Lưu Yêu Thích
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Theo dõi nhanh các tin phòng bạn quan tâm để dễ dàng so sánh hoặc đặt lịch xem.
          </p>
        </div>

        {isTenant && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink-secondary bg-subtle border border-stone-200 px-3 py-1.5 rounded-xl">
              {favListings.length} phòng đã lưu
            </span>
          </div>
        )}
      </div>

      {!authLoading && !isTenant ? (
        <EmptyState
          icon={<LogIn className="w-6 h-6 text-primary-600" aria-hidden="true" />}
          title={user ? "Chức năng dành riêng cho tài khoản Người thuê" : "Vui lòng đăng nhập để xem tin đã lưu"}
          description={
            user
              ? "Tài khoản hiện tại không phải vai trò Người thuê (Tenant) nên không có danh sách tin đã lưu."
              : "Đăng nhập tài khoản Người thuê để lưu và đồng bộ danh sách phòng yêu thích."
          }
          action={
            !user ? (
              <Link
                href="/auth/login?redirect=/tenant/favorites"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card"
              >
                <span>Đăng nhập ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : undefined
          }
        />
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={() => refreshFavorites(true)} />
      ) : favListings.length === 0 && !loading ? (
        <EmptyState
          icon={<Heart className="w-6 h-6 text-rose-600" aria-hidden="true" />}
          title="Bạn chưa lưu tin phòng nào"
          description="Khám phá danh sách phòng trọ và bấm vào biểu tượng trái tim để lưu lại phòng bạn yêu thích."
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {favListings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              isFavorite={true}
            />
          ))}
        </div>
      )}
    </div>
  );
}
