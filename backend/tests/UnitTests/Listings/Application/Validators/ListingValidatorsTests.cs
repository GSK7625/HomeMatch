using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.AddListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.UpdateListingImage;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.UpdateListing;

namespace HomeMatch.UnitTests.Listings.Application.Validators;

[Trait("Category", "Unit")]
public class ListingValidatorsTests
{
    [Fact]
    public void CreateListingValidator_WhenValid_ShouldReturnNull()
    {
        var error = CreateListingValidator.Validate(new CreateListingCommand(
            201, 101, "Phòng đẹp", "Mô tả chi tiết", 3_500_000, 3_500_000, 6, "Không hút thuốc"));

        Assert.Null(error);
    }

    [Theory]
    [InlineData(0, "Tiêu đề", "Mô tả", 3_500_000, 0, 6)]
    [InlineData(101, "", "Mô tả", 3_500_000, 0, 6)]
    [InlineData(101, "Tiêu đề", "   ", 3_500_000, 0, 6)]
    [InlineData(101, "Tiêu đề", "Mô tả", 0, 0, 6)]
    [InlineData(101, "Tiêu đề", "Mô tả", 3_500_000, -1, 6)]
    [InlineData(101, "Tiêu đề", "Mô tả", 3_500_000, 0, 0)]
    public void CreateListingValidator_WhenInvalid_ShouldReturnInvalidInput(
        long roomId, string title, string description, long price, long deposit, int leaseMonths)
    {
        var error = CreateListingValidator.Validate(new CreateListingCommand(
            201, roomId, title, description, price, deposit, leaseMonths, null));

        Assert.NotNull(error);
        Assert.Equal(ListingsErrors.InvalidInput.Code, error.Code);
    }

    [Fact]
    public void UpdateListingValidator_WhenAllNullOrValidPartial_ShouldReturnNull()
    {
        var error = UpdateListingValidator.Validate(new UpdateListingCommand(
            201, 10, "Tiêu đề mới", null, 4_000_000, 0, 3, "Nội quy ngắn"));

        Assert.Null(error);
    }

    [Theory]
    [InlineData("   ", null, null, null, null)]
    [InlineData(null, "  ", null, null, null)]
    [InlineData(null, null, 0L, null, null)]
    [InlineData(null, null, null, -100L, null)]
    [InlineData(null, null, null, null, 0)]
    public void UpdateListingValidator_WhenOptionalFieldInvalid_ShouldReturnInvalidInput(
        string? title, string? description, long? price, long? deposit, int? leaseMonths)
    {
        var error = UpdateListingValidator.Validate(new UpdateListingCommand(
            201, 10, title, description, price, deposit, leaseMonths, null));

        Assert.NotNull(error);
        Assert.Equal(ListingsErrors.InvalidInput.Code, error.Code);
    }

    [Fact]
    public void AddListingImageValidator_WhenValidHttpsImage_ShouldReturnNull()
    {
        var error = AddListingImageValidator.Validate(new AddListingImageCommand(
            201, 10, "https://cdn.homematch.vn/room.jpg", true, 0, "IMAGE"));

        Assert.Null(error);
    }

    [Theory]
    [InlineData("http://insecure.test/a.jpg", "IMAGE", 0, null)]
    [InlineData("not-a-url", "IMAGE", 0, null)]
    [InlineData("https://cdn.test/a.jpg", "AUDIO", 0, null)]
    [InlineData("https://cdn.test/a.jpg", "IMAGE", -1, null)]
    [InlineData("https://cdn.test/a.mp4", "VIDEO", 0, 0)]
    public void AddListingImageValidator_WhenInvalidMedia_ShouldReturnInvalidImage(
        string imageUrl, string mediaType, int sortOrder, int? durationSeconds)
    {
        var error = AddListingImageValidator.Validate(new AddListingImageCommand(
            201, 10, imageUrl, false, sortOrder, mediaType, null, durationSeconds));

        Assert.NotNull(error);
        Assert.Equal(ListingsErrors.InvalidImage.Code, error.Code);
    }

    [Fact]
    public void UpdateListingImageValidator_WhenInvalidThumbnailOrDuration_ShouldReturnInvalidImage()
    {
        var ok = UpdateListingImageValidator.Validate(new UpdateListingImageCommand(
            201, 10, 5, true, 1, "VIDEO", "https://cdn.test/thumb.jpg", 30));
        Assert.Null(ok);

        var bad = UpdateListingImageValidator.Validate(new UpdateListingImageCommand(
            201, 10, 5, true, 1, "VIDEO", "ftp://bad.test/thumb.jpg", 30));
        Assert.NotNull(bad);
        Assert.Equal(ListingsErrors.InvalidImage.Code, bad.Code);
    }
}
