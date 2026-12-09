using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.ToggleSaveListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Favorites;

[Trait("Category", "Unit")]
public class ToggleSaveListingHandlerTests
{
    private static Listing CreatePublishedListing(long id, long roomId, long price = 4_000_000) => new()
    {
        Id = id,
        RoomId = roomId,
        LandlordId = 201,
        Title = $"Phòng #{roomId}",
        Slug = $"phong-{roomId}",
        Description = "Mô tả",
        Price = price,
        DepositAmount = price,
        MinLeaseMonths = 6,
        Status = "PUBLISHED",
        PublishedAt = DateTimeOffset.UtcNow.AddDays(-1),
        ExpiresAt = DateTimeOffset.UtcNow.AddDays(30)
    };

    [Fact]
    public async Task ToggleSaveListing_ShouldToggleWhenPublicAndRejectUnpublished()
    {
        var pubListing = CreatePublishedListing(10, 101);
        var draftListing = CreatePublishedListing(11, 102);
        draftListing.Status = "DRAFT";

        var listingRepo = new FakeListingRepository();
        listingRepo.ById[10] = pubListing;
        listingRepo.ById[11] = draftListing;

        var roomReader = new FakeRoomListingReader();
        roomReader.RoomStatuses[101] = "AVAILABLE";
        roomReader.RoomStatuses[102] = "AVAILABLE";

        var savedRepo = new FakeSavedListingRepository();
        var handler = new ToggleSaveListingHandler(listingRepo, savedRepo, roomReader);

        // Draft cannot be saved
        var failRes = await handler.HandleAsync(new ToggleSaveListingCommand(301, 11));
        Assert.Equal(ListingsErrors.ListingNotFound.Code, failRes.Error.Code);

        // First toggle saves (true), second removes (false)
        var first = await handler.HandleAsync(new ToggleSaveListingCommand(301, 10));
        Assert.True(first.IsSuccess);
        Assert.True(first.Value);

        var second = await handler.HandleAsync(new ToggleSaveListingCommand(301, 10));
        Assert.True(second.IsSuccess);
        Assert.False(second.Value);
    }
}
