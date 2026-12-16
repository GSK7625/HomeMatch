using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.AddComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.ClearComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.GetMyComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.RemoveComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.UnitTests;

public class ComparisonsHandlersTests
{
    [Fact]
    public async Task AddComparisonItem_WhenValidListings_ShouldAddUpToThreeAndPreserveOrder()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var handler = new AddComparisonItemHandler(comparisons, listings, rooms);

        var r1 = await handler.HandleAsync(new AddComparisonItemCommand(10, 1));
        var r2 = await handler.HandleAsync(new AddComparisonItemCommand(10, 2));
        var r3 = await handler.HandleAsync(new AddComparisonItemCommand(10, 3));

        Assert.True(r1.IsSuccess);
        Assert.True(r2.IsSuccess);
        Assert.True(r3.IsSuccess);
        Assert.Equal([1L, 2L, 3L], r3.Value.Select(item => item.Listing.Id).ToArray());
    }

    [Fact]
    public async Task AddComparisonItem_WhenFourthListingAdded_ShouldReturnLimitReached()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var handler = new AddComparisonItemHandler(comparisons, listings, rooms);

        await handler.HandleAsync(new AddComparisonItemCommand(10, 1));
        await handler.HandleAsync(new AddComparisonItemCommand(10, 2));
        await handler.HandleAsync(new AddComparisonItemCommand(10, 3));

        var fourth = await handler.HandleAsync(new AddComparisonItemCommand(10, 4));

        Assert.True(fourth.IsFailure);
        Assert.Equal(ListingsErrors.ComparisonLimitReached.Code, fourth.Error.Code);
    }

    [Fact]
    public async Task AddComparisonItem_WhenDuplicateListingAdded_ShouldReturnAlreadyExists()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var handler = new AddComparisonItemHandler(comparisons, listings, rooms);

        await handler.HandleAsync(new AddComparisonItemCommand(10, 1));
        var dup = await handler.HandleAsync(new AddComparisonItemCommand(10, 1));

        Assert.True(dup.IsFailure);
        Assert.Equal(ListingsErrors.ComparisonAlreadyExists.Code, dup.Error.Code);
    }

    [Fact]
    public async Task AddComparisonItem_WhenListingNotPublicOrRoomRented_ShouldReturnNotFound()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var handler = new AddComparisonItemHandler(comparisons, listings, rooms);

        var draft = await handler.HandleAsync(new AddComparisonItemCommand(10, 5));
        var rented = await handler.HandleAsync(new AddComparisonItemCommand(10, 6));

        Assert.True(draft.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, draft.Error.Code);
        Assert.True(rented.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, rented.Error.Code);
    }

    [Fact]
    public async Task GetMyComparisons_WhenSomeSavedItemsAreNoLongerAvailable_ShouldFilterThemOut()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var addHandler = new AddComparisonItemHandler(comparisons, listings, rooms);
        var getHandler = new GetMyComparisonsHandler(comparisons, listings, rooms);

        await addHandler.HandleAsync(new AddComparisonItemCommand(10, 1));
        await addHandler.HandleAsync(new AddComparisonItemCommand(10, 2));
        rooms.SetRoomStatus(102, "RENTED");

        var result = await getHandler.HandleAsync(new GetMyComparisonsQuery(10));

        Assert.True(result.IsSuccess);
        Assert.Single(result.Value);
        Assert.Equal(1L, result.Value[0].Listing.Id);
    }

    [Fact]
    public async Task RemoveAndClearComparisons_ShouldIsolatePerUserAndReturnNotFoundWhenMissing()
    {
        var (comparisons, listings, rooms) = CreateFixtures();
        var addHandler = new AddComparisonItemHandler(comparisons, listings, rooms);
        var removeHandler = new RemoveComparisonItemHandler(comparisons);
        var clearHandler = new ClearComparisonsHandler(comparisons);
        var getHandler = new GetMyComparisonsHandler(comparisons, listings, rooms);

        await addHandler.HandleAsync(new AddComparisonItemCommand(10, 1));
        await addHandler.HandleAsync(new AddComparisonItemCommand(10, 2));
        await addHandler.HandleAsync(new AddComparisonItemCommand(20, 3));

        var missing = await removeHandler.HandleAsync(new RemoveComparisonItemCommand(10, 999));
        Assert.True(missing.IsFailure);
        Assert.Equal(ListingsErrors.ComparisonItemNotFound.Code, missing.Error.Code);

        var removed = await removeHandler.HandleAsync(new RemoveComparisonItemCommand(10, 1));
        Assert.True(removed.IsSuccess);

        var user10AfterRemove = await getHandler.HandleAsync(new GetMyComparisonsQuery(10));
        Assert.Equal([2L], user10AfterRemove.Value.Select(item => item.Listing.Id).ToArray());

        var cleared = await clearHandler.HandleAsync(new ClearComparisonsCommand(10));
        Assert.True(cleared.IsSuccess);

        var user10AfterClear = await getHandler.HandleAsync(new GetMyComparisonsQuery(10));
        var user20AfterClear = await getHandler.HandleAsync(new GetMyComparisonsQuery(20));
        Assert.Empty(user10AfterClear.Value);
        Assert.Single(user20AfterClear.Value);
    }

    private static (InMemoryComparisonRepository Comparisons, InMemoryListingRepository Listings, InMemoryRoomReader Rooms) CreateFixtures()
    {
        var now = DateTimeOffset.UtcNow;
        var listingEntities = new Dictionary<long, Listing>
        {
            [1] = CreateListing(1, 101, "PUBLISHED", now),
            [2] = CreateListing(2, 102, "PUBLISHED", now),
            [3] = CreateListing(3, 103, "PUBLISHED", now),
            [4] = CreateListing(4, 104, "PUBLISHED", now),
            [5] = CreateListing(5, 105, "DRAFT", now),
            [6] = CreateListing(6, 106, "PUBLISHED", now),
        };
        var roomStatuses = new Dictionary<long, string>
        {
            [101] = "AVAILABLE",
            [102] = "AVAILABLE",
            [103] = "AVAILABLE",
            [104] = "AVAILABLE",
            [105] = "AVAILABLE",
            [106] = "RENTED",
        };
        return (
            new InMemoryComparisonRepository(listingEntities),
            new InMemoryListingRepository(listingEntities),
            new InMemoryRoomReader(roomStatuses));
    }

    private static Listing CreateListing(long id, long roomId, string status, DateTimeOffset now) => new()
    {
        Id = id,
        RoomId = roomId,
        LandlordId = 1,
        Title = $"Phòng số {id}",
        Slug = $"phong-so-{id}",
        Description = "Mô tả phòng",
        Price = 3_000_000 + id * 100_000,
        DepositAmount = 3_000_000,
        MinLeaseMonths = 6,
        Status = status,
        PublishedAt = status == "PUBLISHED" ? now.AddDays(-1) : null,
        ExpiresAt = status == "PUBLISHED" ? now.AddDays(30) : null,
        CreatedAt = now.AddDays(-1),
        UpdatedAt = now.AddDays(-1)
    };

    private sealed class InMemoryComparisonRepository(Dictionary<long, Listing> listings) : IComparisonRepository
    {
        private readonly List<UserRoomComparison> _rows = [];
        private long _nextId = 1;

        public Task<IReadOnlyList<UserRoomComparison>> GetForUserAsync(long userId, CancellationToken cancellationToken)
        {
            var now = DateTimeOffset.UtcNow;
            IReadOnlyList<UserRoomComparison> result = _rows
                .Where(r => r.UserId == userId
                    && r.Listing.DeletedAt == null
                    && r.Listing.Status == "PUBLISHED"
                    && (r.Listing.ExpiresAt == null || r.Listing.ExpiresAt > now))
                .OrderBy(r => r.Slot)
                .ThenBy(r => r.Id)
                .ToArray();
            return Task.FromResult(result);
        }

        public Task<ComparisonAddStatus> AddAsync(long userId, long listingId, CancellationToken cancellationToken)
        {
            var userRows = _rows.Where(r => r.UserId == userId).OrderBy(r => r.Slot).ThenBy(r => r.Id).ToList();
            if (userRows.Any(r => r.ListingId == listingId))
                return Task.FromResult(ComparisonAddStatus.AlreadyExists);
            if (userRows.Count >= 3)
                return Task.FromResult(ComparisonAddStatus.LimitReached);

            _rows.Add(new UserRoomComparison
            {
                Id = _nextId++,
                UserId = userId,
                ListingId = listingId,
                Slot = userRows.Count + 1,
                CreatedAt = DateTimeOffset.UtcNow,
                Listing = listings[listingId]
            });
            return Task.FromResult(ComparisonAddStatus.Added);
        }

        public Task<bool> RemoveAsync(long userId, long listingId, CancellationToken cancellationToken)
        {
            var target = _rows.FirstOrDefault(r => r.UserId == userId && r.ListingId == listingId);
            if (target is null)
                return Task.FromResult(false);

            _rows.Remove(target);
            var remaining = _rows.Where(r => r.UserId == userId).OrderBy(r => r.Slot).ThenBy(r => r.Id).ToList();
            for (var i = 0; i < remaining.Count; i++)
                remaining[i].Slot = i + 1;

            return Task.FromResult(true);
        }

        public Task ClearAsync(long userId, CancellationToken cancellationToken)
        {
            _rows.RemoveAll(r => r.UserId == userId);
            return Task.CompletedTask;
        }
    }

    private sealed class InMemoryListingRepository(Dictionary<long, Listing> listings) : IListingRepository
    {
        public Task<Listing?> GetByIdAsync(long listingId, CancellationToken cancellationToken) =>
            Task.FromResult(listings.GetValueOrDefault(listingId));

        public Task<IReadOnlyDictionary<long, ListingCoordinates>> GetCoordinatesBatchAsync(
            IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken)
        {
            IReadOnlyDictionary<long, ListingCoordinates> result = listingIds.ToDictionary(
                id => id, _ => new ListingCoordinates(105.8, 21.0));
            return Task.FromResult(result);
        }

        public Task<int> ExpirePublishedAsync(DateTimeOffset now, long? roomId, CancellationToken cancellationToken) => Task.FromResult(0);
        public Task<(IReadOnlyList<ListingSearchItemDto> Items, int TotalCount)> SearchPublicAsync(SearchListingsQuery query, long[] roomIds, long[] keywordRoomIds, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<ListingSearchItemDto>, int)>(([], 0));
        public Task<SpatialMapPinBatchDto> GetSpatialMapPinCandidatesAsync(SearchMapPinsQuery query, int offset, int batchSize, CancellationToken cancellationToken) => Task.FromResult(new SpatialMapPinBatchDto([], false));
        public Task<IReadOnlyDictionary<long, string?>> GetCoverImagesBatchAsync(IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyDictionary<long, string?>>(new Dictionary<long, string?>());
        public Task<IReadOnlyList<Listing>> GetPublicByRoomIdsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<Listing>>([]);
        public Task<Listing?> GetOwnedAsync(long landlordId, long listingId, CancellationToken cancellationToken) => Task.FromResult<Listing?>(null);
        public Task<Listing?> GetOwnedForDeletionAsync(long landlordId, long listingId, CancellationToken cancellationToken) => Task.FromResult<Listing?>(null);
        public Task<IReadOnlyList<Listing>> GetMineAsync(long landlordId, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<Listing>>([]);
        public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetPendingAsync(int page, int pageSize, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<Listing>, int)>(([], 0));
        public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetAdminListingsAsync(string? status, string? keyword, int page, int pageSize, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<Listing>, int)>(([], 0));
        public Task<AdminListingStatsSnapshot> GetAdminStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken) => Task.FromResult(new AdminListingStatsSnapshot(0, 0, 0, 0, 0, 0, 0, 0, 0));
        public Task<IReadOnlyList<Listing>> GetPublicCandidatesAsync(int offset, int limit, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<Listing>>([]);
        public Task<bool> SlugExistsAsync(string slug, long? exceptId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<bool> HasOtherPublishedAsync(long roomId, long listingId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<bool> RoomHasListingAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<ListingCoordinates?> GetCoordinatesAsync(long listingId, CancellationToken cancellationToken) => Task.FromResult<ListingCoordinates?>(null);
        public Task SetCoordinatesAsync(Listing listing, double longitude, double latitude, CancellationToken cancellationToken) => Task.CompletedTask;
        public Task<bool> RecordViewAsync(long listingId, long? userId, string? ipAddress, DateTimeOffset viewedAt, CancellationToken cancellationToken) => Task.FromResult(false);
        public void Add(Listing listing) { }
        public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
    }

    private sealed class InMemoryRoomReader(Dictionary<long, string> statuses) : IRoomListingReader
    {
        public void SetRoomStatus(long roomId, string status) => statuses[roomId] = status;

        public Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken)
        {
            if (!statuses.TryGetValue(roomId, out var status))
                return Task.FromResult<RoomListingSnapshot?>(null);

            return Task.FromResult<RoomListingSnapshot?>(new RoomListingSnapshot(
                roomId, 1, 1, status, "01", "00001", "123 Cầu Giấy", 21.0m, 105.8m));
        }

        public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(
            IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken)
        {
            IReadOnlyDictionary<long, RoomListingSnapshot> result = roomIds
                .Where(statuses.ContainsKey)
                .ToDictionary(id => id, id => new RoomListingSnapshot(
                    id, 1, 1, statuses[id], "01", "00001", "123 Cầu Giấy", 21.0m, 105.8m));
            return Task.FromResult(result);
        }

        public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken)
        {
            if (!statuses.TryGetValue(roomId, out var status))
                return Task.FromResult<RoomListingDetailSnapshot?>(null);

            return Task.FromResult<RoomListingDetailSnapshot?>(new RoomListingDetailSnapshot(
                roomId, $"P{roomId}", 2, 25m, "STUDIO", 2, status, DateOnly.FromDateTime(DateTime.UtcNow),
                new RoomListingPropertySnapshot(1, "Nhà trọ mẫu", "BOARDING_HOUSE", "01", "Hà Nội", "00001", "Dịch Vọng", "Cầu Giấy", "123 Cầu Giấy"),
                [], []));
        }

        public Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(RoomListingSearchFilter filter, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<RoomListingSearchMatch>>([]);
        public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyDictionary<long, RoomCardSummary>>(new Dictionary<long, RoomCardSummary>());
        public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>([]);
        public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) => Task.FromResult(true);
    }
}
