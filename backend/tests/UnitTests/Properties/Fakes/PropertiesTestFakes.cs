using HomeMatch.Modules.Properties.Application.DTOs;
using HomeMatch.Modules.Properties.Application.Interfaces;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.UnitTests.Properties.Fakes;

internal sealed class FakePropertyRepo(long[] ownedPropertyIds) : IPropertyRepository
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

internal sealed class FakeRoomRepo(params Room[] seed) : IRoomRepository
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
