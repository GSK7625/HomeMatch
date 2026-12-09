"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { ConfirmDialog } from "@/components/Modal";
import { EmptyState, ErrorState, LoadingSpinner, Skeleton } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { propertiesApi } from "@/lib/api-client";
import { leasingApi } from "@/lib/leasing-api";
import {
  formatDate,
  formatVnd,
  getDaysRemaining,
  getDepositMeta,
  getStatusMeta,
  isDeletableContractStatus,
  isHandoverStatus,
  isRestorableContractStatus,
  STATUS_FILTER_TABS,
} from "@/features/leasing/leasing-helpers";
import { parseContractSnapshot } from "@/features/leasing/contract-snapshot";
import { CreateContractModal, RoomOption } from "@/features/leasing/CreateContractModal";
import { LandlordLeadsPanel } from "@/features/leasing/LandlordLeadsPanel";
import { LeasingContractDto } from "@/types";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Trash2,
  User,
  Users,
} from "lucide-react";

function LandlordContractsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const initialSection = searchParams.get("tab") === "leads" ? "leads" : "contracts";
  const [mainSection, setMainSection] = useState<"contracts" | "leads">(initialSection);

  useEffect(() => {
    setMainSection(searchParams.get("tab") === "leads" ? "leads" : "contracts");
  }, [searchParams]);

  const [contracts, setContracts] = useState<LeasingContractDto[]>([]);
  const [expiring, setExpiring] = useState<LeasingContractDto[]>([]);
  const [roomOptions, setRoomOptions] = useState<RoomOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LeasingContractDto | null>(null);
  const [restoringId, setRestoringId] = useState<number | null>(null);

  const loadRooms = useCallback(async () => {
    const propsRes = await propertiesApi.getMyProperties();
    if (!propsRes.isSuccess || !propsRes.data) return;

    const allOptions: RoomOption[] = [];
    await Promise.all(
      propsRes.data.map(async (property) => {
        const roomsRes = await propertiesApi.getRooms(property.id);
        if (roomsRes.isSuccess && roomsRes.data) {
          roomsRes.data.forEach((room) => allOptions.push({ room, property }));
        }
      })
    );
    setRoomOptions(allOptions);
  }, []);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const statusParam =
        activeTab !== "ALL" && activeTab !== "EXPIRING" && activeTab !== "HANDOVER"
          ? activeTab
          : undefined;
      const [listRes, expiringRes] = await Promise.all([
        leasingApi.getContracts({ status: statusParam, roleView: "LANDLORD", page: 1, pageSize: 50 }),
        leasingApi.getExpiringContracts(30),
      ]);

      if (listRes.isSuccess && listRes.data) {
        setContracts(listRes.data.items);
      } else {
        const msg = listRes.error?.message || "Không tải được danh sách hợp đồng.";
        setLoadError(msg);
        showToast(msg, "error");
      }

      if (expiringRes.isSuccess && expiringRes.data) {
        setExpiring(expiringRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, showToast]);

  const handleRestoreContract = async (ctr: LeasingContractDto) => {
    setRestoringId(ctr.id);
    try {
      const res = await leasingApi.restoreContract(ctr.id);
      if (res.isSuccess) {
        showToast(`Đã khôi phục ${ctr.contractCode} về Bản nháp!`, "success");
        await loadContracts();
      } else {
        showToast(res.error?.message || "Không thể khôi phục hợp đồng (có thể bị trùng lịch phòng).", "error");
      }
    } finally {
      setRestoringId(null);
    }
  };

  const confirmDeleteContract = async () => {
    if (!pendingDelete) return;
    setDeletingId(pendingDelete.id);
    try {
      const res = await leasingApi.deleteContract(pendingDelete.id);
      if (res.isSuccess) {
        showToast(`Đã xóa hợp đồng ${pendingDelete.contractCode}!`, "success");
        setContracts((prev) => prev.filter((c) => c.id !== pendingDelete.id));
        setPendingDelete(null);
      } else {
        showToast(res.error?.message || "Không thể xóa hợp đồng này.", "error");
      }
    } finally {
      setDeletingId(null);
    }
  };

  const roomMap = useMemo(() => {
    const map = new Map<number, string>();
    roomOptions.forEach(({ room, property }) => {
      map.set(room.id, `${property.name} · P.${room.roomNumber}`);
    });
    return map;
  }, [roomOptions]);

  useEffect(() => {
    if (!user || user.role === "Tenant") return;
    loadContracts();
    loadRooms();
  }, [user, loadContracts, loadRooms]);

  const displayedContracts = useMemo(() => {
    if (activeTab === "EXPIRING") return expiring;
    if (activeTab === "HANDOVER") return contracts.filter((c) => isHandoverStatus(c.status));
    return contracts;
  }, [contracts, expiring, activeTab]);

  if (!user || user.role === "Tenant") {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto shadow-card">
          <FileText className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary">
          Quản Lý Hợp Đồng Cho Thuê
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
          Vui lòng đăng nhập với tài khoản <strong className="text-ink-primary">Chủ nhà (Landlord)</strong> để soạn thảo, ký điện tử OTP và theo dõi tiền cọc hợp đồng.
        </p>
        <div className="pt-2">
          <Link
            href="/auth/login?redirect=/landlord/contracts"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-primary-600 text-white font-semibold text-sm hover:bg-primary-700 shadow-card transition-colors"
          >
            Đăng nhập tài khoản Chủ nhà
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
            <span>Nghiệp vụ khách thuê, hợp đồng điện tử &amp; tiền cọc · Leasing</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Khách Thuê &amp; Hợp Đồng Cho Thuê
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Theo dõi khách quan tâm theo tin/phòng, soạn hợp đồng điện tử chuẩn pháp lý A4, ký OTP 2 bên và quản lý tiền cọc.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          <Button
            variant="primary"
            size="md"
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px]"
          >
            Soạn hợp đồng mới
          </Button>
        </div>
      </div>

      {/* Main Module Switcher: Hợp đồng & Người thuê vs Khách quan tâm (Leads) */}
      <div role="tablist" aria-label="Phân hệ quản lý khách thuê và hợp đồng" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={mainSection === "contracts"}
          onClick={() => {
            setMainSection("contracts");
            router.replace("/landlord/contracts", { scroll: false });
          }}
          className={cn(
            "inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-semibold transition-all border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2",
            mainSection === "contracts"
              ? "bg-primary-600 text-white border-primary-600 shadow-card"
              : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
          )}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Hợp đồng &amp; Người thuê</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mainSection === "leads"}
          onClick={() => {
            setMainSection("leads");
            router.replace("/landlord/contracts?tab=leads", { scroll: false });
          }}
          className={cn(
            "inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-semibold transition-all border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2",
            mainSection === "leads"
              ? "bg-primary-600 text-white border-primary-600 shadow-card"
              : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
          )}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Khách quan tâm</span>
        </button>
      </div>

      {mainSection === "leads" ? (
        <LandlordLeadsPanel onCreateContractClick={() => setIsCreateOpen(true)} />
      ) : (
        <div className="space-y-5">
          {/* Expiring Banner */}
          {expiring.length > 0 && activeTab !== "EXPIRING" && (
            <div className="px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
              <div className="flex items-center gap-2.5 text-amber-900 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  Có <strong className="font-bold tabular-nums">{expiring.length} hợp đồng</strong> sắp hết hạn trong vòng 30 ngày tới.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("EXPIRING")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 hover:text-amber-950 underline self-start sm:self-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 rounded"
              >
                <span>Xem danh sách sắp hết hạn</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Lọc hợp đồng theo trạng thái"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
          >
            {STATUS_FILTER_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                onClick={() => setActiveTab(t.key)}
                className={cn(
                  "px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                  activeTab === t.key
                    ? "bg-ink-primary text-white border-ink-primary shadow-card"
                    : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Contracts Data View */}
          {loading ? (
            <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-5 sm:p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full" rounded="lg" />
              ))}
            </div>
          ) : loadError ? (
            <ErrorState
              title="Không tải được danh sách hợp đồng"
              message={loadError}
              onRetry={loadContracts}
            />
          ) : displayedContracts.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" aria-hidden="true" />}
              title={
                activeTab === "ALL"
                  ? "Chưa có hợp đồng cho thuê nào"
                  : "Không có hợp đồng ở trạng thái này"
              }
              description={
                activeTab === "ALL"
                  ? "Tạo hợp đồng điện tử đầu tiên để bắt đầu quản lý ký kết OTP và sổ cái tiền cọc."
                  : "Thử chọn tab trạng thái khác hoặc tạo hợp đồng mới."
              }
              action={
                activeTab === "ALL" ? (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => setIsCreateOpen(true)}
                    leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                  >
                    Soạn hợp đồng đầu tiên
                  </Button>
                ) : (
                  <Button variant="outline" size="md" onClick={() => setActiveTab("ALL")}>
                    Xem tất cả hợp đồng
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Mobile Stacked Card View (< md) */}
              <div className="md:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200 overflow-hidden">
                {displayedContracts.map((ctr) => {
                  const statusMeta = getStatusMeta(ctr.status);
                  const depositMeta = getDepositMeta(ctr.depositStatus);
                  const daysLeft = getDaysRemaining(ctr.endDate);
                  const snap = parseContractSnapshot(ctr.documentSnapshot);
                  const roomTitle = roomMap.get(ctr.roomId) || snap.roomName || `Phòng #${ctr.roomId}`;
                  const tenantLabel = snap.tenant?.fullName || `Khách #${ctr.tenantId}`;
                  const detailHref = `/landlord/contracts/${ctr.id}`;

                  return (
                    <div
                      key={ctr.id}
                      onClick={() => router.push(detailHref)}
                      className="p-4 space-y-3 text-sm bg-surface hover:bg-canvas/80 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-semibold bg-subtle px-2 py-0.5 rounded-md text-ink-primary border border-stone-200 tabular-nums">
                              {ctr.contractCode}
                            </span>
                            {ctr.contractFileUrl && (
                              <Badge variant="info">PDF</Badge>
                            )}
                          </div>
                          <div className="font-heading font-semibold text-ink-primary line-clamp-2">
                            {roomTitle}
                          </div>
                        </div>

                        <Badge variant={statusMeta.badgeVariant || "neutral"} className="shrink-0">
                          <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
                          {statusMeta.label}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                        <div className="flex items-center gap-1.5 font-semibold text-ink-primary">
                          <User className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                          <span>{tenantLabel}</span>
                          {snap.tenant?.phone && (
                            <span className="text-ink-muted font-normal tabular-nums">· {snap.tenant.phone}</span>
                          )}
                        </div>
                        {ctr.status === "PENDING_SIGNATURE" && (
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            <span className={cn("inline-flex items-center gap-1", ctr.landlordSignedAt ? "text-emerald-700" : "text-amber-700")}>
                              {ctr.landlordSignedAt ? (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              Chủ nhà
                            </span>
                            <span aria-hidden="true" className="text-stone-300">·</span>
                            <span className={cn("inline-flex items-center gap-1", ctr.tenantSignedAt ? "text-emerald-700" : "text-amber-700")}>
                              {ctr.tenantSignedAt ? (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              Khách thuê
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-subtle border border-stone-200">
                        <div>
                          <span className="text-xs text-ink-muted font-medium block">Giá thuê / tháng</span>
                          <span className="font-bold text-primary-700 text-sm tabular-nums">
                            {formatVnd(ctr.monthlyRent)}
                          </span>
                        </div>
                        <div>
                          <span className="text-xs text-ink-muted font-medium block">Tiền cọc</span>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-semibold text-ink-primary text-sm tabular-nums">
                              {formatVnd(ctr.depositAmount)}
                            </span>
                            <Badge variant={depositMeta.badgeVariant || "neutral"}>
                              {depositMeta.label}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                          <span>{formatDate(ctr.startDate)}</span>
                          <ArrowRight className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                          <span>{formatDate(ctr.endDate)}</span>
                        </span>
                        <span className="tabular-nums">
                          Đóng ngày {ctr.billingDueDay}
                          {ctr.status === "ACTIVE" && daysLeft >= 0 && (
                            <span className={cn("font-semibold ml-1", daysLeft <= 30 ? "text-amber-700" : "text-ink-muted")}>
                              · Còn {daysLeft} ngày
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={detailHref}
                          className={cn(
                            "flex-1 min-h-[40px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors",
                            ctr.status === "PENDING_SIGNATURE" && !ctr.landlordSignedAt
                              ? "bg-primary-600 hover:bg-primary-700 text-white shadow-card"
                              : ctr.status === "SIGNED"
                              ? "bg-emerald-700 hover:bg-emerald-800 text-white shadow-card"
                              : "border border-stone-300 bg-surface hover:bg-subtle text-ink-primary"
                          )}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {ctr.status === "PENDING_SIGNATURE" && !ctr.landlordSignedAt
                              ? "Ký OTP"
                              : ctr.status === "SIGNED"
                              ? "Kích hoạt"
                              : "Mở HĐ"}
                          </span>
                        </Link>

                        {isRestorableContractStatus(ctr.status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRestoreContract(ctr)}
                            loading={restoringId === ctr.id}
                            leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
                            className="min-h-[40px] border-primary-200 text-primary-700 hover:bg-primary-50"
                            title="Khôi phục về Bản nháp"
                          >
                            Khôi phục
                          </Button>
                        )}

                        {isDeletableContractStatus(ctr.status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPendingDelete(ctr)}
                            disabled={deletingId === ctr.id}
                            aria-label={`Xóa hợp đồng ${ctr.contractCode}`}
                            title="Xóa hợp đồng"
                            className="min-h-[40px] border-rose-200 text-rose-700 hover:bg-rose-50 px-3"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block">
                <Table className="min-w-[940px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Mã HĐ &amp; Phòng</TableHead>
                      <TableHead>Khách thuê</TableHead>
                      <TableHead>Thời hạn &amp; Kỳ đóng</TableHead>
                      <TableHead numeric>Giá thuê / tháng</TableHead>
                      <TableHead numeric>Tiền cọc</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right w-[200px]">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayedContracts.map((ctr) => {
                      const statusMeta = getStatusMeta(ctr.status);
                      const depositMeta = getDepositMeta(ctr.depositStatus);
                      const daysLeft = getDaysRemaining(ctr.endDate);
                      const snap = parseContractSnapshot(ctr.documentSnapshot);
                      const roomTitle = roomMap.get(ctr.roomId) || snap.roomName || `Phòng #${ctr.roomId}`;
                      const tenantLabel = snap.tenant?.fullName || `Khách #${ctr.tenantId}`;
                      const detailHref = `/landlord/contracts/${ctr.id}`;

                      return (
                        <TableRow
                          key={ctr.id}
                          onClick={() => router.push(detailHref)}
                          className="cursor-pointer"
                        >
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs font-semibold bg-subtle px-2 py-0.5 rounded-md text-ink-primary border border-stone-200 tabular-nums">
                                  {ctr.contractCode}
                                </span>
                                {ctr.contractFileUrl && <Badge variant="info">PDF</Badge>}
                              </div>
                              <div className="font-semibold text-ink-primary line-clamp-1">{roomTitle}</div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="flex items-center gap-1.5 font-semibold text-ink-primary">
                              <User className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                              <span>{tenantLabel}</span>
                            </div>
                            {snap.tenant?.phone && (
                              <div className="text-xs text-ink-muted mt-0.5 tabular-nums">{snap.tenant.phone}</div>
                            )}
                          </TableCell>

                          <TableCell>
                            <div className="font-medium text-ink-primary flex items-center gap-1.5 text-xs tabular-nums">
                              <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                              <span>{formatDate(ctr.startDate)}</span>
                              <ArrowRight className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                              <span>{formatDate(ctr.endDate)}</span>
                            </div>
                            <div className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5 tabular-nums">
                              <span>Đóng ngày {ctr.billingDueDay}</span>
                              {ctr.status === "ACTIVE" && daysLeft >= 0 && (
                                <span className={cn("font-semibold", daysLeft <= 30 ? "text-amber-700" : "text-ink-muted")}>
                                  · Còn {daysLeft} ngày
                                </span>
                              )}
                            </div>
                          </TableCell>

                          <TableCell numeric className="font-bold text-primary-700">
                            {formatVnd(ctr.monthlyRent)}
                          </TableCell>

                          <TableCell numeric>
                            <div className="font-semibold text-ink-primary tabular-nums">
                              {formatVnd(ctr.depositAmount)}
                            </div>
                            <div className="mt-1 flex justify-end">
                              <Badge variant={depositMeta.badgeVariant || "neutral"}>
                                {depositMeta.label}
                              </Badge>
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge variant={statusMeta.badgeVariant || "neutral"}>
                              <span className={cn("w-1.5 h-1.5 rounded-full", statusMeta.dotClass)} aria-hidden="true" />
                              {statusMeta.label}
                            </Badge>

                            {ctr.status === "PENDING_SIGNATURE" && (
                              <div className="flex items-center gap-2 mt-1.5 text-xs font-medium text-ink-muted">
                                <span className={cn("inline-flex items-center gap-1", ctr.landlordSignedAt ? "text-emerald-700" : "text-amber-700")}>
                                  {ctr.landlordSignedAt ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  Chủ
                                </span>
                                <span aria-hidden="true" className="text-stone-300">·</span>
                                <span className={cn("inline-flex items-center gap-1", ctr.tenantSignedAt ? "text-emerald-700" : "text-amber-700")}>
                                  {ctr.tenantSignedAt ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  Khách
                                </span>
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Link
                                href={detailHref}
                                className={cn(
                                  "min-w-[96px] h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0",
                                  ctr.status === "PENDING_SIGNATURE" && !ctr.landlordSignedAt
                                    ? "bg-primary-600 hover:bg-primary-700 text-white shadow-card"
                                    : ctr.status === "SIGNED"
                                    ? "bg-emerald-700 hover:bg-emerald-800 text-white shadow-card"
                                    : "border border-stone-300 bg-surface hover:bg-subtle text-ink-primary"
                                )}
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {ctr.status === "PENDING_SIGNATURE" && !ctr.landlordSignedAt
                                    ? "Ký OTP"
                                    : ctr.status === "SIGNED"
                                    ? "Kích hoạt"
                                    : "Mở HĐ"}
                                </span>
                              </Link>

                              {isRestorableContractStatus(ctr.status) && (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreContract(ctr)}
                                  disabled={restoringId === ctr.id}
                                  aria-label={`Khôi phục hợp đồng ${ctr.contractCode} về Bản nháp`}
                                  title="Khôi phục về Bản nháp"
                                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-primary-200 text-primary-700 hover:bg-primary-50 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                                >
                                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}

                              {isDeletableContractStatus(ctr.status) && (
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete(ctr)}
                                  disabled={deletingId === ctr.id}
                                  aria-label={`Xóa hợp đồng ${ctr.contractCode}`}
                                  title="Xóa hợp đồng"
                                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>
      )}

      <CreateContractModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        roomOptions={roomOptions}
        onCreated={(created) => {
          loadContracts();
          router.push(`/landlord/contracts/${created.id}`);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => {
          if (deletingId === null) setPendingDelete(null);
        }}
        onConfirm={confirmDeleteContract}
        title="Xác nhận xóa hợp đồng"
        description={
          pendingDelete
            ? `Bạn có chắc chắn muốn xóa vĩnh viễn hợp đồng ${pendingDelete.contractCode}? Thao tác này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Giữ lại"
        variant="danger"
        loading={pendingDelete ? deletingId === pendingDelete.id : false}
      />
    </div>
  );
}

export default function LandlordContractsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20">
          <LoadingSpinner label="Đang tải danh sách khách thuê & hợp đồng..." />
        </div>
      }
    >
      <RoleGuard role="Landlord">
        <LandlordContractsContent />
      </RoleGuard>
    </Suspense>
  );
}
