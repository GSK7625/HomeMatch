# Tài Liệu Giải Thích Thiết Kế & Mã Nguồn Mục 3.3 và 3.4 (Phân Hệ Người Thuê)

Tài liệu này mô tả kiến trúc và mã nguồn triển khai hiện tại cho **Mục 3.3 (Lịch xem phòng và liên hệ chủ nhà)** và **Mục 3.4 (Tổng quan, lịch sử xem phòng và thông báo người thuê)** trên các module `Viewings`, `Messaging`, `Notifications` và `Identity`, tuân thủ [backend-rules.md](backend-rules.md), [modular-monolith.md](modular-monolith.md) và [package-standards.md](package-standards.md).

---

## 1. Tổng Quan Phạm Vi Chức Năng & Ánh Xạ Module

| Mục | Tên chức năng | Vai trò | Module đảm nhận | Schema CSDL | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **3.3.1** | Đặt và quản lý lịch xem phòng | Người thuê, Chủ nhà | `HomeMatch.Modules.Viewings` | `viewings` | Hoàn thành (Code-First + API) |
| **3.3.2** | Nhắn tin với chủ nhà (kèm Realtime) | Người thuê, Chủ nhà | `HomeMatch.Modules.Messaging` | `messaging` | Hoàn thành (Code-First + API + SignalR) |
| **3.4.1** | Xem dashboard tìm phòng | Người thuê | `HomeMatch.Modules.Identity` | Tổng hợp liên module | Hoàn thành (In-Process Aggregation API) |
| **3.4.2** | Xem danh sách phòng đã xem | Người thuê | `HomeMatch.Modules.Identity` + `Listings` | Đọc qua Contract | Hoàn thành (Shared Contract + API) |
| **3.4.3** | Xem thông báo tài khoản | Người dùng đã đăng nhập | `HomeMatch.Modules.Notifications` | `notifications` | Hoàn thành (Code-First + API + Publisher) |

---

## 2. Cấu Trúc Thư Mục Thực Tế Của Các Module Liên Quan

Mỗi module nằm trực tiếp dưới `backend/src/Modules/<ModuleName>/` (không có thư mục lồng lặp tên):

```text
backend/src/
├── HomeMatch.Api/
│   └── Program.cs                                    # Auto-migrate cả 8 DbContext (trừ Testing) & Map endpoints
├── HomeMatch.Shared/
│   ├── Common/Result.cs & ApiResponse.cs             # Envelope { isSuccess, data, error, timestamp }
│   └── Contracts/                                    # Shared Contracts liên module (DI in-process)
│       ├── Identity/IIdentityUserReader.cs
│       ├── Listings/IListingContractReader.cs & ITenantListingActivityReader.cs
│       ├── Viewings/IViewingStatsReader.cs
│       ├── Messaging/IMessagingStatsReader.cs & IMessagingDashboardReader.cs
│       └── Notifications/INotificationPublisher.cs & INotificationRealtimeNotifier.cs
└── Modules/
    ├── Viewings/
    │   ├── Domain/Entities/{ViewingAppointment,VirtualViewing}.cs
    │   ├── Application/{Commands,Queries,DTOs,Interfaces}/
    │   ├── Infrastructure/{Persistence,Repositories,Services}/
    │   └── Presentation/Endpoints/ViewingAppointmentEndpoints.cs
    ├── Messaging/
    │   ├── Domain/Entities/{Conversation,Message,MessageDraft,Lead}.cs
    │   ├── Application/{Commands,Queries,DTOs,Interfaces}/
    │   ├── Infrastructure/{Persistence,Repositories,Services/SignalRChatRealtimeNotifier.cs}/
    │   └── Presentation/{Endpoints,Hubs/ChatHub.cs}/
    ├── Notifications/
    │   ├── Domain/Entities/Notification.cs
    │   ├── Application/{Commands,Queries,DTOs,Interfaces}/
    │   ├── Infrastructure/{Persistence,Repositories,Services/NotificationPublisher.cs}/
    │   └── Presentation/Endpoints/NotificationEndpoints.cs
    └── Identity/
        └── Application/Features/TenantOverview/{GetTenantDashboard,GetViewedListings}/
```

---

## 3. Kiến Trúc Kết Nối Liên Module & Hạ Tầng

- **Database & Migrations:** Toàn bộ 8 module tự chạy `MigrateAsync()` trong [Program.cs](../../backend/src/HomeMatch.Api/Program.cs) (trừ môi trường `Testing`). Môi trường local dev kết nối PostgreSQL + PostGIS qua `appsettings.Development.json` (mặc định cổng `5433` trỏ tới container `homematch-db`).
- **Tích hợp với `Listings`:** Module `Listings` đã đăng ký đầy đủ implementation thật (`ListingContractReader` cho `IListingContractReader` gồm 4 method `GetListingByIdAsync`, `GetListingsByIdsAsync`, `GetListingIdsByLandlordIdAsync`, `GetListingIdsByRoomIdAsync`; và `TenantListingActivityReader` cho `ITenantListingActivityReader`) trong `ListingsModuleExtensions.cs`. Các fallback bằng `TryAddScoped` chỉ đóng vai trò bảo vệ khi chạy tách biệt.
- **Nginx & SignalR:** Trong `IdentityModuleExtensions.cs`, `JwtBearerEvents.OnMessageReceived` đọc `access_token` từ query string cho các đường dẫn `/api/v1/messaging/hub` và `/hubs`. `nginx.conf` cấu hình `proxy_read_timeout 3600s` tại `location /hubs/` (khi frontend kết nối `/api/v1/messaging/hub` qua Nginx, lưu ý timeout mặc định của `/api/` nếu kết nối kéo dài).

---

## 4. Chi Tiết Triển Khai Từng Phần

### 4.1. `Result<T>` và `ApiResponse<T>`
- Lớp [`Result.cs`](../../backend/src/HomeMatch.Shared/Common/Result.cs) biểu diễn thành công/thất bại nghiệp vụ kèm `Error(code, message, details)`.
- Tầng Presentation trong từng endpoint map trực tiếp `result.Error.Code` sang HTTP Status (`400`, `401`, `403`, `404`, `409`) và bọc trong `ApiResponse.Success(...)` hoặc `ApiResponse.Failure<T>(...)` (`isSuccess`, `data`, `error`, `timestamp`).

### 4.2. Module `Viewings` (Mục 3.3.1)
- **Entity [`ViewingAppointment.cs`](../../backend/src/Modules/Viewings/Domain/Entities/ViewingAppointment.cs):** Sử dụng các thuộc tính chính `TenantId`, `ListingId`, `AppointmentTime`, `DurationMinutes` (mặc định `30`), `Notes`, `Status` (`PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`), `CancelledBy`, `CancelledReason`, `RemindAt`, `IsReminded`, và navigation `VirtualViewing`.
- **Kiểm tra trùng lịch trong [`ViewingAppointmentRepository.cs`](../../backend/src/Modules/Viewings/Infrastructure/Repositories/ViewingAppointmentRepository.cs):** Phương thức `HasOverlappingAppointmentAsync` lấy danh sách lịch hẹn đang `PENDING` hoặc `CONFIRMED` trên tất cả các listing thuộc cùng một phòng (trong cửa sổ `-180` phút trước `startTime` đến `endTime`), sau đó kiểm tra giao khoảng thời gian `startTime < existingEnd && endTime > existingStart` để tránh trùng lịch giữa nhiều tin đăng cùng phòng.
- **Cập nhật trạng thái an toàn (Concurrency):** `TrySaveChangesAsync` dùng `ExecuteUpdateAsync` kèm điều kiện `a.Status == expectedStatus` trong transaction để tránh race condition khi xác nhận/hủy/hoàn thành đồng thời.
- **Phân quyền hoàn thành buổi xem:** Cả `Tenant` và `Landlord` liên quan đến lịch hẹn đều có thể đánh dấu `COMPLETED` (`CompleteViewingAppointmentHandler.cs`).

### 4.3. Module `Messaging` & SignalR Realtime (Mục 3.3.2)
- **Chống tạo trùng cuộc hội thoại:** [`Conversation.cs`](../../backend/src/Modules/Messaging/Domain/Entities/Conversation.cs) dùng `InitiatorId` và `RecipientId`. Trong `ConversationConfiguration.cs`, PostgreSQL tạo 2 stored computed column `user_min_id = LEAST(initiator_id, recipient_id)` và `user_max_id = GREATEST(initiator_id, recipient_id)` kèm unique index `uq_conversations_listingchat` trên `(type, listing_id, user_min_id, user_max_id)` khi `listing_id IS NOT NULL`.
- **SignalR Hub & Notifier:**
  - [`ChatHub.cs`](../../backend/src/Modules/Messaging/Presentation/Hubs/ChatHub.cs) được map ở cả `/api/v1/messaging/hub` và `/hubs/chat`. Khi kết nối, user được đưa vào group `user:{userId}`; khi mở hội thoại, client tham gia group `conversation:{conversationId}`.
  - [`SignalRChatRealtimeNotifier.cs`](../../backend/src/Modules/Messaging/Infrastructure/Services/SignalRChatRealtimeNotifier.cs) cung cấp `NotifyMessageSentAsync` (bắn `"ReceiveMessage"` và `"ConversationUpdated"` tới `user:{initiatorId}` & `user:{recipientId}`) và `NotifyMessagesReadAsync` (bắn `"MessagesRead"` tới `conversation:{conversationId}` & `user:{partnerUserId}`).
- **Leads:** Ngoài hội thoại và tin nhắn, module còn quản lý `Lead` với cụm API `/api/v1/messaging/leads` cho `Landlord` và `Admin`.

### 4.4. Module `Notifications` (Mục 3.4.3)
- **Entity [`Notification.cs`](../../backend/src/Modules/Notifications/Domain/Entities/Notification.cs):** Lưu `UserId`, `Title`, `Content`, `Type` (`SYSTEM`, `VIEWING`, `MESSAGE`, ...), `ReferenceType`, `ReferenceId`, `IsRead`, `CreatedAt`.
- **Repository [`NotificationRepository.cs`](../../backend/src/Modules/Notifications/Infrastructure/Repositories/NotificationRepository.cs):** `GetPagedByUserAsync` lọc theo `isRead` (nullable) + phân trang `page`/`pageSize` và trả kèm `UnreadCount`; `MarkAllAsReadAsync` tải danh sách thông báo chưa đọc của user rồi cập nhật `IsRead = true` và `SaveChangesAsync()`.
- **Realtime:** `SignalRNotificationRealtimeNotifier` đẩy thông báo tức thời qua `ChatHub` khi phát sinh sự kiện từ `NotificationPublisher`.

### 4.5. Tổng quan & Lịch sử xem phòng Người thuê (Mục 3.4.1 & 3.4.2)
- **[`GetTenantDashboardHandler.cs`](../../backend/src/Modules/Identity/Application/Features/TenantOverview/GetTenantDashboard/GetTenantDashboardHandler.cs):** Inject `IIdentityUserReader`, `ITenantListingActivityReader`, `IViewingStatsReader`, `IMessagingStatsReader`; thực thi tuần tự các lời gọi contract và trả về `TenantDashboardSummaryDto` gồm thông tin người dùng (`TenantId`, `FullName`, `Email`, `PhoneNumber`) và 4 bộ đếm (`TotalViewedListings`, `TotalSavedListings`, `TotalAppointments`, `TotalConversations`).
- **[`TenantOverviewEndpoints.cs`](../../backend/src/Modules/Identity/Presentation/Endpoints/Profile/TenantOverviewEndpoints.cs):** Yêu cầu role `Tenant`; endpoint `GET /api/v1/identity/tenant/viewed-listings` nhận query `page=1` và `pageSize=20`.

---

## 5. Danh Mục API & SignalR Hub Liên Quan

### 5.1. Module `Viewings` (`/api/v1/viewings/appointments`)
| Phương thức | Endpoint | Mô tả nghiệp vụ | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/viewings/appointments` | Danh sách lịch hẹn (lọc `?status=...`, `?roleView=...`, phân trang `page`, `pageSize`) | Người dùng đã đăng nhập |
| `GET` | `/api/v1/viewings/appointments/{id}` | Chi tiết lịch hẹn (kèm thông tin phòng, đối phương, link họp online) | Người thuê / Chủ nhà liên quan |
| `POST` | `/api/v1/viewings/appointments` | Đặt lịch xem phòng mới (kiểm tra trùng lịch, tự phát thông báo) | `Tenant` |
| `PATCH` | `/api/v1/viewings/appointments/{id}/confirm` | Chủ nhà xác nhận lịch xem phòng | `Landlord` của lịch hẹn |
| `PATCH` | `/api/v1/viewings/appointments/{id}/cancel` | Hủy lịch xem phòng | `Tenant` / `Landlord` liên quan |
| `PATCH` | `/api/v1/viewings/appointments/{id}/complete` | Đánh dấu hoàn thành buổi xem | `Tenant` / `Landlord` liên quan |

### 5.2. Module `Messaging` (`/api/v1/messaging`)
| Phương thức | Endpoint / Hub | Mô tả nghiệp vụ | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/messaging/conversations` | Danh sách cuộc hội thoại của tôi | Đã đăng nhập |
| `POST` | `/api/v1/messaging/conversations` | Tạo hoặc mở lại cuộc hội thoại | Đã đăng nhập |
| `GET` | `/api/v1/messaging/conversations/{id}/messages` | Lịch sử tin nhắn và bản nháp (`MessageDraft`) | Thành viên hội thoại |
| `POST` | `/api/v1/messaging/conversations/{id}/messages` | Gửi tin nhắn (lưu DB + đẩy SignalR + thông báo) | Thành viên hội thoại |
| `PATCH` | `/api/v1/messaging/conversations/{id}/read` | Đánh dấu đã đọc (đẩy SignalR `MessagesRead`) | Thành viên hội thoại |
| `PUT` | `/api/v1/messaging/conversations/{id}/draft` | Lưu bản nháp tin nhắn | Thành viên hội thoại |
| `GET` / `PATCH` | `/api/v1/messaging/leads` & `/{id}` | Xem & cập nhật trạng thái lead khách thuê | `Landlord` / `Admin` |
| `WS` | `/api/v1/messaging/hub` (và `/hubs/chat`) | SignalR Hub (`ReceiveMessage`, `ConversationUpdated`, `MessagesRead`) | JWT (`?access_token=...`) |

### 5.3. Tổng quan Người thuê & Thông báo (`Identity` & `Notifications`)
| Phương thức | Endpoint | Mô tả nghiệp vụ | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/identity/tenant/dashboard` | Thống kê Dashboard người thuê (`TenantDashboardSummaryDto`) | `Tenant` |
| `GET` | `/api/v1/identity/tenant/viewed-listings` | Lịch sử phòng đã xem (`?page=1&pageSize=20`) | `Tenant` |
| `GET` | `/api/v1/notifications` | Danh sách thông báo (`?isRead=...&page=1&pageSize=20`) | Đã đăng nhập |
| `PATCH` | `/api/v1/notifications/{id}/read` | Đánh dấu 1 thông báo là đã đọc | Chủ sở hữu thông báo |
| `PATCH` | `/api/v1/notifications/read-all` | Đánh dấu tất cả thông báo là đã đọc | Đã đăng nhập |
