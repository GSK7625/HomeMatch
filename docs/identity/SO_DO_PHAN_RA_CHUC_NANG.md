# HomeMatch — Sơ Đồ Phân Rã Chức Năng

Tài liệu này mô tả cấu trúc phân rã chức năng thực tế của hệ thống HomeMatch và phân hệ **Tài khoản & Xác thực (`Identity`)**.

> **Lưu ý về file ảnh minh họa:** Các file hình tĩnh tại `diagrams/phan-ra-chuc-nang-tong-the.{png,svg}` và `diagrams/phan-ra-chuc-nang-xac-thuc.{png,svg}` được dựng từ phiên bản thiết kế OTP/CSRF cũ (chưa render lại). Nội dung phân rã bên dưới phản ánh đúng mã nguồn hiện tại.

---

## 1. Phân Rã Chức Năng Tổng Thể (9 Nhóm — Đều Đã Triển Khai)

1. **Tài khoản và xác thực (`Identity`):** Đăng ký, xác nhận email qua link, đăng nhập kèm `RememberMe`, làm mới token, đăng xuất / đăng xuất tất cả, quên & đặt lại mật khẩu, quản trị người dùng (`/api/v1/admin/users`).
2. **Tìm kiếm và quản lý tin người thuê (`Listings`):** Tìm kiếm tin đăng, lọc bán kính PostGIS & bản đồ Leaflet, lưu yêu thích, so sánh phòng, báo cáo vi phạm.
3. **Lịch xem phòng và liên hệ (`Viewings` & `Messaging`):** Đặt/duyệt/hủy/hoàn thành lịch xem phòng trực tiếp/trực tuyến, nhắn tin realtime SignalR, quản lý leads.
4. **Tổng quan người thuê (`Identity/TenantOverview` & `Notifications`):** Dashboard thống kê tìm phòng, lịch sử phòng đã xem, trung tâm thông báo in-app & realtime.
5. **Hợp đồng và thanh toán người thuê (`Leasing` & `Billing`):** Xem & ký hợp đồng điện tử, theo dõi hóa đơn và thanh toán qua VNPay.
6. **Quản lý tin đăng và căn phòng (`Properties` & `Listings`):** Quản lý nhà trọ, phòng, tiện ích, biểu giá dịch vụ, đăng & quản lý tin cho thuê.
7. **Khách thuê và hợp đồng chủ nhà (`Leasing` & `Messaging`):** Tạo dự thảo hợp đồng, ký/chấm dứt hợp đồng, theo dõi tiền cọc và danh sách khách tiềm năng.
8. **Hóa đơn & chỉ số dịch vụ chủ nhà (`Billing`):** Ghi chỉ số điện nước, phát hành và quản lý hóa đơn định kỳ.
9. **Cài đặt tài khoản (`Identity/Profile`):** Cập nhật thông tin hồ sơ (`PUT /me`), đổi mật khẩu (`POST /change-password`), bật/tắt cài đặt thông báo (`GET/PUT /me/notification-settings`).

---

## 2. Phân Rã Chi Tiết Nhánh Tài Khoản & Xác Thực (`Identity`)

| Nhánh | Chức năng con thực tế |
|---|---|
| **1.1. Đăng ký và đăng nhập** | Nhập thông tin và chọn vai trò (`Tenant`/`Landlord`) → tạo tài khoản (`EmailConfirmed = false`) → gửi email chứa link xác nhận (`/verify-email?userId=&token=`) → gửi lại email xác nhận (`POST /auth/resend-confirmation`) → xác nhận email (`GET/POST /auth/confirm-email`) → đăng nhập (`POST /auth/login` với tùy chọn `RememberMe`: cookie persistent 30 ngày hoặc session 24 giờ). *(Không dùng OTP 6 số, không dùng `/auth/csrf`.)* |
| **1.2. Duy trì phiên & Hồ sơ** | Làm mới Access Token kết hợp Token Rotation (`POST /auth/refresh` qua cookie hoặc body) → xem hồ sơ 12 trường (`GET /me`) → đăng xuất phiên hiện tại (`POST /auth/logout`) → đăng xuất toàn bộ phiên (`POST /auth/logout-all`). *(Không còn endpoint xác minh email qua Bearer của luồng cũ.)* |
| **1.3. Quên mật khẩu** | Yêu cầu đặt lại mật khẩu (`POST /auth/forgot-password`) → gửi link chứa `userId` & `token` qua email → đặt mật khẩu mới trực tiếp (`POST /auth/reset-password`) → tăng `SecurityVersion` và thu hồi toàn bộ refresh token cũ. |
| **1.4. Cài đặt tài khoản** | Cập nhật hồ sơ cá nhân (`PUT /me`) → đổi mật khẩu (`POST /change-password`) → cấu hình thông báo (`GET/PUT /me/notification-settings`). |

---

## 3. Tài Liệu Liên Quan

- [Biểu đồ use case có actor](BIEU_DO_USE_CASE_XAC_THUC.md)
- [Đặc tả chi tiết chức năng và API](SO_DO_VA_DAC_TA_CHUC_NANG_XAC_THUC.md)
- [Kiến trúc và ranh giới module Identity](RANH_GIOI_MODULE_VA_LUONG_CODE.md)
