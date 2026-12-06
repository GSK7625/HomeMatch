using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;

public sealed class SearchListingsHandler(IListingRepository listings, IRoomListingReader rooms)
{
    public async Task<Result<SearchListingsDto>> HandleAsync(
        SearchListingsQuery query, CancellationToken cancellationToken = default)
    {
        if (query.Page < 1 || query.PageSize is < 1 or > 100
            || (long)(query.Page - 1) * query.PageSize > int.MaxValue)
            return Result.Failure<SearchListingsDto>(ListingsErrors.InvalidPage);

        var (criteria, error) = SearchFilterValidator.NormalizeAndValidate(
            query.MinPrice, query.MaxPrice, query.ProvinceCode, query.WardCode,
            query.Keyword, query.RoomType, query.Occupants, query.MinArea, query.MaxArea,
            query.AmenityIds, query.PropertyType, query.Latitude, query.Longitude, query.RadiusMeters);
        if (error is not null)
            return Result.Failure<SearchListingsDto>(error);

        if (criteria.RoomType is not null && !await rooms.RoomTypeExistsAsync(criteria.RoomType, cancellationToken))
            return Result.Failure<SearchListingsDto>(ListingsErrors.InvalidSearch);

        query = query with
        {
            ProvinceCode = criteria.ProvinceCode,
            WardCode = criteria.WardCode,
            RoomType = criteria.RoomType,
            PropertyType = criteria.PropertyType,
            Keyword = criteria.Keyword,
            AmenityIds = criteria.AmenityIds,
            RadiusMeters = criteria.RadiusMeters
        };

        var matches = await rooms.SearchAvailableRoomsAsync(new(
            query.ProvinceCode, query.WardCode, query.RoomType, query.Occupants,
            query.MinArea, query.MaxArea, query.AmenityIds, query.Keyword, query.PropertyType), cancellationToken);
        if (matches.Count == 0)
            return Result.Success(new SearchListingsDto([], query.Page, query.PageSize, 0));

        // shortcut: pass matching room IDs in memory; revisit when searches match very large room inventories.
        var roomIds = matches.Select(room => room.RoomId).ToArray();
        var keywordRoomIds = matches.Where(room => room.MatchesKeyword).Select(room => room.RoomId).ToArray();
        var (items, total) = await listings.SearchPublicAsync(query, roomIds, keywordRoomIds, cancellationToken);
        if (items.Count == 0)
            return Result.Success(new SearchListingsDto([], query.Page, query.PageSize, total));

        var pagedRoomIds = items.Select(x => x.Listing.RoomId).Distinct().ToArray();
        var pagedListingIds = items.Select(x => x.Listing.Id).Distinct().ToArray();
        var roomCards = await rooms.GetRoomCardSummariesAsync(pagedRoomIds, cancellationToken);
        var coordsByListing = await listings.GetCoordinatesBatchAsync(pagedListingIds, cancellationToken);

        var summaries = items.Select(item =>
        {
            var listing = item.Listing;
            roomCards.TryGetValue(listing.RoomId, out var roomCard);
            coordsByListing.TryGetValue(listing.Id, out var coords);
            return ListingMapping.ToCardSummary(listing, roomCard, coords, item.DistanceMeters);
        }).ToArray();

        return Result.Success(new SearchListingsDto(summaries, query.Page, query.PageSize, total));
    }
}
