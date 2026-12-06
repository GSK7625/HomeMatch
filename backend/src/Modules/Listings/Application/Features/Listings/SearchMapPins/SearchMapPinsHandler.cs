using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;

/// <summary>
/// Xử lý truy vấn ghim bản đồ bằng cách đọc ứng viên không gian theo từng batch cố định (batchSize + 1 để biết HasMore),
/// giữ tối đa Limit pin nhưng đếm đủ trong batch hiện tại và phân biệt trạng thái đọc hết vs dừng sớm qua TotalCount (int?).
/// </summary>
public sealed class SearchMapPinsHandler(IListingRepository listings, IRoomListingReader rooms)
{
    public const int DefaultBatchSize = 2000;
    public const int DefaultMaxBatches = 5;

    public int SpatialBatchSize { get; init; } = DefaultBatchSize;
    public int MaxSpatialBatches { get; init; } = DefaultMaxBatches;

    public async Task<Result<SearchMapPinsDto>> HandleAsync(
        SearchMapPinsQuery query, CancellationToken cancellationToken = default)
    {
        if (query.Limit is < 1 or > 300)
            return Result.Failure<SearchMapPinsDto>(ListingsErrors.InvalidMapPinLimit);

        var (criteria, error) = SearchFilterValidator.NormalizeAndValidate(
            query.MinPrice, query.MaxPrice, query.ProvinceCode, query.WardCode,
            query.Keyword, query.RoomType, query.Occupants, query.MinArea, query.MaxArea,
            query.AmenityIds, query.PropertyType, query.Latitude, query.Longitude, query.RadiusMeters);
        if (error is not null)
            return Result.Failure<SearchMapPinsDto>(error);

        var bboxError = SearchFilterValidator.ValidateBoundingBox(
            query.MinLat, query.MaxLat, query.MinLng, query.MaxLng);
        if (bboxError is not null)
            return Result.Failure<SearchMapPinsDto>(bboxError);

        if (criteria.RoomType is not null && !await rooms.RoomTypeExistsAsync(criteria.RoomType, cancellationToken))
            return Result.Failure<SearchMapPinsDto>(ListingsErrors.InvalidSearch);

        var normalizedQuery = query with
        {
            ProvinceCode = criteria.ProvinceCode,
            WardCode = criteria.WardCode,
            RoomType = criteria.RoomType,
            PropertyType = criteria.PropertyType,
            Keyword = criteria.Keyword,
            AmenityIds = criteria.AmenityIds,
            RadiusMeters = criteria.RadiusMeters
        };

        var topCandidates = new List<SpatialMapPinCandidateDto>(normalizedQuery.Limit);
        var totalMatched = 0;
        var hasMore = false;
        var offset = 0;

        for (var batchIndex = 0; batchIndex < MaxSpatialBatches; batchIndex++)
        {
            var batch = await listings.GetSpatialMapPinCandidatesAsync(
                normalizedQuery, offset, SpatialBatchSize, cancellationToken);
            if (batch.Items.Count == 0)
            {
                hasMore = false;
                break;
            }

            hasMore = batch.HasMore;

            var candidateRoomIds = batch.Items.Select(c => c.RoomId).Distinct().ToArray();
            var matches = await rooms.SearchAvailableRoomsAsync(new(
                criteria.ProvinceCode, criteria.WardCode, criteria.RoomType, criteria.Occupants,
                criteria.MinArea, criteria.MaxArea, criteria.AmenityIds, criteria.Keyword, criteria.PropertyType,
                CandidateRoomIds: candidateRoomIds),
                cancellationToken);

            if (matches.Count > 0)
            {
                var roomMatchesById = matches.ToDictionary(room => room.RoomId, room => room.MatchesKeyword);
                foreach (var candidate in batch.Items)
                {
                    if (roomMatchesById.TryGetValue(candidate.RoomId, out var roomMatchesKeyword)
                        && (criteria.Keyword is null || roomMatchesKeyword || candidate.TitleMatchesKeyword))
                    {
                        totalMatched++;
                        if (topCandidates.Count < normalizedQuery.Limit)
                            topCandidates.Add(candidate);
                    }
                }
            }

            if (!hasMore || totalMatched > normalizedQuery.Limit)
                break;

            offset += batch.Items.Count;
        }

        int? totalCount = hasMore ? null : totalMatched;
        var truncated = hasMore || totalMatched > topCandidates.Count;

        if (topCandidates.Count == 0)
            return Result.Success(new SearchMapPinsDto([], totalCount, normalizedQuery.Limit, truncated));

        var coverImages = await listings.GetCoverImagesBatchAsync(
            topCandidates.Select(c => c.ListingId).ToArray(), cancellationToken);
        var roomCards = await rooms.GetRoomCardSummariesAsync(
            topCandidates.Select(c => c.RoomId).Distinct().ToArray(), cancellationToken);

        var items = topCandidates.Select(c =>
        {
            roomCards.TryGetValue(c.RoomId, out var room);
            return new ListingMapPinDto(
                c.ListingId,
                c.RoomId,
                c.Title,
                c.Slug,
                c.Price,
                coverImages.GetValueOrDefault(c.ListingId),
                room?.AreaSqm,
                room?.RoomType,
                room?.RoomTypeName,
                room?.AddressDetail,
                room?.WardName,
                room?.DistrictName,
                room?.ProvinceName,
                c.Latitude,
                c.Longitude,
                c.DistanceMeters);
        }).ToArray();

        return Result.Success(new SearchMapPinsDto(
            items,
            totalCount,
            normalizedQuery.Limit,
            truncated));
    }
}
