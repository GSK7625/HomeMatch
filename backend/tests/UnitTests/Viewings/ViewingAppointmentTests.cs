using HomeMatch.Modules.Viewings.Application.Commands.BookViewingAppointment;
using HomeMatch.Modules.Viewings.Application.Commands.CancelViewingAppointment;
using HomeMatch.Modules.Viewings.Application.Commands.ConfirmViewingAppointment;
using HomeMatch.Modules.Viewings.Application.Interfaces;
using HomeMatch.Modules.Viewings.Domain.Constants;
using HomeMatch.Modules.Viewings.Domain.Entities;
using HomeMatch.Modules.Viewings.Domain.Enums;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Notifications;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests;

public class ViewingAppointmentTests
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

    // --- Fakes ---

    private sealed class FakeViewingRepo(params ViewingAppointment[] seed) : IViewingAppointmentRepository
    {
        public List<ViewingAppointment> Appointments { get; } = [.. seed];
        public bool HasOverlap { get; set; }

        public Task<ViewingAppointment?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
            Task.FromResult(Appointments.FirstOrDefault(a => a.Id == id));

        public Task<bool> HasOverlappingAppointmentAsync(IReadOnlyCollection<long> listingIds, DateTimeOffset startTime, int durationMinutes, long? excludeAppointmentId = null, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasOverlap);

        public Task<(IReadOnlyList<ViewingAppointment> Items, int TotalCount)> GetPagedByTenantAsync(long tenantId, string? status, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<ViewingAppointment>, int)>((Appointments, Appointments.Count));

        public Task<(IReadOnlyList<ViewingAppointment> Items, int TotalCount)> GetPagedByListingIdsAsync(IReadOnlyCollection<long> listingIds, string? status, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<ViewingAppointment>, int)>((Appointments, Appointments.Count));

        public Task<int> CountByTenantAsync(long tenantId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Appointments.Count(a => a.TenantId == tenantId));

        public Task AddAsync(ViewingAppointment appointment, CancellationToken cancellationToken = default)
        {
            if (appointment.Id == 0) appointment.Id = Appointments.Count + 1;
            Appointments.Add(appointment);
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task<bool> TrySaveChangesAsync(ViewingAppointment appointment, string expectedStatus, CancellationToken cancellationToken = default) =>
            Task.FromResult(true);
    }

    private sealed class FakeListingReader(ListingContractInfo listing) : IListingContractReader
    {
        private ListingContractInfo _listing = listing;
        public void SetListing(ListingContractInfo updated) => _listing = updated;

        public Task<ListingContractInfo?> GetListingByIdAsync(long listingId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_listing.ListingId == listingId ? _listing : null);

        public Task<IReadOnlyDictionary<long, ListingContractInfo>> GetListingsByIdsAsync(IEnumerable<long> listingIds, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<long, ListingContractInfo>>(new Dictionary<long, ListingContractInfo>());

        public Task<IReadOnlyList<long>> GetListingIdsByLandlordIdAsync(long landlordId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<long>>([_listing.ListingId]);

        public Task<IReadOnlyList<long>> GetListingIdsByRoomIdAsync(long roomId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<long>>([_listing.ListingId]);
    }

    private sealed class FakeUsersReader : IIdentityUserReader
    {
        private readonly Dictionary<long, IdentityUserInfo> _users = new()
        {
            [201] = new IdentityUserInfo(201, "Chủ nhà A", "landlord@test.vn", "0901000001", "Landlord"),
            [301] = new IdentityUserInfo(301, "Người thuê B", "tenant@test.vn", "0902000002", "Tenant")
        };

        public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_users.TryGetValue(userId, out var u) ? u : null);

        public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
    }

    private sealed class FakeNotifications : INotificationPublisher
    {
        public List<long> PublishedUsers { get; } = [];

        public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
        {
            PublishedUsers.Add(userId);
            return Task.CompletedTask;
        }
    }
}
