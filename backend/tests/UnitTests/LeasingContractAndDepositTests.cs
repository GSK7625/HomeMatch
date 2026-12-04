using System.Text;
using HomeMatch.Modules.Leasing.Application.Commands.CreateContract;
using HomeMatch.Modules.Leasing.Application.Commands.SignContract;
using HomeMatch.Modules.Leasing.Application.Interfaces;
using HomeMatch.Modules.Leasing.Application.Queries.GetContractDocumentUrl;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;
using HomeMatch.Shared.Contracts.Properties;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests;

public class LeasingContractAndDepositTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    [Fact]
    public void Contract_Create_WithValidInput_ShouldCreateDraftWithPendingDeposit()
    {
        var result = Contract.Create("HD-2026-001", 101, 301, 201, Start, End, 5_000_000, 5_000_000, 5);

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.Draft, result.Value.Status);
        Assert.Equal(DepositStatus.Pending, result.Value.DepositStatus);
        Assert.Equal(5, result.Value.BillingDueDay);
    }

    [Theory]
    [InlineData(201, 201, "2026-01-01", "2026-12-31", 5_000_000, 5_000_000, 5, "Leasing.SelfLeasingNotAllowed")]
    [InlineData(301, 201, "2026-12-31", "2026-01-01", 5_000_000, 5_000_000, 5, "Leasing.InvalidDateRange")]
    [InlineData(301, 201, "2026-01-01", "2026-01-01", 5_000_000, 5_000_000, 5, "Leasing.InvalidDateRange")]
    [InlineData(301, 201, "2026-01-01", "2026-12-31", 0, 5_000_000, 5, "Leasing.InvalidMonthlyRent")]
    [InlineData(301, 201, "2026-01-01", "2026-12-31", 5_000_000, -1, 5, "Leasing.InvalidDepositAmount")]
    [InlineData(301, 201, "2026-01-01", "2026-12-31", 5_000_000, 5_000_000, 0, "Leasing.InvalidBillingDueDay")]
    [InlineData(301, 201, "2026-01-01", "2026-12-31", 5_000_000, 5_000_000, 29, "Leasing.InvalidBillingDueDay")]
    public void Contract_Create_WithInvalidInput_ShouldReturnExpectedError(
        long tenantId,
        long landlordId,
        string startStr,
        string endStr,
        long rent,
        long deposit,
        int dueDay,
        string expectedCode)
    {
        var result = Contract.Create(
            "HD-TEST",
            101,
            tenantId,
            landlordId,
            DateOnly.Parse(startStr),
            DateOnly.Parse(endStr),
            rent,
            deposit,
            dueDay);

        Assert.True(result.IsFailure);
        Assert.Equal(expectedCode, result.Error.Code);
    }

    [Fact]
    public void Contract_FullHappyLifecycle_ShouldTransitionThroughCompleted()
    {
        var contract = Contract.Create("HD-LIFE-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        var now = DateTimeOffset.UtcNow;

        Assert.True(contract.SendForSignature(now.AddDays(3)).IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, contract.Status);

        // Cannot edit once sent for signature
        var editWhilePending = contract.UpdateDraft(Start, End, 6_000_000, 5_000_000, 5);
        Assert.True(editWhilePending.IsFailure);
        Assert.Equal(LeasingErrors.CannotModifyNonDraft.Code, editWhilePending.Error.Code);

        Assert.True(contract.SignByLandlord("hash-abc", now).IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, contract.Status);

        Assert.True(contract.SignByTenant("hash-abc", now.AddMinutes(1)).IsSuccess);
        Assert.Equal(ContractStatus.Signed, contract.Status);

        Assert.True(contract.Activate(Start).IsSuccess);
        Assert.Equal(ContractStatus.Active, contract.Status);

        Assert.True(contract.MarkExpiredPendingHandover(End.AddDays(1)).IsSuccess);
        Assert.Equal(ContractStatus.ExpiredPendingHandover, contract.Status);

        Assert.True(contract.ConfirmHandover(201, now.AddYears(1), End).IsSuccess);
        Assert.Equal(ContractStatus.Completed, contract.Status);
    }

    [Fact]
    public void Contract_RejectTerminateAndRestoreToDraft_ShouldFollowStateRules()
    {
        var contract = Contract.Create("HD-ALT-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        var now = DateTimeOffset.UtcNow;

        contract.SendForSignature(now.AddDays(2));
        contract.SignByLandlord("hash-1", now);

        Assert.True(contract.Reject("Điều khoản chưa phù hợp").IsSuccess);
        Assert.Equal(ContractStatus.Rejected, contract.Status);

        // Restoring resets old signatures
        Assert.True(contract.RestoreToDraft().IsSuccess);
        Assert.Equal(ContractStatus.Draft, contract.Status);
        Assert.Null(contract.LandlordSignedAt);
        Assert.Null(contract.TenantSignedAt);

        // Early termination only allowed when ACTIVE
        Assert.True(contract.TerminateEarly("Khách chuyển công tác", now).IsFailure);
        contract.SendForSignature(now.AddDays(2));
        contract.SignByLandlord("hash-1", now);
        contract.SignByTenant("hash-1", now);
        contract.Activate(Start);

        Assert.True(contract.TerminateEarly("Khách chuyển công tác", now).IsSuccess);
        Assert.Equal(ContractStatus.Terminated, contract.Status);
    }

    [Fact]
    public void Contract_DepositTransactions_ShouldEnforceBalanceAndReasonInvariants()
    {
        var contract = Contract.Create("HD-DEP-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 1;
        var now = DateTimeOffset.UtcNow;
        contract.SendForSignature(now.AddDays(2));
        contract.SignByLandlord("hash-1", now);
        contract.SignByTenant("hash-1", now);
        contract.Activate(Start);

        // Cannot exceed agreed deposit
        var exceedRes = contract.AddDepositTransaction(DepositTransactionType.Received, 6_000_000, null, 201);
        Assert.True(exceedRes.IsFailure);
        Assert.Equal(LeasingErrors.DepositExceedsAgreed.Code, exceedRes.Error.Code);

        // Receive full deposit
        var receiveRes = contract.AddDepositTransaction(DepositTransactionType.Received, 5_000_000, null, 201);
        Assert.True(receiveRes.IsSuccess);
        Assert.Equal(5_000_000, contract.GetCurrentDepositBalance());
        Assert.Equal(DepositStatus.Paid, contract.DepositStatus);

        // Deduction requires reason
        var noReasonRes = contract.AddDepositTransaction(DepositTransactionType.Deducted, 500_000, "  ", 201);
        Assert.True(noReasonRes.IsFailure);
        Assert.Equal(LeasingErrors.DeductionReasonRequired.Code, noReasonRes.Error.Code);

        // Deduct 1M for repairs
        Assert.True(contract.AddDepositTransaction(DepositTransactionType.Deducted, 1_000_000, "Sửa khóa cửa", 201).IsSuccess);
        Assert.Equal(4_000_000, contract.GetCurrentDepositBalance());

        // Cannot refund more than remaining 4M
        var overRefundRes = contract.AddDepositTransaction(DepositTransactionType.Refunded, 4_500_000, "Hoàn cọc", 201);
        Assert.True(overRefundRes.IsFailure);
        Assert.Equal(LeasingErrors.InsufficientDepositBalance.Code, overRefundRes.Error.Code);

        // Expire & handover -> refund remaining 4M -> DepositStatus becomes Refunded
        contract.MarkExpiredPendingHandover(End.AddDays(1));
        contract.ConfirmHandover(201, now.AddYears(1), End);
        Assert.True(contract.AddDepositTransaction(DepositTransactionType.Refunded, 4_000_000, "Hoàn cọc cuối kỳ", 201).IsSuccess);
        Assert.Equal(0, contract.GetCurrentDepositBalance());
        Assert.Equal(DepositStatus.Refunded, contract.DepositStatus);
    }

    [Fact]
    public void Contract_DepositTransactions_WhenAllForfeited_ShouldSetDepositStatusForfeited()
    {
        var contract = Contract.Create("HD-FORF-01", 101, 301, 201, Start, End, 5_000_000, 3_000_000).Value;
        contract.Id = 2;
        var now = DateTimeOffset.UtcNow;
        contract.SendForSignature(now.AddDays(2));
        contract.SignByLandlord("hash-1", now);
        contract.SignByTenant("hash-1", now);
        contract.Activate(Start);
        contract.AddDepositTransaction(DepositTransactionType.Received, 3_000_000, null, 201);
        contract.TerminateEarly("Vi phạm điều khoản chấm dứt sớm", now);

        var deductAll = contract.AddDepositTransaction(DepositTransactionType.Deducted, 3_000_000, "Khấu trừ toàn bộ cọc do hủy ngang", 201);

        Assert.True(deductAll.IsSuccess);
        Assert.Equal(DepositStatus.Forfeited, contract.DepositStatus);
    }

    [Fact]
    public async Task CreateContractHandler_WhenRoomNotOwnedByLandlord_ShouldReturnForbiddenError()
    {
        var repo = new FakeContractRepository();
        var roomReader = new FakeRoomReader(new RoomListingSnapshot(101, 1, LandlordId: 999, "AVAILABLE", "01", "001", "Số 1"));
        var handler = new CreateContractHandler(
            repo,
            roomReader,
            new FakeRoomLock(),
            new FakeUsersReader(),
            new FakeContractStorage(),
            new FakeNotifications(),
            NullLogger<CreateContractHandler>.Instance);

        var res = await handler.HandleAsync(new CreateContractCommand(201, 101, 301, Start, End, 5_000_000, 5_000_000));

        Assert.True(res.IsFailure);
        Assert.Equal(LeasingErrors.RoomNotOwnedByLandlord.Code, res.Error.Code);
    }

    [Fact]
    public async Task CreateContractHandler_WhenScheduleOverlaps_ShouldReturnScheduleConflict()
    {
        var repo = new FakeContractRepository { HasOverlap = true };
        var roomReader = new FakeRoomReader(new RoomListingSnapshot(101, 1, LandlordId: 201, "AVAILABLE", "01", "001", "Số 1"));
        var handler = new CreateContractHandler(
            repo,
            roomReader,
            new FakeRoomLock(),
            new FakeUsersReader(),
            new FakeContractStorage(),
            new FakeNotifications(),
            NullLogger<CreateContractHandler>.Instance);

        var res = await handler.HandleAsync(new CreateContractCommand(201, 101, 301, Start, End, 5_000_000, 5_000_000));

        Assert.True(res.IsFailure);
        Assert.Equal(LeasingErrors.ScheduleConflict.Code, res.Error.Code);
    }

    [Fact]
    public async Task CreateContractHandler_WithPdfAttachment_ShouldUploadSubmitAndNotifyTenant()
    {
        var repo = new FakeContractRepository();
        var roomReader = new FakeRoomReader(new RoomListingSnapshot(101, 1, LandlordId: 201, "AVAILABLE", "01", "001", "Số 1"));
        var storage = new FakeContractStorage();
        var notifications = new FakeNotifications();
        var handler = new CreateContractHandler(
            repo,
            roomReader,
            new FakeRoomLock(),
            new FakeUsersReader(),
            storage,
            notifications,
            NullLogger<CreateContractHandler>.Instance);

        var pdfBytes = Encoding.UTF8.GetBytes("%PDF-1.4 dummy content");
        await using var stream = new MemoryStream(pdfBytes);

        var res = await handler.HandleAsync(new CreateContractCommand(
            LandlordId: 201,
            RoomId: 101,
            TenantId: 301,
            StartDate: Start,
            EndDate: End,
            MonthlyRent: 5_000_000,
            DepositAmount: 5_000_000,
            BillingDueDay: 5,
            ContractCode: "HD-PDF-01",
            FileStream: stream,
            FileName: "contract.pdf",
            ContentType: "application/pdf",
            FileLength: pdfBytes.Length));

        Assert.True(res.IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, res.Value.Status);
        Assert.NotNull(res.Value.ContractFileUrl);
        Assert.NotNull(res.Value.SignedDocumentHash);
        Assert.Single(storage.UploadedKeys);
        Assert.Single(notifications.Published);
        Assert.Equal(301, notifications.Published[0].UserId);
    }

    [Fact]
    public async Task SignContractHandler_WhenWrongOtpFiveTimes_ShouldLockoutOnSixthAttempt()
    {
        var contract = Contract.Create("HD-OTP-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 55;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));

        var repo = new FakeContractRepository(contract);
        var otp = new FakeOtpService(validOtp: "123456");
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new SignContractHandler(
            repo,
            otp,
            new FakeUsersReader(),
            new FakeNotifications(),
            new FakeEmailService(),
            NullLogger<SignContractHandler>.Instance,
            cache);

        for (int i = 0; i < 5; i++)
        {
            var failRes = await handler.HandleAsync(new SignContractCommand(55, 301, "doc-hash", "000000"));
            Assert.True(failRes.IsFailure);
            Assert.Equal(LeasingErrors.InvalidOtp.Code, failRes.Error.Code);
        }

        // 6th attempt even with valid OTP is locked out
        var lockedRes = await handler.HandleAsync(new SignContractCommand(55, 301, "doc-hash", "123456"));
        Assert.True(lockedRes.IsFailure);
        Assert.Equal(LeasingErrors.TooManyOtpAttempts.Code, lockedRes.Error.Code);
    }

    [Fact]
    public async Task SignContractHandler_WhenBothPartiesSign_ShouldMarkSignedAndPreventDuplicateSign()
    {
        var contract = Contract.Create("HD-SIGN-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 77;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));

        var repo = new FakeContractRepository(contract);
        var otp = new FakeOtpService(validOtp: "654321");
        var notifications = new FakeNotifications();
        var emailService = new FakeEmailService();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new SignContractHandler(
            repo,
            otp,
            new FakeUsersReader(),
            notifications,
            emailService,
            NullLogger<SignContractHandler>.Instance,
            cache);

        var landlordSign = await handler.HandleAsync(new SignContractCommand(77, 201, "hash-xyz", "654321"));
        Assert.True(landlordSign.IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, landlordSign.Value.Status);

        // Landlord cannot sign twice
        var duplicateSign = await handler.HandleAsync(new SignContractCommand(77, 201, "hash-xyz", "654321"));
        Assert.True(duplicateSign.IsFailure);
        Assert.Equal(LeasingErrors.AlreadySignedByParty.Code, duplicateSign.Error.Code);

        // Tenant signs -> Signed
        var tenantSign = await handler.HandleAsync(new SignContractCommand(77, 301, "hash-xyz", "654321"));
        Assert.True(tenantSign.IsSuccess);
        Assert.Equal(ContractStatus.Signed, tenantSign.Value.Status);
        Assert.Equal(2, notifications.Published.Count);
        Assert.Equal(2, emailService.SignedEmailsSent);
    }

    [Fact]
    public async Task GetContractDocumentHandler_ShouldEnforceAuthorizationAndRequireUploadedFile()
    {
        var contract = Contract.Create("HD-DOC-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 88;
        var repo = new FakeContractRepository(contract);
        var storage = new FakeContractStorage();
        var handler = new GetContractDocumentHandler(repo, storage, NullLogger<GetContractDocumentHandler>.Instance);

        // Unauthorized user
        var forbidden = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 999));
        Assert.True(forbidden.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, forbidden.Error.Code);

        // Missing file
        var missingFile = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 301));
        Assert.True(missingFile.IsFailure);
        Assert.Equal("Leasing.DocumentNotUploadedYet", missingFile.Error.Code);

        // Valid presigned URL for tenant
        contract.ContractFileUrl = "contracts/88/v1/HD-DOC-01.pdf";
        var ok = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 301));
        Assert.True(ok.IsSuccess);
        Assert.Contains("contracts/88/v1/HD-DOC-01.pdf", ok.Value.DownloadUrl);
    }

    // --- Fakes ---

    private sealed class FakeContractRepository : IContractRepository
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

    private sealed class FakeRoomReader(RoomListingSnapshot? room) : IRoomListingReader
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

    private sealed class FakeRoomLock : IRoomOperationLock
    {
        public Task<IAsyncDisposable> AcquireAsync(long roomId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IAsyncDisposable>(new NoopDisposable());

        private sealed class NoopDisposable : IAsyncDisposable
        {
            public ValueTask DisposeAsync() => ValueTask.CompletedTask;
        }
    }

    private sealed class FakeUsersReader : IIdentityUserReader
    {
        private readonly Dictionary<long, IdentityUserInfo> _users = new()
        {
            [201] = new IdentityUserInfo(201, "Chủ nhà A", "landlord@test.vn", "0901000001", "Landlord"),
            [301] = new IdentityUserInfo(301, "Người thuê B", "tenant@test.vn", "0902000002", "Tenant")
        };

        public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_users.TryGetValue(userId, out var u) ? u : null);

        public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<IdentityUserInfo>>(_users.Values.Where(u => u.Role == "Tenant").ToList());
    }

    private sealed class FakeContractStorage : IContractDocumentStorage
    {
        public List<string> UploadedKeys { get; } = [];

        public Task<string> UploadAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken = default)
        {
            UploadedKeys.Add(objectKey);
            return Task.FromResult(objectKey);
        }

        public Task<string> GetPresignedDownloadUrlAsync(string objectKey, TimeSpan expiry, CancellationToken cancellationToken = default) =>
            Task.FromResult($"https://r2.test/{objectKey}?expires={(int)expiry.TotalSeconds}");

        public Task<Stream?> OpenReadStreamAsync(string objectKey, CancellationToken cancellationToken = default) =>
            Task.FromResult<Stream?>(null);
    }

    private sealed class FakeNotifications : INotificationPublisher
    {
        public List<(long UserId, string Title, string Type)> Published { get; } = [];

        public Task PublishAsync(long userId, string title, string content, string type, string? referenceType = null, long? referenceId = null, CancellationToken cancellationToken = default)
        {
            Published.Add((userId, title, type));
            return Task.CompletedTask;
        }
    }

    private sealed class FakeOtpService(string validOtp) : IIdentityOtpService
    {
        public Task<string> GenerateSignatureOtpAsync(long userId, long contractId, CancellationToken cancellationToken = default) =>
            Task.FromResult(validOtp);

        public Task<bool> VerifySignatureOtpAsync(long userId, long contractId, string otp, CancellationToken cancellationToken = default) =>
            Task.FromResult(string.Equals(otp, validOtp, StringComparison.Ordinal));
    }

    private sealed class FakeEmailService : ILeasingEmailService
    {
        public int SignedEmailsSent { get; private set; }

        public Task SendSignatureOtpEmailAsync(string toEmail, string recipientName, string contractCode, string otp, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;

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
}
