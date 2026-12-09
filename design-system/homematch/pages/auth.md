# Auth Module Page Overrides

> **TRẠNG THÁI:** **APPROVED (Đồng bộ Phương án 1 — Warm Architectural Editorial)**  
> **Phạm vi áp dụng:** `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/reset-password`, `/verify-email`, `/auth/reset-password`, `/auth/verify-email`  
> **Quy tắc nền:** Kế thừa toàn bộ token từ [MASTER.md](../MASTER.md) và hướng dẫn `ui-ux-pro-max` cho form xác thực.

---

## 1. Layout Overrides

- **Chế độ `split` (`/auth/login`, `/auth/register`):**
  - Desktop `>= 1024px` (`lg+`): Khung 2 cột `max-w-5xl` (`lg:grid-cols-12`) trên nền Warm Alabaster `#FAF9F6`. Cột trái (`lg:col-span-5`) nền Pine Teal đậm (`#134E4A`) hiển thị định vị thương hiệu HomeMatch và 3 trụ cột tin cậy; cột phải (`lg:col-span-7`) nền trắng `#FFFFFF` chứa form tập trung.
  - Tablet & Mobile `< 1024px`: Tự động thu gọn thành 1 cột sạch sẽ, ẩn cột giới thiệu phụ để ưu tiên thao tác nhập liệu ngay lập tức.
- **Chế độ `centered` (`/auth/forgot-password`, `/reset-password`, `/verify-email`):**
  - Thẻ đơn trung tâm `max-w-md` dùng `Card` chuẩn (`rounded-2xl`, `padding="lg"`).
- **BottomNav:** Đã được ẩn trên `/auth/*` (`BottomNav.tsx`); không thêm padding đáy thừa.

---

## 2. Color & CTA Hierarchy

- **Đăng nhập (`/auth/login`):** Nút submit chính dùng `Button variant="primary"` (Pine Teal `#0F766E`).
- **Đăng ký (`/auth/register`):** Nút submit chính dùng `Button variant="cta"` (Warm Terracotta `#C2410C`) để đồng bộ nút `"Đăng ký"` trên Navbar.
- **Khôi phục & Xác thực:** Dùng `Button variant="primary"` cho hành động chính và `variant="outline"` / `variant="ghost"` cho hành động phụ (gửi lại email).

---

## 3. Form UX & Accessibility Rules (`ui-ux-pro-max`)

- **Nhãn & Autofill:** Mọi input dùng component `Input` chuẩn (`44px` mobile / `40px` desktop, `16px` chữ trên mobile) kèm `<label htmlFor>` viết thường (`Sentence case`) và `autoComplete` chuẩn (`email`, `current-password`, `new-password`, `name`).
- **Inline Validation & Alert:** Validate định dạng khi `onBlur` và hiển thị lỗi ngay bên dưới input; thông báo lỗi hệ thống hoặc cảnh báo hết phiên dùng `AuthAlert` (`role="alert"`).
- **Thứ tự Tab tự nhiên:** Trên `/auth/login`, liên kết `"Quên mật khẩu?"` đặt cùng hàng với `"Ghi nhớ đăng nhập"` **bên dưới** ô mật khẩu để `Tab` đi thẳng từ Email → Mật khẩu → Hiện/ẩn mật khẩu → Ghi nhớ → Quên mật khẩu → Đăng nhập.
- **Nút hiện/ẩn mật khẩu:** Bắt buộc có `aria-label`, `focus-visible:ring-2`, **không đặt `tabIndex={-1}`**.
- **Độ mạnh mật khẩu:** Trang Đăng ký & Đặt lại mật khẩu hiển thị `PasswordChecklist` cập nhật trực tiếp bằng icon Lucide (`CheckCircle2` / `Circle`), tối thiểu `12px`, không dùng emoji hoặc chấm tròn trang trí thiếu ngữ nghĩa.
