using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;

namespace HomeMatch.Modules.Listings.Application.Features.Comparisons.ClearComparisons;

public sealed class ClearComparisonsHandler(IComparisonRepository comparisons)
{
    public async Task<Result> HandleAsync(
        ClearComparisonsCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.UserId <= 0)
            return Result.Failure(ListingsErrors.InvalidInput);

        await comparisons.ClearAsync(command.UserId, cancellationToken);
        return Result.Success();
    }
}
