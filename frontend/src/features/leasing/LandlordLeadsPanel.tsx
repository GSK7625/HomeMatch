"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { messagingApi } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/Table";
import { formatDateTime } from "@/features/leasing/leasing-helpers";
import {
  LandlordLeadDto,
  LandlordLeadFilterOptionDto,
  LandlordLeadStatusSummaryDto,
  LeadStatus,
} from "@/types";
import { cn } from "@/lib/utils";
import {
  Check,
  FilePlus2,
  Filter,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Search,
  Users,
  X,
} from "lucide-react";

const LEAD_STATUS_META: Record<
  LeadStatus,
  { label: string; badgeClass: string }
> = {
  NEW: {
    label: "Mới quan tâm",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  CONTACTED: {
    label: "Đã liên hệ",
    badgeClass: "bg-primary-50 text-primary-700 border-primary-100",
  },
  VIEWING_SCHEDULED: {
    label: "Đã hẹn xem phòng",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  CONTRACT_SIGNED: {
    label: "Đã ký hợp đồng",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  LOST: {
    label: "Ngừng quan tâm",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-200",
  },
};

const SOURCE_LABELS: Record<string, string> = {
  DIRECT: "Liên hệ trực tiếp",
  SEARCH_FILTER: "Tìm kiếm tin đăng",
  COMPARISON: "So sánh phòng",
  AI_CHAT: "Gợi ý AI",
};

interface LandlordLeadsPanelProps {
  onCreateContractClick: () => void;
}

export function LandlordLeadsPanel({ onCreateContractClick }: LandlordLeadsPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [leads, setLeads] = useState<LandlordLeadDto[]>([]);
  const [summary, setSummary] = useState<LandlordLeadStatusSummaryDto>({
    total: 0,
    newCount: 0,
    contactedCount: 0,
    viewingScheduledCount: 0,
    contractSignedCount: 0,
    lostCount: 0,
  });
  const [listingOptions, setListingOptions] = useState<LandlordLeadFilterOptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedListingId, setSelectedListingId] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [openingChatId, setOpeningChatId] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await messagingApi.getLandlordLeads({
        listingId: selectedListingId !== "ALL" ? Number(selectedListingId) : undefined,
        status: selectedStatus !== "ALL" ? selectedStatus : undefined,
        search: debouncedSearch || undefined,
        page: 1,
        pageSize: 50,
      });

      if (res.isSuccess && res.data) {
        setLeads(res.data.items);
        setSummary(res.data.summary);
        setListingOptions(res.data.listingOptions);
      } else {
        const msg = res.error?.message || "Không tải được danh sách khách quan tâm.";
        setLoadError(msg);
        showToast(msg, "error");
      }
    } finally {
      setLoading(false);
    }
  }, [selectedListingId, selectedStatus, debouncedSearch, showToast]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const handleStatusChange = async (lead: LandlordLeadDto, nextStatus: LeadStatus) => {
    if (lead.status === nextStatus) return;
    setUpdatingId(lead.id);
    try {
      const res = await messagingApi.updateLandlordLead(lead.id, { status: nextStatus });
      if (res.isSuccess && res.data) {
        showToast(
          `Đã chuyển trạng thái khách ${lead.tenantName} sang "${LEAD_STATUS_META[nextStatus].label}".`,
          "success"
        );
        await loadLeads();
      } else {
        showToast(res.error?.message || "Không thể cập nhật trạng thái khách quan tâm.", "error");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async (lead: LandlordLeadDto) => {
    setUpdatingId(lead.id);
    try {
      const res = await messagingApi.updateLandlordLead(lead.id, { notes: noteDraft });
      if (res.isSuccess && res.data) {
        setLeads((prev) => prev.map((item) => (item.id === lead.id ? res.data! : item)));
        setEditingNoteId(null);
        showToast("Đã lưu ghi chú khách quan tâm.", "success");
      } else {
        showToast(res.error?.message || "Không thể lưu ghi chú.", "error");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenChat = async (lead: LandlordLeadDto) => {
    if (lead.conversationId) {
      router.push(`/messages?conversationId=${lead.conversationId}`);
      return;
    }

    setOpeningChatId(lead.id);
    try {
      const res = await messagingApi.startOrGetConversation({
        listingId: lead.listingId,
        recipientUserId: lead.tenantId,
      });
      if (res.isSuccess && res.data) {
        router.push(`/messages?conversationId=${res.data.id}`);
      } else {
        showToast(res.error?.message || "Không thể mở cuộc trò chuyện với khách thuê này.", "error");
      }
    } finally {
      setOpeningChatId(null);
    }
  };

  const statusTabs = [
    { key: "ALL", label: "Tất cả", count: summary.total },
    { key: "NEW", label: "Mới quan tâm", count: summary.newCount },
    { key: "CONTACTED", label: "Đã liên hệ", count: summary.contactedCount },
    { key: "VIEWING_SCHEDULED", label: "Đã hẹn xem", count: summary.viewingScheduledCount },
    { key: "CONTRACT_SIGNED", label: "Đã ký HĐ", count: summary.contractSignedCount },
    { key: "LOST", label: "Ngừng quan tâm", count: summary.lostCount },
  ];

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-xl border border-stone-200 shadow-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div
            role="tablist"
            aria-label="Lọc khách quan tâm theo trạng thái"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
          >
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selectedStatus === tab.key}
                onClick={() => setSelectedStatus(tab.key)}
                className={cn(
                  "px-3 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap transition-all border inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600",
                  selectedStatus === tab.key
                    ? "bg-ink-primary text-white border-ink-primary shadow-card"
                    : "bg-surface text-ink-secondary border-stone-200 hover:bg-subtle hover:text-ink-primary"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-md text-xs font-bold tabular-nums",
                    selectedStatus === tab.key
                      ? "bg-white/20 text-white"
                      : "bg-subtle text-ink-primary"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

        </div>

        {/* Listing/Room Filter + Search */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-stone-200">
          <Select
            aria-label="Lọc theo tin đăng hoặc phòng"
            leftIcon={<Filter className="w-4 h-4" aria-hidden="true" />}
            value={selectedListingId}
            onChange={(e) => setSelectedListingId(e.target.value)}
          >
            <option value="ALL">Tất cả tin đăng &amp; phòng ({listingOptions.length} tin)</option>
            {listingOptions.map((opt) => (
              <option key={opt.listingId} value={String(opt.listingId)}>
                {opt.propertyName ? `${opt.propertyName}` : "Nhà trọ"}
                {opt.roomNumber ? ` · P.${opt.roomNumber}` : ""} — {opt.listingTitle}
              </option>
            ))}
          </Select>

          <Input
            type="search"
            aria-label="Tìm kiếm khách quan tâm"
            leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên khách, SĐT, email, phòng hoặc ghi chú..."
          />
        </div>
      </div>

      {/* Leads Data View */}
      {loading ? (
        <div className="bg-surface rounded-xl border border-stone-200 shadow-card p-5 sm:p-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" rounded="lg" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Không tải được danh sách khách quan tâm"
          message={loadError}
          onRetry={loadLeads}
        />
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" aria-hidden="true" />}
          title="Chưa có khách quan tâm phù hợp bộ lọc"
          description="Khi người thuê nhắn tin hỏi phòng hoặc liên hệ từ tin đăng của bạn, hệ thống sẽ tự động ghi nhận khách quan tâm tại đây để bạn theo dõi chuyển đổi."
        />
      ) : (
        <>
          {/* Mobile Stacked Card View (< md) */}
          <div className="md:hidden bg-surface rounded-xl border border-stone-200 shadow-card divide-y divide-stone-200 overflow-hidden">
            {leads.map((lead) => {
              const statusMeta = LEAD_STATUS_META[lead.status] ?? LEAD_STATUS_META.NEW;
              const isBusy = updatingId === lead.id;
              const isEditingNote = editingNoteId === lead.id;

              return (
                <div key={lead.id} className="p-4 space-y-3 text-sm bg-surface">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-heading font-semibold text-ink-primary truncate">
                        {lead.tenantName}
                      </div>
                      <div className="mt-1 space-y-1 text-xs text-ink-muted">
                        {lead.tenantPhone && (
                          <div className="flex items-center gap-1.5 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                            <span>{lead.tenantPhone}</span>
                          </div>
                        )}
                        {lead.tenantEmail && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                            <span className="truncate">{lead.tenantEmail}</span>
                          </div>
                        )}
                        <div className="text-xs text-ink-muted tabular-nums">
                          {formatDateTime(lead.createdAt)}
                        </div>
                      </div>
                    </div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-subtle border border-stone-200 text-ink-secondary text-xs font-medium shrink-0">
                      {SOURCE_LABELS[lead.source] || lead.source}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-subtle border border-stone-200 space-y-0.5">
                    <div className="font-semibold text-ink-primary line-clamp-2">{lead.listingTitle}</div>
                    <div className="text-xs text-ink-muted">
                      {lead.propertyName ? (
                        <span>
                          {lead.propertyName}
                          {lead.roomNumber ? ` · Phòng ${lead.roomNumber}` : ""}
                        </span>
                      ) : lead.roomNumber ? (
                        <span>Phòng {lead.roomNumber}</span>
                      ) : (
                        <span>Tin #{lead.listingId}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-muted">Trạng thái:</span>
                    <select
                      aria-label={`Trạng thái liên hệ của ${lead.tenantName}`}
                      value={lead.status}
                      disabled={isBusy}
                      onChange={(e) => handleStatusChange(lead, e.target.value as LeadStatus)}
                      className={cn(
                        "h-9 text-xs font-semibold px-2.5 rounded-lg border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-600/20",
                        statusMeta.badgeClass
                      )}
                    >
                      {(Object.keys(LEAD_STATUS_META) as LeadStatus[]).map((st) => (
                        <option key={st} value={st} className="bg-surface text-ink-primary">
                          {LEAD_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {isEditingNote ? (
                    <div className="space-y-2">
                      <Input
                        type="text"
                        aria-label={`Ghi chú cho ${lead.tenantName}`}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Nhập ghi chú trao đổi với khách..."
                        maxLength={1000}
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          loading={isBusy}
                          onClick={() => handleSaveNote(lead)}
                          leftIcon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Lưu
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingNoteId(null)}
                          leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Hủy
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2 bg-subtle/80 border border-stone-200 px-3 py-2 rounded-lg">
                      <p className="text-xs text-ink-secondary leading-relaxed">
                        {lead.notes || (
                          <span className="italic text-ink-muted">Chưa có ghi chú</span>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(lead.id);
                          setNoteDraft(lead.notes || "");
                        }}
                        aria-label={`Chỉnh sửa ghi chú của ${lead.tenantName}`}
                        title="Chỉnh sửa ghi chú"
                        className="p-1.5 rounded-md text-ink-muted hover:text-primary-700 hover:bg-primary-50 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={openingChatId === lead.id}
                      onClick={() => handleOpenChat(lead)}
                      leftIcon={<MessageSquare className="w-3.5 h-3.5 text-primary-700" aria-hidden="true" />}
                      className="flex-1 min-h-[40px] bg-primary-50 border-primary-100 text-primary-700 hover:bg-primary-600 hover:text-white"
                    >
                      Nhắn tin
                    </Button>

                    {lead.status !== "CONTRACT_SIGNED" && lead.status !== "LOST" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onCreateContractClick}
                        leftIcon={<FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        className="flex-1 min-h-[40px] border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-700 hover:text-white"
                        title="Mở biểu mẫu soạn hợp đồng mới"
                      >
                        Soạn HĐ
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
                  <TableHead>Khách quan tâm</TableHead>
                  <TableHead>Tin đăng / Phòng</TableHead>
                  <TableHead>Trạng thái liên hệ</TableHead>
                  <TableHead>Ghi chú &amp; Nguồn</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => {
                  const statusMeta = LEAD_STATUS_META[lead.status] ?? LEAD_STATUS_META.NEW;
                  const isBusy = updatingId === lead.id;
                  const isEditingNote = editingNoteId === lead.id;

                  return (
                    <TableRow key={lead.id}>
                      {/* Tenant Info */}
                      <TableCell className="align-top">
                        <div className="font-semibold text-ink-primary">{lead.tenantName}</div>
                        <div className="mt-1 space-y-0.5 text-xs text-ink-muted">
                          {lead.tenantPhone && (
                            <div className="flex items-center gap-1.5 tabular-nums">
                              <Phone className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                              <span>{lead.tenantPhone}</span>
                            </div>
                          )}
                          {lead.tenantEmail && (
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[190px]">{lead.tenantEmail}</span>
                            </div>
                          )}
                          <div className="text-xs text-ink-muted pt-0.5 tabular-nums">
                            Quan tâm lúc: {formatDateTime(lead.createdAt)}
                          </div>
                        </div>
                      </TableCell>

                      {/* Listing & Room */}
                      <TableCell className="align-top">
                        <div className="font-semibold text-ink-primary max-w-[240px] line-clamp-2">
                          {lead.listingTitle}
                        </div>
                        <div className="mt-1 text-xs text-ink-muted">
                          {lead.propertyName ? (
                            <span>
                              {lead.propertyName}
                              {lead.roomNumber ? ` · Phòng ${lead.roomNumber}` : ""}
                            </span>
                          ) : lead.roomNumber ? (
                            <span>Phòng {lead.roomNumber}</span>
                          ) : (
                            <span>Tin #{lead.listingId}</span>
                          )}
                        </div>
                      </TableCell>

                      {/* Status Selector */}
                      <TableCell className="align-top">
                        <select
                          aria-label={`Trạng thái liên hệ của ${lead.tenantName}`}
                          value={lead.status}
                          disabled={isBusy}
                          onChange={(e) => handleStatusChange(lead, e.target.value as LeadStatus)}
                          className={cn(
                            "h-9 text-xs font-semibold px-2.5 rounded-lg border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-600/20",
                            statusMeta.badgeClass
                          )}
                        >
                          {(Object.keys(LEAD_STATUS_META) as LeadStatus[]).map((st) => (
                            <option key={st} value={st} className="bg-surface text-ink-primary">
                              {LEAD_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </TableCell>

                      {/* Notes & Source */}
                      <TableCell className="align-top max-w-[270px]">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-subtle border border-stone-200 text-ink-secondary text-xs font-medium mb-1.5">
                          {SOURCE_LABELS[lead.source] || lead.source}
                        </span>

                        {isEditingNote ? (
                          <div className="space-y-2">
                            <Input
                              type="text"
                              aria-label={`Ghi chú cho ${lead.tenantName}`}
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Nhập ghi chú trao đổi với khách..."
                              maxLength={1000}
                            />
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="primary"
                                size="sm"
                                loading={isBusy}
                                onClick={() => handleSaveNote(lead)}
                                leftIcon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              >
                                Lưu
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingNoteId(null)}
                                leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
                              >
                                Hủy
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2 group">
                            <p className="text-xs text-ink-secondary leading-relaxed">
                              {lead.notes || (
                                <span className="italic text-ink-muted">Chưa có ghi chú</span>
                              )}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(lead.id);
                                setNoteDraft(lead.notes || "");
                              }}
                              aria-label={`Chỉnh sửa ghi chú của ${lead.tenantName}`}
                              title="Chỉnh sửa ghi chú"
                              className="p-1.5 rounded-md text-ink-muted hover:text-primary-700 hover:bg-primary-50 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="align-top text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={openingChatId === lead.id}
                            onClick={() => handleOpenChat(lead)}
                            leftIcon={<MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />}
                            className="bg-primary-50 border-primary-100 text-primary-700 hover:bg-primary-600 hover:text-white"
                          >
                            Nhắn tin
                          </Button>

                          {lead.status !== "CONTRACT_SIGNED" && lead.status !== "LOST" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={onCreateContractClick}
                              leftIcon={<FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />}
                              className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-700 hover:text-white"
                              title="Mở biểu mẫu soạn hợp đồng mới"
                            >
                              Soạn HĐ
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
  );
}
