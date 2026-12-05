namespace HomeMatch.Modules.Listings.Presentation.Endpoints.Responses;

public sealed class ListingMapPinResponse(
    long id,
    long roomId,
    string title,
    string slug,
    long price,
    string? coverImageUrl,
    decimal? areaSqm,
    string? roomType,
    string? roomTypeName,
    string? addressDetail,
    string? wardName,
    string? districtName,
    string? provinceName,
    double latitude,
    double longitude,
    double? distanceMeters = null)
{
    public long Id { get; } = id;
    public long RoomId { get; } = roomId;
    public string Title { get; } = title;
    public string Slug { get; } = slug;
    public long Price { get; } = price;
    public string? CoverImageUrl { get; } = coverImageUrl;
    public decimal? AreaSqm { get; } = areaSqm;
    public string? RoomType { get; } = roomType;
    public string? RoomTypeName { get; } = roomTypeName;
    public string? AddressDetail { get; } = addressDetail;
    public string? WardName { get; } = wardName;
    public string? DistrictName { get; } = districtName;
    public string? ProvinceName { get; } = provinceName;
    public double Latitude { get; } = latitude;
    public double Longitude { get; } = longitude;
    public double? DistanceMeters { get; } = distanceMeters;
}

public sealed record SearchMapPinsResponse(
    IReadOnlyList<ListingMapPinResponse> Items,
    int? TotalCount,
    int Limit,
    bool Truncated);
