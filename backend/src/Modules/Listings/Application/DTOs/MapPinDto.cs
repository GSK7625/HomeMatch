namespace HomeMatch.Modules.Listings.Application.DTOs;

public sealed record SpatialMapPinCandidateDto(
    long ListingId,
    long RoomId,
    string Title,
    string Slug,
    bool TitleMatchesKeyword,
    long Price,
    double Latitude,
    double Longitude,
    double? DistanceMeters = null);

public sealed record SpatialMapPinBatchDto(
    IReadOnlyList<SpatialMapPinCandidateDto> Items,
    bool HasMore);

public sealed record ListingMapPinDto(
    long Id,
    long RoomId,
    string Title,
    string Slug,
    long Price,
    string? CoverImageUrl,
    decimal? AreaSqm,
    string? RoomType,
    string? RoomTypeName,
    string? AddressDetail,
    string? WardName,
    string? DistrictName,
    string? ProvinceName,
    double Latitude,
    double Longitude,
    double? DistanceMeters = null);

public sealed record SearchMapPinsDto(
    IReadOnlyList<ListingMapPinDto> Items,
    int? TotalCount,
    int Limit,
    bool Truncated);
