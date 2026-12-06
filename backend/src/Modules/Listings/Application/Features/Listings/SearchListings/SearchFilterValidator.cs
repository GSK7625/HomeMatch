using System.Text.RegularExpressions;
using HomeMatch.Shared.Common;

namespace HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;

internal sealed record NormalizedSearchCriteria(
    long? MinPrice,
    long? MaxPrice,
    string? ProvinceCode,
    string? WardCode,
    string? Keyword,
    string? RoomType,
    int? Occupants,
    decimal? MinArea,
    decimal? MaxArea,
    long[] AmenityIds,
    string? PropertyType,
    double? Latitude,
    double? Longitude,
    int? RadiusMeters);

internal static class SearchFilterValidator
{
    public static (NormalizedSearchCriteria Criteria, Error? Error) NormalizeAndValidate(
        long? minPrice,
        long? maxPrice,
        string? provinceCode,
        string? wardCode,
        string? keyword,
        string? roomType,
        int? occupants,
        decimal? minArea,
        decimal? maxArea,
        long[]? amenityIds,
        string? propertyType,
        double? latitude,
        double? longitude,
        int? radiusMeters)
    {
        var normalized = new NormalizedSearchCriteria(
            minPrice,
            maxPrice,
            Trim(provinceCode),
            Trim(wardCode),
            string.IsNullOrWhiteSpace(keyword) ? null : Regex.Replace(keyword.Trim(), @"\s+", " "),
            Trim(roomType)?.ToUpperInvariant(),
            occupants,
            minArea,
            maxArea,
            amenityIds?.Distinct().ToArray() ?? [],
            Trim(propertyType)?.ToUpperInvariant(),
            latitude,
            longitude,
            latitude.HasValue ? (radiusMeters ?? 3000) : radiusMeters);

        if (normalized.MinPrice < 0 || normalized.MaxPrice < 0 || normalized.MinPrice > normalized.MaxPrice
            || normalized.MinArea <= 0 || normalized.MaxArea <= 0 || normalized.MinArea > normalized.MaxArea
            || normalized.Occupants <= 0 || normalized.Keyword?.Length > 200
            || normalized.ProvinceCode?.Length > 20 || normalized.WardCode?.Length > 20
            || normalized.AmenityIds.Length > 50 || normalized.AmenityIds.Any(id => id <= 0))
            return (normalized, ListingsErrors.InvalidSearch);

        if (latitude.HasValue != longitude.HasValue
            || latitude is { } lat && (!double.IsFinite(lat) || lat < -90 || lat > 90)
            || longitude is { } lon && (!double.IsFinite(lon) || lon < -180 || lon > 180)
            || radiusMeters is <= 0 or > 20000
            || radiusMeters.HasValue && !latitude.HasValue
            || normalized.PropertyType is not (null or "APARTMENT" or "BOARDING_HOUSE" or "SERVICED_APARTMENT" or "HOMESTAY"))
            return (normalized, ListingsErrors.InvalidSearch);

        return (normalized, null);
    }

    public static Error? ValidateBoundingBox(double? minLat, double? maxLat, double? minLng, double? maxLng)
    {
        var anySet = minLat.HasValue || maxLat.HasValue || minLng.HasValue || maxLng.HasValue;
        if (!anySet) return null;

        if (!minLat.HasValue || !maxLat.HasValue || !minLng.HasValue || !maxLng.HasValue)
            return ListingsErrors.InvalidSearch;

        if (!double.IsFinite(minLat.Value) || !double.IsFinite(maxLat.Value)
            || !double.IsFinite(minLng.Value) || !double.IsFinite(maxLng.Value)
            || minLat.Value < -90 || maxLat.Value > 90 || minLat.Value >= maxLat.Value
            || minLng.Value < -180 || maxLng.Value > 180 || minLng.Value >= maxLng.Value)
            return ListingsErrors.InvalidSearch;

        return null;
    }

    private static string? Trim(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
