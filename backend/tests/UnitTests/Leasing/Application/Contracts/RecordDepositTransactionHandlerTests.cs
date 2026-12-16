using HomeMatch.Modules.Leasing.Application.Commands.RecordDepositTransaction;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class RecordDepositTransactionHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private static Contract CreateActiveContract()
    {
        var contract = Contract.Create("HD-DEP-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 70;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));
        contract.SignByLandlord("hash", DateTimeOffset.UtcNow);
        contract.SignByTenant("hash", DateTimeOffset.UtcNow);
        contract.Activate(Start);
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFoundOrForbidden_ShouldFailAppropriately()
    {
        var missingHandler = new RecordDepositTransactionHandler(new FakeContractRepository(), NullLogger<RecordDepositTransactionHandler>.Instance);
        var notFound = await missingHandler.HandleAsync(new RecordDepositTransactionCommand(999, 201, DepositTransactionType.Received, 4_500_000));
        Assert.Equal(LeasingErrors.NotFound.Code, notFound.Error.Code);

        var forbiddenHandler = new RecordDepositTransactionHandler(new FakeContractRepository(CreateActiveContract()), NullLogger<RecordDepositTransactionHandler>.Instance);
        var forbidden = await forbiddenHandler.HandleAsync(new RecordDepositTransactionCommand(70, 301, DepositTransactionType.Received, 4_500_000));
        Assert.Equal(LeasingErrors.Forbidden.Code, forbidden.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValidReceiveAndDeduct_ShouldUpdateBalanceAndRejectOverDeduction()
    {
        var contract = CreateActiveContract();
        var handler = new RecordDepositTransactionHandler(new FakeContractRepository(contract), NullLogger<RecordDepositTransactionHandler>.Instance);

        var received = await handler.HandleAsync(new RecordDepositTransactionCommand(70, 201, DepositTransactionType.Received, 4_500_000, "Nhận tiền cọc"));
        Assert.True(received.IsSuccess);
        Assert.Equal(DepositTransactionType.Received, received.Value.TransactionType);
        Assert.Equal(4_500_000, contract.GetCurrentDepositBalance());

        var deducted = await handler.HandleAsync(new RecordDepositTransactionCommand(70, 201, DepositTransactionType.Deducted, 1_000_000, "Sửa bóng đèn"));
        Assert.True(deducted.IsSuccess);
        Assert.Equal(3_500_000, contract.GetCurrentDepositBalance());

        var overDeducted = await handler.HandleAsync(new RecordDepositTransactionCommand(70, 201, DepositTransactionType.Refunded, 4_000_000, "Hoàn vượt số dư"));
        Assert.True(overDeducted.IsFailure);
        Assert.Equal(LeasingErrors.InsufficientDepositBalance.Code, overDeducted.Error.Code);
    }
}
