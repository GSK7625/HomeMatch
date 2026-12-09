using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.Modules.Listings.Application.Features.Comparisons.GetMyComparisons;

public sealed class GetMyComparisonsHandler(
    IComparisonRepository comparisons,
    IListingRepository listings,
    IRoomListingReader rooms)
{
    public async Task<Result<IReadOnlyList<PublicListingDetailDto>>> HandleAsync(
        GetMyComparisonsQuery query,
        CancellationToken cancellationToken = default)
    {
        if (query.UserId <= 0)
            return Result.Failure<IReadOnlyList<PublicListingDetailDto>>(ListingsErrors.InvalidInput);

        var items = await ComparisonDetailLoader.LoadForUserAsync(
            query.UserId, comparisons, listings, rooms, cancellationToken);
        return Result.Success(items);
    }
}
