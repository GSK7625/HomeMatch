using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;

namespace HomeMatch.UnitTests.Leasing.Domain;

[Trait("Category", "Unit")]
public class ContractTests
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
}
