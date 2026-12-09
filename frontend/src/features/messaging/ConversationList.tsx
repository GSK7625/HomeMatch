"use client";

import React from "react";
import Link from "next/link";
import { Search, MessageSquare, Home, X } from "lucide-react";
import { ConversationDto } from "@/types";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/FeedbackStates";
import { cn } from "@/lib/utils";

interface ConversationListProps {
  conversations: ConversationDto[];
  activeConvId: number | null;
  isLandlord: boolean;
  searchFilter: string;
  onSearchFilterChange: (value: string) => void;
  onSelectConversation: (conversationId: number) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  isHiddenOnMobile: boolean;
  cleanPartnerName: (rawName?: string, fallback?: string) => string;
}

/**
 * Searchable conversation inbox sidebar supporting loading skeletons, empty guidance, and error retry.
 */
export function ConversationList({
  conversations,
  activeConvId,
  isLandlord,
  searchFilter,
  onSearchFilterChange,
  onSelectConversation,
  isLoading,
  error,
  onRetry,
  isHiddenOnMobile,
  cleanPartnerName,
}: ConversationListProps) {
  return (
    <aside
      aria-label="Danh sách hội thoại"
      className={cn(
        "w-full md:w-80 lg:w-[340px] border-r border-stone-200 flex flex-col bg-subtle/60 shrink-0 min-h-0",
        isHiddenOnMobile ? "hidden md:flex" : "flex flex-1 md:flex-initial"
      )}
    >
      {/* Search Bar */}
      <div className="p-3 border-b border-stone-200 bg-surface shrink-0">
        <Input
          type="text"
          aria-label="Tìm kiếm hội thoại theo tên hoặc tin đăng"
          placeholder="Tìm người trò chuyện, tin đăng..."
          value={searchFilter}
          onChange={(e) => onSearchFilterChange(e.target.value)}
          leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
          rightIcon={
            searchFilter ? (
              <button
                type="button"
                onClick={() => onSearchFilterChange("")}
                aria-label="Xóa từ khóa tìm hội thoại"
                className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : undefined
          }
        />
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto divide-y divide-stone-200/80">
        {isLoading ? (
          <div className="p-3.5 space-y-3" aria-busy="true" aria-label="Đang tải danh sách hội thoại">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="flex items-start gap-3 p-2">
                <Skeleton className="w-11 h-11 shrink-0" rounded="lg" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3.5 w-10" />
                  </div>
                  <Skeleton className="h-3.5 w-4/5" />
                  <Skeleton className="h-5 w-3/5" rounded="sm" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-3">
            <ErrorState
              title="Không thể tải hộp thư"
              message={error}
              onRetry={onRetry}
              className="p-5"
            />
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-4 my-auto">
            <EmptyState
              icon={<MessageSquare className="w-6 h-6 text-primary-600" aria-hidden="true" />}
              title={searchFilter ? "Không tìm thấy hội thoại" : "Chưa có cuộc hội thoại nào"}
              description={
                searchFilter
                  ? "Không có cuộc trò chuyện nào khớp với từ khóa bạn vừa nhập."
                  : "Khám phá tin đăng phòng trọ và bấm nhắn tin trực tiếp với chủ nhà."
              }
              className="p-6"
              action={
                searchFilter ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onSearchFilterChange("")}
                  >
                    Xóa từ khóa
                  </Button>
                ) : (
                  <Link
                    href="/listings"
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xem sàn tin phòng</span>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = activeConvId === conv.id;
            const rawPartnerName = isLandlord
              ? conv.initiatorName || conv.partnerName || "Khách thuê"
              : conv.recipientName || conv.partnerName || "Chủ nhà";
            const partnerName = cleanPartnerName(
              rawPartnerName,
              isLandlord ? "Khách thuê" : "Chủ nhà"
            );
            const partnerRole = isLandlord ? "Khách thuê" : "Chủ nhà";
            const initialLetter = partnerName.charAt(0).toUpperCase();

            return (
              <button
                key={conv.id}
                type="button"
                aria-current={isActive ? "true" : undefined}
                onClick={() => onSelectConversation(conv.id)}
                className={cn(
                  "w-full p-3.5 text-left flex items-start gap-3 transition-colors relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-600",
                  isActive ? "bg-primary-50/80" : "hover:bg-surface/90 bg-transparent"
                )}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-0 bottom-0 w-1 bg-primary-600 rounded-r"
                    aria-hidden="true"
                  />
                )}

                {/* Partner Avatar */}
                <div
                  className={cn(
                    "w-11 h-11 rounded-xl flex items-center justify-center font-heading font-bold text-sm shrink-0 shadow-card",
                    isLandlord ? "bg-primary-600 text-white" : "bg-accent-600 text-white"
                  )}
                  aria-hidden="true"
                >
                  {initialLetter}
                </div>

                {/* Conversation Metadata */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={cn(
                          "text-sm truncate",
                          conv.unreadCount > 0 || isActive
                            ? "font-heading font-bold text-ink-primary"
                            : "font-semibold text-ink-secondary"
                        )}
                      >
                        {partnerName}
                      </span>
                      <Badge
                        variant={isLandlord ? "primary" : "warning"}
                        className="px-2 py-0 text-xs shrink-0"
                      >
                        {partnerRole}
                      </Badge>
                    </div>
                    <time
                      dateTime={conv.lastMessageAt}
                      className="text-xs text-ink-muted shrink-0 font-medium tabular-nums"
                    >
                      {new Date(conv.lastMessageAt).toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={cn(
                        "text-xs truncate leading-snug",
                        conv.unreadCount > 0
                          ? "font-semibold text-ink-primary"
                          : "text-ink-muted"
                      )}
                    >
                      {conv.lastMessageContent || "Bắt đầu cuộc trò chuyện..."}
                    </p>

                    {conv.unreadCount > 0 && (
                      <span
                        aria-label={`${conv.unreadCount} tin nhắn chưa đọc`}
                        className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-accent-600 text-white text-xs font-semibold shrink-0 tabular-nums"
                      >
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>

                  {conv.listingTitle && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 bg-primary-50 border border-primary-100 px-2 py-0.5 rounded-md max-w-full">
                      <Home className="w-3.5 h-3.5 shrink-0 text-primary-600" aria-hidden="true" />
                      <span className="truncate">
                        {conv.listingTitle.replace(/Phòng cho thuê HomeMatch #?/i, "Phòng #")}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
