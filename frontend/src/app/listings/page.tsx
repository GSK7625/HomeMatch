"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { searchParamsFor } from "@/features/listings/search-params";
import { listingsApi, catalogsApi } from "@/lib/api-client";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import {
  MapViewportBounds,
  PropertyListing,
  ProvinceDto,
  WardDto,
  AmenityDto,
  RoomTypeDto,
} from "@/types";
import { ListingCard } from "@/features/listings/ListingCard";
import {
  AREA_RANGE_OPTIONS,
  ListingsFilterPanel,
  PRICE_RANGE_OPTIONS,
} from "@/features/listings/ListingsFilterPanel";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useDialogFocus } from "@/components/Modal";
import { CardSkeleton, EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { useToast } from "@/components/Toast";
import {
  Search,
  SlidersHorizontal,
  Grid,
  List,
  Map as MapIcon,
  X,
  Navigation,
  RotateCcw,
} from "lucide-react";
import {
  cn,
  formatFriendlyNetworkError,
  mapListingSummaryToCard,
  mapMapPinToCard,
  normalizeLocationName,
} from "@/lib/utils";

function MapLoadingSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10" rounded="lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-28" rounded="md" />
          <Skeleton className="h-10 w-10" rounded="md" />
        </div>
      </div>
      <Skeleton className="w-full h-[340px] sm:h-[420px]" rounded="lg" />
    </div>
  );
}

const DynamicListingsInteractiveMap = dynamic(
  () => import("@/components/ListingsInteractiveMap").then((mod) => mod.ListingsInteractiveMap),
  {
    ssr: false,
    loading: () => <MapLoadingSkeleton />,
  }
);

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  BOARDING_HOUSE: "Phòng trọ / Dãy trọ",
  APARTMENT: "Chung cư",
  SERVICED_APARTMENT: "Căn hộ dịch vụ",
  HOMESTAY: "Homestay",
};

function normalizeRoomTypeParam(raw: string | null): string {
  if (!raw || raw === "all") return "";
  if (raw === "Chung cư mini" || raw === "Căn hộ dịch vụ") return "";
  const upper = raw.trim().toUpperCase();
  if (
    upper === "SINGLE" ||
    upper === "STUDIO" ||
    upper === "1B1B" ||
    upper === "2B1B" ||
    upper === "DORMITORY"
  ) {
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

function formatFriendlySearchError(raw?: string | null): string {
  return formatFriendlyNetworkError(
    raw,
    "Không thể tải danh sách phòng từ máy chủ. Vui lòng thử lại sau ít phút.",
    "Không thể kết nối đến máy chủ dữ liệu. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau."
  );
}

function ListingsContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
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
  const [propertyType, setPropertyType] = useState(
    searchParams.get("propertyType") ||
      (searchParams.get("roomType") === "Chung cư mini"
        ? "APARTMENT"
        : searchParams.get("roomType") === "Căn hộ dịch vụ"
        ? "SERVICED_APARTMENT"
        : "")
  );
  const [radiusMeters, setRadiusMeters] = useState(3000);
  const [selectedRoomType, setSelectedRoomType] = useState<string>(
    normalizeRoomTypeParam(searchParams.get("roomType"))
  );
  const [priceRange, setPriceRange] = useState(searchParams.get("price") || "all");
  const [areaRange, setAreaRange] = useState(searchParams.get("area") || "all");
  const [selectedAmenityIds, setSelectedAmenityIds] = useState<number[]>(
    parseAmenityIds(searchParams.getAll("amenityIds"))
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showMap, setShowMap] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page")) || 1));
  const pageSize = 9;

  const { savedIds } = useFavorites();
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const mobileFilterRef = useDialogFocus(isMobileFilterOpen, () => setIsMobileFilterOpen(false));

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
  }, [
    propertyType,
    userCoords,
    provinceCode,
    wardCode,
    selectedRoomType,
    priceRange,
    areaRange,
    occupants,
    selectedAmenityIds,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    if (!isMobileFilterOpen) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setIsMobileFilterOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [isMobileFilterOpen]);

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
    setPropertyType(
      searchParams.get("propertyType") ||
        (searchParams.get("roomType") === "Chung cư mini"
          ? "APARTMENT"
          : searchParams.get("roomType") === "Căn hộ dịch vụ"
          ? "SERVICED_APARTMENT"
          : "")
    );
    setSelectedRoomType(nextRoomType);
    setPriceRange(nextPrice);
    setOccupants(Number(searchParams.get("occupants")) || 0);
    setAreaRange(searchParams.get("area") || "all");
    setSelectedAmenityIds(parseAmenityIds(searchParams.getAll("amenityIds")));
    setPage(Math.max(1, Number(searchParams.get("page")) || 1));
  }, [searchParams]);

  useEffect(() => {
    catalogsApi
      .getProvinces()
      .then((res) => {
        if (res.isSuccess && res.data) setProvinces(res.data);
      })
      .catch(() => null);
    catalogsApi
      .getAmenities()
      .then((res) => {
        if (res.isSuccess && res.data) setCatalogAmenities(res.data);
      })
      .catch(() => null);
    catalogsApi
      .getRoomTypes()
      .then((res) => {
        if (res.isSuccess && res.data) setCatalogRoomTypes(res.data);
      })
      .catch(() => null);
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
    catalogsApi
      .getWards(provinceCode)
      .then((res) => {
        if (res.isSuccess && res.data) setWards(res.data);
      })
      .catch(() => null);
  }, [provinceCode]);

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      showToast("Trình duyệt không hỗ trợ định vị.", "error");
      return;
    }
    showToast("Đang lấy vị trí...", "info");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserCoords({ lat: coords.latitude, lng: coords.longitude });
        setMapViewport(null);
        setShowMap(true);
        setPage(1);
      },
      () => showToast("Không lấy được vị trí. Hãy cấp quyền và thử lại.", "error"),
      { timeout: 10000, enableHighAccuracy: true }
    );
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
          setErrorMsg(formatFriendlySearchError(searchRes.error?.message));
        }
      } catch {
        if (!isMounted) return;
        setListings([]);
        setTotalCount(0);
        setErrorMsg(formatFriendlySearchError(null));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchListings();
    return () => {
      isMounted = false;
    };
  }, [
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
    page,
    retryNonce,
  ]);

  useEffect(() => {
    if (!showMap) return;
    let isMounted = true;
    const requestFilterKey = mapFilterKey;
    const { minPrice, maxPrice, minArea, maxArea } = resolveRangeBounds(priceRange, areaRange);

    const timer = setTimeout(
      async () => {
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
      },
      mapViewport ? 250 : 0
    );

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
    retryNonce,
  ]);

  useEffect(() => {
    const next = searchParamsFor({
      keyword: debouncedKeyword,
      provinceCode,
      wardCode,
      propertyType,
      roomType: selectedRoomType,
      price: priceRange,
      area: areaRange,
      occupants: occupants || undefined,
      amenityIds: selectedAmenityIds,
      page: page > 1 ? page : undefined,
      city: !provinceCode && cityParam !== "Tất cả" ? cityParam : undefined,
    });
    if (window.location.search.slice(1) !== next.toString()) {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${next.size ? "?" + next : ""}`
      );
    }
  }, [
    debouncedKeyword,
    provinceCode,
    wardCode,
    propertyType,
    selectedRoomType,
    priceRange,
    areaRange,
    occupants,
    selectedAmenityIds,
    page,
    cityParam,
  ]);

  const toggleAmenityId = (amenityId: number) => {
    setSelectedAmenityIds((prev) =>
      prev.includes(amenityId) ? prev.filter((id) => id !== amenityId) : [...prev, amenityId]
    );
    setPage(1);
  };

  const resetFilters = () => {
    setKeyword("");
    setPropertyType("");
    setUserCoords(null);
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

  const selectedProvinceName = useMemo(() => {
    if (!provinceCode) return "";
    const match = provinces.find((p) => p.code === provinceCode);
    return match ? match.fullName || match.name : "";
  }, [provinceCode, provinces]);

  const selectedWardName = useMemo(() => {
    if (!wardCode) return "";
    const match = wards.find((w) => w.code === wardCode);
    return match ? match.fullName || match.name : "";
  }, [wardCode, wards]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

    if (keyword.trim()) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: "${keyword.trim()}"`,
        onRemove: () => {
          setKeyword("");
          setDebouncedKeyword("");
          setPage(1);
        },
      });
    }
    if (userCoords) {
      chips.push({
        key: "nearMe",
        label: `Gần tôi (${radiusMeters / 1000} km)`,
        onRemove: () => {
          setUserCoords(null);
          setPage(1);
        },
      });
    }
    if (propertyType) {
      chips.push({
        key: "propertyType",
        label: PROPERTY_TYPE_LABELS[propertyType] || propertyType,
        onRemove: () => {
          setPropertyType("");
          setPage(1);
        },
      });
    }
    if (provinceCode && selectedProvinceName) {
      chips.push({
        key: "province",
        label: selectedProvinceName,
        onRemove: () => {
          setProvinceCode("");
          setWardCode("");
          setPage(1);
        },
      });
    }
    if (wardCode && selectedWardName) {
      chips.push({
        key: "ward",
        label: selectedWardName,
        onRemove: () => {
          setWardCode("");
          setPage(1);
        },
      });
    }
    if (occupants > 0) {
      chips.push({
        key: "occupants",
        label: `Từ ${occupants} người`,
        onRemove: () => {
          setOccupants(0);
          setPage(1);
        },
      });
    }
    if (selectedRoomType) {
      const rtLabel =
        catalogRoomTypes.find((r) => r.code === selectedRoomType)?.name ||
        (selectedRoomType === "1B1B" ? "Căn hộ 1B1B" : selectedRoomType);
      chips.push({
        key: "roomType",
        label: rtLabel,
        onRemove: () => {
          setSelectedRoomType("");
          setPage(1);
        },
      });
    }
    if (priceRange !== "all") {
      const priceLabel =
        PRICE_RANGE_OPTIONS.find((p) => p.id === priceRange)?.label || priceRange;
      chips.push({
        key: "price",
        label: priceLabel,
        onRemove: () => {
          setPriceRange("all");
          setPage(1);
        },
      });
    }
    if (areaRange !== "all") {
      const areaLabel = AREA_RANGE_OPTIONS.find((a) => a.id === areaRange)?.label || areaRange;
      chips.push({
        key: "area",
        label: areaLabel,
        onRemove: () => {
          setAreaRange("all");
          setPage(1);
        },
      });
    }
    for (const amenityId of selectedAmenityIds) {
      const name = catalogAmenities.find((a) => a.id === amenityId)?.name;
      if (name) {
        chips.push({
          key: `amenity-${amenityId}`,
          label: name,
          onRemove: () => toggleAmenityId(amenityId),
        });
      }
    }

    return chips;
  }, [
    keyword,
    userCoords,
    radiusMeters,
    propertyType,
    provinceCode,
    selectedProvinceName,
    wardCode,
    selectedWardName,
    occupants,
    selectedRoomType,
    catalogRoomTypes,
    priceRange,
    areaRange,
    selectedAmenityIds,
    catalogAmenities,
  ]);

  const filterPanelSharedProps = {
    activeFilterCount,
    propertyType,
    onPropertyTypeChange: (val: string) => {
      setPropertyType(val);
      setPage(1);
    },
    nearMeActive: Boolean(userCoords),
    radiusMeters,
    onRadiusMetersChange: (val: number) => {
      setRadiusMeters(val);
      setPage(1);
    },
    onClearNearMe: () => {
      setUserCoords(null);
      setPage(1);
    },
    provinceCode,
    onProvinceCodeChange: (val: string) => {
      setProvinceCode(val);
      setWardCode("");
      setPage(1);
    },
    wardCode,
    onWardCodeChange: (val: string) => {
      setWardCode(val);
      setPage(1);
    },
    occupants,
    onOccupantsChange: (val: number) => {
      setOccupants(val);
      setPage(1);
    },
    selectedRoomType,
    onRoomTypeChange: (val: string) => {
      setSelectedRoomType(val);
      setPage(1);
    },
    priceRange,
    onPriceRangeChange: (val: string) => {
      setPriceRange(val);
      setPage(1);
    },
    areaRange,
    onAreaRangeChange: (val: string) => {
      setAreaRange(val);
      setPage(1);
    },
    selectedAmenityIds,
    onToggleAmenityId: toggleAmenityId,
    provinces,
    wards,
    roomTypes: catalogRoomTypes,
    amenities: catalogAmenities,
    onResetAll: resetFilters,
  };

  return (
    <div className="bg-canvas min-h-screen w-full flex-1">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Permanent Page Header (always includes 1 <h1> in every state) */}
        <header className="space-y-1.5">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            {keyword.trim() ? (
              <>
                Kết quả tìm kiếm cho{" "}
                <span className="text-primary-700">&ldquo;{keyword.trim()}&rdquo;</span>
              </>
            ) : selectedProvinceName ? (
              `Phòng trọ & căn hộ tại ${selectedProvinceName}`
            ) : (
              "Tìm phòng trọ & căn hộ cho thuê"
            )}
          </h1>
          <p className="text-sm text-ink-muted">
            Khám phá phòng thật giá minh bạch, lọc theo tiện ích và xem vị trí trực quan trên bản đồ.
          </p>
        </header>

        {/* Top Search Toolbar + Quick Filters + Active Summary */}
        <section
          aria-label="Thanh tìm kiếm và lọc nhanh"
          className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card space-y-3.5"
        >
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="w-full lg:flex-1 lg:max-w-xl">
              <Input
                type="text"
                aria-label="Tìm theo từ khóa, tên đường, tiêu đề tin"
                placeholder="Tìm theo từ khóa, tên đường, khu vực..."
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
                rightIcon={
                  keyword ? (
                    <button
                      type="button"
                      onClick={() => {
                        setKeyword("");
                        setDebouncedKeyword("");
                        setPage(1);
                      }}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : undefined
                }
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <Button
                variant={activeFilterCount > 0 ? "primary" : "outline"}
                size="lg"
                onClick={() => setIsMobileFilterOpen(true)}
                leftIcon={<SlidersHorizontal className="w-4 h-4" aria-hidden="true" />}
                className="lg:hidden flex-1 sm:flex-initial whitespace-nowrap"
              >
                <span>
                  Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </span>
              </Button>

              <Button
                variant={userCoords ? "primary" : "outline"}
                size="lg"
                onClick={handleNearMe}
                aria-pressed={Boolean(userCoords)}
                leftIcon={<Navigation className="w-4 h-4" aria-hidden="true" />}
                className="flex-1 sm:flex-initial whitespace-nowrap"
              >
                <span className="hidden sm:inline">Tìm phòng gần tôi</span>
                <span className="sm:hidden">Gần tôi</span>
              </Button>

              <Button
                variant={showMap ? "primary" : "outline"}
                size="lg"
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
                aria-pressed={showMap}
                leftIcon={<MapIcon className="w-4 h-4" aria-hidden="true" />}
                className="flex-1 sm:flex-initial whitespace-nowrap"
              >
                <span className="hidden sm:inline">{showMap ? "Ẩn bản đồ" : "Xem trên bản đồ"}</span>
                <span className="sm:hidden">{showMap ? "Ẩn bản đồ" : "Bản đồ"}</span>
              </Button>
            </div>
          </div>

          {/* Quick Filters Bar */}
          <div className="flex items-center gap-2 pt-1 min-w-0">
            <span className="text-xs font-semibold text-ink-muted whitespace-nowrap shrink-0">
              Lọc nhanh:
            </span>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5">

            <button
              type="button"
              aria-pressed={priceRange === "under3"}
              onClick={() => {
                setPriceRange((prev) => (prev === "under3" ? "all" : "under3"));
                setPage(1);
              }}
              className={cn(
                "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                priceRange === "under3"
                  ? "bg-primary-600 text-white border-primary-600"
                  : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
              )}
            >
              <span>Dưới 3 triệu</span>
              {priceRange === "under3" && <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            </button>

            <button
              type="button"
              aria-pressed={priceRange === "3to5"}
              onClick={() => {
                setPriceRange((prev) => (prev === "3to5" ? "all" : "3to5"));
                setPage(1);
              }}
              className={cn(
                "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                priceRange === "3to5"
                  ? "bg-primary-600 text-white border-primary-600"
                  : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
              )}
            >
              <span>3 - 5 triệu/tháng</span>
              {priceRange === "3to5" && <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            </button>

            <button
              type="button"
              aria-pressed={selectedRoomType === "STUDIO"}
              onClick={() => {
                setSelectedRoomType((prev) => (prev === "STUDIO" ? "" : "STUDIO"));
                setPage(1);
              }}
              className={cn(
                "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                selectedRoomType === "STUDIO"
                  ? "bg-primary-600 text-white border-primary-600"
                  : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
              )}
            >
              <span>Studio</span>
              {selectedRoomType === "STUDIO" && (
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              aria-pressed={selectedRoomType === "1B1B"}
              onClick={() => {
                setSelectedRoomType((prev) => (prev === "1B1B" ? "" : "1B1B"));
                setPage(1);
              }}
              className={cn(
                "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                selectedRoomType === "1B1B"
                  ? "bg-primary-600 text-white border-primary-600"
                  : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
              )}
            >
              <span>Căn hộ 1B1B</span>
              {selectedRoomType === "1B1B" && (
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>

            {quickAmenityIds.washingMachine && (
              <button
                type="button"
                aria-pressed={selectedAmenityIds.includes(quickAmenityIds.washingMachine.id)}
                onClick={() => toggleAmenityId(quickAmenityIds.washingMachine!.id)}
                className={cn(
                  "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                  selectedAmenityIds.includes(quickAmenityIds.washingMachine.id)
                    ? "bg-primary-600 text-white border-primary-600"
                    : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                )}
              >
                <span>{quickAmenityIds.washingMachine.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.washingMachine.id) && (
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}

            {quickAmenityIds.balcony && (
              <button
                type="button"
                aria-pressed={selectedAmenityIds.includes(quickAmenityIds.balcony.id)}
                onClick={() => toggleAmenityId(quickAmenityIds.balcony!.id)}
                className={cn(
                  "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                  selectedAmenityIds.includes(quickAmenityIds.balcony.id)
                    ? "bg-primary-600 text-white border-primary-600"
                    : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                )}
              >
                <span>{quickAmenityIds.balcony.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.balcony.id) && (
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}

            {quickAmenityIds.pets && (
              <button
                type="button"
                aria-pressed={selectedAmenityIds.includes(quickAmenityIds.pets.id)}
                onClick={() => toggleAmenityId(quickAmenityIds.pets!.id)}
                className={cn(
                  "min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1",
                  selectedAmenityIds.includes(quickAmenityIds.pets.id)
                    ? "bg-primary-600 text-white border-primary-600"
                    : "bg-surface text-ink-secondary border-stone-200 hover:border-stone-300 hover:bg-subtle"
                )}
              >
                <span>{quickAmenityIds.pets.name}</span>
                {selectedAmenityIds.includes(quickAmenityIds.pets.id) && (
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}
            </div>
          </div>

          {/* Active Filter Summary Chips */}
          {activeFilterChips.length > 0 && (
            <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink-muted">Đang áp dụng:</span>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Bỏ lọc ${chip.label}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 border border-primary-100 text-primary-800 hover:bg-primary-100 px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  <span>{chip.label}</span>
                  <X className="w-3.5 h-3.5 text-primary-700 shrink-0" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-accent-600 hover:text-accent-700 hover:bg-accent-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Xóa tất cả</span>
              </button>
            </div>
          )}
        </section>

        {/* Main Two-Column Grid */}
        <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
          {/* Desktop Sticky Sidebar Filter */}
          <aside className="hidden lg:block w-[280px] shrink-0 bg-surface p-5 rounded-xl border border-stone-200 shadow-card sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <ListingsFilterPanel idPrefix="desktop" {...filterPanelSharedProps} />
          </aside>

          {/* Accessible Mobile Filter Drawer */}
          {isMobileFilterOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
              <div
                className="fixed inset-0 bg-stone-900/50 animate-hm-fade-in"
                onClick={() => setIsMobileFilterOpen(false)}
                aria-hidden="true"
              />
              <div
                ref={mobileFilterRef}
                role="dialog"
                tabIndex={-1}
                aria-modal="true"
                aria-labelledby="mobile-filter-title"
                className="relative w-full max-w-sm sm:max-w-md bg-surface h-full shadow-modal flex flex-col z-10 animate-hm-slide-up focus:outline-none"
              >
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-stone-200 bg-surface">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-primary-600" aria-hidden="true" />
                    <h2 id="mobile-filter-title" className="font-heading font-bold text-base text-ink-primary">
                      Bộ lọc tìm kiếm
                    </h2>
                    {activeFilterCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold bg-primary-50 border border-primary-100 text-primary-700 tabular-nums">
                        {activeFilterCount}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileFilterOpen(false)}
                    className="w-11 h-11 rounded-lg hover:bg-subtle text-ink-secondary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                    aria-label="Đóng bộ lọc"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-4">
                  <ListingsFilterPanel
                    idPrefix="mobile"
                    showHeader={false}
                    {...filterPanelSharedProps}
                  />
                </div>

                <div className="p-4 border-t border-stone-200 bg-surface flex items-center gap-3">
                  <Button variant="outline" size="lg" fullWidth onClick={resetFilters}>
                    Xóa lọc
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => setIsMobileFilterOpen(false)}
                  >
                    {isLoading
                      ? "Đang tải..."
                      : errorMsg
                      ? "Xem trạng thái"
                      : `Xem ${totalCount} phòng`}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Listings Results Column */}
          <div className="w-full flex-1 min-w-0 space-y-5">
            {/* Real Interactive PostGIS Leaflet Map */}
            {showMap && (
              <div id="listings-map-section" className="scroll-mt-24 animate-hm-fade-in">
                <DynamicListingsInteractiveMap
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

            {/* Results Summary Toolbar */}
            <div className="bg-surface border border-stone-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="text-sm font-medium text-ink-secondary">
                {isLoading ? (
                  "Đang tìm phòng phù hợp..."
                ) : errorMsg ? (
                  "Không thể tải danh sách kết quả"
                ) : (
                  <>
                    Tìm thấy{" "}
                    <span className="font-heading font-bold text-primary-700 tabular-nums">
                      {totalCount}
                    </span>{" "}
                    phòng phù hợp
                  </>
                )}
              </p>

              {/* Grid / List View Mode Switcher */}
              <div
                role="group"
                aria-label="Chế độ hiển thị danh sách"
                className="hidden sm:inline-flex items-center border border-stone-200 rounded-lg p-1 bg-subtle gap-1 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Xem dạng lưới"
                  aria-pressed={viewMode === "grid"}
                  title="Xem dạng lưới"
                  className={cn(
                    "w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    viewMode === "grid"
                      ? "bg-surface text-primary-700 shadow-card"
                      : "text-ink-muted hover:text-ink-primary"
                  )}
                >
                  <Grid className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Xem dạng danh sách"
                  aria-pressed={viewMode === "list"}
                  title="Xem dạng danh sách"
                  className={cn(
                    "w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                    viewMode === "list"
                      ? "bg-surface text-primary-700 shadow-card"
                      : "text-ink-muted hover:text-ink-primary"
                  )}
                >
                  <List className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Standardized Loading / Error / Empty / Data States */}
            {isLoading ? (
              <div
                className={cn(
                  "grid gap-5",
                  viewMode === "grid" ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
                )}
              >
                {Array.from({ length: 6 }, (_, index) => (
                  <CardSkeleton key={index} />
                ))}
              </div>
            ) : errorMsg ? (
              <ErrorState
                title="Không thể tải danh sách phòng"
                message={errorMsg}
                onRetry={() => setRetryNonce((n) => n + 1)}
                action={
                  activeFilterCount > 0 || keyword.trim() ? (
                    <Button variant="outline" size="md" onClick={resetFilters}>
                      Đặt lại bộ lọc
                    </Button>
                  ) : undefined
                }
              />
            ) : listings.length === 0 ? (
              <EmptyState
                icon={<Search className="w-6 h-6" aria-hidden="true" />}
                title="Không tìm thấy phòng phù hợp"
                description="Không có tin đăng nào khớp với tiêu chí lọc hiện tại. Hãy thử mở rộng khoảng giá, bỏ bớt tiện ích hoặc tìm ở khu vực khác."
                action={
                  <Button variant="primary" size="md" onClick={resetFilters}>
                    Đặt lại bộ lọc
                  </Button>
                }
              />
            ) : (
              <div
                className={cn(
                  "grid gap-5",
                  viewMode === "grid" ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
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

            {/* Accessible Server-side Pagination */}
            {!isLoading && !errorMsg && totalPages > 1 && (
              <nav
                aria-label="Phân trang kết quả"
                className="flex flex-wrap items-center justify-center gap-1.5 pt-4"
              >
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Trang trước"
                  className="min-w-[40px] h-10 px-3 rounded-lg border border-stone-200 bg-surface text-xs font-semibold text-ink-secondary hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  Trước
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
                  const isCurrent = page === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      aria-label={`Trang ${p}`}
                      aria-current={isCurrent ? "page" : undefined}
                      className={cn(
                        "min-w-[40px] h-10 px-3 rounded-lg text-sm font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                        isCurrent
                          ? "bg-primary-600 text-white shadow-card"
                          : "bg-surface border border-stone-200 text-ink-secondary hover:bg-subtle"
                      )}
                    >
                      {p}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Trang sau"
                  className="min-w-[40px] h-10 px-3 rounded-lg border border-stone-200 bg-surface text-xs font-semibold text-ink-secondary hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                >
                  Sau
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ListingsSuspenseFallback() {
  return (
    <div className="bg-canvas min-h-screen w-full flex-1">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="space-y-2">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Tìm phòng trọ &amp; căn hộ cho thuê
          </h1>
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-24 w-full" rounded="lg" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<ListingsSuspenseFallback />}>
      <ListingsContent />
    </Suspense>
  );
}
