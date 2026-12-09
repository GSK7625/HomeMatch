# Tài Liệu Đặc Tả Cơ Sở Dữ Liệu HomeMatch (EF Core — 8 Schemas / 36 Bảng)

> **Lưu ý về hiện trạng:** Tài liệu này phản ánh **schema thực tế đang được EF Core Code-First Migrations quản lý và khởi tạo** trong PostgreSQL 16 + PostGIS 3.4 (**8 schemas, 36 bảng**, đặt tên `snake_case`, khóa chính & tiền tệ dùng `BIGINT`/`long`, thời gian `timestamptz`).
> Bản thiết kế SQL tĩnh cũ tại [`infrastructure/database/init/HomeMatch_Database.sql`](../../infrastructure/database/init/HomeMatch_Database.sql) (44 bảng / 10 phân hệ) không được mount hay thực thi trong Docker/Backend và chỉ giữ lại để tham khảo ý tưởng mở rộng tương lai.

---

## 1. Tổng Quan 8 Schema Nghiệp Vụ

| STT | Schema | DbContext | Số bảng | Danh sách bảng thực tế |
| :---: | :--- | :--- | :---: | :--- |
| **1** | `identity` | `IdentityDbContext` | 9 | `users`, `roles`, `user_roles`, `user_claims`, `role_claims`, `user_logins`, `user_tokens`, `user_profiles`, `refresh_tokens` |
| **2** | `properties` | `PropertiesDbContext` | 8 | `properties`, `rooms`, `amenities`, `room_amenities`, `room_types`, `utility_tariffs`, `administrative_provinces`, `administrative_wards` |
| **3** | `listings` | `ListingsDbContext` | 7 | `listings`, `listing_images`, `saved_listings`, `listing_views`, `user_room_comparisons`, `listing_locations`, `violation_reports` |
| **4** | `viewings` | `ViewingsDbContext` | 2 | `viewing_appointments`, `virtual_viewings` |
| **5** | `messaging` | `MessagingDbContext` | 4 | `conversations`, `messages`, `message_drafts`, `leads` |
| **6** | `leasing` | `LeasingDbContext` | 2 | `contracts`, `deposit_transactions` |
| **7** | `billing` | `BillingDbContext` | 3 | `invoices`, `payments`, `utility_readings` |
| **8** | `notifications` | `NotificationsDbContext` | 1 | `notifications` |

Mỗi schema có bảng `__EFMigrationsHistory` riêng để theo dõi lịch sử migration độc lập theo module.

---

## 2. Đặc Tả Chi Tiết Theo Từng Schema

### 2.1. Schema `identity` (9 bảng — ASP.NET Core Identity + JWT Refresh)
- **`identity.users`**: Kế thừa `IdentityUser<long>` (`19` cột), bổ sung các trường nghiệp vụ như `status` (`int`), `security_version` và thông tin tài khoản chuẩn ASP.NET Identity; phân quyền tách sang `roles`/`user_roles` (không còn cột `role` trực tiếp trên `users`).
- **`identity.roles`**, **`identity.user_roles`**, **`identity.user_claims`**, **`identity.role_claims`**, **`identity.user_logins`**, **`identity.user_tokens`**: Hệ thống bảng chuẩn của ASP.NET Core Identity với khóa chính `BIGINT`.
- **`identity.user_profiles`**: Hồ sơ mở rộng (`user_id`, `full_name`, `avatar_url`, `date_of_birth`, `gender`, `notify_email`, `notify_sms`, `notify_push`, `updated_at`).
- **`identity.refresh_tokens`**: Quản lý Refresh Token và Remember Me (`token_hash`, `token_type` như `REFRESH`/`REMEMBER_ME`, `revoked_at`, `replaced_by_token_hash`, `device_info`, `ip_address`, `expires_at`, `created_at`). *(Xác nhận email và đặt lại mật khẩu dùng token của ASP.NET Core Identity thay cho bảng OTP auth riêng).*

### 2.2. Schema `properties` (8 bảng — Nhà trọ, Phòng, Tiện ích & Địa giới)
- **`properties.administrative_provinces`** (`code` `VARCHAR(20)` PK) & **`properties.administrative_wards`** (`code` `VARCHAR(20)` PK): Dữ liệu địa giới hành chính sau sắp xếp đơn vị hành chính (seed **34 tỉnh/TP** và **3.321 xã/phường** theo `PropertiesDataSeeder.cs`).
- **`properties.properties`**: Thông tin khu trọ/tòa nhà (`landlord_id`, `province_code`, `ward_code`, `latitude`, `longitude`, `deleted_at` soft delete; không chứa cột `geom`).
- **`properties.rooms`**: Phòng cho thuê (`property_id`, `room_type_id`, trạng thái `AVAILABLE`/`RENTED`, hỗ trợ soft delete `deleted_at`, `deletion_requested_at`).
- **`properties.room_types`**: Danh mục loại phòng (seed 5 loại phòng mặc định).
- **`properties.amenities`** & **`properties.room_amenities`**: Danh mục tiện ích dùng `is_active` (seed 19 tiện ích mặc định) và bảng nối phòng–tiện ích.
- **`properties.utility_tariffs`**: Biểu giá dịch vụ điện/nước/vệ sinh/gửi xe (`CLEANING`, `PARKING`, cách tính `FREE`..., sử dụng `created_at`).

### 2.3. Schema `listings` (7 bảng — Tin đăng, Tìm kiếm PostGIS & Báo cáo)
- **`listings.listings`**: Tin đăng cho thuê (mặc định `status = 'DRAFT'`, có `house_rules`, `revision`, `reviewed_by`, `reviewed_at`, `rejection_reason`, `deleted_at`; `slug` không ràng buộc `UNIQUE`).
- **`listings.listing_locations`**: Lưu bản sao tọa độ địa lý phục vụ tìm kiếm không gian với cột `coordinates` kiểu **`geography(Point, 4326)`** kèm **GiST index** (`ST_DWithin`).
- **`listings.listing_images`**: URL/metadata ảnh tin đăng lưu trên Cloudflare R2.
- **`listings.saved_listings`**: Danh sách tin yêu thích của `Tenant`.
- **`listings.listing_views`**: Lịch sử lượt xem tin đăng phục vụ thống kê và mục phòng đã xem.
- **`listings.user_room_comparisons`**: Danh sách phòng đang so sánh của người dùng.
- **`listings.violation_reports`**: Báo cáo vi phạm đối với `LISTING` hoặc `LANDLORD`.

### 2.4. Schema `viewings` (2 bảng — Lịch xem phòng)
- **`viewings.viewing_appointments`**: Lịch hẹn xem phòng (`tenant_id`, `listing_id`, `appointment_time`, `duration_minutes`, `notes`, `status`, `cancelled_by`, `cancelled_reason`, `remind_at`, `is_reminded`, `created_at`, `updated_at`).
- **`viewings.virtual_viewings`**: Thông tin phòng họp trực tuyến gắn với lịch hẹn xem online.

### 2.5. Schema `messaging` (4 bảng — Hội thoại Realtime & Leads)
- **`messaging.conversations`**: Hội thoại giữa `initiator_id` và `recipient_id`; sử dụng 2 cột tính toán lưu trữ `user_min_id = LEAST(initiator_id, recipient_id)` và `user_max_id = GREATEST(initiator_id, recipient_id)` cùng unique index `uq_conversations_listingchat` để chống trùng hội thoại cho cùng một tin đăng.
- **`messaging.messages`**: Tin nhắn trong hội thoại.
- **`messaging.message_drafts`**: Bản nháp tin nhắn theo hội thoại và người dùng.
- **`messaging.leads`**: Quản lý khách hàng tiềm năng của chủ nhà (`source`, trạng thái chăm sóc).

### 2.6. Schema `leasing` (2 bảng — Hợp đồng thuê & Tiền cọc)
- **`leasing.contracts`** (`29` cột): Hợp đồng thuê phòng (`contract_code` unique, `room_id`, `tenant_id`, `landlord_id`, `start_date`, `end_date`, `monthly_rent` `BIGINT`, `deposit_amount` `BIGINT`, `deposit_status` `PENDING`/`PAID`/`REFUNDED`/`FORFEITED`, `billing_due_day`, `contract_file_url`, `document_snapshot` `JSONB`, `document_version`, `status` với 11 trạng thái vòng đời, chữ ký điện tử `landlord_signed_at`/`tenant_signed_at`/`signed_document_hash`, bàn giao phòng `handover_due_at`/`handover_confirmed_at`/`actual_occupancy_end_date`) và ràng buộc `EXCLUDE USING gist` (`ex_contracts_room_no_overlap`) ngăn chồng lấn thời gian thuê cùng phòng.
- **`leasing.deposit_transactions`**: Lịch sử giao dịch tiền cọc (`RECEIVED`, `REFUNDED`, `DEDUCTED`, `amount` `BIGINT`, `recorded_by`).

### 2.7. Schema `billing` (3 bảng — Hóa đơn, VNPay & Chỉ số điện nước)
- **`billing.invoices`**: Hóa đơn tiền phòng/dịch vụ (`landlord_id`, `tenant_id`, `room_id`, `property_id`, `total_amount` `BIGINT`, `paid_at`, `cancel_reason`, `cancelled_at`).
- **`billing.payments`** (`18` cột): Giao dịch thanh toán tích hợp cổng VNPay (mã giao dịch, trạng thái, chữ ký/phản hồi callback).
- **`billing.utility_readings`**: Ghi nhận chỉ số & chi phí điện, nước, dịch vụ (`property_id`, `landlord_id`, `tenant_id`, `electricity_old`/`new`/`unit_price`, `service_cost`, `updated_at`).

### 2.8. Schema `notifications` (1 bảng)
- **`notifications.notifications`**: Thông báo in-app (`user_id`, `title`, `content`, `type`, `reference_type`, `reference_id`, `is_read`, `created_at`).

---

## 3. Database Objects Thực Tế Trong Migrations

Các đối tượng SQL bổ sung đang được tạo qua migration của module `Leasing` (`20261109150000_InitialLeasingSchemaAndConstraints.cs`):

1. **Trigger (`1`):** `trg_sync_contract_room_status` trên `leasing.contracts` (kèm trigger function `public.fn_trg_sync_contract_room_status()`) — tự động chuyển `properties.rooms.status` sang `'RENTED'` và ẩn tin đăng `PUBLISHED` khi hợp đồng kích hoạt, hoặc trả phòng về `'AVAILABLE'` khi hoàn tất/chấm dứt bàn giao xong.
2. **Stored Procedure (`1`):** `leasing.sp_process_daily_contract_expiration_and_reminders()` — xử lý chuyển trạng thái hợp đồng hết hạn, quá hạn bàn giao, hết hạn ký và tin đăng hết hạn.
3. **View (`1`):** `public.vw_expiring_contracts_in_30_days` — tổng hợp hợp đồng `ACTIVE` sắp hết hạn trong 30 ngày kèm thông tin người thuê, phòng và nhà trọ.
