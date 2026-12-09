# Hướng Dẫn Chạy Dự Án HomeMatch Bằng Docker

Tài liệu này hướng dẫn chi tiết cách thiết lập, khởi chạy và triển khai toàn bộ hệ thống **HomeMatch** (Backend ASP.NET Core .NET 10 Modular Monolith, Frontend Next.js 15, PostgreSQL 16 + PostGIS và Nginx Reverse Proxy) thông qua Docker & Docker Compose.

---

## 1. Yêu Cầu Tiên Quyết (Prerequisites)

- **Hệ điều hành:** Windows 10/11 (hỗ trợ WSL2), macOS hoặc Linux.
- **Docker Desktop:** Phiên bản 24.0+ trở lên (kèm Docker Compose v2+). Đảm bảo **Docker Desktop đang chạy** trước khi thực hiện các lệnh bên dưới.
- **Git:** Đã clone repository HomeMatch về máy cục bộ.

---

## 2. Cấu Trúc Container & Port Mapping

Hệ thống bao gồm **4 container** hoạt động trên cùng một Docker bridge network (`homematch-network`), định nghĩa tại [`compose.yaml`](../../compose.yaml):

| Container Name | Service | Image / Base | Cổng Nội Bộ | Bind trên Host (Mặc định) | Vai trò |
|---|---|---|---|---|---|
| `homematch-db` | `db` | `postgis/postgis:16-3.4` | `5432` | `127.0.0.1:${POSTGRES_PORT:-5432}` (`.env.example` đặt `5433`) | PostgreSQL 16 + PostGIS (8 Schemas EF Core) |
| `homematch-backend` | `backend` | .NET 10 SDK / ASP.NET Runtime | `5000` | `127.0.0.1:${API_PORT:-5000}` | Modular Monolith REST API + SignalR Hub |
| `homematch-frontend` | `frontend` | Node.js 22 Alpine (Next.js Standalone) | `3000` | `127.0.0.1:${FRONTEND_PORT:-3000}` | Giao diện Next.js 15 App Router |
| `homematch-nginx` | `nginx` | `nginx:alpine` | `80`, `443` | `${NGINX_PORT:-80}`, `${NGINX_SSL_PORT:-443}` | Reverse Proxy (HTTP/HTTPS, API & WebSocket) |

> [!NOTE]
> - Bên trong mạng nội bộ `homematch-network`, các service giao tiếp bằng tên service và cổng nội bộ (Backend → DB qua `Host=db;Port=5432`; Frontend → Backend qua `http://backend:5000`).
> - Trên host, `db`, `backend` và `frontend` đều chỉ bind `127.0.0.1`, còn `nginx` mở `80` và `443`, hỗ trợ chuyển đổi cấu hình qua biến `NGINX_CONF` (`nginx.conf` cho HTTP local hoặc `nginx.ssl.conf` cho HTTPS production) và mount `./infrastructure/nginx/ssl:/etc/nginx/ssl:ro`.
> - Nếu chạy mà không có `.env`, `compose.yaml` mặc định `ASPNETCORE_ENVIRONMENT=Production` và `POSTGRES_PORT=5432`.

---

## 3. Cấu Hình Biến Môi Trường (.env)

Tạo file `.env` tại thư mục gốc repository từ file mẫu [`.env.example`](../../.env.example):

```bash
# Trên Windows PowerShell:
Copy-Item .env.example .env

# Trên Linux / macOS / Git Bash:
cp .env.example .env
```

Các nhóm biến chính trong `.env.example` (80 dòng) gồm:
- **Database:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT=5433`, `POSTGRES_HOST=db`, `ConnectionStrings__DefaultConnection`.
- **Backend & Security:** `ASPNETCORE_ENVIRONMENT`, `ASPNETCORE_URLS`, `API_PORT=5000`, `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`, `Jwt__Secret` (tối thiểu 32 ký tự trên production), `Jwt__Issuer`, `Jwt__Audience`, `Jwt__ExpirationMinutes`, `Jwt__ClockSkewSeconds`, `Cors__AllowedOrigins__0..4`.
- **Email SMTP:** `EMAIL_SENDER_EMAIL`, `EMAIL_APP_PASSWORD`, `Email__Smtp__Host`, `Email__Smtp__Port`, `Email__Smtp__FromName` (để trống nếu chỉ test local log).
- **Frontend & Nginx:** `FRONTEND_PORT=3000`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL`, `API_INTERNAL_URL=http://backend:5000`, `NGINX_PORT=80`, `NGINX_SSL_PORT=443`, `NGINX_CONF=nginx.conf` (đổi sang `nginx.ssl.conf` khi chạy SSL).
- **Dịch vụ tích hợp & Jobs:** `R2_*` (Cloudflare R2 Object Storage), `VNPAY_*` (cổng thanh toán VNPay), `BILLING_JOB_INTERVAL_MINUTES=30`.

---

## 4. Khởi Chạy Hệ Thống & Cơ Chế Tự Động Khởi Tạo

### 4.1. Khởi động toàn bộ dịch vụ (Local / Dev Full-Stack)

Tại thư mục gốc dự án:

```bash
docker compose up -d --build
```

**Quy trình tự động diễn ra khi khởi động:**
1. **`homematch-db`:** Mount volume `postgres_data:/var/lib/postgresql/data` (không tự mount script SQL tĩnh trong `infrastructure/database/init/`).
2. **`homematch-backend`:** Chờ `db` báo `healthy`, sau đó `Program.cs` tự động thực thi (ở mọi môi trường trừ `Testing`):
   - `MigrateAsync()` cho **cả 8 DbContext**: `IdentityDbContext`, `PropertiesDbContext`, `ListingsDbContext`, `ViewingsDbContext`, `MessagingDbContext`, `NotificationsDbContext`, `LeasingDbContext`, `BillingDbContext` (tự tạo **8 schema / 36 bảng**).
   - `PropertiesDataSeeder.SeedAsync`: Tự động nạp dữ liệu nền (34 tỉnh/TP, 3.321 xã/phường, 19 tiện ích, 5 loại phòng).
   - `IdentityDataSeeder`: Tự động khởi tạo 3 vai trò (`ADMIN`, `LANDLORD`, `TENANT`) và 3 tài khoản mẫu.
3. **`homematch-frontend` & `homematch-nginx`:** Đợi service phụ thuộc `healthy` rồi khởi chạy giao diện Next.js Standalone và cổng Reverse Proxy.

### 4.2. Danh sách Tài Khoản Mẫu (Tự động Seed khi chạy)

| Vai trò | Email đăng nhập | Mật khẩu | Họ tên hiển thị |
|---|---|---|---|
| **Người thuê (Tenant)** | `tenant@homematch.vn` | `Password123@` | Trần Bình An (Người Thuê) |
| **Chủ nhà (Landlord)** | `landlord@homematch.vn` | `Password123@` | Nguyễn Văn Hoàng (Chủ Trọ) |
| **Quản trị viên (Admin)** | `admin@homematch.vn` | `Password123@` | Quản Trị Viên Hệ Thống |

### 4.3. Khởi động riêng Database (Dành cho Dev chạy code trực tiếp trên Host)

```bash
docker compose up -d db
```
*(Lúc này chuỗi kết nối mặc định trong `backend/src/HomeMatch.Api/appsettings.Development.json` trỏ về `Host=localhost;Port=5433`.)*

### 4.4. Triển khai Production VPS (Prebuilt GHCR Images)

Trên môi trường production, kết hợp [`compose.yaml`](../../compose.yaml) và [`compose.prod.yaml`](../../compose.prod.yaml) (bắt buộc khai báo `POSTGRES_PASSWORD` và `Jwt__Secret` trong `.env`):

```bash
# Chạy script triển khai tự động trên VPS
./infrastructure/scripts/deploy.sh
```

Script `deploy.sh` tự động thực hiện:
1. Ghi nhận Image ID đang chạy để phục vụ rollback nếu có lỗi.
2. Chạy [`infrastructure/scripts/backup.sh`](../../infrastructure/scripts/backup.sh) để sao lưu database trước khi migrate.
3. Kéo image dựng sẵn từ GHCR (`docker compose -f compose.yaml -f compose.prod.yaml pull backend frontend`) và khởi động lại với `--no-build`.
4. Kiểm tra `/health` của backend; nếu quá số lần thử vẫn không healthy sẽ tự **rollback** về image trước đó.

---

## 5. Kiểm Tra Hoạt Động & Kết Nối

### 5.1. Kiểm tra trạng thái & Healthcheck

```bash
docker compose ps
```
Cả 4 container (`homematch-db`, `homematch-backend`, `homematch-frontend`, `homematch-nginx`) đều ở trạng thái `Up`, trong đó `db`, `backend` và `frontend` có healthcheck báo `(healthy)`.

### 5.2. Kiểm tra Logs & Database

```bash
# Xem logs
docker compose logs -f
docker logs -f homematch-backend

# Liệt kê 8 schema và các bảng EF Core
docker exec homematch-db psql -U homematch_user -d homematch_db -c "\dn"
docker exec homematch-db psql -U homematch_user -d homematch_db -c "\dt *.*"
```

### 5.3. Đường Dẫn (Endpoints) Web & API

- **Giao diện Web (Qua Nginx cổng 80):** [http://localhost](http://localhost)
- **Giao diện Web (Trực tiếp cổng 3000):** [http://localhost:3000](http://localhost:3000)
- **Swagger UI (Tài liệu & Test API):** [http://localhost:5000/swagger](http://localhost:5000/swagger)
- **OpenAPI v1 JSON Spec:** [http://localhost:5000/openapi/v1.json](http://localhost:5000/openapi/v1.json)
- **Backend Health Check:** [http://localhost:5000/health](http://localhost:5000/health)
- **Backend System Status:** [http://localhost:5000/api/v1/system/status](http://localhost:5000/api/v1/system/status)

---

## 6. Dừng & Dọn Dẹp Môi Trường

```bash
# Dừng containers nhưng giữ nguyên dữ liệu database (volume postgres_data)
docker compose down

# Dừng và xóa sạch dữ liệu để reset & seed lại từ đầu
docker compose down -v
docker compose up -d --build
```

---

## 7. Xử Lý Sự Cố Thường Gặp (Troubleshooting)

1. **`failed to connect to the docker API at npipe...`:** Mở **Docker Desktop** và đợi trạng thái *Engine running*.
2. **`Bind for 127.0.0.1:5432 failed: port is already allocated` (hoặc `80`, `3000`, `5000`):** Tắt tiến trình đang chiếm cổng hoặc đổi cổng tương ứng trong `.env` (`POSTGRES_PORT=5433`, `NGINX_PORT=8080`, ...).
3. **Code mới chưa cập nhật trong container:** Chạy `docker compose up -d --build --force-recreate`.
