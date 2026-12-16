# HomeMatch — Nền Tảng Tìm Kiếm & Quản Lý Nhà Trọ

[![.NET 10](https://img.shields.io/badge/.NET-10.0-512BD4?logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![Next.js 15.1](https://img.shields.io/badge/Next.js-15.1-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16%20%2B%20PostGIS%203.4-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Nginx](https://img.shields.io/badge/Nginx-Reverse%20Proxy-009639?logo=nginx&logoColor=white)](https://nginx.org/)

Monorepo gồm **Next.js 15 Frontend** và **ASP.NET Core (.NET 10) Modular Monolith Backend** theo kiến trúc **Clean Architecture**, hỗ trợ tìm kiếm phòng trọ theo bán kính tọa độ (PostGIS + Leaflet), chat realtime (SignalR), thanh toán VNPay và quản lý cho thuê trọn vòng đời.

---

## 1. Công nghệ & Kiến trúc

| Thành phần | Công nghệ & Chi tiết hiện tại |
| :--- | :--- |
| **Frontend** | Next.js 15.1 (App Router, standalone build), React 19, TypeScript, Tailwind CSS 3.4, Leaflet, Lucide Icons, native `fetch` + WebSocket SignalR client |
| **Backend** | ASP.NET Core (.NET 10), Modular Monolith + Clean Architecture, EF Core 10, SignalR (`ChatHub`), Native OpenAPI (`/openapi/v1.json`) + Swagger UI (`/swagger`) |
| **Database** | PostgreSQL 16 + PostGIS 3.4 — 8 schema độc lập (36 bảng), truy vấn không gian `geography(Point, 4326)` + GiST index |
| **Tích hợp** | Cloudflare R2 (`AWSSDK.S3`), VNPay (thanh toán hóa đơn), Gmail SMTP (email xác thực & hợp đồng) |
| **Hạ tầng & CI/CD** | Docker Compose (`compose.yaml`, `compose.prod.yaml`), Nginx (`nginx.conf` / `nginx.ssl.conf`), GitHub Actions CI/CD → GHCR → VPS (`homematch2005.id.vn`) |

**8 module Backend độc lập** (`Identity`, `Properties`, `Listings`, `Viewings`, `Messaging`, `Leasing`, `Billing`, `Notifications`): không tham chiếu chéo `DbContext` hay entity nội bộ, giao tiếp qua `HomeMatch.Shared/Contracts`.

---

## 2. Cấu trúc Repository

```text
HomeMatch/
├── frontend/                  # Next.js 15 (src/app, components, features, lib, types, tests, Dockerfile)
├── backend/                   # .NET 10 Modular Monolith (HomeMatch.sln, Dockerfile)
│   ├── src/HomeMatch.Api/     # Host API, middleware, OpenAPI & Swagger UI
│   ├── src/HomeMatch.Shared/  # Shared contracts, ApiResponse<T>, Result<T>
│   ├── src/Modules/           # 8 module: Identity, Properties, Listings, Viewings, Messaging, Leasing, Billing, Notifications
│   └── tests/                 # UnitTests & IntegrationTests (xUnit)
├── infrastructure/
│   ├── nginx/                 # nginx.conf (HTTP) & nginx.ssl.conf (HTTPS)
│   ├── database/init/         # Script SQL tham khảo
│   └── scripts/               # deploy.sh (pull GHCR, backup, rollback) & backup.sh
├── .github/workflows/         # ci.yml & cd.yml
├── docs/                      # Tài liệu kiến trúc, API, database, hướng dẫn
├── compose.yaml               # Docker Compose (DB, Backend, Frontend, Nginx)
├── compose.prod.yaml          # Override kéo prebuilt GHCR images cho production
├── .env.example               # Mẫu biến môi trường
├── AGENTS.md                  # Quy chuẩn phát triển cho AI Agent & đội ngũ
└── README.md
```

---

## 3. Khởi chạy & Triển khai

### Full-stack với Docker Compose (Khuyến nghị)
```bash
cp .env.example .env
docker compose up -d --build
```

Địa chỉ truy cập:
- **Ứng dụng qua Nginx:** [http://localhost](http://localhost)
- **Frontend (Direct):** [http://localhost:3000](http://localhost:3000)
- **Swagger UI:** [http://localhost:5000/swagger](http://localhost:5000/swagger) (OpenAPI JSON: [http://localhost:5000/openapi/v1.json](http://localhost:5000/openapi/v1.json))
- **Health Check:** [http://localhost:5000/health](http://localhost:5000/health)
- **PostgreSQL + PostGIS:** `localhost:5433` (theo `.env.example`; mặc định `compose.yaml` là `5432`)

### Local Development
```bash
# 1. Khởi động PostgreSQL + PostGIS
docker compose up -d db

# 2. (Tùy chọn) Cấu hình Gmail SMTP bằng .NET User Secrets
dotnet user-secrets set "EmailSettings:SenderEmail" "your_email@gmail.com" --project backend/src/HomeMatch.Api
dotnet user-secrets set "EmailSettings:AppPassword" "your_app_password" --project backend/src/HomeMatch.Api

# 3. Chạy Backend (tự động migrate 8 DbContext & seed dữ liệu mặc định)
dotnet run --project backend/src/HomeMatch.Api

# 4. Chạy Frontend (mở terminal mới)
cd frontend && npm install && npm run dev
```

### Production VPS & CI/CD
- **Tự động:** Push lên `main` hoặc tag `v*.*.*` sẽ kích hoạt [cd.yml](.github/workflows/cd.yml) để build/push image lên GHCR, quét Trivy và deploy qua SSH.
- **Thủ công trên VPS** (đã tạo `.env` sản xuất):
  ```bash
  ./infrastructure/scripts/deploy.sh
  ```
  Script dùng `compose.yaml` + `compose.prod.yaml`, tự backup database, kéo prebuilt image từ GHCR, kiểm tra `/health` và tự rollback nếu lỗi.

---

## 4. Build & Kiểm thử

```bash
dotnet build backend/HomeMatch.sln
dotnet test backend/HomeMatch.sln
cd frontend && npm run build
```

---

## 5. Tài liệu & Quy chuẩn đóng góp

- Quy chuẩn chung: [AGENTS.md](AGENTS.md)
- Tài liệu kỹ thuật: [Kiến trúc Modular Monolith](docs/architecture/modular-monolith.md), [API Guidelines](docs/api/api-guidelines.md), [Database Schema](docs/database/schema-design.md), [Docker Setup](docs/guides/docker-setup.md), [GitHub Actions](docs/guides/github-actions-setup.md)
- Quy tắc Git bắt buộc:
  - Không commit/push trực tiếp lên `main`; dùng nhánh `feature/<module-name>-<task-name>`.
  - Commit message **1 dòng tiếng Việt không dấu**, không viết body: `git commit -m "cap nhat giao dien trang chu"`.
  - Tạo Pull Request để review trước khi merge.
