# Luồng Xác Thực Đăng Ký & Quên Mật Khẩu — Identity

> **Cập nhật theo mã nguồn hiện tại:** Luồng xác thực tài khoản (đăng ký, xác nhận email, quên/đặt lại mật khẩu) sử dụng **ASP.NET Core Identity Email Link Token**, **không dùng OTP 6 số**.
> *(Trong codebase, `IdentityOtpService` vẫn tồn tại nhưng chỉ dùng nội bộ để tạo/xác thực TOTP 6 số cho thao tác ký hợp đồng `SignContract:{contractId}` ở module `Leasing`, không dùng cho các route `/auth/*`.)*

---

## 1. Danh Sách Endpoint Xác Thực Tài Khoản Hiện Hành

Base path: `/api/v1/identity/auth`. Mọi response trả về theo chuẩn `ApiResponse<T>`.

| Bước | Method & Route | Payload / Query | Phản hồi thành công |
|---|---|---|---|
| Đăng ký tài khoản | `POST /auth/register` | `{ email, password, fullName, role }` (`Tenant` hoặc `Landlord`) | `202 Accepted` + `{ message }` |
| Xác nhận email (link) | `GET /auth/confirm-email` | `?userId=<long>&token=<string>` | `200 OK` + `{ message }` |
| Xác nhận email (API) | `POST /auth/confirm-email` | `{ userId, token }` | `200 OK` + `{ message }` |
| Gửi lại email xác nhận | `POST /auth/resend-confirmation` | `{ email }` | `200 OK` + `{ message }` |
| Yêu cầu quên mật khẩu | `POST /auth/forgot-password` | `{ email }` | `200 OK` + `{ message }` |
| Đặt lại mật khẩu | `POST /auth/reset-password` | `{ userId, token, newPassword }` | `200 OK` + `{ message }` |

---

## 2. Cơ Chế Hoạt Động Chi Tiết

1. **Đăng ký & Xác nhận email:**
   - `RegisterHandler` tạo `ApplicationUser` (`IdentityUser<long>`) và `UserProfile`, sinh token xác nhận email qua `UserManager.GenerateEmailConfirmationTokenAsync` (`IdentityAccountService.cs`), rồi gửi liên kết `{FrontendUrl}/verify-email?userId=...&token=...` qua `EmailSender`.
   - Khi chưa xác nhận email, đăng nhập trả về **`403 Forbidden`** với mã lỗi `Identity.EmailNotVerified`.
   - `ResendConfirmationHandler` chỉ cần `{ email }` (không yêu cầu nhập lại mật khẩu).
2. **Quên mật khẩu & Đặt lại mật khẩu (1 bước):**
   - `ForgotPasswordHandler` sinh token qua `UserManager.GeneratePasswordResetTokenAsync` và gửi liên kết `{FrontendUrl}/reset-password?userId=...&token=...`.
   - `ResetPasswordHandler` nhận trực tiếp `{ userId, token, newPassword }`, xác thực token, đặt lại mật khẩu, tăng `SecurityVersion` và thu hồi toàn bộ refresh token cũ (không có bước trung gian `verify-otp`).
3. **Chính sách lỗi & Rate Limiting:**
   - Token không hợp lệ hoặc hết hạn trả `400 Bad Request` với mã lỗi **`Identity.TokenInvalid`** (`IdentityErrors.cs`).
   - Dữ liệu đầu vào sai trả `400 Bad Request` (`Identity.ValidationFailed`).
   - Rate Limiting thực hiện in-memory bằng `RateLimitingSetup.cs` theo IP (`CF-Connecting-IP` hoặc `RemoteIpAddress`), trả `429 Too Many Requests` (`Identity.RateLimitExceeded`):
     - `auth-register` (áp dụng cho `/register` và `/resend-confirmation`): mặc định **100 requests / 15 phút**.
     - `auth-login` (`/login`): mặc định **100 requests / 1 phút**.
     - `auth-forgot` (`/forgot-password`): mặc định **30 requests / 15 phút**.

---

## 3. Giao Diện Frontend Đã Triển Khai

- `frontend/src/app/auth/login/page.tsx` (kèm tùy chọn `RememberMe`)
- `frontend/src/app/auth/register/page.tsx`
- `frontend/src/app/auth/forgot-password/page.tsx`
- `frontend/src/app/auth/verify-email/page.tsx` & `frontend/src/app/verify-email/page.tsx`
- `frontend/src/app/auth/reset-password/page.tsx` & `frontend/src/app/reset-password/page.tsx`
- `frontend/src/app/settings/page.tsx` (cài đặt hồ sơ, đổi mật khẩu, cài đặt thông báo)
- `frontend/src/features/auth/{AuthContext.tsx,RoleGuard.tsx}`
