namespace HomeMatch.Modules.Listings.Application.Interfaces;

/// <summary>
/// Chuẩn hóa, thu nhỏ kích thước, xóa metadata nhạy cảm và nén ảnh sang định dạng WebP.
/// </summary>
public interface IListingImageProcessor
{
    Task<bool> TryConvertToWebpAsync(Stream input, Stream output, CancellationToken cancellationToken = default);
}
