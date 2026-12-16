"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { propertiesApi, getStoredToken } from "@/lib/api-client";
import { leasingApi } from "@/lib/leasing-api";
import { billingApi } from "@/lib/billing-api";
import {
  BillingDebtSummaryDto,
  BillingInvoiceDto,
  BillingUtilityReadingDto,
  LeasingContractDto,
  PropertyDto,
  RoomDto,
  TariffDto,
} from "@/types";
import {
  buildContractDisplayMap,
  formatDate,
  formatVnd,
  getInvoiceStatusMeta,
  getRemainingDebt,
  INVOICE_STATUS_FILTER_OPTIONS,
} from "@/features/billing/billing-helpers";
import { InvoiceDetailModal } from "@/features/billing/InvoiceDetailModal";
import { useToast } from "@/components/Toast";
import { Modal } from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Checkbox } from "@/components/Checkbox";
import { Input, Textarea } from "@/components/Input";
import { Select } from "@/components/Select";
import { EmptyState, LoadingSpinner } from "@/components/FeedbackStates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/Table";
import {
  Zap,
  Droplet,
  Calculator,
  DollarSign,
  Settings,
  Building2,
  ShieldCheck,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Eye,
  XCircle,
  FilePlus2,
  DoorOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";

function LandlordUtilitiesPageContent() {
  const { user, role } = useAuth();
  const { showToast } = useToast();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("ALL");

  // Backend properties, rooms & tariffs
  const [properties, setProperties] = useState<PropertyDto[]>([]);
  const [selectedPropId, setSelectedPropId] = useState<number | null>(null);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [selectedRoomScope, setSelectedRoomScope] = useState<number | null>(null); // null = Toàn bộ tòa nhà, number = Phòng cụ thể
  const [tariffs, setTariffs] = useState<TariffDto[]>([]);

  // Contracts, Readings, Invoices & Debts
  const [contracts, setContracts] = useState<LeasingContractDto[]>([]);
  const [readings, setReadings] = useState<BillingUtilityReadingDto[]>([]);
  const [invoices, setInvoices] = useState<BillingInvoiceDto[]>([]);
  const [debtSummary, setDebtSummary] = useState<BillingDebtSummaryDto | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Modals
  const [isTariffModalOpen, setIsTariffModalOpen] = useState(false);
  const [readingModalContract, setReadingModalContract] = useState<LeasingContractDto | null>(null);
  const [detailInvoiceId, setDetailInvoiceId] = useState<number | null>(null);
  const [cancellingInvoice, setCancellingInvoice] = useState<BillingInvoiceDto | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [creatingInvoiceContractId, setCreatingInvoiceContractId] = useState<number | null>(null);

  // Tariff Summary State
  const [elecUnitPrice, setElecUnitPrice] = useState(3800);
  const [waterUnitPrice, setWaterUnitPrice] = useState(28000);
  const [serviceFee, setServiceFee] = useState(0);

  // Tariff Edit Form State
  const [formElecPrice, setFormElecPrice] = useState(3800);
  const [formElecMethod, setFormElecMethod] = useState("PER_KWH");
  const [formWaterPrice, setFormWaterPrice] = useState(28000);
  const [formWaterMethod, setFormWaterMethod] = useState("PER_M3");
  const [formServicePrice, setFormServicePrice] = useState(0);
  const [formServiceMethod, setFormServiceMethod] = useState("FIXED_PER_MONTH");
  const [savingTariffs, setSavingTariffs] = useState(false);

  // Meter Reading Form State
  const [elecOldInput, setElecOldInput] = useState<number>(0);
  const [elecNewInput, setElecNewInput] = useState<number>(0);
  const [waterOldInput, setWaterOldInput] = useState<number>(0);
  const [waterNewInput, setWaterNewInput] = useState<number>(0);
  const [savingReading, setSavingReading] = useState(false);
  const [issueInvoiceImmediately, setIssueInvoiceImmediately] = useState(false);

  const CALC_METHOD_LABELS: Record<string, string> = {
    PER_KWH: "Theo số điện (kWh)",
    PER_M3: "Theo khối nước (m³)",
    PER_PERSON: "Theo đầu người / tháng",
    FIXED_PER_MONTH: "Cố định / phòng / tháng",
    FREE: "Miễn phí (0đ)",
  };

  const contractMap = useMemo(() => buildContractDisplayMap(contracts), [contracts]);

  const roomMap = useMemo(() => {
    const m: Record<number, RoomDto> = {};
    for (const r of rooms) {
      m[r.id] = r;
    }
    return m;
  }, [rooms]);

  // Load properties
  const loadProperties = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const res = await propertiesApi.getMyProperties();
      if (res.isSuccess && res.data && res.data.length > 0) {
        setProperties(res.data);
        setSelectedPropId((prev) => (prev ? prev : res.data![0].id));
      }
    } catch (err) {
      console.warn("Could not load properties for tariffs", err);
    }
  }, []);

  // Load rooms for selected property
  const loadRooms = useCallback(async (propId: number) => {
    try {
      const res = await propertiesApi.getRooms(propId);
      if (res.isSuccess && res.data) {
        setRooms(res.data);
      } else {
        setRooms([]);
      }
    } catch {
      setRooms([]);
    }
  }, []);

  // Load tariffs for selected property and optional roomId
  const loadTariffs = useCallback(async (propId: number, roomId: number | null) => {
    try {
      const res = await propertiesApi.getTariffs(propId, roomId);
      if (res.isSuccess && res.data) {
        setTariffs(res.data);
        const e = res.data.find((t) => t.tariffType === "ELECTRICITY");
        const w = res.data.find((t) => t.tariffType === "WATER");
        const s = res.data.find((t) => t.tariffType === "SERVICE");

        if (e) {
          setElecUnitPrice(e.unitPrice);
          setFormElecPrice(e.unitPrice);
          setFormElecMethod(e.calcMethod || "PER_KWH");
        }
        if (w) {
          setWaterUnitPrice(w.unitPrice);
          setFormWaterPrice(w.unitPrice);
          setFormWaterMethod(w.calcMethod || "PER_M3");
        }
        setFormServicePrice(s?.unitPrice ?? 0);
        setFormServiceMethod(s?.calcMethod ?? "FIXED_PER_MONTH");
        setServiceFee(s && s.calcMethod !== "FREE" ? s.unitPrice : 0);
      }
    } catch (err) {
      console.warn("Could not load tariffs", err);
    }
  }, []);

  // Load contracts, utility readings, invoices and debt summary
  const loadBillingAndReadingsData = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    setLoadingData(true);
    try {
      const [contractsRes, readingsRes, invoicesRes, debtRes] = await Promise.all([
        leasingApi.getContracts({ roleView: "LANDLORD", page: 1, pageSize: 100 }),
        billingApi.getUtilityReadings({
          propertyId: selectedPropId ?? undefined,
          month: selectedMonth,
          year: selectedYear,
        }),
        billingApi.getInvoices({
          propertyId: selectedPropId ?? undefined,
          month: selectedMonth,
          year: selectedYear,
          page: 1,
          pageSize: 100,
        }),
        billingApi.getDebtSummary({
          propertyId: selectedPropId ?? undefined,
        }),
      ]);

      if (contractsRes.isSuccess && contractsRes.data) {
        setContracts(contractsRes.data.items);
      }
      if (readingsRes.isSuccess && readingsRes.data) {
        setReadings(readingsRes.data);
      } else {
        setReadings([]);
      }
      if (invoicesRes.isSuccess && invoicesRes.data) {
        setInvoices(invoicesRes.data.items);
      } else {
        setInvoices([]);
      }
      if (debtRes.isSuccess && debtRes.data) {
        setDebtSummary(debtRes.data);
      } else {
        setDebtSummary(null);
      }
    } catch {
      showToast("Không thể tải dữ liệu chỉ số điện nước và hóa đơn.", "error");
    } finally {
      setLoadingData(false);
    }
  }, [selectedPropId, selectedMonth, selectedYear, showToast]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    if (selectedPropId) {
      setSelectedRoomScope(null);
      loadRooms(selectedPropId);
    }
  }, [selectedPropId, loadRooms]);

  useEffect(() => {
    if (selectedPropId) {
      loadTariffs(selectedPropId, selectedRoomScope);
    }
  }, [selectedPropId, selectedRoomScope, loadTariffs]);

  useEffect(() => {
    loadBillingAndReadingsData();
  }, [loadBillingAndReadingsData]);

  // Handle Save Tariffs to Backend (Property-wide or Room-specific)
  const handleSaveTariffs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropId) {
      showToast("Vui lòng chọn bất động sản cần cài đặt biểu phí!", "error");
      return;
    }
    setSavingTariffs(true);
    try {
      const payload = {
        roomId: selectedRoomScope,
        tariffs: [
          {
            tariffType: "ELECTRICITY",
            calcMethod: formElecMethod,
            unitPrice: formElecMethod === "FREE" ? 0 : Number(formElecPrice),
          },
          {
            tariffType: "WATER",
            calcMethod: formWaterMethod,
            unitPrice: formWaterMethod === "FREE" ? 0 : Number(formWaterPrice),
          },
          {
            tariffType: "SERVICE",
            calcMethod: formServiceMethod,
            unitPrice: formServiceMethod === "FREE" ? 0 : Number(formServicePrice),
          },
        ],
      };
      const res = await propertiesApi.setTariffs(selectedPropId, payload, selectedRoomScope);
      if (res.isSuccess) {
        const targetLabel = selectedRoomScope
          ? `Phòng ${roomMap[selectedRoomScope]?.roomNumber || `#${selectedRoomScope}`}`
          : "Toàn bộ tòa nhà";
        showToast(`Đã lưu đơn giá điện nước cho ${targetLabel} thành công!`, "success");
        setIsTariffModalOpen(false);
        loadTariffs(selectedPropId, selectedRoomScope);
      } else {
        showToast(res.error?.message || "Cập nhật biểu phí thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setSavingTariffs(false);
    }
  };

  // Open Record Meter Reading Modal for a Contract
  const handleOpenReadingModal = async (ctr: LeasingContractDto) => {
    setReadingModalContract(ctr);
    setIssueInvoiceImmediately(false);

    const existingReading = readings.find((r) => r.roomId === ctr.roomId);
    if (existingReading) {
      setElecOldInput(existingReading.electricityOld);
      setElecNewInput(existingReading.electricityNew);
      setWaterOldInput(existingReading.waterOld);
      setWaterNewInput(existingReading.waterNew);
      return;
    }

    // Gợi ý chỉ số đầu kỳ bằng chỉ số cuối kỳ của tháng trước
    setElecOldInput(0);
    setElecNewInput(0);
    setWaterOldInput(0);
    setWaterNewInput(0);

    try {
      const prevRes = await billingApi.getLatestPreviousReading(
        ctr.roomId,
        selectedMonth,
        selectedYear
      );
      if (prevRes.isSuccess && prevRes.data) {
        setElecOldInput(prevRes.data.electricityNew);
        setElecNewInput(prevRes.data.electricityNew);
        setWaterOldInput(prevRes.data.waterNew);
        setWaterNewInput(prevRes.data.waterNew);
      }
    } catch {
      // Ignore fallback error
    }
  };

  // Save Utility Reading (and optionally create invoice immediately)
  const handleSaveReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readingModalContract) return;

    if (elecNewInput < elecOldInput) {
      showToast("Chỉ số điện cuối kỳ phải lớn hơn hoặc bằng chỉ số đầu kỳ!", "error");
      return;
    }
    if (waterNewInput < waterOldInput) {
      showToast("Chỉ số nước cuối kỳ phải lớn hơn hoặc bằng chỉ số đầu kỳ!", "error");
      return;
    }

    setSavingReading(true);
    try {
      const res = await billingApi.recordUtilityReading({
        contractId: readingModalContract.id,
        billingMonth: selectedMonth,
        billingYear: selectedYear,
        electricityOld: Number(elecOldInput),
        electricityNew: Number(elecNewInput),
        waterOld: Number(waterOldInput),
        waterNew: Number(waterNewInput),
      });

      if (!res.isSuccess || !res.data) {
        showToast(res.error?.message || "Ghi chỉ số điện nước thất bại.", "error");
        return;
      }

      if (issueInvoiceImmediately) {
        const invRes = await billingApi.createInvoice({
          contractId: readingModalContract.id,
          billingMonth: selectedMonth,
          billingYear: selectedYear,
        });
        if (invRes.isSuccess) {
          showToast(
            `Đã chốt chỉ số (${res.data.electricityUsage} kWh, ${res.data.waterUsage} m³) và phát hành hóa đơn thành công!`,
            "success"
          );
        } else {
          showToast(
            `Đã lưu chỉ số điện nước, nhưng chưa thể phát hành hóa đơn: ${invRes.error?.message}`,
            "info"
          );
        }
      } else {
        showToast(
          `Đã lưu chỉ số công tơ (${res.data.electricityUsage} kWh điện, ${res.data.waterUsage} m³ nước) và tính thành tiền!`,
          "success"
        );
      }

      setReadingModalContract(null);
      await loadBillingAndReadingsData();
    } catch {
      showToast("Lỗi kết nối khi lưu chỉ số điện nước.", "error");
    } finally {
      setSavingReading(false);
    }
  };

  // Create Invoice for a Contract & Period
  const handleCreateInvoice = async (contractId: number) => {
    setCreatingInvoiceContractId(contractId);
    try {
      const res = await billingApi.createInvoice({
        contractId,
        billingMonth: selectedMonth,
        billingYear: selectedYear,
      });
      if (res.isSuccess && res.data) {
        showToast(
          `Đã phát hành hóa đơn ${res.data.invoiceCode} (Tổng: ${formatVnd(res.data.totalAmount)}) thành công!`,
          "success"
        );
        await loadBillingAndReadingsData();
      } else {
        showToast(res.error?.message || "Không thể phát hành hóa đơn.", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi phát hành hóa đơn.", "error");
    } finally {
      setCreatingInvoiceContractId(null);
    }
  };

  // Cancel an unpaid/overdue invoice (BR-BIL-13, BR-BIL-14)
  const handleConfirmCancelInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingInvoice) return;
    if (!cancelReason.trim()) {
      showToast("Vui lòng nhập lý do hủy hóa đơn.", "error");
      return;
    }

    setSubmittingCancel(true);
    try {
      const res = await billingApi.cancelInvoice(cancellingInvoice.id, cancelReason.trim());
      if (res.isSuccess) {
        showToast(
          `Đã hủy hóa đơn ${cancellingInvoice.invoiceCode}. Bạn có thể cập nhật lại chỉ số điện nước và phát hành hóa đơn mới.`,
          "success"
        );
        setCancellingInvoice(null);
        setCancelReason("");
        await loadBillingAndReadingsData();
      } else {
        showToast(res.error?.message || "Không thể hủy hóa đơn.", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi hủy hóa đơn.", "error");
    } finally {
      setSubmittingCancel(false);
    }
  };

  // Filter active/billable contracts belonging to selected property
  const billableContracts = useMemo(() => {
    const propRoomIds = new Set(rooms.map((r) => r.id));
    return contracts.filter((c) => {
      const statusOk =
        c.status === "ACTIVE" ||
        c.status === "EXPIRED" ||
        c.status === "EXPIRED_PENDING_HANDOVER" ||
        c.status === "HANDOVER_OVERDUE";
      if (!statusOk) return false;
      if (selectedPropId && propRoomIds.size > 0 && !propRoomIds.has(c.roomId)) {
        return false;
      }
      if (selectedRoomScope && c.roomId !== selectedRoomScope) {
        return false;
      }
      return true;
    });
  }, [contracts, rooms, selectedPropId, selectedRoomScope]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (selectedRoomScope && inv.roomId !== selectedRoomScope) return false;
      if (invoiceStatusFilter !== "ALL" && inv.status !== invoiceStatusFilter) return false;
      return true;
    });
  }, [invoices, selectedRoomScope, invoiceStatusFilter]);

  const periodTotals = useMemo(() => {
    const activeInvs = invoices.filter(
      (i) =>
        i.status !== "CANCELLED" &&
        (!selectedRoomScope || i.roomId === selectedRoomScope)
    );
    const totalReceivable = activeInvs.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const totalCollected = activeInvs.reduce((s, i) => s + (i.paidAmount || 0), 0);
    const totalUtilityReceivable = activeInvs.reduce(
      (s, i) => s + (i.electricityAmount || 0) + (i.waterAmount || 0) + (i.serviceAmount || 0),
      0
    );
    const totalRemaining = activeInvs.reduce((s, i) => s + getRemainingDebt(i), 0);
    return {
      count: activeInvs.length,
      totalReceivable,
      totalUtilityReceivable,
      totalCollected,
      totalRemaining,
    };
  }, [invoices, selectedRoomScope]);

  if (!user || role === "Tenant") {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <EmptyState
          icon={<Zap className="w-6 h-6 text-amber-600" aria-hidden="true" />}
          title="Quản Lý Tiền Điện Nước"
          description="Vui lòng đăng nhập với tài khoản Chủ nhà (Landlord) để thiết lập đơn giá, ghi chỉ số điện nước và phát hành hóa đơn phòng."
          action={
            <Link
              href="/auth/login?redirect=/landlord/utilities"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-bold text-xs hover:bg-primary-700 shadow-card transition-all"
            >
              <span>Đăng nhập tài khoản Chủ nhà</span>
            </Link>
          }
        />
      </div>
    );
  }

  const selectedProperty = properties.find((p) => p.id === selectedPropId);
  const selectedRoomObj = selectedRoomScope ? roomMap[selectedRoomScope] : null;
  const previewElecUsage = Math.max(0, Number(elecNewInput) - Number(elecOldInput));
  const previewWaterUsage = Math.max(0, Number(waterNewInput) - Number(waterOldInput));
  const previewElecCost = previewElecUsage * elecUnitPrice;
  const previewWaterCost = previewWaterUsage * waterUnitPrice;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Zap className="w-4 h-4" />
            <span>Quản lý tiền điện, nước &amp; khoản thu dịch vụ</span>
          </div>
          <h1 className="font-heading text-2xl font-black text-ink-primary tracking-tight">
            Quản Lý Tiền Điện, Nước &amp; Phát Hành Hóa Đơn
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Thiết lập đơn giá cho từng tòa nhà hoặc từng phòng, ghi chỉ số công tơ đầu kỳ/cuối kỳ, tự động tính tiền và theo dõi khoản thu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedPropId && (
            <Button
              variant="primary"
              size="md"
              onClick={() => setIsTariffModalOpen(true)}
              leftIcon={<Settings className="w-4 h-4" />}
            >
              Thiết Lập Đơn Giá ({selectedRoomObj ? `Phòng ${selectedRoomObj.roomNumber}` : "Cả Tòa Nhà"})
            </Button>
          )}
        </div>
      </div>

      {/* Scope & Period Selector Bar */}
      <div className="bg-surface rounded-2xl border border-stone-200 p-4 shadow-card grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* 1. Property Selector */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider block">
              Tòa nhà áp dụng
            </span>
            <Select
              aria-label="Tòa nhà áp dụng"
              value={selectedPropId || ""}
              onChange={(e) => setSelectedPropId(Number(e.target.value))}
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* 2. Room Scope Selector (Property-wide vs Specific Room) */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
            <DoorOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider block">
              Phạm vi đơn giá &amp; lọc phòng
            </span>
            <Select
              aria-label="Phạm vi đơn giá và lọc phòng"
              value={selectedRoomScope ?? "ALL"}
              onChange={(e) =>
                setSelectedRoomScope(e.target.value === "ALL" ? null : Number(e.target.value))
              }
            >
              <option value="ALL">Toàn bộ tòa nhà ({rooms.length} phòng)</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Phòng {r.roomNumber} (Tầng {r.floor})
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* 3. Billing Period (Month / Year) */}
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-1">
              Kỳ ghi chỉ số &amp; thu tiền
            </span>
            <div className="flex items-center gap-2">
              <Select
                aria-label="Tháng ghi chỉ số"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, "0")}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Năm ghi chỉ số"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              >
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: Chức năng 1 - Đơn Giá Điện Nước Đang Áp Dụng */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-stone-200 shadow-card flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-bold text-ink-muted uppercase">
                Đơn giá điện ({selectedRoomObj ? `Phòng ${selectedRoomObj.roomNumber}` : "Tòa nhà"})
              </span>
              <span className="text-xl font-black text-ink-primary block tabular-nums">
                {elecUnitPrice.toLocaleString("vi-VN")} đ/kWh
              </span>
              <span className="text-xs text-ink-muted">
                {tariffs.find((t) => t.tariffType === "ELECTRICITY")?.roomId
                  ? "Đơn giá riêng của phòng"
                  : `Áp dụng chung: ${selectedProperty?.name || "Tòa nhà"}`}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-stone-200 shadow-card flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Droplet className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-bold text-ink-muted uppercase">
                Đơn giá nước ({selectedRoomObj ? `Phòng ${selectedRoomObj.roomNumber}` : "Tòa nhà"})
              </span>
              <span className="text-xl font-black text-ink-primary block tabular-nums">
                {waterUnitPrice.toLocaleString("vi-VN")} đ/m³
              </span>
              <span className="text-xs text-ink-muted">
                {tariffs.find((t) => t.tariffType === "WATER")?.roomId
                  ? "Đơn giá riêng của phòng"
                  : "Đồng hồ nước theo khối (m³)"}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-stone-200 shadow-card flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-bold text-ink-muted uppercase">
                Đơn giá dịch vụ chung
              </span>
              <span className="text-xl font-black text-emerald-700 block tabular-nums">
                {serviceFee.toLocaleString("vi-VN")} đ/tháng
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Chức năng 4 - Theo Dõi Khoản Thu Điện Nước & Tiền Phòng Trong Kỳ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-ink-muted block">
              Tổng phải thu kỳ {String(selectedMonth).padStart(2, "0")}/{selectedYear} ({periodTotals.count} HĐ)
            </span>
            <span className="text-base font-black text-ink-primary tabular-nums">
              {formatVnd(periodTotals.totalReceivable)}
            </span>
            <span className="block text-xs text-amber-700 font-semibold tabular-nums">
              Trong đó Điện/Nước/DV: {formatVnd(periodTotals.totalUtilityReceivable)}
            </span>
          </div>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-ink-muted block">
              Đã thu trong kỳ
            </span>
            <span className="text-base font-black text-emerald-700 tabular-nums">
              {formatVnd(periodTotals.totalCollected)}
            </span>
          </div>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-ink-muted block">
              Còn nợ kỳ này
            </span>
            <span className="text-base font-black text-amber-700 tabular-nums">
              {formatVnd(periodTotals.totalRemaining)}
            </span>
          </div>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-stone-200 shadow-card flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-ink-muted block">
              Tổng nợ quá hạn lũy kế ({debtSummary?.totalOverdueInvoices ?? 0} HĐ)
            </span>
            <span className="text-base font-black text-rose-700 tabular-nums">
              {formatVnd(debtSummary?.totalOverdueDebt ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 3: Chức năng 2 & 3 - Ghi Chỉ Số Điện Nước & Tính Tiền Tự Động Theo Hợp Đồng/Phòng */}
      <div className="bg-surface rounded-2xl border border-stone-200 shadow-card overflow-hidden">
        <div className="p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-black text-ink-primary flex items-center gap-2">
              <Calculator className="w-4 h-4 text-amber-600" />
              <span>
                Ghi Chỉ Số Công Tơ &amp; Tính Tiền Điện Nước Kỳ Tháng{" "}
                {String(selectedMonth).padStart(2, "0")}/{selectedYear}
              </span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Nhập chỉ số đầu kỳ và cuối kỳ cho từng phòng đang có hợp đồng thuê. Hệ thống tự động tính lượng tiêu thụ, thành tiền điện nước và tích hợp vào hóa đơn.
            </p>
          </div>
        </div>

        {loadingData ? (
          <LoadingSpinner label="Đang tải danh sách phòng và chỉ số điện nước..." size="sm" className="py-10" />
        ) : billableContracts.length === 0 ? (
          <EmptyState
            icon={<Calculator className="w-6 h-6" aria-hidden="true" />}
            title="Chưa có hợp đồng đang thuê (ACTIVE) nào trong phạm vi đã chọn"
            description="Chỉ các phòng có hợp đồng đang hiệu lực (ACTIVE) hoặc hợp đồng vừa kết thúc chờ chốt kỳ cuối mới thực hiện ghi chỉ số điện nước và phát hành hóa đơn."
            className="border-0 rounded-none"
          />
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-stone-100">
              {billableContracts.map((ctr) => {
                const info = contractMap[ctr.id];
                const roomObj = roomMap[ctr.roomId];
                const reading = readings.find((r) => r.roomId === ctr.roomId);
                const activeInvoice = invoices.find(
                  (i) => i.contractId === ctr.id && i.status !== "CANCELLED"
                );
                const invMeta = activeInvoice ? getInvoiceStatusMeta(activeInvoice.status) : null;

                return (
                  <div key={ctr.id} className="p-4 space-y-3 text-xs bg-surface">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-black text-ink-primary text-sm block">
                          {roomObj ? `Phòng ${roomObj.roomNumber}` : info?.roomName || `Phòng #${ctr.roomId}`}
                        </span>
                        <span className="text-xs text-ink-muted font-mono block truncate">
                          {ctr.contractCode} • {formatVnd(ctr.monthlyRent)}/tháng
                        </span>
                      </div>
                      {activeInvoice && invMeta ? (
                        <Badge variant={invMeta.badgeVariant} className="shrink-0">
                          <span className={cn("w-1.5 h-1.5 rounded-full", invMeta.dotClass)} />
                          {invMeta.label}
                        </Badge>
                      ) : (
                        <Badge variant="neutral" className="shrink-0">Chưa phát hành HĐ</Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/70 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-amber-900">Điện</span>
                          <span className="font-black text-ink-primary tabular-nums">
                            {reading ? formatVnd(reading.electricityCost) : "—"}
                          </span>
                        </div>
                        {reading ? (
                          <div className="text-xs text-ink-secondary font-mono">
                            {reading.electricityOld} → {reading.electricityNew} ({reading.electricityUsage} kWh)
                          </div>
                        ) : (
                          <div className="text-xs text-ink-muted italic">Chưa ghi chỉ số</div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200/70 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-blue-900">Nước</span>
                          <span className="font-black text-ink-primary tabular-nums">
                            {reading ? formatVnd(reading.waterCost) : "—"}
                          </span>
                        </div>
                        {reading ? (
                          <div className="text-xs text-ink-secondary font-mono">
                            {reading.waterOld} → {reading.waterNew} ({reading.waterUsage} m³)
                          </div>
                        ) : (
                          <div className="text-xs text-ink-muted italic">Chưa ghi chỉ số</div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                      <span>
                        Phí DV: <strong className="text-ink-primary tabular-nums">{reading ? formatVnd(reading.serviceCost) : formatVnd(serviceFee)}</strong>
                      </span>
                      {activeInvoice && (
                        <span>
                          Tổng HĐ: <strong className="text-primary-700 tabular-nums">{formatVnd(activeInvoice.totalAmount)}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={Boolean(activeInvoice)}
                        onClick={() => handleOpenReadingModal(ctr)}
                        title={
                          activeInvoice
                            ? "Đã có hóa đơn trong kỳ (BR-BIL-13). Cần hủy hóa đơn nếu muốn sửa lại chỉ số."
                            : "Ghi hoặc cập nhật chỉ số công tơ điện nước"
                        }
                        className="flex-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                      >
                        {reading ? "Sửa chỉ số" : "Ghi chỉ số"}
                      </Button>

                      {!activeInvoice ? (
                        <Button
                          variant="primary"
                          size="sm"
                          loading={creatingInvoiceContractId === ctr.id}
                          onClick={() => handleCreateInvoice(ctr.id)}
                          leftIcon={<FilePlus2 className="w-3.5 h-3.5" />}
                          className="flex-1"
                        >
                          Phát hành HĐ
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setDetailInvoiceId(activeInvoice.id)}
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                          className="flex-1"
                        >
                          Xem HĐ
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Phòng / Hợp đồng</TableHead>
                  <TableHead>Chỉ số Điện (Đầu → Cuối)</TableHead>
                  <TableHead numeric>Tiền Điện</TableHead>
                  <TableHead>Chỉ số Nước (Đầu → Cuối)</TableHead>
                  <TableHead numeric>Tiền Nước</TableHead>
                  <TableHead numeric>Phí DV</TableHead>
                  <TableHead>Trạng thái Hóa đơn kỳ</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {billableContracts.map((ctr) => {
                  const info = contractMap[ctr.id];
                  const roomObj = roomMap[ctr.roomId];
                  const reading = readings.find((r) => r.roomId === ctr.roomId);
                  const activeInvoice = invoices.find(
                    (i) => i.contractId === ctr.id && i.status !== "CANCELLED"
                  );
                  const invMeta = activeInvoice ? getInvoiceStatusMeta(activeInvoice.status) : null;

                  return (
                    <TableRow key={ctr.id}>
                      <TableCell>
                        <span className="font-black text-ink-primary block">
                          {roomObj ? `Phòng ${roomObj.roomNumber}` : info?.roomName || `Phòng #${ctr.roomId}`}
                        </span>
                        <span className="text-xs text-ink-muted font-mono">
                          {ctr.contractCode} • Thuê: {formatVnd(ctr.monthlyRent)}/tháng
                        </span>
                      </TableCell>

                      <TableCell>
                        {reading ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className="font-mono text-ink-primary">
                                {reading.electricityOld} → <strong>{reading.electricityNew}</strong>
                              </span>
                              <Badge variant="warning">{reading.electricityUsage} kWh</Badge>
                            </div>
                            <span className="block text-xs text-ink-muted whitespace-nowrap">
                              Đơn giá: {formatVnd(reading.electricityUnitPrice)}/kWh
                            </span>
                          </div>
                        ) : (
                          <span className="text-ink-muted italic">Chưa ghi chỉ số</span>
                        )}
                      </TableCell>

                      <TableCell numeric className="font-bold text-ink-primary">
                        {reading ? formatVnd(reading.electricityCost) : "—"}
                      </TableCell>

                      <TableCell>
                        {reading ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className="font-mono text-ink-primary">
                                {reading.waterOld} → <strong>{reading.waterNew}</strong>
                              </span>
                              <Badge variant="info">{reading.waterUsage} m³</Badge>
                            </div>
                            <span className="block text-xs text-ink-muted whitespace-nowrap">
                              Đơn giá: {formatVnd(reading.waterUnitPrice)}/m³
                            </span>
                          </div>
                        ) : (
                          <span className="text-ink-muted italic">Chưa ghi chỉ số</span>
                        )}
                      </TableCell>

                      <TableCell numeric className="font-bold text-ink-primary">
                        {reading ? formatVnd(reading.waterCost) : "—"}
                      </TableCell>

                      <TableCell numeric className="font-semibold text-ink-secondary">
                        {reading ? formatVnd(reading.serviceCost) : formatVnd(serviceFee)}
                      </TableCell>

                      <TableCell>
                        {activeInvoice && invMeta ? (
                          <div className="space-y-0.5">
                            <Badge variant={invMeta.badgeVariant}>
                              <span className={cn("w-1.5 h-1.5 rounded-full", invMeta.dotClass)} />
                              {invMeta.label}
                            </Badge>
                            <span className="block text-xs font-bold text-ink-primary whitespace-nowrap tabular-nums">
                              Tổng HĐ: {formatVnd(activeInvoice.totalAmount)}
                            </span>
                          </div>
                        ) : (
                          <Badge variant="neutral">Chưa phát hành HĐ</Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={Boolean(activeInvoice)}
                            onClick={() => handleOpenReadingModal(ctr)}
                            title={
                              activeInvoice
                                ? "Đã có hóa đơn trong kỳ (BR-BIL-13). Cần hủy hóa đơn nếu muốn sửa lại chỉ số."
                                : "Ghi hoặc cập nhật chỉ số công tơ điện nước"
                            }
                            className="bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200 whitespace-nowrap"
                          >
                            {reading ? "Sửa chỉ số" : "Ghi chỉ số"}
                          </Button>

                          {!activeInvoice ? (
                            <Button
                              variant="primary"
                              size="sm"
                              loading={creatingInvoiceContractId === ctr.id}
                              onClick={() => handleCreateInvoice(ctr.id)}
                              leftIcon={<FilePlus2 className="w-3.5 h-3.5" />}
                              className="whitespace-nowrap"
                            >
                              Phát hành HĐ
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setDetailInvoiceId(activeInvoice.id)}
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                              className="whitespace-nowrap"
                            >
                              Xem HĐ
                            </Button>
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

      {/* SECTION 4: Danh Sách Hóa Đơn & Theo Dõi Khoản Phải Thu, Đã Thu, Còn Nợ */}
      <div className="bg-surface rounded-2xl border border-stone-200 shadow-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-black text-ink-primary flex items-center gap-2">
              <Receipt className="w-4 h-4 text-primary-600" />
              <span>
                Danh Sách Khoản Phải Thu, Đã Thu &amp; Còn Nợ (Kỳ{" "}
                {String(selectedMonth).padStart(2, "0")}/{selectedYear})
              </span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Theo dõi tiền thuê, tiền điện, tiền nước và trạng thái thanh toán VNPay của từng phòng.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Select
              aria-label="Trạng thái hóa đơn"
              value={invoiceStatusFilter}
              onChange={(e) => setInvoiceStatusFilter(e.target.value)}
            >
              {INVOICE_STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {filteredInvoices.length === 0 ? (
          <EmptyState
            icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
            title={`Chưa có hóa đơn nào trong kỳ ${String(selectedMonth).padStart(2, "0")}/${selectedYear} khớp bộ lọc`}
            description="Hãy ghi chỉ số điện nước ở bảng trên và bấm “Phát hành HĐ” để tạo hóa đơn thu tiền cho kỳ này."
            className="border-0 rounded-none"
          />
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-stone-100">
              {filteredInvoices.map((inv) => {
                const meta = getInvoiceStatusMeta(inv.status);
                const roomObj = roomMap[inv.roomId];
                const info = contractMap[inv.contractId];
                const remaining = getRemainingDebt(inv);
                const canCancel = inv.status === "UNPAID" || inv.status === "OVERDUE";

                return (
                  <div key={inv.id} className="p-4 space-y-3 text-xs bg-surface">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-ink-primary block">
                          {inv.invoiceCode}
                        </span>
                        <span className="text-xs text-ink-muted block">
                          {roomObj ? `Phòng ${roomObj.roomNumber}` : info?.roomName || `Phòng #${inv.roomId}`} • Hạn:{" "}
                          {formatDate(inv.dueDate)}
                        </span>
                      </div>
                      <Badge variant={meta.badgeVariant} className="shrink-0">
                        <span className={cn("w-1.5 h-1.5 rounded-full", meta.dotClass)} />
                        {meta.label}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-xs p-2.5 rounded-xl bg-subtle border border-stone-200">
                      <div className="flex justify-between gap-1">
                        <span className="text-ink-muted">Phòng:</span>
                        <strong className="text-ink-primary tabular-nums">{formatVnd(inv.rentAmount)}</strong>
                      </div>
                      <div className="flex justify-between gap-1">
                        <span className="text-ink-muted">Điện:</span>
                        <strong className="text-amber-700 tabular-nums">{formatVnd(inv.electricityAmount)}</strong>
                      </div>
                      <div className="flex justify-between gap-1">
                        <span className="text-ink-muted">Nước:</span>
                        <strong className="text-blue-700 tabular-nums">{formatVnd(inv.waterAmount)}</strong>
                      </div>
                      <div className="flex justify-between gap-1">
                        <span className="text-ink-muted">Dịch vụ:</span>
                        <strong className="text-ink-primary tabular-nums">{formatVnd(inv.serviceAmount)}</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 sm:text-center p-2.5 rounded-xl border border-stone-200">
                      <div className="flex sm:block items-center justify-between">
                        <span className="text-xs text-ink-muted block">Phải thu</span>
                        <span className="font-black text-ink-primary tabular-nums">{formatVnd(inv.totalAmount)}</span>
                      </div>
                      <div className="flex sm:block items-center justify-between">
                        <span className="text-xs text-ink-muted block">Đã thu</span>
                        <span className="font-bold text-emerald-700 tabular-nums">{formatVnd(inv.paidAmount)}</span>
                      </div>
                      <div className="flex sm:block items-center justify-between">
                        <span className="text-xs text-ink-muted block">Còn nợ</span>
                        <span className={cn("font-black tabular-nums", remaining > 0 ? "text-rose-700" : "text-ink-secondary")}>
                          {formatVnd(remaining)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDetailInvoiceId(inv.id)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                        className="flex-1"
                      >
                        Chi tiết
                      </Button>
                      {canCancel && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCancellingInvoice(inv);
                            setCancelReason("");
                          }}
                          leftIcon={<XCircle className="w-3.5 h-3.5" />}
                          className="flex-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                        >
                          Hủy HĐ
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mã HĐ / Phòng</TableHead>
                  <TableHead numeric>Tiền phòng</TableHead>
                  <TableHead numeric>Tiền điện</TableHead>
                  <TableHead numeric>Tiền nước</TableHead>
                  <TableHead numeric>Phí DV</TableHead>
                  <TableHead numeric>Phải thu</TableHead>
                  <TableHead numeric>Đã thu</TableHead>
                  <TableHead numeric>Còn nợ</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.map((inv) => {
                  const meta = getInvoiceStatusMeta(inv.status);
                  const roomObj = roomMap[inv.roomId];
                  const info = contractMap[inv.contractId];
                  const remaining = getRemainingDebt(inv);
                  const canCancel = inv.status === "UNPAID" || inv.status === "OVERDUE";

                  return (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <span className="font-mono font-bold text-ink-primary block">
                          {inv.invoiceCode}
                        </span>
                        <span className="text-xs text-ink-muted">
                          {roomObj ? `Phòng ${roomObj.roomNumber}` : info?.roomName || `Phòng #${inv.roomId}`} • Hạn:{" "}
                          {formatDate(inv.dueDate)}
                        </span>
                      </TableCell>
                      <TableCell numeric className="font-medium text-ink-secondary">
                        {formatVnd(inv.rentAmount)}
                      </TableCell>
                      <TableCell numeric className="font-semibold text-amber-700">
                        {formatVnd(inv.electricityAmount)}
                      </TableCell>
                      <TableCell numeric className="font-semibold text-blue-700">
                        {formatVnd(inv.waterAmount)}
                      </TableCell>
                      <TableCell numeric className="text-ink-secondary">
                        {formatVnd(inv.serviceAmount)}
                      </TableCell>
                      <TableCell numeric className="font-black text-ink-primary">
                        {formatVnd(inv.totalAmount)}
                      </TableCell>
                      <TableCell numeric className="font-bold text-emerald-700">
                        {formatVnd(inv.paidAmount)}
                      </TableCell>
                      <TableCell
                        numeric
                        className={cn(
                          "font-black",
                          remaining > 0 ? "text-rose-700" : "text-ink-secondary"
                        )}
                      >
                        {formatVnd(remaining)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={meta.badgeVariant}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", meta.dotClass)} />
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setDetailInvoiceId(inv.id)}
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                            className="whitespace-nowrap"
                          >
                            Chi tiết
                          </Button>
                          {canCancel && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setCancellingInvoice(inv);
                                setCancelReason("");
                              }}
                              leftIcon={<XCircle className="w-3.5 h-3.5" />}
                              className="bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 whitespace-nowrap"
                            >
                              Hủy
                            </Button>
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

      {/* Modal 1: Thiết lập đơn giá Điện Nước (Tòa nhà hoặc Phòng) */}
      {isTariffModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsTariffModalOpen(false)}
          title={`Thiết Lập Đơn Giá Điện Nước: ${
            selectedRoomObj
              ? `Phòng ${selectedRoomObj.roomNumber} (${selectedProperty?.name})`
              : `Toàn bộ tòa nhà ${selectedProperty?.name}`
          }`}
          description="Cấu hình đơn giá áp dụng riêng cho từng phòng hoặc chung cho cả tòa nhà. Hệ thống sẽ tự động nhân đơn giá này với chỉ số tiêu thụ hàng tháng."
          maxWidth="lg"
        >
          <form onSubmit={handleSaveTariffs} noValidate className="space-y-4">
            <div className="p-3 rounded-xl bg-primary-50/70 border border-primary-200 text-xs text-primary-900">
              <span className="font-bold block mb-1">Phạm vi áp dụng đơn giá:</span>
              <Select
                aria-label="Phạm vi áp dụng đơn giá"
                value={selectedRoomScope ?? "ALL"}
                onChange={(e) =>
                  setSelectedRoomScope(e.target.value === "ALL" ? null : Number(e.target.value))
                }
              >
                <option value="ALL">Áp dụng chung cho toàn bộ tòa nhà ({selectedProperty?.name})</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Áp dụng riêng cho Phòng {r.roomNumber} (Tầng {r.floor})
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl border border-stone-200 bg-subtle/50 space-y-2">
                <label className="block text-xs font-bold text-ink-secondary uppercase flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-600" />
                  <span>Tiền Điện (ELECTRICITY)</span>
                </label>
                <Select
                  aria-label="Cách tính tiền điện"
                  value={formElecMethod}
                  onChange={(e) => {
                    setFormElecMethod(e.target.value);
                    if (e.target.value === "FREE") setFormElecPrice(0);
                  }}
                >
                  {Object.entries(CALC_METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Đơn giá điện"
                  type="number"
                  min={0}
                  required
                  disabled={formElecMethod === "FREE"}
                  value={formElecMethod === "FREE" ? 0 : formElecPrice}
                  onChange={(e) => setFormElecPrice(Number(e.target.value))}
                />
              </div>

              <div className="p-3 rounded-xl border border-stone-200 bg-subtle/50 space-y-2">
                <label className="block text-xs font-bold text-ink-secondary uppercase flex items-center gap-1.5">
                  <Droplet className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tiền Nước (WATER)</span>
                </label>
                <Select
                  aria-label="Cách tính tiền nước"
                  value={formWaterMethod}
                  onChange={(e) => {
                    setFormWaterMethod(e.target.value);
                    if (e.target.value === "FREE") setFormWaterPrice(0);
                  }}
                >
                  {Object.entries(CALC_METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Đơn giá nước"
                  type="number"
                  min={0}
                  required
                  disabled={formWaterMethod === "FREE"}
                  value={formWaterMethod === "FREE" ? 0 : formWaterPrice}
                  onChange={(e) => setFormWaterPrice(Number(e.target.value))}
                />
              </div>

              <div className="p-3 rounded-xl border border-stone-200 bg-subtle/50 space-y-2">
                <label className="block text-xs font-bold text-ink-secondary uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Dịch Vụ Chung (SERVICE)</span>
                </label>
                <Select
                  aria-label="Cách tính phí dịch vụ"
                  value={formServiceMethod}
                  onChange={(e) => {
                    setFormServiceMethod(e.target.value);
                    if (e.target.value === "FREE") setFormServicePrice(0);
                  }}
                >
                  {Object.entries(CALC_METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Đơn giá dịch vụ"
                  type="number"
                  min={0}
                  required
                  disabled={formServiceMethod === "FREE"}
                  value={formServiceMethod === "FREE" ? 0 : formServicePrice}
                  onChange={(e) => setFormServicePrice(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsTariffModalOpen(false)}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={savingTariffs}
                className="flex-1"
              >
                {savingTariffs ? "Đang lưu..." : "Lưu Đơn Giá Điện Nước"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal 2: Ghi Chỉ Số Điện Nước & Tính Tiền Tự Động */}
      {readingModalContract && (
        <Modal
          isOpen={true}
          onClose={() => setReadingModalContract(null)}
          title={`Ghi Chỉ Số Điện Nước Kỳ ${String(selectedMonth).padStart(2, "0")}/${selectedYear}`}
          description={`Hợp đồng ${readingModalContract.contractCode} • ${
            roomMap[readingModalContract.roomId]
              ? `Phòng ${roomMap[readingModalContract.roomId].roomNumber}`
              : contractMap[readingModalContract.id]?.roomName || `Phòng #${readingModalContract.roomId}`
          }`}
          maxWidth="lg"
        >
          <form onSubmit={handleSaveReading} noValidate className="space-y-4">
            {/* Electricity inputs */}
            <div className="p-3.5 sm:p-4 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-600" />
                  <span>Chỉ Số Công Tơ Điện (kWh)</span>
                </span>
                <span className="text-xs font-bold text-amber-800">
                  Đơn giá: {formatVnd(elecUnitPrice)}/kWh
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Input
                    label="Chỉ số đầu kỳ (kWh)"
                    type="number"
                    min={0}
                    required
                    value={elecOldInput}
                    onChange={(e) => setElecOldInput(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Input
                    label="Chỉ số cuối kỳ (kWh)"
                    type="number"
                    min={elecOldInput}
                    required
                    value={elecNewInput}
                    onChange={(e) => setElecNewInput(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-amber-200/60 text-xs">
                <span className="text-ink-secondary">
                  Tiêu thụ: <strong className="text-amber-800">{previewElecUsage} kWh</strong>
                </span>
                <span className="font-black text-ink-primary tabular-nums">
                  Thành tiền điện: {formatVnd(previewElecCost)}
                </span>
              </div>
            </div>

            {/* Water inputs */}
            <div className="p-3.5 sm:p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                  <Droplet className="w-4 h-4 text-blue-600" />
                  <span>Chỉ Số Đồng Hồ Nước (m³)</span>
                </span>
                <span className="text-xs font-bold text-blue-800">
                  Đơn giá: {formatVnd(waterUnitPrice)}/m³
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Input
                    label="Chỉ số đầu kỳ (m³)"
                    type="number"
                    min={0}
                    required
                    value={waterOldInput}
                    onChange={(e) => setWaterOldInput(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Input
                    label="Chỉ số cuối kỳ (m³)"
                    type="number"
                    min={waterOldInput}
                    required
                    value={waterNewInput}
                    onChange={(e) => setWaterNewInput(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-blue-200/60 text-xs">
                <span className="text-ink-secondary">
                  Tiêu thụ: <strong className="text-blue-800">{previewWaterUsage} m³</strong>
                </span>
                <span className="font-black text-ink-primary tabular-nums">
                  Thành tiền nước: {formatVnd(previewWaterCost)}
                </span>
              </div>
            </div>

            {/* Auto-calculated Summary */}
            <div className="p-4 rounded-2xl bg-subtle border border-stone-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">Tiền điện + Tiền nước kỳ này:</span>
                <span className="font-bold text-ink-primary tabular-nums">
                  {formatVnd(previewElecCost + previewWaterCost)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Dịch vụ chung theo biểu giá:</span>
                <span className="font-bold text-ink-primary tabular-nums">{formatVnd(serviceFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Tiền thuê phòng theo hợp đồng:</span>
                <span className="font-bold text-ink-primary tabular-nums">
                  {formatVnd(readingModalContract.monthlyRent)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-stone-200 text-sm">
                <span className="font-bold text-ink-primary">Dự kiến tổng hóa đơn kỳ:</span>
                <span className="font-black text-primary-700 tabular-nums">
                  {formatVnd(
                    readingModalContract.monthlyRent +
                      previewElecCost +
                      previewWaterCost +
                      serviceFee
                  )}
                </span>
              </div>
            </div>

            <Checkbox
              checked={issueInvoiceImmediately}
              onChange={(e) => setIssueInvoiceImmediately(e.target.checked)}
              containerClassName="w-full p-3 rounded-xl border border-stone-200 bg-surface"
              label={
                <span className="text-xs font-semibold text-ink-primary">
                  Phát hành luôn hóa đơn kỳ {String(selectedMonth).padStart(2, "0")}/{selectedYear} cho người thuê ngay sau khi lưu chỉ số
                </span>
              }
            />

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setReadingModalContract(null)}
                className="flex-1"
              >
                Đóng
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={savingReading}
                className="flex-1"
              >
                {savingReading
                  ? "Đang xử lý..."
                  : issueInvoiceImmediately
                  ? "Lưu Chỉ Số & Phát Hành HĐ"
                  : "Lưu Chỉ Số & Tính Tiền"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal 3: Hủy hóa đơn để sửa lại chỉ số (BR-BIL-13, BR-BIL-14) */}
      {cancellingInvoice && (
        <Modal
          isOpen={true}
          onClose={() => setCancellingInvoice(null)}
          title={`Hủy Hóa Đơn ${cancellingInvoice.invoiceCode}`}
          description="Theo quy tắc BR-BIL-13 & BR-BIL-14, hóa đơn chưa thanh toán không được sửa trực tiếp. Sau khi hủy hóa đơn này, bạn có thể cập nhật lại chỉ số điện nước và phát hành hóa đơn mới."
          maxWidth="md"
        >
          <form onSubmit={handleConfirmCancelInvoice} noValidate className="space-y-4">
            <Textarea
              label="Lý do hủy hóa đơn"
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Ví dụ: Nhập nhầm chỉ số công tơ điện tháng này, hủy để chốt lại chỉ số..."
            />

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setCancellingInvoice(null)}
                className="flex-1"
              >
                Quay lại
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="md"
                loading={submittingCancel}
                className="flex-1"
              >
                {submittingCancel ? "Đang hủy..." : "Xác Nhận Hủy Hóa Đơn"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal 4: Chi tiết hóa đơn (Chế độ Chủ nhà xem) */}
      <InvoiceDetailModal
        invoiceId={detailInvoiceId}
        isOpen={detailInvoiceId !== null}
        onClose={() => setDetailInvoiceId(null)}
        contractMap={contractMap}
        onPaymentUpdated={loadBillingAndReadingsData}
        readOnlyPayment={true}
      />
    </div>
  );
}

export default function LandlordUtilitiesPage() {
  return <RoleGuard role="Landlord"><LandlordUtilitiesPageContent /></RoleGuard>;
}
