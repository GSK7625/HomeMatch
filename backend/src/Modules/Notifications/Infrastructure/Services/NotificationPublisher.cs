using HomeMatch.Modules.Notifications.Application.Interfaces;
using HomeMatch.Modules.Notifications.Domain.Entities;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.Modules.Notifications.Infrastructure.Services;

internal sealed class NotificationPublisher : INotificationPublisher
{
    private readonly INotificationRepository _repository;
    private readonly INotificationRealtimeNotifier? _realtimeNotifier;
    private readonly IUserNotificationPreferenceReader? _preferenceReader;

    public NotificationPublisher(
        INotificationRepository repository,
        INotificationRealtimeNotifier? realtimeNotifier = null,
        IUserNotificationPreferenceReader? preferenceReader = null)
    {
        _repository = repository;
        _realtimeNotifier = realtimeNotifier;
        _preferenceReader = preferenceReader;
    }

    public async Task PublishAsync(
        long userId,
        string title,
        string content,
        string type,
        string? referenceType = null,
        long? referenceId = null,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            return;
        }

        if (_preferenceReader is not null)
        {
            var isEnabled = await _preferenceReader.IsInAppNotificationEnabledAsync(userId, cancellationToken);
            if (!isEnabled)
            {
                return;
            }
        }

        var now = DateTimeOffset.UtcNow;
        Notification notification;

        if (ShouldAggregate(type, referenceId))
        {
            var existing = await _repository.FindRecentUnreadAsync(
                userId,
                type,
                referenceType,
                referenceId,
                now.AddMinutes(-5),
                cancellationToken);

            if (existing is not null)
            {
                existing.Title = title;
                existing.Content = content;
                existing.CreatedAt = now;
                await _repository.SaveChangesAsync(cancellationToken);
                notification = existing;
            }
            else
            {
                notification = CreateNotification(userId, title, content, type, referenceType, referenceId, now);
                await _repository.AddAsync(notification, cancellationToken);
                await _repository.SaveChangesAsync(cancellationToken);
            }
        }
        else
        {
            notification = CreateNotification(userId, title, content, type, referenceType, referenceId, now);
            await _repository.AddAsync(notification, cancellationToken);
            await _repository.SaveChangesAsync(cancellationToken);
        }

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyAsync(new NotificationRealtimeItem(
                notification.Id,
                notification.UserId,
                notification.Title,
                notification.Content,
                notification.Type,
                notification.ReferenceType,
                notification.ReferenceId,
                notification.CreatedAt), cancellationToken);
        }
    }

    private static bool ShouldAggregate(string type, long? referenceId) =>
        referenceId is > 0 &&
        type.Contains("MESSAGE", StringComparison.OrdinalIgnoreCase);

    private static Notification CreateNotification(
        long userId,
        string title,
        string content,
        string type,
        string? referenceType,
        long? referenceId,
        DateTimeOffset createdAt) => new()
    {
        UserId = userId,
        Title = title,
        Content = content,
        Type = type,
        ReferenceType = referenceType,
        ReferenceId = referenceId,
        IsRead = false,
        CreatedAt = createdAt
    };
}
