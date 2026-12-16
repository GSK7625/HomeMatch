using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;

namespace HomeMatch.Modules.Listings.Application.Features.Comparisons.AddComparisonItem;

public sealed class AddComparisonItemHandler(
    IComparisonRepository comparisons,
    IListingRepository listings,
    IRoomListingReader rooms)
{
    public async Task<Result<IReadOnlyList<PublicListingDetailDto>>> HandleAsync(
        AddComparisonItemCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.UserId <= 0 || command.ListingId <= 0)
            return Result.Failure<IReadOnlyList<PublicListingDetailDto>>(ListingsErrors.InvalidInput);

        var listing = await listings.GetByIdAsync(command.ListingId, cancellationToken);
        if (!await ListingVisibility.IsPublicAsync(listing, rooms, cancellationToken))
            return Result.Failure<IReadOnlyList<PublicListingDetailDto>>(ListingsErrors.ListingNotFound);

        var status = await comparisons.AddAsync(command.UserId, command.ListingId, cancellationToken);
        if (status == ComparisonAddStatus.AlreadyExists)
            return Result.Failure<IReadOnlyList<PublicListingDetailDto>>(ListingsErrors.ComparisonAlreadyExists);
        if (status == ComparisonAddStatus.LimitReached)
            return Result.Failure<IReadOnlyList<PublicListingDetailDto>>(ListingsErrors.ComparisonLimitReached);

        var items = await ComparisonDetailLoader.LoadForUserAsync(
            command.UserId, comparisons, listings, rooms, cancellationToken);
        return Result.Success(items);
    }
}
