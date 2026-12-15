using HomeMatch.Modules.Listings.Infrastructure.Services;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Metadata.Profiles.Exif;
using SixLabors.ImageSharp.PixelFormats;

namespace HomeMatch.UnitTests.Listings.Infrastructure;

[Trait("Category", "Unit")]
public class ImageSharpWebpProcessorTests
{
    private readonly ImageSharpWebpProcessor _processor = new();

    [Fact]
    public async Task TryConvertToWebpAsync_WhenPngInput_ShouldOutputValidWebp()
    {
        using var input = CreateTestImageStream(800, 600, asJpeg: false);
        using var output = new MemoryStream();

        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.True(converted);
        AssertValidWebpBytes(output.ToArray());

        output.Position = 0;
        var info = await Image.IdentifyAsync(output);
        Assert.NotNull(info);
        Assert.Equal(800, info.Width);
        Assert.Equal(600, info.Height);
    }

    [Fact]
    public async Task TryConvertToWebpAsync_WhenJpegInput_ShouldOutputValidWebp()
    {
        using var input = CreateTestImageStream(640, 480, asJpeg: true);
        using var output = new MemoryStream();

        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.True(converted);
        AssertValidWebpBytes(output.ToArray());
    }

    [Fact]
    public async Task TryConvertToWebpAsync_WhenOversizedImage_ShouldResizeToMaxDimensionPreservingAspectRatio()
    {
        using var input = CreateTestImageStream(2400, 1200, asJpeg: false);
        using var output = new MemoryStream();

        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.True(converted);
        output.Position = 0;
        var info = await Image.IdentifyAsync(output);
        Assert.NotNull(info);
        Assert.Equal(1920, info.Width);
        Assert.Equal(960, info.Height);
    }

    [Fact]
    public async Task TryConvertToWebpAsync_WhenSmallImage_ShouldNotUpscale()
    {
        using var input = CreateTestImageStream(400, 300, asJpeg: false);
        using var output = new MemoryStream();

        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.True(converted);
        output.Position = 0;
        var info = await Image.IdentifyAsync(output);
        Assert.NotNull(info);
        Assert.Equal(400, info.Width);
        Assert.Equal(300, info.Height);
    }

    [Fact]
    public async Task TryConvertToWebpAsync_WhenImageHasExif_ShouldStripExifMetadata()
    {
        using var image = new Image<Rgba32>(400, 300, Color.CornflowerBlue.ToPixel<Rgba32>());
        var exif = new ExifProfile();
        exif.SetValue(ExifTag.Make, "TestCamera");
        image.Metadata.ExifProfile = exif;

        using var input = new MemoryStream();
        await image.SaveAsJpegAsync(input);
        input.Position = 0;

        using var output = new MemoryStream();
        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.True(converted);
        output.Position = 0;
        using var outputImage = await Image.LoadAsync(output);
        Assert.Null(outputImage.Metadata.ExifProfile);
        Assert.Null(outputImage.Metadata.IptcProfile);
        Assert.Null(outputImage.Metadata.XmpProfile);
    }

    [Fact]
    public async Task TryConvertToWebpAsync_WhenCorruptBytes_ShouldReturnFalse()
    {
        using var input = new MemoryStream("not-an-image-payload"u8.ToArray());
        using var output = new MemoryStream();

        var converted = await _processor.TryConvertToWebpAsync(input, output);

        Assert.False(converted);
    }

    private static MemoryStream CreateTestImageStream(int width, int height, bool asJpeg)
    {
        using var image = new Image<Rgba32>(width, height, Color.SlateBlue.ToPixel<Rgba32>());
        var stream = new MemoryStream();
        if (asJpeg) image.SaveAsJpeg(stream);
        else image.SaveAsPng(stream);
        stream.Position = 0;
        return stream;
    }

    private static void AssertValidWebpBytes(byte[] bytes)
    {
        Assert.True(bytes.Length >= 12);
        Assert.True(bytes.AsSpan(0, 4).SequenceEqual("RIFF"u8));
        Assert.True(bytes.AsSpan(8, 4).SequenceEqual("WEBP"u8));
    }
}
