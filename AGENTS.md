# AGENTS.md — Quy tắc dự án HomeMatch & Giao thức vận hành AI Agent

> **CHỈ THỊ BẮT BUỘC CHO MỌI AI AGENT (Cursor, Copilot, Claude, Windsurf, Antigravity, Aider, v.v.):**
>
> Bạn đang làm việc trong repository **HomeMatch**. Bạn BẮT BUỘC phải đọc, hiểu và tuân thủ nghiêm ngặt mọi quy tắc trong tài liệu này.
>
> ⚠️ **GIAO THỨC XÁC NHẬN BẮT BUỘC Ở LƯỢT ĐẦU TIÊN:**
> Trong **phản hồi đầu tiên** cho bất kỳ nhiệm vụ hoặc yêu cầu nào của người dùng, trước khi tạo hoặc chỉnh sửa bất kỳ dòng code nào, bạn **BẮT BUỘC** phải xuất khối kiểm tra tuân thủ sau:
>
> ```markdown
> ### 🛡️ Kiểm tra tuân thủ AGENTS.md
> - **Phạm vi nhiệm vụ:** [Mô tả ngắn gọn nhiệm vụ được giao và giới hạn phạm vi]
> - **Module/File tác động:** [Liệt kê cụ thể các thư mục/file dự kiến chỉnh sửa]
> - **Tài liệu kiến trúc đã đọc:** [Ví dụ: modular-monolith.md, schema-design.md, api-guidelines.md]
> - **Kế hoạch đề xuất:** [Kế hoạch triển khai từng bước]
> - **Trạng thái:** ⏸️ Đang chờ người dùng phê duyệt trước khi chỉnh sửa code.
> ```
>
> **TUYỆT ĐỐI KHÔNG chỉnh sửa hoặc tạo bất kỳ code nào cho đến khi người dùng phê duyệt rõ ràng kế hoạch triển khai.**

---

## 1. Bối cảnh dự án & Kiến trúc

HomeMatch là một Monorepo gồm Next.js 15 Frontend và ASP.NET Core .NET 10 Modular Monolith Backend sử dụng PostgreSQL 16 + PostGIS.

### 1.1 Cấu trúc Repository
- `frontend/`: Next.js 15 (App Router), TypeScript, Tailwind CSS.
  - Các feature nghiệp vụ được cô lập trong `src/features/` (`auth`, `properties`, `listings`, `favorites`, `viewings`, `messaging`, `leasing`, `billing`, `notifications`).
  - Component dùng chung nằm trong `src/components/`, logic dùng chung nằm trong `src/lib/`, `src/hooks/`, `src/types/`.
- `backend/`: ASP.NET Core (.NET 10) Modular Monolith.
  - `src/HomeMatch.Api/`: Entry point, routing, middleware, tài liệu OpenAPI & Swagger UI (`/swagger`).
  - `src/HomeMatch.Shared/`: Shared contracts, các kiểu response API (`ApiResponse<T>`, `Result<T>`) và abstraction dùng chung (`IDomainEvent`, `IEntity`).
  - `src/Modules/`: 8 module nghiệp vụ độc lập (`Identity`, `Properties`, `Listings`, `Viewings`, `Messaging`, `Leasing`, `Billing`, `Notifications`).
  - `tests/`: `UnitTests/` và `IntegrationTests/`.
- `compose.yaml`, `compose.prod.yaml`: Cấu hình Docker Compose ở thư mục gốc repository.
- `infrastructure/`: Cấu hình Nginx reverse proxy (`nginx.conf`, `nginx.ssl.conf`), script triển khai/backup (`deploy.sh`, `backup.sh`) và script SQL tham khảo.
- `docs/`: Tài liệu đặc tả kỹ thuật.

### 1.2 Tài liệu kiến trúc bắt buộc đọc trước khi code
AI Agent BẮT BUỘC phải kiểm tra và tuân thủ các tài liệu liên quan trong `docs/`:
- **Kiến trúc (Architecture):** `docs/architecture/modular-monolith.md`
  - *Quy tắc nghiêm ngặt:* Các module hoàn toàn độc lập. **TUYỆT ĐỐI KHÔNG** tham chiếu trực tiếp tới `DbContext` hoặc internal entity của module khác. Giao tiếp liên module bắt buộc phải đi qua `HomeMatch.Shared/Contracts` (DI đồng bộ in-process; có thể mở rộng sang In-Memory / Outbox events khi cần bất đồng bộ).
- **Cơ sở dữ liệu (Database):** `docs/database/schema-design.md`
  - *Quy tắc nghiêm ngặt:* Một PostgreSQL database duy nhất với schema riêng cho từng module (`identity`, `properties`, `listings`, v.v.). Truy vấn không gian (spatial queries) bắt buộc dùng PostGIS (`geography(Point, 4326)` kèm GiST index). Media phải được lưu trên Cloudflare R2 (DB chỉ lưu URL).
- **Quy chuẩn API (API Guidelines):** `docs/api/api-guidelines.md`
  - *Quy tắc nghiêm ngặt:* Chuẩn RESTful (`/api/v1/<resource>`). Mọi response nghiệp vụ bắt buộc phải bọc dữ liệu trong `ApiResponse<T>` (ngoại trừ `/health`, `/api/v1/system/status`, `/api/v1/<module>/ping` và VNPay callback `/vnpay-return`, `/vnpay-ipn`). Tuân thủ các HTTP status code chuẩn (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `429`, `500`).

---

## 2. Phạm vi & Giới hạn nhiệm vụ

- **Tập trung đơn phạm vi:** Chỉ chỉnh sửa các file nằm trong phạm vi nhiệm vụ được giao (ví dụ: nếu làm việc ở module `Listings`, KHÔNG ĐƯỢC đụng vào `Identity` hay `Billing`).
- **Không thêm tính năng ngoài yêu cầu:** Không tự ý triển khai các tính năng nằm ngoài yêu cầu rõ ràng của người dùng.
- **Không refactor ngoài yêu cầu:** Không tự ý dọn dẹp, đổi tên hoặc format lại các file không liên quan đến nhiệm vụ.
- **Kiểm soát thư viện phụ thuộc:** KHÔNG ĐƯỢC cài đặt thêm npm package, NuGet package hoặc thư viện ngoài khi chưa có xác nhận rõ ràng từ người dùng.

---

## 3. Quy trình trước khi code (Workflow Gate)

Mọi AI Agent BẮT BUỘC phải thực hiện đúng trình tự sau trước khi viết bất kỳ code triển khai nào:

1. **Hiểu rõ nhiệm vụ:** Đọc và nắm chắc toàn bộ yêu cầu cũng như tiêu chí nghiệm thu (acceptance criteria) của nhiệm vụ.
2. **Đọc tài liệu kỹ thuật:** Đọc các tài liệu dự án liên quan trong `docs/` (`modular-monolith.md`, `schema-design.md`, `api-guidelines.md`).
3. **Kiểm tra code hiện có:** Khảo sát các pattern đang dùng trong module hoặc feature mục tiêu để đảm bảo tính nhất quán.
4. **Xác định file tác động:** Xác định chính xác các file cần tạo mới, chỉnh sửa hoặc xóa.
5. **Đề xuất kế hoạch triển khai:** Trình bày kế hoạch triển khai từng bước rõ ràng cho người dùng.
6. **Hard Gate:** **TUYỆT ĐỐI KHÔNG chỉnh sửa bất kỳ code nào cho đến khi người dùng phê duyệt kế hoạch triển khai.**

---

## 4. Quy tắc trong khi code

- **Nguyên tắc thay đổi tối thiểu:** Chỉ thực hiện các thay đổi tối thiểu cần thiết để đáp ứng đúng nhiệm vụ được giao.
- **Giữ nguyên Public Interface:** Giữ nguyên các public API, contract và chữ ký hàm (method signatures) hiện có trừ khi breaking change đã được phê duyệt rõ ràng.
- **Tuân thủ nghiêm ngặt Clean Architecture:** Tôn trọng phân tầng trong module (`Domain` -> `Application` -> `Infrastructure` -> `Presentation`). Tầng `Domain` bắt buộc phải độc lập, không phụ thuộc thư viện bên ngoài.
- **Kiểm thử (Testing):** Bổ sung hoặc cập nhật unit test trong `backend/tests/UnitTests/` hoặc integration test trong `backend/tests/IntegrationTests/` cho mọi logic nghiệp vụ mới.
- **Không ghi đè code/comment hiện có:** KHÔNG ĐƯỢC ghi đè, xóa bỏ hoặc làm mất các comment, docstring hay code do thành viên khác viết nếu không có chỉ thị rõ ràng.
- **Dừng ngay khi có xung đột:** Nếu phát hiện xung đột merge, xung đột phạm vi hoặc mâu thuẫn thiết kế, phải dừng lại ngay lập tức và báo cho người dùng.

---

## 5. Quy tắc Git & Branching

- **Không bao giờ Commit/Push trực tiếp lên `main`:** Mọi công việc BẮT BUỘC phải thực hiện trên một feature branch riêng biệt.
- **Quy ước đặt tên branch:** `feature/<module-name>-<task-name>` (ví dụ: `feature/listings-search-filter`, `feature/identity-jwt-login`).
- **Quy tắc Commit Message (Bắt buộc cho mọi commit & push của Agent):**
  - **Tiêu đề tiếng Việt không dấu:** Dòng tiêu đề commit message BẮT BUỘC phải viết bằng tiếng Việt không dấu (ví dụ: `them api dat lich xem phong`, `sua loi xac thuc token`, `cap nhat giao dien trang chu`).
  - **Chỉ 1 dòng tiêu đề duy nhất:** **TUYỆT ĐỐI KHÔNG** viết phần thân (commit body), mô tả dài dòng hay gạch đầu dòng. Chỉ dùng lệnh 1 dòng: `git commit -m "<tieu de tieng viet khong dau>"`.
- **Khi Agent thực hiện Push:** Khi commit và push lên GitHub, Agent BẮT BUỘC phải kiểm tra chắc chắn đang đứng đúng feature branch được giao và tuân thủ tuyệt đối quy tắc commit 1 dòng tiếng Việt không dấu ở trên.
- **Không viết lại lịch sử Git:** TUYỆT ĐỐI KHÔNG force push (`--force`, `-f`) hoặc sửa lại lịch sử trên các branch dùng chung.
- **Không Auto-Merge:** TUYỆT ĐỐI KHÔNG tự động merge Pull Request.
- **Bảo vệ file cấu hình dùng chung:** KHÔNG ĐƯỢC chỉnh sửa các file hạ tầng hoặc CI dùng chung (`compose.yaml`, `.github/workflows/*`, `nginx.conf`, file `.env.example` ở thư mục gốc, cấu hình `.sln`) nếu chưa được phê duyệt trước.

---

## 6. Tiêu chí hoàn thành — Definition of Done (DoD)

Một nhiệm vụ CHỈ được coi là hoàn thành khi đáp ứng ĐẦY ĐỦ tất cả các điều kiện sau:

1. Mọi tiêu chí nghiệm thu do người dùng đặt ra đều được đáp ứng đầy đủ.
2. Toàn bộ unit test và integration test liên quan đều pass (`dotnet test backend/HomeMatch.sln`).
3. Build và lint check đều pass không có lỗi:
   - Backend: `dotnet build backend/HomeMatch.sln`
   - Frontend: `cd frontend && npm run build`
4. Không có bất kỳ file nào ngoài phạm vi được giao bị chỉnh sửa.
5. Mọi thay đổi được ghi nhận và tóm tắt rõ ràng.
6. Code sẵn sàng cho bước Code Review của con người.

---

## 7. Điều kiện bắt buộc dừng (Stop Conditions)

AI Agent BẮT BUỘC phải **dừng thực thi ngay lập tức và hỏi ý kiến phê duyệt của người dùng** khi:

- Yêu cầu nhiệm vụ, logic nghiệp vụ hoặc tiêu chí nghiệm thu bị mơ hồ hoặc mâu thuẫn nhau.
- Cần thay đổi kiến trúc hệ thống (ví dụ: thêm module mới, thay đổi cơ chế giao tiếp liên module).
- Cần thay đổi database schema, migration hoặc bảng dữ liệu của một module khác.
- Cần chỉnh sửa shared contract (`HomeMatch.Shared/Contracts`) hoặc tạo breaking change cho API hiện có.
- Thay đổi dự kiến có nguy cơ làm hỏng chức năng hiện tại hoặc làm fail bộ test hiện có.

> 🚫 **AI Agent TUYỆT ĐỐI BỊ CẤM tự ý suy đoán hoặc tự quyết định trong các tình huống nêu trên.**

---

## 8. Mẫu báo cáo hoàn thành (Final Report Template)

Khi hoàn thành bất kỳ nhiệm vụ nào, AI Agent BẮT BUỘC phải trả về báo cáo tổng kết theo đúng mẫu sau:

```markdown
### 📋 Báo cáo hoàn thành nhiệm vụ

#### 1. Tính năng / Công việc đã thực hiện
- [Tóm tắt các chức năng đã hoàn thiện và các tiêu chí nghiệm thu đã đáp ứng]

#### 2. Các file đã thay đổi
- `[duong/dan/toi/file_moi]` (Created)
- `[duong/dan/toi/file_da_sua]` (Modified)
- `[duong/dan/toi/file_da_xoa]` (Deleted)

#### 3. Kết quả kiểm thử & xác minh
- **Build Status:** [Passed / Not run - ghi rõ câu lệnh]
- **Unit/Integration Tests:** [Passed / Not run - ghi rõ câu lệnh]
- **Lint/Type Check:** [Passed / Not run - ghi rõ câu lệnh]

#### 4. Rủi ro & Giới hạn
- [Nêu rõ các giới hạn, edge case, nợ kỹ thuật hoặc phụ thuộc nếu có]

#### 5. Sai lệch so với kế hoạch đã duyệt
- [Ghi rõ các điểm khác biệt so với kế hoạch ban đầu, hoặc ghi "Không có"]
```
