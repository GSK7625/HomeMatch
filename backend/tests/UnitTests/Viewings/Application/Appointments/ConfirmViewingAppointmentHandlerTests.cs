using HomeMatch.Modules.Viewings.Application.Commands.ConfirmViewingAppointment;
using HomeMatch.Modules.Viewings.Domain.Constants;
using HomeMatch.Modules.Viewings.Domain.Entities;
using HomeMatch.Modules.Viewings.Domain.Enums;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.UnitTests.Viewings.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Viewings.Application.Appointments;

[Trait("Category", "Unit")]
public class ConfirmViewingAppointmentHandlerTests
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
    public async Task ConfirmViewingAppointment_ShouldEnforceLandlordOwnershipDeletedListingAndConflict()
    {
        var appointment = new ViewingAppointment
        {
            Id = 50,
            TenantId = 301,
            ListingId = 10,
            AppointmentTime = DateTimeOffset.UtcNow.AddDays(2),
            DurationMinutes = 30,
            Status = ViewingAppointmentStatus.Pending
        };
        var repo = new FakeViewingRepo(appointment);
        var listingReader = new FakeListingReader(PublishedListing);
        var notifications = new FakeNotifications();
        var handler = new ConfirmViewingAppointmentHandler(repo, listingReader, new FakeUsersReader(), notifications, NullLogger<ConfirmViewingAppointmentHandler>.Instance);

        // Non-owner forbidden
        var forbidden = await handler.HandleAsync(new ConfirmViewingAppointmentCommand(50, ActorUserId: 999));
        Assert.Equal(ViewingErrors.Forbidden.Code, forbidden.Error.Code);

        // Soft-deleted listing rejected
        listingReader.SetListing(PublishedListing with { DeletedAt = DateTimeOffset.UtcNow });
        var deletedRes = await handler.HandleAsync(new ConfirmViewingAppointmentCommand(50, ActorUserId: 201));
        Assert.Equal(ViewingErrors.ListingDeleted.Code, deletedRes.Error.Code);

        // Restore active listing and confirm
        listingReader.SetListing(PublishedListing);
        var ok = await handler.HandleAsync(new ConfirmViewingAppointmentCommand(50, ActorUserId: 201));
        Assert.True(ok.IsSuccess);
        Assert.Equal(ViewingAppointmentStatus.Confirmed, ok.Value.Status);
        Assert.Contains(301, notifications.PublishedUsers);
    }
}
