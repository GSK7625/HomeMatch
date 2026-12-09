using HomeMatch.Modules.Properties.Application.DTOs;
using HomeMatch.Modules.Properties.Application.Interfaces;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Leasing;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Properties;

namespace HomeMatch.UnitTests.Properties.Fakes;

internal sealed class FakePropertyRepo : IPropertyRepository
{
    private readonly HashSet<long> _owned;
    private readonly List<Property> _properties = [];
    private long _nextId = 1;

    public FakePropertyRepo(long[] ownedPropertyIds)
    {
        _owned = [.. ownedPropertyIds];
    }

    public FakePropertyRepo(params Property[] seed)
    {
        _owned = [];
        foreach (var property in seed)
        {
            if (property.Id == 0) property.Id = _nextId++;
            else if (property.Id >= _nextId) _nextId = property.Id + 1;
            _properties.Add(property);
        }
    }

    public List<Property> Properties => _properties;
    public string? FullAddressResult { get; set; } = "Số 1 Hàng Trống, Phường Hàng Trống, Hà Nội";
    public Dictionary<long, IReadOnlyList<long>> RoomIdsByProperty { get; } = [];

    public Task<Property?> GetOwnedAsync(long landlordId, long propertyId, CancellationToken cancellationToken) =>
        Task.FromResult(_properties.FirstOrDefault(p => p.Id == propertyId && p.LandlordId == landlordId && p.DeletedAt is null));

    public Task<bool> IsOwnedAsync(long landlordId, long propertyId, CancellationToken cancellationToken) =>
        Task.FromResult(
            (landlordId == 201 && _owned.Contains(propertyId))
            || _properties.Any(p => p.Id == propertyId && p.LandlordId == landlordId && p.DeletedAt is null));

    public Task<IReadOnlyList<PropertyResult>> GetMineAsync(long landlordId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<PropertyResult>>([]);

    public Task<string?> GetFullAddressAsync(string provinceCode, string wardCode, string addressDetail, CancellationToken cancellationToken) =>
        Task.FromResult(FullAddressResult);

    public Task<IReadOnlyList<long>> GetRoomIdsAsync(long propertyId, CancellationToken cancellationToken) =>
        Task.FromResult(RoomIdsByProperty.TryGetValue(propertyId, out var ids) ? ids : []);

    public void Add(Property property)
    {
        if (property.Id == 0) property.Id = _nextId++;
        else if (property.Id >= _nextId) _nextId = property.Id + 1;
        _properties.Add(property);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}

internal sealed class FakeRoomRepo : IRoomRepository
{
    private readonly List<Room> _rooms;
    private long _nextId;

    public FakeRoomRepo(params Room[] seed)
    {
        _rooms = [.. seed];
        _nextId = _rooms.Count > 0 ? _rooms.Max(r => r.Id) + 1 : 1;
    }

    public List<Room> Rooms => _rooms;
    public bool AmenitiesExistResult { get; set; } = true;
    public Result SaveChangesResult { get; set; } = Result.Success();
    public Dictionary<long, IReadOnlyList<long>> AmenityIdsByRoom { get; } = [];
    public List<(long RoomId, IReadOnlyList<long> AmenityIds)> ReplacedAmenitiesCalls { get; } = [];

    public Task<Room?> GetForDeletionAsync(long propertyId, long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(_rooms.FirstOrDefault(r => r.PropertyId == propertyId && r.Id == roomId));

    public Task<Room?> GetAsync(long propertyId, long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(_rooms.FirstOrDefault(r => r.PropertyId == propertyId && r.Id == roomId && r.DeletedAt is null));

    public Task<IReadOnlyList<RoomResult>> GetByPropertyAsync(long propertyId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomResult>>([]);

    public Task<IReadOnlyList<long>> GetAmenityIdsAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(AmenityIdsByRoom.TryGetValue(roomId, out var ids) ? ids : []);

    public Task<bool> NumberExistsAsync(long propertyId, string number, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(_rooms.Any(r =>
            r.PropertyId == propertyId
            && r.DeletedAt is null
            && string.Equals(r.RoomNumber, number, StringComparison.OrdinalIgnoreCase)
            && (!exceptId.HasValue || r.Id != exceptId.Value)));

    public Task<bool> AmenitiesExistAsync(IReadOnlyList<long> amenityIds, CancellationToken cancellationToken) =>
        Task.FromResult(AmenitiesExistResult);

    public Task ReplaceAmenitiesAsync(long roomId, IReadOnlyList<long> amenityIds, CancellationToken cancellationToken)
    {
        var copy = amenityIds.ToArray();
        ReplacedAmenitiesCalls.Add((roomId, copy));
        AmenityIdsByRoom[roomId] = copy;
        return Task.CompletedTask;
    }

    public void Add(Room room)
    {
        if (room.Id == 0) room.Id = _nextId++;
        else if (room.Id >= _nextId) _nextId = room.Id + 1;
        _rooms.Add(room);
    }

    public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(SaveChangesResult);
}

internal sealed class FakeTariffRepo : ITariffRepository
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

internal sealed class FakeListingVisibilityWriter : IListingVisibilityWriter
{
    public List<long> HiddenRoomIds { get; } = [];

    public Task HidePublishedForRoomAsync(long roomId, CancellationToken cancellationToken)
    {
        HiddenRoomIds.Add(roomId);
        return Task.CompletedTask;
    }
}

internal sealed class FakeCatalogRepo : IAdminCatalogRepository
{
    private readonly List<Amenity> _amenities = [new() { Id = 1, Code = "AIR_CONDITIONER", Name = "Dieu hoa", IsActive = true }];
    private readonly List<RoomTypeCatalog> _roomTypes = [];
    private long _nextId = 1;

    public Task<IReadOnlyList<AmenityResult>> GetAllAmenitiesAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<AmenityResult>>(_amenities.Select(a => new AmenityResult(a.Id, a.Code, a.Name, a.IsActive)).ToList());

    public Task<Amenity?> GetAmenityByIdAsync(long id, CancellationToken cancellationToken) =>
        Task.FromResult(_amenities.FirstOrDefault(a => a.Id == id));

    public Task<bool> AmenityCodeExistsAsync(string code, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(_amenities.Any(a => a.Code == code && (!exceptId.HasValue || a.Id != exceptId.Value)));

    public Task<bool> AmenityNameExistsAsync(string name, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(_amenities.Any(a => a.Name == name && (!exceptId.HasValue || a.Id != exceptId.Value)));

    public void AddAmenity(Amenity amenity)
    {
        amenity.Id = ++_nextId;
        _amenities.Add(amenity);
    }

    public Task<IReadOnlyList<RoomTypeResult>> GetAllRoomTypesAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomTypeResult>>(_roomTypes.Select(r => new RoomTypeResult(r.Id, r.Code, r.Name, r.IsActive)).ToList());

    public Task<RoomTypeCatalog?> GetRoomTypeByIdAsync(long id, CancellationToken cancellationToken) =>
        Task.FromResult(_roomTypes.FirstOrDefault(r => r.Id == id));

    public Task<bool> RoomTypeCodeExistsAsync(string code, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(_roomTypes.Any(r => r.Code == code && (!exceptId.HasValue || r.Id != exceptId.Value)));

    public Task<bool> RoomTypeNameExistsAsync(string name, long? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(_roomTypes.Any(r => r.Name == name && (!exceptId.HasValue || r.Id != exceptId.Value)));

    public void AddRoomType(RoomTypeCatalog roomType)
    {
        roomType.Id = _nextId++;
        _roomTypes.Add(roomType);
    }

    public Task<Result> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(Result.Success());
}

internal sealed class FakeCatalogReader : ICatalogReader
{
    public HashSet<string> ActiveRoomTypes { get; } = ["STUDIO", "PRIVATE_ROOM", "SINGLE"];

    public Task<IReadOnlyList<ProvinceResult>> GetProvincesAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<ProvinceResult>>([]);

    public Task<IReadOnlyList<WardResult>> GetWardsAsync(string provinceCode, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<WardResult>>([]);

    public Task<IReadOnlyList<AmenityResult>> GetAmenitiesAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<AmenityResult>>([]);

    public Task<IReadOnlyList<RoomTypeResult>> GetRoomTypesAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomTypeResult>>([]);

    public Task<bool> RoomTypeExistsAsync(string code, bool activeOnly, CancellationToken cancellationToken) =>
        Task.FromResult(ActiveRoomTypes.Contains(code));
}

internal sealed class FakeRoomListingEditReader : IRoomListingEditReader
{
    public HashSet<long> BlockedRoomIds { get; } = [];

    public Task<bool> IsRoomEditBlockedAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(BlockedRoomIds.Contains(roomId));

    public Task<bool> IsAnyRoomEditBlockedAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult(roomIds.Any(BlockedRoomIds.Contains));
}

internal sealed class FakeListingDeletionWriter : IListingDeletionWriter
{
    public List<(long LandlordId, long RoomId, DateTimeOffset DeletedAt)> DeletedCalls { get; } = [];
    public Result ResultToReturn { get; set; } = Result.Success();

    public Task<Result> DeleteForRoomAsync(long landlordId, long roomId, DateTimeOffset deletedAt, CancellationToken cancellationToken)
    {
        DeletedCalls.Add((landlordId, roomId, deletedAt));
        return Task.FromResult(ResultToReturn);
    }
}

internal sealed class FakeRoomDeletionGuard : IRoomDeletionGuard
{
    public HashSet<long> ReservingRoomIds { get; } = [];

    public Task<bool> HasReservingContractsAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(ReservingRoomIds.Contains(roomId));
}

internal sealed class FakeRoomOperationLock : IRoomOperationLock
{
    public Task<IAsyncDisposable> AcquireAsync(long roomId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IAsyncDisposable>(new NoopDisposable());

    private sealed class NoopDisposable : IAsyncDisposable
    {
        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}
