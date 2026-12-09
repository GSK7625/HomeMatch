# HomeMatch Design System Master File (v1.0)

> **TRẠNG THÁI:** **APPROVED (Chính thức — Phương án 1: Warm Architectural Editorial)**  
> **Dự án:** HomeMatch — Nền tảng tìm kiếm thuê nhà & quản lý cho thuê  
> **Ngày chốt:** 08/12/2026 | **Nhánh:** `feature/frontend-ui-ux-audit`  
> **Cơ sở:** `ui-ux-pro-max`, [audit.md](../../docs/ui-ux/audit.md), [design-system-proposals.md](../../docs/ui-ux/design-system-proposals.md)

> **QUY TẮC ÁP DỤNG:** Khi triển khai một trang cụ thể, kiểm tra `design-system/homematch/pages/[page].md` trước. Nếu có quy tắc ghi đè thì áp dụng phần ghi đè; mọi quy tắc còn lại tuân thủ tuyệt đối tài liệu Master này.

---

## 1. Triết lý & Nguyên tắc Cốt lõi

- **Phong cách:** **Warm Architectural Editorial** *(Kiến trúc Ấm áp & Tin cậy)* — kết hợp cảm giác tìm tổ ấm gần gũi, ảnh thật nổi bật trên nền giấy ấm (`#FAF9F6`) với tính kỷ luật và độ tương phản cao cho nghiệp vụ hợp đồng, điện nước, hóa đơn.
- **Chống giao diện AI rập khuôn:**
  - Không lạm dụng gradient tối/neon chói tách rời thân trang.
  - Không dùng glassmorphism mờ đục làm giảm độ đọc trên nền sáng.
  - 100% icon dùng `lucide-react` (`strokeWidth={1.75}`), **cấm dùng emoji hoặc ký tự unicode** thay icon (`👉`, `✍️`, `💡`, `★`, `✕`, `✓`, `○`, `▶`).
  - Không dùng `scale` gây giật layout khi hover; chuyển tiếp mượt `150ms–250ms` và bắt buộc hỗ trợ `prefers-reduced-motion`.

---

## 2. Hệ thống Màu sắc (Color Tokens & Tailwind v3 Mapping)

### 2.1 Bảng màu Thương hiệu, Bề mặt & Văn bản

| Nhóm | Token CSS | Hex | Ánh xạ Tailwind v3 (`tailwind.config.ts`) | Vai trò sử dụng |
|---|---|---|---|---|
| **Primary** | `--color-primary` | `#0F766E` | `primary-600` (`#0F766E`) | Hành động chính, link active, giá nổi bật, icon thương hiệu |
| Primary Hover | `--color-primary-hover` | `#115E59` | `primary-700` (`#115E59`) | Trạng thái hover của nút Primary |
| Primary Active | `--color-primary-active` | `#134E4A` | `primary-800` (`#134E4A`) | Trạng thái nhấn (active) |
| Primary Soft | `--color-primary-soft` | `#F0FDFA` | `primary-50` (`#F0FDFA`) | Nền nhẹ tab/nav active, badge thương hiệu |
| Primary Border | `--color-primary-border` | `#CCFBF1` | `primary-100` (`#CCFBF1`) | Viền vùng nhấn nhẹ hoặc pill đang chọn |
| **Secondary** | `--color-secondary` | `#14B8A6` | `teal-500` | Điểm nhấn phụ, biểu đồ, trạng thái live |
| **CTA Accent** | `--color-cta` | `#C2410C` | `accent-600` (`#C2410C`) | CTA chuyển đổi cao B2C (Tìm phòng Hero, Đặt lịch xem, Đăng ký) |
| CTA Hover | `--color-cta-hover` | `#9A3412` | `accent-700` (`#9A3412`) | Trạng thái hover của CTA chính |
| CTA Soft | `--color-cta-soft` | `#FFF7ED` | `accent-50` (`#FFF7ED`) | Nền nhẹ thông báo khuyến khích hành động |
| **Canvas** | `--color-bg-canvas` | `#FAF9F6` | `canvas` (`#FAF9F6`) | Nền trang tổng thể (thay `#F8FAFC` lạnh) |
| **Surface** | `--color-bg-surface` | `#FFFFFF` | `surface` (`#FFFFFF`) | Nền Card, Modal, Navbar, Input |
| **Subtle** | `--color-bg-subtle` | `#F4F2EE` | `subtle` (`#F4F2EE`) | Nền Table Header, pill phụ, trạng thái hover nhẹ |
| **Dark Surface** | `--color-bg-dark` | `#1C1917` | `stone-900` (`#1C1917`) | Footer, thanh nổi so sánh, khối tối tương phản |
| **Border** | `--color-border` | `#E7E5E4` | `stone-200` (`#E7E5E4`) | Viền mặc định Card, Input, Table, Divider |
| Border Strong | `--color-border-strong` | `#D6D3D1` | `stone-300` (`#D6D3D1`) | Viền hover hoặc viền input tương tác |
| **Text Primary** | `--color-text-primary` | `#1C1917` | `ink-primary` (`#1C1917`) | Tiêu đề, nội dung chính, số liệu |
| **Text Secondary** | `--color-text-secondary` | `#44403C` | `ink-secondary` (`#44403C`) | Đoạn mô tả, nhãn form, nội dung bảng |
| **Text Muted** | `--color-text-muted` | `#57534E` | `ink-muted` (`#57534E`) | Chú thích, metadata (**7.3:1 trên trắng** — đạt WCAG AAA; **cấm dùng `text-slate-400`** trên nền sáng) |
| Text On Dark | `--color-text-on-dark` | `#D6D3D1` | `stone-300` (`#D6D3D1`) | Link phụ và bản quyền trên nền tối Footer (đạt > 10:1) |

### 2.2 Màu Trạng thái (Semantic Status Colors — Đạt WCAG AA >= 4.5:1)

| Trạng thái | Nền (`bg`) | Viền (`border`) | Chữ / Icon (`text`) | Ngữ cảnh dùng |
|---|---|---|---|---|
| **Success** | `#ECFDF5` | `#A7F3D0` | `#047857` | Còn trống, Đã thanh toán, Đã ký, Email đã xác thực |
| **Warning** | `#FFFBEB` | `#FDE68A` | `#B45309` | Chờ duyệt, Chờ thanh toán, Sắp hết hạn (30 ngày) |
| **Danger** | `#FFF1F2` | `#FECDD3` | `#BE123C` | Quá hạn, Tạm ngừng, Vi phạm, Lỗi form, Xóa vĩnh viễn |
| **Info** | `#EFF6FF` | `#BFDBFE` | `#1D4ED8` | Xem phòng trực tuyến, Thông báo mới, Trạng thái trung tính |
| **Neutral** | `#F4F4F5` | `#E4E4E7` | `#3F3F46` | Đã thuê, Bản nháp, Đã hủy / Lưu trữ |

---

## 3. Typography Tiếng Việt (`next/font/google`)

### 3.1 Bộ Font Chính thức
- **Heading Font (`--font-heading`):** `Be Vietnam Pro` (`weights: 500, 600, 700`, `subsets: ["latin", "vietnamese"]`, `display: "swap"`).
- **Body & UI Font (`--font-body`):** `Plus Jakarta Sans` (`weights: 400, 500, 600, 700`, `subsets: ["latin", "vietnamese"]`, `display: "swap"`).
- **Signature Font (`--font-signature`):** `Dancing Script` (`subsets: ["latin", "vietnamese"]`) — **chỉ dùng cho chữ ký điện tử trong `ContractA4Document` và `SignaturePad`**.
- **Số liệu tiền tệ & mã số:** Bắt buộc bật `font-variant-numeric: tabular-nums` (`tabular-nums` trong Tailwind) cho giá thuê, diện tích, chỉ số điện nước, mã hợp đồng, hóa đơn.

### 3.2 Thang chữ chuẩn (Type Scale — Cấm chữ `< 12px`)

| Token | Cỡ chữ (Mobile → Desktop) | Line-height | Weight | Tracking | Quy định bắt buộc |
|---|---|---|---|---|---|
| `display` | `30px → 44px` | `1.15` | `700` | `-0.025em` | Dùng `font-heading`, chỉ cho `H1` Hero Trang chủ |
| `h1-page` | `24px → 30px` | `1.20` | `700` | `-0.02em` | Mọi trang **bắt buộc có đúng 1 thẻ `<h1>`** |
| `h2` | `20px → 24px` | `1.25` | `700` | `-0.015em` | Tiêu đề phân vùng / Section heading |
| `h3` | `16px → 18px` | `1.35` | `600` | `-0.01em` | Tiêu đề Card, tiêu đề Modal |
| `body-lg` | `15px → 16px` | `1.60` | `400` | `0` | Mô tả chi tiết phòng, điều khoản hợp đồng |
| `body` | `14px` (`0.875rem`) | `1.55` | `400 / 500` | `0` | Cỡ chữ thân mặc định toàn app |
| `input` | **`16px` mobile / `14px` desktop** | `1.40` | `500` | `0` | `text-base sm:text-sm` để chặn iOS Safari auto-zoom |
| `label` | `13px` (`0.8125rem`) | `1.35` | `600` | `0` | Viết thường (`Sentence case`), liên kết `htmlFor` |
| `caption` | **`12px` (`0.75rem`)** | `1.35` | `500 / 600` | `0.01em` | **Ngưỡng tối thiểu toàn hệ thống — tuyệt đối không dùng `text-[9px]`, `text-[10px]`, `text-[11px]`** |

---

## 4. Spacing, Container, Radius, Shadow & Z-Index

### 4.1 Spacing & Container
- **Base Unit:** `4px` (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
- **Container thống nhất:** **`max-w-7xl` (`1280px`)** cho cả `Navbar`, `<main>` và `Footer` với `px-4 sm:px-6 lg:px-8`.

### 4.2 Border Radius
- **Controls (Button, Input, Select, Textarea):** `8px` (`rounded-lg`)
- **Cards, Panels, Table Containers:** `12px` (`rounded-xl`)
- **Modals, Drawers, Hero Search Box:** `16px` (`rounded-2xl`)
- **Badges, Filter Chips, Avatars:** `9999px` (`rounded-full`)

### 4.3 Shadow Tokens (Tương thích 100% Tailwind `3.4.17`)
- `--shadow-card`: `0 1px 2px rgba(28, 25, 23, 0.05), 0 1px 3px rgba(28, 25, 23, 0.04)`
- `--shadow-card-hover`: `0 10px 24px -8px rgba(28, 25, 23, 0.12), 0 2px 6px -2px rgba(28, 25, 23, 0.05)`
- `--shadow-popover`: `0 10px 25px -5px rgba(28, 25, 23, 0.12), 0 4px 10px -4px rgba(28, 25, 23, 0.06)`
- `--shadow-modal`: `0 20px 45px -12px rgba(28, 25, 23, 0.22)`
- **Cú pháp cấm dùng (lỗi Tailwind v4 trên v3):** `shadow-xs`, `shadow-2xs`, `bg-linear-*`, `w-4.5`, `h-4.5`, `animate-in` (khi chưa cài plugin — thay bằng `@keyframes` chuẩn trong `globals.css`).

### 4.4 Z-Index Scale
- `z-10`: Sticky table headers, inner badges
- `z-30`: Autocomplete dropdowns, inline popovers
- `z-40`: `Navbar`, `BottomNav`, `ComparisonBar`
- `z-50`: Filter drawers, Navbar dropdown menus
- `z-[100]`: `Modal`, `ConfirmDialog`
- `z-[110]`: `ToastProvider`

---

## 5. Quy chuẩn Component & Responsive

### 5.1 Core Primitives (Bắt buộc tái sử dụng)
- **`Button`:** 5 variants (`primary` dùng `#0F766E`, `cta` dùng `#C2410C`, `secondary`, `outline`, `danger`), 3 sizes (`sm: h-9`, `md: h-10`, `lg: h-11 min 44px`), bắt buộc `cursor-pointer`, `focus-visible:ring-2 focus-visible:ring-offset-2`, trạng thái `loading` giữ cố định độ rộng.
- **`Input` & `Select`:** Chiều cao `h-11` (`44px` mobile) / `h-10` (`40px` desktop), `text-base sm:text-sm`, nền `#FFFFFF`, viền `#D6D3D1`. `<select>` bắt buộc `appearance-none` kèm quy tắc CSS ẩn mũi tên native và chỉ render 1 icon `ChevronDown` căn giữa dọc bên phải.
- **`Card` & `ListingCard`:** Nền `#FFFFFF`, viền `1px` `#E7E5E4`, bóng `--shadow-card`. Trên `ListingCard`, không lồng `<button>` trong `<Link>` (dùng stretched link `::after`), giới hạn tối đa **2 badge** trên ảnh, nút Yêu thích & So sánh tối thiểu **`44×44px`** có `aria-label` và `aria-pressed`.
- **`Table`:** Header nền `#F4F2EE`, chữ `12px semibold`, số tiền/chỉ số căn phải `tabular-nums`, row hover `#FAF9F6`. Dưới `768px`, chuyển sang **stacked card view** hoặc cuộn ngang có chỉ báo rõ ràng.
- **`Modal` & `ConfirmDialog`:** Bắt buộc `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trap, đóng bằng `Escape` & click backdrop, trả focus về phần tử mở. Mọi thao tác xóa/hủy dùng `ConfirmDialog`, **cấm `window.confirm()`**.
- **`Toast`:** Bắt buộc `role="status"` / `aria-live="polite"`, không lồng `<button>` bên trong `div[role="button"]`.

### 5.2 Navigation & Responsive Breakpoints (`1440px` / `1024px` / `768px` / `375px`)
- **`Navbar`:** Căn theo `max-w-7xl`, có nút `"Bỏ qua đến nội dung chính"` (`sr-only focus:not-sr-only`). Với vai trò Landlord ở `1024px+`, gom 7 mục thành tối đa **5 nhóm** (`Tổng quan`, `Nhà & Phòng`, `Khách & Hợp đồng`, `Tài chính`, `Tin nhắn`) để không tràn ở `1024px`.
- **`BottomNav` & `Footer`:** Khi hiển thị `BottomNav` (`< 1024px` trừ `/auth/*` và `/listings/[id]`), `Footer` **bắt buộc có `pb-24 lg:pb-0`** để liên kết pháp lý không bao giờ bị thanh cố định che khuất. `BottomNav` giữ khung chiều cao ổn định tránh hydration jump.
- **`not-found.tsx`:** Không bọc thêm thẻ `<main>` bên trong `<main>` của `layout.tsx`.

---

## 6. Checklist Nghiệm thu Trước Khi Bàn giao (Pre-Delivery)

- [ ] 0 class Tailwind v4 không hợp lệ (`shadow-xs`, `shadow-2xs`, `bg-linear-*`, `w-4.5`, `animate-in` thiếu keyframes).
- [ ] 0 chữ nhỏ hơn `12px`; input mobile đạt `16px`; tương phản chữ đạt >= `4.5:1`.
- [ ] 0 emoji/unicode thay icon; 100% dùng `lucide-react` đồng bộ.
- [ ] 100% nút bấm icon-only và form field có `aria-label` / `<label htmlFor>`.
- [ ] `Modal` đạt chuẩn `role="dialog"`, focus trap, backdrop click; `Toast` có `aria-live`.
- [ ] Không lồng `<button>` trong `<Link>` hoặc `<main>` trong `<main>`.
- [ ] Mọi vùng chạm tương tác trên mobile đạt tối thiểu `44×44px`.
- [ ] Kiểm thử không lỗi tràn ngang và không che Footer tại `375px`, `768px`, `1024px`, `1440px`.
