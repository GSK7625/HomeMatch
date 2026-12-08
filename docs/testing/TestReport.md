# Báo Cáo Kết Quả Kiểm Thử Backend — HomeMatch (Test Report)

Tài liệu này ghi nhận **kết quả thực thi thực tế** của bộ kiểm thử tự động Backend HomeMatch, đối chiếu trực tiếp từ 2 file kết quả `.trx` sinh ra bởi `dotnet test` (không làm giả hoặc suy diễn số liệu).

---

## 1. Thông tin Phiên Chạy (Execution Metadata)

| Thông tin | Chi tiết |
|---|---|
| **Nhánh Git** | `feature/backend-testing-suite` |
| **SDK / Runtime** | `.NET SDK 10.0.402` (`net10.0`) trên Windows |
| **Phiên Unit & Architecture Tests** | `2026-12-08T22:23:20+07:00` → `2026-12-08T22:23:30+07:00` (duration runner: `3 s`) |
| **Phiên Integration Tests** | `2026-12-08T22:23:32+07:00` → `2026-12-08T22:23:46+07:00` (duration runner: `9 s`) |
| **File minh chứng `.trx`** | `backend/TestResults/unit-tests.trx`, `backend/TestResults/integration-tests.trx` |
| **Bảng đối chiếu chi tiết** | [TestCases.xlsx](TestCases.xlsx) *(4 sheets: 294 Automated + 8 Manual = 302 cases)* |

---

## 2. Tổng hợp Kết quả Thực thi

### 2.1 Theo Test Project (khớp trực tiếp `.trx`)

| Test Suite | File `.trx` | Total | Executed | Passed | Failed | Skipped | Tỉ lệ Pass |
|---|---|---:|---:|---:|---:|---:|---:|
| **HomeMatch.UnitTests** *(259 Unit + 4 Architecture)* | `backend/TestResults/unit-tests.trx` | **263** | 263 | **263** | 0 | 0 | **100.0%** |
| **HomeMatch.IntegrationTests** *(28 RBAC + 3 Postgres)* | `backend/TestResults/integration-tests.trx` | **31** | 28 | **28** | 0 | **3** | **90.3%** *(100% trên số đã chạy)* |
| **Tổng Automated Tests** | — | **294** | **291** | **291** | **0** | **3** | **99.0%** *(100% trên 291 case đã chạy)* |

> Ngoài 294 automated tests khớp 1-1 với `.trx`, bộ [TestCases.xlsx](TestCases.xlsx) có định nghĩa thêm **8 kịch bản Manual / E2E** (`MN001`–`MN008`) cho UI Next.js, SignalR, Cloudflare R2, VNPay Sandbox và chạy PostgreSQL thực tế; các case này được ghi nhận trung thực là **`NOT RUN`** trong phiên tự động.

### 2.2 Kết quả theo Lọc `Trait` (`dotnet test --filter`)

| Lệnh lọc | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| `--filter "Category=Unit"` | 259 | **259** | 0 | 0 |
| `--filter "Category=Architecture"` | 4 | **4** | 0 | 0 |
| `--filter "Category=Integration"` | 31 | **28** | 0 | 3 |

---

## 3. Phân rã Kết quả theo từng Module & Nhóm Kiểm thử

| Mã nhóm | Module / Phạm vi | Tầng kiểm thử | Automated Total | Passed | Failed | Skipped | Manual (`NOT RUN`) | Thư mục kiểm thử |
|---|---|---|---:|---:|---:|---:|---:|---|
| `AR` | **Architecture** | Architecture | 4 | 4 | 0 | 0 | 0 | `backend/tests/UnitTests/Architecture/` |
| `SH` | **Shared** | Common / Envelope | 9 | 9 | 0 | 0 | 0 | `backend/tests/UnitTests/Shared/` |
| `ID` | **Identity** | Application (Handlers + Validators) | 57 | 57 | 0 | 0 | 1 | `backend/tests/UnitTests/Identity/` |
| `PR` | **Properties** | Application (Properties, Rooms, Tariffs, Catalogs) | 35 | 35 | 0 | 0 | 1 | `backend/tests/UnitTests/Properties/` |
| `LS` | **Listings** | Application (Listings, Moderation, Validators, Reports) | 73 | 73 | 0 | 0 | 1 | `backend/tests/UnitTests/Listings/` |
| `VW` | **Viewings** | Application | 4 | 4 | 0 | 0 | 0 | `backend/tests/UnitTests/Viewings/` |
| `MS` | **Messaging** | Application | 5 | 5 | 0 | 0 | 1 | `backend/tests/UnitTests/Messaging/` |
| `LE` | **Leasing** | Domain (20) + Application (32) | 52 | 52 | 0 | 0 | 1 | `backend/tests/UnitTests/Leasing/` |
| `BL` | **Billing** | Domain (3) + Application (18) | 21 | 21 | 0 | 0 | 1 | `backend/tests/UnitTests/Billing/` |
| `NT` | **Notifications** | Application | 3 | 3 | 0 | 0 | 1 | `backend/tests/UnitTests/Notifications/` |
| `SC` | **Security (HTTP / RBAC)** | Presentation / Security | 28 | 28 | 0 | 0 | 0 | `backend/tests/IntegrationTests/Security/` |
| `DB` | **Database & PostGIS** | Infrastructure / DB | 3 | 0 | 0 | **3** | 1 | `backend/tests/IntegrationTests/Database/` |
| — | **Tổng cộng** | — | **294** | **291** | **0** | **3** | **8** | — |

---

## 4. Giải trình 3 Test Cases ở Trạng thái `SKIPPED`

3 test trong `HomeMatch.IntegrationTests.Database.DatabaseConstraintsAndPostGisTests` hiện mang trạng thái **`NotExecuted` (`SKIPPED`)**:

1. `DB001` — `AllModuleMigrations_ShouldApplyCleanlyToPostgresAndPostGis`
2. `DB002` — `BillingUniqueIndexes_ShouldRejectDuplicateActiveInvoiceAndPendingPayment`
3. `DB003` — `PostGisSpatialSearch_ShouldFilterListingsWithinRadius`

- **Lý do thực tế (trích từ `.trx`):** `"Bỏ qua do chưa cấu hình biến môi trường TEST_CONNECTION_STRING trỏ tới PostgreSQL/PostGIS."`
- **Cơ chế hoạt động:** Attribute `[PostgresIntegrationFact]` tự động kiểm tra biến môi trường `TEST_CONNECTION_STRING` trước khi thực thi để tránh lỗi kết nối giả khi chạy Unit/RBAC ở môi trường chưa bật PostgreSQL + PostGIS.
- **Cách kích hoạt chạy thật:** Dựng PostgreSQL 16 + PostGIS và truyền `TEST_CONNECTION_STRING`, sau đó chạy lại:
  ```powershell
  $env:TEST_CONNECTION_STRING = "Host=localhost;Port=5432;Database=homematch_test;Username=postgres;Password=postgres"
  dotnet test backend/tests/IntegrationTests/HomeMatch.IntegrationTests.csproj --no-build --logger "trx;LogFileName=integration-tests.trx" --results-directory backend/TestResults
  ```

---

## 5. Ghi nhận Kỹ thuật từ Architecture Tests

Bài kiểm thử `ModularMonolithArchitectureTests` đã kiểm tra toàn bộ 8 module và ghi nhận các điểm nợ kỹ thuật có sẵn trong mã nguồn `backend/src/` (đang được khóa bằng `knownLegacyViolations` để ngăn phát sinh mới):

1. **Application → Infrastructure (`Identity`):** `ResendConfirmationHandler`, `RegisterHandler`, `ForgotPasswordHandler` đang inject `IOptions<EmailSettings>` từ `HomeMatch.Modules.Identity.Infrastructure.Services`.
2. **Application → EF Core (`Billing`):** Interface `IBillingDbContext` trong `Billing.Application.Interfaces` đang expose trực tiếp `DbSet<T>`.
3. **Ghi chú thêm:** 6 Auth handlers trong `Identity.Application` gọi helper tĩnh `TokenHasher` ở tầng `Identity.Infrastructure.Services`, và `LandlordDashboardService` đang nằm ở `Billing.Infrastructure.Services`.

---

## 6. Checklist Minh chứng Bảo vệ Đồ án

- [x] **Test Plan:** [docs/testing/TestPlan.md](TestPlan.md)
- [x] **Bảng Test Cases & Mapping chi tiết:** [docs/testing/TestCases.xlsx](TestCases.xlsx) (4 sheets, 302 cases đã đồng bộ khớp `.trx`)
- [x] **Báo cáo Kết quả Thực thi:** [docs/testing/TestReport.md](TestReport.md)
- [x] **Source code Unit Tests + Architecture Tests:** `backend/tests/UnitTests/` (263 tests Passed)
- [x] **Source code Integration Tests:** `backend/tests/IntegrationTests/` (28 Security/RBAC Passed + 3 Database/PostGIS)
- [x] **File `.trx` đối chiếu:** `backend/TestResults/unit-tests.trx` & `backend/TestResults/integration-tests.trx`
- [ ] **Chạy 3 Postgres/PostGIS tests với DB thật (`TEST_CONNECTION_STRING`)** để chuyển `DB001`–`DB003` từ `SKIPPED` sang `PASS`
- [ ] **Thực thi & chụp ảnh minh chứng 8 kịch bản Manual/E2E (`MN001`–`MN008`)** nếu hội đồng yêu cầu kiểm thử giao diện
