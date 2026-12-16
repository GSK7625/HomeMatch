using HomeMatch.Modules.Messaging.Application.DTOs;
using HomeMatch.Modules.Messaging.Application.Interfaces;
using HomeMatch.Modules.Messaging.Domain.Entities;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Notifications;
using HomeMatch.Shared.Contracts.Properties;

namespace HomeMatch.UnitTests.Messaging.Fakes;

internal sealed class FakeConversationRepo(params Conversation[] seed) : IConversationRepository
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

internal sealed class FakeConversationUserReader : IIdentityUserReader
{
    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IdentityUserInfo?>(new IdentityUserInfo(userId, $"User {userId}", $"u{userId}@test.vn", null, "Tenant"));

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
}

internal sealed class FakeChatRealtime : IChatRealtimeNotifier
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

internal sealed class FakeNotificationPublisher : INotificationPublisher
{
    public List<long> TargetUserIds { get; } = [];

    public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
    {
        TargetUserIds.Add(userId);
        return Task.CompletedTask;
    }
}

internal sealed class FakeLeadRepository(
    List<Lead> leads,
    Dictionary<(long TenantId, long ListingId), long> conversationMap) : ILeadRepository
{
    public bool Saved { get; private set; }

    public Task<IReadOnlyList<Lead>> GetByListingIdsAsync(
        IReadOnlyCollection<long> listingIds,
        CancellationToken cancellationToken = default)
    {
        var result = leads.Where(l => listingIds.Contains(l.ListingId)).ToList();
        return Task.FromResult<IReadOnlyList<Lead>>(result);
    }

    public Task<Lead?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        Task.FromResult(leads.FirstOrDefault(l => l.Id == id));

    public Task<Dictionary<(long TenantId, long ListingId), long>> GetConversationMapByListingIdsAsync(
        IReadOnlyCollection<long> listingIds,
        long landlordId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(conversationMap);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        Saved = true;
        return Task.CompletedTask;
    }
}

internal sealed class FakeListingDashboardReader(IReadOnlyList<DashboardListingInfo> items) : IListingDashboardReader
{
    public Task<IReadOnlyList<DashboardListingInfo>> GetListingsForDashboardAsync(
        long? landlordId,
        IReadOnlyCollection<long>? roomIds = null,
        CancellationToken cancellationToken = default)
    {
        var filtered = items.Where(l => !landlordId.HasValue || l.LandlordId == landlordId.Value).ToList();
        return Task.FromResult<IReadOnlyList<DashboardListingInfo>>(filtered);
    }
}

internal sealed class FakePropertyDashboardReader(IReadOnlyList<DashboardRoomInfo> items) : IPropertyDashboardReader
{
    public Task<IReadOnlyList<DashboardRoomInfo>> GetRoomsForDashboardAsync(
        long? landlordId,
        long? propertyId = null,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(items);
}

internal sealed class FakeLeadUserReader(IReadOnlyList<IdentityUserInfo> users) : IIdentityUserReader
{
    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(users.FirstOrDefault(u => u.Id == userId));

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(users);
}
