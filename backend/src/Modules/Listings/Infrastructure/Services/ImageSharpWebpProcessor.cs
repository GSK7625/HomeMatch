using HomeMatch.Modules.Listings.Application.Interfaces;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.Processing;

namespace HomeMatch.Modules.Listings.Infrastructure.Services;

/// <summary>
/// Xử lý ảnh tin đăng bằng ImageSharp: xoay theo EXIF, giới hạn kích thước tối đa, xóa metadata và nén WebP.
/// </summary>
public sealed class ImageSharpWebpProcessor : IListingImageProcessor
{
    public const int MaxDimension = 1920;
    public const int MaxInputDimension = 12000;
    public const long MaxInputPixels = 64_000_000L;
    public const int WebpQuality = 80;

    private static readonly WebpEncoder Encoder = new()
    {
        Quality = WebpQuality,
        FileFormat = WebpFileFormatType.Lossy
    };

    public async Task<bool> TryConvertToWebpAsync(Stream input, Stream output, CancellationToken cancellationToken = default)
    {
        try
        {
            if (input.CanSeek) input.Position = 0;

            var info = await Image.IdentifyAsync(input, cancellationToken);
            if (info is null
                || info.Width <= 0
                || info.Height <= 0
                || info.Width > MaxInputDimension
                || info.Height > MaxInputDimension
                || (long)info.Width * info.Height > MaxInputPixels)
            {
                return false;
            }

            if (input.CanSeek) input.Position = 0;

            using var image = await Image.LoadAsync(input, cancellationToken);

            // Áp dụng EXIF orientation trước khi xóa metadata, sau đó kiểm tra kích thước để resize theo chiều đã xoay.
            image.Mutate(ctx => ctx.AutoOrient());

            if (image.Width > MaxDimension || image.Height > MaxDimension)
            {
                image.Mutate(ctx => ctx.Resize(new ResizeOptions
                {
                    Mode = ResizeMode.Max,
                    Size = new Size(MaxDimension, MaxDimension)
                }));
            }

            image.Metadata.ExifProfile = null;
            image.Metadata.IptcProfile = null;
            image.Metadata.XmpProfile = null;

            await image.SaveAsWebpAsync(output, Encoder, cancellationToken);

            if (output.CanSeek) output.Position = 0;
            return true;
        }
        catch (Exception ex) when (ex is UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
        {
            return false;
        }
    }
}
