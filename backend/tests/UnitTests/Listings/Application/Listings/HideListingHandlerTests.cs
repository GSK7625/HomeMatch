using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.HideListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class HideListingHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenListingNotOwned_ShouldReturnListingNotFound()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PUBLISHED" };
        var handler = new HideListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new HideListingCommand(999, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, result.Error.Code);
    }

    [Theory]
    [InlineData("PUBLISHED")]
    [InlineData("PENDING_APPROVAL")]
    public async Task HandleAsync_WhenPublishedOrPending_ShouldTransitionToHidden(string initialStatus)
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = initialStatus };
        var handler = new HideListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new HideListingCommand(201, 10));

        Assert.True(result.IsSuccess);
        Assert.Equal("HIDDEN", result.Value.Status);
    }

    [Fact]
    public async Task HandleAsync_WhenAlreadyHidden_ShouldBeIdempotentSuccess()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "HIDDEN" };
        var handler = new HideListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new HideListingCommand(201, 10));

        Assert.True(result.IsSuccess);
        Assert.Equal("HIDDEN", result.Value.Status);
    }

    [Theory]
    [InlineData("DRAFT")]
    [InlineData("REJECTED")]
    public async Task HandleAsync_WhenDraftOrRejected_ShouldReturnInvalidStatus(string initialStatus)
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = initialStatus };
        var handler = new HideListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new HideListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidStatus.Code, result.Error.Code);
    }
}
