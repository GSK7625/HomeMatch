using HomeMatch.Modules.Notifications;
using HomeMatch.Modules.Notifications.Application.Commands.MarkNotificationRead;
using HomeMatch.Modules.Notifications.Application.Interfaces;
using HomeMatch.Modules.Notifications.Domain.Constants;
using HomeMatch.Modules.Notifications.Domain.Entities;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace HomeMatch.UnitTests;

public class NotificationTests
{
    private static INotificationPublisher BuildPublisher(
        INotificationRepository repo,
        INotificationRealtimeNotifier realtime,
        IUserNotificationPreferenceReader prefs)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=homematch_test;Username=u;Password=p"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddNotificationsModule(config);
        services.Replace(ServiceDescriptor.Scoped(_ => repo));
        services.Replace(ServiceDescriptor.Scoped(_ => realtime));
        services.Replace(ServiceDescriptor.Scoped(_ => prefs));

        return services.BuildServiceProvider().GetRequiredService<INotificationPublisher>();
    }

    [Fact]
    public async Task NotificationPublisher_WhenUserEnabledNotifications_ShouldPersistAndPushRealtime()
    {
        var repo = new FakeNotificationRepo();
        var realtime = new FakeRealtimeNotifier();
        var publisher = BuildPublisher(repo, realtime, new FakePreferenceReader(enabled: true));

        await publisher.PublishAsync(301, "Lịch hẹn mới", "Đã đặt lịch", "VIEWING_BOOKED", "VIEWING", 12);

        Assert.Single(repo.Notifications);
        Assert.Single(realtime.Items);
        Assert.Equal(301, realtime.Items[0].UserId);
    }

    [Fact]
    public async Task NotificationPublisher_WhenUserDisabledNotifications_ShouldSkipPersistAndRealtime()
    {
        var repo = new FakeNotificationRepo();
        var realtime = new FakeRealtimeNotifier();
        var publisher = BuildPublisher(repo, realtime, new FakePreferenceReader(enabled: false));

        await publisher.PublishAsync(301, "Lịch hẹn mới", "Đã đặt lịch", "VIEWING_BOOKED");

        Assert.Empty(repo.Notifications);
        Assert.Empty(realtime.Items);
    }

    [Fact]
    public async Task NotificationPublisher_WhenRepeatedUnreadMessageInWindow_ShouldAggregateInsteadOfCreatingDuplicate()
    {
        var repo = new FakeNotificationRepo();
        var realtime = new FakeRealtimeNotifier();
        var publisher = BuildPublisher(repo, realtime, new FakePreferenceReader(enabled: true));

        await publisher.PublishAsync(301, "Tin nhắn mới từ A", "Xin chào", "MESSAGE_RECEIVED", "CONVERSATION", 88);
        await publisher.PublishAsync(301, "Tin nhắn mới từ A", "Phòng còn trống không?", "MESSAGE_RECEIVED", "CONVERSATION", 88);

        var stored = Assert.Single(repo.Notifications);
        Assert.Equal("Phòng còn trống không?", stored.Content);
        Assert.Equal(2, realtime.Items.Count);
        Assert.Equal(stored.Id, realtime.Items[1].Id);
    }

    [Fact]
    public async Task MarkNotificationRead_ShouldCheckOwnershipAndMarkRead()
    {
        var notif = new Notification { Id = 10, UserId = 301, Title = "Test", Content = "Body", Type = "INFO", IsRead = false };
        var repo = new FakeNotificationRepo(notif);
        var handler = new MarkNotificationReadHandler(repo);

        var notFound = await handler.HandleAsync(new MarkNotificationReadCommand(999, 301));
        Assert.Equal(NotificationErrors.NotFound.Code, notFound.Error.Code);

        var forbidden = await handler.HandleAsync(new MarkNotificationReadCommand(10, 999));
        Assert.Equal(NotificationErrors.Forbidden.Code, forbidden.Error.Code);

        var ok = await handler.HandleAsync(new MarkNotificationReadCommand(10, 301));
        Assert.True(ok.IsSuccess);
        Assert.True(ok.Value.IsRead);
        Assert.True(notif.IsRead);
    }

    // --- Fakes ---

    private sealed class FakeNotificationRepo(params Notification[] seed) : INotificationRepository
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

    private sealed class FakeRealtimeNotifier : INotificationRealtimeNotifier
    {
        public List<NotificationRealtimeItem> Items { get; } = [];

        public Task NotifyAsync(NotificationRealtimeItem notification, CancellationToken cancellationToken = default)
        {
            Items.Add(notification);
            return Task.CompletedTask;
        }
    }

    private sealed class FakePreferenceReader(bool enabled) : IUserNotificationPreferenceReader
    {
        public Task<bool> IsInAppNotificationEnabledAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(enabled);
    }
}
