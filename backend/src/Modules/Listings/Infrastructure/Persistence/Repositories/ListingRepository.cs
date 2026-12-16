using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using Npgsql;

namespace HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;

public sealed class ListingRepository(ListingsDbContext db, IRoomListingReader? rooms = null) : IListingRepository
{
    public Task<int> ExpirePublishedAsync(DateTimeOffset now, long? roomId, CancellationToken cancellationToken)
    {
        var query = db.Listings.Where(item => item.DeletedAt == null).Where(listing => listing.Status == "PUBLISHED" && listing.ExpiresAt <= now);
        if (roomId.HasValue)
            query = query.Where(listing => listing.RoomId == roomId.Value);
        return query.ExecuteUpdateAsync(update => update
            .SetProperty(listing => listing.Status, "EXPIRED")
            .SetProperty(listing => listing.Revision, listing => listing.Revision + 1)
            .SetProperty(listing => listing.UpdatedAt, now), cancellationToken);
    }

    private IQueryable<Listing> BuildPublishedBaseQuery(long? minPrice, long? maxPrice)
    {
        var now = DateTimeOffset.UtcNow;
        var query = db.Listings.Where(item => item.DeletedAt == null).AsNoTracking()
            .Where(listing => listing.Status == "PUBLISHED"
                && (listing.ExpiresAt == null || listing.ExpiresAt > now));
        if (minPrice.HasValue)
            query = query.Where(listing => listing.Price >= minPrice.Value);
        if (maxPrice.HasValue)
            query = query.Where(listing => listing.Price <= maxPrice.Value);
        return query;
    }

    private IQueryable<Listing> BuildPublicFilteredQuery(
        long? minPrice, long? maxPrice, string? keyword, long[] roomIds, long[] keywordRoomIds)
    {
        var query = BuildPublishedBaseQuery(minPrice, maxPrice)
            .Where(listing => roomIds.Contains(listing.RoomId));
        if (keyword is not null)
        {
            var pattern = "%" + keyword.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
            query = query.Where(listing => keywordRoomIds.Contains(listing.RoomId)
                || EF.Functions.ILike(listing.Title, pattern, "\\"));
        }
        return query;
    }

    private IQueryable<ListingLocation> ApplyBoundingBox(SearchMapPinsQuery filter)
    {
        if (!filter.MinLat.HasValue || !filter.MaxLat.HasValue || !filter.MinLng.HasValue || !filter.MaxLng.HasValue)
            return db.ListingLocations.AsNoTracking().Where(location => location.Coordinates != null);

        var minLat = filter.MinLat.Value;
        var maxLat = filter.MaxLat.Value;
        var minLng = filter.MinLng.Value;
        var maxLng = filter.MaxLng.Value;

        return db.ListingLocations
            .FromSqlInterpolated(
                $"SELECT listing_id, coordinates FROM listings.listing_locations WHERE coordinates IS NOT NULL AND ST_Y(coordinates::geometry) BETWEEN {minLat} AND {maxLat} AND ST_X(coordinates::geometry) BETWEEN {minLng} AND {maxLng}")
            .AsNoTracking();
    }

    public async Task<(IReadOnlyList<ListingSearchItemDto> Items, int TotalCount)> SearchPublicAsync(
        SearchListingsQuery filter, long[] roomIds, long[] keywordRoomIds, CancellationToken cancellationToken)
    {
        var query = BuildPublicFilteredQuery(filter.MinPrice, filter.MaxPrice, filter.Keyword, roomIds, keywordRoomIds);

        if (filter.Latitude.HasValue && filter.Longitude.HasValue)
        {
            var center = new Point(filter.Longitude.Value, filter.Latitude.Value) { SRID = 4326 };
            var nearby = from listing in query.Include(item => item.Images)
                         join location in db.ListingLocations on listing.Id equals location.ListingId
                         where location.Coordinates != null && location.Coordinates.IsWithinDistance(center, filter.RadiusMeters ?? 3000)
                         select new { Listing = listing, Distance = location.Coordinates!.Distance(center) };
            var count = await nearby.CountAsync(cancellationToken);
            var page = await nearby.OrderBy(item => item.Distance).ThenByDescending(item => item.Listing.Id)
                .Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize).ToArrayAsync(cancellationToken);
            return (page.Select(item => new ListingSearchItemDto(item.Listing, item.Distance)).ToArray(), count);
        }
        var total = await query.CountAsync(cancellationToken);
        var items = await query.Include(listing => listing.Images)
            .OrderByDescending(listing => listing.PublishedAt).ThenByDescending(listing => listing.Id)
            .Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize)
            .ToArrayAsync(cancellationToken);
        return (items.Select(item => new ListingSearchItemDto(item)).ToArray(), total);
    }

    public async Task<SpatialMapPinBatchDto> GetSpatialMapPinCandidatesAsync(
        SearchMapPinsQuery filter, int offset, int batchSize, CancellationToken cancellationToken)
    {
        var baseListings = BuildPublishedBaseQuery(filter.MinPrice, filter.MaxPrice);
        var filteredLocations = ApplyBoundingBox(filter);
        var pinQuery = from listing in baseListings
                       join location in filteredLocations on listing.Id equals location.ListingId
                       select new { Listing = listing, Coordinates = location.Coordinates! };

        var pattern = filter.Keyword is null
            ? null
            : "%" + filter.Keyword.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";

        if (filter.Latitude.HasValue && filter.Longitude.HasValue)
        {
            var center = new Point(filter.Longitude.Value, filter.Latitude.Value) { SRID = 4326 };
            var nearbyRows = await pinQuery
                .Where(x => x.Coordinates.IsWithinDistance(center, filter.RadiusMeters ?? 3000))
                .Select(x => new
                {
                    x.Listing.Id,
                    x.Listing.RoomId,
                    x.Listing.Title,
                    x.Listing.Slug,
                    x.Listing.Price,
                    x.Coordinates,
                    Distance = x.Coordinates.Distance(center),
                    TitleMatchesKeyword = pattern == null || EF.Functions.ILike(x.Listing.Title, pattern, "\\")
                })
                .OrderBy(x => x.Distance)
                .ThenByDescending(x => x.Id)
                .Skip(offset)
                .Take(batchSize + 1)
                .ToArrayAsync(cancellationToken);

            var nearbyHasMore = nearbyRows.Length > batchSize;
            var nearbyItems = (nearbyHasMore ? nearbyRows.Take(batchSize) : nearbyRows)
                .Select(row => new SpatialMapPinCandidateDto(
                    row.Id,
                    row.RoomId,
                    row.Title,
                    row.Slug,
                    row.TitleMatchesKeyword,
                    row.Price,
                    row.Coordinates.Y,
                    row.Coordinates.X,
                    row.Distance))
                .ToArray();

            return new SpatialMapPinBatchDto(nearbyItems, nearbyHasMore);
        }

        var rows = await pinQuery
            .OrderByDescending(x => x.Listing.PublishedAt)
            .ThenByDescending(x => x.Listing.Id)
            .Skip(offset)
            .Take(batchSize + 1)
            .Select(x => new
            {
                x.Listing.Id,
                x.Listing.RoomId,
                x.Listing.Title,
                x.Listing.Slug,
                x.Listing.Price,
                x.Coordinates,
                TitleMatchesKeyword = pattern == null || EF.Functions.ILike(x.Listing.Title, pattern, "\\")
            })
            .ToArrayAsync(cancellationToken);

        var hasMore = rows.Length > batchSize;
        var items = (hasMore ? rows.Take(batchSize) : rows)
            .Select(row => new SpatialMapPinCandidateDto(
                row.Id,
                row.RoomId,
                row.Title,
                row.Slug,
                row.TitleMatchesKeyword,
                row.Price,
                row.Coordinates.Y,
                row.Coordinates.X))
            .ToArray();

        return new SpatialMapPinBatchDto(items, hasMore);
    }

    public async Task<IReadOnlyDictionary<long, string?>> GetCoverImagesBatchAsync(
        IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken)
    {
        if (listingIds.Count == 0)
            return new Dictionary<long, string?>();

        var images = await db.ListingImages.AsNoTracking()
            .Where(i => listingIds.Contains(i.ListingId))
            .OrderByDescending(i => i.IsPrimary)
            .ThenBy(i => i.SortOrder)
            .ThenBy(i => i.Id)
            .Select(i => new { i.ListingId, Url = i.MediaType == "VIDEO" ? i.ThumbnailUrl : i.ImageUrl })
            .ToListAsync(cancellationToken);

        return images
            .Where(i => !string.IsNullOrWhiteSpace(i.Url))
            .GroupBy(i => i.ListingId)
            .ToDictionary(g => g.Key, g => (string?)g.First().Url);
    }

    public Task<Listing?> GetByIdAsync(long listingId, CancellationToken cancellationToken) =>
        db.Listings.Where(item => item.DeletedAt == null).Include(item => item.Images).FirstOrDefaultAsync(item => item.Id == listingId, cancellationToken);

    public async Task<IReadOnlyList<Listing>> GetPublicByRoomIdsAsync(
        IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.Listings.Where(item => item.DeletedAt == null).AsNoTracking().Include(item => item.Images)
            .Where(item => roomIds.Contains(item.RoomId) && item.Status == "PUBLISHED"
                && (item.ExpiresAt == null || item.ExpiresAt > now))
            .ToListAsync(cancellationToken);
    }

    public Task<Listing?> GetOwnedForDeletionAsync(long landlordId, long listingId, CancellationToken cancellationToken) =>
        db.Listings.FirstOrDefaultAsync(item => item.Id == listingId && item.LandlordId == landlordId, cancellationToken);

    public async Task<Listing?> GetOwnedAsync(long landlordId, long listingId, CancellationToken cancellationToken)
    {
        var listing = await db.Listings.Where(item => item.DeletedAt == null).Include(item => item.Images).FirstOrDefaultAsync(
            item => item.Id == listingId && item.LandlordId == landlordId, cancellationToken);
        if (listing is not null && rooms is not null && await rooms.GetRoomAsync(listing.RoomId, cancellationToken) is null)
            return null;
        return listing;
    }

    public async Task<IReadOnlyList<Listing>> GetMineAsync(long landlordId, CancellationToken cancellationToken)
    {
        var listings = await db.Listings.Where(item => item.DeletedAt == null).AsNoTracking().Include(item => item.Images)
            .Where(item => item.LandlordId == landlordId)
            .OrderByDescending(item => item.CreatedAt).ThenByDescending(item => item.Id).ToListAsync(cancellationToken);
        if (rooms is null || listings.Count == 0) return listings;
        var activeRooms = await rooms.GetRoomsAsync(listings.Select(item => item.RoomId).Distinct().ToArray(), cancellationToken);
        return listings.Where(item => activeRooms.ContainsKey(item.RoomId)).ToArray();
    }

    public async Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetPendingAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var pending = db.Listings.Where(item => item.DeletedAt == null).AsNoTracking().Where(item => item.Status == "PENDING_APPROVAL");
        var total = await pending.CountAsync(cancellationToken);
        var items = await pending.Include(item => item.Images).OrderBy(item => item.UpdatedAt).ThenBy(item => item.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToArrayAsync(cancellationToken);
        return (items, total);
    }

    public async Task<(IReadOnlyList<Listing> Items, int TotalCount)> GetAdminListingsAsync(
        string? status,
        string? keyword,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = db.Listings.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = status.Trim().ToUpperInvariant();
            query = query.Where(item => item.Status == normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var trimmed = keyword.Trim();
            var pattern = "%" + trimmed.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
            if (long.TryParse(trimmed, out var idMatch))
            {
                query = query.Where(item =>
                    item.Id == idMatch
                    || item.RoomId == idMatch
                    || item.LandlordId == idMatch
                    || EF.Functions.ILike(item.Title, pattern, "\\"));
            }
            else
            {
                query = query.Where(item =>
                    EF.Functions.ILike(item.Title, pattern, "\\")
                    || EF.Functions.ILike(item.Description, pattern, "\\"));
            }
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.Include(item => item.Images)
            .OrderByDescending(item => item.Status == "PENDING_APPROVAL")
            .ThenByDescending(item => item.UpdatedAt)
            .ThenByDescending(item => item.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToArrayAsync(cancellationToken);
        return (items, total);
    }

    public async Task<AdminListingStatsSnapshot> GetAdminStatsAsync(DateTimeOffset? fromUtc, CancellationToken cancellationToken)
    {
        var rows = await db.Listings.AsNoTracking()
            .Select(l => new { l.Status, l.ViewCount, l.CreatedAt })
            .ToListAsync(cancellationToken);

        return new AdminListingStatsSnapshot(
            TotalListings: rows.Count,
            PublishedListings: rows.Count(l => l.Status == "PUBLISHED"),
            PendingApprovalListings: rows.Count(l => l.Status == "PENDING_APPROVAL"),
            HiddenListings: rows.Count(l => l.Status == "HIDDEN"),
            RejectedListings: rows.Count(l => l.Status == "REJECTED"),
            DraftListings: rows.Count(l => l.Status == "DRAFT"),
            ExpiredListings: rows.Count(l => l.Status == "EXPIRED"),
            TotalViews: rows.Sum(l => l.ViewCount),
            NewListingsInPeriod: fromUtc.HasValue ? rows.Count(l => l.CreatedAt >= fromUtc.Value) : rows.Count);
    }

    public async Task<IReadOnlyList<Listing>> GetPublicCandidatesAsync(int offset, int limit, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.Listings.Where(item => item.DeletedAt == null).AsNoTracking().Include(item => item.Images)
            .Where(item => item.Status == "PUBLISHED" && (item.ExpiresAt == null || item.ExpiresAt > now))
            .OrderByDescending(item => item.PublishedAt).ThenByDescending(item => item.Id)
            .Skip(offset).Take(limit).ToListAsync(cancellationToken);
    }

    public Task<bool> SlugExistsAsync(string slug, long? exceptId, CancellationToken cancellationToken) =>
        db.Listings.AnyAsync(item => item.Slug == slug && (!exceptId.HasValue || item.Id != exceptId.Value), cancellationToken);

    public Task<bool> HasOtherPublishedAsync(long roomId, long listingId, CancellationToken cancellationToken) =>
        db.Listings.Where(item => item.DeletedAt == null).AnyAsync(item => item.RoomId == roomId && item.Id != listingId && item.Status == "PUBLISHED", cancellationToken);

    public Task<bool> RoomHasListingAsync(long roomId, CancellationToken cancellationToken) =>
        db.Listings.Where(item => item.DeletedAt == null).AnyAsync(item => item.RoomId == roomId, cancellationToken);

    public async Task<ListingCoordinates?> GetCoordinatesAsync(long listingId, CancellationToken cancellationToken)
    {
        // Read the point before X/Y: PostGIS ST_X/ST_Y accept geometry, not geography.
        var point = await db.ListingLocations.AsNoTracking().Where(item => item.ListingId == listingId)
            .Select(item => item.Coordinates).FirstOrDefaultAsync(cancellationToken);
        return point is null ? null : new ListingCoordinates(point.X, point.Y);
    }

    public async Task<IReadOnlyDictionary<long, ListingCoordinates>> GetCoordinatesBatchAsync(
        IReadOnlyCollection<long> listingIds, CancellationToken cancellationToken)
    {
        if (listingIds.Count == 0) return new Dictionary<long, ListingCoordinates>();
        var points = await db.ListingLocations.AsNoTracking()
            .Where(item => listingIds.Contains(item.ListingId) && item.Coordinates != null)
            .Select(item => new { item.ListingId, Coordinates = item.Coordinates! })
            .ToListAsync(cancellationToken);
        return points.ToDictionary(p => p.ListingId, p => new ListingCoordinates(p.Coordinates.X, p.Coordinates.Y));
    }

    public async Task SetCoordinatesAsync(Listing listing, double longitude, double latitude, CancellationToken cancellationToken)
    {
        var location = listing.Id == 0 ? null : await db.ListingLocations.FindAsync([listing.Id], cancellationToken);
        var point = new Point(longitude, latitude) { SRID = 4326 };
        if (location is null)
            db.ListingLocations.Add(new ListingLocation { Listing = listing, Coordinates = point });
        else
            location.Coordinates = point;
    }

    public async Task<bool> RecordViewAsync(
        long listingId,
        long? userId,
        string? ipAddress,
        DateTimeOffset viewedAt,
        CancellationToken cancellationToken)
    {
        var normalizedIp = string.IsNullOrWhiteSpace(ipAddress) ? null : ipAddress.Trim();
        if (normalizedIp is { Length: > 45 })
            normalizedIp = normalizedIp[..45];

        ListingView? recentView = null;
        if (userId.HasValue || normalizedIp is not null)
        {
            var dedupCutoff = viewedAt.AddSeconds(-60);
            var recentQuery = db.ListingViews
                .Where(view => view.ListingId == listingId && view.ViewedAt >= dedupCutoff);
            recentQuery = userId.HasValue
                ? recentQuery.Where(view => view.UserId == userId.Value)
                : recentQuery.Where(view => view.UserId == null && view.IpAddress == normalizedIp);

            recentView = await recentQuery
                .OrderByDescending(view => view.ViewedAt)
                .ThenByDescending(view => view.Id)
                .FirstOrDefaultAsync(cancellationToken);
        }

        if (recentView is not null)
        {
            recentView.ViewedAt = viewedAt;
            if (normalizedIp is not null)
                recentView.IpAddress = normalizedIp;
            await db.SaveChangesAsync(cancellationToken);
            return false;
        }

        db.ListingViews.Add(new ListingView
        {
            ListingId = listingId,
            UserId = userId,
            IpAddress = normalizedIp,
            ViewedAt = viewedAt
        });
        await db.SaveChangesAsync(cancellationToken);

        await db.Listings
            .Where(listing => listing.Id == listingId)
            .ExecuteUpdateAsync(update => update.SetProperty(listing => listing.ViewCount, listing => listing.ViewCount + 1), cancellationToken);

        return true;
    }

    public void Add(Listing listing) => db.Listings.Add(listing);

    public async Task<Result> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(ListingsErrors.RevisionConflict);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "ux_listings_slug" })
        {
            return Result.Failure(ListingsErrors.DuplicateSlug);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "ux_listings_room" })
        {
            return Result.Failure(ListingsErrors.RoomAlreadyListed);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "ux_listings_published_room" })
        {
            return Result.Failure(ListingsErrors.RoomAlreadyPublished);
        }
    }
}
