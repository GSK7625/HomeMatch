using HomeMatch.Modules.Viewings.Application.Commands.BookViewingAppointment;
using HomeMatch.Modules.Viewings.Domain.Constants;
using HomeMatch.Modules.Viewings.Domain.Enums;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.UnitTests.Viewings.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Viewings.Application.Appointments;

[Trait("Category", "Unit")]
public class BookViewingAppointmentHandlerTests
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
    public async Task BookViewingAppointment_WhenValidVirtual_ShouldCreatePendingWithRemindAtAndVirtualRoom()
    {
        var repo = new FakeViewingRepo();
        var notifications = new FakeNotifications();
        var handler = new BookViewingAppointmentHandler(
            repo,
            new FakeListingReader(PublishedListing),
            new FakeUsersReader(),
            notifications,
            NullLogger<BookViewingAppointmentHandler>.Instance);

        var targetTime = DateTimeOffset.UtcNow.AddDays(1);
        var res = await handler.HandleAsync(new BookViewingAppointmentCommand(
            TenantId: 301,
            ListingId: 10,
            AppointmentTime: targetTime,
            DurationMinutes: 45,
            Notes: "Xem buổi chiều",
            IsVirtualViewing: true));

        Assert.True(res.IsSuccess);
        Assert.Equal(ViewingAppointmentStatus.Pending, res.Value.Status);
        Assert.NotNull(res.Value.VirtualViewing?.RoomUrl);
        Assert.Single(repo.Appointments);
        Assert.Equal(targetTime.ToUniversalTime().AddHours(-2), repo.Appointments[0].RemindAt);
        Assert.False(repo.Appointments[0].IsReminded);
        Assert.Single(notifications.PublishedUsers);
        Assert.Equal(201, notifications.PublishedUsers[0]);
    }

    [Fact]
    public async Task BookViewingAppointment_WhenInvalidOrConflicting_ShouldFailWithExpectedErrors()
    {
        var repo = new FakeViewingRepo();
        var listingReader = new FakeListingReader(PublishedListing);
        var usersReader = new FakeUsersReader();
        var handler = new BookViewingAppointmentHandler(repo, listingReader, usersReader, new FakeNotifications(), NullLogger<BookViewingAppointmentHandler>.Instance);

        var future = DateTimeOffset.UtcNow.AddHours(5);

        // Duration out of [15, 180]
        var badDur = await handler.HandleAsync(new BookViewingAppointmentCommand(301, 10, future, DurationMinutes: 10));
        Assert.Equal(ViewingErrors.InvalidDuration.Code, badDur.Error.Code);

        // Past time
        var pastRes = await handler.HandleAsync(new BookViewingAppointmentCommand(301, 10, DateTimeOffset.UtcNow.AddMinutes(-5), 30));
        Assert.Equal(ViewingErrors.TimeInPast.Code, pastRes.Error.Code);

        // Landlord booking not allowed
        var landlordBook = await handler.HandleAsync(new BookViewingAppointmentCommand(201, 10, future, 30));
        Assert.Equal(ViewingErrors.LandlordBookingNotAllowed.Code, landlordBook.Error.Code);

        // Unpublished listing
        var unpubRes = await handler.HandleAsync(new BookViewingAppointmentCommand(301, 999, future, 30));
        Assert.Equal(ViewingErrors.ListingNotFound.Code, unpubRes.Error.Code);

        // Schedule conflict
        repo.HasOverlap = true;
        var conflictRes = await handler.HandleAsync(new BookViewingAppointmentCommand(301, 10, future, 30));
        Assert.Equal(ViewingErrors.ScheduleConflict.Code, conflictRes.Error.Code);
    }
}
