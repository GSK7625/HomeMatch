# Listings & Listing Detail Page Overrides

> **TRẠNG THÁI:** **APPROVED (Đồng bộ Phương án 1 — Warm Architectural Editorial)**  
> **Phạm vi áp dụng:** `/listings` (`frontend/src/app/listings/page.tsx`) và `/listings/[id]` (`frontend/src/app/listings/[id]/page.tsx`)  
> **Quy tắc nền:** Kế thừa toàn bộ token từ [MASTER.md](../MASTER.md), chỉ ghi đè các quy tắc đặc thù của luồng tìm kiếm & xem chi tiết phòng bên dưới.

---

## 1. Layout & Grid Overrides

- **Container:** Giữ thống nhất `max-w-7xl` (`1280px`), `px-4 sm:px-6 lg:px-8` (khớp `Navbar` và `Footer`).
- **Heading bắt buộc:** Trang `/listings` luôn render đúng 1 thẻ `<h1>` ở mọi trạng thái (mặc định, đang lọc, rỗng, lỗi).
- **Lưới danh sách (`/listings`):**
  - Desktop `>= 1280px`: Sidebar bộ lọc cố định `280px` bên trái + lưới **3 cột** (`grid-cols-3`, hoặc 2 cột khi mở Split Map).
  - Desktop `1024px–1279px`: Sidebar `260px–280px` + lưới **2 cột**.
  - Tablet `768px–1023px`: Ẩn sidebar cố định, dùng nút mở Filter Drawer + lưới **2 cột**.
  - Mobile `375px–767px`: Thanh tìm kiếm + nút Filter/Map/Near-me chiều cao tối thiểu `44px`, lưới **1 cột**.
- **Chi tiết tin đăng (`/listings/[id]`):**
  - Bố cục 2 cột desktop (`8 cột` gallery ảnh/video + thông số + bản đồ; `4 cột` thẻ giá + CTA Đặt lịch xem & Nhắn tin dính nhẹ `sticky top-24`).
  - Mobile `< 1024px`: Ẩn `BottomNav`, hiển thị thanh CTA cố định đáy (`Đặt lịch xem` dùng `#C2410C` + nút Chat `#0F766E`), mọi nút cao tối thiểu `44px`.

---

## 2. ListingCard & Media Overrides

- **Tỷ lệ & Ảnh:** Khung ảnh `aspect-[16/10]` dùng `next/image` (kèm `sizes` responsive và cấu hình `images.remotePatterns` cho Cloudflare R2).
- **Chống rối mắt trên ảnh:** Chỉ hiển thị **tối đa 2 badge** ở góc trên trái (Loại phòng + Trạng thái / Xác thực).
- **Stretched Link (Không lồng `<button>` trong `<Link>`):**
  - Tiêu đề tin đăng dùng `<Link>` với pseudo-element `::after` phủ toàn card.
  - 2 nút hành động (`So sánh` và `Yêu thích`) đặt tách rời với `z-10`, kích thước **`44×44px`**, `type="button"`, đầy đủ `aria-label` và `aria-pressed`.
- **Giá & Chi phí minh bạch:** Giá thuê dùng `#0F766E` (`font-heading`, `tabular-nums`, `whitespace-nowrap`), hiển thị rõ đơn giá điện/nước bên dưới với chữ tối thiểu `12px` (`#44403C`).

---

## 3. Interactive Map (Leaflet) & Loading/Error States

- **Lazy Loading:** Tách `ListingsInteractiveMap`, `MapLocationViewer` qua `next/dynamic(..., { ssr: false })` kèm skeleton vùng bản đồ; chỉ nạp `leaflet/dist/leaflet.css` trong các component bản đồ, gỡ khỏi `layout.tsx` và `globals.css`.
- **Màu sắc Map Pins:**
  - Price pin mặc định: nền `#FFFFFF`, viền `#D6D3D1`, chữ `#1C1917` (`tabular-nums`).
  - Price pin hover / active: nền `#C2410C` (Terracotta), chữ `#FFFFFF`.
  - Cluster badge: nền `#0F766E` (Pine Teal), viền `#FFFFFF`.
- **Trạng thái Tải & Lỗi:**
  - Bắt buộc hiển thị **Skeleton Cards** khi `isLoading = true` (không chớp empty state).
  - Khi lỗi API/mạng: hiển thị thông báo tiếng Việt thân thiện kèm nút **`Thử lại`** (không in chuỗi thô `"Failed to fetch"` và không đánh lừa bằng nút `"Đặt lại bộ lọc"`).
- **Đồng nhất Select bộ lọc:** Tất cả `<select>` trong sidebar/drawer dùng chung 1 component `Select` chuẩn (`44px` mobile / `40px` desktop, `appearance-none`, 1 chevron).
