using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Admin;
using HomeMatch.Shared.Contracts.Identity;

namespace HomeMatch.UnitTests.Listings.Fakes;

internal sealed class FakeListingRepository : IListingRepository
{
    private readonly bool _recordViewResult;
    private readonly Listing? _singleListing;

    public FakeListingRepository(Listing? listing = null, bool recordViewResult = false)
    {
        _singleListing = listing;
        _recordViewResult = recordViewResult;
        if (listing is not null)
        {
            ById[listing.Id] = listing;
            AdminStats = new AdminListingStatsSnapshot(1, listing.Status == "PUBLISHED" ? 1 : 0, 0, 0, 0, 0, 0, listing.ViewCount, 1);
        }
    }

    public Dictionary<long, Listing> ById { get; } = [];
    public Dictionary<long, ListingCoordinates> Coords { get; } = [];
    public ListingCoordinates? DefaultCoordinates { get; set; }
    public IReadOnlyList<Listing> PublicByRoom { get; set; } = [];
    public (IReadOnlyList<ListingSearchItemDto> Items, int TotalCount) SearchResult { get; set; } = ([], 0);
    public SearchListingsQuery? LastSearchQuery { get; private set; }
    public AdminListingStatsSnapshot AdminStats { get; set; } = new(0, 0, 0, 0, 0, 0, 0, 0, 0);
    public List<(long ListingId, long? UserId, string? IpAddress)> RecordedViews { get; } = [];

    public Task<int> ExpirePublishedAsync(DateTimeOffset now, long? roomId, CancellationToken cancellationToken) =>
        Task.FromResult(0);

    public Task<(IReadOnlyList<ListingSearchItemDto> Items, int TotalCount)> SearchPublicAsync(
        SearchListingsQuery query, long[] roomIds, long[] keywordRoomIds, CancellationToken cancellationToken)
    {
        LastSearchQuery = query;
        return Task.FromResult(SearchResult);
    }

    public Task<Listing?> GetByIdAsync(long listingId, CancellationToken cancellationToken) =>
        Task.FromResult(ById.TryGetValue(listingId, out var l) ? l : null);

    public Task<IReadOnlyList<Listing>> GetPublicByRoomIdsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult(PublicByRoom);

    public Task<Listing?> GetOwnedAsync(long landlordId, long listingId, CancellationToken cancellationToken) =>
        Task.FromResult<Listing?>(null);

    public Task<Listing?> GetOwnedForDeletionAsync(long landlordId, long listingId, CancellationToken cancellationToken) =>
        Task.FromResult<Listing?>(null);

    public Task<IReadOnlyList<Listing>> GetMineAsync(long landlordId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Listing>>([]);

    public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetPendingAsync(int page, int pageSize, CancellationToken cancellationToken) =>
        Task.FromResult<(IReadOnlyList<Listing>, int)>(([], 0));

    public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetAdminListingsAsync(
        string? status, string? keyword, int page, int pageSize, CancellationToken cancellationToken)
    {
        IReadOnlyList<Listing> items = _singleListing is not null ? [_singleListing] : [];
        return Task.FromResult((items, items.Count));
    }

    public Task<AdminListingStatsSnapshot> GetAdminStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken) =>
        Task.FromResult(AdminStats);

    public Task<IReadOnlyList<Listing>> GetPublicCandidatesAsync(int offset, int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Listing>>([]);

    public Task<bool> SlugExistsAsync(string slug, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(false);

    public Task<bool> HasOtherPublishedAsync(long roomId, long listingId, CancellationToken cancellationToken) =>
        Task.FromResult(false);

    public Task<bool> RoomHasListingAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(false);

    public Task<ListingCoordinates?> GetCoordinatesAsync(long listingId, CancellationToken cancellationToken) =>
        Task.FromResult(Coords.TryGetValue(listingId, out var c) ? c : DefaultCoordinates);

    public Task<IReadOnlyDictionary<long, ListingCoordinates>> GetCoordinatesBatchAsync(
        IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, ListingCoordinates>>(Coords);

    public Task SetCoordinatesAsync(Listing listing, double longitude, double latitude, CancellationToken cancellationToken) =>
        Task.CompletedTask;

    public Task<bool> RecordViewAsync(long listingId, long? userId, string? ipAddress, DateTimeOffset viewedAt, CancellationToken cancellationToken)
    {
        RecordedViews.Add((listingId, userId, ipAddress));
        return Task.FromResult(_recordViewResult);
    }

    public void Add(Listing entity) { }

    public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) =>
        Task.FromResult(Result.Success());
}

internal sealed class FakeRoomListingReader(string? defaultStatus = null) : IRoomListingReader
{
    public List<RoomListingSearchMatch> Matches { get; } = [];
    public Dictionary<long, RoomCardSummary> Cards { get; } = [];
    public Dictionary<long, string> RoomStatuses { get; } = [];

    public Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(RoomListingSearchFilter filter, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingSearchMatch>>(Matches);

    public Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(RoomStatuses.TryGetValue(roomId, out var status)
            ? new RoomListingSnapshot(roomId, 1, 201, status, "01", "001", "Số 1")
            : null);

    public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken)
    {
        var resolvedStatus = RoomStatuses.TryGetValue(roomId, out var status) ? status : defaultStatus;
        if (resolvedStatus is null)
        {
            return Task.FromResult<RoomListingDetailSnapshot?>(null);
        }

        return Task.FromResult<RoomListingDetailSnapshot?>(new RoomListingDetailSnapshot(
            roomId,
            $"P.{roomId}",
            1,
            25m,
            "STUDIO",
            2,
            resolvedStatus,
            DateOnly.FromDateTime(DateTime.UtcNow),
            new RoomListingPropertySnapshot(1, "Nhà A", "BOARDING_HOUSE", "01", "Hà Nội", "001", "Hàng Trống", "Hoàn Kiếm", "Số 1"),
            [],
            []));
    }

    public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomListingSnapshot>>(new Dictionary<long, RoomListingSnapshot>());

    public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomCardSummary>>(Cards);

    public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) =>
        Task.FromResult(true);

    public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>([]);

    public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) =>
        Task.FromResult(true);
}

internal sealed class FakeSavedListingRepository : ISavedListingRepository
{
    private readonly HashSet<(long UserId, long ListingId)> _saved = [];

    public Task<bool> ToggleAsync(long userId, long listingId, CancellationToken cancellationToken)
    {
        var key = (userId, listingId);
        if (_saved.Remove(key)) return Task.FromResult(false);
        _saved.Add(key);
        return Task.FromResult(true);
    }

    public Task<IReadOnlyList<SavedListing>> GetForUserAsync(long userId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<SavedListing>>([]);
}

internal sealed class FakeViolationReportRepository : IViolationReportRepository
{
    private readonly List<ViolationReport> _items = [];
    private long _nextId = 1;

    public void Add(ViolationReport report)
    {
        report.Id = _nextId++;
        _items.Add(report);
    }

    public Task<ViolationReport?> GetByIdAsync(long id, CancellationToken cancellationToken) =>
        Task.FromResult(_items.FirstOrDefault(r => r.Id == id));

    public Task<(IReadOnlyList<ViolationReport> Items, int TotalCount)> GetPagedAsync(string? status, string? targetType, int page, int pageSize, CancellationToken cancellationToken) =>
        Task.FromResult<(IReadOnlyList<ViolationReport>, int)>((_items, _items.Count));

    public Task<AdminReportStatsSnapshot> GetStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken) =>
        Task.FromResult(new AdminReportStatsSnapshot(_items.Count, _items.Count(r => r.Status == "PENDING"), _items.Count(r => r.Status == "RESOLVED"), _items.Count(r => r.Status == "DISMISSED"), _items.Count));

    public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
}

internal sealed class FakeListingsIdentityReader : IIdentityUserReader
{
    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IdentityUserInfo?>(new IdentityUserInfo(userId, $"User {userId}", $"user{userId}@test.vn", null, "Tenant"));

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
}

internal sealed class FakeIdentityStatsReader : IAdminIdentityStatsReader
{
    public Task<AdminIdentityStats> GetStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken = default) =>
        Task.FromResult(new AdminIdentityStats(10, 7, 2, 1, 4));
}

internal sealed class FakePropertyStatsReader : IAdminPropertyStatsReader
{
    public Task<AdminPropertyStats> GetStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken = default) =>
        Task.FromResult(new AdminPropertyStats(2, 5, 3, 2, 0, 2));
}
