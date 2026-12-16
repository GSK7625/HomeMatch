"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { listingsApi, propertiesApi, catalogsApi, getStoredToken } from "@/lib/api-client";
import {
  ListingSummaryDto,
  ListingDetailDto,
  ListingImageDto,
  PropertyDto,
  RoomDto,
  AmenityDto,
} from "@/types";
import { listingMoneyErrors, selectedCatalogIds } from "@/features/listings/validation";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ConfirmDialog } from "@/components/Modal";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/FeedbackStates";
import { type ListingMediaUploaderHandle } from "@/features/listings/ListingMediaUploader";
import {
  formatListingAddress,
  LANDLORD_LISTING_FILTER_TABS,
  normalizeListingStatus,
} from "@/features/listings/landlord-listing-helpers";
import { LandlordListingCard } from "@/features/listings/LandlordListingCard";
import {
  CreateListingModal,
  EditListingModal,
  ListingImagesModal,
} from "@/features/listings/LandlordListingModals";
import { cn } from "@/lib/utils";
import { FileText, Plus, Search } from "lucide-react";

function LandlordListingsPageContent() {
  const { user } = useAuth();
  const { showToast } = useToast();

  // Backend state
  const [backendListings, setBackendListings] = useState<ListingSummaryDto[]>([]);
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [moneyErrors, setMoneyErrors] = useState({ price: "", deposit: "" });
  const [deleteTarget, setDeleteTarget] = useState<ListingSummaryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Properties & Rooms for dropdown in Create Listing
  const [properties, setProperties] = useState<PropertyDto[]>([]);
  const [selectedPropId, setSelectedPropId] = useState<number | null>(null);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [catalogAmenities, setCatalogAmenities] = useState<AmenityDto[]>([]);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedListingForImage, setSelectedListingForImage] = useState<number | null>(null);
  const [listingImages, setListingImages] = useState<ListingImageDto[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [addingImage, setAddingImage] = useState(false);

  // Edit / Detail Listing Modal
  const [editingListing, setEditingListing] = useState<ListingDetailDto | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState(4500000);
  const [editDeposit, setEditDeposit] = useState(4500000);
  const [editMinLeaseMonths, setEditMinLeaseMonths] = useState(6);
  const [editHouseRules, setEditHouseRules] = useState("");
  const [updatingListing, setUpdatingListing] = useState(false);

  // Create Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState(4500000);
  const [deposit, setDeposit] = useState(4500000);
  const [minLeaseMonths, setMinLeaseMonths] = useState(6);
  const [houseRules, setHouseRules] = useState(
    "Giờ giấc tự do, không gây ồn sau 23h, giữ gìn vệ sinh khu vực chung."
  );

  const roomAmenityIds = selectedCatalogIds(
    rooms.find((r) => r.id === selectedRoomId)?.amenityIds || [],
    catalogAmenities
  );
  const createMediaRef = useRef<ListingMediaUploaderHandle>(null);
  const [createdListingId, setCreatedListingId] = useState<number | null>(null);
  const [creationStep, setCreationStep] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Load listings from backend
  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const token = getStoredToken();
    if (!token) {
      setBackendListings([]);
      setIsBackendConnected(false);
      setLoading(false);
      return;
    }

    try {
      const res = await listingsApi.getMyListings();
      if (res.isSuccess && res.data) {
        setBackendListings(res.data);
        setIsBackendConnected(true);
      } else {
        setBackendListings([]);
        setLoadError(res.error?.message || "Không thể tải tin đăng.");
      }
    } catch {
      setLoadError("Không thể kết nối máy chủ.");
      setBackendListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load properties for create form
  useEffect(() => {
    async function fetchProps() {
      const token = getStoredToken();
      if (!token) return;
      try {
        const res = await propertiesApi.getMyProperties();
        if (res.isSuccess && res.data && res.data.length > 0) {
          setProperties(res.data);
          setSelectedPropId(res.data[0].id);
        }
      } catch (err) {
        console.warn("Could not fetch properties", err);
      }
    }
    fetchProps();
  }, []);

  // When selectedPropId changes, load rooms
  useEffect(() => {
    async function fetchRooms() {
      if (!selectedPropId) return;
      try {
        const res = await propertiesApi.getRooms(selectedPropId);
        if (res.isSuccess && res.data && res.data.length > 0) {
          setRooms(res.data);
          setSelectedRoomId(res.data[0].id);
          if (res.data[0].basePrice) {
            setPrice(res.data[0].basePrice);
            setDeposit(res.data[0].basePrice);
          }
        } else {
          setRooms([]);
          setSelectedRoomId(null);
        }
      } catch (err) {
        console.warn("Could not fetch rooms", err);
      }
    }
    fetchRooms();
  }, [selectedPropId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load official amenities from backend catalog
  useEffect(() => {
    async function loadCatalogAmenities() {
      try {
        const res = await catalogsApi.getAmenities();
        if (res.isSuccess && res.data && res.data.length > 0) {
          setCatalogAmenities(res.data);
        }
      } catch (err) {
        console.warn("Could not load amenities catalog", err);
      }
    }
    loadCatalogAmenities();
  }, []);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: backendListings.length };
    backendListings.forEach((item) => {
      const norm = normalizeListingStatus(item.status);
      counts[norm] = (counts[norm] || 0) + 1;
    });
    return counts;
  }, [backendListings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return backendListings.filter((item) => {
      if (statusFilter !== "ALL" && normalizeListingStatus(item.status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const addr = formatListingAddress(item).toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        addr.includes(q) ||
        String(item.id).includes(q) ||
        String(item.roomId).includes(q)
      );
    });
  }, [backendListings, statusFilter, searchQuery]);

  const handleDeleteListing = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await listingsApi.deleteListing(deleteTarget.id);
      if (!res.isSuccess) {
        showToast(res.error?.message || "Không thể xóa tin đăng.", "error");
        return;
      }
      showToast("Đã xóa tin đăng khỏi danh sách quản lý.", "success");
      setDeleteTarget(null);
      await loadData();
    } catch {
      showToast("Không thể kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Submit listing to Admin for Approval
  const handleSubmitApproval = async (listingId: number) => {
    try {
      const res = await listingsApi.submitListing(listingId);
      if (res.isSuccess) {
        showToast("Đã gửi tin đăng đến hàng đợi kiểm duyệt của Admin thành công!", "success");
        loadData();
      } else {
        const errorMsg = res.error?.message || "Không thể gửi duyệt tin đăng.";
        showToast(`Chưa thể gửi duyệt: ${errorMsg}`, "error");
      }
    } catch {
      showToast("Lỗi kết nối khi gửi duyệt tin đăng", "error");
    }
  };

  // Hide or unhide listing
  const handleToggleHideBackend = async (item: ListingSummaryDto) => {
    try {
      const isPublished = normalizeListingStatus(item.status) === "PUBLISHED";
      if (isPublished) {
        const res = await listingsApi.hideListing(item.id);
        if (res.isSuccess) {
          showToast("Đã ẩn tin đăng khỏi danh sách công khai.", "info");
          loadData();
        } else {
          showToast(res.error?.message || "Không thể ẩn tin", "error");
        }
      } else {
        const res = await listingsApi.submitListing(item.id);
        if (res.isSuccess) {
          showToast("Đã gửi yêu cầu kích hoạt lại tin đăng!", "success");
          loadData();
        } else {
          showToast(res.error?.message || "Không thể gửi yêu cầu kích hoạt", "error");
        }
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  // Open Image Management Modal (loads existing images via GET /api/v1/listings/mine/{id})
  const handleOpenImageModal = async (listingId: number) => {
    setSelectedListingForImage(listingId);
    setLoadingImages(true);
    try {
      const res = await listingsApi.getMyListingById(listingId);
      if (res.isSuccess && res.data) {
        setListingImages(res.data.images || []);
      } else {
        setListingImages([]);
      }
    } catch {
      setListingImages([]);
    } finally {
      setLoadingImages(false);
    }
  };

  // Set Primary Image (PATCH /api/v1/listings/{id}/images/{imageId})
  const handleSetPrimaryImage = async (img: ListingImageDto) => {
    if (!selectedListingForImage) return;
    try {
      const res = await listingsApi.updateImage(selectedListingForImage, img.id, {
        isPrimary: true,
        sortOrder: img.sortOrder,
        mediaType: img.mediaType || "IMAGE",
      });
      if (res.isSuccess) {
        showToast("Đã đặt làm ảnh bìa chính!", "success");
        await handleOpenImageModal(selectedListingForImage);
        loadData();
      } else {
        showToast(res.error?.message || "Cập nhật ảnh thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  // Delete Image (DELETE /api/v1/listings/{id}/images/{imageId})
  const handleDeleteImage = async (imageId: number) => {
    if (!selectedListingForImage) return;
    try {
      const res = await listingsApi.deleteImage(selectedListingForImage, imageId);
      if (res.isSuccess) {
        showToast("Đã xóa hình ảnh khỏi tin đăng!", "info");
        await handleOpenImageModal(selectedListingForImage);
        loadData();
      } else {
        showToast(res.error?.message || "Xóa ảnh thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  // Open Edit / Detail Listing Modal (GET /api/v1/listings/mine/{id})
  const handleOpenEditListing = async (listingId: number) => {
    try {
      const res = await listingsApi.getMyListingById(listingId);
      if (res.isSuccess && res.data) {
        const d = res.data;
        setEditingListing(d);
        setEditTitle(d.title);
        setEditDescription(d.description);
        setEditPrice(d.price);
        setEditDeposit(d.depositAmount);
        setEditMinLeaseMonths(d.minLeaseMonths || 6);
        setEditHouseRules(d.houseRules || "");
        setMoneyErrors({ price: "", deposit: "" });
      } else {
        showToast(res.error?.message || "Không thể tải chi tiết tin đăng", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  // Update Listing (PATCH /api/v1/listings/{id})
  const handleUpdateListing = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingListing) return;
    const errors = listingMoneyErrors(editPrice, editDeposit);
    setMoneyErrors(errors);
    if (errors.price || errors.deposit) return;
    if (!e.currentTarget.reportValidity()) return;
    setUpdatingListing(true);
    try {
      const res = await listingsApi.updateListing(editingListing.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        price: Number(editPrice),
        depositAmount: Number(editDeposit),
        minLeaseMonths: Number(editMinLeaseMonths),
        houseRules: editHouseRules.trim() || null,
      });
      if (res.isSuccess) {
        showToast("Đã cập nhật thông tin tin đăng thành công!", "success");
        setEditingListing(null);
        loadData();
      } else {
        showToast(res.error?.message || "Cập nhật tin đăng thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setUpdatingListing(false);
    }
  };

  // Create Listing
  const handleCreateListing = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const errors = listingMoneyErrors(price, deposit);
    setMoneyErrors(errors);
    if (errors.price || errors.deposit) return;
    if (!e.currentTarget.reportValidity()) return;
    if (!selectedRoomId) {
      showToast("Vui lòng chọn hoặc tạo phòng trước khi đăng tin!", "error");
      return;
    }
    if (!createMediaRef.current?.validate()) return;
    setSubmitting(true);
    setCreationStep(createdListingId ? "Đang lưu tin nháp..." : "Đang tạo tin...");
    try {
      const payload = {
        title: title.trim() || `Phòng cho thuê - ${selectedPropId}`,
        description: description.trim() || "Phòng đầy đủ tiện nghi, an ninh tốt, giờ giấc tự do.",
        price: Number(price),
        depositAmount: Number(deposit),
        minLeaseMonths: Number(minLeaseMonths) || 6,
        houseRules: houseRules.trim() || null,
      };
      const res = createdListingId
        ? await listingsApi.updateListing(createdListingId, payload)
        : await listingsApi.createListing({ roomId: selectedRoomId, ...payload });
      if (!res.isSuccess || !res.data) {
        const detailMsg = res.error?.details?.length
          ? `: ${res.error.details.map((detail) => detail.message || detail.field).join(", ")}`
          : "";
        showToast(`${res.error?.message || "Không thể lưu tin đăng"}${detailMsg}`, "error");
        return;
      }
      const listingId = res.data.id;
      setCreatedListingId(listingId);
      setCreationStep("Đang tải ảnh và video...");
      const uploaded = await createMediaRef.current?.upload(listingId);
      if (!uploaded) {
        showToast(
          "Tin đã được lưu nháp. Kiểm tra file lỗi bên dưới và bấm thử lại; file đã tải thành công được giữ nguyên.",
          "info"
        );
        await loadData();
        return;
      }
      showToast("Đã lưu bản nháp cùng ảnh/video. Bạn có thể gửi duyệt từ danh sách tin đăng.", "success");
      setIsCreateOpen(false);
      setCreatedListingId(null);
      await loadData();
    } catch {
      showToast("Không thể hoàn tất lưu bản nháp. Vui lòng kiểm tra kết nối và thử lại.", "error");
    } finally {
      setSubmitting(false);
      setCreationStep("");
    }
  };

  if (!user || user.role === "Tenant") {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <FileText className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Quản Lý &amp; Đăng Tin Cho Thuê
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Vui lòng đăng nhập với tài khoản <strong className="text-ink-primary">Chủ nhà (Landlord)</strong> để quản lý và đăng tin phòng cho thuê.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/landlord/listings"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            <span>Đăng nhập tài khoản Chủ nhà</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10 w-full flex-1 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-primary-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Quản lý tin cho thuê của bạn</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Quản Lý &amp; Đăng Tin Cho Thuê
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Tạo tin từ phòng có sẵn, gửi duyệt lên Quản trị viên và quản lý hiển thị công khai.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setMoneyErrors({ price: "", deposit: "" });
              setIsCreateOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px]"
          >
            Đăng tin cho thuê mới
          </Button>
        </div>
      </div>

      {/* Filter & Search Toolbar (shown when listings exist) */}
      {isBackendConnected && backendListings.length > 0 && (
        <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Lọc tin đăng theo trạng thái"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
            >
              {LANDLORD_LISTING_FILTER_TABS.map((tab) => {
                const count = statusCounts[tab.key] || 0;
                const isSelected = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setStatusFilter(tab.key)}
                    className={cn(
                      "px-3 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap transition-all border inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                      isSelected
                        ? "bg-ink-primary text-white border-ink-primary shadow-card"
                        : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-md text-xs font-bold tabular-nums",
                        isSelected ? "bg-white/20 text-white" : "bg-subtle text-ink-primary"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="w-full lg:w-72">
              <Input
                type="search"
                aria-label="Tìm nhanh tin đăng theo tiêu đề, địa chỉ hoặc mã phòng"
                leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
                placeholder="Tìm tiêu đề, địa chỉ, ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Backend Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Không tải được danh sách tin đăng"
          message={loadError}
          onRetry={loadData}
        />
      ) : isBackendConnected && backendListings.length > 0 ? (
        filteredListings.length === 0 ? (
          <EmptyState
            icon={<Search className="w-6 h-6" aria-hidden="true" />}
            title="Không tìm thấy tin đăng phù hợp"
            description="Không có tin đăng nào khớp với trạng thái hoặc từ khóa tìm kiếm hiện tại."
            action={
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Xóa bộ lọc
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredListings.map((item) => (
              <LandlordListingCard
                key={item.id}
                item={item}
                deleting={deleting}
                onManageImages={handleOpenImageModal}
                onEdit={handleOpenEditListing}
                onDelete={setDeleteTarget}
                onSubmitApproval={handleSubmitApproval}
                onToggleHide={handleToggleHideBackend}
              />
            ))}
          </div>
        )
      ) : (
        <EmptyState
          icon={<FileText className="w-6 h-6" aria-hidden="true" />}
          title="Bạn chưa đăng tin cho thuê nào"
          description="Tạo tin đăng cho thuê phòng để tiếp cận hàng ngàn người thuê tiềm năng trên HomeMatch."
          action={
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setMoneyErrors({ price: "", deposit: "" });
                setIsCreateOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              Đăng Tin Cho Thuê Mới
            </Button>
          }
        />
      )}

      {/* Confirm Delete Listing Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteListing}
        title="Xóa tin đăng"
        description={
          deleteTarget
            ? `Bạn muốn xóa tin "${deleteTarget.title}" khỏi danh sách quản lý? Lịch xem phòng đang chờ hoặc đã xác nhận sẽ bị hủy; phòng, hợp đồng thuê và lịch sử hội thoại vẫn được giữ lại.`
            : ""
        }
        confirmLabel="Xác nhận xóa"
        cancelLabel="Hủy"
        variant="danger"
        loading={deleting}
      />

      {/* Modal: Manage Images */}
      <ListingImagesModal
        listingId={selectedListingForImage}
        images={listingImages}
        loadingImages={loadingImages}
        busy={addingImage}
        onBusyChange={setAddingImage}
        onSetPrimary={handleSetPrimaryImage}
        onDeleteImage={handleDeleteImage}
        onUploaded={async () => {
          if (selectedListingForImage !== null) {
            await handleOpenImageModal(selectedListingForImage);
          }
          await loadData();
        }}
        onClose={() => setSelectedListingForImage(null)}
      />

      {/* Modal: Edit & View Listing Detail */}
      <EditListingModal
        editingListing={editingListing}
        title={editTitle}
        onTitleChange={setEditTitle}
        description={editDescription}
        onDescriptionChange={setEditDescription}
        price={editPrice}
        onPriceChange={setEditPrice}
        deposit={editDeposit}
        onDepositChange={setEditDeposit}
        minLeaseMonths={editMinLeaseMonths}
        onMinLeaseMonthsChange={setEditMinLeaseMonths}
        houseRules={editHouseRules}
        onHouseRulesChange={setEditHouseRules}
        moneyErrors={moneyErrors}
        submitting={updatingListing}
        onClose={() => setEditingListing(null)}
        onSubmit={handleUpdateListing}
      />

      {/* Modal: Create Listing */}
      <CreateListingModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setCreatedListingId(null);
        }}
        submitting={submitting}
        creationStep={creationStep}
        createdListingId={createdListingId}
        properties={properties}
        selectedPropId={selectedPropId}
        onPropertyChange={setSelectedPropId}
        rooms={rooms}
        selectedRoomId={selectedRoomId}
        onRoomChange={(rId) => {
          setSelectedRoomId(rId);
          const foundRoom = rooms.find((rm) => rm.id === rId);
          if (foundRoom) {
            setPrice(foundRoom.basePrice ?? 0);
            setDeposit(foundRoom.basePrice ?? 0);
          }
        }}
        title={title}
        onTitleChange={setTitle}
        price={price}
        onPriceChange={setPrice}
        deposit={deposit}
        onDepositChange={setDeposit}
        minLeaseMonths={minLeaseMonths}
        onMinLeaseMonthsChange={setMinLeaseMonths}
        description={description}
        onDescriptionChange={setDescription}
        houseRules={houseRules}
        onHouseRulesChange={setHouseRules}
        moneyErrors={moneyErrors}
        catalogAmenities={catalogAmenities}
        roomAmenityIds={roomAmenityIds}
        mediaRef={createMediaRef}
        onSubmit={handleCreateListing}
      />
    </div>
  );
}

export default function LandlordListingsPage() {
  return (
    <RoleGuard role="Landlord">
      <LandlordListingsPageContent />
    </RoleGuard>
  );
}
