# Thiết Kế Database - HomeMatch (PostgreSQL + PostGIS)

## 1. Chiến lược Database: One Database, Multiple Schemas

HomeMatch sử dụng **một PostgreSQL database duy nhất (`homematch_db`) với 8 schema độc lập** tương ứng với 8 module nghiệp vụ (tổng cộng **36 bảng** được quản lý hoàn toàn qua EF Core Code-First Migrations):

| Schema | Số bảng | Danh sách bảng thực tế (`snake_case`) |
|---|---:|---|
| `identity` | 9 | `users`, `roles`, `user_roles`, `user_claims`, `role_claims`, `user_logins`, `user_tokens`, `user_profiles`, `refresh_tokens` |
| `properties` | 8 | `properties`, `rooms`, `amenities`, `room_amenities`, `room_types`, `utility_tariffs`, `administrative_provinces`, `administrative_wards` |
| `listings` | 7 | `listings`, `listing_images`, `saved_listings`, `listing_views`, `user_room_comparisons`, `listing_locations` (PostGIS), `violation_reports` |
| `viewings` | 2 | `viewing_appointments`, `virtual_viewings` |
| `messaging` | 4 | `conversations`, `messages`, `message_drafts`, `leads` |
| `leasing` | 2 | `contracts`, `deposit_transactions` |
| `billing` | 3 | `invoices`, `payments`, `utility_readings` |
| `notifications` | 1 | `notifications` |

## 2. Tận dụng PostGIS trong Module `Listings`

- Tọa độ địa lý phục vụ tìm kiếm tin đăng được lưu tại bảng `listings.listing_locations` (cột `coordinates` kiểu `geography(Point, 4326)`) kèm spatial index `GIST`.
- Truy vấn bán kính sử dụng `ST_DWithin` (`IsWithinDistance` trong EF Core NetTopologySuite).
- Bảng `properties.properties` lưu tọa độ dạng số thực `latitude` / `longitude` phục vụ quản lý tài sản gốc.

## 3. Lưu trữ Media & Assets

- Không lưu file nhị phân vào PostgreSQL.
- Ảnh bất động sản/tin đăng và file hợp đồng PDF được lưu trên **Cloudflare R2** (qua `AWSSDK.S3`).
- PostgreSQL chỉ lưu URL/object key và metadata liên quan.

## 4. Quy chuẩn Thiết kế Bảng & Dữ liệu

- **Quy ước đặt tên:** Schema viết thường (`identity`, `properties`, v.v.); tên bảng và tên cột dùng `snake_case`.
- **Khóa chính (ID):** Sử dụng `BIGINT` (`long`, identity/auto-increment) cho toàn bộ thực thể nghiệp vụ ở cả 8 module; riêng bảng danh mục địa chính (`administrative_provinces`, `administrative_wards`) dùng mã `VARCHAR(20)`.
- **Thời gian:** Lưu theo chuẩn UTC, kiểu dữ liệu `timestamptz` (ngày hiệu lực hợp đồng/hóa đơn dùng `date`).
- **Tiền tệ:** Sử dụng kiểu `BIGINT` (`long`), đơn vị VND.
- **Ranh giới quan hệ liên module:** Trong EF Core, giữa các module chỉ lưu ID tham chiếu (`BIGINT`); không định nghĩa Foreign Key hay Navigation Property xuyên schema. *(Lưu ý vận hành: migration của `leasing` có `trg_sync_contract_room_status`, `public.vw_expiring_contracts_in_30_days` và `leasing.sp_process_daily_contract_expiration_and_reminders` đồng bộ trạng thái phòng/tin đăng trực tiếp ở tầng PostgreSQL).*

## 5. Quy tắc Migrations

- Mỗi module tự quản lý `DbContext`, migrations và model snapshot trong project của mình.
- Lịch sử migration được lưu trữ độc lập trong từng schema qua bảng `__EFMigrationsHistory`.
- Không sửa đổi migration đã được áp dụng trên môi trường dùng chung.
- Khi khởi động API, `HomeMatch.Api/Program.cs` tự động chạy `MigrateAsync()` cho **cả 8 `DbContext`** (kèm `PropertiesDataSeeder` và `IdentityDataSeeder`) ở mọi môi trường trừ `Testing`. *(File SQL tĩnh tại `infrastructure/database/init/HomeMatch_Database.sql` chỉ mang tính tham khảo thiết kế ban đầu và không được mount vào Docker).*
