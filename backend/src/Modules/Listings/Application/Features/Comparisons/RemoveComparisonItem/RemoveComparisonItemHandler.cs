using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;

namespace HomeMatch.Modules.Listings.Application.Features.Comparisons.RemoveComparisonItem;

public sealed class RemoveComparisonItemHandler(IComparisonRepository comparisons)
{
    public async Task<Result> HandleAsync(
        RemoveComparisonItemCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.UserId <= 0 || command.ListingId <= 0)
            return Result.Failure(ListingsErrors.InvalidInput);

        var removed = await comparisons.RemoveAsync(command.UserId, command.ListingId, cancellationToken);
        return removed ? Result.Success() : Result.Failure(ListingsErrors.ComparisonItemNotFound);
    }
}
