# Tiêu Chuẩn Thư Viện & Package Backend HomeMatch

Tài liệu này xác định danh mục các NuGet packages được sử dụng trong toàn bộ giải pháp Backend HomeMatch (.NET 10). Mọi việc bổ sung package mới đều phải qua thảo luận và thống nhất theo quy định tại [AGENTS.md](../../AGENTS.md).

---

## 1. Nền Tảng Cốt Lõi (.NET Runtime)
- **Target Framework:** `net10.0`
- **Ngôn ngữ:** C# 14 / .NET 10 Native Minimal API
- **Nullability:** `<Nullable>enable</Nullable>`
- **Implicit Usings:** `<ImplicitUsings>enable</ImplicitUsings>`

---

## 2. Danh Mục Packages Đang Cài Đặt Thực Tế (Installed)

Các package hiện diện trực tiếp trong các file `.csproj` của repository:

| Package | Phiên bản | Project sử dụng | Mục đích |
|---|---|---|---|
| `Microsoft.AspNetCore.OpenApi` | `10.0.13` | `HomeMatch.Api` | OpenAPI engine cho .NET 10 (`/openapi/v1.json`) |
| `Swashbuckle.AspNetCore.SwaggerUI` | `7.2.0` | `HomeMatch.Api` | Giao diện tài liệu API tương tác tại `/swagger` |
| `Microsoft.EntityFrameworkCore.Design` | `10.0.14` | `HomeMatch.Api` (`PrivateAssets=all`) | EF Core Migrations tooling |
| `Microsoft.EntityFrameworkCore` | `10.0.14` | 8 Business Modules | Core EF Core engine |
| `Microsoft.AspNetCore.Identity.EntityFrameworkCore` | `10.0.14` | `Identity` | Tích hợp ASP.NET Core Identity với EF Core |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | `10.0.14` | `Identity` | Xác thực JWT Bearer tokens (REST & SignalR query string) |
| `FluentValidation.DependencyInjectionExtensions` | `11.11.0` | `Identity` | Đã cài đặt trong `Identity` (hiện validator vẫn đang viết bằng static helper) |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | `10.0.3` | 8 Business Modules | PostgreSQL Provider cho EF Core |
| `Npgsql.EntityFrameworkCore.PostgreSQL.NetTopologySuite` | `10.0.3` | `Listings` | PostGIS spatial queries cho EF Core |
| `AWSSDK.S3` | `3.7.415.14` | `Listings`, `Leasing` | Lưu trữ và ký URL media/tài liệu trên Cloudflare R2 (S3-compatible) |
| `Microsoft.AspNetCore.Mvc.Testing` | `10.0.13` | `HomeMatch.IntegrationTests` | `WebApplicationFactory` chạy Integration Tests |
| `Microsoft.NET.Test.Sdk` | `18.11.0` | `UnitTests`, `IntegrationTests` | Test runner SDK |
| `xunit` | `2.9.3` | `UnitTests`, `IntegrationTests` | xUnit testing framework |
| `xunit.runner.visualstudio` | `4.0.1` | `UnitTests`, `IntegrationTests` | Test runner adapter |
| `coverlet.collector` | `10.1.0` | `UnitTests`, `IntegrationTests` | Thu thập code coverage |

---

## 3. Packages Đang Đề Xuất / Cân Nhắc (Under Proposal)

| Package | Mục đích đề xuất | Ghi chú |
|---|---|---|
| `Testcontainers.PostgreSql` | Tự động dựng container PostgreSQL khi chạy Integration Test | Yêu cầu Docker daemon khi chạy test; hiện `IntegrationTests` đang cấu hình chạy trực tiếp với PostgreSQL/Test DB. |

---

## 4. Các Thư Viện Chưa Đưa Vào Mặc Định (Cần Phê Duyệt Trước Khi Dùng)

Để tránh over-engineering, code phình to và khó debug:
1. **MediatR / MassTransit:** Chưa sử dụng; ưu tiên viết class handler trực tiếp và gọi interface in-process qua `HomeMatch.Shared/Contracts`.
2. **AutoMapper / Mapster:** Chưa sử dụng; viết code ánh xạ tường minh (explicit mapping) để có type safety tốt hơn và không có runtime overhead.
3. **FluentValidation (áp dụng toàn hệ thống):** Dù `Identity` đã có `FluentValidation.DependencyInjectionExtensions` (`11.11.0`), các module hiện vẫn kiểm tra validation trực tiếp tại DTO/Presentation hoặc static validator trả `Error?`.
4. **Third-party Result Libraries:** Đã xây dựng sẵn `Result` và `Result<T>` chuẩn hóa nhẹ trong `HomeMatch.Shared/Common`.
