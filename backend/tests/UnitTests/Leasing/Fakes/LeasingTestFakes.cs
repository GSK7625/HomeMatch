using HomeMatch.Modules.Leasing.Application.Interfaces;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;
using HomeMatch.Shared.Contracts.Properties;

namespace HomeMatch.UnitTests.Leasing.Fakes;

internal sealed class FakeContractRepository : IContractRepository
{
    private readonly List<Contract> _contracts = [];
    private long _nextId = 1;

    public FakeContractRepository(params Contract[] seed)
    {
        foreach (var c in seed)
        {
            if (c.Id == 0) c.Id = _nextId++;
            _contracts.Add(c);
        }
    }

    public bool HasOverlap { get; set; }

    public Task<Contract?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        Task.FromResult(_contracts.FirstOrDefault(c => c.Id == id));

    public Task<Contract?> GetByCodeAsync(string contractCode, CancellationToken cancellationToken = default) =>
        Task.FromResult(_contracts.FirstOrDefault(c => c.ContractCode == contractCode));

    public Task<Contract?> GetDetailsByIdAsync(long id, CancellationToken cancellationToken = default) =>
        GetByIdAsync(id, cancellationToken);

    public Task<Contract?> GetForUpdateAsync(long id, CancellationToken cancellationToken = default) =>
        GetByIdAsync(id, cancellationToken);

    public Task<bool> HasOverlappingOccupancyAsync(long roomId, DateOnly startDate, DateOnly endDate, long? excludeContractId = null, CancellationToken cancellationToken = default) =>
        Task.FromResult(HasOverlap);

    public Task<(IReadOnlyList<Contract> Items, int TotalCount)> GetPagedByLandlordAsync(long landlordId, string? status, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult<(IReadOnlyList<Contract>, int)>((_contracts, _contracts.Count));

    public Task<(IReadOnlyList<Contract> Items, int TotalCount)> GetPagedByTenantAsync(long tenantId, string? status, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult<(IReadOnlyList<Contract>, int)>((_contracts, _contracts.Count));

    public Task<IReadOnlyList<Contract>> GetActiveExpiringContractsAsync(DateOnly asOfDate, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetPendingSignatureExpiredContractsAsync(DateTimeOffset asOf, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetSignedContractsReadyForActivationAsync(DateOnly asOfDate, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetActiveContractsPastEndDateAsync(DateOnly today, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetExpiredContractsPastHandoverDueAsync(DateOnly today, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetExpiringContractsForLandlordAsync(long landlordId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task<IReadOnlyList<Contract>> GetContractsNeedingExpirationReminderAsync(DateOnly asOfDate, int daysWindow, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Contract>>([]);

    public Task AddAsync(Contract contract, CancellationToken cancellationToken = default)
    {
        if (contract.Id == 0) contract.Id = _nextId++;
        _contracts.Add(contract);
        return Task.CompletedTask;
    }

    public void Remove(Contract contract) => _contracts.Remove(contract);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
}

internal sealed class FakeRoomReader(RoomListingSnapshot? room) : IRoomListingReader
{
    public Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(RoomListingSearchFilter filter, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingSearchMatch>>([]);

    public Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult(room?.RoomId == roomId ? room : null);

    public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<RoomListingDetailSnapshot?>(null);

    public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomListingSnapshot>>(new Dictionary<long, RoomListingSnapshot>());

    public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomCardSummary>>(new Dictionary<long, RoomCardSummary>());

    public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) =>
        Task.FromResult(true);

    public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>([]);

    public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) =>
        Task.FromResult(true);
}

internal sealed class FakeRoomLock : IRoomOperationLock
{
    public Task<IAsyncDisposable> AcquireAsync(long roomId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IAsyncDisposable>(new NoopDisposable());

    private sealed class NoopDisposable : IAsyncDisposable
    {
        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}

internal sealed class FakeUsersReader : IIdentityUserReader
{
    private readonly Dictionary<long, IdentityUserInfo> _users = new()
    {
        [201] = new IdentityUserInfo(201, "Chủ nhà A", "landlord@test.vn", "0901000001", "Landlord"),
        [301] = new IdentityUserInfo(301, "Người thuê B", "tenant@test.vn", "0902000002", "Tenant")
    };

    public void SetUser(IdentityUserInfo user) => _users[user.Id] = user;
    public void RemoveUser(long userId) => _users.Remove(userId);

    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_users.TryGetValue(userId, out var u) ? u : null);

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IdentityUserInfo>>(_users.Values.Where(u => u.Role == "Tenant").ToList());
}

internal sealed class FakeContractStorage : IContractDocumentStorage
{
    public List<string> UploadedKeys { get; } = [];
    public TimeSpan? LastRequestedExpiry { get; private set; }

    public Task<string> UploadAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken = default)
    {
        UploadedKeys.Add(objectKey);
        return Task.FromResult(objectKey);
    }

    public Task<string> GetPresignedDownloadUrlAsync(string objectKey, TimeSpan expiry, CancellationToken cancellationToken = default)
    {
        LastRequestedExpiry = expiry;
        return Task.FromResult($"https://r2.test/{objectKey}?expires={(int)expiry.TotalSeconds}");
    }

    public Task<Stream?> OpenReadStreamAsync(string objectKey, CancellationToken cancellationToken = default) =>
        Task.FromResult<Stream?>(null);
}

internal sealed class FakeNotifications : INotificationPublisher
{
    public List<(long UserId, string Title, string Type)> Published { get; } = [];

    public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
    {
        Published.Add((userId, title, type));
        return Task.CompletedTask;
    }
}

internal sealed class FakeOtpService(string validOtp) : IIdentityOtpService
{
    public Task<string> GenerateSignatureOtpAsync(long userId, long contractId, CancellationToken cancellationToken = default) =>
        Task.FromResult(validOtp);

    public Task<bool> VerifySignatureOtpAsync(long userId, long contractId, string otp, CancellationToken cancellationToken = default) =>
        Task.FromResult(string.Equals(otp, validOtp, StringComparison.Ordinal));
}

internal sealed class FakeEmailService : ILeasingEmailService
{
    public int SignedEmailsSent { get; private set; }
    public List<(string ToEmail, string ContractCode, string Otp)> OtpEmailsSent { get; } = [];

    public Task SendSignatureOtpEmailAsync(string toEmail, string recipientName, string contractCode, string otp, CancellationToken cancellationToken = default)
    {
        OtpEmailsSent.Add((toEmail, contractCode, otp));
        return Task.CompletedTask;
    }

    public Task SendContractSignedNotificationAsync(string toEmail, string recipientName, string contractCode, CancellationToken cancellationToken = default)
    {
        SignedEmailsSent++;
        return Task.CompletedTask;
    }

    public Task SendContractExpiringReminderEmailAsync(string toEmail, string recipientName, string contractCode, DateOnly endDate, int daysRemaining, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    public Task SendSignatureExpiredEmailAsync(string toEmail, string recipientName, string contractCode, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    public Task SendContractExpiredPendingHandoverEmailAsync(string toEmail, string recipientName, string contractCode, DateTimeOffset? handoverDueAt, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    public Task SendHandoverOverdueEmailAsync(string toEmail, string recipientName, string contractCode, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;
}
