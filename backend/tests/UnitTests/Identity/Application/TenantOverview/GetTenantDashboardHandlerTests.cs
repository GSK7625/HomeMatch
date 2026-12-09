using HomeMatch.Modules.Identity.Application.Features.TenantOverview.GetTenantDashboard;
using HomeMatch.UnitTests.Identity.Fakes;

namespace HomeMatch.UnitTests.Identity.Application.TenantOverview;

[Trait("Category", "Unit")]
public class GetTenantDashboardHandlerTests
{
    [Fact]
    public async Task GetTenantDashboardHandler_ShouldAggregateActivityViewingAndMessagingCounts()
    {
        var handler = new GetTenantDashboardHandler(
            new FakeUserReader(),
            new FakeListingActivityReader(viewed: 14, saved: 5),
            new FakeViewingStatsReader(3),
            new FakeMessagingStatsReader(4));

        var res = await handler.HandleAsync(new GetTenantDashboardQuery(301));

        Assert.True(res.IsSuccess);
        Assert.Equal(14, res.Value.TotalViewedListings);
        Assert.Equal(5, res.Value.TotalSavedListings);
        Assert.Equal(3, res.Value.TotalAppointments);
        Assert.Equal(4, res.Value.TotalConversations);
    }
}
