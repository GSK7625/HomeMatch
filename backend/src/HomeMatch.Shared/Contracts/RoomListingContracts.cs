namespace HomeMatch.Shared.Contracts;

public sealed record RoomListingSnapshot(
    long RoomId,
    long PropertyId,
    long LandlordId,
    string Status,
    string ProvinceCode,
    string WardCode,
    string AddressDetail,
    decimal? Latitude = null,
    decimal? Longitude = null);

public interface IRoomListingReader
{
    Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(
        RoomListingSearchFilter filter, CancellationToken cancellationToken);
    Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken);
    Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken);
    Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(
        IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken);
    Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(
        IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken);
    Task<bool> HasElectricityAndWaterRatesAsync(
        long roomId, DateOnly date, CancellationToken cancellationToken);
    Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(
        long roomId, CancellationToken cancellationToken);
    Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken);
}

public sealed record RoomCardSummary(
    long RoomId,
    string RoomType,
    decimal AreaSqm,
    string? DistrictName,
    string? ProvinceName,
    string? AddressDetail,
    long? ElectricityPrice,
    long? WaterPrice,
    IReadOnlyList<string> Amenities,
    double? Latitude = null,
    double? Longitude = null,
    string? RoomTypeName = null, string? WardName = null, string? PropertyType = null);

public sealed record RoomListingSearchFilter(
    string? ProvinceCode, string? WardCode, string? RoomType, int? Occupants,
    decimal? MinArea, decimal? MaxArea, IReadOnlyCollection<long> AmenityIds, string? Keyword, string? PropertyType = null,
    IReadOnlyCollection<long>? CandidateRoomIds = null);

public sealed record RoomListingSearchMatch(long RoomId, bool MatchesKeyword);

public sealed record RoomListingDetailSnapshot(
    long RoomId,
    string RoomNumber,
    int Floor,
    decimal AreaSqm,
    string RoomType,
    int MaxOccupants,
    string Status,
    DateOnly AvailableFrom,
    RoomListingPropertySnapshot Property,
    IReadOnlyList<RoomListingAmenitySnapshot> Amenities,
    IReadOnlyList<RoomListingTariffSnapshot> Tariffs)
{
    public DateTimeOffset? DeletedAt { get; init; }
    public string? RoomTypeName { get; init; }
}

public sealed record RoomListingPropertySnapshot(
    long Id,
    string Name,
    string PropertyType,
    string ProvinceCode,
    string ProvinceName,
    string WardCode,
    string WardName,
    string? DistrictName,
    string AddressDetail);

public sealed record RoomListingAmenitySnapshot(long Id, string Code, string Name);

public sealed record RoomListingTariffSnapshot(long Id, string TariffType, string CalcMethod, long UnitPrice);

public interface IRoomListingEditReader
{
    Task<bool> IsRoomEditBlockedAsync(long roomId, CancellationToken cancellationToken);
    Task<bool> IsAnyRoomEditBlockedAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken);
}

public interface IListingVisibilityWriter
{
    Task HidePublishedForRoomAsync(long roomId, CancellationToken cancellationToken);
}
