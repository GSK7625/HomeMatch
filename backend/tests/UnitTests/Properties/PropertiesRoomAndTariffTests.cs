using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.DTOs;
using HomeMatch.Modules.Properties.Application.Features.Rooms.SetRoomStatus;
using HomeMatch.Modules.Properties.Application.Features.Tariffs.SetPropertyTariffs;
using HomeMatch.Modules.Properties.Application.Interfaces;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.UnitTests;

public class PropertiesRoomAndTariffTests
{
    [Fact]
    public async Task SetPropertyTariffs_ShouldSupportPropertyAndRoomScopeAndRejectInvalidInputs()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101" });
        var tariffRepo = new FakeTariffRepo();
        var handler = new SetPropertyTariffsHandler(propRepo, roomRepo, tariffRepo);

        // Non-owned property
        var notOwned = await handler.HandleAsync(new SetPropertyTariffsCommand(999, 1, [new("ELECTRICITY", "PER_KWH", 3800)]));
        Assert.Equal(PropertiesErrors.PropertyNotFound.Code, notOwned.Error.Code);

        // Duplicate tariff type
        var dup = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 3800),
            new("ELECTRICITY", "PER_KWH", 4000)
        ]));
        Assert.Equal(PropertiesErrors.DuplicateTariffType.Code, dup.Error.Code);

        // FREE method with non-zero unit price
        var freeWithPrice = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("INTERNET", "FREE", 50_000)
        ]));
        Assert.Equal(PropertiesErrors.InvalidTariff.Code, freeWithPrice.Error.Code);

        // Valid property-level tariffs
        var propOk = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 3800),
            new("WATER", "PER_M3", 25000),
            new("INTERNET", "FREE", 0)
        ]));
        Assert.True(propOk.IsSuccess);
        Assert.Equal(3, propOk.Value.Count);

        // Valid room-level override
        var roomOk = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 4000)
        ], RoomId: 101));
        Assert.True(roomOk.IsSuccess);
        Assert.Equal(101, tariffRepo.LastRoomId);
    }

    [Fact]
    public async Task SetRoomStatus_WhenChangedToRentedOrSuspended_ShouldHidePublishedListingsAndRejectInvalidStatus()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", Status = "AVAILABLE" };
        var roomRepo = new FakeRoomRepo(room);
        var visibility = new FakeListingVisibilityWriter();
        var handler = new SetRoomStatusHandler(propRepo, roomRepo, visibility);

        // Invalid status
        var invalid = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "MAINTENANCE"));
        Assert.Equal(PropertiesErrors.InvalidRoomStatus.Code, invalid.Error.Code);

        // RENTED hides published listings
        var rented = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "RENTED"));
        Assert.True(rented.IsSuccess);
        Assert.Equal("RENTED", room.Status);
        Assert.Equal([101L], visibility.HiddenRoomIds);

        // AVAILABLE does not hide listings
        visibility.HiddenRoomIds.Clear();
        var avail = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "AVAILABLE"));
        Assert.True(avail.IsSuccess);
        Assert.Empty(visibility.HiddenRoomIds);

        // SUSPENDED hides published listings
        var suspended = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "SUSPENDED"));
        Assert.True(suspended.IsSuccess);
        Assert.Equal([101L], visibility.HiddenRoomIds);
    }

    // --- Fakes ---

    private sealed class FakePropertyRepo(long[] ownedPropertyIds) : IPropertyRepository
    {
        private readonly HashSet<long> _owned = [.. ownedPropertyIds];

        public Task<Property?> GetOwnedAsync(long landlordId, long propertyId, CancellationToken cancellationToken) =>
            Task.FromResult<Property?>(null);

        public Task<bool> IsOwnedAsync(long landlordId, long propertyId, CancellationToken cancellationToken) =>
            Task.FromResult(landlordId == 201 && _owned.Contains(propertyId));

        public Task<IReadOnlyList<PropertyResult>> GetMineAsync(long landlordId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<PropertyResult>>([]);

        public Task<string?> GetFullAddressAsync(string provinceCode, string wardCode, string addressDetail, CancellationToken cancellationToken) =>
            Task.FromResult<string?>(null);

        public Task<IReadOnlyList<long>> GetRoomIdsAsync(long propertyId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<long>>([]);

        public void Add(Property property) { }
        public Task SaveChangesAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }

    private sealed class FakeRoomRepo(params Room[] seed) : IRoomRepository
    {
        private readonly List<Room> _rooms = [.. seed];

        public Task<Room?> GetForDeletionAsync(long propertyId, long roomId, CancellationToken cancellationToken) =>
            GetAsync(propertyId, roomId, cancellationToken);

        public Task<Room?> GetAsync(long propertyId, long roomId, CancellationToken cancellationToken) =>
            Task.FromResult(_rooms.FirstOrDefault(r => r.PropertyId == propertyId && r.Id == roomId));

        public Task<IReadOnlyList<RoomResult>> GetByPropertyAsync(long propertyId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RoomResult>>([]);

        public Task<IReadOnlyList<long>> GetAmenityIdsAsync(long roomId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<long>>([]);

        public Task<bool> NumberExistsAsync(long propertyId, string number, long? exceptId, CancellationToken cancellationToken) =>
            Task.FromResult(false);

        public Task<bool> AmenitiesExistAsync(IReadOnlyList<long> amenityIds, CancellationToken cancellationToken) =>
            Task.FromResult(true);

        public Task ReplaceAmenitiesAsync(long roomId, IReadOnlyList<long> amenityIds, CancellationToken cancellationToken) =>
            Task.CompletedTask;

        public void Add(Room room) => _rooms.Add(room);
        public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
    }

    private sealed class FakeTariffRepo : ITariffRepository
    {
        public long? LastRoomId { get; private set; }

        public Task<IReadOnlyList<UtilityTariff>> GetPropertyTariffsAsync(long propertyId, CancellationToken cancellationToken, long? roomId = null) =>
            Task.FromResult<IReadOnlyList<UtilityTariff>>([]);

        public Task<Result<IReadOnlyList<UtilityTariff>>> SetPropertyTariffsAsync(
            long propertyId,
            IReadOnlyList<(string TariffType, string CalcMethod, long UnitPrice)> tariffs,
            CancellationToken cancellationToken,
            long? roomId = null)
        {
            LastRoomId = roomId;
            var now = DateTimeOffset.UtcNow;
            IReadOnlyList<UtilityTariff> saved = tariffs.Select((t, idx) => new UtilityTariff
            {
                Id = idx + 1,
                PropertyId = propertyId,
                RoomId = roomId,
                TariffType = t.TariffType,
                CalcMethod = t.CalcMethod,
                UnitPrice = t.UnitPrice,
                CreatedAt = now
            }).ToArray();
            return Task.FromResult(Result.Success(saved));
        }
    }

    private sealed class FakeListingVisibilityWriter : IListingVisibilityWriter
    {
        public List<long> HiddenRoomIds { get; } = [];

        public Task HidePublishedForRoomAsync(long roomId, CancellationToken cancellationToken)
        {
            HiddenRoomIds.Add(roomId);
            return Task.CompletedTask;
        }
    }
}
