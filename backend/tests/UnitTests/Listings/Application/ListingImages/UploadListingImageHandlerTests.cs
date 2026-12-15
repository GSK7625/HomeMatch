using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.AddListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.UploadListingImage;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.UnitTests.Listings.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Listings.Application.ListingImages;

[Trait("Category", "Unit")]
public class UploadListingImageHandlerTests
{
    private static readonly byte[] PngHeader = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13];
    private static readonly byte[] Mp4Header =
    [
        0, 0, 0, 20, (byte)'f', (byte)'t', (byte)'y', (byte)'p',
        (byte)'i', (byte)'s', (byte)'o', (byte)'m', 0, 0, 2, 0,
        (byte)'m', (byte)'p', (byte)'4', (byte)'1'
    ];

    [Fact]
    public async Task HandleAsync_WhenValidImage_ShouldCompressToWebpAndUploadAsWebp()
    {
        var listing = CreateDraftListing();
        var listings = new FakeListingRepository(listing);
        var images = new FakeListingImageRepository();
        var storage = new FakeListingImageStorage();
        var processor = new FakeListingImageProcessor(succeed: true);
        var handler = CreateHandler(listings, images, storage, processor);

        using var input = new MemoryStream(PngHeader);
        var result = await handler.HandleAsync(new UploadListingImageCommand(
            listing.LandlordId, listing.Id, input, PngHeader.Length, "room.png", "image/png", true, 0));

        Assert.True(result.IsSuccess);
        Assert.Equal(1, processor.CallCount);
        Assert.Single(storage.Uploaded);
        Assert.EndsWith(".webp", storage.Uploaded[0].ObjectKey, StringComparison.Ordinal);
        Assert.Equal("image/webp", storage.Uploaded[0].ContentType);
        Assert.Equal("IMAGE", result.Value.MediaType);
        Assert.EndsWith(".webp", result.Value.ImageUrl, StringComparison.Ordinal);
        Assert.Single(images.Saved);
    }

    [Fact]
    public async Task HandleAsync_WhenImageProcessorFails_ShouldReturnInvalidImageFileWithoutUploading()
    {
        var listing = CreateDraftListing();
        var listings = new FakeListingRepository(listing);
        var images = new FakeListingImageRepository();
        var storage = new FakeListingImageStorage();
        var processor = new FakeListingImageProcessor(succeed: false);
        var handler = CreateHandler(listings, images, storage, processor);

        using var input = new MemoryStream(PngHeader);
        var result = await handler.HandleAsync(new UploadListingImageCommand(
            listing.LandlordId, listing.Id, input, PngHeader.Length, "corrupt.png", "image/png", false, 0));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidImageFile.Code, result.Error.Code);
        Assert.Equal(1, processor.CallCount);
        Assert.Empty(storage.Uploaded);
        Assert.Empty(images.Saved);
    }

    [Fact]
    public async Task HandleAsync_WhenValidMp4Video_ShouldBypassImageProcessorAndUploadMp4()
    {
        var listing = CreateDraftListing();
        var listings = new FakeListingRepository(listing);
        var images = new FakeListingImageRepository();
        var storage = new FakeListingImageStorage();
        var processor = new FakeListingImageProcessor(succeed: true);
        var handler = CreateHandler(listings, images, storage, processor);

        using var input = new MemoryStream(Mp4Header);
        var result = await handler.HandleAsync(new UploadListingImageCommand(
            listing.LandlordId, listing.Id, input, Mp4Header.Length, "tour.mp4", "video/mp4", false, 1));

        Assert.True(result.IsSuccess);
        Assert.Equal(0, processor.CallCount);
        Assert.Single(storage.Uploaded);
        Assert.EndsWith(".mp4", storage.Uploaded[0].ObjectKey, StringComparison.Ordinal);
        Assert.Equal("video/mp4", storage.Uploaded[0].ContentType);
        Assert.Equal("VIDEO", result.Value.MediaType);
    }

    private static UploadListingImageHandler CreateHandler(
        FakeListingRepository listings,
        FakeListingImageRepository images,
        FakeListingImageStorage storage,
        FakeListingImageProcessor processor) =>
        new(listings, storage, processor, new AddListingImageHandler(listings, images), NullLogger<UploadListingImageHandler>.Instance);

    private static Listing CreateDraftListing() => new()
    {
        Id = 10,
        LandlordId = 201,
        RoomId = 101,
        Title = "Phòng trọ test",
        Slug = "phong-tro-test",
        Status = "DRAFT"
    };

    private sealed class FakeListingImageProcessor(bool succeed) : IListingImageProcessor
    {
        public int CallCount { get; private set; }

        public Task<bool> TryConvertToWebpAsync(Stream input, Stream output, CancellationToken cancellationToken = default)
        {
            CallCount++;
            if (!succeed) return Task.FromResult(false);

            byte[] webpStub = "RIFF\x04\x00\x00\x00WEBP"u8.ToArray();
            output.Write(webpStub, 0, webpStub.Length);
            output.Position = 0;
            return Task.FromResult(true);
        }
    }

    private sealed class FakeListingImageStorage : IListingImageStorage
    {
        public List<(string ObjectKey, string ContentType, long Length)> Uploaded { get; } = [];
        public List<string> Deleted { get; } = [];

        public Task<string> UploadAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken)
        {
            Uploaded.Add((objectKey, contentType, content.Length));
            return Task.FromResult($"https://media.homematch2005.id.vn/{objectKey}");
        }

        public Task DeleteAsync(string objectKey, CancellationToken cancellationToken)
        {
            Deleted.Add(objectKey);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeListingImageRepository : IListingImageRepository
    {
        public List<ListingImage> Saved { get; } = [];
        private long _nextId = 1;

        public Task<Result> SaveAsync(ListingImage image, bool isNew, CancellationToken cancellationToken)
        {
            if (image.Id == 0) image.Id = _nextId++;
            Saved.Add(image);
            return Task.FromResult(Result.Success());
        }

        public Task<Result> DeleteAsync(ListingImage image, ListingImage? replacement, CancellationToken cancellationToken) =>
            Task.FromResult(Result.Success());
    }
}
