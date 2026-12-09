using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.DeleteListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class DeleteListingHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenListingNotOwned_ShouldReturnListingNotFound()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "DRAFT" };
        var viewings = new FakeViewingCancellationWriter();
        var handler = new DeleteListingHandler(new FakeListingRepository(listing), viewings);

        var result = await handler.HandleAsync(new DeleteListingCommand(999, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, result.Error.Code);
        Assert.Empty(viewings.CancelledListingIds);
    }

    [Fact]
    public async Task HandleAsync_WhenPublishedAndNotDeleted_ShouldReturnEditLocked()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PUBLISHED" };
        var viewings = new FakeViewingCancellationWriter();
        var handler = new DeleteListingHandler(new FakeListingRepository(listing), viewings);

        var result = await handler.HandleAsync(new DeleteListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.EditLocked.Code, result.Error.Code);
        Assert.Null(listing.DeletedAt);
        Assert.Empty(viewings.CancelledListingIds);
    }

    [Fact]
    public async Task HandleAsync_WhenEditable_ShouldSoftDeleteAndCancelViewings()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "DRAFT" };
        var viewings = new FakeViewingCancellationWriter();
        var handler = new DeleteListingHandler(new FakeListingRepository(listing), viewings);

        var result = await handler.HandleAsync(new DeleteListingCommand(201, 10));

        Assert.True(result.IsSuccess);
        Assert.NotNull(listing.DeletedAt);
        Assert.Equal([10L], viewings.CancelledListingIds);
    }

    [Fact]
    public async Task HandleAsync_WhenAlreadySoftDeleted_ShouldStayIdempotentAndRetryCancelViewings()
    {
        var originalDeletedAt = DateTimeOffset.UtcNow.AddHours(-2);
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PUBLISHED", DeletedAt = originalDeletedAt };
        var viewings = new FakeViewingCancellationWriter();
        var handler = new DeleteListingHandler(new FakeListingRepository(listing), viewings);

        var result = await handler.HandleAsync(new DeleteListingCommand(201, 10));

        Assert.True(result.IsSuccess);
        Assert.Equal(originalDeletedAt, listing.DeletedAt);
        Assert.Equal([10L], viewings.CancelledListingIds);
    }
}
