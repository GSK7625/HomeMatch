"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/features/auth/AuthContext";
import {
  adminDashboardApi,
  adminListingsApi,
  adminUsersApi,
  adminReportsApi,
  adminCatalogsApi,
  getStoredToken,
} from "@/lib/api-client";
import {
  AdminDashboardSummaryDto,
  AdminListingItemDto,
  AdminUserItemDto,
  ListingDetailDto,
  ViolationReportDto,
  AmenityDto,
  RoomTypeDto,
} from "@/types";
import {
  AdminPeriod,
  AdminTab,
  formatFriendlyAdminError,
} from "@/features/admin/admin-helpers";
import { AdminKpiCards } from "@/features/admin/AdminKpiCards";
import { AdminListingsTab } from "@/features/admin/AdminListingsTab";
import { AdminUsersTab } from "@/features/admin/AdminUsersTab";
import { AdminReportsTab } from "@/features/admin/AdminReportsTab";
import { AdminCatalogsTab } from "@/features/admin/AdminCatalogsTab";
import { AdminModals } from "@/features/admin/AdminModals";
import { Select } from "@/components/Select";
import { LoadingSpinner } from "@/components/FeedbackStates";
import { useToast } from "@/components/Toast";
import {
  ShieldCheck,
  Users,
  FileText,
  AlertTriangle,
  Tags,
  Home,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminDashboardPage() {
  const { user, role, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>("listings");
  const [period, setPeriod] = useState<AdminPeriod>("all");
  const [dashboard, setDashboard] = useState<AdminDashboardSummaryDto | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Tab 1: Listings
  const [listings, setListings] = useState<AdminListingItemDto[]>([]);
  const [listingsTotal, setListingsTotal] = useState(0);
  const [listingStatusFilter, setListingStatusFilter] = useState("");
  const [listingKeyword, setListingKeyword] = useState("");
  const [loadingListings, setLoadingListings] = useState(false);
  const [listingsError, setListingsError] = useState<string | null>(null);

  // Reject, Hide & Review Modals
  const [rejectingListingId, setRejectingListingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectLoading, setRejectLoading] = useState(false);

  const [hidingListing, setHidingListing] = useState<AdminListingItemDto | null>(null);
  const [hideReason, setHideReason] = useState("");
  const [hideLoading, setHideLoading] = useState(false);

  const [reviewDetailListing, setReviewDetailListing] = useState<ListingDetailDto | null>(null);

  // Tab 2: Users
  const [users, setUsers] = useState<AdminUserItemDto[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);
  const [confirmingLockUser, setConfirmingLockUser] = useState<AdminUserItemDto | null>(null);

  // Tab 3: Reports
  const [reports, setReports] = useState<ViolationReportDto[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportStatusFilter, setReportStatusFilter] = useState("");
  const [reportTargetFilter, setReportTargetFilter] = useState("");
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [resolvingReport, setResolvingReport] = useState<ViolationReportDto | null>(null);
  const [resolutionChoice, setResolutionChoice] = useState<"RESOLVED" | "DISMISSED">("RESOLVED");
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolutionHideListing, setResolutionHideListing] = useState(true);
  const [resolveLoading, setResolveLoading] = useState(false);

  // Tab 4: Catalogs
  const [catalogSubTab, setCatalogSubTab] = useState<"roomTypes" | "amenities">("roomTypes");
  const [roomTypes, setRoomTypes] = useState<RoomTypeDto[]>([]);
  const [amenities, setAmenities] = useState<AmenityDto[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [catalogsError, setCatalogsError] = useState<string | null>(null);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [editingCatalogId, setEditingCatalogId] = useState<number | null>(null);
  const [catalogCode, setCatalogCode] = useState("");
  const [catalogName, setCatalogName] = useState("");
  const [catalogIsActive, setCatalogIsActive] = useState(true);
  const [savingCatalog, setSavingCatalog] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!getStoredToken()) return;
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const res = await adminDashboardApi.getSummary(period);
      if (res.isSuccess && res.data) {
        setDashboard(res.data);
      } else {
        setDashboardError(formatFriendlyAdminError(res.error?.message));
      }
    } catch {
      setDashboardError(formatFriendlyAdminError(null));
    } finally {
      setLoadingDashboard(false);
    }
  }, [period]);

  const loadListings = useCallback(async () => {
    if (!getStoredToken()) return;
    setLoadingListings(true);
    setListingsError(null);
    try {
      const res = await adminListingsApi.getAll({
        status: listingStatusFilter || undefined,
        keyword: listingKeyword.trim() || undefined,
        page: 1,
        pageSize: 50,
      });
      if (res.isSuccess && res.data) {
        setListings(res.data.items);
        setListingsTotal(res.data.totalCount);
      } else {
        setListings([]);
        setListingsTotal(0);
        setListingsError(formatFriendlyAdminError(res.error?.message));
      }
    } catch {
      setListings([]);
      setListingsTotal(0);
      setListingsError(formatFriendlyAdminError(null));
    } finally {
      setLoadingListings(false);
    }
  }, [listingStatusFilter, listingKeyword]);

  const loadUsers = useCallback(async () => {
    if (!getStoredToken()) return;
    setLoadingUsers(true);
    setUsersError(null);
    try {
      const res = await adminUsersApi.getUsers({
        search: userSearch.trim() || undefined,
        role: userRoleFilter || undefined,
        status: userStatusFilter || undefined,
        page: 1,
        pageSize: 50,
      });
      if (res.isSuccess && res.data) {
        setUsers(res.data.items);
        setUsersTotal(res.data.totalCount);
      } else {
        setUsers([]);
        setUsersTotal(0);
        setUsersError(formatFriendlyAdminError(res.error?.message));
      }
    } catch {
      setUsers([]);
      setUsersTotal(0);
      setUsersError(formatFriendlyAdminError(null));
    } finally {
      setLoadingUsers(false);
    }
  }, [userSearch, userRoleFilter, userStatusFilter]);

  const loadReports = useCallback(async () => {
    if (!getStoredToken()) return;
    setLoadingReports(true);
    setReportsError(null);
    try {
      const res = await adminReportsApi.getReports({
        status: reportStatusFilter || undefined,
        targetType: reportTargetFilter || undefined,
        page: 1,
        pageSize: 50,
      });
      if (res.isSuccess && res.data) {
        setReports(res.data.items);
        setReportsTotal(res.data.totalCount);
      } else {
        setReports([]);
        setReportsTotal(0);
        setReportsError(formatFriendlyAdminError(res.error?.message));
      }
    } catch {
      setReports([]);
      setReportsTotal(0);
      setReportsError(formatFriendlyAdminError(null));
    } finally {
      setLoadingReports(false);
    }
  }, [reportStatusFilter, reportTargetFilter]);

  const loadCatalogs = useCallback(async () => {
    if (!getStoredToken()) return;
    setLoadingCatalogs(true);
    setCatalogsError(null);
    try {
      const [rtRes, amRes] = await Promise.all([
        adminCatalogsApi.getRoomTypes(),
        adminCatalogsApi.getAmenities(),
      ]);
      if (rtRes.isSuccess && rtRes.data) setRoomTypes(rtRes.data);
      if (amRes.isSuccess && amRes.data) setAmenities(amRes.data);
      if (!rtRes.isSuccess || !amRes.isSuccess) {
        setCatalogsError(
          formatFriendlyAdminError(rtRes.error?.message || amRes.error?.message)
        );
      }
    } catch {
      setCatalogsError(formatFriendlyAdminError(null));
    } finally {
      setLoadingCatalogs(false);
    }
  }, []);

  useEffect(() => {
    if (user && role === "Admin") loadDashboard();
  }, [user, role, loadDashboard]);

  useEffect(() => {
    if (user && role === "Admin") loadListings();
  }, [user, role, loadListings]);

  useEffect(() => {
    if (user && role === "Admin") loadUsers();
  }, [user, role, loadUsers]);

  useEffect(() => {
    if (user && role === "Admin") loadReports();
  }, [user, role, loadReports]);

  useEffect(() => {
    if (user && role === "Admin") loadCatalogs();
  }, [user, role, loadCatalogs]);

  const handleOpenReviewDetail = async (listingId: number) => {
    try {
      const res = await adminListingsApi.getReviewListing(listingId);
      if (res.isSuccess && res.data) {
        setReviewDetailListing(res.data);
      } else {
        showToast(res.error?.message || "Không thể tải chi tiết tin đăng", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    }
  };

  const handleApproveBackend = async (listingId: number) => {
    try {
      const res = await adminListingsApi.approve(listingId);
      if (res.isSuccess) {
        showToast(`Đã duyệt tin #${listingId} thành công!`, "success");
        await Promise.all([loadListings(), loadDashboard()]);
      } else {
        showToast(res.error?.message || "Duyệt tin thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleRejectBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingListingId || !rejectReason.trim()) {
      showToast("Vui lòng nhập lý do từ chối tin đăng!", "error");
      return;
    }
    setRejectLoading(true);
    try {
      const res = await adminListingsApi.reject(rejectingListingId, rejectReason.trim());
      if (res.isSuccess) {
        showToast(`Đã từ chối tin #${rejectingListingId} kèm lý do.`, "info");
        setRejectingListingId(null);
        setRejectReason("");
        await Promise.all([loadListings(), loadDashboard()]);
      } else {
        showToast(res.error?.message || "Từ chối thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setRejectLoading(false);
    }
  };

  const handleHideListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hidingListing) return;
    setHideLoading(true);
    try {
      const res = await adminListingsApi.hide(hidingListing.id, hideReason.trim() || undefined);
      if (res.isSuccess) {
        showToast(`Đã ẩn tin #${hidingListing.id} khỏi sàn.`, "success");
        setHidingListing(null);
        setHideReason("");
        await Promise.all([loadListings(), loadDashboard()]);
      } else {
        showToast(res.error?.message || "Không thể ẩn tin đăng", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setHideLoading(false);
    }
  };

  const handleConfirmToggleLockUser = async () => {
    if (!confirmingLockUser) return;
    const acc = confirmingLockUser;
    setTogglingUserId(acc.id);
    const isLocked = acc.status === "Suspended";
    try {
      const res = isLocked
        ? await adminUsersApi.unlock(acc.id)
        : await adminUsersApi.lock(acc.id);
      if (res.isSuccess && res.data) {
        showToast(
          isLocked
            ? `Đã mở khóa tài khoản ${acc.fullName}!`
            : `Đã khóa tài khoản ${acc.fullName}.`,
          isLocked ? "success" : "info"
        );
        setConfirmingLockUser(null);
        await Promise.all([loadUsers(), loadDashboard()]);
      } else {
        showToast(res.error?.message || "Thao tác thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleResolveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingReport) return;
    setResolveLoading(true);
    try {
      const res = await adminReportsApi.resolve(resolvingReport.id, {
        resolution: resolutionChoice,
        adminNote: resolutionNote.trim() || undefined,
        hideListing: resolutionChoice === "RESOLVED" ? resolutionHideListing : false,
      });
      if (res.isSuccess) {
        showToast(
          resolutionChoice === "RESOLVED"
            ? "Đã xác nhận vi phạm và cập nhật báo cáo."
            : "Đã bác bỏ báo cáo vi phạm.",
          "success"
        );
        setResolvingReport(null);
        setResolutionNote("");
        await Promise.all([loadReports(), loadListings(), loadDashboard()]);
      } else {
        showToast(res.error?.message || "Không thể xử lý báo cáo", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setResolveLoading(false);
    }
  };

  const openCreateCatalogModal = () => {
    setEditingCatalogId(null);
    setCatalogCode("");
    setCatalogName("");
    setCatalogIsActive(true);
    setCatalogModalOpen(true);
  };

  const openEditCatalogModal = (item: RoomTypeDto | AmenityDto) => {
    setEditingCatalogId(item.id);
    setCatalogCode(item.code);
    setCatalogName(item.name);
    setCatalogIsActive(item.isActive ?? true);
    setCatalogModalOpen(true);
  };

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = catalogCode.trim().toUpperCase();
    const name = catalogName.trim();
    if (!code || !name) {
      showToast("Vui lòng nhập đầy đủ mã code và tên hiển thị.", "error");
      return;
    }
    setSavingCatalog(true);
    try {
      const res =
        catalogSubTab === "roomTypes"
          ? editingCatalogId
            ? await adminCatalogsApi.updateRoomType(editingCatalogId, {
                code,
                name,
                isActive: catalogIsActive,
              })
            : await adminCatalogsApi.createRoomType({ code, name, isActive: catalogIsActive })
          : editingCatalogId
          ? await adminCatalogsApi.updateAmenity(editingCatalogId, {
              code,
              name,
              isActive: catalogIsActive,
            })
          : await adminCatalogsApi.createAmenity({ code, name, isActive: catalogIsActive });

      if (res.isSuccess) {
        showToast(
          editingCatalogId ? "Đã cập nhật danh mục." : "Đã thêm mới danh mục.",
          "success"
        );
        setCatalogModalOpen(false);
        await loadCatalogs();
      } else {
        showToast(res.error?.message || "Lưu danh mục thất bại.", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleToggleCatalogActive = async (item: RoomTypeDto | AmenityDto) => {
    const nextActive = !(item.isActive ?? true);
    try {
      const res =
        catalogSubTab === "roomTypes"
          ? await adminCatalogsApi.updateRoomType(item.id, { isActive: nextActive })
          : await adminCatalogsApi.updateAmenity(item.id, { isActive: nextActive });
      if (res.isSuccess) {
        showToast(
          nextActive ? `Đã bật hiển thị "${item.name}".` : `Đã ẩn "${item.name}".`,
          "success"
        );
        await loadCatalogs();
      } else {
        showToast(res.error?.message || "Cập nhật thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  if (authLoading) {
    return (
      <div className="bg-canvas min-h-[60vh] flex items-center justify-center px-4">
        <LoadingSpinner label="Đang kiểm tra quyền quản trị..." size="lg" />
      </div>
    );
  }

  if (!user || role !== "Admin") {
    return (
      <div className="bg-canvas flex-1 w-full py-12 sm:py-20 px-4">
        <div className="max-w-lg mx-auto bg-surface border border-stone-200 rounded-2xl shadow-card p-6 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
              Khu vực dành riêng cho Quản trị viên
            </h1>
            <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
              Bạn cần đăng nhập với tài khoản có quyền Quản trị viên (Admin) để truy cập cổng thông tin kiểm duyệt và vận hành hệ thống.
            </p>
          </div>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/auth/login?redirect=/admin/dashboard"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <span>Đăng nhập quyền Admin</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-lg bg-surface hover:bg-subtle text-ink-primary border border-stone-300 font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Về trang chủ</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingListingsCount = dashboard?.listings.pendingApprovalListings ?? 0;
  const pendingReportsCount = dashboard?.reports.pendingReports ?? 0;

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "listings",
      label: `Quản lý & duyệt tin (${listingsTotal})${
        pendingListingsCount > 0 ? ` • ${pendingListingsCount} chờ` : ""
      }`,
      icon: FileText,
    },
    {
      id: "users",
      label: `Quản lý tài khoản (${usersTotal})`,
      icon: Users,
    },
    {
      id: "reports",
      label: `Báo cáo vi phạm (${reportsTotal})${
        pendingReportsCount > 0 ? ` • ${pendingReportsCount} mới` : ""
      }`,
      icon: AlertTriangle,
    },
    {
      id: "catalogs",
      label: `Quản lý danh mục (${roomTypes.length + amenities.length})`,
      icon: Tags,
    },
  ];

  return (
    <div className="bg-canvas flex-1 w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quản trị hệ thống HomeMatch</span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
              Bảng điều khiển Quản trị viên
            </h1>
            <p className="text-sm text-ink-muted">
              Thống kê tổng quan, kiểm duyệt tin đăng, quản lý tài khoản, xử lý vi phạm và danh mục tìm kiếm.
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <Select
              containerClassName="flex-1 sm:w-48"
              aria-label="Kỳ thống kê"
              value={period}
              onChange={(e) => setPeriod(e.target.value as AdminPeriod)}
            >
              <option value="all">Kỳ: Toàn thời gian</option>
              <option value="today">Kỳ: Hôm nay</option>
              <option value="week">Kỳ: 7 ngày qua</option>
              <option value="month">Kỳ: 30 ngày qua</option>
              <option value="year">Kỳ: 1 năm qua</option>
            </Select>
          </div>
        </header>

        {/* KPI Summary Cards */}
        <AdminKpiCards
          dashboard={dashboard}
          period={period}
          loading={loadingDashboard}
          error={dashboardError}
          onRetry={loadDashboard}
        />

        {/* Accessible Tabs Header */}
        <div
          role="tablist"
          aria-label="Phân hệ quản trị"
          className="flex items-center gap-2 sm:gap-5 border-b border-stone-200 overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`admin-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`admin-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "min-h-[44px] pb-3 pt-1 px-1 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded-t",
                  isActive
                    ? "border-primary-600 text-primary-700"
                    : "border-transparent text-ink-muted hover:text-ink-primary"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Panel Content */}
        <section
          id={`admin-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`admin-tab-${activeTab}`}
        >
          {activeTab === "listings" && (
            <AdminListingsTab
              listings={listings}
              keyword={listingKeyword}
              onKeywordChange={setListingKeyword}
              statusFilter={listingStatusFilter}
              onStatusFilterChange={setListingStatusFilter}
              loading={loadingListings}
              error={listingsError}
              onRetry={loadListings}
              onResetFilters={() => {
                setListingKeyword("");
                setListingStatusFilter("");
              }}
              onOpenReviewDetail={handleOpenReviewDetail}
              onApprove={handleApproveBackend}
              onOpenReject={(id) => {
                setRejectingListingId(id);
                setRejectReason("");
              }}
              onOpenHide={(item) => {
                setHidingListing(item);
                setHideReason("");
              }}
            />
          )}

          {activeTab === "users" && (
            <AdminUsersTab
              users={users}
              search={userSearch}
              onSearchChange={setUserSearch}
              roleFilter={userRoleFilter}
              onRoleFilterChange={setUserRoleFilter}
              statusFilter={userStatusFilter}
              onStatusFilterChange={setUserStatusFilter}
              loading={loadingUsers}
              error={usersError}
              onRetry={loadUsers}
              onResetFilters={() => {
                setUserSearch("");
                setUserRoleFilter("");
                setUserStatusFilter("");
              }}
              togglingUserId={togglingUserId}
              onRequestToggleLock={setConfirmingLockUser}
            />
          )}

          {activeTab === "reports" && (
            <AdminReportsTab
              reports={reports}
              statusFilter={reportStatusFilter}
              onStatusFilterChange={setReportStatusFilter}
              targetFilter={reportTargetFilter}
              onTargetFilterChange={setReportTargetFilter}
              loading={loadingReports}
              error={reportsError}
              onRetry={loadReports}
              onResetFilters={() => {
                setReportStatusFilter("");
                setReportTargetFilter("");
              }}
              onOpenResolve={(rep) => {
                setResolvingReport(rep);
                setResolutionChoice("RESOLVED");
                setResolutionNote("");
                setResolutionHideListing(true);
              }}
            />
          )}

          {activeTab === "catalogs" && (
            <AdminCatalogsTab
              subTab={catalogSubTab}
              onSubTabChange={setCatalogSubTab}
              roomTypes={roomTypes}
              amenities={amenities}
              loading={loadingCatalogs}
              error={catalogsError}
              onRetry={loadCatalogs}
              onOpenCreate={openCreateCatalogModal}
              onOpenEdit={openEditCatalogModal}
              onToggleActive={handleToggleCatalogActive}
            />
          )}
        </section>

        {/* Modals & ConfirmDialog */}
        <AdminModals
          reviewDetailListing={reviewDetailListing}
          onCloseReviewDetail={() => setReviewDetailListing(null)}
          onApproveFromReview={async (id) => {
            setReviewDetailListing(null);
            await handleApproveBackend(id);
          }}
          onRejectFromReview={(id) => {
            setReviewDetailListing(null);
            setRejectingListingId(id);
            setRejectReason("");
          }}
          rejectingListingId={rejectingListingId}
          onCloseReject={() => setRejectingListingId(null)}
          rejectReason={rejectReason}
          onRejectReasonChange={setRejectReason}
          rejectLoading={rejectLoading}
          onSubmitReject={handleRejectBackend}
          hidingListing={hidingListing}
          onCloseHide={() => setHidingListing(null)}
          hideReason={hideReason}
          onHideReasonChange={setHideReason}
          hideLoading={hideLoading}
          onSubmitHide={handleHideListing}
          resolvingReport={resolvingReport}
          onCloseResolve={() => setResolvingReport(null)}
          resolutionChoice={resolutionChoice}
          onResolutionChoiceChange={setResolutionChoice}
          resolutionHideListing={resolutionHideListing}
          onResolutionHideListingChange={setResolutionHideListing}
          resolutionNote={resolutionNote}
          onResolutionNoteChange={setResolutionNote}
          resolveLoading={resolveLoading}
          onSubmitResolve={handleResolveReport}
          catalogModalOpen={catalogModalOpen}
          onCloseCatalogModal={() => setCatalogModalOpen(false)}
          editingCatalogId={editingCatalogId}
          catalogSubTab={catalogSubTab}
          catalogCode={catalogCode}
          onCatalogCodeChange={setCatalogCode}
          catalogName={catalogName}
          onCatalogNameChange={setCatalogName}
          catalogIsActive={catalogIsActive}
          onCatalogIsActiveChange={setCatalogIsActive}
          savingCatalog={savingCatalog}
          onSubmitCatalog={handleSaveCatalog}
          confirmingLockUser={confirmingLockUser}
          onCloseConfirmLockUser={() => setConfirmingLockUser(null)}
          togglingUserId={togglingUserId}
          onConfirmToggleLockUser={handleConfirmToggleLockUser}
        />
      </div>
    </div>
  );
}
