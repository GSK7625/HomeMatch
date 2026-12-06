using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.CompareRooms;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.ToggleSaveListing;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.UnitTests;

public class ListingsSearchAndCompareTests
{
    private static Listing CreatePublishedListing(long id, long roomId, long price = 4_000_000) => new()
    {
        Id = id,
        RoomId = roomId,
        LandlordId = 201,
        Title = $"Phòng #{roomId}",
        Slug = $"phong-{roomId}",
        Description = "Mô tả",
        Price = price,
        DepositAmount = price,
        MinLeaseMonths = 6,
        Status = "PUBLISHED",
        PublishedAt = DateTimeOffset.UtcNow.AddDays(-1),
        ExpiresAt = DateTimeOffset.UtcNow.AddDays(30)
    };

    [Fact]
    public async Task SearchListings_WithInvalidFilters_ShouldReturnValidationFailure()
    {
        var handler = new SearchListingsHandler(new FakeListingRepo(), new FakeRoomReader());

        // MinPrice > MaxPrice
        var r1 = await handler.HandleAsync(new SearchListingsQuery(MinPrice: 5_000_000, MaxPrice: 2_000_000));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r1.Error.Code);

        // MinArea > MaxArea
        var r2 = await handler.HandleAsync(new SearchListingsQuery(MinArea: 40, MaxArea: 20));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r2.Error.Code);

        // PageSize > 100
        var r3 = await handler.HandleAsync(new SearchListingsQuery(Page: 1, PageSize: 101));
        Assert.Equal(ListingsErrors.InvalidPage.Code, r3.Error.Code);

        // Latitude without Longitude
        var r4 = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r4.Error.Code);

        // RadiusMeters > 20000
        var r5 = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285, Longitude: 105.8542, RadiusMeters: 25000));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r5.Error.Code);

        // Invalid PropertyType
        var r6 = await handler.HandleAsync(new SearchListingsQuery(PropertyType: "CASTLE"));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r6.Error.Code);
    }

    [Fact]
    public async Task SearchListings_WhenLatLonProvidedWithoutRadius_ShouldDefaultRadiusTo3000MetersAndReturnCards()
    {
        var listingRepo = new FakeListingRepo();
        listingRepo.SearchResult = ([new ListingSearchItemDto(CreatePublishedListing(10, 101), DistanceMeters: 450.5)], 1);
        listingRepo.Coords[10] = new ListingCoordinates(105.85, 21.02);

        var roomReader = new FakeRoomReader();
        roomReader.Matches.Add(new RoomListingSearchMatch(101, false));
        roomReader.Cards[101] = new RoomCardSummary(101, "STUDIO", 25m, "Hoàn Kiếm", "Hà Nội", "Số 1", 3500, 25000, ["Wifi"]);

        var handler = new SearchListingsHandler(listingRepo, roomReader);

        var res = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285, Longitude: 105.8542));

        Assert.True(res.IsSuccess);
        Assert.Equal(3000, listingRepo.LastSearchQuery?.RadiusMeters);
        Assert.Single(res.Value.Items);
        Assert.Equal(450.5, res.Value.Items[0].DistanceMeters);
        Assert.Equal(21.02, res.Value.Items[0].Latitude);
    }

    [Fact]
    public async Task CompareRooms_ShouldEnforceMaxThreeUniquePositiveIdsAndFilterUnavailableRooms()
    {
        var listingRepo = new FakeListingRepo();
        listingRepo.PublicByRoom =
        [
            CreatePublishedListing(1, 101, 3_500_000),
            CreatePublishedListing(2, 102, 4_500_000),
            CreatePublishedListing(3, 103, 5_500_000)
        ];
        var roomReader = new FakeRoomReader();
        roomReader.RoomStatuses[101] = "AVAILABLE";
        roomReader.RoomStatuses[102] = "RENTED"; // should be skipped
        roomReader.RoomStatuses[103] = "AVAILABLE";

        var handler = new CompareRoomsHandler(listingRepo, roomReader);

        // > 3 rooms fails
        var tooMany = await handler.HandleAsync(new CompareRoomsQuery([101, 102, 103, 104]));
        Assert.Equal(ListingsErrors.InvalidComparison.Code, tooMany.Error.Code);

        // Duplicate roomIds fail
        var dup = await handler.HandleAsync(new CompareRoomsQuery([101, 101]));
        Assert.Equal(ListingsErrors.InvalidComparison.Code, dup.Error.Code);

        // Valid request returns available rooms in requested order
        var ok = await handler.HandleAsync(new CompareRoomsQuery([103, 102, 101]));
        Assert.True(ok.IsSuccess);
        Assert.Equal(2, ok.Value.Count);
        Assert.Equal(103, ok.Value[0].Room.RoomId);
        Assert.Equal(101, ok.Value[1].Room.RoomId);
    }

    [Fact]
    public async Task ToggleSaveListing_ShouldToggleWhenPublicAndRejectUnpublished()
    {
        var pubListing = CreatePublishedListing(10, 101);
        var draftListing = CreatePublishedListing(11, 102);
        draftListing.Status = "DRAFT";

        var listingRepo = new FakeListingRepo();
        listingRepo.ById[10] = pubListing;
        listingRepo.ById[11] = draftListing;

        var roomReader = new FakeRoomReader();
        roomReader.RoomStatuses[101] = "AVAILABLE";
        roomReader.RoomStatuses[102] = "AVAILABLE";

        var savedRepo = new FakeSavedRepo();
        var handler = new ToggleSaveListingHandler(listingRepo, savedRepo, roomReader);

        // Draft cannot be saved
        var failRes = await handler.HandleAsync(new ToggleSaveListingCommand(301, 11));
        Assert.Equal(ListingsErrors.ListingNotFound.Code, failRes.Error.Code);

        // First toggle saves (true), second removes (false)
        var first = await handler.HandleAsync(new ToggleSaveListingCommand(301, 10));
        Assert.True(first.IsSuccess);
        Assert.True(first.Value);

        var second = await handler.HandleAsync(new ToggleSaveListingCommand(301, 10));
        Assert.True(second.IsSuccess);
        Assert.False(second.Value);
    }

    // --- Fakes ---

    private sealed class FakeListingRepo : IListingRepository
    {
        public Dictionary<long, Listing> ById { get; } = [];
        public Dictionary<long, ListingCoordinates> Coords { get; } = [];
        public IReadOnlyList<Listing> PublicByRoom { get; set; } = [];
        public (IReadOnlyList<ListingSearchItemDto> Items, int TotalCount) SearchResult { get; set; } = ([], 0);
        public SearchListingsQuery? LastSearchQuery { get; private set; }

        public Task<int> ExpirePublishedAsync(DateTimeOffset now, long? roomId, CancellationToken cancellationToken) => Task.FromResult(0);

        public Task<(IReadOnlyList<ListingSearchItemDto> Items, int TotalCount)> SearchPublicAsync(SearchListingsQuery query, long[] roomIds, long[] keywordRoomIds, CancellationToken cancellationToken)
        {
            LastSearchQuery = query;
            return Task.FromResult(SearchResult);
        }

        public Task<SpatialMapPinBatchDto> GetSpatialMapPinCandidatesAsync(SearchMapPinsQuery query, int offset, int batchSize, CancellationToken cancellationToken) =>
            Task.FromResult(new SpatialMapPinBatchDto([], false));

        public Task<IReadOnlyDictionary<long, string?>> GetCoverImagesBatchAsync(IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<long, string?>>(new Dictionary<long, string?>());

        public Task<Listing?> GetByIdAsync(long listingId, CancellationToken cancellationToken) =>
            Task.FromResult(ById.TryGetValue(listingId, out var l) ? l : null);

        public Task<IReadOnlyList<Listing>> GetPublicByRoomIdsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
            Task.FromResult(PublicByRoom);

        public Task<Listing?> GetOwnedAsync(long landlordId, long listingId, CancellationToken cancellationToken) => Task.FromResult<Listing?>(null);
        public Task<Listing?> GetOwnedForDeletionAsync(long landlordId, long listingId, CancellationToken cancellationToken) => Task.FromResult<Listing?>(null);
        public Task<IReadOnlyList<Listing>> GetMineAsync(long landlordId, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<Listing>>([]);
        public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetPendingAsync(int page, int pageSize, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<Listing>, int)>(([], 0));
        public Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetAdminListingsAsync(string? status, string? keyword, int page, int pageSize, CancellationToken cancellationToken) => Task.FromResult<(IReadOnlyList<Listing>, int)>(([], 0));
        public Task<AdminListingStatsSnapshot> GetAdminStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken) =>
            Task.FromResult(new AdminListingStatsSnapshot(0, 0, 0, 0, 0, 0, 0, 0, 0));
        public Task<IReadOnlyList<Listing>> GetPublicCandidatesAsync(int offset, int limit, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<Listing>>([]);
        public Task<bool> SlugExistsAsync(string slug, long? exceptId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<bool> HasOtherPublishedAsync(long roomId, long listingId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<bool> RoomHasListingAsync(long roomId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<ListingCoordinates?> GetCoordinatesAsync(long listingId, CancellationToken cancellationToken) =>
            Task.FromResult(Coords.TryGetValue(listingId, out var c) ? c : null);
        public Task<IReadOnlyDictionary<long, ListingCoordinates>> GetCoordinatesBatchAsync(IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<long, ListingCoordinates>>(Coords);
        public Task SetCoordinatesAsync(Listing listing, double longitude, double latitude, CancellationToken cancellationToken) => Task.CompletedTask;
        public Task<bool> RecordViewAsync(long listingId, long? userId, string? ipAddress, DateTimeOffset viewedAt, CancellationToken cancellationToken) => Task.FromResult(false);
        public void Add(Listing listing) { }
        public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
    }

    private sealed class FakeRoomReader : IRoomListingReader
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

        public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken) =>
            Task.FromResult(RoomStatuses.TryGetValue(roomId, out var status)
                ? new RoomListingDetailSnapshot(
                    roomId,
                    $"P.{roomId}",
                    1,
                    25m,
                    "STUDIO",
                    2,
                    status,
                    DateOnly.FromDateTime(DateTime.UtcNow),
                    new RoomListingPropertySnapshot(1, "Nhà A", "BOARDING_HOUSE", "01", "Hà Nội", "001", "Hàng Trống", "Hoàn Kiếm", "Số 1"),
                    [],
                    [])
                : null);

        public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<long, RoomListingSnapshot>>(new Dictionary<long, RoomListingSnapshot>());

        public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<long, RoomCardSummary>>(Cards);

        public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>([]);
        public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) => Task.FromResult(true);
    }

    private sealed class FakeSavedRepo : ISavedListingRepository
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
}
