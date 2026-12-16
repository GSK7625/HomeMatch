"use client";

import React from "react";
import Link from "next/link";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { ListingMedia } from "@/features/listings/ListingMedia";
import {
  ListingMediaUploader,
  type ListingMediaUploaderHandle,
} from "@/features/listings/ListingMediaUploader";
import { getLandlordListingStatusMeta } from "@/features/listings/landlord-listing-helpers";
import { cn, formatAmenityName } from "@/lib/utils";
import {
  AmenityDto,
  ListingDetailDto,
  ListingImageDto,
  PropertyDto,
  RoomDto,
} from "@/types";
import { AlertCircle, Building2, Check, Star, Trash2 } from "lucide-react";

interface ListingImagesModalProps {
  listingId: number | null;
  images: ListingImageDto[];
  loadingImages: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onSetPrimary: (img: ListingImageDto) => void;
  onDeleteImage: (imageId: number) => void;
  onUploaded: () => Promise<void>;
  onClose: () => void;
}

export function ListingImagesModal({
  listingId,
  images,
  loadingImages,
  busy,
  onBusyChange,
  onSetPrimary,
  onDeleteImage,
  onUploaded,
  onClose,
}: ListingImagesModalProps) {
  return (
    <Modal
      isOpen={listingId !== null}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={`Quản Lý Hình Ảnh & Media Tin Đăng #${listingId ?? ""}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div>
          <span className="block text-xs font-semibold text-ink-secondary uppercase tracking-wide mb-2 tabular-nums">
            Danh sách media hiện tại ({images.length})
          </span>

          {loadingImages ? (
            <LoadingSpinner size="sm" label="Đang tải danh sách hình ảnh..." />
          ) : images.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 px-4 text-center bg-subtle rounded-xl border border-dashed border-stone-300">
              Tin đăng này chưa có hình ảnh nào. Hãy thêm ảnh bên dưới!
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-1">
              {images.map((img) => (
                <div
                  key={img.id}
                  className={cn(
                    "relative rounded-xl overflow-hidden border bg-subtle aspect-[16/10]",
                    img.isPrimary
                      ? "border-primary-600 ring-2 ring-primary-600/25"
                      : "border-stone-200"
                  )}
                >
                  <ListingMedia
                    media={img}
                    className={
                      img.mediaType === "VIDEO"
                        ? "w-full h-[calc(100%-2.25rem)] object-contain"
                        : "w-full h-full object-cover"
                    }
                  />
                  <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                    {img.isPrimary && (
                      <span className="px-2 py-0.5 rounded bg-primary-600 text-white text-xs font-semibold">
                        Ảnh bìa
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-stone-900/75 text-white text-xs font-medium tabular-nums">
                      #{img.sortOrder} · {img.mediaType || "IMAGE"}
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-stone-950/85 to-transparent flex items-center justify-between gap-1">
                    {!img.isPrimary ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onSetPrimary(img)}
                        className="px-2 py-1 rounded bg-surface/95 hover:bg-surface text-ink-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Star className="w-3 h-3 text-amber-600" aria-hidden="true" />
                        <span>Đặt ảnh bìa</span>
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-200 font-semibold pl-1">
                        Ảnh chính
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDeleteImage(img.id)}
                      aria-label={`Xóa media #${img.id}`}
                      title="Xóa ảnh"
                      className="p-1.5 rounded bg-rose-700 hover:bg-rose-800 text-white cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {listingId !== null && (
          <ListingMediaUploader
            key={listingId}
            listingId={listingId}
            nextSortOrder={Math.max(-1, ...images.map((image) => image.sortOrder)) + 1}
            onBusyChange={onBusyChange}
            onUploaded={onUploaded}
          />
        )}

        <Button
          variant="outline"
          size="md"
          fullWidth
          disabled={busy}
          onClick={onClose}
        >
          Đóng
        </Button>
      </div>
    </Modal>
  );
}

interface EditListingModalProps {
  editingListing: ListingDetailDto | null;
  title: string;
  onTitleChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  price: number;
  onPriceChange: (val: number) => void;
  deposit: number;
  onDepositChange: (val: number) => void;
  minLeaseMonths: number;
  onMinLeaseMonthsChange: (val: number) => void;
  houseRules: string;
  onHouseRulesChange: (val: string) => void;
  moneyErrors: { price: string; deposit: string };
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function EditListingModal({
  editingListing,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  price,
  onPriceChange,
  deposit,
  onDepositChange,
  minLeaseMonths,
  onMinLeaseMonthsChange,
  houseRules,
  onHouseRulesChange,
  moneyErrors,
  submitting,
  onClose,
  onSubmit,
}: EditListingModalProps) {
  const statusMeta = getLandlordListingStatusMeta(editingListing?.status);

  return (
    <Modal
      isOpen={Boolean(editingListing)}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={editingListing ? `Chi Tiết & Chỉnh Sửa Tin Đăng #${editingListing.id}` : "Chỉnh sửa tin đăng"}
      maxWidth="2xl"
    >
      {editingListing && (
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          {editingListing.review?.rejectionReason && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900 space-y-1"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                <span>Lý do bị Admin từ chối (Lần duyệt #{editingListing.review.revision}):</span>
              </div>
              <p>{editingListing.review.rejectionReason}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-subtle border border-stone-200 text-xs">
            <div>
              <span className="text-ink-muted font-medium block">Mã phòng</span>
              <span className="font-semibold text-sm text-ink-primary tabular-nums">
                Phòng #{editingListing.roomId}
              </span>
            </div>
            <div>
              <span className="text-ink-muted font-medium block">Lượt xem</span>
              <span className="font-semibold text-sm text-ink-primary tabular-nums">
                {editingListing.viewCount || 0} lượt
              </span>
            </div>
            <div>
              <span className="text-ink-muted font-medium block mb-0.5">Trạng thái</span>
              <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
            </div>
          </div>

          <Input
            label="Tiêu đề tin đăng"
            type="text"
            required
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="font-semibold"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Giá thuê tháng (VNĐ)"
              type="number"
              required
              step={1}
              min={1}
              value={price}
              onChange={(e) => onPriceChange(Number(e.target.value))}
              error={moneyErrors.price || undefined}
              className="font-bold text-primary-700 tabular-nums"
            />
            <Input
              label="Tiền đặt cọc (VNĐ)"
              type="number"
              required
              step={1}
              min={0}
              value={deposit}
              onChange={(e) => onDepositChange(Number(e.target.value))}
              error={moneyErrors.deposit || undefined}
              className="font-semibold tabular-nums"
            />
            <Input
              label="Hợp đồng tối thiểu (tháng)"
              type="number"
              min={1}
              max={60}
              required
              value={minLeaseMonths}
              onChange={(e) => onMinLeaseMonthsChange(Number(e.target.value))}
              className="font-semibold tabular-nums"
            />
          </div>

          <Textarea
            label="Mô tả chi tiết"
            rows={3}
            required
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
          />

          <Textarea
            label="Nội quy tòa nhà / phòng (House Rules)"
            rows={2}
            placeholder="VD: Giờ giấc tự do, không hút thuốc trong phòng, giữ vệ sinh chung..."
            value={houseRules}
            onChange={(e) => onHouseRulesChange(e.target.value)}
          />

          <div className="flex gap-2.5 pt-3 border-t border-stone-200">
            <Button
              variant="outline"
              size="md"
              disabled={submitting}
              onClick={onClose}
              className="flex-1"
            >
              Đóng
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              className="flex-1"
            >
              Lưu thay đổi tin đăng
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

interface CreateListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  submitting: boolean;
  creationStep: string;
  createdListingId: number | null;
  properties: PropertyDto[];
  selectedPropId: number | null;
  onPropertyChange: (propId: number) => void;
  rooms: RoomDto[];
  selectedRoomId: number | null;
  onRoomChange: (roomId: number) => void;
  title: string;
  onTitleChange: (val: string) => void;
  price: number;
  onPriceChange: (val: number) => void;
  deposit: number;
  onDepositChange: (val: number) => void;
  minLeaseMonths: number;
  onMinLeaseMonthsChange: (val: number) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  houseRules: string;
  onHouseRulesChange: (val: string) => void;
  moneyErrors: { price: string; deposit: string };
  catalogAmenities: AmenityDto[];
  roomAmenityIds: number[];
  mediaRef: React.RefObject<ListingMediaUploaderHandle | null>;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function CreateListingModal({
  isOpen,
  onClose,
  submitting,
  creationStep,
  createdListingId,
  properties,
  selectedPropId,
  onPropertyChange,
  rooms,
  selectedRoomId,
  onRoomChange,
  title,
  onTitleChange,
  price,
  onPriceChange,
  deposit,
  onDepositChange,
  minLeaseMonths,
  onMinLeaseMonthsChange,
  description,
  onDescriptionChange,
  houseRules,
  onHouseRulesChange,
  moneyErrors,
  catalogAmenities,
  roomAmenityIds,
  mediaRef,
  onSubmit,
}: CreateListingModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Đăng Tin Cho Thuê Phòng Mới"
      maxWidth="2xl"
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <fieldset disabled={submitting} className="space-y-4 min-w-0">
          {createdListingId && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              Bản nháp đã được lưu. Bạn có thể thử lại các file lỗi hoặc đóng để tiếp tục chỉnh sửa sau.
            </p>
          )}

          {properties.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2.5">
              <div className="font-bold flex items-center gap-1.5 text-sm text-amber-900">
                <Building2 className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Chưa có bất động sản hoặc phòng</span>
              </div>
              <p className="text-ink-secondary text-xs leading-relaxed">
                Để tạo tin đăng, bạn cần tạo thông tin Bất động sản và Phòng trước trong hệ thống.
              </p>
              <div>
                <Link
                  href="/landlord/properties"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs transition-colors"
                >
                  <span>Đến trang Quản lý Bất động sản</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-primary-50/50 border border-primary-100 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary-900">
                <Building2 className="w-4 h-4 text-primary-700" aria-hidden="true" />
                <span>Chọn Phòng Trong Tòa Nhà Của Bạn</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Tòa nhà"
                  value={selectedPropId || ""}
                  disabled={createdListingId !== null}
                  onChange={(e) => onPropertyChange(Number(e.target.value))}
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Phòng cụ thể"
                  required
                  value={selectedRoomId || ""}
                  disabled={createdListingId !== null}
                  onChange={(e) => onRoomChange(Number(e.target.value))}
                >
                  {rooms.length > 0 ? (
                    rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        Phòng {r.roomNumber} (Tầng {r.floor} - {r.areaSqm} m²)
                      </option>
                    ))
                  ) : (
                    <option value="">Chưa có phòng trong tòa nhà này</option>
                  )}
                </Select>
              </div>
            </div>
          )}

          <Input
            label="Tiêu đề tin đăng"
            type="text"
            required
            placeholder="VD: Phòng Studio Full Đồ Ban Công Thoáng Mát - Cầu Giấy"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="font-semibold"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Giá thuê tháng (VNĐ)"
              type="number"
              required
              step={1}
              min={1}
              value={price}
              onChange={(e) => onPriceChange(Number(e.target.value))}
              error={moneyErrors.price || undefined}
              className="font-bold text-primary-700 tabular-nums"
            />

            <Input
              label="Tiền đặt cọc (VNĐ)"
              type="number"
              required
              step={1}
              min={0}
              value={deposit}
              onChange={(e) => onDepositChange(Number(e.target.value))}
              error={moneyErrors.deposit || undefined}
              className="font-semibold tabular-nums"
            />

            <Input
              label="Thuê tối thiểu (tháng)"
              type="number"
              min={1}
              max={60}
              required
              value={minLeaseMonths}
              onChange={(e) => onMinLeaseMonthsChange(Number(e.target.value))}
              className="font-semibold tabular-nums"
            />
          </div>

          <Textarea
            label="Mô tả chi tiết phòng"
            rows={3}
            placeholder="Mô tả tiện ích, vị trí gần các trường đại học, quy định giờ giấc..."
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
          />

          <Textarea
            label="Nội quy phòng / tòa nhà (House Rules)"
            rows={2}
            placeholder="VD: Giờ giấc tự do, không gây ồn sau 23h, giữ vệ sinh khu vực chung..."
            value={houseRules}
            onChange={(e) => onHouseRulesChange(e.target.value)}
          />

          <ListingMediaUploader ref={mediaRef} deferred disabled={submitting} />

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink-secondary">
                Tiện ích phòng (theo cấu hình phòng)
              </span>
              <Badge variant="primary" className="tabular-nums">
                {roomAmenityIds.length} tiện ích
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-3 rounded-xl border border-stone-200 bg-subtle">
              {roomAmenityIds.length === 0 ? (
                <p className="text-xs text-ink-muted leading-relaxed">
                  Phòng đang chọn chưa cấu hình tiện ích. Bạn có thể cập nhật tại{" "}
                  <Link href="/landlord/properties" className="font-semibold text-primary-700 hover:underline">
                    Quản lý Phòng trọ
                  </Link>
                  .
                </p>
              ) : (
                catalogAmenities
                  .filter((amenity) => roomAmenityIds.includes(amenity.id))
                  .map((amenity) => (
                    <span
                      key={amenity.id}
                      className="px-3 py-1 rounded-lg text-xs font-semibold border bg-primary-50 text-primary-700 border-primary-100 inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{formatAmenityName(amenity.name)}</span>
                    </span>
                  ))
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Tiện ích được lấy tự động từ phòng đã chọn; để thay đổi, hãy chỉnh sửa tại{" "}
              <Link href="/landlord/properties" className="font-semibold text-primary-700 hover:underline">
                Quản lý Phòng trọ
              </Link>
              .
            </p>
          </div>

          <div className="flex gap-2.5 pt-3 border-t border-stone-200">
            <Button
              variant="outline"
              size="md"
              disabled={submitting}
              onClick={onClose}
              className="flex-1"
            >
              {createdListingId ? "Đóng" : "Hủy"}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              disabled={!selectedRoomId}
              className="flex-1"
            >
              {submitting
                ? creationStep
                : !selectedRoomId
                ? "Cần chọn phòng trước"
                : createdListingId
                ? "Thử lại & Lưu bản nháp"
                : "Lưu bản nháp"}
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
