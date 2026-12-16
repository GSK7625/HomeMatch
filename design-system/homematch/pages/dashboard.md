# Dashboard & Operations Workspace Overrides

> **TRẠNG THÁI:** **APPROVED (Đồng bộ Phương án 1 — Warm Architectural Editorial)**  
> **Phạm vi áp dụng:** `/landlord/*`, `/tenant/*`, `/admin/dashboard`, `/messages`, `/settings`  
> **Quy tắc nền:** Kế thừa toàn bộ token từ [MASTER.md](../MASTER.md), tối ưu cho mật độ dữ liệu cao (B2B SaaS) và thao tác quản trị.

---

## 1. Color Restraint & Semantic Overrides

- **Tiết chế màu CTA Terracotta (`#C2410C`):**
  - Trong các màn hình Dashboard, Quản lý phòng, Hóa đơn điện nước và Admin, **không dùng `#C2410C` cho các nút thao tác thông thường** (như Lọc, Xuất báo cáo, Tạo hóa đơn, Thêm phòng) để tránh lẫn với cảnh báo công nợ/quá hạn.
  - Hành động chính trong workspace dùng **Pine Teal (`#0F766E`)**; chỉ dành **`#BE123C` (Danger)** cho hành động phá hủy (`Xóa`, `Khóa tài khoản`, `Từ chối`) và **`#B45309` (Warning)** cho nhắc nợ / hợp đồng sắp hết hạn 30 ngày.
- **Số liệu & Tài chính:** Mọi cột tiền tệ (VND), chỉ số công tơ điện/nước, mã hợp đồng, mã hóa đơn dùng `tabular-nums` và căn lề phải (`text-right`) trong bảng.

---

## 2. Layout, Navigation & Data Density Overrides

- **Container:** Thống nhất `max-w-7xl` (`1280px`), `px-4 sm:px-6 lg:px-8`.
- **Landlord Navigation (`1024px+`):** Thu gọn 7 link hiện tại thành tối đa **5 nhóm điều hướng** trên thanh ngang (`Tổng quan`, `Nhà & Phòng`, `Khách & Hợp đồng`, `Tài chính`, `Tin nhắn`) để không bị chật ở `1024px–1279px`.
- **Lưới Dashboard:**
  - Desktop `>= 1024px`: KPI summary `4 cột`, biểu đồ/bảng phân tích chia `8/4` hoặc `6/6` cột, `gap-6`.
  - Tablet `768px–1023px`: KPI `2 cột`, thanh lọc toolbar bọc gọn `flex-wrap`, mọi `<select>` bắt buộc có viền `1px` (`border border-stone-300`, sửa lỗi thiếu class `border` ở `LandlordAnalyticsShell`).
  - Mobile `< 768px`: KPI `1–2 cột`, toàn bộ bảng biểu (hóa đơn, hợp đồng, lịch xem phòng, kiểm duyệt) **chuyển sang dạng Stacked Card** hiển thị cặp `Nhãn — Giá trị` rõ ràng; `Footer` giữ `pb-24 lg:pb-0` để không bị `BottomNav` che.

---

## 3. Components, Accessibility & Decomposition Rules

- **Thay thế `window.confirm()`:** Mọi thao tác xóa hợp đồng, hủy lịch hẹn, khóa/mở khóa tài khoản bắt buộc sử dụng **`ConfirmDialog`** chuẩn WCAG (`role="dialog"`, focus trap, backdrop click).
- **Auth Guard nhất quán:** Bắt buộc trang có đúng 1 `<h1>` ngay cả ở màn hình chưa đăng nhập / sai vai trò (`LandlordAnalyticsShell`, `/compare`), nút CTA đạt chiều cao tối thiểu `44px`.
- **Chuẩn hóa Icon & Văn bản:** Loại bỏ toàn bộ ký tự unicode/emoji (`✓`, `○`, `✕`, `✍️`, `💡`) trong bảng hợp đồng, lịch hẹn, chat, báo cáo — thay bằng `lucide-react`. Không dùng chữ `< 12px` trong bất kỳ bảng hoặc badge nào.
- **Tách nhỏ Mega-pages:** Phân rã các màn hình `> 1.000` dòng (`admin/dashboard`, `landlord/utilities`, `landlord/properties`, `landlord/listings`) thành các sub-components trong `features/properties/`, `features/viewings/`, `features/notifications/` và `features/billing/`.
