# Báo cáo Khảo sát & Đánh giá UI/UX Hiện tại — HomeMatch Frontend (Giai đoạn 1)

**Ngày khảo sát:** 08/12/2026  
**Nhánh Git thực hiện:** `feature/frontend-ui-ux-audit` (tách từ `dev` tại commit `6457283`)  
**Skill áp dụng:** `ui-ux-pro-max` (`.agent/skills/ui-ux-pro-max/SKILL.md` & `scripts/search.py`)  
**Phạm vi:** Chỉ khảo sát, đo kiểm mã nguồn, chạy kiểm tra thực tế trên trình duyệt, chụp ảnh hiện trạng (`./screenshots/`) và lập báo cáo. **Không chỉnh sửa bất kỳ mã nguồn ứng dụng nào trong `frontend/` hoặc `backend/`.**

---

## 1. Thông tin khảo sát & Trạng thái Git

### 1.1 Trạng thái Git tại thời điểm khảo sát
- **Nhánh gốc:** `dev` (đồng bộ với `origin/dev` tại commit `6457283 Merge pull request #88 from GSK7625/feature/devops-cicd-upgrade`).
- **Nhánh làm việc riêng cho phiên khảo sát:** `feature/frontend-ui-ux-audit`.
- **Thay đổi tồn đọng sẵn trong working tree trước phiên (được giữ nguyên):**
  - Đã sửa (`modified`): `AGENTS.md`, `README.md`, và 16 file tài liệu trong `docs/` (`docs/api/*`, `docs/architecture/*`, `docs/database/*`, `docs/guides/*`, `docs/identity/*`).
  - Chưa theo dõi (`untracked`): `.agent/` (chứa skill `ui-ux-pro-max`).
- **Xác nhận an toàn mã nguồn:** `git diff --stat -- frontend/ backend/` hoàn toàn trống trong suốt Giai đoạn 1.

### 1.2 Môi trường kiểm thử trình duyệt thực tế
- **Frontend Server:** Next.js `15.5.28` (`npm run dev` tại `http://localhost:3000`) — phản hồi `200 OK` cho các trang công khai và `404` chuẩn cho route không tồn tại.
- **Backend API (`http://localhost:5000`):** Tại thời điểm chụp ảnh khảo sát, service backend chưa chạy (`net::ERR_CONNECTION_REFUSED`). Điều này giúp quan sát trực tiếp **trạng thái rỗng (empty state)**, **trạng thái lỗi (error state)** và **trạng thái chưa đăng nhập (auth-guard)** của giao diện hiện tại.

---

## 2. Chuẩn đối chiếu từ Skill `ui-ux-pro-max`

Đã chạy script `python .agent/skills/ui-ux-pro-max/scripts/search.py` trên các truy vấn:
- `--design-system` cho `"real estate rental housing marketplace property management dashboard"` (`-p "HomeMatch"`)
- `--domain ux`, `--domain web`, `--stack nextjs`, `--stack html-tailwind`

### Tóm tắt khuyến nghị chuẩn cho HomeMatch

| Hạng mục | Chuẩn khuyến nghị từ `ui-ux-pro-max` | Thực trạng hiện tại của HomeMatch | Đánh giá sơ bộ |
|---|---|---|---|
| **Pattern sản phẩm** | **Marketplace / Directory:** Hero tập trung Search bar CTA, Categories rõ ràng, Featured Listings, Map hover pins, Trust/Safety, Host CTA | Đã có đủ 5 khối trên `/` và bản đồ pin trên `/listings` | Tốt về cấu trúc khung |
| **Hệ màu (Color Strategy)** | **Trust Teal + Professional Blue:** Primary `#0F766E`, Secondary `#14B8A6`, CTA `#0369A1`, Background `#F0FDFA`, Text `#134E4A` | Dùng `blue-600` (`#2563EB`) + `slate-950/900/50`, không có token semantic trong `tailwind.config.ts` | An toàn nhưng phổ thông, thiếu token nhất quán |
| **Typography** | Có phân cặp font rõ ràng (Display + Body), ưu tiên variable font qua `next/font/google`, tương phản thân chữ tối thiểu `4.5:1` | Không load font UI nào trong `layout.tsx` (chỉ load `Dancing_Script` cho chữ ký hợp đồng); dùng system font; 481 chỗ micro-text `9px–11px` | **Chưa đạt** (thiếu bản sắc & khó đọc) |
| **Icons & Visual** | 100% SVG icon thống nhất (Lucide/Heroicons), **không dùng emoji/ký tự unicode thay icon** | Chủ yếu dùng `lucide-react`, nhưng còn lẫn **13 vị trí emoji/ký tự unicode** (`👉`, `✍️`, `💡`, `★`, `✕`, `✓`, `○`, `▶`) | Cần dọn sạch |
| **Tương tác & Focus** | Mọi phần tử bấm có `cursor-pointer`, hover không giật layout, `focus-visible` rõ cho bàn phím, `prefers-reduced-motion` | Chỉ có **1 chỗ** dùng `focus-visible:`; **0 chỗ** xử lý `prefers-reduced-motion`; nhiều icon button thiếu `aria-label` | **Yếu về Accessibility** |
| **Responsive & Layout** | Chuẩn `375px / 768px / 1024px / 1440px`, thống nhất `max-w-7xl`, không bị che bởi thanh điều hướng cố định, không tràn ngang | Không tràn ngang ở 375/768/1440px, nhưng **lệch `max-w` giữa Navbar và trang**, **`BottomNav` che mất liên kết pháp lý dưới `Footer`** ở 375px & 768px | Cần sửa |
| **Next.js & Tailwind** | Dùng `next/image` + `remotePatterns`, giảm `"use client"`, dùng Tailwind hợp lệ với phiên bản đang cài | **0 lượt dùng `next/image`**, **96.8% trang là `"use client"`**, **179 class `shadow-xs`/`shadow-2xs`** + **5 `bg-linear-to-b`** + **21 `animate-in`** không hoạt động trên Tailwind `3.4.17` | **Vấn đề kỹ thuật nghiêm trọng** |

---

## 3. Phân tích Framework, Thư viện UI & Cấu trúc Frontend

### 3.1 Tech Stack (`frontend/package.json`)
- **Framework:** Next.js `^15.1.0` (chạy thực tế `15.5.28`), App Router, cấu hình `output: "standalone"`, `reactStrictMode: true`.
- **UI Runtime:** React `^19.0.0`, React DOM `^19.0.0`, TypeScript `^5.7.2`.
- **Styling:** Tailwind CSS `^3.4.17`, PostCSS `^8.4.49`, Autoprefixer `^10.4.20`, `clsx ^2.1.1`, `tailwind-merge ^2.5.5`.
  - **Không sử dụng UI Kit bên thứ ba** (không có shadcn/ui, Radix UI, Headless UI, MUI, Ant Design).
  - **Không cài plugin Tailwind** (`plugins: []` trong `frontend/tailwind.config.ts` — thiếu `tailwindcss-animate` và `@tailwindcss/forms`).
- **Iconography:** `lucide-react ^1.61.0`.
- **Bản đồ:** `leaflet ^1.9.4` + `@types/leaflet ^1.9.22` (tự build clustering tại `src/features/listings/map-clustering.ts`, dùng Google Maps tile URL `mt{s}.google.com`).
- **Tích hợp Realtime:** SignalR client tự viết bằng WebSocket thuần (`src/features/messaging/signalr-client.ts`).

### 3.2 Cấu hình lõi & Layout gốc
1. `frontend/tailwind.config.ts`: Chỉ mở rộng `screens.xs = "420px"` và `colors.primary` (5 sắc độ `50, 100, 500, 600, 700` — gần như không được tham chiếu trong code vì code hardcode `blue-600`, `slate-*`). Không định nghĩa semantic colors, font family, spacing hay shadows.
2. `frontend/next.config.ts`: Chỉ khai báo `rewrites()` chuyển `/api/backend/:path*` và `/api/v1/:path*` tới `http://localhost:5000`. **Thiếu hoàn toàn cấu hình `images.remotePatterns`** (ví dụ cho Cloudflare R2 domain `NEXT_PUBLIC_MEDIA_URL`).
3. `frontend/src/app/globals.css` (414 dòng):
   - Dòng 1 import `@import "leaflet/dist/leaflet.css";` trực tiếp ở stylesheet toàn cục.
   - Đặt `html, body { overflow-x: clip; }` (dễ che khuất lỗi tràn ngang thay vì xử lý tận gốc).
   - 350+ dòng CSS custom cho Leaflet marker/popup (`hm-price-pin`, `hm-cluster-pin`, `hm-map-popup-card`) và chế độ in hợp đồng A4 (`@page`, `@media print`, `.contract-a4-sheet`).
4. `frontend/src/app/layout.tsx` (61 dòng):
   - Chỉ tải font `Dancing_Script` (`--font-signature`), **không tải bất kỳ font sans-serif UI nào**.
   - Import trùng `"leaflet/dist/leaflet.css"` lần 2 ngay trong root layout.
   - Cây provider: `AuthProvider` → `FavoritesProvider` → `ToastProvider`, bao quanh `<Navbar />`, `<main>`, `<ComparisonBar />`, `<Footer />`, `<BottomNav />`.

---

## 4. Kiểm kê toàn bộ Trang, Route, Layout, Component & Chức năng hiện có

### 4.1 Toàn bộ Trang & Route (`frontend/src/app/`)

Tổng cộng có **31 file `page.tsx`** + **`layout.tsx`** + **`not-found.tsx`**. Trong đó **30/31 trang (`96.8%`) gắn `"use client"`**, chỉ duy nhất `/legal/[slug]` là Server Component.

| # | Route URL | File nguồn (`frontend/src/app/...`) | Số dòng | Rendering | Vai trò | Chức năng chính |
|---|---|---|---|---|---|---|
| 1 | `/` | `page.tsx` | 576 | Client | Guest / Tenant | Trang chủ: Hero tìm kiếm theo tab & tỉnh, số liệu niềm tin, 3 cam kết, 6 tin mới nhất, máy tính ROI cho chủ nhà, đánh giá khách hàng (tự redirect Landlord về `/landlord/dashboard`). |
| 2 | `/listings` | `listings/page.tsx` | 1.075 | Client | Public | Sàn tìm phòng: tìm từ khóa, lọc nhanh, sidebar/drawer bộ lọc (loại BĐS, tỉnh/phường, số người, loại phòng, giá, diện tích, tiện ích), GPS gần tôi, Grid/List/Map view (`ListingsInteractiveMap`). |
| 3 | `/listings/[id]` | `listings/[id]/page.tsx` | 1.327 | Client | Public / Preview | Chi tiết tin đăng: gallery ảnh/video (`ListingMedia`), thông số phòng, giá điện nước, tiện ích, bản đồ (`MapLocationViewer`), lưu yêu thích, so sánh, đặt lịch xem (modal), báo cáo vi phạm (modal), thanh CTA cố định trên mobile. |
| 4 | `/compare` | `compare/page.tsx` | 362 | Client | Authenticated | So sánh tối đa 3 phòng theo hàng ngang (bảng đối chiếu giá, cọc, diện tích, điện nước, tiện ích). |
| 5 | `/legal/[slug]` | `legal/[slug]/page.tsx` | 44 | **Server (RSC)** | Public | Hiển thị 3 trang quy định dự thảo (`quy-che-hoat-dong`, `chinh-sach-bao-mat`, `giai-quyet-tranh-chap`). |
| 6 | `/auth/login` | `auth/login/page.tsx` | 304 | Client | Guest | Đăng nhập email/mật khẩu, ghi nhớ email, hiện/ẩn mật khẩu, banner hết phiên, gửi lại email kích hoạt. |
| 7 | `/auth/register` | `auth/register/page.tsx` | 355 | Client | Guest | Đăng ký tài khoản (Người thuê / Chủ nhà), validate mật khẩu, xác nhận gửi email kích hoạt. |
| 8 | `/auth/forgot-password` | `auth/forgot-password/page.tsx` | 188 | Client | Guest | Yêu cầu gửi email đặt lại mật khẩu. |
| 9 | `/auth/reset-password` | `auth/reset-password/page.tsx` | 24 | Client | Public | Route redirect wrapper → `/reset-password` (giữ nguyên query string). |
| 10 | `/reset-password` | `reset-password/page.tsx` | 274 | Client | Public | Đặt lại mật khẩu mới từ link/token trong email. |
| 11 | `/auth/verify-email` | `auth/verify-email/page.tsx` | 24 | Client | Public | Route redirect wrapper → `/verify-email` (giữ nguyên query string). |
| 12 | `/verify-email` | `verify-email/page.tsx` | 250 | Client | Public | Xác thực email qua token hoặc nhập OTP/email gửi lại mã. |
| 13 | `/settings` | `settings/page.tsx` | 633 | Client | Authenticated | Cài đặt tài khoản: cập nhật hồ sơ, đổi mật khẩu, xem thông tin định danh/vai trò. |
| 14 | `/messages` | `messages/page.tsx` | 973 | Client | Tenant / Landlord | Hộp thư chat trực tiếp 2 cột qua SignalR (`ChatRealtimeClient`), tự lưu nháp, báo đang nhập, đính kèm ngữ cảnh tin đăng. |
| 15 | `/billing/payment-callback` | `billing/payment-callback/page.tsx` | 314 | Client | Tenant | Xử lý kết quả thanh toán VNPay trả về, hiển thị trạng thái giao dịch & nút quay lại hóa đơn. |
| 16 | `/tenant/dashboard` | `tenant/dashboard/page.tsx` | 893 | Client | Tenant | Dashboard người thuê: tổng quan lịch hẹn, hợp đồng hiện tại, tab hóa đơn & thanh toán VNPay (`TenantBillingTab`). |
| 17 | `/tenant/favorites` | `tenant/favorites/page.tsx` | 141 | Client | Tenant | Danh sách các phòng đã lưu yêu thích. |
| 18 | `/tenant/viewed-listings` | `tenant/viewed-listings/page.tsx` | 246 | Client | Tenant | Lịch sử các tin đăng đã xem gần đây. |
| 19 | `/tenant/viewings` | `tenant/viewings/page.tsx` | 742 | Client | Tenant | Quản lý lịch hẹn xem phòng (trực tiếp & trực tuyến), đổi lịch, hủy lịch. |
| 20 | `/tenant/notifications` | `tenant/notifications/page.tsx` | 390 | Client | Authenticated | Trung tâm thông báo đầy đủ, lọc theo trạng thái đọc, đánh dấu đã đọc. |
| 21 | `/tenant/contracts` | `tenant/contracts/page.tsx` | 173 | Client | Tenant | Danh sách hợp đồng thuê phòng của khách thuê. |
| 22 | `/tenant/contracts/[id]` | `tenant/contracts/[id]/page.tsx` | 11 | Client | Tenant | Phòng xem & ký hợp đồng điện tử (`ContractSigningRoom` role `TENANT`). |
| 23 | `/landlord/dashboard` | `landlord/dashboard/page.tsx` | 61 | Client | Landlord | Tổng quan vận hành chủ nhà (`LandlordAnalyticsShell` + `DashboardOverviewSection` + `MarketingAndViewingsSection`). |
| 24 | `/landlord/reports` | `landlord/reports/page.tsx` | 59 | Client | Landlord | Báo cáo doanh thu, tuổi nợ và tiền cọc (`RevenueReportSection`, `DebtAgingSection`, `DepositTrackingSection`). |
| 25 | `/landlord/properties` | `landlord/properties/page.tsx` | 1.880 | Client | Landlord | Quản lý tòa nhà/nhà trọ, chọn vị trí bản đồ (`MapLocationPickerModal`), quản lý phòng, đơn giá điện nước, tiện ích. |
| 26 | `/landlord/listings` | `landlord/listings/page.tsx` | 1.220 | Client | Landlord | Quản lý tin đăng của chủ nhà: tạo/sửa tin, upload ảnh/video (`ListingMediaUploader`), gửi duyệt, xem trước. |
| 27 | `/landlord/viewings` | `landlord/viewings/page.tsx` | 748 | Client | Landlord | Quản lý lịch hẹn xem phòng từ khách thuê: xác nhận, từ chối, đánh dấu hoàn thành, ghi chú link xem online. |
| 28 | `/landlord/contracts` | `landlord/contracts/page.tsx` | 728 | Client | Landlord | Quản lý hợp đồng, tạo mới từ lead (`LandlordLeadsPanel`, `CreateContractModal`), sửa bản nháp, gia hạn/thanh lý/xóa. |
| 29 | `/landlord/contracts/[id]` | `landlord/contracts/[id]/page.tsx` | 11 | Client | Landlord | Phòng xem, ký tay (`SignaturePad`) & xác thực OTP hợp đồng (`ContractSigningRoom` role `LANDLORD`). |
| 30 | `/landlord/utilities` | `landlord/utilities/page.tsx` | 1.892 | Client | Landlord | Ghi chỉ số điện nước theo kỳ, phát hành hóa đơn hàng loạt, theo dõi công nợ & thanh toán (`InvoiceDetailModal`). |
| 31 | `/admin/dashboard` | `admin/dashboard/page.tsx` | 2.018 | Client | Admin | Bảng điều khiển quản trị viên: kiểm duyệt tin đăng, xử lý báo cáo vi phạm, quản lý người dùng & thống kê hệ thống. |
| — | *(Global Layout)* | `layout.tsx` | 61 | Server | All | Layout gốc chứa Providers, `Navbar`, `main`, `ComparisonBar`, `Footer`, `BottomNav`. |
| — | *(404 Fallback)* | `not-found.tsx` | 12 | Server | All | Trang lỗi 404 tùy chỉnh (lưu ý: lồng `<main>` bên trong `<main>` của `layout.tsx`). |

> **Nhận xét cấu trúc trang:** Có tới **6 "mega-pages" trên 1.000 dòng** (`admin/dashboard` 2.018 dòng, `landlord/utilities` 1.892 dòng, `landlord/properties` 1.880 dòng, `listings/[id]` 1.327 dòng, `landlord/listings` 1.220 dòng, `listings` 1.075 dòng), gây khó khăn lớn cho việc bảo trì UI đồng bộ và tối ưu bundle JS.

### 4.2 Danh sách Shared Components (`frontend/src/components/` — 14 components)

| Component | Số dòng | Mục đích | Mức độ sử dụng & ghi chú |
|---|---|---|---|
| `Navbar.tsx` | 924 | Thanh điều hướng trên cùng theo 4 vai trò (Guest/Tenant/Landlord/Admin), dropdown thông báo realtime SignalR, dropdown tài khoản, mobile drawer | Dùng toàn cục; **quá lớn (924 dòng)**, gộp cả business logic SignalR & UI |
| `Footer.tsx` | 168 | Footer 4 trust badge + 4 cột liên kết + 3 link pháp lý | Dùng toàn cục; bị `BottomNav` che một phần ở mobile/tablet |
| `BottomNav.tsx` | 246 | Thanh điều hướng cố định dưới cùng cho viewport `< 1024px` (ẩn ở `/auth/*` và `/listings/[id]`) | Hiển thị 5 mục (Tenant/Landlord) hoặc 3 mục (Admin); trả `null` trước hydration |
| `ComparisonBar.tsx` | 51 | Thanh nổi góc dưới hiển thị số phòng đang chọn so sánh (`x/3`) | Hiển thị ở `/`, `/listings`, `/listings/*`, `/tenant/favorites` |
| `ListingsInteractiveMap.tsx` | 659 | Bản đồ Leaflet tương tác kèm clustering & popup thẻ phòng | Dùng trong `/listings`; dùng `w-4.5 h-4.5` không hợp lệ ở Tailwind v3 |
| `MapLocationPickerModal.tsx` | 454 | Modal chọn tọa độ tòa nhà trên bản đồ + đối chiếu địa giới hành chính | Dùng ở `/landlord/properties` |
| `MapLocationViewer.tsx` | 229 | Bản đồ chỉ xem vị trí phòng | Dùng ở `/listings/[id]` |
| `AddressAutocompleteInput.tsx` | 59 | Ô nhập địa chỉ gợi ý | Dùng kèm form chọn địa chỉ |
| `SearchableSelect.tsx` | 238 | Select có ô tìm kiếm (dropdown tùy chỉnh) | Dùng trong các form chọn địa chỉ/phòng |
| `Modal.tsx` | 89 | Hộp thoại Portal + nút đóng + phím `Escape` | Dùng tại **9 file**; thiếu `role="dialog"`, `aria-modal`, focus trap |
| `Toast.tsx` | 122 | Hệ thống toast `success`/`error`/`info` có action click | Dùng toàn cục; thiếu `aria-live`, lồng `<button>` trong `div[role="button"]` |
| **`Button.tsx`** | 35 | Primitive Button (`primary`/`secondary`/`outline`) | **0 lượt import trong toàn bộ dự án** |
| **`Card.tsx`** | 36 | Primitive Card (`Card`, `CardHeader`, `CardTitle`) | **0 lượt import trong toàn bộ dự án** |
| **`Badge.tsx`** | 30 | Primitive Badge (`success`/`warning`/`error`/`info`/`neutral`) | **0 lượt import trong toàn bộ dự án** |

### 4.3 Danh sách Feature Modules (`frontend/src/features/`), `lib/` & `types/`

- **`features/auth/`:** `AuthContext.tsx` (271 dòng), `RoleGuard.tsx` (27 dòng).
- **`features/billing/`:** `LandlordAnalyticsShell.tsx` (233), `DashboardOverviewSection.tsx` (163), `RevenueReportSection.tsx` (182), `DebtAgingSection.tsx` (278), `DepositTrackingSection.tsx` (81), `MarketingAndViewingsSection.tsx` (288), `InvoiceDetailModal.tsx` (499), `TenantBillingTab.tsx` (956), `useLandlordAnalytics.ts` (127), `billing-helpers.ts` (196). *(Tổ chức tách module tốt nhất trong repo).*
- **`features/favorites/`:** `FavoritesContext.tsx` (231 dòng).
- **`features/leasing/`:** `ContractA4Document.tsx` (468), `ContractSigningRoom.tsx` (291), `CreateContractModal.tsx` (605), `EditDraftModal.tsx` (307), `LandlordLeadsPanel.tsx` (633), `OtpSignPanel.tsx` (770), `SignaturePad.tsx` (283), `contract-snapshot.ts` (51), `leasing-helpers.ts` (169).
- **`features/listings/`:** `ListingCard.tsx` (310), `ListingMedia.tsx` (16), `ListingMediaUploader.tsx` (166), `map-clustering.ts` (205), `search-params.ts` (10), `validation.ts` (23).
- **`features/messaging/`:** `signalr-client.ts` (245 dòng).
- **`features/notifications/`, `features/properties/`, `features/viewings/`, `hooks/`, `styles/`:** **Chỉ có file `.gitkeep` trống** — toàn bộ UI và logic bị dồn thẳng vào các page nghìn dòng.
- **`lib/` & `types/`:** `api-client.ts` (1.275), `billing-api.ts` (149), `leasing-api.ts` (160), `compare-selection.ts` (54), `utils.ts` (343), `types/index.ts` (1.340).

---

## 5. Kết quả kiểm tra trực quan trên trình duyệt & Ảnh chụp hiện trạng (Before)

Đã khởi chạy `http://localhost:3000` và kiểm tra trực tiếp trên Chromium qua 3 nhóm viewport chuẩn (**Desktop 1440×900**, **Tablet 768×1024**, **Mobile 375×812**).

| STT | Màn hình / Route | Viewport | Ảnh chụp hiện trạng (Before) | Kết quả quan sát thực tế |
|---|---|---|---|---|
| 1 | Trang chủ `/` | Desktop `1440×900` | ![Trang chủ Desktop 1440px](./screenshots/01-home-desktop-1440.png) | **Lỗi `<select>` Tỉnh/Thành phố:** chữ `"Tất cả địa điểm"` dính lên mép trên bên trái đồng thời hiện **cả mũi tên đen mặc định `▼` lẫn chevron Lucide** dù có `appearance-none`. Thanh `Navbar` rộng `1424.67px` (`max-w-[1440px]`) lệch mép so với khung nội dung `1280px` (`max-w-7xl`). Các thẻ testimonial phẳng lì do `shadow-xs` không tồn tại. Khi backend chưa chạy, mục tin đăng hiện empty state `"Chưa có tin đăng nào"`. |
| 2 | Trang chủ `/` | Mobile `375×812` | ![Trang chủ Mobile 375px](./screenshots/02-home-mobile-375.png) | Không tràn ngang (`360px` khớp viewport trừ scrollbar). Lỗi `<select>` `"Tất cả địa điểm"` bị cao/lệch chữ lên trên vẫn lặp lại. Trong ROI Calculator, nhãn `"4.5 triệu đ"` bị xuống dòng chữ `"đ"`. **Lỗi chồng lấn Footer:** thanh `BottomNav` cố định (`59.67px`) đè lên hàng link pháp lý cuối `<footer>` (`"Giải quyết tranh chấp"` bị che). |
| 3 | Sàn tìm phòng `/listings` | Desktop `1440×900` | ![Danh sách phòng Desktop 1440px](./screenshots/03-listings-desktop-1440.png) | **Thiếu `<h1>`** khi ở trạng thái mặc định/lỗi (`h1Count: 0`). **Không nhất quán Select:** ô `"Loại bất động sản"` nền trắng cao `41.33px` với nhãn thường, trong khi 3 ô dưới nền xám `bg-slate-50` cao `37.33px` với nhãn `10px uppercase`. Khi API lỗi, khung đỏ hiện thông báo thô tiếng Anh **`"Failed to fetch"`** kèm nút `"Đặt lại bộ lọc"` (không phải nút Thử lại); bấm `"Xem trên bản đồ"` không mở được vùng bản đồ mà giữ nguyên khung lỗi đỏ. |
| 4 | Sàn tìm phòng `/listings` | Mobile `375×812` | ![Danh sách phòng Mobile 375px](./screenshots/04-listings-mobile-375.png) | Thanh tìm kiếm và 3 nút (`Bộ lọc`, `Gần tôi`, `Bản đồ`) co giãn đều, drawer bộ lọc mở toàn màn hình ổn định, không tràn ngang. Tuy nhiên nút đóng drawer (`32×32px`), nút quick-filter (`29.33px`), nút `"Đặt lại bộ lọc"` (`32px`) nhỏ hơn chuẩn cảm ứng `44px`; nút chuyển Grid/List bị ẩn hoàn toàn. Khi cuộn hết trang, `BottomNav` tiếp tục che hàng link pháp lý dưới `<footer>`. |
| 5 | Đăng nhập `/auth/login` | Desktop `1440×900` | ![Đăng nhập Desktop 1440px](./screenshots/05-auth-login-desktop-1440.png) | Card chính nổi khối rõ nhờ dùng `shadow-xl`. Tuy nhiên gradient nền trang dùng `bg-linear-to-b` (cú pháp Tailwind v4) nên **bị trình duyệt bỏ qua**, nền thành trắng phẳng. Nút hiện/ẩn mật khẩu (`16×16px`) thiếu `aria-label` và ẩn focus ring; thứ tự Tab nhảy từ ô Email sang `"Quên mật khẩu?"` trước khi vào ô Mật khẩu; icon Home đầu card là `<a>` không có text/aria-label. |
| 6 | So sánh `/compare`, 404 `/khong-ton-tai`, Kênh Chủ Nhà `/landlord/dashboard` | Tablet `768×1024` | ![Kênh chủ nhà Tablet 768px](./screenshots/06-tablet-768.png) | Tại `768px` (dưới `lg: 1024px`), giao diện dùng menu hamburger + `BottomNav` (5 mục). Ở `/landlord/dashboard` (chưa đăng nhập), nút CTA chỉ cao `36px–37.33px` (`< 44px`) và trang dùng `<h2>` với `h1Count: 0`. Ở `/khong-ton-tai` (404), xác nhận **lỗi cấu trúc HTML `<main>` lồng trong `<main>`** (`mainCount: 2`). Dưới cùng của cả `/compare` và `/landlord/dashboard`, `BottomNav` tiếp tục che mất hàng cuối của `<footer>` (nhìn thấy rõ trong ảnh chụp `06-tablet-768.png`). |

---

## 6. Đánh giá chi tiết 8 hạng mục UI/UX

### 6.1 Màu sắc và Typography
1. **Không có hệ thống Font chữ UI chuyên dụng:** `frontend/src/app/layout.tsx:13-17` chỉ khai báo `Dancing_Script` cho chữ ký hợp đồng; `frontend/src/app/globals.css:20` rơi về chuỗi system font (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto...`). Giao diện thiếu hẳn cá tính thương hiệu và tính nhất quán dấu tiếng Việt giữa Windows/macOS/Linux (đối chiếu với khuyến nghị của `ui-ux-pro-max` về font cặp hiện đại hỗ trợ tiếng Việt).
2. **Lạm dụng Micro-text (`9px–11px`):** Quét toàn bộ `frontend/src` ghi nhận **481 vị trí trên 46 file** dùng `text-[9px]`, `text-[10px]`, `text-[11px]`, và phần lớn thân chữ mô tả dùng `text-xs` (`12px`). Điều này khiến nội dung mật độ cao (bảng giá, hóa đơn, hợp đồng, thông số phòng) bị mỏi mắt, đồng thời `<input>`/`<select>` `12px` gây kích hoạt auto-zoom trên iOS Safari.
3. **Lỗi tương phản màu (WCAG AA < 4.5:1):**
   - `text-slate-400` (`#94A3B8`) trên nền trắng (`#FFFFFF`) có tỷ lệ tương phản chỉ **2.54:1** (chỉ đạt dưới chuẩn 4.5:1), xuất hiện rộng rãi ở nhãn form (`frontend/src/app/page.tsx:193,255`), văn bản phụ, ngày giờ thông báo (`Navbar.tsx:516`) và đánh giá (`ListingCard.tsx:266`).
   - `text-slate-500` (`#64748B`, `11px`) trên `bg-slate-950` (`#020617`) ở hàng link pháp lý `Footer.tsx:157` đạt khoảng **4.15:1**, chưa đạt chuẩn `4.5:1` cho chữ nhỏ.
4. **Thiếu Design Tokens & Dark Mode:** `tailwind.config.ts` chỉ khai báo `primary` (`50..700`) nhưng mã nguồn hầu như dùng trực tiếp `blue-600`, `slate-*`, `emerald-*`, `rose-*`. Toàn dự án có **0 class `dark:`** (chỉ hỗ trợ Light mode).

### 6.2 Bố cục và Khoảng cách
1. **Lệch chiều rộng container giữa Header và Body:** `Navbar.tsx:303` dùng `max-w-[1440px]`, trong khi `HomePage`, `ListingsPage`, `Footer.tsx`, `LandlordAnalyticsShell` dùng `max-w-7xl` (`1280px`). Quan sát rõ trên ảnh `01-home-desktop-1440.png` và `03-listings-desktop-1440.png`: logo và cụm nút bên phải nhô hẳn ra ngoài lề nội dung chính `80px` mỗi bên.
2. **Navbar Landlord quá chật ở `1024px–1180px`:** `Navbar.tsx:276-284` đặt tới **7 mục điều hướng ngang** (`Tổng quan`, `Báo cáo`, `Phòng trọ`, `Tin đăng`, `Lịch xem phòng`, `Hợp đồng`, `Điện nước`) + nút `Tin nhắn` + chuông `Thông báo` + Avatar trong cùng một hàng `lg:flex` (`>= 1024px`). Ở ngưỡng `1024px`, không gian ngang bị ép rất căng.
3. **Xung đột `BottomNav` & `Footer` / `<main>` padding:**
   - `layout.tsx:47` đặt `pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0` lên `<main>`, nhưng `Footer` nằm **sau** `<main>` nên ở Mobile (`375px`) và Tablet (`768px`), thanh `BottomNav` cố định che khuất trực tiếp các liên kết pháp lý ở đáy `Footer` (xác nhận qua ảnh `02`, `04`, `06`).
   - Ngược lại, trên `/auth/*` và `/listings/[id]`, `BottomNav` tự ẩn đi nhưng `<main>` vẫn giữ `pb-[calc(4.25rem+...)]` tạo khoảng đệm thừa trước `Footer` ở mobile.
4. **Lỗi CSS nhỏ làm hỏng bố cục điều khiển:**
   - `LandlordAnalyticsShell.tsx:129,145`: viết `border-slate-200` nhưng **thiếu class `border`**, làm mất viền của `<select>` lọc tòa nhà và kỳ báo cáo.
   - `page.tsx:134`: Hero section gắn `overflow-hidden` trong khi dropdown gợi ý từ khóa (`page.tsx:213`) nằm bên trong section này.
   - `page.tsx:263`: `<select>` Tỉnh/Thành phố đặt `h-10 py-0 appearance-none` nhưng trên trình duyệt thực tế bị **dính chữ lên mép trên và hiện song song 2 mũi tên dropdown**.

### 6.3 Tính đồng nhất (Consistency)
1. **Tồn tại UI Primitives "chết" (0% sử dụng):** Ba component chuẩn `Button.tsx`, `Card.tsx`, `Badge.tsx` được định nghĩa trong `src/components/` nhưng có **0 lượt import** toàn dự án. Mọi trang đều tự viết lại chuỗi class dài cho nút, thẻ và badge dẫn đến độ bo góc (`rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl`), padding, shadow và focus ring khác nhau giữa từng màn hình.
2. **Dùng hàng loạt class Tailwind v4 trên nền Tailwind `3.4.17` (bị bỏ qua âm thầm):**
   - **`shadow-xs` / `shadow-2xs`:** **179 vị trí trên 36 file** (vd: `Navbar.tsx`, `ListingCard.tsx`, `HomePage`, `LandlordAnalyticsShell`). Tailwind v3 chỉ có `shadow-sm`, nên 179 phần tử này **mất hoàn toàn bóng đổ**.
   - **`bg-linear-to-b`:** **5 vị trí trên 5 trang Auth** (`auth/login`, `auth/register`, `auth/forgot-password`, `reset-password`, `verify-email`) — Tailwind v3 cần `bg-gradient-to-b`.
   - **`w-4.5` / `h-4.5`:** **3 vị trí trên 2 file** (`Navbar.tsx:311`, `ListingsInteractiveMap.tsx:626,636`) — không tồn tại trong scale mặc định Tailwind v3.
   - **`animate-in` (`fade-in`, `zoom-in-95`, `slide-in-from-*`):** **21 vị trí trên 12 file** (`Modal.tsx`, `Toast.tsx`, `Navbar.tsx`, `SearchableSelect.tsx`, `listings/page.tsx`, v.v.) nhưng chưa cài `tailwindcss-animate` trong `package.json` hay `tailwind.config.ts`.
3. **Bất nhất Select & Dialog:**
   - Sidebar lọc `/listings` trộn lẫn 3 kiểu `<select>` trên cùng 1 cột (`listings/page.tsx:457` trắng có viền đậm, `:464` hoàn toàn không có `className`, `:474,497,522` nền `bg-slate-50 text-xs`).
   - Còn **2 chỗ dùng `window.confirm()`** nguyên bản trình duyệt (`landlord/contracts/page.tsx:84` và `OtpSignPanel.tsx:194`) trong khi dự án đã có `Modal.tsx`.
   - Cách xử lý Auth Guard không đồng nhất: `RoleGuard.tsx` tự động `router.replace()` về `/auth/login`, còn `LandlordAnalyticsShell.tsx` và `compare/page.tsx` giữ người dùng ở lại để hiện màn hình nhắc đăng nhập inline.
4. **Trộn lẫn Emoji / Ký tự Unicode với SVG Icons:** Phát hiện **13 vị trí** dùng ký tự/emoji thay vì `lucide-react`: `★` (`page.tsx:302`), `👉` (`compare/page.tsx:176`), `✍️` (`messages/page.tsx:681`), `💡` (`RevenueReportSection.tsx:176`), `✓`/`○` (`landlord/contracts/page.tsx`, `MapLocationPickerModal.tsx`), `✕` (`landlord/viewings/page.tsx`, `DebtAgingSection.tsx`), `▶` (`ListingMedia.tsx:12`).

### 6.4 Tính thẩm mỹ (Visual Aesthetics)
1. **Mất chiều sâu lớp (Elevation hierarchy):** Vì 179 class `shadow-xs`/`shadow-2xs` bị vô hiệu, các thẻ trắng (`ListingCard`, thẻ testimonial, toolbar lọc `/listings`, `Navbar`) đều rơi về trạng thái phẳng chỉ có viền mỏng `1px`.
2. **Tương phản khối đột ngột trên Trang chủ:** Phần Hero và ROI Calculator dùng nền xanh đậm (`slate-950/blue-950/indigo-900`) rất nặng thị giác, trong khi phần thân và danh sách lại quá tối giản/phẳng.
3. **Quá tải thông tin trên `ListingCard`:** Trên khung ảnh `16:10`, component chồng tới **3 badge góc trên trái** (loại phòng + Xác thực 100% + trạng thái), **2 nút tròn góc trên phải** (So sánh + Yêu thích), và **dải gradient giá + tiền cọc + diện tích ở cạnh dưới**. Khi ảnh nhỏ (mobile hoặc 3 cột tablet), các badge dễ che mất phần lớn ảnh phòng.
4. **Trang `not-found.tsx` và trạng thái trống/lỗi còn thô:** `not-found.tsx` chỉ gồm 4 dòng text tối giản; lỗi kết nối trên `/listings` in nguyên chuỗi kỹ thuật `"Failed to fetch"` vào khung đỏ thay vì thông điệp thân thiện + nút `"Thử lại"`.

### 6.5 Responsive (`375px` / `768px` / `1024px` / `1440px`)
1. **Không bị tràn ngang ở 375px / 768px / 1440px** khi kiểm tra thực tế trên trình duyệt (`scrollWidth` khớp khung hiển thị, kéo ngang không dịch chuyển). Tuy nhiên `globals.css:12-15` đặt `overflow-x: clip` toàn cục ở `html, body` có thể che giấu lỗi tràn bên trong bảng biểu rộng ở các trang quản trị.
2. **Kích thước vùng chạm (Touch target < 44×44px):**
   - Nút Yêu thích & So sánh trên `ListingCard.tsx:192,200` chỉ đạt `w-8 h-8` (`32×32px`).
   - Trên `/listings` mobile: nút đóng drawer `32×32px`, pill lọc nhanh `29.33px`, nút `"Đặt lại bộ lọc"` `32px`, nút action toolbar `40px`.
   - Trên `/landlord/dashboard` & `/compare` tablet: các nút CTA đăng nhập chỉ cao `36px–37.33px`.
   - Nút mắt hiện/ẩn mật khẩu ở `/auth/login`: `16×16px`.
3. **Hydration pop-in trên `BottomNav.tsx:34-36`:** Component trả `null` trước khi `mounted = true`, làm thanh điều hướng dưới nhảy hiện trễ 1 nhịp sau hydration trên thiết bị di động.
4. **Rớt dòng đơn vị trên màn hình hẹp:** Tại `375px`, nhãn giá trị `"4.5 triệu đ"` trong ROI Calculator (`page.tsx:448`) bị tách chữ `"đ"` xuống dòng.

### 6.6 Trải nghiệm người dùng (UX)
1. **Chớp Empty State khi đang tải (`page.tsx:56,370-386`):** `HomePage` có khai báo state `isLoadingListings` nhưng **không render trạng thái skeleton/loading** — người dùng nhìn thấy thông báo `"Chưa có tin đăng nào"` ngay trong lúc API đang tải.
2. **Thông báo lỗi kỹ thuật & nút hành động sai ngữ cảnh (`/listings`):** Khi mất kết nối API, trang hiển thị `"Failed to fetch"` và nút `"Đặt lại bộ lọc"` thay vì giải thích lỗi kết nối và cung cấp nút `"Thử lại"`. Ngoài ra, `searchListings` bị gọi 2 lần khi mới mở `/listings`.
3. **Guest không được điều hướng mượt khi bấm Yêu thích / So sánh (`ListingCard.tsx:70,125`):** Chỉ hiện toast chữ tĩnh bảo đăng nhập mà không có nút hành động dẫn thẳng tới `/auth/login?redirect=...`.
4. **Rào cản bảo trì & UX không đồng đều do 6 Mega-pages (`1.075–2.018 dòng`):** Các màn hình Landlord & Admin tự quản lý bảng biểu, modal, form validation và trạng thái tải độc lập, dễ phát sinh hành vi không nhất quán khi thao tác sâu.

### 6.7 Accessibility (WCAG 2.1 AA) — Điểm yếu lớn nhất
1. **Modal & Dialog không đạt chuẩn WAI-ARIA (`Modal.tsx`):** Thiếu `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, không bẫy focus (`focus trap`) bằng bàn phím `Tab`, không trả focus về nút kích hoạt sau khi đóng, và click ra backdrop tối không đóng được modal.
2. **Toast thiếu thông báo cho Screen Reader (`Toast.tsx`):** Thiếu `role="status"` / `aria-live="polite"`; khi toast có `onClick`, toàn bộ thẻ biến thành `<div role="button">` chứa cả `<button>` đóng bên trong (vi phạm quy tắc không lồng interactive element).
3. **HTML lồng ghép không hợp lệ:**
   - `not-found.tsx:5` tạo thẻ `<main>` nằm bên trong `<main>` của `layout.tsx` (đã xác nhận `mainCount: 2, nestedMainCount: 1` trên trình duyệt).
   - `ListingCard.tsx:146-231` đặt `<button>` (Yêu thích & So sánh — thiếu `type="button"`, thiếu `aria-label` và `aria-pressed`) nằm bên trong thẻ `<Link>`.
4. **Thiếu điều hướng bàn phím & ngữ nghĩa Heading:**
   - **0** liên kết `"Bỏ qua đến nội dung chính"` (`Skip to main content`).
   - Chỉ **1 lần** dùng `focus-visible:` toàn app; nhiều nút dùng `focus:outline-none` không thay thế bằng ring (vd: nút hiện mật khẩu ở `auth/login/page.tsx:243`).
   - Thứ tự `Tab` ở `/auth/login` nhảy từ Email sang `"Quên mật khẩu?"` rồi mới tới ô Mật khẩu.
   - **0** rule tôn trọng `prefers-reduced-motion` (`motion-reduce:`).
   - Nhiều trang thiếu `<h1>` (`/listings` lúc chưa lọc/lỗi, `/landlord/dashboard` lúc chưa đăng nhập) và `Footer.tsx` nhảy thẳng xuống `<h4>`.
   - Các `<label>` ở `page.tsx:193,255` không gắn `htmlFor`/`id`; 2 thanh trượt `<input type="range">` (`page.tsx:435,452`) thiếu `aria-label`.
   - Các nút chỉ có icon (`Navbar` chuông thông báo, avatar, `ComparisonBar` nút đóng, `auth/login` icon Home & mắt mật khẩu) thiếu `aria-label` (chỉ dùng `title` hoặc không có gì).

### 6.8 Hiệu năng Frontend
1. **96.8% trang là Client Component (30/31 `page.tsx`):** Ngay cả các trang công khai cần SEO và First Contentful Paint nhanh (`/`, `/listings`, `/listings/[id]`) đều là `"use client"`, khiến HTML ban đầu rỗng dữ liệu, phải chờ tải JS + hydrate mới bắt đầu fetch API.
2. **Chưa tối ưu Metadata & SEO:** Toàn bộ app chỉ có duy nhất 1 `export const metadata` tĩnh ở `layout.tsx:27`. Các trang chi tiết `/listings/[id]` chưa có `generateMetadata` động cho tiêu đề phòng, mô tả và OpenGraph (`og:image`).
3. **Chưa tối ưu Hình ảnh (`0` lượt dùng `next/image`):** Toàn bộ **11 thẻ ảnh trên 10 file** đều dùng `<img>` thô (kể cả `ListingCard` và `ListingMedia`), không tự động nén WebP/AVIF, không responsive `srcset`, không lazy-load chuẩn Next.js; `next.config.ts` cũng chưa khai báo `images.remotePatterns`.
4. **Import dư thừa Leaflet CSS & thiếu Code Splitting:**
   - `"leaflet/dist/leaflet.css"` bị import tới **5 lần** (`globals.css`, `layout.tsx`, `ListingsInteractiveMap.tsx`, `MapLocationPickerModal.tsx`, `MapLocationViewer.tsx`). Việc nhúng ở `layout.tsx` và `globals.css` buộc **mọi trang** (kể cả trang chủ, login, hợp đồng) phải tải CSS bản đồ dù không dùng bản đồ.
   - Có **0 lượt dùng `next/dynamic`** để tách lazy chunk cho các widget nặng (`ListingsInteractiveMap`, `MapLocationPickerModal`, `SignaturePad`, `ContractA4Document`).
5. **Gọi API & Import dư thừa:** `HomePage` (`page.tsx:36,78`) gọi `fetchHealth()` tới `/health` rồi lưu vào state `health` nhưng **không hề sử dụng để render**, cộng thêm nhiều icon import thừa (`Calendar`, `CheckCircle2`, `Users`, `PhoneCall`, `Clock`, `matchesLocationFilter`). Trang `/listings` bắn 2 request `listings/search` trùng lúc khởi tạo.

---

## 7. Phân loại vấn đề theo mức độ nghiêm trọng

### 🔴 Critical (Nghiêm trọng — ảnh hưởng trực tiếp tới CSS render, cấu trúc HTML & khả năng truy cập lõi)
| ID | Hạng mục | Mô tả vấn đề | Phạm vi / File chính | Tác động |
|---|---|---|---|---|
| **C-01** | Tính đồng nhất / CSS | Dùng **179 class `shadow-xs`/`shadow-2xs`**, **5 `bg-linear-to-b`**, **3 `w-4.5`/`h-4.5`** (cú pháp Tailwind v4) trên nền **Tailwind `3.4.17`**, và **21 `animate-in`** thiếu plugin `tailwindcss-animate` | 36+ file (`Navbar`, `ListingCard`, `HomePage`, 5 trang Auth, `Modal`, `Toast`, `SearchableSelect`, ...) | Bóng đổ, gradient nền Auth và toàn bộ hiệu ứng vào modal/dropdown bị vô hiệu hóa âm thầm |
| **C-02** | Accessibility | `Modal.tsx` thiếu `role="dialog"`, `aria-modal`, `aria-labelledby`, focus trap và restore focus | `frontend/src/components/Modal.tsx` (dùng ở 9 màn hình) | Người dùng bàn phím & screen reader bị kẹt hoặc mất ngữ cảnh khi mở hộp thoại |
| **C-03** | Accessibility / HTML | Cấu trúc HTML sai chuẩn: `<main>` lồng `<main>` ở `not-found.tsx`; `<button>` lồng trong `<Link>` ở `ListingCard.tsx`; `<button>` lồng trong `div[role="button"]` ở `Toast.tsx` | `not-found.tsx:5`, `ListingCard.tsx:146-207`, `Toast.tsx:62-108` | Phá vỡ landmark cây accessibility và điều hướng bằng công cụ hỗ trợ |
| **C-04** | Bố cục / Responsive | `<select>` Tỉnh/Thành phố ở Trang chủ lỗi hiển thị (dính chữ mép trên + hiện song song 2 mũi tên) và `BottomNav` che lấp hàng link pháp lý cuối `Footer` ở `< 1024px` | `page.tsx:263`, `layout.tsx:47`, `Footer.tsx:157` | Sai lệch thị giác ngay ở Hero trang chủ và che khuất điều khoản pháp lý trên mobile/tablet |

### 🟠 High (Cao — ảnh hưởng mạnh tới UX, tính nhất quán hệ thống, tương phản & hiệu năng)
| ID | Hạng mục | Mô tả vấn đề | Phạm vi / File chính | Tác động |
|---|---|---|---|---|
| **H-01** | Màu sắc & Typography | Không có font UI tùy chỉnh hỗ trợ tiếng Việt; **481 chỗ micro-text `9px–11px`**; `text-slate-400` trên nền trắng chỉ đạt **2.54:1**; input `12px` | `layout.tsx`, `globals.css`, 46 file trong `src/` | Chữ nhỏ khó đọc, vi phạm tương phản WCAG AA, nguy cơ iOS tự zoom khi nhập form |
| **H-02** | Đồng nhất UI | `Button`, `Card`, `Badge` có **0 lượt sử dụng**; mỗi trang tự style lại button/card/select; `LandlordAnalyticsShell` thiếu class `border` trước `border-slate-200` | Toàn dự án (`components/Button|Card|Badge`, `listings/page.tsx`, `LandlordAnalyticsShell.tsx`) | Giao diện thiếu đồng bộ, tốn công bảo trì gấp nhiều lần |
| **H-03** | UX / Trạng thái tải & lỗi | `HomePage` chớp `"Chưa có tin đăng nào"` khi đang tải dù có `isLoadingListings`; `/listings` hiện lỗi thô `"Failed to fetch"` với nút `"Đặt lại bộ lọc"`; `window.confirm()` ở 2 chỗ | `page.tsx:56,370`, `listings/page.tsx`, `landlord/contracts/page.tsx:84`, `OtpSignPanel.tsx:194` | Gây hiểu nhầm cho người dùng khi mạng chậm hoặc API lỗi |
| **H-04** | Hiệu năng & SEO | **30/31 trang là `"use client"`**; chỉ có 1 `metadata` tĩnh ở `layout.tsx`; **0 lượt dùng `next/image`** (`remotePatterns` chưa cấu hình); import global `leaflet.css` ở mọi trang; **0 `next/dynamic`** | `app/**/page.tsx`, `layout.tsx`, `globals.css`, `next.config.ts` | Mất SEO trang chi tiết tin đăng, tăng kích thước JS/CSS tải ban đầu, ảnh không được tối ưu |
| **H-05** | Accessibility | Thiếu `skip-link`, thiếu `prefers-reduced-motion`, thiếu `<h1>` ở `/listings` (lúc mặc định/lỗi) & guard `/landlord/dashboard`, `focus-visible` chỉ có 1 lần, sai thứ tự Tab ở `/auth/login`, thiếu `aria-label` cho icon button & range slider | `layout.tsx`, `Navbar.tsx`, `listings/page.tsx`, `auth/login/page.tsx`, `page.tsx` | Khó sử dụng bằng bàn phím và không đạt tiêu chuẩn WCAG 2.1 AA |

### 🟡 Medium (Trung bình — cần cải thiện để đạt độ hoàn thiện chuyên nghiệp)
| ID | Hạng mục | Mô tả vấn đề | Phạm vi / File chính | Tác động |
|---|---|---|---|---|
| **M-01** | Bố cục | Lệch `max-width`: `Navbar` dùng `max-w-[1440px]` trong khi nội dung và `Footer` dùng `max-w-7xl` (`1280px`); Navbar Landlord 7 mục chật tại `1024px` | `Navbar.tsx:276-284,303`, `Footer.tsx` | Mép trái/phải header lệch hàng với nội dung trên màn hình rộng |
| **M-02** | Responsive | Nhiều nút chạm `< 44×44px` (`ListingCard` `32px`, filter drawer `32–37px`, CTA guard `36px`, toggle password `16px`); `BottomNav` giật xuất hiện sau hydration | `ListingCard.tsx`, `listings/page.tsx`, `LandlordAnalyticsShell.tsx`, `BottomNav.tsx` | Khó bấm chính xác trên màn hình cảm ứng |
| **M-03** | Kiến trúc UI | 6 mega-pages từ `1.075` đến `2.018` dòng + `Navbar.tsx` `924` dòng; 4 thư mục `features/` chỉ là `.gitkeep` trống | `admin/dashboard`, `landlord/utilities|properties|listings`, `listings/[id]`, `listings`, `Navbar.tsx` | Khó tái sử dụng, khó tách component hoặc kiểm soát hồi quy giao diện |
| **M-04** | Thẩm mỹ / Visual | Dùng **13 emoji/ký tự unicode** (`👉`, `✍️`, `💡`, `★`, `✕`, `✓`, `▶`) lẫn với Lucide icons; `ListingCard` chồng nhiều badge trên ảnh | `page.tsx`, `compare`, `messages`, `landlord/contracts|viewings`, `ListingCard.tsx`, `ListingMedia.tsx` | Giảm tính chuyên nghiệp và rối mắt ở màn hình nhỏ |
| **M-05** | UX | Guest bấm Yêu thích/So sánh chỉ thấy toast chữ không có nút chuyển tới `/auth/login`; `Footer` dùng `text-slate-500` trên `bg-slate-950`; trang `404` quá sơ sài | `ListingCard.tsx`, `Footer.tsx`, `not-found.tsx` | Mất cơ hội chuyển đổi người dùng vãng lai thành tài khoản |

### 🟢 Low (Thấp — dọn dẹp kỹ thuật & tối ưu tinh chỉnh)
| ID | Hạng mục | Mô tả vấn đề | Phạm vi / File chính | Tác động |
|---|---|---|---|---|
| **L-01** | Hiệu năng / Clean Code | `HomePage` gọi `fetchHealth()` thừa không hiển thị + import dư 6 icon/helper; `/listings` gọi `searchListings` 2 lần lúc mount | `frontend/src/app/page.tsx`, `frontend/src/app/listings/page.tsx` | Tốn request mạng dư thừa khi mở trang |
| **L-02** | Routing / DX | Duy trì song song `/auth/reset-password` + `/reset-password` và `/auth/verify-email` + `/verify-email`; đơn vị `"4.5 triệu đ"` rớt chữ `"đ"` ở 375px | `app/auth/reset-password`, `app/auth/verify-email`, `page.tsx:448` | Dư thừa route client redirect & chi tiết trình bày nhỏ |
| **L-03** | Dark Mode | Chưa có hỗ trợ theme tối (`0` class `dark:`) | Toàn bộ `frontend/src/` | Chưa đáp ứng tùy chọn hệ điều hành người dùng |

---

## 8. Đề xuất thứ tự ưu tiên cải thiện (Roadmap đề xuất)

### Giai đoạn 2 — Thiết lập Design System & Vá lỗi nền tảng (Ưu tiên P0/P1)
1. **Khắc phục lỗi Tailwind v3 & Animation:** Thay thế toàn bộ 179 `shadow-xs`/`shadow-2xs`, 5 `bg-linear-to-b`, 3 `w-4.5`/`h-4.5` sang cú pháp Tailwind v3 hợp lệ (hoặc cân nhắc nâng Tailwind nếu được duyệt, ưu tiên sửa class để không đổi dependency trước); xử lý 21 `animate-in` bằng keyframes chuẩn trong `tailwind.config.ts`/`globals.css`.
2. **Thiết lập Design Tokens & Typography:** Tích hợp font Google hỗ trợ tiếng Việt tốt qua `next/font/google` (như `Be Vietnam Pro` hoặc `Plus Jakarta Sans` + `Inter`), thiết lập thang chữ tối thiểu `14px` cho nội dung chính, `16px` cho ô nhập liệu trên mobile, đẩy tương phản text phụ lên tối thiểu `slate-600` (`>= 4.5:1`).
3. **Chuẩn hóa bộ UI Primitives dùng chung:** Nâng cấp và đưa vào sử dụng thực tế `Button`, `Card`, `Badge`, `Input`, `Select`, `Skeleton`, `ConfirmModal` (thay thế `window.confirm`), nâng cấp `Modal.tsx` (`role="dialog"`, `aria-modal`, focus trap, đóng khi bấm backdrop) và `Toast.tsx` (`aria-live="polite"`, tách nút đóng khỏi thẻ interactive).

### Giai đoạn 3 — Cải thiện Shell, Điều hướng & Layout toàn cục
1. **Đồng bộ Shell:** Căn chỉnh `Navbar` về `max-w-7xl` khớp với nội dung & `Footer`; bổ sung Skip-to-content link; sửa `<main>` lồng nhau ở `not-found.tsx` và nâng cấp thiết kế trang 404.
2. **Tái cấu trúc `Navbar` & `BottomNav`:** Tách logic SignalR/thông báo khỏi `Navbar.tsx` (924 dòng) sang custom hook trong `features/notifications/`; thu gọn thanh nav Landlord ở ngưỡng `1024px–1280px` (gom nhóm hoặc dùng menu phụ); xử lý đệm đáy trên `Footer` khi hiển thị `BottomNav` ở `< 1024px` để không che link pháp lý; loại bỏ pop-in khi mount `BottomNav`.

### Giai đoạn 4 — Tối ưu các luồng Khám phá Công khai (`/`, `/listings`, `/listings/[id]`, `/compare`)
1. **Trang chủ (`/`):** Sửa lỗi `<select>` Tỉnh/Thành phố, thêm skeleton loading cho danh sách phòng mới, tách `overflow-hidden` khỏi vùng dropdown tìm kiếm, gỡ `fetchHealth()` và import thừa, giữ đơn vị `"4.5 triệu đ"` không rớt dòng trên `375px`.
2. **Sàn tìm phòng (`/listings` & `ListingCard`):** Đồng nhất style các `<select>` bộ lọc, thêm `<h1>` cố định, thay thông báo `"Failed to fetch"` bằng thông báo thân thiện + nút `"Thử lại"`, gỡ lỗi double-fetch. Sửa HTML lồng `<button>` trong `<Link>` trên `ListingCard`, tăng vùng chạm nút Yêu thích/So sánh lên `44×44px`, tinh giản chồng lớp badge trên ảnh.
3. **Chi tiết phòng (`/listings/[id]`) & So sánh (`/compare`):** Cải thiện hiển thị thanh CTA cố định mobile, thay emoji bằng Lucide icons, chuẩn hóa bảng so sánh trên mobile.

### Giai đoạn 5 — Cải thiện luồng Auth, Tenant, Landlord & Admin
1. Sửa thứ tự `Tab` và `aria-label` ở `/auth/login` (cũng như toàn bộ nhóm `/auth/*`); thống nhất trải nghiệm Auth Guard.
2. Phân rã dần 6 mega-pages (`admin/dashboard`, `landlord/utilities`, `landlord/properties`, `listings/[id]`, `landlord/listings`, `listings`) vào đúng các thư mục `features/properties`, `features/viewings`, `features/notifications` đang để trống; loại bỏ toàn bộ 13 emoji/unicode icon thay bằng Lucide SVG.

### Giai đoạn 6 — Hiệu năng, SEO & Kiểm thử hoàn thiện
1. Chuyển các route công khai (`/`, `/listings`, `/listings/[id]`) sang mô hình Server Component fetch dữ liệu khởi tạo + Client islands; bổ sung `generateMetadata` & OpenGraph.
2. Cấu hình `images.remotePatterns` trong `next.config.ts` và chuyển 11 thẻ `<img>` sang `next/image`.
3. Gỡ bỏ import `leaflet.css` khỏi `layout.tsx`/`globals.css` và áp dụng `next/dynamic` (`ssr: false`) cho các component bản đồ & chữ ký số; bổ sung hỗ trợ `prefers-reduced-motion`; chạy build/lint + kiểm thử hồi quy giao diện trên đủ 4 mốc `375px / 768px / 1024px / 1440px`.

---
*Báo cáo này được lập dựa trên khảo sát trực tiếp mã nguồn và kết quả kiểm tra trình duyệt thực tế ở Giai đoạn 1. Chờ phê duyệt của người dùng trước khi triển khai bất kỳ chỉnh sửa mã nguồn nào ở Giai đoạn 2.*
