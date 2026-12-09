# Settings & Profile Page Overrides (`/settings`)

> **TRẠNG THÁI:** **APPROVED (Đồng bộ Phương án 1 — Warm Architectural Editorial)**  
> **Phạm vi áp dụng:** `/settings` (`frontend/src/app/settings/page.tsx`, `frontend/src/features/settings/*`)  
> **Quy tắc nền:** Kế thừa toàn bộ token từ [MASTER.md](../MASTER.md), chỉ ghi đè các quy tắc đặc thù của luồng hồ sơ & cài đặt tài khoản bên dưới.

---

## 1. Layout & Responsive Architecture

- **Container:** `max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8` trên nền `bg-canvas` (`#FAF9F6`).
- **Heading bắt buộc:** Luôn render đúng 1 thẻ `<h1>` (`Cài đặt tài khoản`) ở trạng thái đã xác thực. Khi `isLoading || !user`, hiển thị `LoadingSpinner` căn giữa trên `bg-canvas` trước khi chuyển hướng `/auth/login?redirect=/settings`.
- **Bố cục 2 cột (`>= 768px`):**
  - Cột trái (`md:col-span-4`): gồm **Account Identity Card** (avatar, tên hiển thị, email, `<Badge>` vai trò & trạng thái xác thực email) và danh sách điều hướng `role="tablist"` theo chiều dọc.
  - Cột phải (`md:col-span-8`): khung nội dung `role="tabpanel"` trên `bg-surface rounded-xl border border-stone-200 shadow-card p-5 sm:p-6`.
- **Mobile (`< 768px`):** Thẻ tài khoản xếp phía trên, dải tab cuộn ngang mượt (`flex md:flex-col overflow-x-auto no-scrollbar`) với chiều cao tối thiểu `44px`, form nhập liệu toàn chiều rộng với `text-base sm:text-sm` (`16px` chống iOS auto-zoom).

---

## 2. Form Primitives, Status Badges & A11y

- **Tái sử dụng UI Foundation:** Bắt buộc sử dụng shared `Input`, `Select`, `Button`, `Badge`, `LoadingSpinner`, `Skeleton` và `ErrorState` (không tự lặp lại `<input>`/`<select>`/`<button>` thô).
- **Trạng thái xác thực email:**
  - `emailVerified === true` → `<Badge variant="success">` (`Đã xác thực`)
  - `emailVerified === false` → `<Badge variant="warning">` (`Chưa xác thực` — cấm tô xanh `emerald` khi chưa xác thực).
- **Chuyển tab & Switch chuẩn WCAG:**
  - Tab tuân thủ `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls` gắn tới `role="tabpanel"` (`aria-labelledby`).
  - Nút bật/tắt thông báo dùng `role="switch"`, `aria-checked`, `aria-labelledby`, `aria-describedby` và màu Pine Teal (`bg-primary-600`) khi bật.
  - Nút ẩn/hiện mật khẩu có `aria-label`, `aria-pressed` và `focus-visible:ring-2 focus-visible:ring-primary-600`.
- **Tải dữ liệu & Khôi phục lỗi:** Tab Thông báo hiển thị `Skeleton` khi đang tải và `ErrorState` kèm nút `"Thử lại"` khi tải thất bại; mọi cảnh báo lỗi form dùng `role="alert"`.
