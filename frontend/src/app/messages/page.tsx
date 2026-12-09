"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { getStoredToken, messagingApi } from "@/lib/api-client";
import {
  ChatRealtimeClient,
  RealtimeConnectionState,
} from "@/features/messaging/signalr-client";
import { ConversationDto, MessageDto } from "@/types";
import { ConversationList } from "@/features/messaging/ConversationList";
import { ChatThread } from "@/features/messaging/ChatThread";
import { Badge } from "@/components/Badge";
import { EmptyState, LoadingSpinner } from "@/components/FeedbackStates";
import { useToast } from "@/components/Toast";
import {
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  WifiOff,
  Search,
} from "lucide-react";
import { cn, formatFriendlyNetworkError } from "@/lib/utils";

const QUICK_REPLIES = [
  "Chào anh/chị, phòng này hiện còn trống không ạ?",
  "Mình có thể đặt lịch qua xem phòng vào chiều mai được không ạ?",
  "Cho mình hỏi giá điện, nước và phí dịch vụ tính như thế nào ạ?",
  "Phòng có cho nuôi thú cưng nhỏ và giờ giấc tự do không ạ?",
];

function formatFriendlyMessagingError(raw?: string | null): string {
  return formatFriendlyNetworkError(
    raw,
    "Không thể tải dữ liệu hộp thư từ máy chủ. Vui lòng thử lại sau.",
    "Không thể kết nối đến máy chủ tin nhắn. Vui lòng kiểm tra mạng hoặc thử lại."
  );
}

function MessagesContent() {
  const { user, role, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const searchParams = useSearchParams();

  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [inputText, setInputText] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [showMobileList, setShowMobileList] = useState(false);
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [convsError, setConvsError] = useState<string | null>(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [realtimeState, setRealtimeState] = useState<RealtimeConnectionState>("disconnected");
  const [partnerTyping, setPartnerTyping] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const realtimeRef = useRef<ChatRealtimeClient | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeConvIdRef = useRef<number | null>(null);
  activeConvIdRef.current = activeConvId;

  const currentUserId = Number(user?.id || user?.accountId || 3);

  const loadConversations = useCallback(
    async (selectConvId?: number) => {
      if (!user) return;
      setIsLoadingConvs(true);
      setConvsError(null);
      try {
        const token = getStoredToken();
        if (token) {
          const res = await messagingApi.getConversations(1, 30);
          if (res.isSuccess && res.data) {
            const items = res.data.items;
            setConversations(items);
            if (selectConvId) {
              setActiveConvId(selectConvId);
            } else if (items.length > 0 && !activeConvIdRef.current) {
              setActiveConvId(items[0].id);
            }
            return;
          }
          setConvsError(formatFriendlyMessagingError(res.error?.message));
          setConversations([]);
          return;
        }
        setConversations([]);
      } catch {
        setConversations([]);
        setConvsError(formatFriendlyMessagingError(null));
      } finally {
        setIsLoadingConvs(false);
      }
    },
    [user]
  );

  const loadMessages = useCallback(async (convId: number) => {
    setIsLoadingMessages(true);
    setMessagesError(null);
    try {
      const token = getStoredToken();
      if (token) {
        const res = await messagingApi.getMessages(convId, 1, 100);
        if (res.isSuccess && res.data) {
          const sorted = [...res.data.items].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
          setMessages(sorted);
          window.dispatchEvent(new Event("homematch:messages-read"));
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
          );
          return;
        }
        setMessages([]);
        setMessagesError(formatFriendlyMessagingError(res.error?.message));
        return;
      }

      setMessages([]);
    } catch {
      setMessages([]);
      setMessagesError(formatFriendlyMessagingError(null));
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  // Handle URL query params
  useEffect(() => {
    if (!user) return;
    const listingIdParam = searchParams.get("listingId");
    const convIdParam = searchParams.get("conversationId");

    const init = async () => {
      const token = getStoredToken();
      if (token && listingIdParam) {
        const numericListingId = Number(listingIdParam);
        if (Number.isFinite(numericListingId) && numericListingId > 0) {
          try {
            const startRes = await messagingApi.startOrGetConversation({
              listingId: numericListingId,
            });
            if (startRes.isSuccess && startRes.data) {
              await loadConversations(startRes.data.id);
              return;
            }
          } catch {
            // Fall through to standard conversation load
          }
        }
      }
      if (convIdParam && Number.isFinite(Number(convIdParam))) {
        await loadConversations(Number(convIdParam));
        return;
      }
      await loadConversations();
    };

    init();
  }, [user, searchParams, loadConversations]);

  // Load messages when activeConvId changes
  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
      realtimeRef.current?.joinConversation(activeConvId);
      setPartnerTyping(false);
      setShowMobileList(false);
    }
  }, [activeConvId, loadMessages]);

  // SignalR Realtime Client
  useEffect(() => {
    if (!user || !getStoredToken()) return;

    const client = new ChatRealtimeClient({
      onStateChange: (state) => setRealtimeState(state),
      onReceiveMessage: (incomingMsg) => {
        if (incomingMsg.conversationId === activeConvIdRef.current) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === incomingMsg.id)) return prev;
            return [...prev, incomingMsg];
          });
          if (incomingMsg.senderId !== currentUserId) {
            messagingApi.markConversationRead(incomingMsg.conversationId);
          }
        }

        setConversations((prev) => {
          const exists = prev.some((c) => c.id === incomingMsg.conversationId);
          if (!exists) {
            loadConversations();
            return prev;
          }
          return prev
            .map((c) => {
              if (c.id !== incomingMsg.conversationId) return c;
              const isCurrent = c.id === activeConvIdRef.current;
              const isFromOther = incomingMsg.senderId !== currentUserId;
              return {
                ...c,
                lastMessageContent: incomingMsg.content,
                lastMessageSenderId: incomingMsg.senderId,
                lastMessageAt: incomingMsg.createdAt,
                unreadCount: !isCurrent && isFromOther ? c.unreadCount + 1 : c.unreadCount,
              };
            })
            .sort(
              (a, b) =>
                new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
            );
        });
      },
      onMessagesRead: (payload) => {
        if (payload.conversationId === activeConvIdRef.current) {
          setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
        }
      },
      onUserTyping: (payload) => {
        if (
          payload.conversationId === activeConvIdRef.current &&
          payload.userId !== currentUserId
        ) {
          setPartnerTyping(payload.isTyping);
          if (payload.isTyping) {
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => setPartnerTyping(false), 3500);
          }
        }
      },
    });

    realtimeRef.current = client;
    client.start();

    return () => {
      client.stop();
      realtimeRef.current = null;
    };
  }, [user, currentUserId, loadConversations]);

  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, partnerTyping, scrollToBottom]);

  const activeConv = conversations.find((c) => c.id === activeConvId);

  const isAdmin = role === "Admin" || user?.role === "Admin";
  const isLandlord =
    !isAdmin &&
    (role === "Landlord" ||
      user?.role === "Landlord" ||
      (user?.email ? user.email.toLowerCase().includes("landlord") : false));

  // Lọc bỏ hậu tố dài trong ngoặc như (Chủ Trọ), (Người Thuê)
  const cleanPartnerName = (rawName?: string, fallback = "Người dùng") => {
    if (!rawName) return fallback;
    const cleaned = rawName.replace(/\(.*?\)/g, "").trim();
    return cleaned || fallback;
  };

  // Xác định thông tin người đối thoại theo góc nhìn của người đang đăng nhập
  const currentPartnerName = !activeConv
    ? ""
    : isLandlord
    ? cleanPartnerName(activeConv.initiatorName || activeConv.partnerName, "Khách thuê")
    : cleanPartnerName(activeConv.recipientName || activeConv.partnerName, "Chủ nhà");

  const currentPartnerRole = isLandlord ? "Khách thuê" : "Chủ nhà";

  const currentPartnerPhone = activeConv?.partnerPhone || "";

  const currentPartnerInitial = currentPartnerName
    ? currentPartnerName.charAt(0).toUpperCase()
    : "U";

  const filteredConversations = conversations.filter((c) => {
    if (!searchFilter.trim()) return true;
    const term = searchFilter.toLowerCase();
    return (
      c.partnerName.toLowerCase().includes(term) ||
      (c.listingTitle || "").toLowerCase().includes(term) ||
      (c.lastMessageContent || "").toLowerCase().includes(term)
    );
  });

  const handleInputChange = (val: string) => {
    setInputText(val);
    if (activeConvId) {
      realtimeRef.current?.sendTypingIndicator(activeConvId, val.trim().length > 0);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConvId) return;

    const textToSend = inputText.trim();
    setInputText("");
    setIsSending(true);
    realtimeRef.current?.sendTypingIndicator(activeConvId, false);

    try {
      const token = getStoredToken();
      if (token) {
        const res = await messagingApi.sendMessage(activeConvId, {
          content: textToSend,
          messageType: "TEXT",
        });

        if (res.isSuccess && res.data) {
          const sentMsg = res.data;
          setMessages((prev) => {
            if (prev.some((m) => m.id === sentMsg.id)) return prev;
            return [...prev, sentMsg];
          });
          setConversations((prev) =>
            prev.map((c) =>
              c.id === activeConvId
                ? {
                    ...c,
                    lastMessageContent: sentMsg.content,
                    lastMessageSenderId: sentMsg.senderId,
                    lastMessageAt: sentMsg.createdAt,
                  }
                : c
            )
          );
          setTimeout(() => scrollToBottom(true), 50);
          return;
        } else {
          showToast(res.error?.message || "Gửi tin nhắn không thành công.", "error");
          setInputText(textToSend);
          return;
        }
      }

      showToast("Vui lòng đăng nhập để gửi tin nhắn.", "error");
    } catch {
      showToast("Lỗi kết nối máy chủ khi gửi tin nhắn.", "error");
      setInputText(textToSend);
    } finally {
      setIsSending(false);
    }
  };

  if (authLoading) {
    return (
      <div className="bg-canvas min-h-[60vh] flex items-center justify-center px-4">
        <LoadingSpinner label="Đang kiểm tra phiên đăng nhập..." size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-canvas flex-1 w-full py-12 sm:py-20 px-4">
        <div className="max-w-lg mx-auto bg-surface border border-stone-200 rounded-2xl shadow-card p-6 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto">
            <MessageSquare className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
              Hộp thư trao đổi
            </h1>
            <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
              Vui lòng đăng nhập để trao đổi tin nhắn trực tiếp và hẹn lịch xem phòng giữa Người thuê và Chủ nhà.
            </p>
          </div>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/auth/login?redirect=/messages"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <span>Đăng nhập để nhắn tin</span>
            </Link>
            <Link
              href="/listings"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-lg bg-surface hover:bg-subtle text-ink-primary border border-stone-300 font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Xem sàn tin phòng</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Quản trị viên (Admin) không sử dụng giao diện nhắn tin trao đổi phòng
  if (isAdmin) {
    return (
      <div className="bg-canvas flex-1 w-full py-12 sm:py-20 px-4">
        <div className="max-w-lg mx-auto bg-surface border border-stone-200 rounded-2xl shadow-card p-6 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
              Khu vực trao đổi phòng trọ
            </h1>
            <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
              Kênh nhắn tin trực tiếp chỉ dành cho Khách thuê và Chủ trọ trao đổi thông tin phòng và lịch hẹn xem phòng. Tài khoản Quản trị viên không tham gia vào các cuộc trao đổi này.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            >
              <span>Về Bảng Quản Trị Hệ Thống</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-canvas flex-1 w-full flex flex-col">
      <div className="max-w-7xl mx-auto px-0 sm:px-6 lg:px-8 py-0 sm:py-6 w-full flex-none flex flex-col sm:space-y-4 h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] max-h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] overflow-hidden lg:flex-1 lg:h-auto lg:max-h-none lg:overflow-visible">
        {/* Top Header Card (hidden on mobile when viewing an active thread) */}
        <header
          className={cn(
            "bg-surface px-4 py-3.5 rounded-none sm:rounded-xl border-b sm:border border-stone-200 shadow-card flex-row items-center justify-between gap-3 shrink-0",
            activeConv && !showMobileList ? "hidden sm:flex" : "flex"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tracking-tight truncate">
                Tin nhắn
              </h1>
              {conversations.length > 0 && (
                <Badge variant="primary" className="tabular-nums">
                  {conversations.length}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge
              role="status"
              aria-live="polite"
              variant={
                realtimeState === "connected"
                  ? "success"
                  : realtimeState === "connecting" || realtimeState === "reconnecting"
                  ? "warning"
                  : "neutral"
              }
            >
              {realtimeState === "connected" ? (
                <>
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"
                    aria-hidden="true"
                  />
                  <span>Trực tuyến</span>
                </>
              ) : realtimeState === "connecting" || realtimeState === "reconnecting" ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Đang kết nối</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ngoại tuyến</span>
                </>
              )}
            </Badge>
          </div>
        </header>

        {/* Main 2-Column Chat Container */}
        <div className="bg-surface rounded-none sm:rounded-xl border-0 sm:border border-stone-200 shadow-none sm:shadow-card flex flex-col md:flex-row overflow-hidden flex-1 min-h-0 lg:h-[calc(100vh-248px)] lg:min-h-[480px] lg:max-h-[700px]">
          <ConversationList
            conversations={filteredConversations}
            activeConvId={activeConvId}
            isLandlord={isLandlord}
            searchFilter={searchFilter}
            onSearchFilterChange={setSearchFilter}
            onSelectConversation={(convId) => {
              setActiveConvId(convId);
              setShowMobileList(false);
            }}
            isLoading={isLoadingConvs}
            error={convsError}
            onRetry={() => loadConversations()}
            isHiddenOnMobile={Boolean(activeConv && !showMobileList)}
            cleanPartnerName={cleanPartnerName}
          />

          {activeConv ? (
            <ChatThread
              activeConv={activeConv}
              messages={messages}
              currentUserId={currentUserId}
              userDisplayName={user?.displayName}
              isLandlord={isLandlord}
              isAdmin={isAdmin}
              currentPartnerName={currentPartnerName}
              currentPartnerRole={currentPartnerRole}
              currentPartnerPhone={currentPartnerPhone}
              currentPartnerInitial={currentPartnerInitial}
              partnerTyping={partnerTyping}
              isLoadingMessages={isLoadingMessages}
              messagesError={messagesError}
              onRetryMessages={() => loadMessages(activeConv.id)}
              inputText={inputText}
              onInputChange={handleInputChange}
              onSendMessage={handleSendMessage}
              isSending={isSending}
              onBackToList={() => setShowMobileList(true)}
              isHiddenOnMobile={showMobileList}
              messagesContainerRef={messagesContainerRef}
              quickReplies={QUICK_REPLIES}
            />
          ) : (
            <div className="hidden md:flex flex-1 flex-col items-center justify-center bg-canvas/50 p-6">
              <EmptyState
                icon={<MessageSquare className="w-6 h-6 text-primary-600" aria-hidden="true" />}
                title="Chọn cuộc trò chuyện"
                description="Chọn một liên hệ từ danh sách bên trái hoặc nhắn tin trực tiếp từ bài đăng phòng trọ."
                className="max-w-sm border-solid"
                action={
                  <Link
                    href="/listings"
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xem sàn tin phòng</span>
                  </Link>
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-canvas min-h-[60vh] flex items-center justify-center px-4">
          <LoadingSpinner label="Đang tải hộp thư trực tiếp..." size="lg" />
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
