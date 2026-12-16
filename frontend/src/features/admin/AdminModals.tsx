"use client";

import React from "react";
import { Ban, CheckCircle2 } from "lucide-react";
import {
  AdminListingItemDto,
  AdminUserItemDto,
  ListingDetailDto,
  ViolationReportDto,
} from "@/types";
import { getListingStatusMeta } from "@/features/admin/admin-helpers";
import { ListingMedia } from "@/features/listings/ListingMedia";
import { ConfirmDialog, Modal } from "@/components/Modal";
import { Input, Textarea } from "@/components/Input";
import { Checkbox } from "@/components/Checkbox";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { cn } from "@/lib/utils";

interface AdminModalsProps {
  // 1. Review listing detail
  reviewDetailListing: ListingDetailDto | null;
  onCloseReviewDetail: () => void;
  onApproveFromReview: (listingId: number) => void | Promise<void>;
  onRejectFromReview: (listingId: number) => void;

  // 2. Reject listing
  rejectingListingId: number | null;
  onCloseReject: () => void;
  rejectReason: string;
  onRejectReasonChange: (value: string) => void;
  rejectLoading: boolean;
  onSubmitReject: (e: React.FormEvent) => void;

  // 3. Hide violating listing
  hidingListing: AdminListingItemDto | null;
  onCloseHide: () => void;
  hideReason: string;
  onHideReasonChange: (value: string) => void;
  hideLoading: boolean;
  onSubmitHide: (e: React.FormEvent) => void;

  // 4. Resolve report
  resolvingReport: ViolationReportDto | null;
  onCloseResolve: () => void;
  resolutionChoice: "RESOLVED" | "DISMISSED";
  onResolutionChoiceChange: (choice: "RESOLVED" | "DISMISSED") => void;
  resolutionHideListing: boolean;
  onResolutionHideListingChange: (checked: boolean) => void;
  resolutionNote: string;
  onResolutionNoteChange: (value: string) => void;
  resolveLoading: boolean;
  onSubmitResolve: (e: React.FormEvent) => void;

  // 5. Catalog create/edit
  catalogModalOpen: boolean;
  onCloseCatalogModal: () => void;
  editingCatalogId: number | null;
  catalogSubTab: "roomTypes" | "amenities";
  catalogCode: string;
  onCatalogCodeChange: (value: string) => void;
  catalogName: string;
  onCatalogNameChange: (value: string) => void;
  catalogIsActive: boolean;
  onCatalogIsActiveChange: (checked: boolean) => void;
  savingCatalog: boolean;
  onSubmitCatalog: (e: React.FormEvent) => void;

  // 6. Confirm lock/unlock user
  confirmingLockUser: AdminUserItemDto | null;
  onCloseConfirmLockUser: () => void;
  togglingUserId: number | null;
  onConfirmToggleLockUser: () => void | Promise<void>;
}

/**
 * Consolidated admin modals and destructive-action confirmation dialog built on WCAG Modal primitives.
 */
export function AdminModals({
  reviewDetailListing,
  onCloseReviewDetail,
  onApproveFromReview,
  onRejectFromReview,
  rejectingListingId,
  onCloseReject,
  rejectReason,
  onRejectReasonChange,
  rejectLoading,
  onSubmitReject,
  hidingListing,
  onCloseHide,
  hideReason,
  onHideReasonChange,
  hideLoading,
  onSubmitHide,
  resolvingReport,
  onCloseResolve,
  resolutionChoice,
  onResolutionChoiceChange,
  resolutionHideListing,
  onResolutionHideListingChange,
  resolutionNote,
  onResolutionNoteChange,
  resolveLoading,
  onSubmitResolve,
  catalogModalOpen,
  onCloseCatalogModal,
  editingCatalogId,
  catalogSubTab,
  catalogCode,
  onCatalogCodeChange,
  catalogName,
  onCatalogNameChange,
  catalogIsActive,
  onCatalogIsActiveChange,
  savingCatalog,
  onSubmitCatalog,
  confirmingLockUser,
  onCloseConfirmLockUser,
  togglingUserId,
  onConfirmToggleLockUser,
}: AdminModalsProps) {
  const isUserLocked = confirmingLockUser?.status === "Suspended";

  return (
    <>
      {/* Modal: Review Listing Detail */}
      {reviewDetailListing && (
        <Modal
          isOpen={true}
          onClose={onCloseReviewDetail}
          title={`Chi tiết tin đăng #${reviewDetailListing.id}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-subtle border border-stone-200">
              <div>
                <span className="text-xs font-semibold text-ink-muted block">Giá thuê</span>
                <span className="font-heading font-bold text-primary-700 text-sm tabular-nums">
                  {reviewDetailListing.price.toLocaleString("vi-VN")} đ/tháng
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold text-ink-muted block">Tiền cọc</span>
                <span className="font-semibold text-ink-primary text-sm tabular-nums">
                  {reviewDetailListing.depositAmount.toLocaleString("vi-VN")} đ
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold text-ink-muted block">Trạng thái</span>
                <div className="mt-0.5">
                  <Badge variant={getListingStatusMeta(reviewDetailListing.status).variant}>
                    {getListingStatusMeta(reviewDetailListing.status).label}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold text-ink-muted block">Chủ nhà &amp; Phòng</span>
                <span className="font-semibold text-ink-primary text-sm tabular-nums">
                  Chủ #{reviewDetailListing.landlordId} • Phòng #{reviewDetailListing.roomId}
                </span>
              </div>
            </div>

            {reviewDetailListing.review?.rejectionReason && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-rose-700 font-semibold"
              >
                Lý do / Ghi chú gần nhất: {reviewDetailListing.review.rejectionReason}
              </div>
            )}

            <div className="space-y-1">
              <span className="text-xs font-semibold text-ink-secondary block">Tiêu đề tin đăng</span>
              <p className="p-3 rounded-xl border border-stone-200 font-heading font-semibold text-sm text-ink-primary bg-surface">
                {reviewDetailListing.title}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-ink-secondary block">Mô tả chi tiết</span>
              <p className="p-3 rounded-xl border border-stone-200 text-sm text-ink-secondary whitespace-pre-line bg-surface max-h-40 overflow-y-auto leading-relaxed">
                {reviewDetailListing.description}
              </p>
            </div>

            {reviewDetailListing.images && reviewDetailListing.images.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-ink-secondary block tabular-nums">
                  Hình ảnh đính kèm ({reviewDetailListing.images.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {reviewDetailListing.images.map((img) => (
                    <div
                      key={img.id}
                      className="aspect-[16/10] rounded-lg overflow-hidden border border-stone-200 bg-subtle relative"
                    >
                      <ListingMedia media={img} className="w-full h-full object-contain" />
                      {img.isPrimary && (
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-primary-600 text-white text-xs font-semibold">
                          Ảnh chính
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-3 border-t border-stone-200">
              <Button variant="outline" size="lg" onClick={onCloseReviewDetail} className="flex-1">
                Đóng
              </Button>
              {reviewDetailListing.status === "PENDING_APPROVAL" && (
                <>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => onRejectFromReview(reviewDetailListing.id)}
                    className="flex-1 border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    Từ chối tin này
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => onApproveFromReview(reviewDetailListing.id)}
                    className="flex-1"
                  >
                    Phê duyệt công khai
                  </Button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Reject Pending Listing */}
      {rejectingListingId && (
        <Modal
          isOpen={true}
          onClose={onCloseReject}
          title={`Từ chối phê duyệt tin đăng #${rejectingListingId}`}
          maxWidth="md"
        >
          <form onSubmit={onSubmitReject} noValidate className="space-y-4">
            <Textarea
              id="reject-reason"
              label="Lý do từ chối"
              required
              rows={3}
              placeholder="VD: Hình ảnh không rõ ràng, giá thuê không khớp với mô tả..."
              value={rejectReason}
              onChange={(e) => onRejectReasonChange(e.target.value)}
            />
            <div className="flex flex-wrap gap-2.5 pt-3 border-t border-stone-200">
              <Button variant="outline" size="lg" onClick={onCloseReject} className="flex-1">
                Hủy
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="lg"
                loading={rejectLoading}
                className="flex-1"
              >
                {rejectLoading ? "Đang xử lý..." : "Xác nhận từ chối"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Hide Violating Listing */}
      {hidingListing && (
        <Modal
          isOpen={true}
          onClose={onCloseHide}
          title={`Ẩn tin đăng vi phạm #${hidingListing.id}`}
          maxWidth="md"
        >
          <form onSubmit={onSubmitHide} noValidate className="space-y-4">
            <p className="text-sm text-ink-secondary">
              Tin đăng <strong className="text-ink-primary">{hidingListing.title}</strong> sẽ bị ẩn khỏi kết quả tìm kiếm công khai.
            </p>
            <Textarea
              id="hide-reason"
              label="Lý do ẩn tin vi phạm (tùy chọn)"
              rows={3}
              maxLength={500}
              placeholder="VD: Vi phạm quy định nội dung / Thông tin sai sự thật..."
              value={hideReason}
              onChange={(e) => onHideReasonChange(e.target.value)}
            />
            <div className="flex flex-wrap gap-2.5 pt-3 border-t border-stone-200">
              <Button variant="outline" size="lg" onClick={onCloseHide} className="flex-1">
                Hủy
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="lg"
                loading={hideLoading}
                className="flex-1"
              >
                {hideLoading ? "Đang ẩn..." : "Xác nhận ẩn tin"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Resolve Violation Report */}
      {resolvingReport && (
        <Modal
          isOpen={true}
          onClose={onCloseResolve}
          title={`Xử lý báo cáo vi phạm #${resolvingReport.id}`}
          maxWidth="md"
        >
          <form onSubmit={onSubmitResolve} noValidate className="space-y-4">
            <div className="p-3.5 rounded-xl bg-subtle border border-stone-200 space-y-1">
              <span className="font-heading font-semibold text-sm text-ink-primary block">
                {resolvingReport.targetTitle}
              </span>
              <span className="text-xs text-rose-700 font-semibold block">
                Lý do: {resolvingReport.reason}
              </span>
              {resolvingReport.description && (
                <p className="text-xs text-ink-secondary">{resolvingReport.description}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={resolutionChoice === "RESOLVED"}
                onClick={() => onResolutionChoiceChange("RESOLVED")}
                className={cn(
                  "min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600",
                  resolutionChoice === "RESOLVED"
                    ? "bg-rose-700 text-white border-rose-700"
                    : "bg-surface border-stone-300 text-ink-primary hover:bg-subtle"
                )}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Xác nhận vi phạm</span>
              </button>
              <button
                type="button"
                aria-pressed={resolutionChoice === "DISMISSED"}
                onClick={() => onResolutionChoiceChange("DISMISSED")}
                className={cn(
                  "min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                  resolutionChoice === "DISMISSED"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-surface border-stone-300 text-ink-primary hover:bg-subtle"
                )}
              >
                <Ban className="w-4 h-4" aria-hidden="true" />
                <span>Bác bỏ báo cáo</span>
              </button>
            </div>

            {resolutionChoice === "RESOLVED" &&
              (resolvingReport.listingId || resolvingReport.targetType === "LISTING") && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <Checkbox
                    checked={resolutionHideListing}
                    onChange={(e) => onResolutionHideListingChange(e.target.checked)}
                    label={`Tự động ẩn tin đăng liên quan (#${resolvingReport.listingId || resolvingReport.targetId})`}
                  />
                </div>
              )}

            <Textarea
              id="resolution-note"
              label="Ghi chú kết quả xử lý"
              rows={3}
              maxLength={1000}
              placeholder="Nhập kết luận xử lý hoặc lý do bác bỏ..."
              value={resolutionNote}
              onChange={(e) => onResolutionNoteChange(e.target.value)}
            />

            <div className="flex gap-2.5 pt-3 border-t border-stone-200">
              <Button variant="outline" size="lg" onClick={onCloseResolve} className="flex-1">
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={resolveLoading}
                className="flex-1"
              >
                {resolveLoading ? "Đang lưu..." : "Lưu kết quả"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Create / Edit Catalog Item */}
      {catalogModalOpen && (
        <Modal
          isOpen={true}
          onClose={onCloseCatalogModal}
          title={
            editingCatalogId
              ? `Chỉnh sửa ${catalogSubTab === "roomTypes" ? "Loại phòng" : "Tiện ích"}`
              : `Thêm mới ${catalogSubTab === "roomTypes" ? "Loại phòng" : "Tiện ích"}`
          }
          maxWidth="md"
        >
          <form onSubmit={onSubmitCatalog} noValidate className="space-y-4">
            <Input
              id="catalog-code"
              label="Mã code (chữ hoa, số, _, -)"
              type="text"
              required
              maxLength={50}
              pattern="[A-Za-z0-9_\\-]+"
              placeholder={catalogSubTab === "roomTypes" ? "VD: DUPLEX" : "VD: SMART_TV"}
              value={catalogCode}
              onChange={(e) => onCatalogCodeChange(e.target.value.toUpperCase())}
              className="font-mono"
            />

            <Input
              id="catalog-name"
              label="Tên hiển thị"
              type="text"
              required
              maxLength={100}
              placeholder={catalogSubTab === "roomTypes" ? "VD: Phòng Duplex" : "VD: Smart TV"}
              value={catalogName}
              onChange={(e) => onCatalogNameChange(e.target.value)}
            />

            <Checkbox
              checked={catalogIsActive}
              onChange={(e) => onCatalogIsActiveChange(e.target.checked)}
              label="Hiển thị trong hệ thống"
            />

            <div className="flex gap-2.5 pt-3 border-t border-stone-200">
              <Button variant="outline" size="lg" onClick={onCloseCatalogModal} className="flex-1">
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={savingCatalog}
                className="flex-1"
              >
                {savingCatalog ? "Đang lưu..." : "Lưu danh mục"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ConfirmDialog: Lock / Unlock User Account */}
      {confirmingLockUser && (
        <ConfirmDialog
          isOpen={true}
          onClose={onCloseConfirmLockUser}
          onConfirm={onConfirmToggleLockUser}
          title={
            isUserLocked
              ? `Mở khóa tài khoản ${confirmingLockUser.fullName}?`
              : `Khóa tài khoản ${confirmingLockUser.fullName}?`
          }
          description={
            isUserLocked
              ? `Tài khoản ${confirmingLockUser.email} sẽ được khôi phục quyền đăng nhập và sử dụng hệ thống HomeMatch.`
              : `Tài khoản ${confirmingLockUser.email} sẽ bị tạm ngưng quyền đăng nhập và thao tác trên hệ thống cho đến khi được mở khóa.`
          }
          confirmLabel={isUserLocked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
          cancelLabel="Hủy bỏ"
          variant={isUserLocked ? "primary" : "danger"}
          loading={togglingUserId === confirmingLockUser.id}
        />
      )}
    </>
  );
}
