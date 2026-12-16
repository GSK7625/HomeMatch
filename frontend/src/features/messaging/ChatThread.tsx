"use client";

import React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Phone,
  Calendar,
  Sparkles,
  Check,
  CheckCheck,
  Send,
  Pencil,
} from "lucide-react";
import { ConversationDto, MessageDto } from "@/types";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { EmptyState, ErrorState, LoadingSpinner } from "@/components/FeedbackStates";
import { cn } from "@/lib/utils";

interface ChatThreadProps {
  activeConv: ConversationDto;
  messages: MessageDto[];
  currentUserId: number;
  userDisplayName?: string;
  isLandlord: boolean;
  isAdmin: boolean;
  currentPartnerName: string;
  currentPartnerRole: string;
  currentPartnerPhone: string;
  currentPartnerInitial: string;
  partnerTyping: boolean;
  isLoadingMessages: boolean;
  messagesError: string | null;
  onRetryMessages: () => void;
  inputText: string;
  onInputChange: (value: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  isSending: boolean;
  onBackToList: () => void;
  isHiddenOnMobile: boolean;
  messagesContainerRef: React.RefObject<HTMLDivElement | null>;
  quickReplies: string[];
}

/**
 * Active realtime chat thread with accessible message log, typing indicator, quick replies, and safe-area composer.
 */
export function ChatThread({
  activeConv,
  messages,
  currentUserId,
  userDisplayName,
  isLandlord,
  isAdmin,
  currentPartnerName,
  currentPartnerRole,
  currentPartnerPhone,
  currentPartnerInitial,
  partnerTyping,
  isLoadingMessages,
  messagesError,
  onRetryMessages,
  inputText,
  onInputChange,
  onSendMessage,
  isSending,
  onBackToList,
  isHiddenOnMobile,
  messagesContainerRef,
  quickReplies,
}: ChatThreadProps) {
  return (
    <section
      aria-label={`Cuộc trò chuyện với ${currentPartnerName}`}
      className={cn(
        "flex-1 flex flex-col bg-surface overflow-hidden min-h-0",
        isHiddenOnMobile ? "hidden md:flex" : "flex"
      )}
    >
      {/* Chat Header */}
      <div className="px-3 sm:px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-2 sm:gap-3 bg-surface z-10 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBackToList}
            aria-label="Quay lại danh sách hội thoại"
            title="Danh sách hội thoại"
            className="md:hidden w-11 h-11 -ml-1.5 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-subtle transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Partner Avatar */}
          <div className="relative shrink-0">
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center font-heading font-bold text-sm shadow-card",
                isLandlord ? "bg-primary-600 text-white" : "bg-accent-600 text-white"
              )}
              aria-hidden="true"
            >
              {currentPartnerInitial}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading font-bold text-ink-primary text-sm sm:text-base truncate">
                {currentPartnerName}
              </h2>
              <Badge variant={isLandlord ? "primary" : "warning"} className="px-2 py-0">
                {currentPartnerRole}
              </Badge>
              {!isAdmin && currentPartnerPhone && (
                <a
                  href={`tel:${currentPartnerPhone}`}
                  aria-label={`Gọi ${currentPartnerPhone}`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200 hover:bg-emerald-100 transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{currentPartnerPhone}</span>
                </a>
              )}
            </div>

            {partnerTyping && (
              <div className="flex items-center gap-1.5 text-xs font-medium mt-0.5">
                <span className="inline-flex items-center gap-1 text-primary-700 font-semibold animate-pulse">
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đang nhập tin nhắn...</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Related Listing Info & Schedule CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          {activeConv.listingTitle && (
            <div className="hidden lg:flex flex-col items-end max-w-xs text-right">
              <span className="text-xs font-medium text-ink-muted">Phòng đang trao đổi</span>
              <span className="text-xs font-semibold text-ink-primary truncate block max-w-[240px]">
                {activeConv.listingTitle}
              </span>
            </div>
          )}

          {!isLandlord && (
            <Link
              href={activeConv.listingId ? `/listings/${activeConv.listingId}` : "/listings"}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 text-xs font-semibold border border-primary-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              title={activeConv.listingId ? "Đặt lịch xem phòng này" : "Tìm phòng để đặt lịch xem"}
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Đặt lịch xem</span>
              <span className="sm:hidden">Lịch</span>
            </Link>
          )}
        </div>
      </div>

      {/* Messages Log */}
      <div
        ref={messagesContainerRef}
        role="log"
        aria-live="polite"
        aria-label="Lịch sử tin nhắn"
        className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-canvas/70"
      >
        {isLoadingMessages ? (
          <LoadingSpinner label="Đang tải lịch sử tin nhắn..." className="py-16" />
        ) : messagesError ? (
          <ErrorState
            title="Không thể tải tin nhắn"
            message={messagesError}
            onRetry={onRetryMessages}
            className="my-8 max-w-md mx-auto"
          />
        ) : messages.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="w-6 h-6 text-primary-600" aria-hidden="true" />}
            title={`Bắt đầu cuộc trò chuyện với ${currentPartnerName}`}
            description={
              isLandlord
                ? "Nhập nội dung bên dưới để phản hồi và trao đổi trực tiếp với khách thuê."
                : "Hãy chọn một câu hỏi gợi ý nhanh bên dưới hoặc nhập nội dung để trao đổi thông tin phòng trọ."
            }
            className="my-8 max-w-md mx-auto"
          />
        ) : (
          messages.map((msg) => {
            const msgIsFromLandlord =
              msg.senderId === 2 ||
              (activeConv.recipientId != null && msg.senderId === activeConv.recipientId) ||
              Boolean(msg.senderName?.includes("Chủ"));

            const isMine = isAdmin
              ? msg.senderId === currentUserId
              : isLandlord
              ? msgIsFromLandlord
              : !msgIsFromLandlord;

            const senderIsLandlord = msgIsFromLandlord;

            const senderDisplayName = isMine
              ? "Bạn"
              : senderIsLandlord
              ? activeConv.recipientName || "Chủ nhà"
              : activeConv.initiatorName || "Khách thuê";

            const senderInitial = isMine
              ? (userDisplayName || (isLandlord ? "N" : "T")).charAt(0).toUpperCase()
              : senderDisplayName.charAt(0).toUpperCase();

            const timeFormatted = new Date(msg.createdAt).toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex items-start gap-2.5 max-w-[90%] sm:max-w-[78%]",
                  isMine ? "ml-auto flex-row-reverse" : "mr-auto flex-row"
                )}
              >
                {/* Avatar */}
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 shadow-card",
                    senderIsLandlord
                      ? "bg-accent-600 text-white ring-2 ring-accent-100"
                      : "bg-primary-600 text-white ring-2 ring-primary-100"
                  )}
                  title={`${senderDisplayName} (${senderIsLandlord ? "Chủ nhà" : "Khách thuê"})`}
                  aria-hidden="true"
                >
                  {senderInitial}
                </div>

                <div className={cn("flex flex-col min-w-0", isMine ? "items-end" : "items-start")}>
                  {/* Sender Name & Role */}
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span
                      className={cn(
                        "text-xs font-semibold truncate",
                        isMine ? "text-primary-700" : "text-ink-primary"
                      )}
                    >
                      {senderDisplayName}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-medium px-2 py-0.5 rounded-md border leading-none shrink-0",
                        senderIsLandlord
                          ? "bg-accent-50 text-accent-700 border-accent-100"
                          : "bg-primary-50 text-primary-700 border-primary-100"
                      )}
                    >
                      {senderIsLandlord ? "Chủ nhà" : "Khách thuê"}
                    </span>
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={cn(
                      "px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-card break-words max-w-full",
                      isMine
                        ? "bg-primary-600 text-white rounded-tr-sm"
                        : "bg-surface text-ink-primary border border-stone-200 rounded-tl-sm"
                    )}
                  >
                    {msg.content}
                  </div>

                  {/* Timestamp & Read Receipt */}
                  <div className="flex items-center gap-1.5 mt-1 px-1 text-xs text-ink-muted font-medium tabular-nums">
                    <time dateTime={msg.createdAt}>{timeFormatted}</time>
                    <span className="text-stone-300" aria-hidden="true">
                      •
                    </span>
                    <span>{senderIsLandlord ? "Chủ nhà" : "Khách thuê"}</span>
                    {isMine && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 ml-1",
                          msg.isRead ? "text-primary-700 font-semibold" : "text-ink-muted"
                        )}
                      >
                        {msg.isRead ? (
                          <>
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đã xem</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đã gửi</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Partner Typing Indicator */}
        {partnerTyping && (
          <div className="mr-auto flex items-center gap-2.5 animate-hm-fade-in">
            <div
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-card",
                isLandlord
                  ? "bg-primary-600 text-white ring-2 ring-primary-100"
                  : "bg-accent-600 text-white ring-2 ring-accent-100"
              )}
              aria-hidden="true"
            >
              {currentPartnerInitial}
            </div>
            <div className="flex items-center gap-2 bg-surface border border-stone-200 px-3.5 py-2 rounded-2xl rounded-tl-sm text-xs text-ink-secondary shadow-card">
              <span className="flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-bounce [animation-delay:0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-bounce [animation-delay:0.3s]" />
              </span>
              <span className="font-medium">{currentPartnerName} đang nhập...</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Replies (Tenant only) */}
      {!isLandlord && !isAdmin && (
        <div className="px-3 py-2.5 bg-subtle/80 border-t border-stone-200 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 shrink-0 pl-0.5">
            <Sparkles className="w-3.5 h-3.5 text-primary-600" aria-hidden="true" />
            <span className="hidden sm:inline">Gợi ý:</span>
          </span>
          {quickReplies.map((reply, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onInputChange(reply)}
              className="min-h-[36px] px-3 py-1.5 rounded-full bg-surface hover:bg-primary-50 border border-stone-200 hover:border-primary-200 text-xs text-ink-secondary hover:text-primary-800 font-medium whitespace-nowrap transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      {/* Composer Form */}
      <form
        onSubmit={onSendMessage}
        className="p-2.5 sm:p-3 border-t border-stone-200 flex items-center gap-2 bg-surface sticky bottom-0 z-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0"
      >
        <Input
          type="text"
          containerClassName="flex-1 min-w-0"
          aria-label="Nhập nội dung tin nhắn"
          placeholder="Nhập tin nhắn..."
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSending}
          disabled={!inputText.trim() || isSending}
          aria-label="Gửi tin nhắn"
          title="Gửi tin nhắn"
          leftIcon={<Send className="w-4 h-4 shrink-0" aria-hidden="true" />}
          className="min-w-[44px] min-h-[44px] px-3 sm:px-4 shrink-0 gap-0 sm:gap-2"
        >
          <span className="hidden sm:inline">{isSending ? "Đang gửi..." : "Gửi"}</span>
        </Button>
      </form>
    </section>
  );
}
