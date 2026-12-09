using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.UnitTests;

public class SearchMapPinsHandlerTests
{
    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(301)]
    public async Task HandleAsync_WhenLimitOutOfRange_ShouldReturnInvalidMapPinLimit(int limit)
    {
        var handler = new SearchMapPinsHandler(new StubListingRepository(), new StubRoomListingReader());
        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: limit));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidMapPinLimit.Code, result.Error.Code);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(200)]
    [InlineData(300)]
    public async Task HandleAsync_WhenLimitWithinValidBoundary_ShouldCapPinsAtLimit_TC_PERF_02_C(int limit)
    {
        var candidates = CreateCandidates(350);
        var repo = new StubListingRepository(candidates);
        var rooms = new StubRoomListingReader();
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: limit));

        Assert.True(result.IsSuccess);
        Assert.Equal(limit, result.Value.Items.Count);
        Assert.True(result.Value.Items.Count <= 300);
        Assert.True(result.Value.Truncated);
    }

    [Theory]
    [InlineData(20.9, null, 105.7, 105.9)]
    [InlineData(21.1, 20.9, 105.7, 105.9)]
    [InlineData(20.9, 21.1, 105.9, 105.7)]
    [InlineData(-91.0, 21.1, 105.7, 105.9)]
    [InlineData(20.9, 21.1, -181.0, 105.9)]
    public async Task HandleAsync_WhenBoundingBoxInvalid_ShouldReturnInvalidSearch(
        double? minLat, double? maxLat, double? minLng, double? maxLng)
    {
        var handler = new SearchMapPinsHandler(new StubListingRepository(), new StubRoomListingReader());
        var result = await handler.HandleAsync(new SearchMapPinsQuery(
            MinLat: minLat, MaxLat: maxLat, MinLng: minLng, MaxLng: maxLng));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidSearch.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_SingleBatch_ShouldPassCandidateRoomIdsAndLoadCoverImagesOnlyForTopLimit()
    {
        var candidates = CreateCandidates(5);
        var repo = new StubListingRepository(candidates);
        var rooms = new StubRoomListingReader();
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(
            MinLat: 20.9, MaxLat: 21.2, MinLng: 105.7, MaxLng: 106.0, Limit: 3));

        Assert.True(result.IsSuccess);
        Assert.Equal(5, result.Value.TotalCount);
        Assert.Equal(3, result.Value.Limit);
        Assert.True(result.Value.Truncated);
        Assert.Equal(3, result.Value.Items.Count);
        Assert.Equal(new long[] { 101, 102, 103, 104, 105 }, rooms.SearchFilters[0].CandidateRoomIds);
        Assert.Equal(new long[] { 1, 2, 3 }, repo.LastCoverListingIds);
        Assert.Equal(new long[] { 101, 102, 103 }, rooms.LastCardSummaryRoomIds);
        Assert.Equal("https://cdn.example/1.jpg", result.Value.Items[0].CoverImageUrl);
        Assert.Equal("phong-1-abc001", result.Value.Items[0].Slug);
        Assert.Equal("Studio", result.Value.Items[0].RoomTypeName);
    }

    [Fact]
    public async Task HandleAsync_WhenSpatialCandidatesEmpty_ShouldShortCircuitWithoutQueryingRooms()
    {
        var repo = new StubListingRepository([]);
        var rooms = new StubRoomListingReader();
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: 200));

        Assert.True(result.IsSuccess);
        Assert.Empty(result.Value.Items);
        Assert.Equal(0, result.Value.TotalCount);
        Assert.False(result.Value.Truncated);
        Assert.Equal(0, rooms.SearchCalls);
    }

    [Fact]
    public async Task HandleAsync_Exactly2000MatchingCandidates_ShouldReadSingleBatchAndReturnExactTotalCount()
    {
        var candidates = CreateCandidates(2000);
        var repo = new StubListingRepository(candidates);
        var rooms = new StubRoomListingReader();
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: 200));

        Assert.True(result.IsSuccess);
        Assert.Equal(2000, result.Value.TotalCount);
        Assert.True(result.Value.Truncated);
        Assert.Equal(200, result.Value.Items.Count);
        Assert.Equal([0], repo.BatchOffsets);
        Assert.Equal(1, rooms.SearchCalls);
        Assert.Equal(2000, rooms.SearchFilters[0].CandidateRoomIds!.Count);
    }

    [Fact]
    public async Task HandleAsync_2001MatchingCandidates_ShouldStopAfterFirstBatchWithNullTotalCountAndTruncatedTrue()
    {
        var candidates = CreateCandidates(2001);
        var repo = new StubListingRepository(candidates);
        var rooms = new StubRoomListingReader();
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: 200));

        Assert.True(result.IsSuccess);
        Assert.Null(result.Value.TotalCount);
        Assert.True(result.Value.Truncated);
        Assert.Equal(200, result.Value.Items.Count);
        Assert.Equal([0], repo.BatchOffsets);
        Assert.Equal(1, rooms.SearchCalls);
        Assert.Equal(2000, rooms.SearchFilters[0].CandidateRoomIds!.Count);
    }

    [Fact]
    public async Task HandleAsync_WhenFirstBatchDoesNotMatch_ShouldContinueToSecondBatchAndReturnExactTotalCount()
    {
        var candidates = CreateCandidates(2500);
        var repo = new StubListingRepository(candidates);
        // Batch 1 (roomId 101..2100) bị loại hết, chỉ giữ 3 phòng đầu của Batch 2 (2101..2103)
        var rooms = new StubRoomListingReader(id => id is >= 2101 and <= 2103);
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: 200));

        Assert.True(result.IsSuccess);
        Assert.Equal(3, result.Value.TotalCount);
        Assert.False(result.Value.Truncated);
        Assert.Equal(new long[] { 2001, 2002, 2003 }, result.Value.Items.Select(x => x.Id));
        Assert.Equal([0, 2000], repo.BatchOffsets);
        Assert.Equal(2, rooms.SearchCalls);
    }

    [Fact]
    public async Task HandleAsync_WhenOnlyCandidate10001Matches_ShouldStopAfterFiveBatchesWithNullTotalCountAndTruncatedTrue()
    {
        var candidates = CreateCandidates(10001);
        var repo = new StubListingRepository(candidates);
        // Chỉ ứng viên thứ 10.001 (roomId = 10101) khớp bộ lọc bên Properties
        var rooms = new StubRoomListingReader(id => id == 10101);
        var handler = new SearchMapPinsHandler(repo, rooms);

        var result = await handler.HandleAsync(new SearchMapPinsQuery(Limit: 200));

        Assert.True(result.IsSuccess);
        Assert.Empty(result.Value.Items);
        Assert.Null(result.Value.TotalCount);
        Assert.True(result.Value.Truncated);
        Assert.Equal([0, 2000, 4000, 6000, 8000], repo.BatchOffsets);
        Assert.Equal(5, rooms.SearchCalls);
        Assert.All(rooms.SearchFilters, f => Assert.Equal(2000, f.CandidateRoomIds!.Count));
    }

    private static SpatialMapPinCandidateDto[] CreateCandidates(int count) =>
        Enumerable.Range(1, count)
            .Select(i => new SpatialMapPinCandidateDto(
                i, 100 + i, $"Phòng {i}", $"phong-{i}-abc{i:x3}", true, 3_500_000 + (i % 5) * 100_000,
                21.0 + (i % 100) * 0.0001, 105.8 + (i % 100) * 0.0001))
            .ToArray();

    private sealed class StubListingRepository(IReadOnlyList<SpatialMapPinCandidateDto>? candidates = null) : IListingRepository
    {
        public List<int> BatchOffsets { get; } = [];
        public long[] LastCoverListingIds { get; private set; } = [];

        public Task<SpatialMapPinBatchDto> GetSpatialMapPinCandidatesAsync(
            SearchMapPinsQuery query, int offset, int batchSize, CancellationToken cancellationToken)
        {
            BatchOffsets.Add(offset);
            var plusOne = (candidates ?? []).Skip(offset).Take(batchSize + 1).ToArray();
            var hasMore = plusOne.Length > batchSize;
            IReadOnlyList<SpatialMapPinCandidateDto> items = hasMore ? plusOne.Take(batchSize).ToArray() : plusOne;
            return Task.FromResult(new SpatialMapPinBatchDto(items, hasMore));
        }

        public Task<IReadOnlyDictionary<long, string?>> GetCoverImagesBatchAsync(
            IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken)
        {
            LastCoverListingIds = listingIds.ToArray();
            IReadOnlyDictionary<long, string?> result = listingIds.ToDictionary(
                id => id, id => (string?)$"https://cdn.example/{id}.jpg");
            return Task.FromResult(result);
        }

        public Task<int> ExpirePublishedAsync(DateTimeOffset now, long? roomId, CancellationToken cancellationToken) => Task.FromResult(0);
        public Task<(IReadOnlyList<ListingSearchItemDto> Items, int TotalCount)> SearchPublicAsync(SearchListingsQuery query, long[] roomIds, long[] keywordRoomIds, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<ListingSearchItemDto>, int)>(([], 0));
        public Task<Listing?> GetByIdAsync(long listingId, CancellationToken cancellationToken) => Task.FromResult<Listing?>(null);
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
        public Task<IReadOnlyDictionary<long, ListingCoordinates>> GetCoordinatesBatchAsync(IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyDictionary<long, ListingCoordinates>>(new Dictionary<long, ListingCoordinates>());
        public Task SetCoordinatesAsync(Listing listing, double longitude, double latitude, CancellationToken cancellationToken) => Task.CompletedTask;
        public Task<bool> RecordViewAsync(long listingId, long? userId, string? ipAddress, DateTimeOffset viewedAt, CancellationToken cancellationToken) => Task.FromResult(false);
        public void Add(Listing listing) { }
        public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
    }

    private sealed class StubRoomListingReader(Func<long, bool>? roomPredicate = null) : IRoomListingReader
    {
        public int SearchCalls { get; private set; }
        public List<RoomListingSearchFilter> SearchFilters { get; } = [];
        public long[] LastCardSummaryRoomIds { get; private set; } = [];

        public Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(
            RoomListingSearchFilter filter, CancellationToken cancellationToken)
        {
            SearchCalls++;
            SearchFilters.Add(filter);
            var ids = (filter.CandidateRoomIds ?? [])
                .Where(id => roomPredicate?.Invoke(id) ?? true)
                .ToArray();
            return Task.FromResult<IReadOnlyList<RoomListingSearchMatch>>(
                ids.Select(id => new RoomListingSearchMatch(id, true)).ToArray());
        }

        public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(
            IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken)
        {
            LastCardSummaryRoomIds = roomIds.ToArray();
            IReadOnlyDictionary<long, RoomCardSummary> result = roomIds.ToDictionary(
                id => id,
                id => new RoomCardSummary(id, "STUDIO", 25m, "Hai Bà Trưng", "Hà Nội", $"{id} Phố Huế", null, null, [], 21.0, 105.8, "Studio", "Bạch Mai", "BOARDING_HOUSE"));
            return Task.FromResult(result);
        }

        public Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult<RoomListingSnapshot?>(null);
        public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult<RoomListingDetailSnapshot?>(null);
        public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyDictionary<long, RoomListingSnapshot>>(new Dictionary<long, RoomListingSnapshot>());
        public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>([]);
        public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) => Task.FromResult(true);
    }
}
