using HomeMatch.Modules.Messaging.Application.Commands.SendMessage;
using HomeMatch.Modules.Messaging.Application.DTOs;
using HomeMatch.Modules.Messaging.Application.Interfaces;
using HomeMatch.Modules.Messaging.Domain.Constants;
using HomeMatch.Modules.Messaging.Domain.Entities;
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
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests;

public class NotificationsAndMessagingTests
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

    [Fact]
    public async Task SendMessageHandler_ShouldValidateContentTypeParticipantAndNotifyReceiver()
    {
        var conversation = new Conversation { Id = 5, InitiatorId = 301, RecipientId = 201, ListingId = 10 };
        var convRepo = new FakeConversationRepo(conversation);
        var chatRealtime = new FakeChatRealtime();
        var notifPub = new FakeNotificationPublisher();
        var handler = new SendMessageHandler(convRepo, new FakeUserReader(), chatRealtime, notifPub, NullLogger<SendMessageHandler>.Instance);

        // Empty content
        var emptyRes = await handler.HandleAsync(new SendMessageCommand(5, 301, "   "));
        Assert.Equal(MessagingErrors.EmptyMessageContent.Code, emptyRes.Error.Code);

        // Invalid message type
        var badTypeRes = await handler.HandleAsync(new SendMessageCommand(5, 301, "Xin chào", "VIDEO"));
        Assert.Equal(MessagingErrors.InvalidMessageType.Code, badTypeRes.Error.Code);

        // Outsider forbidden
        var forbidden = await handler.HandleAsync(new SendMessageCommand(5, 999, "Xin chào"));
        Assert.Equal(MessagingErrors.Forbidden.Code, forbidden.Error.Code);

        // Valid send deletes draft, notifies realtime & publishes notification to recipient 201
        var ok = await handler.HandleAsync(new SendMessageCommand(5, 301, "  Phòng còn trống không ạ?  "));
        Assert.True(ok.IsSuccess);
        Assert.Equal("Phòng còn trống không ạ?", ok.Value.Content);
        Assert.True(convRepo.DeletedDraft);
        Assert.Single(chatRealtime.SentMessages);
        Assert.Single(notifPub.TargetUserIds);
        Assert.Equal(201, notifPub.TargetUserIds[0]);
    }

    // --- Fakes ---

    private sealed class FakeNotificationRepo(params Notification[] seed) : INotificationRepository
    {
        public List<Notification> Notifications { get; } = [.. seed];

        public Task<Notification?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
            Task.FromResult(Notifications.FirstOrDefault(n => n.Id == id));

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

    private sealed class FakeConversationRepo(params Conversation[] seed) : IConversationRepository
    {
        private readonly List<Conversation> _conversations = [.. seed];
        public bool DeletedDraft { get; private set; }

        public Task<Conversation?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
            Task.FromResult(_conversations.FirstOrDefault(c => c.Id == id));

        public Task<Conversation?> GetListingConversationAsync(long userAId, long userBId, long listingId, CancellationToken cancellationToken = default) =>
            Task.FromResult<Conversation?>(null);

        public Task<(IReadOnlyList<Conversation> Items, int TotalCount)> GetPagedByUserAsync(long userId, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<Conversation>, int)>(([], 0));

        public Task<(IReadOnlyList<Message> Items, int TotalCount)> GetMessagesPagedAsync(long conversationId, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<Message>, int)>(([], 0));

        public Task<IReadOnlyDictionary<long, Message>> GetLastMessagesByConversationIdsAsync(IReadOnlyCollection<long> conversationIds, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<long, Message>>(new Dictionary<long, Message>());

        public Task<IReadOnlyDictionary<long, int>> GetUnreadCountsByConversationIdsAsync(IReadOnlyCollection<long> conversationIds, long recipientUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<long, int>>(new Dictionary<long, int>());

        public Task<int> MarkMessagesAsReadAsync(long conversationId, long readerUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(0);

        public Task<MessageDraft?> GetDraftAsync(long conversationId, long authorId, CancellationToken cancellationToken = default) =>
            Task.FromResult<MessageDraft?>(null);

        public Task<MessageDraft> UpsertDraftAsync(long conversationId, long authorId, string content, string source, CancellationToken cancellationToken = default) =>
            Task.FromResult(new MessageDraft());

        public Task DeleteDraftAsync(long conversationId, long authorId, CancellationToken cancellationToken = default)
        {
            DeletedDraft = true;
            return Task.CompletedTask;
        }

        public Task EnsureLeadExistsAsync(long tenantId, long listingId, string source, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;

        public Task<int> CountConversationsByUserAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(0);

        public Task AddConversationAsync(Conversation conversation, CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task AddMessageAsync(Message message, CancellationToken cancellationToken = default)
        {
            message.Id = 1;
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeUserReader : IIdentityUserReader
    {
        public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IdentityUserInfo?>(new IdentityUserInfo(userId, $"User {userId}", $"u{userId}@test.vn", null, "Tenant"));

        public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
    }

    private sealed class FakeChatRealtime : IChatRealtimeNotifier
    {
        public List<MessageDto> SentMessages { get; } = [];

        public Task NotifyMessageSentAsync(long initiatorId, long recipientId, MessageDto message, CancellationToken cancellationToken = default)
        {
            SentMessages.Add(message);
            return Task.CompletedTask;
        }

        public Task NotifyMessagesReadAsync(long conversationId, long readerUserId, long partnerUserId, int markedReadCount, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }

    private sealed class FakeNotificationPublisher : INotificationPublisher
    {
        public List<long> TargetUserIds { get; } = [];

        public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
        {
            TargetUserIds.Add(userId);
            return Task.CompletedTask;
        }
    }
}
