using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.Modules.Listings.Application.Features.Comparisons;

internal static class ComparisonDetailLoader
{
    public static async Task<IReadOnlyList<PublicListingDetailDto>> LoadForUserAsync(
        long userId,
        IComparisonRepository comparisons,
        IListingRepository listings,
        IRoomListingReader rooms,
        CancellationToken cancellationToken)
    {
        var items = await comparisons.GetForUserAsync(userId, cancellationToken);
        if (items.Count == 0)
            return [];

        var publicIds = await ListingVisibility.GetPublicIdsAsync(
            items.Select(item => item.Listing), rooms, cancellationToken);
        var visibleItems = items.Where(item => publicIds.Contains(item.ListingId)).ToArray();
        if (visibleItems.Length == 0)
            return [];

        var coordinates = await listings.GetCoordinatesBatchAsync(
            visibleItems.Select(item => item.ListingId).ToArray(), cancellationToken);

        var result = new List<PublicListingDetailDto>(visibleItems.Length);
        foreach (var item in visibleItems)
        {
            var room = await rooms.GetRoomDetailAsync(item.Listing.RoomId, cancellationToken);
            if (room?.Status != "AVAILABLE")
                continue;

            result.Add(new PublicListingDetailDto(
                ListingMapping.ToResult(item.Listing, coordinates.GetValueOrDefault(item.ListingId)),
                room));
        }

        return result;
    }
}
