using HomeMatch.Modules.Listings.Domain.Entities;

namespace HomeMatch.Modules.Listings.Application.Interfaces;

public enum ComparisonAddStatus
{
    Added = 1,
    AlreadyExists = 2,
    LimitReached = 3
}

public interface IComparisonRepository
{
    Task<IReadOnlyList<UserRoomComparison>> GetForUserAsync(long userId, CancellationToken cancellationToken);
    Task<ComparisonAddStatus> AddAsync(long userId, long listingId, CancellationToken cancellationToken);
    Task<bool> RemoveAsync(long userId, long listingId, CancellationToken cancellationToken);
    Task ClearAsync(long userId, CancellationToken cancellationToken);
}
