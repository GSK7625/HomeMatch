# Identity: Kiến Trúc, Luồng Code và Ranh Giới Module

Tài liệu này mô tả cấu trúc mã nguồn thực tế hiện nay của module **Identity** trong hệ thống **HomeMatch Modular Monolith** (.NET 10).

---

## 1. Vị Trí Của `Identity` Trong Hệ Sinh Thái 8 Module

Cả **8 module nghiệp vụ** trong `backend/src/Modules/` đều đã được triển khai đầy đủ (có `Domain`, `Application`, `Infrastructure`, `Presentation`, `DbContext` riêng và Migrations):

| Module | Vai trò sở hữu | Schema DB |
|---|---|---|
| `Identity` | Tài khoản ASP.NET Identity (`long`), vai trò, JWT, Refresh Token, hồ sơ, gửi email xác thực, tổng quan người thuê, quản trị người dùng | `identity` |
| `Properties` | Nhà trọ, phòng trọ, tiện ích, loại phòng, biểu giá, địa giới hành chính | `properties` |
| `Listings` | Tin đăng cho thuê, tìm kiếm PostGIS, ảnh R2, yêu thích, so sánh, báo cáo vi phạm | `listings` |
| `Viewings` | Lịch xem phòng trực tiếp & trực tuyến | `viewings` |
| `Messaging` | Hội thoại, tin nhắn, bản nháp, leads & SignalR `ChatHub` | `messaging` |
| `Leasing` | Hợp đồng thuê phòng, chữ ký điện tử, tiền cọc | `leasing` |
| `Billing` | Chỉ số điện nước, hóa đơn, thanh toán VNPay | `billing` |
| `Notifications` | Thông báo in-app trong DB (`INotificationPublisher`) | `notifications` |

- **Lưu ý về gửi email:** Việc gửi email xác thực đăng ký và đặt lại mật khẩu nằm **trực tiếp bên trong module `Identity`** (`IEmailSender` → `EmailSender.cs`), không đi qua `Notifications` (`Notifications` chỉ đảm nhiệm thông báo in-app và đẩy realtime thông qua `INotificationRealtimeNotifier`).
- **Giao tiếp liên module:** Thực hiện đồng bộ in-process thông qua các interface trong `backend/src/HomeMatch.Shared/Contracts/` (`IIdentityUserReader`, `IUserNotificationPreferenceReader`, `ITenantListingActivityReader`, `IViewingStatsReader`, `IMessagingStatsReader`, v.v.).

---

## 2. Cấu Trúc 4 Tầng Bên Trong Module `Identity`

```text
backend/src/Modules/Identity/
├── Domain/
│   ├── Constants/IdentityErrors.cs          # Mã lỗi chuẩn (Identity.*)
│   ├── Entities/
│   │   ├── RefreshToken.cs                  # Quản lý refresh token & RememberMe
│   │   └── UserProfile.cs                   # Hồ sơ mở rộng & cấu hình thông báo
│   └── Validation/                          # Chuẩn hóa / luật validation domain
├── Application/
│   ├── Features/                            # Vertical Slice (Command/Query + Handler + Validator)
│   │   ├── Auth/                            # Register, ConfirmEmail, ResendConfirmation, Login, RefreshToken, Logout, LogoutAll, ForgotPassword, ResetPassword
│   │   ├── Profile/                         # GetCurrentUser, UpdateProfile, ChangePassword, NotificationSettings
│   │   ├── TenantOverview/                  # GetTenantDashboard, GetViewedListings
│   │   └── Admin/                           # GetAdminUsers, SetUserLockStatus
│   └── Interfaces/                          # IIdentityAccountService, IEmailSender, IJwtTokenService, IRefreshTokenRepository...
├── Infrastructure/
│   ├── Identity/                            # ApplicationUser, ApplicationRole, IdentityAccountService, IdentityOtpService
│   ├── Persistence/
│   │   ├── IdentityDbContext.cs             # Schema "identity" (9 bảng)
│   │   ├── Migrations/                      # Migration khởi tạo: 20261104110000_InitialIdentitySchema.cs
│   │   ├── Repositories/                    # RefreshTokenRepository, UserProfileRepository...
│   │   └── Seed/IdentityDataSeeder.cs       # Seed roles & 3 tài khoản mẫu
│   └── Services/                            # EmailSender (SMTP), JwtTokenService, IdentityUserReader...
├── Presentation/
│   ├── Endpoints/
│   │   ├── Auth/AuthEndpoints.cs            # /api/v1/identity/auth/*
│   │   ├── Profile/ProfileEndpoints.cs      # /api/v1/identity/me, /change-password, /me/notification-settings
│   │   ├── Profile/TenantOverviewEndpoints.cs # /api/v1/identity/tenant/*
│   │   └── Admin/AdminUsersEndpoints.cs     # /api/v1/admin/users/*
│   └── Security/                            # CookieAuthHelper.cs, RateLimitingSetup.cs
└── IdentityModuleExtensions.cs              # AddIdentityModule() & MapIdentityEndpoints()
```

---

## 3. Điểm Khởi Động & Luồng Xử Lý Một Request

1. **Đăng ký & Khởi tạo trong `Program.cs`:**
   - `Program.cs` gọi `AddIdentityModule(builder.Configuration)` (cùng 7 module còn lại) để đăng ký `IdentityDbContext`, ASP.NET Core Identity, JWT Bearer (kèm đọc `?access_token=` cho `/api/v1/messaging/hub` và `/hubs`), Rate Limiting (`AddIdentityRateLimiting`) và cấu hình `EmailSettings`.
   - Khi khởi động (trừ môi trường `Testing`), `Program.cs` tự động chạy `MigrateAsync()` cho cả 8 `DbContext` và gọi `IdentityDataSeeder.SeedRolesAsync` / `SeedDefaultUsersAsync`.
   - Cuối pipeline, `Program.cs` gọi `app.MapIdentityEndpoints()` để gắn toàn bộ nhóm route dưới `/api/v1/identity` và `/api/v1/admin/users`.
2. **Luồng thực thi điển hình (ví dụ `POST /api/v1/identity/auth/login`):**
   - `AuthEndpoints.cs` nhận `LoginRequest`, gắn `UserAgent` + `RemoteIpAddress` rồi gọi `LoginHandler`.
   - `LoginHandler` validate qua `LoginValidator`, xác thực thông tin đăng nhập và trạng thái email qua `IIdentityAccountService`, sinh Access Token JWT (15 phút) qua `IJwtTokenService`, lưu `RefreshToken` (`REMEMBER_ME` 30 ngày hoặc `REFRESH` 24 giờ) qua `IRefreshTokenRepository`.
   - Endpoint đặt HttpOnly cookie qua `CookieAuthHelper.SetRefreshTokenCookie` và bọc response trong `ApiResponse.Success(...)`.
