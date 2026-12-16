using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.Modules.Listings.Application.Features.Moderation.RejectListing;

public sealed class RejectListingHandler(
    IListingRepository listings,
    INotificationPublisher? notifications = null)
{
    public async Task<Result<ListingDto>> HandleAsync(RejectListingCommand command, CancellationToken cancellationToken = default)
    {
        if (command.AdminId <= 0 || string.IsNullOrWhiteSpace(command.Reason) || command.Reason.Trim().Length > 500)
            return Result.Failure<ListingDto>(ListingsErrors.InvalidReview);
        var listing = await listings.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null) return Result.Failure<ListingDto>(ListingsErrors.ListingNotFound);
        if (listing.Status != "PENDING_APPROVAL") return Result.Failure<ListingDto>(ListingsErrors.InvalidStatus);
        listing.Status = "REJECTED";
        listing.ReviewedBy = command.AdminId;
        listing.ReviewedAt = DateTimeOffset.UtcNow;
        listing.RejectionReason = command.Reason.Trim();
        listing.UpdatedAt = listing.ReviewedAt.Value;
        var saved = await listings.SaveChangesAsync(cancellationToken);
        if (saved.IsFailure) return Result.Failure<ListingDto>(saved.Error);
        await ModerationNotificationHelper.TryNotifyLandlordAsync(
            notifications,
            listing.LandlordId,
            listing.Id,
            "Tin đăng bị từ chối",
            $"Tin đăng \"{listing.Title}\" chưa đạt yêu cầu kiểm duyệt. Lý do: {listing.RejectionReason}",
            "LISTING_REJECTED",
            cancellationToken);
        return Result.Success(ListingMapping.ToResult(listing, await listings.GetCoordinatesAsync(listing.Id, cancellationToken)));
    }
}
