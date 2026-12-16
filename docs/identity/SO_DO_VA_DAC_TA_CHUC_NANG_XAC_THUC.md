# HomeMatch — Đặc Tả Chức Năng và Use Case Xác Thực & Tài Khoản

**Phiên bản:** 2.0 (Đồng bộ theo codebase hiện tại)

---

## 1. Phạm Vi và Trạng Thái Triển Khai

| Nội dung | Backend | Frontend |
|---|---|---|
| Đăng ký `Tenant` / `Landlord` & gửi link xác nhận email | Đã hoàn thành | Đã hoàn thành (`/auth/register`) |
| Xác nhận email & gửi lại email xác nhận | Đã hoàn thành | Đã hoàn thành (`/verify-email`, `/auth/verify-email`) |
| Đăng nhập (JWT 15 phút + Refresh Cookie + `RememberMe`) | Đã hoàn thành | Đã hoàn thành (`/auth/login`) |
| Làm mới token (Token Rotation), Đăng xuất & Đăng xuất mọi phiên | Đã hoàn thành | Tích hợp trong `api-client.ts` & `AuthContext.tsx` |
| Quên mật khẩu & Đặt lại mật khẩu (link token 1 bước) | Đã hoàn thành | Đã hoàn thành (`/auth/forgot-password`, `/reset-password`) |
| Hồ sơ (`/me`), Cập nhật hồ sơ, Đổi mật khẩu, Cài đặt thông báo | Đã hoàn thành | Đã hoàn thành (`/settings`) |
| Tổng quan người thuê (Dashboard & Phòng đã xem) | Đã hoàn thành | Đã hoàn thành (`/tenant/dashboard`, `/tenant/viewed-listings`) |
| Quản trị người dùng (Danh sách, Khóa/Mở khóa tài khoản) | Đã hoàn thành | Đã hoàn thành (`/admin`) |

---

## 2. Tác Nhân và Phân Quyền

| Vai trò | Phạm vi trong Identity |
|---|---|
| **Guest** | Gọi các endpoint công khai (`/register`, `/confirm-email`, `/resend-confirmation`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`). |
| **Tenant / Landlord** | Tự đăng ký; quản lý hồ sơ, đổi mật khẩu, cài đặt thông báo và thu hồi phiên của chính mình; riêng `Tenant` truy cập `/api/v1/identity/tenant/*`. |
| **Admin** | Không tự đăng ký công khai; quản trị tài khoản tại `/api/v1/admin/users` (xem danh sách, khóa/mở khóa người dùng). |

---

## 3. Quy Tắc Nghiệp Vụ & Bảo Mật Chính

1. **Đăng ký & Xác thực email:**
   - Chỉ cho phép tự đăng ký với vai trò `Tenant` hoặc `Landlord`.
   - Tài khoản mới bắt buộc xác nhận email qua link chứa `userId` và token từ ASP.NET Core Identity trước khi được phép đăng nhập (chưa xác nhận trả `403 Identity.EmailNotVerified`).
   - `POST /auth/resend-confirmation` chỉ nhận `{ email }` (không yêu cầu mật khẩu).
2. **Phiên đăng nhập & `RememberMe`:**
   - Access Token (JWT) có thời hạn cố định **15 phút** (`900` giây trong `JwtTokenService.cs`), chứa claim `sub`, `email`, `role`, `fullName`, `security_version`.
   - `LoginRequest.RememberMe` mặc định là `true`:
     - `RememberMe = true`: tạo `RefreshToken` loại `REMEMBER_ME` hạn **30 ngày**, lưu cookie persistent.
     - `RememberMe = false`: tạo `RefreshToken` loại `REFRESH` hạn **24 giờ**, lưu session cookie.
   - `POST /auth/refresh` đọc refresh token từ HttpOnly cookie hoặc `RefreshTokenRequest.RefreshToken` trong body, thực hiện Token Rotation (thu hồi token cũ, cấp token mới và giữ nguyên chế độ `RememberMe`).
   - Không sử dụng endpoint `/auth/csrf` hay header `X-CSRF-TOKEN` (`api-client.ts` giữ hàm `getCsrfToken` trả `null`).
3. **Đăng xuất & Thu hồi phiên:**
   - `POST /auth/logout` thu hồi refresh token trong cookie (nếu có) và xóa cookie.
   - `POST /auth/logout-all` (yêu cầu Bearer token) thu hồi toàn bộ refresh token, tăng `SecurityVersion` và xóa refresh cookie.
4. **Quên mật khẩu & Đặt lại mật khẩu:**
   - `POST /auth/forgot-password` gửi link chứa `userId` và token đặt lại mật khẩu tới email đã xác nhận.
   - `POST /auth/reset-password` nhận `{ userId, token, newPassword }`, xác minh token trực tiếp (không qua bước verify OTP trung gian), đổi mật khẩu, tăng `SecurityVersion` và thu hồi toàn bộ phiên cũ.

### 3.1. Hạn mức Rate Limiting (`RateLimitingSetup.cs`)
Áp dụng Fixed Window in-memory theo IP (`CF-Connecting-IP` hoặc `RemoteIpAddress`), vượt ngưỡng trả **`429 Too Many Requests`** (`Identity.RateLimitExceeded`):

| Policy | Endpoint áp dụng | Mặc định |
|---|---|---|
| `auth-register` | `POST /auth/register`, `POST /auth/resend-confirmation` | `100` requests / `15` phút |
| `auth-login` | `POST /auth/login` | `100` requests / `1` phút |
| `auth-forgot` | `POST /auth/forgot-password` | `30` requests / `15` phút |

---

## 4. Danh Mục API Module `Identity`

### 4.1. Auth (`/api/v1/identity/auth`)
- `POST /register` → `202 Accepted` (`RegisterResponse`)
- `GET /confirm-email` & `POST /confirm-email` → `200 OK` (`ConfirmEmailResponse`)
- `POST /resend-confirmation` → `200 OK` (`ResendConfirmationResponse`)
- `POST /login` → `200 OK` (`IssuedAccessTokenResponse`: `accessToken`, `tokenType`, `expiresIn`, `expiresAt`, `sessionExpiresAt`)
- `POST /refresh` → `200 OK` (`IssuedAccessTokenResponse`)
- `POST /logout` → `204 No Content`
- `POST /logout-all` → `204 No Content` (Bearer)
- `POST /forgot-password` → `200 OK` (`ForgotPasswordResponse`)
- `POST /reset-password` → `200 OK` (`ResetPasswordResponse`)

### 4.2. Profile & Tenant Overview (`/api/v1/identity`)
- `GET /me` → Trả về `CurrentUserProfileResponse` gồm 12 trường: `id`, `email`, `emailVerified`, `role`, `fullName`, `phoneNumber`, `avatarUrl`, `dateOfBirth`, `gender`, `notifyPush`, `createdAt`, `updatedAt`.
- `PUT /me` → Cập nhật `fullName`, `phoneNumber`, `dateOfBirth`, `gender`.
- `POST /change-password` → Đổi mật khẩu (`currentPassword`, `newPassword`, `confirmNewPassword`).
- `GET /me/notification-settings` & `PUT /me/notification-settings` → Xem/bật/tắt `notifyPush`.
- `GET /tenant/dashboard` & `GET /tenant/viewed-listings` → Thống kê và lịch sử xem phòng (`Tenant`).

### 4.3. Admin Users (`/api/v1/admin/users`)
- `GET /` → Tìm kiếm/phân trang người dùng theo `search`, `role`, `status`.
- `POST /{userId}/lock` & `POST /{userId}/unlock` → Khóa hoặc mở khóa tài khoản (`Admin`).

---

## 5. Lược Đồ Cơ Sở Dữ Liệu (`identity` — 9 Bảng EF Core)

Quản lý bởi `IdentityDbContext` (migration khởi tạo `20261104110000_InitialIdentitySchema.cs`), khóa chính `BIGINT`:
- `users`, `roles`, `user_roles`, `user_claims`, `role_claims`, `user_logins`, `user_tokens` (chuẩn ASP.NET Core Identity).
- `user_profiles` (hồ sơ cá nhân & tùy chọn thông báo).
- `refresh_tokens` (lưu `token_hash`, `token_type` `REFRESH`/`REMEMBER_ME`, `revoked_at`, `replaced_by_token_hash`, `device_info`, `ip_address`, `expires_at`).

---

## 6. Tài Liệu Liên Quan

- [Sơ đồ phân rã chức năng](SO_DO_PHAN_RA_CHUC_NANG.md)
- [Biểu đồ use case xác thực](BIEU_DO_USE_CASE_XAC_THUC.md)
- [Kiến trúc và ranh giới module Identity](RANH_GIOI_MODULE_VA_LUONG_CODE.md)
