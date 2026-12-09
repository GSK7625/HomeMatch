# Kiến Trúc Modular Monolith - HomeMatch

## 1. Giới thiệu tổng quan
HomeMatch được thiết kế theo mô hình **Modular Monolith**:
- Một ứng dụng backend duy nhất (`HomeMatch.Api`) đóng vai trò máy chủ API runtime.
- Logic nghiệp vụ được phân rã thành các **Modules** độc lập:
  - `Identity`: Xác thực, phân quyền, người dùng (Landlord, Tenant).
  - `Properties`: Quản lý thông tin nhà trọ, tòa nhà, loại phòng, tiện ích.
  - `Listings`: Quản lý tin đăng, tìm kiếm tối ưu với PostGIS (khoảng cách, bán kính).
  - `Viewings`: Quản lý lịch xem phòng, đặt lịch hẹn giữa khách và chủ nhà.
  - `Messaging`: Trò chuyện trực tiếp, tin nhắn thời gian thực (SignalR).
  - `Leasing`: Hợp đồng thuê phòng, điều khoản, quản lý khách thuê.
  - `Billing`: Hóa đơn tiền phòng, điện nước dịch vụ, theo dõi công nợ.
  - `Notifications`: Hệ thống thông báo in-app (lưu trong DB và đẩy realtime qua `INotificationRealtimeNotifier` do `Messaging` triển khai trên SignalR `ChatHub`; việc gửi email nằm riêng trong `Identity` và `Leasing`, hiện chưa có push notification provider).

## 2. Nguyên tắc tổ chức Module
Mỗi module là một project Class Library (.csproj) riêng biệt với cấu trúc Clean Architecture:
- `Domain/`: Các thực thể (Entities), Value Objects, Enums, Domain Events. Không phụ thuộc vào thư viện bên ngoài.
- `Application/`: Use cases, Commands, Queries (phân tách tường minh theo nghiệp vụ, không dùng MediatR mặc định), DTOs, Repository Interfaces.
- `Infrastructure/`: Entity Framework Core DbContext (riêng cho schema của module), Repositories, Migrations, dịch vụ bên ngoài.
- `Presentation/`: Các Minimal API Endpoints đăng ký vào API chung qua Extension Methods.

## 3. Giao tiếp giữa các Module
- **Tuyệt đối không:** Một module không tham chiếu trực tiếp DbContext hoặc Entity nội bộ của module khác.
- **Truy vấn & Thực thi liên module:** Giao tiếp qua Contracts / Interfaces được định nghĩa trong `HomeMatch.Shared/Contracts`, thực thi đồng bộ in-process thông qua Dependency Injection (không gọi HTTP giữa các module).
- **Sự kiện nội bộ & liên module:** `IDomainEvent` đã có abstraction trong `HomeMatch.Shared/Abstractions` nhưng hiện chưa có implementation/event bus; các tương tác liên module hiện thực hiện trực tiếp qua Shared Contracts (có thể mở rộng sang In-Memory / Outbox events khi cần bất đồng bộ).
- **Chi tiết quy chuẩn:** Xem thêm tại [Bộ Quy Tắc Backend HomeMatch v1.0](backend-rules.md).
