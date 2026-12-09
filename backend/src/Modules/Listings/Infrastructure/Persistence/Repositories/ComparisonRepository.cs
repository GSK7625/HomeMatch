using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;

public sealed class ComparisonRepository(ListingsDbContext db) : IComparisonRepository
{
    private const int MaxComparisonSlots = 3;

    public async Task<IReadOnlyList<UserRoomComparison>> GetForUserAsync(long userId, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.UserRoomComparisons
            .AsNoTracking()
            .Include(item => item.Listing)
            .ThenInclude(listing => listing.Images)
            .Where(item => item.UserId == userId
                && item.Listing.DeletedAt == null
                && item.Listing.Status == "PUBLISHED"
                && (item.Listing.ExpiresAt == null || item.Listing.ExpiresAt > now))
            .OrderBy(item => item.Slot)
            .ThenBy(item => item.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<ComparisonAddStatus> AddAsync(long userId, long listingId, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await AcquireUserLockAsync(userId, cancellationToken);

        var items = await db.UserRoomComparisons
            .Include(item => item.Listing)
            .Where(item => item.UserId == userId)
            .OrderBy(item => item.Slot)
            .ThenBy(item => item.Id)
            .ToListAsync(cancellationToken);

        if (items.Any(item => item.ListingId == listingId))
            return ComparisonAddStatus.AlreadyExists;

        var now = DateTimeOffset.UtcNow;
        var stale = items
            .Where(item => item.Listing.DeletedAt != null
                || item.Listing.Status != "PUBLISHED"
                || (item.Listing.ExpiresAt != null && item.Listing.ExpiresAt <= now))
            .ToList();

        var active = items.Except(stale).ToList();
        if (stale.Count > 0)
        {
            db.UserRoomComparisons.RemoveRange(stale);
            await db.SaveChangesAsync(cancellationToken);
            await RecompactSlotsAsync(active, cancellationToken);
        }

        if (active.Count >= MaxComparisonSlots)
        {
            await transaction.CommitAsync(cancellationToken);
            return ComparisonAddStatus.LimitReached;
        }

        var nextSlot = active.Count == 0 ? 1 : active.Max(item => item.Slot) + 1;
        if (nextSlot > MaxComparisonSlots)
        {
            await RecompactSlotsAsync(active, cancellationToken);
            nextSlot = active.Count + 1;
        }

        db.UserRoomComparisons.Add(new UserRoomComparison
        {
            UserId = userId,
            ListingId = listingId,
            Slot = nextSlot,
            CreatedAt = now
        });

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return ComparisonAddStatus.Added;
    }

    public async Task<bool> RemoveAsync(long userId, long listingId, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await AcquireUserLockAsync(userId, cancellationToken);

        var items = await db.UserRoomComparisons
            .Where(item => item.UserId == userId)
            .OrderBy(item => item.Slot)
            .ThenBy(item => item.Id)
            .ToListAsync(cancellationToken);

        var target = items.FirstOrDefault(item => item.ListingId == listingId);
        if (target is null)
            return false;

        items.Remove(target);
        db.UserRoomComparisons.Remove(target);
        await db.SaveChangesAsync(cancellationToken);

        await RecompactSlotsAsync(items, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    public async Task ClearAsync(long userId, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await AcquireUserLockAsync(userId, cancellationToken);

        await db.UserRoomComparisons
            .Where(item => item.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }

    private Task AcquireUserLockAsync(long userId, CancellationToken cancellationToken)
    {
        // Serialize comparison tray updates per user across concurrent requests and API instances.
        var lockKey = $"listings:compare:{userId}";
        return db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0))", cancellationToken);
    }

    private async Task RecompactSlotsAsync(List<UserRoomComparison> orderedItems, CancellationToken cancellationToken)
    {
        for (var i = 0; i < orderedItems.Count; i++)
        {
            var expectedSlot = i + 1;
            if (orderedItems[i].Slot != expectedSlot)
            {
                orderedItems[i].Slot = expectedSlot;
                // Flush one slot shift at a time so ux_comparisons_user_slot never transiently collides.
                await db.SaveChangesAsync(cancellationToken);
            }
        }
    }
}
