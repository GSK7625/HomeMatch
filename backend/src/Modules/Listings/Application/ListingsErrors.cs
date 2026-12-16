using HomeMatch.Shared.Common;

namespace HomeMatch.Modules.Listings.Application;

public static class ListingsErrors
{
    public static readonly Error InvalidImageFile = new("Listing.InvalidImageFile", "Chỉ nhận ảnh JPEG/PNG/WebP tối đa 5 MB hoặc video MP4 tối đa 50 MB, đúng định dạng; thứ tự media phải không âm.");
    public static readonly Error InvalidComparison = new("Listing.InvalidComparison", "Chọn từ 1 đến 3 RoomId dương, không trùng nhau.");
    public static readonly Error ComparisonAlreadyExists = new("Listing.ComparisonAlreadyExists", "Phòng này đã có trong danh sách so sánh!");
    public static readonly Error ComparisonLimitReached = new("Listing.ComparisonLimitReached", "Chỉ được so sánh tối đa 3 phòng cùng lúc theo quy định!");
    public static readonly Error ComparisonItemNotFound = new("Listing.ComparisonItemNotFound", "Không tìm thấy tin đăng trong danh sách so sánh.");
    public static readonly Error InvalidSearch = new("Listing.InvalidSearch", "Bộ lọc tìm kiếm không hợp lệ. Kiểm tra khoảng giá, diện tích, số người, loại phòng và tiện nghi.");
    public static readonly Error RevisionConflict = new("Listing.RevisionConflict", "Tin đã thay đổi, vui lòng tải lại trước khi thao tác.");
    public static readonly Error EditLocked = new("Listing.EditLocked", "Ẩn hoặc rút tin trước khi sửa nội dung và ảnh.");
    public static readonly Error InvalidReview = new("Listing.InvalidReview", "Thông tin xét duyệt hoặc lý do từ chối không hợp lệ.");
    public static readonly Error InvalidPage = new("Listing.InvalidPage", "Trang phải dương và kích thước trang từ 1 đến 100.");
    public static readonly Error ListingNotFound = new("Listing.NotFound", "Không tìm thấy tin đăng.");
    public static readonly Error RoomNotFound = new("Room.NotFound", "Không tìm thấy phòng thuộc tài khoản này.");
    public static readonly Error DuplicateSlug = new("Listing.DuplicateSlug", "Đường dẫn tin đã tồn tại.");
    public static readonly Error InvalidInput = new("Listing.InvalidInput", "Thông tin tin đăng không hợp lệ.");
    public static readonly Error InvalidCoordinates = new("Listing.InvalidCoordinates", "Tọa độ phải có cả kinh độ và vĩ độ hợp lệ.");
    public static readonly Error CoordinatesOutOfDate = new("Listing.CoordinatesOutOfDate", "Không thể duyệt: tọa độ tin đăng không còn khớp với tọa độ hiện tại của tòa nhà.");
    public static readonly Error InvalidStatus = new("Listing.InvalidStatus", "Trạng thái tin đăng không hợp lệ.");
    public static readonly Error RoomUnavailable = new("Listing.RoomUnavailable", "Phòng phải còn trống và thuộc chủ nhà.");
    public static readonly Error Incomplete = new("Listing.Incomplete", "Tin cần tọa độ và ít nhất một ảnh đại diện.");
    public static readonly Error MissingTariffs = new("Listing.MissingTariffs", "Cần có đơn giá điện và nước đang hiệu lực.");
    public static readonly Error RoomAlreadyPublished = new("Listing.RoomAlreadyPublished", "Phòng đã có tin đang đăng.");
    public static readonly Error RoomAlreadyListed = new("Listing.RoomAlreadyListed", "Phòng đã có tin đăng. Hãy sử dụng tin hiện có để chỉnh sửa và gửi duyệt lại.");
    public static readonly Error ImageNotFound = new("Listing.ImageNotFound", "Không tìm thấy ảnh của tin.");
    public static readonly Error InvalidImage = new("Listing.InvalidImage", "Thông tin ảnh không hợp lệ.");
    public static readonly Error LastImage = new("Listing.LastImage", "Ẩn tin trước khi xóa ảnh cuối cùng.");
    public static readonly Error ImageUploadUnavailable = new("Listing.ImageUploadUnavailable", "Cần tích hợp dịch vụ lưu ảnh trước khi thêm ảnh ở môi trường này.");
    public static readonly Error InvalidLimit = new("Listing.InvalidLimit", "Giới hạn phải từ 1 đến 50.");
    public static readonly Error InvalidMapPinLimit = new("Listing.InvalidMapPinLimit", "Giới hạn điểm bản đồ phải từ 1 đến 300.");
    public static readonly Error ReportNotFound = new("Report.NotFound", "Không tìm thấy báo cáo vi phạm.");
    public static readonly Error InvalidReport = new("Report.InvalidInput", "Thông tin báo cáo vi phạm không hợp lệ.");
    public static readonly Error ReportAlreadyResolved = new("Report.AlreadyResolved", "Báo cáo vi phạm đã được xử lý trước đó.");
}

