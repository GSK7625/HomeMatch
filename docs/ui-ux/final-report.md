# Báo cáo Kiểm thử & Đánh giá Tổng thể Giao diện (Giai đoạn 7) — HomeMatch Frontend

**Ngày hoàn tất:** 08/12/2026  
**Nhánh Git hiện tại:** `dev` (chưa commit/merge các thay đổi cải tạo UI/UX trong working tree theo đúng nguyên tắc an toàn)  
**Skill & Chuẩn đối chiếu:** [`ui-ux-pro-max`](../../.agent/skills/ui-ux-pro-max/SKILL.md), [HomeMatch Design System MASTER.md](../../design-system/homematch/MASTER.md), [audit.md](./audit.md)  
**Môi trường kiểm thử cuối cùng:**
- **Frontend Docker Container (`homematch-frontend`):** Đã **rebuild trực tiếp từ working tree** (`docker compose build frontend && docker compose up -d frontend`, ảnh `ghcr.io/gsk7625/homematch/frontend:latest`), đang chạy **`healthy`** tại `http://localhost:3000` (Next.js `15.5.28` standalone).
- **Backend & Database:** ASP.NET Core `.NET 10` (`homematch-backend`, `http://localhost:5000`, `/health` trả `Healthy`) + PostgreSQL/PostGIS (`homematch-db` healthy).
- **Tài khoản mẫu đã kiểm thử thực tế (từ `IdentityDataSeeder.cs`):**
  - **Admin:** `admin@homematch.vn` / `Password123@`
  - **Landlord:** `landlord@homematch.vn` / `Password123@`
  - **Tenant:** `tenant@homematch.vn` / `Password123@`
  - **Guest:** Trình duyệt chưa đăng nhập.

---

## 1. Các thay đổi đã thực hiện

### 1.1 Tổng quan cải tạo kiến trúc & Design System (Giai đoạn 1–6)
1. **Thiết lập Design System chính thức (*Warm Architectural Editorial*):**
   - Khai báo đầy đủ bảng token màu, typography (`Be Vietnam Pro`, `Plus Jakarta Sans`, giữ `Dancing Script` cho chữ ký hợp đồng), shadows (`shadow-card`, `shadow-card-hover`, `shadow-popover`, `shadow-modal`) và keyframes (`hmFadeIn`, `hmZoomIn`, `hmSlideUp`) tương thích 100% Tailwind CSS `3.4.17` trong [`frontend/tailwind.config.ts`](../../frontend/tailwind.config.ts) và [`frontend/src/app/globals.css`](../../frontend/src/app/globals.css).
   - Xác lập tài liệu chuẩn tại [`design-system/homematch/MASTER.md`](../../design-system/homematch/MASTER.md) và 5 file ghi đè theo phân hệ (`auth.md`, `listings.md`, `dashboard.md`, `messages.md`, `settings.md`).
2. **Chuẩn hóa hệ thống UI Primitives (`frontend/src/components/`):**
   - Tạo mới và chuẩn hóa: `Input.tsx`, `Select.tsx`, `Checkbox.tsx`, `Dropdown.tsx`, `FeedbackStates.tsx`, `Sidebar.tsx`, `Table.tsx`, `map-styles.css`.
   - Chuẩn hóa `Button.tsx`, `Badge.tsx`, `Card.tsx`, `Modal.tsx` (`ConfirmDialog` chuẩn WCAG thay thế `window.confirm()`), `Toast.tsx`, `Navbar.tsx`, `Footer.tsx`, `BottomNav.tsx`, `ComparisonBar.tsx`.
3. **Tái cấu trúc các Mega-pages & Tối ưu nạp Leaflet:**
   - Phân tách logic & UI cho các trang lớn sang `frontend/src/features/`: `admin/`, `auth/`, `listings/`, `messaging/`, `settings/`, `viewings/`.
   - Tách `leaflet/dist/leaflet.css` và `map-styles.css` khỏi `layout.tsx` / `globals.css`, chuyển sang nạp động `next/dynamic(..., { ssr: false })` tại các component bản đồ.

### 1.2 Khắc phục toàn bộ lỗi & tồn đọng trong Giai đoạn 7 (phạm vi `frontend/`)

| # | Hạng mục | Vấn đề trước khi sửa | Giải pháp đã triển khai & Xác minh | File liên quan |
|---|---|---|---|---|
| 1 | **Bản đồ `MapLocationPickerModal`** | Vùng bản đồ sập chiều cao xuống `0px` (không hiện map) & footer tọa độ/nút tràn ngang modal | Gỡ `width: 100%; height: 100%;` khỏi `.leaflet-container`; đặt chiều cao `h-[240px] sm:h-[340px]` lên wrapper ngoài; bố cục lại footer Lat/Lng & nút bấm không tràn | [`map-styles.css`](../../frontend/src/components/map-styles.css), [`MapLocationPickerModal.tsx`](../../frontend/src/components/MapLocationPickerModal.tsx) |
| 2 | **Navbar Landlord ở `1024px`** | Menu 5 nhóm + Avatar `NH` tràn khỏi mép phải viewport `1024×768` (`1052px > 1024px`) | Ẩn subtitle ở `lg` (`hidden sm:inline lg:hidden xl:inline`), thu gọn padding/gap ở `lg`, bổ sung `Escape` handler đóng dropdown | [`Navbar.tsx`](../../frontend/src/components/Navbar.tsx) |
| 3 | **Shared `Select` & Filter `768px`** | `Select` bỏ qua `containerClassName` khi không có `label`/`error`/`hint`, gây co hẹp vỡ 4 dòng ở `/admin/dashboard` | Áp dụng `containerClassName` vào wrapper `selectEl` trong cả chế độ standalone | [`Select.tsx`](../../frontend/src/components/Select.tsx) |
| 4 | **`/messages` Mobile & Desktop** | `BottomNav` che một nửa ô nhập tin nhắn ở `375×812`; ở `1440×900` thanh nhập chạm mép dưới | Dùng `h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] flex-none overflow-hidden` cho mobile và `lg:h-[calc(100vh-248px)] lg:max-h-[700px]` cho desktop | [`messages/page.tsx`](../../frontend/src/app/messages/page.tsx) |
| 5 | **Bảng responsive (`Admin` & `Properties`)** | Bảng `AdminListingsTab` tràn cắt cột `Hành động` ở `1440`/`1024`/`768px` & card mobile thiếu nút `Mở tin`; bảng phòng `/landlord/properties` tràn ở `768px` | Đổi breakpoint bảng sang `hidden lg:block` / `lg:hidden` (768px dùng stacked card), thu gọn padding bảng, thêm nút `Mở tin` vào mobile card | [`AdminListingsTab.tsx`](../../frontend/src/features/admin/AdminListingsTab.tsx), [`landlord/properties/page.tsx`](../../frontend/src/app/landlord/properties/page.tsx) |
| 6 | **Semantic HTML, H1 & Phân quyền copy** | Lồng `<main>` ở `/legal/*`; thiếu `<h1>` ở guard `/landlord/dashboard`, `ListingsSuspenseFallback`, `notifications` guard; `/tenant/notifications` gắn cứng link `/tenant/dashboard`; `Failed to fetch` tiếng Anh thô; KPI `/tenant/dashboard` bị `truncate` ở `375px` | Đổi `<main>` → `<div>` ở `/legal/*`; bổ sung đủ `<h1>`; CTA `/tenant/notifications` điều hướng theo `role`; chuẩn hóa lỗi mạng trong `apiRequest`; bỏ `truncate` KPI; thay sạch 5 emoji (`👉`, `✓`, `✕`, `💡`) bằng `lucide-react` | `legal/[slug]/page.tsx`, `LandlordAnalyticsShell.tsx`, `listings/page.tsx`, `tenant/notifications/page.tsx`, `api-client.ts`, `tenant/dashboard/page.tsx`, `compare/page.tsx`, `DebtAgingSection.tsx`, `RevenueReportSection.tsx` |
| 7 | **Đồng bộ màu Pine Teal (100% Non-Semantic)** | Còn `301` class `blue-*` cũ (gồm cả hero banner `from-blue-700 ... to-indigo-900` ở `/tenant/dashboard` và các nút chính ở `properties`, `utilities`, `billing/*`) | Chuyển toàn bộ **301** class `blue-*` cũ trên **18 file** sang `primary-*` (Pine Teal `#0F766E` / `#115E59`), giữ lại đúng **14** class semantic Info (`Badge`, `billing-helpers`, `leasing-helpers`, `ViewingAppointmentCard`, `LandlordLeadsPanel`) | `landlord/properties/page.tsx`, `tenant/dashboard/page.tsx`, `landlord/utilities/page.tsx`, `billing/*`, `compare/page.tsx`, `tenant/favorites/page.tsx`, `tenant/viewed-listings/page.tsx`, `tenant/notifications/page.tsx`, `MapLocationPickerModal.tsx`, `payment-callback/page.tsx` |
| 8 | **Chuyển `<img>` → `next/image` & `remotePatterns`** | Còn `10` thẻ JSX `<img>` gây cảnh báo `@next/next/no-img-element` và thiếu `images.remotePatterns` trong `next.config.ts` | Thêm `images.remotePatterns` vào `next.config.ts`; chuyển **100% (10/10)** thẻ JSX `<img>` sang `<Image />` của `next/image` kèm chuẩn hóa đường dẫn tương đối (`normalizeSrc`) | `next.config.ts`, `ListingMedia.tsx`, `ListingCard.tsx`, `LandlordListingCard.tsx`, `AdminListingsTab.tsx`, `compare/page.tsx`, `tenant/dashboard/page.tsx`, `tenant/viewed-listings/page.tsx`, `SignaturePad.tsx`, `ContractA4Document.tsx` |
| 9 | **Loại bỏ 100% chữ `< 12px`** | Còn `188` vị trí `< 12px` trên web UI và `28` `print:text-[...px]` `< 12px` trong `ContractA4Document.tsx` | Nâng toàn bộ lên `text-xs` / `print:text-xs` (chỉnh `printZoom` để vẫn vừa khổ A4). Đạt **`0`** class `< 12px` trên toàn bộ `frontend/src/` | 16 file web UI + [`ContractA4Document.tsx`](../../frontend/src/features/leasing/ContractA4Document.tsx) |
| 10 | **Rebuild Docker Frontend Container** | Container `homematch-frontend` đang chạy ảnh registry cũ | Chạy `docker compose build frontend` & `docker compose up -d frontend` từ working tree mới nhất (`healthy` trên cổng `3000`) | Container `homematch-frontend` (`ghcr.io/gsk7625/homematch/frontend:latest`) |

---

## 2. Các chức năng đã kiểm tra

### 2.1 Kiểm tra toàn bộ 31 Routes + 404 + Redirect Wrappers

| Nhóm | Routes đã kiểm tra | Trạng thái HTTP / Hành vi | Số `<h1>` | Dữ liệu thật & Kết quả |
|---|---|---|---:|---|
| **Công khai & Tìm kiếm** | `/`, `/listings`, `/listings/[id]`, `/compare`, `/legal/quy-che-hoat-dong`, `/legal/chinh-sach-bao-mat`, `/legal/giai-quyet-tranh-chap`, `/nonexistent-404` | `200 OK` (`/nonexistent-404` trả `404` tiếng Việt) | 1 | 35 tỉnh/TP, 5 loại phòng, 19 tiện ích, 3 tin đăng thật (`#4 P105`, `#3 P302`, `#2 P201`), bản đồ Leaflet + tọa độ thật, ảnh tải qua `/_next/image` — **Đạt** |
| **Xác thực & Tài khoản** | `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/reset-password`, `/verify-email`, `/auth/reset-password?token=demo`, `/auth/verify-email?token=demo`, `/settings` | `200 OK` (redirect wrapper hoạt động đúng; `/settings` Guest redirect sang `/auth/login`) | 1 | Đăng nhập/xuất thật 3 tài khoản mẫu, báo lỗi 401 tiếng Việt khi sai mật khẩu, 3 tab `/settings` tải đủ dữ liệu — **Đạt** |
| **Luồng Người thuê (Tenant)** | `/tenant/dashboard` (+ `TenantBillingTab`), `/tenant/favorites`, `/tenant/viewed-listings`, `/tenant/viewings`, `/tenant/notifications`, `/tenant/contracts`, `/tenant/contracts/[id]` (`/1`), `/messages`, `/billing/payment-callback` | `200 OK` | 1 | Kiểm tra đủ 3 lịch hẹn xem, 7 thông báo, 1 hội thoại chat, toggle Yêu thích/So sánh, **xem hợp đồng thật `/tenant/contracts/1`** (`ContractA4Document`, `OtpSignPanel`, `SignaturePad`), hero banner Pine Teal mới — **Đạt** |
| **Luồng Chủ nhà (Landlord)** | `/landlord/dashboard`, `/landlord/reports`, `/landlord/properties`, `/landlord/listings`, `/landlord/viewings`, `/landlord/contracts`, `/landlord/contracts/[id]` (`/1`), `/landlord/utilities` | `200 OK` (`/` redirect về `/landlord/dashboard`) | 1 | `Nhà trọ Giải Phóng 55`, 3 phòng, 3 tin đăng, cấu hình điện/nước, **tạo/gửi ký/gửi OTP/hủy/xóa hợp đồng thật `/landlord/contracts/1`** qua `ConfirmDialog`, `MapLocationPickerModal` — **Đạt** |
| **Luồng Quản trị (Admin)** | `/admin/dashboard` (đủ 4 tab: Duyệt tin, Tài khoản, Báo cáo vi phạm, Danh mục) | `200 OK` | 1 | Kiểm tra 3 người dùng, 3 tin đăng, 24 danh mục, **xử lý báo cáo vi phạm thật `#1` (`DISMISSED -> 200 OK`)** và **phê duyệt tin `#4` (`PUBLISHED -> 200 OK`)** — **Đạt** |

### 2.2 Kiểm thử End-to-End (E2E) các luồng nghiệp vụ bổ sung trên Container Docker mới (`http://localhost:3000`)

1. **E2E Hợp đồng điện tử & SMTP OTP (`/landlord/contracts/[id]` & `/tenant/contracts/[id]`):**
   - Landlord tạo hợp đồng nháp thật `HD-20261208-FCAF17` (`id: 1`, Phòng `P105`, Khách thuê `Trần Bình An`) → **`POST /api/v1/leasing/contracts` trả `201 Created`**.
   - Bấm `"Gửi Ký Hợp Đồng (72h)"` → chuyển trạng thái `Chờ ký OTP`.
   - Kiểm tra `ContractA4Document` (Zoom `90%–110%`, nút In/PDF) và `SignaturePad` (chế độ `"Theo tên"` tạo ảnh chữ ký base64 qua `next/image` `283.7×76`, `naturalWidth > 0`).
   - Bấm `"Gửi mã OTP"` → **`POST /api/v1/leasing/contracts/1/request-otp` trả `204 No Content`**, toast `"Đã gửi mã OTP 6 số tới l***@homematch.vn"` và đồng hồ đếm ngược `05:00` hoạt động đúng (SMTP `smtp.gmail.com:587` đã cấu hình trong backend container).
   - Tenant đăng nhập, mở `/tenant/contracts/1` kiểm tra giao diện xem hợp đồng, bảng biểu phí, `OtpSignPanel`, `SignaturePad` và sổ cái cọc — hiển thị chuẩn xác.
   - Dọn sạch hợp đồng test: Landlord hủy hợp đồng (`/landlord/contracts/1` → `Đã hủy`) rồi bấm Xóa mở **`ConfirmDialog`** (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`) → **`DELETE /api/v1/leasing/contracts/1` trả `204 No Content`**, danh sách hợp đồng trở về sạch ban đầu.
2. **E2E Báo cáo vi phạm & Admin xử lý (`ViolationReports`):**
   - Tenant mở `/listings/2`, gửi báo cáo vi phạm thật → **`POST /api/v1/reports` trả `201 Created`** (`id: 1`, `PENDING`).
   - Admin vào Tab `Báo cáo vi phạm` trên `/admin/dashboard` kiểm tra hiển thị trên desktop `1440×900` và mobile card `375×812` (`0` tràn ngang), mở modal `"Xử lý báo cáo vi phạm #1"`, chọn `"Bác bỏ báo cáo"` (`DISMISSED`) và lưu → **`POST /api/v1/admin/reports/1/resolve` trả `200 OK`**, tin `#2` giữ nguyên trạng thái công khai.
3. **E2E Upload ảnh thật lên Cloudflare R2 (`/landlord/listings`):**
   - Đã kiểm thử upload file ảnh PNG thật (`test-r2-room.png`) trên tin `#4`: khi tin đang `PUBLISHED`, backend chặn đúng quy tắc với **`409 Conflict`** (`"Ẩn hoặc rút tin trước khi sửa nội dung và ảnh."`); sau khi ẩn tin `#4` và upload lại, **`POST /api/v1/listings/4/images/uploads` trả về `500 Internal Server Error` từ phía backend** (lỗi xử lý R2 của server backend mặc dù biến `R2__*` đã đặt trong container). Sau kiểm thử đã đưa tin `#4` về `PUBLISHED` qua Admin phê duyệt và xác minh `/listings` hiển thị đủ 3 tin gốc.
4. **Kiểm tra Payment Callback UI (`/billing/payment-callback`):**
   - Kiểm tra trực tiếp giao diện với `vnp_ResponseCode=00` (thiếu `vnp_SecureHash` → hiển thị rõ `"Chữ ký xác thực từ VNPay không hợp lệ"`, mã giao dịch & số tiền `4.500.000 đ`) và `vnp_ResponseCode=24` (`"Giao dịch thanh toán không thành công hoặc đã bị hủy"`).

### 2.3 Ma trận phân quyền, Responsive & Design System
- **Phân quyền (`RoleGuard`):** Kiểm tra chéo 4 vai trò (Guest, Tenant, Landlord, Admin) đều chặn truy cập trái phép hoặc redirect đúng dashboard vai trò, không lộ dữ liệu nội bộ.
- **Responsive (`375×812`, `768×1024`, `1024×768`, `1440×900`):** `0` tràn ngang ở tất cả màn hình kiểm tra; `BottomNav` không che `Footer` (`716 < 755` tại `375×812`) và không che thanh nhập `/messages` (`741 <= 755`).
- **Console & Network:** `0` `console.error`, `0` `pageerror`, `0` broken `<img>`/`next/image`, `0` API lỗi ngoài các trường hợp test chủ đích (`401` sai mật khẩu, `404` trang 404, `409` upload tin đang public) và lỗi `500` R2 upload phía backend đã ghi nhận ở mục 2.2 & mục 5.

---

## 3. Kết quả Build và Test

| Công cụ / Lệnh kiểm thử | Phạm vi | Kết quả | Ghi chú thực tế |
|---|---|---|---|
| `cd frontend; npm run lint` | ESLint toàn bộ `frontend/src` | **Passed (`exit 0`)** | `0` error; **`0` cảnh báo `@next/next/no-img-element`**; chỉ còn 10 warning `react-hooks/exhaustive-deps` / unused vars cũ ở `signalr-client.ts`, `api-client.ts` |
| `cd frontend; npx tsc --noEmit` | TypeScript strict check | **Passed (`exit 0`)** | `0` lỗi kiểu |
| `cd frontend; npm run build` | Production build Next.js `15.5.28` | **Passed (`exit 0`)** | Biên dịch trong `20.8s`; đủ **31 routes** (`27` static `○`, `4` dynamic `ƒ`); `First Load JS shared = 103 kB` |
| `cd frontend; node tests/frontend-bugs.cjs` | Unit/Regression assertions | **Passed (`exit 0`)** | 6/6 nhóm assertions PASS |
| `docker compose build frontend && docker compose up -d frontend` | Đóng gói & chạy container Docker `homematch-frontend` | **Passed (`exit 0`)** | Container `Up (healthy)` trên `127.0.0.1:3000->3000/tcp` |
| `node frontend/tests/http-routes.cjs` | Smoke test HTTP/SSR trên container Docker `http://localhost:3000` | **Passed (`exit 0`)** | Pass tìm kiếm, 404 tiếng Việt, trang `/legal/*`, SSR guard |
| Quét tĩnh Python Design System | Toàn bộ `frontend/src/**/*.{ts,tsx,css}` | **Passed** | `jsx_img: 0`, `sub_12px: 0`, `tw4_invalid: 0`, `emoji_icons: 0`, `text_slate_400: 0`, `nested_main: 0`, non-semantic `blue-*: 0` (còn `14` semantic Info tokens hợp chuẩn) |

---

## 4. Những cải thiện về UI/UX và Hiệu năng

### 4.1 Bảng tổng hợp trước & sau toàn đợt (`audit.md` GĐ1 → GĐ7)

| Hạng mục | Trước cải tạo (`audit.md` — GĐ1) | Sau hoàn tất & kiểm thử (GĐ7) |
|---|---|---|
| **Màu sắc & Nhận diện** | Dùng tràn lan `blue-600`, gradient tím/xanh rời rạc, `slate-400` độ tương phản thấp | Hệ màu **Warm Architectural Editorial** (`#FAF9F6`, Pine Teal `#0F766E`, Terracotta `#C2410C`); **0** `text-slate-400`; **0** `blue-*` ngoài semantic Info (`14` token Info chuẩn WCAG) |
| **Typography Tiếng Việt** | Không nạp UI font; **481 chỗ** chữ `9px–11px` | Nạp `Be Vietnam Pro` + `Plus Jakarta Sans` (`latin`, `vietnamese`), `tabular-nums` cho số liệu; **`0` chữ `< 12px`** trên toàn bộ mã nguồn |
| **Tailwind CSS & Icons** | **179** `shadow-xs`/`shadow-2xs`, **5** `bg-linear-*`, **21** `animate-in`, **13** emoji/unicode | **`0`** class Tailwind v4 lỗi; **`0`** emoji/unicode (100% `lucide-react`) |
| **Hình ảnh & Bản đồ** | **0** `next/image`; `leaflet.css` nạp trùng ở root layout & CSS toàn cục; `MapLocationPickerModal` bị sập height `0px` | **100%** JSX image dùng `next/image` (`formats: avif/webp` + `remotePatterns`); Leaflet lazy-load bằng `next/dynamic`; `MapLocationPickerModal` hiển thị đầy đủ và vừa khung |
| **Semantic, A11y & Responsive** | Lồng `<main>`, lồng `<button>` trong `<Link>`, `window.confirm()`, Navbar `1024px` tràn, `/messages` `375px` bị che ô chat, bảng admin/properties tràn `768px` | `1` `<main>`, mỗi trang `1` `<h1>`, `ConfirmDialog` WCAG, `0` tràn ngang trên cả 4 viewport `375/768/1024/1440px`, `BottomNav` không che `Footer` & không che ô chat |
| **Triển khai Container** | Container `homematch-frontend` chạy bản cũ từ registry | Container `homematch-frontend` đã được rebuild trực tiếp từ working tree mới và chạy `healthy` |

### 4.2 So sánh ảnh giao diện Trước và Sau cải tạo (`docs/ui-ux/screenshots/`)

| Màn hình & Ngữ cảnh | Ảnh Trước | Ảnh Sau | Điểm cải thiện quan sát trực tiếp |
|---|---|---|---|
| **Trang chủ (`1440×900`)** | [`01-home-desktop-1440.png`](./screenshots/01-home-desktop-1440.png) | [`phase7-home-1440.png`](./screenshots/phase7-home-1440.png) | Chuyển sang nền giấy ấm `#FAF9F6`, hero Pine Teal đậm + CTA Terracotta nổi bật, container `max-w-7xl` cân khớp Navbar–Main |
| **Trang chủ Mobile (`375×812`)** | [`02-home-mobile-375.png`](./screenshots/02-home-mobile-375.png) | [`phase7-home-375.png`](./screenshots/phase7-home-375.png) | Xóa triệt để lỗi **2 mũi tên chồng nhau** trong `<select>`, nút CTA `>= 44px`, `BottomNav` active Pine Teal |
| **Sàn tìm phòng (`1440×900`)** | [`03-listings-desktop-1440.png`](./screenshots/03-listings-desktop-1440.png) | [`phase5-listings-after-1440.png`](./screenshots/phase5-listings-after-1440.png) | Thay thông báo `"Failed to fetch"` bằng giao diện sạch, bản đồ Leaflet Google Maps tile sắc nét & sidebar lọc thống nhất |
| **Đăng nhập (`1440×900`)** | [`05-auth-login-desktop-1440.png`](./screenshots/05-auth-login-desktop-1440.png) | [`phase5-auth-after-login-1440.png`](./screenshots/phase5-auth-after-login-1440.png) | Nâng cấp thành **Split Layout 2 cột** (cột trái `#134E4A` 3 trụ cột tin cậy, cột phải form chuẩn Tab order & nhãn rõ ràng) |
| **Tenant Dashboard (`375×812`)** | *(Hero `from-blue-700`, KPI cắt chữ)* | [`phase7-e2e-tenant-dashboard-teal.png`](./screenshots/phase7-e2e-tenant-dashboard-teal.png) | Hero banner Pine Teal đồng bộ thương hiệu, 4 KPI hiển thị đủ chữ, ảnh phòng tối ưu qua `/_next/image` |
| **Landlord Dashboard (`1024×768` & Mobile)** | *(Navbar tràn `1052px`, nút `blue-600`)* | [`phase7-landlord-dashboard-1024.png`](./screenshots/phase7-landlord-dashboard-1024.png), [`phase7-e2e-landlord-dashboard-teal.png`](./screenshots/phase7-e2e-landlord-dashboard-teal.png) | Navbar 5 nhóm vừa khít `1024px`, toàn bộ nút chuyển sang Pine Teal |
| **Map Picker Modal (`1440×900`)** | *(Bản đồ `0px`, footer tràn)* | [`phase7-map-picker-modal-1440.png`](./screenshots/phase7-map-picker-modal-1440.png) | Bản đồ Leaflet cao `339px` rõ nét với ghim Pine Teal và footer tọa độ gọn gàng |
| **Hợp đồng điện tử E2E (`Landlord` & `Tenant`)** | *(Chưa kiểm thử được do 0 hợp đồng)* | [`phase7-e2e-landlord-contract.png`](./screenshots/phase7-e2e-landlord-contract.png), [`phase7-e2e-tenant-contract.png`](./screenshots/phase7-e2e-tenant-contract.png) | Kiểm chứng đầy đủ phòng ký hợp đồng A4, `SignaturePad` (`next/image`), OTP 6 ô & 5 bước trạng thái |
| **Admin Dashboard & Báo cáo vi phạm E2E** | [`phase5-admin-before-1440.png`](./screenshots/phase5-admin-before-1440.png) | [`phase7-admin-dashboard-1440.png`](./screenshots/phase7-admin-dashboard-1440.png), [`phase7-e2e-admin-report-modal.png`](./screenshots/phase7-e2e-admin-report-modal.png) | Bảng duyệt tin vừa khít `1440`/`1024px`, `768px` dùng card; luồng xử lý báo cáo vi phạm thật chạy mượt |
| **Tin nhắn Mobile (`375×812`)** | [`phase5-messages-before-375.png`](./screenshots/phase5-messages-before-375.png) | [`phase7-messages-375.png`](./screenshots/phase7-messages-375.png) | Thanh nhập tin & gợi ý hiển thị hoàn chỉnh phía trên `BottomNav` |

---

## 5. Vấn đề chưa giải quyết hoặc chưa thể kiểm chứng

1. **Upload ảnh lên Cloudflare R2 trả `500 Internal Server Error` từ Backend:**
   - Khi kiểm thử E2E upload file `test-r2-room.png` lên tin `#4` (sau khi đã ẩn tin để tránh `409 Conflict`), endpoint `POST http://localhost:5000/api/v1/listings/4/images/uploads` trả về `500`. Cần kiểm tra cấu hình/credentials hoặc log xử lý `S3/R2` phía `backend/` (nằm ngoài phạm vi chỉnh sửa frontend).
2. **Xác thực OTP ký hợp đồng 2 bên & Phát sinh hóa đơn / Thanh toán VNPay Sandbox Live:**
   - `POST /api/v1/leasing/contracts/1/request-otp` đã gọi thành công (`204 No Content`), nhưng tài khoản mẫu `@homematch.vn` là địa chỉ giả định không có hộp thư thật để nhận mã OTP 6 số, nên chưa thể hoàn tất bước nhập OTP kích hoạt hợp đồng sang `ACTIVE` để phát hành hóa đơn thật và kiểm thử `InvoiceDetailModal` với bản ghi thật.
   - Ngoài ra, biến môi trường `VNPay__TmnCode` và `VNPay__HashSecret` trong container `homematch-backend` hiện đang để trống (`[EMPTY]`), nên chưa thể kiểm chứng chuyển hướng sang cổng thanh toán VNPay sandbox live end-to-end (chỉ kiểm chứng được giao diện `/billing/payment-callback` xử lý mã trả về và kiểm tra chữ ký).
3. **Các ghi nhận kỹ thuật nhỏ không gây lỗi chức năng:**
   - `ListingsInteractiveMap.tsx:69` giữ 1 chuỗi HTML `<img>` thuần bên trong `bindPopup()` của Leaflet DOM vì Leaflet nhận raw HTML string chứ không phải JSX React.
   - `ConfirmDialog` trong `Modal.tsx` khi mở ở luồng xóa hợp đồng có `aria-labelledby` đúng chuẩn, còn `aria-describedby` đang để trống (`null`) do truyền nội dung qua `children` thay vì prop `description`.
   - Nút `"Hủy hợp đồng này"` trong `ContractSigningRoom.tsx` dùng form nhập lý do inline (`Đóng` / `Xác nhận`) chứ không dùng `ConfirmDialog` (vì cần nhập lý do hủy bắt buộc).
   - Ở `768×1024` trên `/admin/dashboard`, `<Select>` `"Kỳ: Toàn thời gian"` nằm gọn trong viền (`40px`) nhưng chữ xuống 2 dòng (`Kỳ: Toàn thời` / `gian`) do bề rộng `sm:w-48`.
   - Tin nhắn Realtime SignalR 2 trình duyệt đồng thời (Tenant ↔ Landlord gửi/nhận tức thời cùng lúc) chưa kiểm thử chéo 2 phiên song song.
