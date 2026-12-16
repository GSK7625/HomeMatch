using HomeMatch.Modules.Listings.Application.Features.Moderation.AdminHideListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Moderation;

[Trait("Category", "Unit")]
public class AdminHideListingHandlerTests
{
    [Fact]
    public async Task AdminHideListing_WhenPublished_ShouldSetHiddenAndReason()
    {
        var listing = new Listing { Id = 12, LandlordId = 2, RoomId = 5, Title = "Tin vi pham", Status = "PUBLISHED" };
        var repo = new FakeListingRepository(listing);
        var handler = new AdminHideListingHandler(repo);

        var res = await handler.HandleAsync(new AdminHideListingCommand(1, 12, "Gia mao dia chi"));

        Assert.True(res.IsSuccess);
        Assert.Equal("HIDDEN", res.Value.Status);
        Assert.Equal("Gia mao dia chi", listing.RejectionReason);
    }
}
