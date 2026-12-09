using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.Modules.Listings.Application.Features.Moderation.AdminHideListing;

public sealed record AdminHideListingCommand(long AdminId, long ListingId, string? Reason = null);

public sealed class AdminHideListingHandler(
    IListingRepository listings,
    INotificationPublisher? notifications = null)
{
    public async Task<Result<ListingDto>> HandleAsync(
        AdminHideListingCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.AdminId <= 0 || command.ListingId <= 0)
            return Result.Failure<ListingDto>(ListingsErrors.InvalidReview);

        if (command.Reason is not null && command.Reason.Trim().Length > 500)
            return Result.Failure<ListingDto>(ListingsErrors.InvalidReview);

        var listing = await listings.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
            return Result.Failure<ListingDto>(ListingsErrors.ListingNotFound);

        if (listing.Status is not ("PUBLISHED" or "PENDING_APPROVAL" or "HIDDEN"))
            return Result.Failure<ListingDto>(ListingsErrors.InvalidStatus);

        if (listing.Status != "HIDDEN")
        {
            var now = DateTimeOffset.UtcNow;
            listing.Status = "HIDDEN";
            listing.ReviewedBy = command.AdminId;
            listing.ReviewedAt = now;
            if (!string.IsNullOrWhiteSpace(command.Reason))
                listing.RejectionReason = command.Reason.Trim();
            listing.UpdatedAt = now;

            var saved = await listings.SaveChangesAsync(cancellationToken);
            if (saved.IsFailure) return Result.Failure<ListingDto>(saved.Error);
            var reasonSuffix = string.IsNullOrWhiteSpace(listing.RejectionReason)
                ? string.Empty
                : $" Lý do: {listing.RejectionReason}";
            await ModerationNotificationHelper.TryNotifyLandlordAsync(
                notifications,
                listing.LandlordId,
                listing.Id,
                "Tin đăng đã bị ẩn bởi quản trị viên",
                $"Tin đăng \"{listing.Title}\" đã bị ẩn khỏi danh sách công khai.{reasonSuffix}",
                "LISTING_HIDDEN",
                cancellationToken);
        }

        return Result.Success(ListingMapping.ToResult(listing, await listings.GetCoordinatesAsync(listing.Id, cancellationToken)));
    }
}
