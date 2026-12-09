using HomeMatch.Modules.Viewings.Application.Interfaces;
using HomeMatch.Modules.Viewings.Domain.Entities;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.UnitTests.Viewings.Fakes;

internal sealed class FakeViewingRepo(params ViewingAppointment[] seed) : IViewingAppointmentRepository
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

internal sealed class FakeListingReader(ListingContractInfo listing) : IListingContractReader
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

internal sealed class FakeUsersReader : IIdentityUserReader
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

internal sealed class FakeNotifications : INotificationPublisher
{
    public List<long> PublishedUsers { get; } = [];

    public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
    {
        PublishedUsers.Add(userId);
        return Task.CompletedTask;
    }
}
