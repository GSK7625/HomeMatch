using HomeMatch.Modules.Viewings.Application.Commands.CancelViewingAppointment;
using HomeMatch.Modules.Viewings.Domain.Constants;
using HomeMatch.Modules.Viewings.Domain.Entities;
using HomeMatch.Modules.Viewings.Domain.Enums;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.UnitTests.Viewings.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Viewings.Application.Appointments;

[Trait("Category", "Unit")]
public class CancelViewingAppointmentHandlerTests
{
    private static readonly ListingContractInfo PublishedListing = new(
        ListingId: 10,
        RoomId: 101,
        LandlordId: 201,
        Title: "Studio Cầu Giấy",
        Price: 4_500_000,
        Address: "Hà Nội",
        PrimaryImageUrl: null,
        IsPublished: true);

    [Fact]
    public async Task CancelViewingAppointment_ShouldRecordActorRoleAndRejectCompletedOrUnauthorized()
    {
        var tenantCancelTarget = new ViewingAppointment { Id = 1, TenantId = 301, ListingId = 10, Status = ViewingAppointmentStatus.Pending, AppointmentTime = DateTimeOffset.UtcNow.AddDays(1), DurationMinutes = 30 };
        var landlordCancelTarget = new ViewingAppointment { Id = 2, TenantId = 301, ListingId = 10, Status = ViewingAppointmentStatus.Confirmed, AppointmentTime = DateTimeOffset.UtcNow.AddDays(2), DurationMinutes = 30 };
        var completedTarget = new ViewingAppointment { Id = 3, TenantId = 301, ListingId = 10, Status = ViewingAppointmentStatus.Completed, AppointmentTime = DateTimeOffset.UtcNow.AddDays(-1), DurationMinutes = 30 };

        var repo = new FakeViewingRepo(tenantCancelTarget, landlordCancelTarget, completedTarget);
        var handler = new CancelViewingAppointmentHandler(repo, new FakeListingReader(PublishedListing), new FakeUsersReader(), new FakeNotifications(), NullLogger<CancelViewingAppointmentHandler>.Instance);

        // Unauthorized third party
        var forbidden = await handler.HandleAsync(new CancelViewingAppointmentCommand(1, 999, "Không liên quan"));
        Assert.Equal(ViewingErrors.Forbidden.Code, forbidden.Error.Code);

        // Cannot cancel completed appointment
        var completedErr = await handler.HandleAsync(new CancelViewingAppointmentCommand(3, 301, "Hủy muộn"));
        Assert.Equal("Viewing.InvalidStatusTransition", completedErr.Error.Code);

        // Tenant cancels
        var byTenant = await handler.HandleAsync(new CancelViewingAppointmentCommand(1, 301, "Bận đột xuất"));
        Assert.True(byTenant.IsSuccess);
        Assert.Equal(ViewingCancelledBy.Tenant, tenantCancelTarget.CancelledBy);

        // Landlord cancels
        var byLandlord = await handler.HandleAsync(new CancelViewingAppointmentCommand(2, 201, "Phòng vừa có người cọc"));
        Assert.True(byLandlord.IsSuccess);
        Assert.Equal(ViewingCancelledBy.Landlord, landlordCancelTarget.CancelledBy);
    }
}
