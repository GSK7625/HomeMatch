using HomeMatch.Modules.Messaging.Application.Commands.UpdateLeadStatus;
using HomeMatch.Modules.Messaging.Domain.Entities;
using HomeMatch.Modules.Messaging.Domain.Enums;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Properties;
using HomeMatch.UnitTests.Messaging.Fakes;

namespace HomeMatch.UnitTests.Messaging.Application.Leads;

[Trait("Category", "Unit")]
public class UpdateLeadStatusHandlerTests
{
    [Fact]
    public async Task UpdateLeadStatus_WhenOwnedByLandlord_ShouldUpdateStatusAndNotes()
    {
        var lead = new Lead
        {
            Id = 7,
            TenantId = 101,
            ListingId = 10,
            Status = LeadStatus.Contacted,
            Source = LeadSource.Direct
        };
        var repo = new FakeLeadRepository([lead], new Dictionary<(long, long), long> { [(101, 10)] = 999 });
        var handler = new UpdateLeadStatusHandler(
            repo,
            new FakeListingDashboardReader([new DashboardListingInfo(10, 1001, 2, "Phòng 101", "PUBLISHED", 10)]),
            new FakePropertyDashboardReader([new DashboardRoomInfo(1001, 50, "Nhà A", "101", "AVAILABLE")]),
            new FakeLeadUserReader([new IdentityUserInfo(101, "Trần Bình An", "an@homematch.vn", "0903000001", "Tenant")]));

        var res = await handler.HandleAsync(new UpdateLeadStatusCommand(
            LeadId: 7,
            LandlordId: 2,
            Status: LeadStatus.ViewingScheduled,
            Notes: "  Hẹn xem lúc 18h  ",
            UpdateNotes: true));

        Assert.True(res.IsSuccess);
        Assert.Equal(LeadStatus.ViewingScheduled, res.Value.Status);
        Assert.Equal("Hẹn xem lúc 18h", res.Value.Notes);
        Assert.Equal(999, res.Value.ConversationId);
        Assert.True(repo.Saved);
    }

    [Fact]
    public async Task UpdateLeadStatus_WhenLeadBelongsToAnotherLandlord_ShouldReturnForbidden()
    {
        var lead = new Lead
        {
            Id = 8,
            TenantId = 101,
            ListingId = 99,
            Status = LeadStatus.New
        };
        var handler = new UpdateLeadStatusHandler(
            new FakeLeadRepository([lead], new Dictionary<(long, long), long>()),
            new FakeListingDashboardReader([new DashboardListingInfo(10, 1001, 2, "Tin của chủ nhà 2", "PUBLISHED", 10)]),
            new FakePropertyDashboardReader([]),
            new FakeLeadUserReader([]));

        var res = await handler.HandleAsync(new UpdateLeadStatusCommand(
            LeadId: 8,
            LandlordId: 2,
            Status: LeadStatus.Contacted,
            Notes: null,
            UpdateNotes: false));

        Assert.True(res.IsFailure);
        Assert.Equal("Messaging.LeadForbidden", res.Error.Code);
    }
}
