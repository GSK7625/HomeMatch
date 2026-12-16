"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { searchParamsFor } from "@/features/listings/search-params";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import { listingsApi, catalogsApi } from "@/lib/api-client";
import { PropertyListing, ProvinceDto } from "@/types";
import { ListingCard } from "@/features/listings/ListingCard";
import { Select } from "@/components/Select";
import { EmptyState, Skeleton } from "@/components/FeedbackStates";
import {
  Search,
  MapPin,
  Building,
  ShieldCheck,
  Zap,
  ArrowRight,
  FileText,
  Star,
} from "lucide-react";
import { cn, getListingDetailPath, mapListingSummaryToCard } from "@/lib/utils";

export default function HomePage() {
  const router = useRouter();
  const { role } = useAuth();
  const { savedIds } = useFavorites();
  const [listings, setListings] = useState<PropertyListing[]>([]);

  useEffect(() => {
    if (role === "Landlord") {
      router.replace("/landlord/dashboard");
    }
  }, [role, router]);

  // Search State
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("all");
  const [provinces, setProvinces] = useState<ProvinceDto[]>([]);
  useEffect(() => { catalogsApi.getProvinces().then(res => { if (res.isSuccess && res.data) setProvinces(res.data); }); }, []);
  const [city, setCity] = useState("Tất cả");
  const [keyword, setKeyword] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);

  const [isLoadingListings, setIsLoadingListings] = useState(true);

  useEffect(() => {
    let isMounted = true;
    listingsApi
      .getPublicListings(20)
      .then((res) => {
        if (!isMounted) return;
        if (res.isSuccess && res.data && res.data.length > 0) {
          const mapped: PropertyListing[] = res.data.map((b) => mapListingSummaryToCard(b));
          setListings(mapped);
        } else {
          setListings([]);
        }
      })
      .catch(() => {
        if (isMounted) setListings([]);
      })
      .finally(() => {
        if (isMounted) setIsLoadingListings(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = searchParamsFor({});
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (city !== "Tất cả") params.set("provinceCode", city);
    if (activeCategoryTab !== "all") params.set("propertyType", activeCategoryTab);
    const qs = params.toString();
    router.push(qs ? `/listings?${qs}` : "/listings");
  };

  const displayListings = listings.slice(0, 6);

  const [quickKeywordMatches, setQuickKeywordMatches] = useState<PropertyListing[]>([]);
  useEffect(() => {
    let active = true;
    if (!keyword.trim()) { setQuickKeywordMatches([]); return; }
    const timer = setTimeout(async () => {
      const propertyType = activeCategoryTab !== "all" ? activeCategoryTab : undefined;
      const result = await listingsApi.searchListings({
        keyword: keyword.trim(),
        provinceCode: city !== "Tất cả" ? city : undefined,
        propertyType,
        pageSize: 5,
      });
      if (active) setQuickKeywordMatches(result.isSuccess && result.data ? result.data.items.map(mapListingSummaryToCard) : []);
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [keyword, city, activeCategoryTab]);

  if (role === "Landlord") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto animate-pulse shadow-card">
            <Building className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-ink-primary">
            Đang chuyển đến Kênh Quản Lý Dành Cho Chủ Nhà...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12 sm:gap-16 pb-12 sm:pb-20">
      {/* Hero Section */}
      <section className="relative bg-stone-900 text-white pt-10 pb-16 sm:pt-14 sm:pb-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Warm architectural grid & subtle Pine Teal / Terracotta ambient glow */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#d6d3d1_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 -right-24 w-96 h-96 bg-accent-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-5xl mx-auto text-center space-y-6">
          <h1 className="font-heading text-3xl sm:text-5xl lg:text-[44px] font-bold tracking-tight leading-tight text-white">
            Thuê Phòng Trọ &amp; Căn Hộ <br className="hidden sm:inline" />
            <span className="text-primary-200">
              Trực Tiếp Từ Chủ Nhà Uy Tín
            </span>
          </h1>

          <p className="max-w-xl mx-auto text-sm sm:text-base text-stone-300 font-normal leading-relaxed">
            Thuê phòng trực tiếp từ chủ nhà, minh bạch chi phí và an tâm tiền cọc.
          </p>

          {/* Search Box with Tabs */}
          <div className="mt-8 pt-2 max-w-4xl mx-auto">
            <div className="bg-surface rounded-2xl p-4 sm:p-6 shadow-popover text-ink-primary border border-stone-200 text-left">
              {/* Category tabs */}
              <div className="flex flex-wrap items-center gap-2 pb-3 mb-4 border-b border-stone-200">
                {[
                  { id: "all", label: "Tất cả" },
                  { id: "BOARDING_HOUSE", label: "Dãy trọ" },
                  { id: "APARTMENT", label: "Chung cư" },
                  { id: "SERVICED_APARTMENT", label: "Căn hộ dịch vụ" },
                  { id: "HOMESTAY", label: "Homestay" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={activeCategoryTab === tab.id}
                    onClick={() => setActiveCategoryTab(tab.id)}
                    className={cn(
                      "min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                      activeCategoryTab === tab.id
                        ? "bg-primary-600 text-white shadow-card"
                        : "bg-subtle text-ink-secondary hover:bg-stone-200/70"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Main inputs */}
              <form
                onSubmit={handleSearchSubmit}
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end"
              >
                {/* Keyword */}
                <div className="sm:col-span-2 min-w-0 relative">
                  <label
                    htmlFor="home-keyword-input"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Từ khóa tìm kiếm
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="home-keyword-input"
                      type="text"
                      placeholder="Tiêu đề, tên tòa nhà, địa chỉ..."
                      value={keyword}
                      onFocus={() => setSearchDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setSearchDropdownOpen(false), 180)}
                      onChange={(e) => {
                        setKeyword(e.target.value);
                        setSearchDropdownOpen(true);
                      }}
                      className="w-full h-11 sm:h-10 pl-9 pr-3 text-base sm:text-sm font-medium rounded-lg border border-stone-300 bg-surface text-ink-primary focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20 transition-colors placeholder:font-normal placeholder:text-ink-muted"
                    />
                  </div>

                  {searchDropdownOpen && keyword.trim().length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface rounded-xl border border-stone-200 shadow-popover z-30 overflow-hidden">
                      {quickKeywordMatches.length > 0 ? (
                        <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
                          {quickKeywordMatches.map((item) => (
                            <Link
                              key={item.id}
                              href={getListingDetailPath(item.id, item.slug)}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-primary-50/70 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-ink-primary truncate">
                                  {item.title}
                                </p>
                                <p className="text-xs text-ink-muted truncate">
                                  {item.address} • {item.roomType}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-primary-700 tabular-nums shrink-0">
                                {(item.price / 1000000).toFixed(1)} tr
                              </span>
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <div className="px-3.5 py-3 text-xs text-ink-secondary">
                          Nhấn &ldquo;Tìm phòng&rdquo; để tìm kiếm trên toàn hệ thống cho từ khóa{" "}
                          <span className="font-bold text-ink-primary">&ldquo;{keyword.trim()}&rdquo;</span>
                        </div>
                      )}
                      <button
                        type="submit"
                        className="w-full min-h-[40px] px-3.5 py-2 bg-subtle hover:bg-primary-50 text-xs font-semibold text-primary-700 border-t border-stone-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xem tất cả kết quả cho &ldquo;{keyword.trim()}&rdquo;</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* City */}
                <div className="sm:col-span-1 min-w-0">
                  <Select
                    id="home-city-select"
                    label="Tỉnh / Thành phố"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    leftIcon={<MapPin className="w-4 h-4" aria-hidden="true" />}
                  >
                    <option value="Tất cả">Tất cả địa điểm</option>
                    {provinces.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.fullName || p.name}
                      </option>
                    ))}
                  </Select>
                </div>

                {/* Submit button */}
                <div className="sm:col-span-1 flex items-end">
                  <button
                    type="submit"
                    className="w-full h-11 sm:h-10 px-6 rounded-lg font-semibold text-sm text-white bg-accent-600 hover:bg-accent-700 active:bg-accent-800 shadow-card transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:ring-offset-2"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>Tìm phòng</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Social Proof Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 max-w-4xl mx-auto text-left sm:text-center">
            <div className="p-3.5 bg-white/5 rounded-xl border border-white/10">
              <span className="block text-2xl font-bold text-white tabular-nums">50,000+</span>
              <span className="text-xs text-stone-300">Khách thuê tin cậy</span>
            </div>
            <div className="p-3.5 bg-white/5 rounded-xl border border-white/10">
              <span className="block text-2xl font-bold text-emerald-300 tabular-nums">100%</span>
              <span className="text-xs text-stone-300">Phòng đã duyệt PCCC &amp; an ninh</span>
            </div>
            <div className="p-3.5 bg-white/5 rounded-xl border border-white/10">
              <span className="block text-2xl font-bold text-primary-200 tabular-nums">0 VNĐ</span>
              <span className="text-xs text-stone-300">Hoàn toàn không phí môi giới</span>
            </div>
            <div className="p-3.5 bg-white/5 rounded-xl border border-white/10">
              <span className="inline-flex items-center gap-1 text-2xl font-bold text-amber-300 tabular-nums">
                <span>4.9 / 5.0</span>
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" aria-hidden="true" />
              </span>
              <span className="block text-xs text-stone-300">Đánh giá hài lòng thực tế</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section: 3 Gold Guarantees of HomeMatch */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full -mt-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-surface p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-card">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-ink-primary text-base mb-1">
                100% Ảnh Thật &amp; Kiểm Duyệt
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Đội ngũ HomeMatch trực tiếp xác minh thực địa giấy tờ chủ nhà và tình trạng phòng,
                nói không với tin ảo câu view.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-ink-primary text-base mb-1">
                Minh Bạch Đơn Giá Điện Nước
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Toàn bộ đơn giá điện, nước, phí wifi, rác được công khai niêm yết rõ ràng trước khi
                đặt cọc, không phát sinh chi phí ngầm.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-accent-50 border border-accent-200 text-accent-700 flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-ink-primary text-base mb-1">
                Hợp Đồng Bảo Vệ Tiền Cọc
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Hợp đồng thuê điện tử chuẩn pháp lý, số hóa lịch sử thanh toán giúp bảo vệ quyền lợi
                người thuê khi thanh lý phòng.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Listings Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
          <div className="min-w-0">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary tracking-tight">
              Danh sách phòng trọ và căn hộ
            </h2>
          </div>
          <Link
            href="/listings"
            className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 border border-primary-100 px-4 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <span>Xem tất cả tin</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {isLoadingListings ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-surface border border-stone-200 rounded-xl p-4 space-y-3 shadow-card"
              >
                <Skeleton className="h-44 w-full" rounded="lg" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : displayListings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayListings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isFavorite={savedIds.has(listing.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Building className="w-6 h-6 text-ink-muted" aria-hidden="true" />}
            title="Chưa có tin đăng nào"
            description="Các tin đăng mới nhất sẽ tự động hiển thị khi chủ nhà đăng phòng."
          />
        )}
      </section>

      {/* Social Proof & Customer Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <div className="flex items-center justify-center gap-1 text-amber-500 mb-2" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} className="w-5 h-5 fill-current" />
            ))}
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Khách Thuê &amp; Chủ Nhà Nói Gì Về HomeMatch?
          </h2>
          <p className="text-sm text-ink-secondary mt-2">
            Hơn 1,200 đánh giá 5 sao từ cộng đồng người thuê và chủ trọ trên toàn quốc
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-surface p-6 rounded-xl border border-stone-200 shadow-card flex flex-col justify-between h-full">
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="flex items-center gap-1 text-amber-500" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed italic flex-1">
                &ldquo;Tìm phòng qua HomeMatch rất an tâm vì thông tin và hình ảnh sát thực tế. Đặt
                lịch xem phòng nhanh chóng, trực tiếp với chủ trọ mà không lo bị môi giới lừa cọc.&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-stone-200 mt-4">
              <div className="w-9 h-9 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                K
              </div>
              <div>
                <h3 className="font-semibold text-sm text-ink-primary">Đỗ Trung Kiên</h3>
                <span className="text-xs text-ink-muted">Người thuê trọ Cầu Giấy</span>
              </div>
            </div>
          </div>

          <div className="bg-surface p-6 rounded-xl border border-stone-200 shadow-card flex flex-col justify-between h-full">
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="flex items-center gap-1 text-amber-500" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed italic flex-1">
                &ldquo;Quản lý phòng trọ và hóa đơn điện nước tiện lợi hơn hẳn. Cuối tháng hệ thống tự
                động tổng hợp số liệu và gửi hóa đơn, theo dõi công nợ rất rõ ràng và chuẩn xác.&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-stone-200 mt-4">
              <div className="w-9 h-9 rounded-full bg-stone-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                H
              </div>
              <div>
                <h3 className="font-semibold text-sm text-ink-primary">Nguyễn Văn Hùng</h3>
                <span className="text-xs text-ink-muted">Chủ tòa nhà 12 phòng Cầu Giấy</span>
              </div>
            </div>
          </div>

          <div className="bg-surface p-6 rounded-xl border border-stone-200 shadow-card flex flex-col justify-between h-full">
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="flex items-center gap-1 text-amber-500" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed italic flex-1">
                &ldquo;Tính năng so sánh phòng cực kỳ hữu ích! Mình đối chiếu dễ dàng chi tiết giá
                điện, nước, diện tích và tiện ích giữa các phòng gần trường trước khi đặt cọc giữ chỗ.&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-stone-200 mt-4">
              <div className="w-9 h-9 rounded-full bg-accent-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                T
              </div>
              <div>
                <h3 className="font-semibold text-sm text-ink-primary">Trần Phương Thảo</h3>
                <span className="text-xs text-ink-muted">Sinh viên ĐH Ngoại Thương</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
