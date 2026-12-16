# Biểu Đồ Use Case Xác Thực & Tài Khoản HomeMatch

Tài liệu này tổng hợp danh sách Use Case thực tế của module **Identity**, tương ứng với [sơ đồ phân rã chức năng](SO_DO_PHAN_RA_CHUC_NANG.md) và [đặc tả chức năng & API](SO_DO_VA_DAC_TA_CHUC_NANG_XAC_THUC.md).

> **Lưu ý về file ảnh minh họa:** Các file hình tĩnh tại [`diagrams/use-case-xac-thuc-tong-hop.png`](diagrams/use-case-xac-thuc-tong-hop.png) và [`.svg`](diagrams/use-case-xac-thuc-tong-hop.svg) được vẽ từ phiên bản thiết kế OTP cũ (chưa render lại). Bảng bên dưới phản ánh đúng luồng **Email Link Token, RememberMe, Cài đặt tài khoản và Admin Users** đang chạy trong code.

---

## Danh Sách Use Case Hiện Hành

| Nhóm | Actor | Use Case thực tế | Endpoint tương ứng |
|---|---|---|---|
| **1.1 Đăng ký & Đăng nhập** | Khách chưa đăng nhập; Dịch vụ Email | **UC-A01** Tạo tài khoản (`Tenant` / `Landlord`)<br>**UC-A02** Xác nhận email qua link token<br>**UC-A03** Gửi lại email xác nhận<br>**UC-A04** Đăng nhập (hỗ trợ `RememberMe` 30 ngày / 24 giờ) | `POST /auth/register`<br>`GET/POST /auth/confirm-email`<br>`POST /auth/resend-confirmation`<br>`POST /auth/login` |
| **1.2 Duy trì phiên & Đăng xuất** | Người dùng đã đăng nhập (`Tenant`, `Landlord`, `Admin`) | **UC-A08** Đăng xuất phiên hiện tại<br>**UC-A09** Đăng xuất tất cả phiên<br>**UC-A10** Làm mới Access Token (Token Rotation)<br>**UC-A11** Xem thông tin tài khoản hiện tại (`/me`) | `POST /auth/logout`<br>`POST /auth/logout-all`<br>`POST /auth/refresh`<br>`GET /me` |
| **1.3 Quên & Đặt lại mật khẩu** | Khách chưa đăng nhập; Dịch vụ Email | **UC-A05** Yêu cầu liên kết đặt lại mật khẩu<br>**UC-A07** Đặt mật khẩu mới bằng token từ email *(1 bước, không còn bước verify OTP trung gian)* | `POST /auth/forgot-password`<br>`POST /auth/reset-password` |
| **1.4 Cài đặt tài khoản** | Người dùng đã đăng nhập | Cập nhật hồ sơ cá nhân<br>Đổi mật khẩu tài khoản<br>Xem & cập nhật cài đặt thông báo | `PUT /me`<br>`POST /change-password`<br>`GET/PUT /me/notification-settings` |
| **1.5 Tổng quan & Quản trị** | `Tenant` / `Admin` | Xem Dashboard & lịch sử phòng đã xem (`Tenant`)<br>Tìm kiếm, khóa/mở khóa tài khoản (`Admin`) | `GET /tenant/dashboard`, `/tenant/viewed-listings`<br>`GET /api/v1/admin/users`, `POST /{id}/lock|unlock` |
