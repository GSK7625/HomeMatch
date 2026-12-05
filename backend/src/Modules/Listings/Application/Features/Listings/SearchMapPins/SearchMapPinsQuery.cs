namespace HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;

public sealed record SearchMapPinsQuery(
    long? MinPrice = null,
    long? MaxPrice = null,
    string? ProvinceCode = null,
    string? WardCode = null,
    string? Keyword = null,
    string? RoomType = null,
    int? Occupants = null,
    decimal? MinArea = null,
    decimal? MaxArea = null,
    long[]? AmenityIds = null,
    string? PropertyType = null,
    double? Latitude = null,
    double? Longitude = null,
    int? RadiusMeters = null,
    double? MinLat = null,
    double? MaxLat = null,
    double? MinLng = null,
    double? MaxLng = null,
    int Limit = 200);
