using HomeMatch.Modules.Listings.Application.Features.AdminDashboard;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.AdminDashboard;

[Trait("Category", "Unit")]
public class GetAdminDashboardHandlerTests
{
    [Fact]
    public async Task GetAdminDashboard_WithMonthPeriod_ShouldAggregateAllModules()
    {
        var listing = new Listing { Id = 1, LandlordId = 2, RoomId = 1, Title = "T1", Status = "PUBLISHED", ViewCount = 12, CreatedAt = DateTimeOffset.UtcNow };
        var handler = new GetAdminDashboardHandler(
            new FakeIdentityStatsReader(),
            new FakePropertyStatsReader(),
            new FakeListingRepository(listing),
            new FakeViolationReportRepository());

        var res = await handler.HandleAsync(new GetAdminDashboardQuery("month"));

        Assert.True(res.IsSuccess);
        Assert.Equal("month", res.Value.Period);
        Assert.NotNull(res.Value.FromUtc);
        Assert.Equal(10, res.Value.Users.TotalUsers);
        Assert.Equal(5, res.Value.Properties.TotalRooms);
        Assert.Equal(1, res.Value.Listings.PublishedListings);
    }
}
