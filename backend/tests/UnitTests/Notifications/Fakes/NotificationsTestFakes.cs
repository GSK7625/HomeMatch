using HomeMatch.Modules.Notifications.Application.Interfaces;
using HomeMatch.Modules.Notifications.Domain.Entities;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;

namespace HomeMatch.UnitTests.Notifications.Fakes;

internal sealed class FakeNotificationRepo(params Notification[] seed) : INotificationRepository
{
    public List<Notification> Notifications { get; } = [.. seed];

    public Task<Notification?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Notifications.FirstOrDefault(n => n.Id == id));

    public Task<Notification?> FindRecentUnreadAsync(
        long userId,
        string type,
        string? referenceType,
        long? referenceId,
        DateTimeOffset sinceUtc,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(Notifications.LastOrDefault(n =>
            n.UserId == userId &&
            !n.IsRead &&
            n.Type == type &&
            n.ReferenceType == referenceType &&
            n.ReferenceId == referenceId &&
            n.CreatedAt >= sinceUtc));

    public Task<(IReadOnlyList<Notification> Items, int TotalCount, int UnreadCount)> GetPagedByUserAsync(long userId, bool? isRead, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult<(IReadOnlyList<Notification>, int, int)>((Notifications, Notifications.Count, Notifications.Count(n => !n.IsRead)));

    public Task<int> MarkAllAsReadAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult(0);

    public Task AddAsync(Notification notification, CancellationToken cancellationToken = default)
    {
        if (notification.Id == 0) notification.Id = Notifications.Count + 1;
        Notifications.Add(notification);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
}

internal sealed class FakeRealtimeNotifier : INotificationRealtimeNotifier
{
    public List<NotificationRealtimeItem> Items { get; } = [];

    public Task NotifyAsync(NotificationRealtimeItem notification, CancellationToken cancellationToken = default)
    {
        Items.Add(notification);
        return Task.CompletedTask;
    }
}

internal sealed class FakePreferenceReader(bool enabled) : IUserNotificationPreferenceReader
{
    public Task<bool> IsInAppNotificationEnabledAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(enabled);
}
