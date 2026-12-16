"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { compareSelection } from "@/lib/compare-selection";
import {
  parseListingNumericId,
  viewingsApi,
  listingsApi,
  adminListingsApi,
  propertiesApi,
  reportsApi,
  getStoredToken,
} from "@/lib/api-client";
import {
  ListingDetailDto,
  PropertyListing,
  PublicListingDetailDto,
} from "@/types";
import { validateViewing } from "@/features/listings/validation";
import { useAuth } from "@/features/auth/AuthContext";
import { useFavorites } from "@/features/favorites/FavoritesContext";
import { useToast } from "@/components/Toast";
import { Badge } from "@/components/Badge";
import { HomeMatchMascot } from "@/components/HomeMatchMascot";
import { ErrorState, Skeleton } from "@/components/FeedbackStates";
import { ListingMedia } from "@/features/listings/ListingMedia";
import {
  ListingDetailSidebar,
  ListingMobileCtaBar,
} from "@/features/listings/ListingDetailSidebar";
import {
  ListingBookingModal,
  ListingReportModal,
} from "@/features/listings/ListingDetailModals";
import {
  AlertTriangle,
  Info,
  Loader2,
  ArrowLeft,
  Building2,
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flame,
  GraduationCap,
  Heart,
  MapPin,
  Scale,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Zap,
} from "lucide-react";
import {
  cn,
  getListingDetailPath,
  isValidListingSlugSegment,
  mapPublicDetailToCard,
} from "@/lib/utils";

const MapLocationViewer = dynamic(
  () => import("@/components/MapLocationViewer").then((mod) => mod.MapLocationViewer),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2.5" aria-label="Đang tải bản đồ vị trí phòng">
        <Skeleton className="h-[280px] sm:h-[340px] w-full rounded-2xl" />
        <Skeleton className="h-4 w-56" />
      </div>
    ),
  }
);

const DEFAULT_NOT_FOUND_MESSAGE =
  "Tin đăng có thể đã bị gỡ, chưa được công khai hoặc bạn không có quyền xem.";

interface ListingLoadError {
  title: string;
  message: string;
  canRetry?: boolean;
}

function resolveListingLoadError(
  apiRes: { status?: number; error?: { code?: string; message?: string } },
  notFoundMessage = DEFAULT_NOT_FOUND_MESSAGE
): ListingLoadError {
  if (apiRes.status === 404) {
    return {
      title: "Không tìm thấy thông tin phòng",
      message: notFoundMessage,
      canRetry: false,
    };
  }
  if (apiRes.error?.code === "NETWORK_ERROR" || apiRes.status == null) {
    return {
      title: "Lỗi kết nối máy chủ",
      message: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.",
      canRetry: true,
    };
  }
  if (apiRes.status === 403) {
    return {
      title: "Không có quyền xem tin đăng",
      message: apiRes.error?.message || "Bạn không có quyền xem tin đăng này.",
      canRetry: false,
    };
  }
  if (apiRes.status === 429) {
    return {
      title: "Hệ thống đang bận",
      message: apiRes.error?.message || "Hệ thống đang bận, vui lòng thử lại sau ít phút.",
      canRetry: true,
    };
  }
  return {
    title: "Không thể tải thông tin phòng",
    message:
      apiRes.error?.message ||
      "Đã xảy ra lỗi khi tải thông tin tin đăng. Vui lòng thử lại sau.",
    canRetry: true,
  };
}

export default function ListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params.id === "string" ? params.id : "";
  const numericId = useMemo(() => parseListingNumericId(id), [id]);
  const { user, role, isLoading: authLoading } = useAuth();
  const { savedIds } = useFavorites();
  const isLandlord = role === "Landlord" || user?.role === "Landlord";
  const isAdmin = role === "Admin" || user?.role === "Admin";
  const { showToast } = useToast();

  const [listing, setListing] = useState<PropertyListing | null>(null);
  const [rawDetail, setRawDetail] = useState<PublicListingDetailDto | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [loadError, setLoadError] = useState<ListingLoadError | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFav, setIsFav] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPriceAssistant, setShowPriceAssistant] = useState(false);
  const [showModelInfo, setShowModelInfo] = useState(false);
  const [analyzingPrice, setAnalyzingPrice] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [priceBenchmark, setPriceBenchmark] = useState<{
    p10: number;
    p50: number;
    p90: number;
    factors: { label: string; impactVnd: number }[];
    warnings: string[];
    modelVersion: string;
  } | null>(null);

  // Booking Modal
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return tomorrow.toISOString().split("T")[0];
  });
  const [bookingTime, setBookingTime] = useState("10:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [isVirtualViewing, setIsVirtualViewing] = useState<boolean>(false);
  const [tenantName, setTenantName] = useState(user?.displayName || "");
  const [tenantPhone, setTenantPhone] = useState(user?.phoneNumber || "");
  const [note, setNote] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Violation Report Modal
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportTargetType, setReportTargetType] = useState<"LISTING" | "LANDLORD">("LISTING");
  const [reportReason, setReportReason] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [reportEvidenceUrl, setReportEvidenceUrl] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    setReportError(null);
    if (!user || !getStoredToken()) {
      showToast("Vui lòng đăng nhập để gửi báo cáo vi phạm.", "error");
      const targetPath = getListingDetailPath(listing.id, rawDetail?.slug ?? listing.slug);
      const search = typeof window !== "undefined" ? window.location.search : "";
      router.push(`/auth/login?redirect=${encodeURIComponent(`${targetPath}${search}`)}`);
      return;
    }
    if (reportReason.trim().length < 3) {
      const msg = "Vui lòng nhập lý do báo cáo (tối thiểu 3 ký tự).";
      setReportError(msg);
      showToast(msg, "error");
      return;
    }
    setReportLoading(true);
    try {
      const numericListingId = parseListingNumericId(listing.id);
      const targetId = reportTargetType === "LISTING" ? numericListingId : Number(listing.landlordId);
      const res = await reportsApi.create({
        targetType: reportTargetType,
        targetId,
        listingId: numericListingId,
        reason: reportReason.trim(),
        description: reportDescription.trim() || undefined,
        evidenceUrl: reportEvidenceUrl.trim() || undefined,
      });
      if (res.isSuccess) {
        showToast("Đã gửi báo cáo vi phạm. Quản trị viên sẽ xem xét và xử lý.", "success");
        setIsReportOpen(false);
        setReportReason("");
        setReportDescription("");
        setReportEvidenceUrl("");
      } else {
        const msg = res.error?.message || "Không thể gửi báo cáo vi phạm.";
        setReportError(msg);
        showToast(msg, "error");
      }
    } catch {
      const msg = "Lỗi kết nối máy chủ khi gửi báo cáo.";
      setReportError(msg);
      showToast(msg, "error");
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    setIsBookingOpen(false);
    setTenantName(user?.displayName || user?.fullName || "");
    setTenantPhone(user?.phoneNumber || "");
  }, [user?.accountId, user?.email, user?.displayName, user?.fullName, user?.phoneNumber]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [numericId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!rawDetail || rawDetail.id !== numericId) return;
    if (!isValidListingSlugSegment(rawDetail.slug)) return;
    const canonicalPath = `/listings/${rawDetail.slug.trim()}-${rawDetail.id}`;
    if (window.location.pathname === canonicalPath) return;
    const targetUrl = `${canonicalPath}${window.location.search}${window.location.hash}`;
    window.history.replaceState(null, "", targetUrl);
  }, [rawDetail, numericId]);

  const userKey = user ? `${user.accountId || ""}:${user.email || ""}` : "";

  useEffect(() => {
    let isMounted = true;
    setListing(null);
    setRawDetail(null);
    setIsPreview(false);
    setLoadError(null);

    async function loadDetail() {
      if (numericId <= 0) {
        if (isMounted) {
          setLoadError({
            title: "Không tìm thấy thông tin phòng",
            message: "Tin đăng có thể đã bị gỡ hoặc đường dẫn không đúng.",
            canRetry: false,
          });
          setLoading(false);
        }
        return;
      }

      if (authLoading) {
        if (isMounted) setLoading(true);
        return;
      }

      setLoading(true);
      try {
        type PreviewEnrichedListing = ListingDetailDto & {
          property?: Partial<PublicListingDetailDto["property"]>;
          room?: Partial<PublicListingDetailDto["room"]>;
          tariffs?: PublicListingDetailDto["tariffs"];
        };
        let d: PublicListingDetailDto | PreviewEnrichedListing | null = null;
        let preview = false;
        let nextError: ListingLoadError = {
          title: "Không tìm thấy thông tin phòng",
          message: DEFAULT_NOT_FOUND_MESSAGE,
          canRetry: false,
        };

        // 1. Try public endpoint first
        const res = await listingsApi.getPublicListingById(numericId);
        if (res.isSuccess && res.data) {
          d = res.data;
        } else if (res.status === 404) {
          // 2. Only fallback to role-specific private endpoints on explicit 404
          const hasAuth = Boolean(userKey && getStoredToken());
          if (hasAuth && role === "Landlord") {
            const mineRes = await listingsApi.getMyListingById(numericId);
            if (mineRes.isSuccess && mineRes.data) {
              d = mineRes.data;
              preview = true;
            } else {
              nextError = resolveListingLoadError(mineRes);
            }
          } else if (hasAuth && role === "Admin") {
            const adminRes = await adminListingsApi.getReviewListing(numericId);
            if (adminRes.isSuccess && adminRes.data) {
              d = adminRes.data;
              preview = true;
            } else {
              nextError = resolveListingLoadError(adminRes);
            }
          } else {
            nextError = resolveListingLoadError(res);
          }
        } else {
          // Do not mask network / 500 / 429 / 403 / other errors as 404 preview fallback
          nextError = resolveListingLoadError(res);
        }

        if (isMounted && d) {
          // In preview mode for landlord (d comes from getMyListingById without property/room objects)
          if (preview && role === "Landlord" && d.roomId && (!d.property || !d.room)) {
            try {
              const propsRes = await propertiesApi.getMyProperties();
              if (propsRes.isSuccess && propsRes.data) {
                for (const p of propsRes.data) {
                  const roomsRes = await propertiesApi.getRooms(p.id);
                  if (roomsRes.isSuccess && roomsRes.data) {
                    const matchedRoom = roomsRes.data.find((r) => r.id === d.roomId);
                    if (matchedRoom) {
                      d.property = {
                        id: p.id,
                        name: p.name,
                        propertyType: p.propertyType,
                        addressDetail: p.addressDetail,
                        wardName: p.wardCode,
                        provinceName: p.provinceCode,
                      };
                      d.room = {
                        id: matchedRoom.id,
                        roomNumber: matchedRoom.roomNumber,
                        floor: matchedRoom.floor,
                        areaSqm: matchedRoom.areaSqm,
                        roomType: matchedRoom.roomType,
                        maxOccupants: matchedRoom.maxOccupants,
                        amenities:
                          matchedRoom.amenityIds?.map((amenityId: number) => ({
                            id: amenityId,
                            code: String(amenityId),
                            name: `Tiện ích #${amenityId}`,
                          })) || [],
                      };
                      break;
                    }
                  }
                }
              }
            } catch {
              // Ignore enrichment error
            }
          }

          if (!isMounted) return;
          const mapped = mapPublicDetailToCard(d as PublicListingDetailDto);
          setRawDetail(d as PublicListingDetailDto);
          setIsPreview(preview);
          setListing(mapped);
          setLoadError(null);
          setLoading(false);
          return;
        }

        if (isMounted) {
          setListing(null);
          setRawDetail(null);
          setIsPreview(false);
          setLoadError(nextError);
          setLoading(false);
        }
      } catch (err) {
        console.warn("Failed to fetch listing detail from backend", err);
        if (isMounted) {
          setListing(null);
          setRawDetail(null);
          setIsPreview(false);
          setLoadError({
            title: "Lỗi kết nối máy chủ",
            message: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.",
            canRetry: true,
          });
          setLoading(false);
        }
      }
    }

    loadDetail();
    return () => {
      isMounted = false;
    };
  }, [numericId, authLoading, userKey, role, retryNonce]);

  const listingId = listing?.id;
  useEffect(() => {
    if (!listingId) {
      setIsFav(false);
      return;
    }
    const idNum = parseListingNumericId(listingId);
    setIsFav(role === "Tenant" && (savedIds.has(String(idNum)) || savedIds.has(listingId)));
  }, [listingId, role, savedIds]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full flex-1 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-44" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24" rounded="lg" />
            <Skeleton className="h-9 w-24" rounded="lg" />
            <Skeleton className="h-9 w-24" rounded="lg" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
            <div className="grid grid-cols-4 gap-3">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
            <div className="bg-surface rounded-2xl border border-stone-200 p-6 space-y-4">
              <Skeleton className="h-7 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          </div>
          <div className="lg:col-span-4">
            <div className="bg-surface rounded-2xl border border-stone-200 p-6 space-y-4">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-36 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 sm:py-20 w-full flex-1">
        <h1 className="sr-only">{loadError?.title || "Không tìm thấy thông tin phòng"}</h1>
        <ErrorState
          title={loadError?.title || "Không tìm thấy thông tin phòng"}
          message={loadError?.message || "Tin đăng có thể đã bị gỡ hoặc đường dẫn không đúng."}
          onRetry={loadError?.canRetry ? () => setRetryNonce((n) => n + 1) : undefined}
          action={
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 px-4 min-h-[40px] bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-semibold shadow-card transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Về danh sách phòng</span>
            </Link>
          }
        />
      </div>
    );
  }

  const handleToggleFav = async () => {
    if (!listing) return;
    const token = getStoredToken();
    if (!token || !user) {
      showToast("Vui lòng đăng nhập tài khoản Người thuê để lưu tin yêu thích.", "info");
      return;
    }
    if (role !== "Tenant") {
      showToast("Chỉ tài khoản Người thuê mới có thể lưu tin yêu thích.", "error");
      return;
    }

    const parsedId = parseListingNumericId(listing.id);
    if (parsedId <= 0) {
      showToast("Tin đăng không hợp lệ.", "error");
      return;
    }

    const previousState = isFav;
    const nextState = !previousState;

    // Optimistic update
    setIsFav(nextState);

    try {
      const res = await listingsApi.toggleSaveListing(parsedId);
      if (res.isSuccess && typeof res.data === "boolean") {
        const serverState = res.data;
        setIsFav(serverState);
        window.dispatchEvent(
          new CustomEvent("homematch:favorites-updated", {
            detail: { id: listing.id, isFavorite: serverState },
          })
        );
        showToast(
          serverState ? "Đã thêm vào phòng yêu thích!" : "Đã xóa khỏi phòng yêu thích",
          serverState ? "success" : "info"
        );
      } else {
        setIsFav(previousState);
        const errorMsg = res.error?.message || "Không thể đồng bộ trạng thái yêu thích với máy chủ";
        showToast(errorMsg, "error");
      }
    } catch (err) {
      console.warn("Could not sync favorite to backend", err);
      setIsFav(previousState);
      showToast("Lỗi kết nối máy chủ khi lưu tin", "error");
    }
  };

  const handleAddToCompare = async () => {
    if (authLoading) return;
    if (!user || !getStoredToken()) {
      showToast("Vui lòng đăng nhập để so sánh phòng.", "info");
      return;
    }
    const res = await compareSelection.add(rawDetail?.id ?? listing.id);
    showToast(res.message, res.success ? "success" : "error");
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast("Đã sao chép liên kết tin phòng vào bộ nhớ tạm!", "success");
    }
  };

  const requireBookingLogin = () => {
    if (authLoading) return false;
    if (!user || !getStoredToken()) {
      setIsBookingOpen(false);
      showToast("Vui lòng đăng nhập để đặt lịch xem phòng.", "info");
      router.push(`/auth/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return false;
    }
    if (role !== "Tenant") {
      showToast("Chỉ tài khoản Người thuê có thể đặt lịch xem phòng.", "info");
      return false;
    }
    return true;
  };

  const openBooking = () => {
    setBookingError(null);
    if (requireBookingLogin()) setIsBookingOpen(true);
  };

  const handleBookViewing = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    if (!requireBookingLogin()) return;
    const validationError = validateViewing(tenantPhone, bookingDate, bookingTime);
    if (validationError) {
      setBookingError(validationError);
      showToast(validationError, "error");
      return;
    }

    setBookingLoading(true);
    const scheduledTime = new Date(`${bookingDate}T${bookingTime}:00`).toISOString();
    const numericListingId = parseListingNumericId(listing.id);

    try {
      const normalizedPhone = tenantPhone.trim().replace(/[\s-]/g, "");
      const trimmedName = tenantName.trim();
      const apiRes = await viewingsApi.bookAppointment({
        listingId: numericListingId,
        appointmentTime: scheduledTime,
        durationMinutes,
        notes: `${trimmedName ? `Liên hệ: ${trimmedName} - ` : "Liên hệ: "}${normalizedPhone}${note.trim() ? "\n" + note.trim() : ""}`,
        isVirtualViewing,
      });

      if (!apiRes.isSuccess) {
        const msg = apiRes.error?.message || "Không thể đặt lịch xem phòng.";
        setBookingError(msg);
        showToast(msg, "error");
        return;
      }

      setIsBookingOpen(false);
      showToast(
        "Đặt lịch xem phòng thành công! Chủ nhà sẽ xác nhận lịch hẹn sớm nhất.",
        "success"
      );
      router.push("/tenant/viewings");
    } catch {
      const msg = "Lỗi kết nối máy chủ khi đặt lịch xem phòng.";
      setBookingError(msg);
      showToast(msg, "error");
    } finally {
      setBookingLoading(false);
    }
  };

  // First month total cost calculation widget (only from tariffs returned by backend)
  const estElecUsage = 100; // 100 kWh
  const estWaterUsage = 6; // 6 m3
  const estElecCost = listing.electricityPrice != null ? estElecUsage * listing.electricityPrice : 0;
  const estWaterCost = listing.waterPrice != null ? estWaterUsage * listing.waterPrice : 0;
  const estServiceFee = listing.serviceFee ?? 0;
  const firstMonthTotal = listing.price + listing.deposit + estElecCost + estWaterCost + estServiceFee;
  const galleryMedia =
    rawDetail?.images ?? listing.images.map((imageUrl) => ({ imageUrl, mediaType: "IMAGE" }));
  const activeMedia = galleryMedia[activeImageIndex] ?? galleryMedia[0];
  const hasValidCoordinates =
    typeof listing.latitude === "number" &&
    typeof listing.longitude === "number" &&
    listing.latitude !== 0 &&
    listing.longitude !== 0;

  const numericListingId = parseListingNumericId(listing.id);
  const resolvedMapAddress = rawDetail?.property
    ? [rawDetail.property.addressDetail, rawDetail.property.wardName, rawDetail.property.provinceName]
        .map((p) => p?.trim())
        .filter((p): p is string => Boolean(p))
        .filter((p, idx, arr) => arr.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === idx)
        .join(", ")
    : listing.address;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full flex-1 space-y-6 sm:space-y-8 pb-28 lg:pb-10">
      {/* Preview Banner for Landlord / Admin */}
      {isPreview && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3.5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-medium shadow-card">
          <div className="flex items-start sm:items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong>Chế độ xem trước tin đăng</strong> — Tin đăng này đang ở trạng thái{" "}
              <em>{rawDetail?.status || "Bản nháp"}</em> và chưa được công khai cho khách thuê trên trang tìm kiếm.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Badge variant="warning">Trạng thái: {rawDetail?.status || "DRAFT"}</Badge>
            <Link
              href="/landlord/listings"
              className="px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors"
            >
              Về Quản lý tin
            </Link>
          </div>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex items-center justify-between text-xs text-ink-muted gap-2 flex-wrap">
        <Link
          href="/listings"
          className="inline-flex items-center gap-1.5 min-h-[40px] font-semibold text-ink-secondary hover:text-primary-700 truncate rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Quay lại danh sách phòng</span>
          <span className="sm:hidden">Quay lại</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-stone-300 bg-surface hover:bg-subtle font-semibold text-ink-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            title="Chia sẻ tin"
          >
            <Share2 className="w-4 h-4 text-ink-muted" aria-hidden="true" />
            <span>Chia sẻ</span>
          </button>
          <button
            type="button"
            onClick={handleAddToCompare}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-stone-300 bg-surface hover:bg-subtle font-semibold text-ink-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <Scale className="w-4 h-4 text-primary-700" aria-hidden="true" />
            <span>So sánh</span>
          </button>
          <button
            type="button"
            aria-pressed={isFav}
            onClick={handleToggleFav}
            className={cn(
              "inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
              isFav
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "border-stone-300 bg-surface hover:bg-subtle text-ink-primary"
            )}
          >
            <Heart className={cn("w-4 h-4", isFav && "fill-current")} aria-hidden="true" />
            <span>{isFav ? "Đã lưu tin" : "Lưu tin"}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Gallery & Details (8 Cols) + Sticky Sidebar (4 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Cols: Images, Specs, Map, POIs, Reviews */}
        <div className="lg:col-span-8 space-y-8">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-stone-950 relative shadow-card">
              {activeMedia ? (
                <ListingMedia
                  key={activeMedia.imageUrl}
                  media={activeMedia}
                  alt={listing.title}
                  className="w-full h-full object-contain bg-stone-950"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-subtle text-ink-muted gap-2">
                  <Building2 className="w-12 h-12 opacity-50" aria-hidden="true" />
                  <span className="text-xs font-medium">Chưa có hình ảnh cho tin đăng này</span>
                </div>
              )}

              {/* Max 2 badges at top-left per pages/listings.md */}
              <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-stone-900/85 text-white">
                  {listing.roomType}
                </span>
                {listing.isVerifiedLandlord && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary-600 text-white inline-flex items-center gap-1 shadow-card">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Đã kiểm duyệt thực địa</span>
                  </span>
                )}
              </div>

              {galleryMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Ảnh trước"
                    onClick={() =>
                      setActiveImageIndex((idx) => (idx - 1 + galleryMedia.length) % galleryMedia.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-stone-900/70 hover:bg-stone-900 text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Ảnh tiếp theo"
                    onClick={() => setActiveImageIndex((idx) => (idx + 1) % galleryMedia.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-stone-900/70 hover:bg-stone-900 text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <span className="absolute bottom-3.5 right-3.5 px-3 py-1 rounded-full bg-stone-900/80 text-white text-xs font-semibold tabular-nums">
                    {activeImageIndex + 1} / {galleryMedia.length}
                  </span>
                </>
              )}
            </div>

            {/* Thumbnail selector (border/opacity only, zero scale-105 layout shift) */}
            {galleryMedia.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {galleryMedia.map((media, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-label={`${media.mediaType === "VIDEO" ? "Xem video" : "Xem ảnh"} ${idx + 1}`}
                    aria-pressed={activeImageIndex === idx}
                    className={cn(
                      "w-24 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                      activeImageIndex === idx
                        ? "border-primary-600 ring-2 ring-primary-600/25 opacity-100"
                        : "border-stone-200 opacity-75 hover:opacity-100"
                    )}
                  >
                    <ListingMedia
                      media={media}
                      thumbnail
                      alt={`Media ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Core Info Card */}
          <div className="bg-surface p-5 sm:p-8 rounded-2xl border border-stone-200 shadow-card space-y-6">
            {/* Promo banner */}
            {listing.discountTag && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                <Flame className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>{listing.discountTag}</span>
              </div>
            )}

            <div>
              <h1 className="font-heading text-xl sm:text-2xl lg:text-3xl font-bold text-ink-primary leading-snug tracking-tight">
                {listing.title}
              </h1>

              <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-muted mt-2.5">
                <MapPin className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
                <span>{listing.address}</span>
              </div>

              {/* Rating & Review Summary */}
              {listing.rating && (
                <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
                  <div className="flex items-center gap-1 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 font-semibold text-amber-800 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-current text-amber-600" aria-hidden="true" />
                    <span>{listing.rating} / 5.0</span>
                  </div>
                  <span className="text-ink-muted tabular-nums">
                    {listing.reviewCount} lượt đánh giá thực tế
                  </span>
                  <span aria-hidden="true" className="text-stone-300">
                    ·
                  </span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Phòng còn trống có thể vào ở ngay</span>
                  </span>
                </div>
              )}
            </div>

            {/* Key Specs Bar */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4 p-3.5 sm:p-4 rounded-xl bg-subtle border border-stone-200 text-center">
              <div>
                <span className="block text-xs font-semibold text-ink-muted">Giá thuê niêm yết</span>
                <span className="font-heading text-base sm:text-2xl font-bold text-primary-700 tabular-nums block mt-0.5">
                  {(listing.price / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr
                </span>
                <span className="text-xs text-ink-muted block">/tháng</span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-ink-muted">Diện tích sử dụng</span>
                <span className="font-heading text-base sm:text-2xl font-bold text-ink-primary tabular-nums block mt-0.5">
                  {listing.area != null ? listing.area : "--"}
                </span>
                <span className="text-xs text-ink-muted block">m² sàn</span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-ink-muted">Tiền đặt cọc</span>
                <span className="font-heading text-base sm:text-2xl font-bold text-ink-primary tabular-nums block mt-0.5">
                  {listing.deposit > 0
                    ? `${(listing.deposit / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`
                    : "0 đ"}
                </span>
                <span className="text-xs text-ink-muted block">
                  {listing.deposit > 0 ? "Theo tin đăng" : "Không yêu cầu cọc"}
                </span>
              </div>
            </div>

            {/* Detailed Description */}
            <div className="space-y-2 pt-2">
              <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider">
                Mô tả chi tiết phòng trọ
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* Room & Property Specifications from Backend API */}
            {rawDetail && (
              <div className="space-y-3 pt-4 border-t border-stone-200">
                <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider">
                  Thông số kỹ thuật phòng &amp; Tòa nhà
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-subtle border border-stone-200">
                    <span className="text-xs font-medium text-ink-muted block">Tòa nhà / Khu trọ</span>
                    <span
                      className="font-semibold text-sm text-ink-primary block mt-1 truncate"
                      title={rawDetail.property?.name || listing.title}
                    >
                      {rawDetail.property?.name || listing.title}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-subtle border border-stone-200">
                    <span className="text-xs font-medium text-ink-muted block">Số phòng &amp; Tầng</span>
                    <span className="font-semibold text-sm text-ink-primary block mt-1 tabular-nums">
                      {rawDetail.room
                        ? `P.${rawDetail.room.roomNumber} · Tầng ${rawDetail.room.floor}`
                        : `Phòng #${rawDetail.roomId || listing.id}`}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-subtle border border-stone-200">
                    <span className="text-xs font-medium text-ink-muted block">Số người ở tối đa</span>
                    <span className="font-semibold text-sm text-ink-primary block mt-1 tabular-nums">
                      {rawDetail.room
                        ? `Tối đa ${rawDetail.room.maxOccupants} người`
                        : "Chưa cập nhật"}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-subtle border border-stone-200">
                    <span className="text-xs font-medium text-ink-muted block">Hợp đồng tối thiểu</span>
                    <span className="font-semibold text-sm text-primary-700 block mt-1 tabular-nums">
                      {rawDetail.minLeaseMonths > 0 ? `${rawDetail.minLeaseMonths} tháng` : "Linh hoạt"}
                    </span>
                  </div>
                </div>

                {rawDetail.houseRules && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                    <span className="font-bold text-amber-900 uppercase block">
                      Nội quy phòng &amp; Tòa nhà (House Rules):
                    </span>
                    <p className="text-ink-secondary leading-relaxed whitespace-pre-line">
                      {rawDetail.houseRules}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Amenities Grid */}
            <div className="space-y-3 pt-4 border-t border-stone-200">
              <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider">
                Tiện ích &amp; Dịch vụ đi kèm
              </h2>
              {listing.amenities.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {listing.amenities.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 p-3 rounded-xl bg-primary-50/60 border border-primary-100 text-xs text-ink-primary font-medium"
                    >
                      <CheckCircle2 className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-muted">Chưa có thông tin tiện ích.</p>
              )}
            </div>

            {/* Định khoảng giá thuê cùng trợ lý HomeMatch (chỉ hiển thị cho người thuê / khách) */}
            {!isLandlord && !isAdmin && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-50/90 via-blue-50/70 to-white border border-indigo-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <HomeMatchMascot
                    mood={analyzingPrice ? "thinking" : showPriceAssistant && priceBenchmark ? "happy" : "idle"}
                    size={42}
                  />
                  <h3 className="text-xs sm:text-sm font-bold text-indigo-950">
                    Định khoảng giá thuê cùng trợ lý HomeMatch
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowModelInfo((prev) => !prev)}
                    title="Tìm hiểu về trợ lý định giá HomeMatch"
                    className="w-5 h-5 rounded-full bg-indigo-100 hover:bg-indigo-200 text-indigo-700 flex items-center justify-center transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  {showPriceAssistant && !analyzingPrice && priceBenchmark && (() => {
                    const p = listing.price;
                    if (p < priceBenchmark.p10) {
                      return (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold animate-in fade-in duration-300">
                          Rẻ hơn mặt bằng khu vực
                        </span>
                      );
                    }
                    if (p > priceBenchmark.p90) {
                      return (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold animate-in fade-in duration-300">
                          Cao hơn mặt bằng khu vực
                        </span>
                      );
                    }
                    return (
                      <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold animate-in fade-in duration-300">
                        Hợp lý với thị trường
                      </span>
                    );
                  })()}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showPriceAssistant}
                    disabled={analyzingPrice}
                    onClick={async () => {
                      if (showPriceAssistant) {
                        setShowPriceAssistant(false);
                        setAnalyzingPrice(false);
                        return;
                      }
                      setShowPriceAssistant(true);
                      setAnalyzingPrice(true);
                      setAnalysisStep(0);
                      const t1 = setTimeout(() => setAnalysisStep(1), 400);
                      const t2 = setTimeout(() => setAnalysisStep(2), 850);
                      try {
                        const waitMin = new Promise((resolve) => setTimeout(resolve, 1300));
                        if (!priceBenchmark && !isPreview && numericId > 0) {
                          const [bRes] = await Promise.all([
                            listingsApi.getListingPriceBenchmark(numericId).catch(() => null),
                            waitMin,
                          ]);
                          if (bRes && bRes.isSuccess && bRes.data) {
                            setPriceBenchmark(bRes.data);
                          }
                        } else {
                          await waitMin;
                        }
                      } finally {
                        clearTimeout(t1);
                        clearTimeout(t2);
                        setAnalyzingPrice(false);
                      }
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all duration-300",
                      showPriceAssistant
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    {analyzingPrice ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <span
                        className={cn(
                          "w-2 h-2 rounded-full transition-colors duration-300",
                          showPriceAssistant ? "bg-emerald-300" : "bg-slate-400"
                        )}
                      />
                    )}
                    <span>
                      {analyzingPrice ? "Đang phân tích..." : showPriceAssistant ? "Đang bật" : "Đã tắt"}
                    </span>
                  </button>
                </div>
              </div>

              {showModelInfo && (
                <div className="p-3 rounded-xl bg-white/95 border border-indigo-200 text-xs text-slate-600 leading-relaxed space-y-1 animate-in fade-in duration-200">
                  <div className="font-bold text-indigo-950">Trợ lý định giá HomeMatch hoạt động thế nào?</div>
                  <p>
                    Mô hình trí tuệ nhân tạo của HomeMatch được huấn luyện từ hơn{" "}
                    <strong>26.000 tin cho thuê thực tế</strong> tại Hà Nội và TP.HCM. Hệ thống phân tích diện tích,
                    vị trí tọa độ, quận/phường, loại phòng, tiện ích đi kèm và giá các phòng lân cận trong bán kính
                    gần để ước lượng khoảng giá thị trường hợp lý, giúp bạn tham khảo khách quan trước khi thuê.
                  </p>
                </div>
              )}

              {showPriceAssistant && analyzingPrice && (
                <div className="p-4 rounded-xl bg-white/90 border border-indigo-100 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center gap-3 text-xs font-bold text-indigo-700">
                    <HomeMatchMascot mood="thinking" size={34} />
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                    <span>
                      {analysisStep === 0 && "Đang thu thập & xử lý dữ liệu phòng..."}
                      {analysisStep === 1 && "Đang đối chiếu dữ liệu khu vực lân cận..."}
                      {analysisStep >= 2 && "Đang tổng hợp khoảng giá đề xuất..."}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-indigo-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-blue-600 rounded-full transition-all duration-500 ease-out"
                      style={{ width: analysisStep === 0 ? "32%" : analysisStep === 1 ? "68%" : "95%" }}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                    <div className="h-14 rounded-xl bg-indigo-100 animate-pulse" />
                    <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                  </div>
                </div>
              )}

              {showPriceAssistant && !analyzingPrice && (
                priceBenchmark ? (
                  <div className="space-y-3 animate-in fade-in duration-300">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white border border-indigo-100">
                        <span className="text-slate-400 block text-[11px]">Khoảng giá từ</span>
                        <span className="font-bold text-slate-800 text-sm">
                          {priceBenchmark.p10.toLocaleString()}đ
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-indigo-600 text-white">
                        <span className="text-indigo-100 block text-[11px]">Mức giá phổ biến đề xuất</span>
                        <span className="font-black text-sm">
                          {priceBenchmark.p50.toLocaleString()}đ
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-white border border-indigo-100">
                        <span className="text-slate-400 block text-[11px]">Đến mức giá</span>
                        <span className="font-bold text-slate-800 text-sm">
                          {priceBenchmark.p90.toLocaleString()}đ
                        </span>
                      </div>
                    </div>

                    {priceBenchmark.factors.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {priceBenchmark.factors.map((f, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg bg-white border border-indigo-100 text-[11px] font-medium text-slate-700"
                          >
                            {f.label} ({f.impactVnd >= 0 ? "+" : ""}{(f.impactVnd / 1000).toLocaleString()}k)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Chưa có dữ liệu ước lượng khoảng giá cho khu vực của phòng này.
                  </p>
                )
              )}
            </div>
            )}

            {/* Lazy-Loaded Map Location Section */}
            {hasValidCoordinates && (
              <div className="space-y-3 pt-4 border-t border-stone-200">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-primary-700" aria-hidden="true" />
                    <span>Vị trí phòng trọ trên bản đồ &amp; Chỉ đường</span>
                  </h2>
                  <span className="text-xs text-ink-muted font-medium">
                    {rawDetail?.property?.addressDetail || listing.address}
                  </span>
                </div>
                <MapLocationViewer
                  latitude={listing.latitude}
                  longitude={listing.longitude}
                  title={rawDetail?.property?.name || listing.title}
                  address={resolvedMapAddress}
                  height={320}
                  heightClassName="h-[280px] sm:h-[340px]"
                />
              </div>
            )}

            {/* Nearby POIs */}
            {listing.nearbyPOIs && listing.nearbyPOIs.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-stone-200">
                <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary-700" aria-hidden="true" />
                  <span>Tiện ích xung quanh trong bán kính 1km</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {listing.nearbyPOIs.map((poi, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-subtle border border-stone-200"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {poi.type === "school" && (
                          <GraduationCap className="w-4 h-4 text-primary-700 shrink-0" aria-hidden="true" />
                        )}
                        {poi.type === "transit" && (
                          <Bus className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        )}
                        {poi.type === "market" && (
                          <ShoppingBag className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                        )}
                        {poi.type === "hospital" && (
                          <Building2 className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                        )}
                        <span className="font-semibold text-ink-primary truncate">{poi.name}</span>
                      </div>
                      <Badge variant="primary" className="tabular-nums shrink-0">
                        {poi.distance}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Transparent Utility Breakdown */}
            <div className="space-y-3 pt-4 border-t border-stone-200">
              <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider">
                Bảng biểu phí điện nước &amp; Phí dịch vụ
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-amber-900 block">Giá điện</span>
                    <span className="text-sm font-bold text-amber-950 tabular-nums">
                      {listing.electricityPrice != null
                        ? `${listing.electricityPrice.toLocaleString("vi-VN")} đ/kWh`
                        : "Chưa cập nhật"}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/70 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <Droplet className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-sky-900 block">Giá nước</span>
                    <span className="text-sm font-bold text-sky-950 tabular-nums">
                      {listing.waterPrice != null
                        ? `${listing.waterPrice.toLocaleString("vi-VN")} đ/m³`
                        : "Chưa cập nhật"}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-stone-200 bg-subtle flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-ink-primary text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-ink-secondary block">Phí dịch vụ</span>
                    <span className="text-sm font-bold text-ink-primary tabular-nums">
                      {listing.serviceFee != null
                        ? `${listing.serviceFee.toLocaleString("vi-VN")} đ/tháng`
                        : "Chưa cập nhật"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Real Reviews Section */}
            {listing.reviews && listing.reviews.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-stone-200">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-sm font-bold text-ink-primary uppercase tracking-wider tabular-nums">
                    Đánh giá từ khách thuê thực tế ({listing.reviews.length})
                  </h2>
                  <div className="flex items-center gap-1 text-amber-600 text-xs font-bold tabular-nums">
                    <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{listing.rating} / 5.0</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {listing.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-subtle border border-stone-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-xs shrink-0"
                            aria-hidden="true"
                          >
                            {rev.author.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-sm text-ink-primary block">
                              {rev.author}
                            </span>
                            <span className="text-xs text-ink-muted">{rev.role}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 text-amber-500" aria-label="Đánh giá 5 sao">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          ))}
                        </div>
                      </div>
                      <p className="text-ink-secondary text-xs sm:text-sm leading-relaxed italic">
                        {rev.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Cols: Sticky Commercial Contact & Estimated Cost Widget */}
        <ListingDetailSidebar
          listing={listing}
          numericListingId={numericListingId}
          isLandlord={isLandlord}
          isPreview={isPreview}
          estElecUsage={estElecUsage}
          estWaterUsage={estWaterUsage}
          estElecCost={estElecCost}
          estWaterCost={estWaterCost}
          estServiceFee={estServiceFee}
          firstMonthTotal={firstMonthTotal}
          onOpenBooking={openBooking}
          onOpenReport={() => {
            setReportError(null);
            setIsReportOpen(true);
          }}
        />
      </div>

      {/* Booking Modal */}
      <ListingBookingModal
        isOpen={isBookingOpen && !authLoading && Boolean(user) && role === "Tenant"}
        onClose={() => setIsBookingOpen(false)}
        listingTitle={listing.title}
        listingAddress={listing.address}
        tenantName={tenantName}
        onTenantNameChange={setTenantName}
        tenantPhone={tenantPhone}
        onTenantPhoneChange={setTenantPhone}
        bookingDate={bookingDate}
        onBookingDateChange={setBookingDate}
        bookingTime={bookingTime}
        onBookingTimeChange={setBookingTime}
        durationMinutes={durationMinutes}
        onDurationChange={setDurationMinutes}
        isVirtualViewing={isVirtualViewing}
        onVirtualChange={setIsVirtualViewing}
        note={note}
        onNoteChange={setNote}
        submitting={bookingLoading}
        errorMsg={bookingError}
        onSubmit={handleBookViewing}
      />

      {/* Violation Report Modal */}
      <ListingReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        targetType={reportTargetType}
        onTargetTypeChange={setReportTargetType}
        reason={reportReason}
        onReasonChange={setReportReason}
        description={reportDescription}
        onDescriptionChange={setReportDescription}
        evidenceUrl={reportEvidenceUrl}
        onEvidenceUrlChange={setReportEvidenceUrl}
        submitting={reportLoading}
        errorMsg={reportError}
        onSubmit={handleSubmitReport}
      />

      {/* Mobile Fixed Bottom CTA Bar */}
      <ListingMobileCtaBar
        listing={listing}
        numericListingId={numericListingId}
        isLandlord={isLandlord}
        onOpenBooking={openBooking}
      />
    </div>
  );
}
