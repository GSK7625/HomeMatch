# Hướng Dẫn Cấu Hình và Test Identity Bằng Docker + Swagger UI

> **Lưu ý về tên file:** Tên file vẫn giữ `..._SCALAR.md` để tương thích với các liên kết cũ, nhưng thực tế dự án hiện sử dụng **Native OpenAPI (`/openapi/v1.json`) + Swagger UI (`/swagger`)** qua `Swashbuckle.AspNetCore.SwaggerUI` (không còn dùng Scalar `/scalar/v1`).

Base path của cụm API xác thực & hồ sơ là `/api/v1/identity` (cộng với nhóm quản trị `/api/v1/admin/users`).

---

## 1. Cấu Hình Môi Trường & Email (`EmailSettings`)

Dự án dùng chung hệ thống Docker Compose ở thư mục gốc ([`compose.yaml`](../../compose.yaml)) gồm 4 container (`homematch-db`, `homematch-backend`, `homematch-frontend`, `homematch-nginx`).

| Thành phần | Giá trị trong Compose | Ghi chú |
|---|---|---|
| PostgreSQL + PostGIS | `db:5432` (host `127.0.0.1:5433` theo `.env.example`) | `Program.cs` tự chạy `MigrateAsync()` cho cả 8 `DbContext` + Seeders |
| Backend API | `127.0.0.1:5000` | Bật `/swagger` và `/openapi/v1.json` ở mọi môi trường |
| Frontend Next.js | `127.0.0.1:3000` | Đã có đủ màn hình `/auth/*`, `/verify-email`, `/reset-password`, `/settings` |

Các biến môi trường chính liên quan tới `Identity` trong `.env` (hoặc `dotnet user-secrets` khi chạy local không qua Docker):

```dotenv
# JWT Authentication
Jwt__Secret=<chuoi_ngau_nhien_toi_thieu_32_ky_tu>
Jwt__Issuer=HomeMatch
Jwt__Audience=HomeMatchApp

# Gmail SMTP (để trống nếu chỉ test local dev log)
EMAIL_SENDER_EMAIL=<gmail_gui_thu>
EMAIL_APP_PASSWORD=<gmail_app_password_16_ky_tu>
FRONTEND_URL=http://localhost:3000
```

> `IdentityModuleExtensions.cs` đọc cấu hình từ section `EmailSettings` (`SmtpServer`, `SmtpPort`, `SenderName`, `SenderEmail`, `AppPassword`, `EnableSsl`, `FrontendUrl`), đồng thời tự động fallback sang `Email:Smtp:*` và các biến `EMAIL_SENDER_EMAIL`, `EMAIL_APP_PASSWORD`, `FRONTEND_URL`. Nếu SMTP lỗi khi gửi thư, `EmailSender` ghi log lỗi và không trả `503`.

---

## 2. Khởi Động Hệ Thống Để Kiểm Thử

Tại thư mục gốc repository:

```powershell
# Tạo .env từ mẫu (nếu chưa có)
Copy-Item .env.example .env

# Cách 1: Chạy toàn bộ hệ thống qua Docker Compose
docker compose up -d --build

# Cách 2: Chỉ chạy DB Docker và chạy API local để debug
docker compose up -d db
dotnet run --project backend/src/HomeMatch.Api
```

Kiểm tra API sẵn sàng:
- Health Check: `http://localhost:5000/health` (`"status": "Healthy"`)
- Swagger UI: `http://localhost:5000/swagger`
- OpenAPI JSON: `http://localhost:5000/openapi/v1.json`

*(Lưu ý: Hệ thống không sử dụng `GET /auth/csrf`, header `X-CSRF-TOKEN`, hay cờ dòng lệnh `--initialize-identity`.)*

---

## 3. Luồng Kiểm Thử Xác Thực Thực Tế Trên Swagger UI

Tất cả API nghiệp vụ bọc dữ liệu trong `ApiResponse<T>` (`isSuccess`, `data`, `error`, `timestamp`).

### 3.1. Đăng ký tài khoản (`POST /api/v1/identity/auth/register`)
```json
{
  "email": "user@example.com",
  "password": "HomeMatch2026!",
  "fullName": "Nguyễn Văn Test",
  "role": "Tenant"
}
```
- `role` nhận `Tenant` hoặc `Landlord` (không cho tự đăng ký `Admin`).
- Thành công trả về **`202 Accepted`** kèm `{ "message": "..." }` và gửi email chứa link xác thực `FRONTEND_URL/verify-email?userId=...&token=...`.

### 3.2. Xác thực email (`GET` / `POST /api/v1/identity/auth/confirm-email`)
- `POST /api/v1/identity/auth/confirm-email` với body:
  ```json
  {
    "userId": 123,
    "token": "<token_tu_link_email>"
  }
  ```
- Hoặc gọi trực tiếp `GET /api/v1/identity/auth/confirm-email?userId=123&token=...`.
- Nếu cần gửi lại link kích hoạt: `POST /api/v1/identity/auth/resend-confirmation` với `{ "email": "user@example.com" }`.

### 3.3. Đăng nhập & Làm mới phiên
- **Đăng nhập (`POST /api/v1/identity/auth/login`):**
  ```json
  {
    "email": "user@example.com",
    "password": "HomeMatch2026!",
    "rememberMe": true
  }
  ```
  - Trả về `accessToken` (JWT 15 phút), `expiresIn`, `expiresAt`, `sessionExpiresAt` và đặt HttpOnly Refresh Cookie (`REMEMBER_ME` hạn **30 ngày** dạng persistent cookie nếu `rememberMe = true`; `REFRESH` hạn **24 giờ** dạng session cookie nếu `false`).
  - Nếu email chưa xác thực hoặc tài khoản bị khóa: trả `403 Forbidden` (`Identity.EmailNotVerified` / `Identity.AccountSuspended`).
- **Làm mới token (`POST /api/v1/identity/auth/refresh`):** Nhận refresh token từ HttpOnly Cookie hoặc body `{ "refreshToken": "..." }`, thực hiện Token Rotation.
- **Xem hồ sơ (`GET /api/v1/identity/me`):** Truyền Bearer token ở nút **Authorize** trên Swagger UI.
- **Đăng xuất:** `POST /api/v1/identity/auth/logout` (thu hồi phiên hiện tại và xóa cookie) hoặc `POST /api/v1/identity/auth/logout-all` (yêu cầu Bearer token, thu hồi toàn bộ phiên của tài khoản).

### 3.4. Quên mật khẩu & Đặt lại mật khẩu
1. `POST /api/v1/identity/auth/forgot-password` với `{ "email": "user@example.com" }` → gửi email chứa link `FRONTEND_URL/reset-password?userId=...&token=...`.
2. `POST /api/v1/identity/auth/reset-password` với `{ "userId": 123, "token": "...", "newPassword": "..." }` → đổi mật khẩu và thu hồi toàn bộ phiên cũ.
