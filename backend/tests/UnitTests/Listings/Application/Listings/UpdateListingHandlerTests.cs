using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.UpdateListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class UpdateListingHandlerTests
{
    private static Listing CreateSeedListing(string status = "DRAFT", long landlordId = 201) => new()
    {
        Id = 10,
        RoomId = 101,
        LandlordId = landlordId,
        Title = "Tiêu đề cũ",
        Slug = "tieu-de-cu-123456",
        Description = "Mô tả cũ",
        Price = 3_500_000,
        DepositAmount = 3_500_000,
        MinLeaseMonths = 6,
        HouseRules = "Giờ tự do",
        Status = status
    };

    [Fact]
    public async Task HandleAsync_WhenListingNotOwned_ShouldReturnListingNotFound()
    {
        var repo = new FakeListingRepository(CreateSeedListing(landlordId: 201));
        var handler = new UpdateListingHandler(repo);

        var result = await handler.HandleAsync(new UpdateListingCommand(
            999, 10, "Tiêu đề mới", null, null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, result.Error.Code);
    }

    [Theory]
    [InlineData("PUBLISHED")]
    [InlineData("PENDING_APPROVAL")]
    public async Task HandleAsync_WhenListingStatusLocked_ShouldReturnEditLocked(string status)
    {
        var repo = new FakeListingRepository(CreateSeedListing(status: status));
        var handler = new UpdateListingHandler(repo);

        var result = await handler.HandleAsync(new UpdateListingCommand(
            201, 10, "Tiêu đề mới", null, null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.EditLocked.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenInvalidOptionalField_ShouldReturnInvalidInput()
    {
        var repo = new FakeListingRepository(CreateSeedListing());
        var handler = new UpdateListingHandler(repo);

        var result = await handler.HandleAsync(new UpdateListingCommand(
            201, 10, null, null, Price: -500_000, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidInput.Code, result.Error.Code);
    }

    [Theory]
    [InlineData("DRAFT")]
    [InlineData("REJECTED")]
    [InlineData("HIDDEN")]
    public async Task HandleAsync_WhenEditableStatusAndValid_ShouldUpdateFieldsAndClearBlankHouseRules(string status)
    {
        var listing = CreateSeedListing(status: status);
        var repo = new FakeListingRepository(listing);
        var handler = new UpdateListingHandler(repo);

        var result = await handler.HandleAsync(new UpdateListingCommand(
            201, 10, "  Tiêu đề mới  ", null, 4_200_000, null, 12, "   "));

        Assert.True(result.IsSuccess);
        Assert.Equal("Tiêu đề mới", result.Value.Title);
        Assert.Equal("Mô tả cũ", result.Value.Description);
        Assert.Equal(4_200_000, result.Value.Price);
        Assert.Equal(12, result.Value.MinLeaseMonths);
        Assert.Null(result.Value.HouseRules);
    }
}
