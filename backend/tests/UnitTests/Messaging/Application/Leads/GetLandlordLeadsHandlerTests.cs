using HomeMatch.Modules.Messaging.Application.Queries.GetLandlordLeads;
using HomeMatch.Modules.Messaging.Domain.Entities;
using HomeMatch.Modules.Messaging.Domain.Enums;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Properties;
using HomeMatch.UnitTests.Messaging.Fakes;

namespace HomeMatch.UnitTests.Messaging.Application.Leads;

[Trait("Category", "Unit")]
public class GetLandlordLeadsHandlerTests
{
    [Fact]
    public async Task GetLandlordLeads_ShouldFilterByListingRoomStatusAndSearch()
    {
        var leads = new List<Lead>
        {
            new()
            {
                Id = 1,
                TenantId = 101,
                ListingId = 10,
                Status = LeadStatus.Contacted,
                Source = LeadSource.Direct,
                Notes = "Hỏi xem phòng cuối tuần",
                CreatedAt = DateTimeOffset.UtcNow.AddHours(-2)
            },
            new()
            {
                Id = 2,
                TenantId = 102,
                ListingId = 20,
                Status = LeadStatus.ViewingScheduled,
                Source = LeadSource.SearchFilter,
                Notes = "Đã hẹn xem tối thứ 6",
                CreatedAt = DateTimeOffset.UtcNow.AddHours(-1)
            }
        };

        var handler = new GetLandlordLeadsHandler(
            new FakeLeadRepository(leads, new Dictionary<(long, long), long> { [(101, 10)] = 500 }),
            new FakeListingDashboardReader(
            [
                new DashboardListingInfo(10, 1001, 2, "Phòng studio Giải Phóng", "PUBLISHED", 120),
                new DashboardListingInfo(20, 1002, 2, "Phòng 1PN Trịnh Đình Cửu", "PUBLISHED", 80)
            ]),
            new FakePropertyDashboardReader(
            [
                new DashboardRoomInfo(1001, 50, "Nhà trọ Giải Phóng", "101", "AVAILABLE"),
                new DashboardRoomInfo(1002, 51, "Chung cư mini Định Công", "502", "AVAILABLE")
            ]),
            new FakeLeadUserReader(
            [
                new IdentityUserInfo(101, "Trần Bình An", "an@homematch.vn", "0903000001", "Tenant"),
                new IdentityUserInfo(102, "Nguyễn Thu Hà", "ha@homematch.vn", "0903000002", "Tenant")
            ]));

        var allResult = await handler.HandleAsync(new GetLandlordLeadsQuery(LandlordId: 2));
        Assert.True(allResult.IsSuccess);
        Assert.Equal(2, allResult.Value.TotalCount);
        Assert.Equal(1, allResult.Value.Summary.ContactedCount);
        Assert.Equal(1, allResult.Value.Summary.ViewingScheduledCount);
        Assert.Equal(2, allResult.Value.ListingOptions.Count);
        Assert.Equal(500, allResult.Value.Items.First(i => i.Id == 1).ConversationId);

        var filtered = await handler.HandleAsync(new GetLandlordLeadsQuery(
            LandlordId: 2,
            RoomId: 1002,
            Status: LeadStatus.ViewingScheduled,
            Search: "Thu Hà"));
        Assert.True(filtered.IsSuccess);
        Assert.Single(filtered.Value.Items);
        Assert.Equal(2, filtered.Value.Items[0].Id);
        Assert.Equal("502", filtered.Value.Items[0].RoomNumber);
    }

    [Fact]
    public async Task GetLandlordLeads_WhenStatusInvalid_ShouldFail()
    {
        var handler = new GetLandlordLeadsHandler(
            new FakeLeadRepository([], new Dictionary<(long, long), long>()),
            new FakeListingDashboardReader([]),
            new FakePropertyDashboardReader([]),
            new FakeLeadUserReader([]));

        var result = await handler.HandleAsync(new GetLandlordLeadsQuery(LandlordId: 2, Status: "UNKNOWN_STATUS"));
        Assert.True(result.IsFailure);
        Assert.Equal("Messaging.InvalidLeadStatus", result.Error.Code);
    }
}
