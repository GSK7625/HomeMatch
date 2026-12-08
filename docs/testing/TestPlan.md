# Kế Hoạch Kiểm Thử Backend — HomeMatch (Test Plan)

Tài liệu này mô tả phạm vi, chiến lược, cách tổ chức mã nguồn kiểm thử, quy trình xuất báo cáo thực thi và cách đối chiếu minh chứng kiểm thử cho phần Backend của dự án **HomeMatch** (.NET 10 Modular Monolith + Clean Architecture + PostgreSQL 16 / PostGIS).

---

## 1. Mục tiêu và Phạm vi kiểm thử

### 1.1 Mục tiêu
- Đảm bảo tính đúng đắn của các quy tắc nghiệp vụ cốt lõi (Domain invariants) và các Use Case (Application Command/Query Handlers).
- Bảo vệ tự động ranh giới kiến trúc **Modular Monolith** (cấm tham chiếu chéo giữa 8 module) và chiều phụ thuộc **Clean Architecture** (`Domain -> Application -> Infrastructure -> Presentation`).
- Xác minh toàn bộ HTTP pipeline (Authentication JWT, RBAC Authorization theo role `Tenant`/`Landlord`/`Admin`, Exception/Validation `ApiResponse<T>`, header `X-Trace-Id`) hoạt động đúng như thiết kế.
- Kiểm chứng khả năng áp dụng EF Core Migrations, ràng buộc Database (Unique Index) và truy vấn không gian địa lý PostGIS (`ST_DWithin`) khi cấu hình môi trường PostgreSQL + PostGIS.

### 1.2 Phạm vi
- **Khối lõi dùng chung:** `HomeMatch.Shared` (`ApiResponse<T>`, `Result`, `Result<T>`, `Error`), `HomeMatch.Api` (Host, Middleware, RBAC Policies).
- **8 Module nghiệp vụ:** `Identity`, `Properties`, `Listings`, `Viewings`, `Messaging`, `Leasing`, `Billing`, `Notifications`.

---

## 2. Cấu trúc Tổ chức & Phân tách 3 Lớp Minh chứng

Hệ thống kiểm thử của HomeMatch tách bạch 3 phần để dễ bảo trì và đối chiếu:

```text
HomeMatch/
├── docs/testing/                      # 01. Tài liệu kế hoạch, kịch bản & báo cáo kiểm thử
│   ├── TestPlan.md                    #     Kế hoạch kiểm thử tổng thể (tài liệu này)
│   ├── TestCases.xlsx                 #     4 sheets: Test Plan, Test Cases (129), Execution, Summary
│   └── TestReport.md                  #     Báo cáo kết quả thực thi khớp số liệu từ file .trx
│
├── backend/tests/                     # 02. Mã nguồn Automated Tests (.NET 10 / xUnit 2.9.3)
│   ├── UnitTests/
│   │   ├── Architecture/              #     Architecture Tests (System.Reflection)
│   │   ├── Shared/                    #     Shared Common Contracts & Result/ApiResponse
│   │   └── <Module>/                  #     Phân chia theo từng module trong 8 modules
│   │       ├── Domain/                #     Kiểm thử thực thể & bất biến Domain (không dùng Fake)
│   │       ├── Application/<Feature>/ #     Kiểm thử từng Use Case / Handler độc lập
│   │       └── Fakes/                 #     Manual Fakes dùng chung nội bộ module
│   └── IntegrationTests/
│       ├── Infrastructure/            #     HomeMatchApiFactory, PostgresIntegrationFactAttribute
│       ├── Security/                  #     HTTP Pipeline, Auth (401), RBAC (403), Validation (400)
│       └── Database/                  #     EF Core Migrations, Unique Indexes & PostGIS
│
└── backend/TestResults/               # 03. Kết quả xuất ra từ test runner (.trx - gitignored)
    ├── unit-tests.trx
    └── integration-tests.trx
```

---

## 3. Chiến lược Kiểm thử theo Tầng

| Loại kiểm thử | Trait Filter | Thư mục mã nguồn | Phương pháp & Phụ thuộc | Mục đích chính |
|---|---|---|---|---|
| **Architecture Tests** | `Category=Architecture` | `UnitTests/Architecture/` | `System.Reflection` thuần, không cần DB | Khóa ranh giới 8 module, chiều phụ thuộc Domain/Application và convention `ModuleExtensions`. |
| **Domain Unit Tests** | `Category=Unit` | `UnitTests/<Module>/Domain/` | Pure C# unit test, **không dùng Mock/Fake** | Kiểm tra state machine, tính toán, kiểm tra tràn số và bất biến Entity. |
| **Application Unit Tests** | `Category=Unit` | `UnitTests/<Module>/Application/` | Dùng Manual Fakes trong `Fakes/` cho Repository & Contracts | Kiểm tra luồng Use Case, ownership, mã lỗi `Result<T>`, side-effect thông báo/email. |
| **HTTP / RBAC Integration Tests** | `Category=Integration` | `IntegrationTests/Security/` | `WebApplicationFactory<Program>` + JWT Bearer giả lập | Kiểm tra Middleware, `X-Trace-Id`, mã lỗi `400`/`401`/`403` và envelope `ApiResponse<T>`. |
| **Database / PostGIS Integration Tests** | `Category=Postgres` | `IntegrationTests/Database/` | PostgreSQL 16 + PostGIS thật qua `TEST_CONNECTION_STRING` | Kiểm tra Migration 8 schema, Partial Unique Index và truy vấn không gian `ST_DWithin`. |
| **Manual / E2E Tests** | *N/A* | `docs/testing/TestCases.xlsx` (`MN001`–`MN008`) | Thực thi thủ công trên trình duyệt / Sandbox | Xác minh luồng UI Next.js, Leaflet Map, SignalR 2 tab, Cloudflare R2 và VNPay Sandbox. |

---

## 4. Công cụ và Môi trường Kiểm thử

- **Runtime & SDK:** .NET 10 (`net10.0`).
- **Test Framework:** `xUnit 2.9.3`, `xunit.runner.visualstudio 4.0.1`, `Microsoft.NET.Test.Sdk 18.11.0`.
- **Integration Host:** `Microsoft.AspNetCore.Mvc.Testing 10.0.13` (`HomeMatchApiFactory` cấu hình môi trường `Testing`, vô hiệu hóa các `IHostedService` nền của module khi test HTTP/RBAC).
- **Code Coverage:** `coverlet.collector 10.1.0`.
- **Quy chuẩn CSDL Integration Test:** Không dùng EF Core InMemory hay SQLite để thay thế cho bài test PostGIS/Constraint; các bài test DB dùng `[PostgresIntegrationFact]` và tự động skip an toàn nếu chưa cấu hình biến môi trường `TEST_CONNECTION_STRING`.

---

## 5. Hướng dẫn Thực thi & Xuất Báo cáo Minh chứng (`.trx`)

Các lệnh chạy từ thư mục gốc repository:

```powershell
# 1. Build toàn bộ giải pháp Backend
dotnet build backend/HomeMatch.sln

# 2. Chạy toàn bộ test suite (Unit + Architecture + Integration)
dotnet test backend/HomeMatch.sln --no-build --verbosity normal

# 3. Chạy lọc theo từng phân loại (Trait)
dotnet test backend/HomeMatch.sln --no-build --filter "Category=Unit"
dotnet test backend/HomeMatch.sln --no-build --filter "Category=Architecture"
dotnet test backend/HomeMatch.sln --no-build --filter "Category=Integration"

# 4. Xuất file báo cáo .trx phục vụ đối chiếu và lưu trữ minh chứng
dotnet test backend/tests/UnitTests/HomeMatch.UnitTests.csproj --no-build `
  --logger "trx;LogFileName=unit-tests.trx" `
  --results-directory backend/TestResults

dotnet test backend/tests/IntegrationTests/HomeMatch.IntegrationTests.csproj --no-build `
  --logger "trx;LogFileName=integration-tests.trx" `
  --results-directory backend/TestResults
```

> **Lưu ý khi chạy Database Integration Tests với PostgreSQL + PostGIS thật:**
> Thiết lập biến môi trường `TEST_CONNECTION_STRING` trỏ tới instance PostgreSQL 16 có cài extension `postgis` trước khi chạy `IntegrationTests`:
> ```powershell
> $env:TEST_CONNECTION_STRING = "Host=localhost;Port=5432;Database=homematch_test;Username=postgres;Password=postgres"
> dotnet test backend/tests/IntegrationTests/HomeMatch.IntegrationTests.csproj --no-build --filter "Category=Postgres"
> ```

---

## 6. Quy trình Đối chiếu Minh chứng

1. Mở [TestCases.xlsx](TestCases.xlsx) (sheet `Test Cases`) để tra cứu `Test ID` (`AR001`..`MN008`), kịch bản kiểm thử và tên `Automated Test Method` tương ứng.
2. Đối chiếu trực tiếp trạng thái (`PASS` / `SKIPPED`), thời lượng thực thi và kết quả chi tiết trong `backend/TestResults/unit-tests.trx` và `backend/TestResults/integration-tests.trx`.
3. Xem tổng hợp số liệu phiên chạy mới nhất tại [TestReport.md](TestReport.md).
