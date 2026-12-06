"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { searchParamsFor } from "@/features/listings/search-params";
import { useSearchParams } from "next/navigation";
import { listingsApi, catalogsApi } from "@/lib/api-client";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import { MapViewportBounds, PropertyListing, ProvinceDto, WardDto, AmenityDto, RoomTypeDto } from "@/types";
import { ListingCard } from "@/features/listings/ListingCard";
import { useToast } from "@/components/Toast";
import {
  Search,
  SlidersHorizontal,
  Grid,
  List,
  Map as MapIcon,
  X,
  Loader2,
  Navigation,
} from "lucide-react";
import { cn, mapListingSummaryToCard, mapMapPinToCard, normalizeLocationName } from "@/lib/utils";
import { ListingsInteractiveMap } from "@/components/ListingsInteractiveMap";

const ROOM_TYPE_OPTIONS = [
  { code: "", label: "Tất cả loại phòng" },
  { code: "SINGLE", label: "Phòng trọ đơn" },
  { code: "STUDIO", label: "Phòng Studio / CCMN" },
  { code: "1B1B", label: "Căn hộ 1 phòng ngủ (1B1B)" },
  { code: "2B1B", label: "Căn hộ 2 phòng ngủ (2B1B)" },
  { code: "DORMITORY", label: "Ký túc xá / Ở ghép" },
] as const;

function normalizeRoomTypeParam(raw: string | null): string {
  if (!raw || raw === "all") return "";
  if (raw === "Chung cư mini" || raw === "Căn hộ dịch vụ") return "";
  const upper = raw.trim().toUpperCase();
  if (upper === "SINGLE" || upper === "STUDIO" || upper === "1B1B" || upper === "2B1B" || upper === "DORMITORY") {
    return upper;
  }
  const lower = raw.trim().toLowerCase();
  if (lower === "phòng trọ") return "SINGLE";
  if (lower === "studio" || lower === "chung cư mini") return "STUDIO";
  if (lower === "căn hộ dịch vụ") return "1B1B";
  if (lower === "ở ghép") return "DORMITORY";
  return "";
}

function parseAmenityIds(values: string[]): number[] {
  return values.map(Number).filter((id) => Number.isInteger(id) && id > 0);
}

function resolveRangeBounds(priceRange: string, areaRange: string) {
  let minPrice: number | undefined;
  let maxPrice: number | undefined;
  if (priceRange === "under3") maxPrice = 3000000;
  else if (priceRange === "3to5") {
    minPrice = 3000000;
    maxPrice = 5000000;
  } else if (priceRange === "5to8") {
    minPrice = 5000000;
    maxPrice = 8000000;
  } else if (priceRange === "over8") minPrice = 8000000;

  let minArea: number | undefined;
  let maxArea: number | undefined;
  if (areaRange === "under25") maxArea = 25;
  else if (areaRange === "25to40") {
    minArea = 25;
    maxArea = 40;
  } else if (areaRange === "over40") minArea = 40;

  return { minPrice, maxPrice, minArea, maxArea };
}

function ListingsContent() {
  const searchParams = useSearchParams();
  const { user, role } = useAuth();
  const { showToast } = useToast();

  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mapResult, setMapResult] = useState<{
    items: PropertyListing[];
    totalCount: number | null;
    truncated: boolean;
    filterKey: string;
  }>({
    items: [],
    totalCount: null,
    truncated: false,
    filterKey: "",
  });
  const [isLoadingMap, setIsLoadingMap] = useState(false);
  const [mapViewport, setMapViewport] = useState<MapViewportBounds | null>(null);

  const [provinces, setProvinces] = useState<ProvinceDto[]>([]);
  const [wards, setWards] = useState<WardDto[]>([]);
  const [catalogAmenities, setCatalogAmenities] = useState<AmenityDto[]>([]);
  const [catalogRoomTypes, setCatalogRoomTypes] = useState<RoomTypeDto[]>([]);

  const initialQueryKeyword =
    searchParams.get("keyword") ||
    searchParams.get("q") ||
    (searchParams.get("district") && searchParams.get("district") !== "Tất cả"
      ? searchParams.get("district")!
      : "");

  const [keyword, setKeyword] = useState(initialQueryKeyword);
  const [debouncedKeyword, setDebouncedKeyword] = useState(initialQueryKeyword.trim());
  const [cityParam, setCityParam] = useState(searchParams.get("city") || "Tất cả");
  const [provinceCode, setProvinceCode] = useState(searchParams.get("provinceCode") || "");
  const [wardCode, setWardCode] = useState(searchParams.get("wardCode") || "");
  const [occupants, setOccupants] = useState<number>(Number(searchParams.get("occupants")) || 0);
  const [propertyType, setPropertyType] = useState(searchParams.get("propertyType") || (searchParams.get("roomType") === "Chung cư mini" ? "APARTMENT" : searchParams.get("roomType") === "Căn hộ dịch vụ" ? "SERVICED_APARTMENT" : ""));
  const [radiusMeters, setRadiusMeters] = useState(3000);
  const [selectedRoomType, setSelectedRoomType] = useState<string>(
    normalizeRoomTypeParam(searchParams.get("roomType"))
  );
  const [priceRange, setPriceRange] = useState(searchParams.get("price") || "all");
  const [areaRange, setAreaRange] = useState(searchParams.get("area") || "all");
  const [selectedAmenityIds, setSelectedAmenityIds] = useState<number[]>(parseAmenityIds(searchParams.getAll("amenityIds")));
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showMap, setShowMap] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page")) || 1));
  const pageSize = 9;

  const { savedIds } = useFavorites();
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (propertyType) count++;
    if (userCoords) count++;
    if (provinceCode) count++;
    if (wardCode) count++;
    if (selectedRoomType) count++;
    if (priceRange !== "all") count++;
    if (areaRange !== "all") count++;
    if (occupants > 0) count++;
    count += selectedAmenityIds.length;
    return count;
  }, [propertyType, userCoords, provinceCode, wardCode, selectedRoomType, priceRange, areaRange, occupants, selectedAmenityIds]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    const nextKw = searchParams.get("keyword") ?? searchParams.get("q") ?? "";
    const nextCity = searchParams.get("city") || "Tất cả";
    const nextDistrict = searchParams.get("district") || "";
    const effectiveKw =
      nextKw || (nextDistrict && nextDistrict !== "Tất cả" ? nextDistrict : "");
    const nextProvinceCode = searchParams.get("provinceCode") || "";
    const nextWardCode = searchParams.get("wardCode") || "";
    const nextRoomType = normalizeRoomTypeParam(searchParams.get("roomType"));
    const nextPrice = searchParams.get("price") || "all";

    setKeyword(effectiveKw);
    setDebouncedKeyword(effectiveKw.trim());
    setCityParam(nextCity);
    setProvinceCode(nextProvinceCode);
    setWardCode(nextWardCode);
    setPropertyType(searchParams.get("propertyType") || (searchParams.get("roomType") === "Chung cư mini" ? "APARTMENT" : searchParams.get("roomType") === "Căn hộ dịch vụ" ? "SERVICED_APARTMENT" : ""));
    setSelectedRoomType(nextRoomType);
    setPriceRange(nextPrice);
    setOccupants(Number(searchParams.get("occupants")) || 0);
    setAreaRange(searchParams.get("area") || "all");
    setSelectedAmenityIds(parseAmenityIds(searchParams.getAll("amenityIds")));
    setPage(Math.max(1, Number(searchParams.get("page")) || 1));
  }, [searchParams]);

  useEffect(() => {
    catalogsApi.getProvinces().then((res) => {
      if (res.isSuccess && res.data) setProvinces(res.data);
    }).catch(() => null);
    catalogsApi.getAmenities().then((res) => {
      if (res.isSuccess && res.data) setCatalogAmenities(res.data);
    }).catch(() => null);
    catalogsApi.getRoomTypes().then((res) => {
      if (res.isSuccess && res.data) setCatalogRoomTypes(res.data);
    }).catch(() => null);
  }, []);

  useEffect(() => {
    if (provinces.length === 0 || cityParam === "Tất cả" || provinceCode) return;
    const matched = provinces.find(
      (p) =>
        normalizeLocationName(p.name) === normalizeLocationName(cityParam) ||
        normalizeLocationName(p.fullName) === normalizeLocationName(cityParam)
    );
    if (matched) {
      setProvinceCode(matched.code);
      setCityParam("Tất cả");
    }
  }, [provinces, cityParam, provinceCode]);

  useEffect(() => {
    if (!provinceCode) {
      setWards([]);
      setWardCode("");
      return;
    }
    catalogsApi.getWards(provinceCode).then((res) => {
      if (res.isSuccess && res.data) setWards(res.data);
    }).catch(() => null);
  }, [provinceCode]);

  const handleNearMe = () => {
    if (!navigator.geolocation) { showToast("Trình duyệt không hỗ trợ định vị.", "error"); return; }
    showToast("Đang lấy vị trí...", "info");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setUserCoords({ lat: coords.latitude, lng: coords.longitude });
      setMapViewport(null);
      setShowMap(true);
      setPage(1);
    }, () => showToast("Không lấy được vị trí. Hãy cấp quyền và thử lại.", "error"),
    { timeout: 10000, enableHighAccuracy: true });
  };

  const mapFilterKey = useMemo(
    () =>
      JSON.stringify({
        debouncedKeyword,
        propertyType,
        lat: userCoords?.lat ?? null,
        lng: userCoords?.lng ?? null,
        radiusMeters,
        provinceCode,
        wardCode,
        priceRange,
        areaRange,
        selectedRoomType,
        occupants,
        amenities: selectedAmenityIds,
      }),
    [
      debouncedKeyword,
      propertyType,
      userCoords,
      radiusMeters,
      provinceCode,
      wardCode,
      priceRange,
      areaRange,
      selectedRoomType,
      occupants,
      selectedAmenityIds,
    ]
  );

  useEffect(() => {
    setMapViewport(null);
  }, [mapFilterKey]);

  const handleMapBoundsChange = useCallback((bounds: MapViewportBounds) => {
    setMapViewport(bounds);
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function fetchListings() {
      setIsLoading(true);
      setErrorMsg(null);

      const { minPrice, maxPrice, minArea, maxArea } = resolveRangeBounds(priceRange, areaRange);

      try {
        const searchRes = await listingsApi.searchListings({
          keyword: debouncedKeyword || undefined,
          propertyType: propertyType || undefined, latitude: userCoords?.lat, longitude: userCoords?.lng,
          radiusMeters: userCoords ? radiusMeters : undefined,
          provinceCode: provinceCode || undefined,
          wardCode: wardCode || undefined,
          minPrice,
          maxPrice,
          minArea,
          maxArea,
          roomType: selectedRoomType || undefined,
          occupants: occupants > 0 ? occupants : undefined,
          amenityIds: selectedAmenityIds.length > 0 ? selectedAmenityIds : undefined,
          page,
          pageSize,
        });

        if (!isMounted) return;
        if (searchRes.isSuccess && searchRes.data) {
          setListings(searchRes.data.items.map(mapListingSummaryToCard));
          setTotalCount(searchRes.data.totalCount);
        } else {
          setListings([]);
          setTotalCount(0);
          setErrorMsg(searchRes.error?.message || "Không thể tải danh sách phòng từ máy chủ.");
        }
      } catch {
        if (!isMounted) return;
        setListings([]);
        setTotalCount(0);
        setErrorMsg("Lỗi kết nối máy chủ khi tìm kiếm phòng.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchListings();
    return () => {
      isMounted = false;
    };
  }, [
    debouncedKeyword, propertyType, userCoords, radiusMeters,
    provinceCode,
    wardCode,
    priceRange,
    areaRange,
    selectedRoomType,
    occupants,
    selectedAmenityIds,
    page,
  ]);

  useEffect(() => {
    if (!showMap) return;
    let isMounted = true;
    const requestFilterKey = mapFilterKey;
    const { minPrice, maxPrice, minArea, maxArea } = resolveRangeBounds(priceRange, areaRange);

    const timer = setTimeout(async () => {
      setIsLoadingMap(true);
      try {
        const res = await listingsApi.getMapPins({
          keyword: debouncedKeyword || undefined,
          propertyType: propertyType || undefined,
          latitude: userCoords?.lat,
          longitude: userCoords?.lng,
          radiusMeters: userCoords ? radiusMeters : undefined,
          provinceCode: provinceCode || undefined,
          wardCode: wardCode || undefined,
          minPrice,
          maxPrice,
          minArea,
          maxArea,
          roomType: selectedRoomType || undefined,
          occupants: occupants > 0 ? occupants : undefined,
          amenityIds: selectedAmenityIds.length > 0 ? selectedAmenityIds : undefined,
          minLat: mapViewport?.minLat,
          maxLat: mapViewport?.maxLat,
          minLng: mapViewport?.minLng,
          maxLng: mapViewport?.maxLng,
          limit: 200,
        });

        if (!isMounted) return;
        if (res.isSuccess && res.data) {
          setMapResult({
            items: res.data.items.map(mapMapPinToCard),
            totalCount: res.data.totalCount,
            truncated: res.data.truncated,
            filterKey: requestFilterKey,
          });
        } else {
          setMapResult({
            items: [],
            totalCount: 0,
            truncated: false,
            filterKey: requestFilterKey,
          });
        }
      } catch {
        if (!isMounted) return;
        setMapResult({
          items: [],
          totalCount: 0,
          truncated: false,
          filterKey: requestFilterKey,
        });
      } finally {
        if (isMounted) setIsLoadingMap(false);
      }
    }, mapViewport ? 250 : 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [
    showMap,
    mapFilterKey,
    mapViewport,
    debouncedKeyword,
    propertyType,
    userCoords,
    radiusMeters,
    provinceCode,
    wardCode,
    priceRange,
    areaRange,
    selectedRoomType,
    occupants,
    selectedAmenityIds,
  ]);

  useEffect(() => {
    const next = searchParamsFor({ keyword: debouncedKeyword, provinceCode, wardCode, propertyType,
      roomType: selectedRoomType, price: priceRange, area: areaRange, occupants: occupants || undefined,
      amenityIds: selectedAmenityIds, page: page > 1 ? page : undefined,
      city: !provinceCode && cityParam !== "Tất cả" ? cityParam : undefined });
    if (window.location.search.slice(1) !== next.toString())
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${next.size ? "?" + next : ""}`);
  }, [debouncedKeyword, provinceCode, wardCode, propertyType, selectedRoomType, priceRange, areaRange, occupants, selectedAmenityIds, page, cityParam]);

  const toggleAmenityId = (amenityId: number) => {
    setSelectedAmenityIds((prev) =>
      prev.includes(amenityId) ? prev.filter((id) => id !== amenityId) : [...prev, amenityId]
    );
    setPage(1);
  };

  const resetFilters = () => {
    setKeyword("");
    setPropertyType(""); setUserCoords(null);
    setDebouncedKeyword("");
    setCityParam("Tất cả");
    setProvinceCode("");
    setWardCode("");
    setOccupants(0);
    setSelectedRoomType("");
    setPriceRange("all");
    setAreaRange("all");
    setSelectedAmenityIds([]);
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const quickAmenityIds = useMemo(() => {
    const findByKeyword = (kw: string) =>
      catalogAmenities.find((a) => a.name.toLowerCase().includes(kw.toLowerCase()));
    return {
      washingMachine: findByKeyword("máy giặt"),
      balcony: findByKeyword("ban công"),
      pets: findByKeyword("thú cưng"),
    };
  }, [catalogAmenities]);

  const renderFilterFormContent = () => (
    <>
      <div>
        <label className="block text-xs font-bold mb-2">Loại bất động sản</label>
        <select className="w-full p-2 border rounded-xl" value={propertyType} onChange={e => { setPropertyType(e.target.value); setPage(1); }}>
          <option value="">Tất cả</option><option value="BOARDING_HOUSE">Dãy trọ</option>
          <option value="APARTMENT">Chung cư</option><option value="SERVICED_APARTMENT">Căn hộ dịch vụ</option><option value="HOMESTAY">Homestay</option>
        </select>
      </div>
      {userCoords && <div>
        <label className="block text-xs font-bold mb-2">Bán kính gần tôi</label>
        <select value={radiusMeters} onChange={e => { setRadiusMeters(Number(e.target.value)); setPage(1); }}>
          {[1000,3000,5000,10000].map(r => <option key={r} value={r}>{r / 1000} km</option>)}
        </select>
        <button className="ml-3 text-blue-600" onClick={() => { setUserCoords(null); setPage(1); }}>Tắt gần tôi</button>
      </div>}
      {/* Province (Backend Catalog) */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Tỉnh / Thành phố
        </label>
        <select
          value={provinceCode}
          onChange={(e) => {
            setProvinceCode(e.target.value);
            setWardCode("");
            setPage(1);
          }}
          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-medium"
        >
          <option value="">Tất cả địa điểm</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.fullName || p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Ward (Backend Catalog) */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Phường / Xã
        </label>
        <select
          value={wardCode}
          disabled={!provinceCode}
          onChange={(e) => {
            setWardCode(e.target.value);
            setPage(1);
          }}
          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-medium disabled:opacity-60"
        >
          <option value="">
            {provinceCode ? "Tất cả phường / xã" : "Chọn Tỉnh / Thành phố trước"}
          </option>
          {wards.map((w) => (
            <option key={w.code} value={w.code}>
              {w.fullName || w.name}
            </option>
          ))}
        </select>
      </div>

      {/* Occupants */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Số người ở tối thiểu
        </label>
        <select
          value={occupants}
          onChange={(e) => {
            setOccupants(Number(e.target.value));
            setPage(1);
          }}
          className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-medium"
        >
          <option value={0}>Không giới hạn</option>
          <option value={1}>1 người</option>
          <option value={2}>Từ 2 người</option>
          <option value={3}>Từ 3 người</option>
          <option value={4}>Từ 4 người trở lên</option>
        </select>
      </div>

      {/* Room Type (aligned with Backend Catalog / enum) */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Loại hình phòng
        </label>
        <div className="space-y-2 text-xs">
          {(catalogRoomTypes.length > 0
            ? [
                { code: "", label: "Tất cả loại phòng" },
                ...catalogRoomTypes.map((rt) => ({ code: rt.code, label: rt.name })),
              ]
            : ROOM_TYPE_OPTIONS
          ).map((opt) => (
            <label key={opt.code || "ALL"} className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="radio"
                name="roomType"
                checked={selectedRoomType === opt.code}
                onChange={() => {
                  setSelectedRoomType(opt.code);
                  setPage(1);
                }}
                className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
              />
              <span className="text-slate-700">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Khoảng giá thuê
        </label>
        <div className="space-y-2 text-xs">
          {[
            { id: "all", label: "Tất cả mức giá" },
            { id: "under3", label: "Dưới 3 triệu" },
            { id: "3to5", label: "3 - 5 triệu" },
            { id: "5to8", label: "5 - 8 triệu" },
            { id: "over8", label: "Trên 8 triệu" },
          ].map((p) => (
            <label key={p.id} className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="radio"
                name="price"
                checked={priceRange === p.id}
                onChange={() => {
                  setPriceRange(p.id);
                  setPage(1);
                }}
                className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
              />
              <span className="text-slate-700">{p.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Area Range */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Diện tích
        </label>
        <div className="space-y-2 text-xs">
          {[
            { id: "all", label: "Tất cả diện tích" },
            { id: "under25", label: "Dưới 25 m²" },
            { id: "25to40", label: "25 - 40 m²" },
            { id: "over40", label: "Trên 40 m²" },
          ].map((a) => (
            <label key={a.id} className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="radio"
                name="area"
                checked={areaRange === a.id}
                onChange={() => {
                  setAreaRange(a.id);
                  setPage(1);
                }}
                className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
              />
              <span className="text-slate-700">{a.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Amenities Pills (from Backend Catalog) */}
      {catalogAmenities.length > 0 && (
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Tiện ích đi kèm
          </label>
          <div className="flex flex-wrap gap-1.5">
            {catalogAmenities.map((amenity) => {
              const isChecked = selectedAmenityIds.includes(amenity.id);
              return (
                <button
                  key={amenity.id}
                  type="button"
                  onClick={() => toggleAmenityId(amenity.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors",
                    isChecked
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  {amenity.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 w-full flex-1">
      {/* Search Results Header Banner when filtering */}
      {(keyword.trim() || activeFilterCount > 0) && (
        <div className="mb-4 bg-blue-50/70 border border-blue-200/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Search className="w-4 h-4 text-blue-600 shrink-0" />
            <h1 className="text-sm font-black text-slate-900">
              {keyword.trim() ? (
                <>
                  Kết quả tìm kiếm cho{" "}
                  <span className="text-blue-700">&ldquo;{keyword.trim()}&rdquo;</span>
                </>
              ) : (
                "Kết quả lọc phòng phù hợp"
              )}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-blue-700 border border-blue-200 text-xs font-bold">
              {isLoading ? "Đang tải..." : errorMsg ? "Chưa tải được kết quả" : `${totalCount} phòng`}
            </span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Xóa điều kiện tìm kiếm</span>
          </button>
        </div>
      )}

      {/* Top Search & Actions bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs mb-6 sm:mb-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        <div className="relative w-full md:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm theo từ khóa, tên đường, tiêu đề tin..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
            className="w-full h-10 pl-10 pr-4 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="h-10 lg:hidden flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Bộ lọc</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-white text-blue-600 text-[10px] font-black flex items-center justify-center shrink-0">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Near me button */}
          <button
            onClick={handleNearMe}
            className="h-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200/80 transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="hidden sm:inline">Tìm phòng gần tôi</span>
            <span className="sm:hidden">Gần tôi</span>
          </button>

          {/* Map toggle */}
          <button
            onClick={() => {
              const next = !showMap;
              if (!next) {
                setMapViewport(null);
              }
              setShowMap(next);
              if (next) {
                setTimeout(() => {
                  document.getElementById("listings-map-section")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }, 100);
              }
            }}
            className={cn(
              "h-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0",
              showMap
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
            )}
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{showMap ? "Ẩn bản đồ" : "Xem trên bản đồ"}</span>
            <span className="sm:hidden">{showMap ? "Ẩn map" : "Bản đồ"}</span>
          </button>

          {/* View Mode */}
          <div className="hidden sm:inline-flex items-center h-10 border border-slate-200 rounded-xl p-1 bg-slate-50 shrink-0 gap-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={cn(
                "h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 transition-colors",
                viewMode === "grid" && "bg-white text-blue-600 shadow-xs"
              )}
              title="Xem dạng lưới"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={cn(
                "h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 transition-colors",
                viewMode === "list" && "bg-white text-blue-600 shadow-xs"
              )}
              title="Xem dạng danh sách"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar Filters + Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Filter - Desktop only */}
        <aside className="hidden lg:block lg:col-span-1 space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-6 sticky top-20">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                <span>Bộ Lọc Tìm Kiếm</span>
              </div>
              <button
                onClick={resetFilters}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Xóa tất cả
              </button>
            </div>

            {renderFilterFormContent()}
          </div>
        </aside>

        {/* Mobile Slide-Over Filter Drawer */}
        {isMobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
              onClick={() => setIsMobileFilterOpen(false)}
            />
            <div className="relative w-full max-w-sm sm:max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200">
              <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-white">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-900">Bộ Lọc Tìm Kiếm</h3>
                  {activeFilterCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
                  aria-label="Đóng bộ lọc"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {renderFilterFormContent()}
              </div>

              <div className="p-4 border-t border-slate-200 bg-white flex items-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50"
                >
                  Xóa tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-sm"
                >
                  {isLoading ? "Đang tải..." : errorMsg ? "Đóng bộ lọc" : `Xem ${totalCount} phòng`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Listings Result View */}
        <div className="lg:col-span-3 space-y-6">
          {/* Real Interactive PostGIS Leaflet Map */}
          {showMap && !errorMsg && (
            <div id="listings-map-section" className="scroll-mt-24 animate-in fade-in duration-200">
              <ListingsInteractiveMap
                listings={mapResult.items}
                totalCount={mapResult.totalCount}
                truncated={mapResult.truncated}
                isLoading={isLoadingMap}
                userLocation={userCoords}
                radiusMeters={userCoords ? radiusMeters : undefined}
                fitTriggerKey={mapFilterKey}
                pinsFilterKey={mapResult.filterKey}
                onBoundsChange={handleMapBoundsChange}
                onLocateMe={handleNearMe}
              />
            </div>
          )}

          {/* Quick Filter Chips */}
          <div className="flex flex-wrap items-center gap-2 pb-1 text-xs">
            <span className="text-slate-400 font-semibold text-[11px] whitespace-nowrap">Lọc nhanh:</span>
            <button
              onClick={() => {
                setPriceRange((prev) => (prev === "3to5" ? "all" : "3to5"));
                setPage(1);
              }}
              className={cn(
                "px-3 py-1.5 rounded-full font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5",
                priceRange === "3to5"
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>3 - 5 triệu/tháng</span>
              {priceRange === "3to5" && <X className="w-3 h-3 text-white/90 shrink-0" />}
            </button>
            {quickAmenityIds.washingMachine && (
              <button
                onClick={() => toggleAmenityId(quickAmenityIds.washingMachine!.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5",
                  selectedAmenityIds.includes(quickAmenityIds.washingMachine.id)
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                )}
              >
                <span>{quickAmenityIds.washingMachine.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.washingMachine.id) && (
                  <X className="w-3 h-3 text-white/90 shrink-0" />
                )}
              </button>
            )}
            {quickAmenityIds.balcony && (
              <button
                onClick={() => toggleAmenityId(quickAmenityIds.balcony!.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5",
                  selectedAmenityIds.includes(quickAmenityIds.balcony.id)
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                )}
              >
                <span>{quickAmenityIds.balcony.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.balcony.id) && (
                  <X className="w-3 h-3 text-white/90 shrink-0" />
                )}
              </button>
            )}
            {quickAmenityIds.pets && (
              <button
                onClick={() => toggleAmenityId(quickAmenityIds.pets!.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5",
                  selectedAmenityIds.includes(quickAmenityIds.pets.id)
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                )}
              >
                <span>{quickAmenityIds.pets.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.pets.id) && (
                  <X className="w-3 h-3 text-white/90 shrink-0" />
                )}
              </button>
            )}
            <button
              onClick={() => {
                setSelectedRoomType((prev) => (prev === "1B1B" ? "" : "1B1B"));
                setPage(1);
              }}
              className={cn(
                "px-3 py-1.5 rounded-full font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5",
                selectedRoomType === "1B1B"
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>Căn hộ 1B1B</span>
              {selectedRoomType === "1B1B" && <X className="w-3 h-3 text-white/90 shrink-0" />}
            </button>
          </div>

          {/* Results Summary */}
          <div className="flex items-center justify-between flex-wrap gap-4 pb-2">
            <div>
              <p className="text-sm font-bold text-slate-800">
                {isLoading ? "Đang tìm phòng phù hợp..." : errorMsg ? "Chưa tải được kết quả" : <>Tìm thấy <span className="text-blue-600 font-black">{totalCount}</span> phòng phù hợp</>}
              </p>
              {selectedAmenityIds.length > 0 && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Lọc theo:{" "}
                  {selectedAmenityIds
                    .map((id) => catalogAmenities.find((a) => a.id === id)?.name)
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          </div>

          {/* Listings List */}
          {isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
              <p className="text-xs font-medium text-slate-500">Đang tải danh sách phòng từ máy chủ...</p>
            </div>
          ) : errorMsg ? (
            <div className="bg-rose-50 rounded-2xl border border-rose-200 p-6 sm:p-10 text-center space-y-3">
              <p className="text-sm font-bold text-rose-700">{errorMsg}</p>
              <button
                onClick={resetFilters}
                className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 transition-colors"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-base">Không tìm thấy phòng nào</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Không có tin đăng nào phù hợp với các tiêu chí lọc hiện tại. Hãy thử bỏ chọn một số
                tiện ích hoặc mở rộng khoảng giá.
              </p>
              <button
                onClick={resetFilters}
                className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : (
            <div
              className={cn(
                "grid gap-6",
                viewMode === "grid" ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
              )}
            >
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  variant={viewMode}
                  isFavorite={savedIds.has(listing.id)}
                />
              ))}
            </div>
          )}

          {/* Server-side Pagination Controls */}
          {!isLoading && !errorMsg && totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-6">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                Trước
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={cn(
                    "w-8 h-8 rounded-lg text-xs font-bold transition-colors",
                    page === p ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  {p}
                </button>
              ))}
              <button
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                Sau
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-slate-500">Đang tải danh sách phòng...</div>}>
      <ListingsContent />
    </Suspense>
  );
}
