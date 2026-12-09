# Ma Trận Phân Quyền API & Quyền Sở Hữu (Authorization Matrix)

Tài liệu này xác định các vai trò (Roles), ma trận quyền hạn thực tế trên từng module (cả 8 module Backend đã triển khai endpoints), và quy tắc bắt buộc về **Quyền sở hữu tài nguyên (Resource Ownership)** trong HomeMatch.

---

## 1. Định Nghĩa Vai Trò Người Dùng (Roles)

| Role | Định danh | Ý nghĩa & Phạm vi |
|---|---|---|
| **Guest** | Không có token / Anonymous | Khách vãng lai; xem tin đăng công khai, tìm kiếm, bản đồ, đăng ký/đăng nhập/quên mật khẩu. |
| **Tenant** | `Tenant` | Khách thuê trọ; lưu tin yêu thích, đặt/hoàn thành lịch xem phòng, nhắn tin, ký/xem hợp đồng thuê, xem & thanh toán hóa đơn của mình. |
| **Landlord** | `Landlord` | Chủ nhà trọ / Người cho thuê; quản lý nhà trọ/phòng/biểu giá, đăng/quản lý tin thuê, quản lý leads, duyệt/hoàn thành lịch xem phòng, tạo/ký/chấm dứt hợp đồng, lập/xem hóa đơn. |
| **Admin** | `Admin` | Quản trị viên hệ thống; quản lý tài khoản người dùng, quản trị danh mục hệ thống, kiểm duyệt tin đăng/báo cáo vi phạm, hỗ trợ quản lý hợp đồng/hóa đơn/thanh toán. |

---

## 2. Ma Trận Quyền Hạn Thực Tế Theo Module

| Module / Tài nguyên | Thao tác cụ thể | Guest | Tenant | Landlord | Admin | Ghi chú & Ràng buộc bảo mật |
|---|---|:---:|:---:|:---:|:---:|---|
| **Identity** | Đăng ký, xác nhận email, đăng nhập, refresh, quên/đặt lại mật khẩu | ✅ | ✅ | ✅ | ✅ | Public endpoints (áp dụng Rate Limiting theo IP) |
| | Xem/cập nhật hồ sơ cá nhân, đổi mật khẩu, cài đặt thông báo | ❌ | ✅ (Own) | ✅ (Own) | ✅ (Own) | Chỉ thao tác trên tài khoản chính mình |
| | Dashboard & Lịch sử xem phòng người thuê (`/tenant/*`) | ❌ | ✅ (Own) | ❌ | ❌ | Khóa role `Tenant` |
| | Quản lý danh sách người dùng, khóa/mở khóa (`/api/v1/admin/users/*`) | ❌ | ❌ | ❌ | ✅ | Khóa role `Admin` |
| **Properties** | Xem & CRUD nhà trọ, phòng trọ, biểu giá, geocoding | ❌ | ❌ | ✅ (Own) | ❌ | Khóa role `Landlord` + kiểm tra quyền sở hữu (Admin bị `403`) |
| | Quản trị danh mục tỉnh/xã, loại phòng, tiện ích (`/api/v1/admin/catalogs/*`) | ❌ | ❌ | ❌ | ✅ | Public GET danh mục địa chính/tiện ích riêng cho tìm kiếm |
| **Listings** | Tìm kiếm, map pins, xem chi tiết tin đăng, so sánh công khai | ✅ | ✅ | ✅ | ✅ | Chỉ hiển thị tin đang hoạt động/công khai |
| | Tạo, sửa, xóa, gửi duyệt, ẩn tin đăng | ❌ | ❌ | ✅ (Own) | ❌ | Khóa role `Landlord` + kiểm tra quyền sở hữu |
| | Kiểm duyệt, từ chối, ẩn tin & xử lý báo cáo (`/api/v1/admin/listings/*`) | ❌ | ❌ | ❌ | ✅ | Khóa role `Admin` |
| | Lưu tin yêu thích (`Favorites`) | ❌ | ✅ (Own) | ❌ | ❌ | Khóa role `Tenant` (`Landlord` bị `403`) |
| | Gửi báo cáo vi phạm (`LISTING` / `LANDLORD`) | ❌ | ✅ | ✅ | ✅ | `.RequireAuthorization()` (chưa hỗ trợ báo cáo tin nhắn) |
| **Viewings** | Đặt lịch xem phòng | ❌ | ✅ | ❌ | ❌ | Khóa role `Tenant` |
| | Xác nhận lịch hẹn xem phòng | ❌ | ❌ | ✅ (Own) | ❌ | Chủ nhà của tin đăng/phòng liên quan |
| | Hủy lịch hẹn đã đặt | ❌ | ✅ (Own) | ✅ (Own) | ❌ | Chỉ `Tenant` hoặc `Landlord` của lịch hẹn (`Admin` bị `403`) |
| | Xác nhận hoàn thành buổi xem | ❌ | ✅ (Own) | ✅ (Own) | ❌ | Cả `Tenant` và `Landlord` liên quan đều có quyền đánh dấu |
| **Messaging** | Mở hội thoại, gửi/đọc tin nhắn, lưu bản nháp, SignalR ChatHub | ❌ | ✅ (Own) | ✅ (Own) | ✅ (Own) | `.RequireAuthorization()` + kiểm tra là thành viên hội thoại; Admin không xem được hội thoại của người khác |
| | Quản lý danh sách Leads (`/api/v1/messaging/leads`) | ❌ | ❌ | ✅ (Own) | ✅ | `Landlord` (leads của mình) và `Admin` |
| **Leasing** | Tạo dự thảo hợp đồng thuê | ❌ | ❌ | ✅ (Own) | ✅ | Cho phép role `Landlord` hoặc `Admin` |
| | Xem, ký duyệt / xác nhận hợp đồng | ❌ | ✅ (Own) | ✅ (Own) | ✅ | Các bên tham gia hợp đồng hoặc `Admin` |
| | Chấm dứt hợp đồng | ❌ | ❌ | ✅ (Own) | ❌ | Chỉ `Landlord` sở hữu hợp đồng (`Tenant`/`Admin` bị `403`) |
| **Billing** | Lập hóa đơn & hủy hóa đơn | ❌ | ❌ | ✅ (Own) | ✅ | `Landlord` (hợp đồng của mình) hoặc `Admin` |
| | Xem danh sách & chi tiết hóa đơn | ❌ | ✅ (Own) | ✅ (Own) | ✅ | `Tenant`/`Landlord` của hóa đơn hoặc `Admin` |
| | Tạo giao dịch thanh toán VNPay | ❌ | ✅ (Own) | ❌ | ✅ | `Tenant` thanh toán hóa đơn của mình hoặc `Admin` (`Landlord` bị chặn) |
| | VNPay Return & IPN Callback | ✅ | ✅ | ✅ | ✅ | Xác thực chữ ký `vnp_SecureHash` của VNPay |
| **Notifications** | Xem & đánh dấu đã đọc thông báo | ❌ | ✅ (Own) | ✅ (Own) | ✅ (Own) | `.RequireAuthorization()`, chỉ xem/đọc thông báo của chính mình |

---

## 3. Quy Tắc Bắt Buộc Về Quyền Sở Hữu Tài Nguyên (Resource Ownership)

1. **Kiểm tra quyền sở hữu tại Application Layer:**
   - Khi thao tác trên `Property`, `Room`, `Listing`, `ViewingAppointment`, `Conversation`, `Contract` hoặc `Invoice`, hệ thống kiểm tra định danh người dùng hiện tại từ JWT claim (`sub` / `NameIdentifier`) khớp với chủ sở hữu hoặc thành viên tham gia.
   - Nếu không hợp lệ và không nằm trong ngoại lệ `Admin` được phép theo endpoint, hệ thống trả về **`403 Forbidden`** (hoặc **`404 Not Found`**).
2. **Quyền riêng tư cá nhân (Privacy by Design):**
   - Vai trò `Admin` không được đọc nội dung tin nhắn riêng tư giữa `Tenant` và `Landlord` (mọi endpoint đọc tin nhắn đều kiểm tra `InitiatorId` / `RecipientId` của hội thoại).
