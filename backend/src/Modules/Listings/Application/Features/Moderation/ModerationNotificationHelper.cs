using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.Modules.Listings.Application.Features.Moderation;

internal static class ModerationNotificationHelper
{
    public static async Task TryNotifyLandlordAsync(
        INotificationPublisher? notifications,
        long landlordId,
        long listingId,
        string title,
        string content,
        string type,
        CancellationToken cancellationToken)
    {
        if (notifications is null || landlordId <= 0)
        {
            return;
        }

        try
        {
            await notifications.PublishAsync(
                userId: landlordId,
                title: title,
                content: content,
                type: type,
                referenceType: "LISTING",
                referenceId: listingId,
                cancellationToken: cancellationToken);
        }
        catch
        {
            // Keep moderation outcome intact even if notification delivery fails.
        }
    }
}
