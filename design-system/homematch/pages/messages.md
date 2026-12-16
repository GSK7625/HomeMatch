# Messages Page Overrides (`/messages`)

> **TRẠNG THÁI:** **APPROVED (Đồng bộ Phương án 1 — Warm Architectural Editorial)**  
> **Phạm vi áp dụng:** `/messages` (`frontend/src/app/messages/page.tsx`, `frontend/src/features/messaging/ConversationList.tsx`, `frontend/src/features/messaging/ChatThread.tsx`)  
> **Quy tắc nền:** Kế thừa toàn bộ token từ [MASTER.md](../MASTER.md), chỉ ghi đè các quy tắc đặc thù của luồng hộp thư thời gian thực bên dưới.

---

## 1. Layout & Responsive Architecture

- **Container:** `max-w-7xl mx-auto px-0 sm:px-6 lg:px-8 py-0 sm:py-6`.
- **Heading bắt buộc:** Luôn render đúng 1 thẻ `<h1>` ở mọi trạng thái: Guest (`Hộp thư trao đổi`), Admin (`Khu vực trao đổi phòng trọ`), và Người thuê / Chủ nhà (`Tin nhắn`).
- **Hộp thư 2 cột (`>= 768px`):**
  - Cột trái (`ConversationList`): chiều rộng cố định `md:w-80 lg:w-[340px]`, nền `bg-subtle/60`, viền phải `border-stone-200`.
  - Cột phải (`ChatThread`): chiếm phần còn lại (`flex-1`), header & thanh soạn thảo nền `bg-surface`, vùng cuộn tin nhắn nền `bg-canvas/70`.
- **Mobile (`< 768px`):** Chuyển đổi đơn khung (single-pane) giữa danh sách hội thoại và khung chat; nút quay lại tối thiểu `44×44px`; thanh soạn tin nhắn sticky đáy kèm `pb-[max(0.75rem,env(safe-area-inset-bottom))]`.

---

## 2. Visual Tokens & Message Bubbles

- **Bong bóng gửi đi (`isMine`):** Nền Pine Teal `bg-primary-600 text-white rounded-2xl rounded-tr-sm shadow-card`, chữ `text-sm leading-relaxed`.
- **Bong bóng nhận (`!isMine`):** Nền `bg-surface text-ink-primary border border-stone-200 rounded-2xl rounded-tl-sm shadow-card`, chữ `text-sm leading-relaxed`.
- **Avatar phân vai:** Chủ nhà dùng Warm Terracotta (`bg-accent-600 text-white`), Khách thuê dùng Pine Teal (`bg-primary-600 text-white`), bo góc `rounded-xl`, không dùng `scale` khi hover.
- **Metadata & Trạng thái đọc:** Mọi chữ tối thiểu `12px` (`text-xs`), màu `text-ink-muted` (`#57534E`), bật `tabular-nums` cho giờ gửi và số tin chưa đọc.
- **Không dùng emoji / ký tự unicode:** Thay `✍️` bằng icon Lucide (`Pencil`), thay `●` bằng chấm trạng thái CSS semantic.

---

## 3. Accessibility & States

- **Vùng tin nhắn:** Bắt buộc gắn `role="log"`, `aria-live="polite"`, `aria-label="Lịch sử tin nhắn"`.
- **Trạng thái Realtime:** Dùng `<Badge role="status" aria-live="polite">` (`Trực tuyến`, `Đang kết nối`, `Ngoại tuyến`).
- **Form & Touch Targets:** Ô tìm kiếm hội thoại và ô nhập tin nhắn dùng shared `Input` (`text-base sm:text-sm`, có `aria-label`); nút gửi và nút quay lại đạt tối thiểu `44×44px`.
- **Loading / Empty / Error:** Chặn nhấp nháy Guest khi `authLoading = true` bằng `LoadingSpinner`; dùng `Skeleton` cho danh sách hội thoại đang tải, `EmptyState` dẫn điều hướng `/listings`, và `ErrorState` kèm nút `"Thử lại"` khi lỗi API.
