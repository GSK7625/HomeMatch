using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;

namespace HomeMatch.UnitTests.Leasing.Domain;

[Trait("Category", "Unit")]
public class DepositTransactionTests
{
    [Fact]
    public void Create_WhenContractIdNonPositive_ShouldFailWithInvalidContractId()
    {
        var result = DepositTransaction.Create(0, DepositTransactionType.Received, 1_000_000, null, 201);

        Assert.True(result.IsFailure);
        Assert.Equal("Leasing.InvalidContractId", result.Error.Code);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-500_000)]
    public void Create_WhenAmountNonPositive_ShouldFailWithInvalidDepositTransactionAmount(long amount)
    {
        var result = DepositTransaction.Create(1, DepositTransactionType.Received, amount, null, 201);

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.InvalidDepositTransactionAmount.Code, result.Error.Code);
    }

    [Fact]
    public void Create_WhenTransactionTypeUnknown_ShouldFailWithInvalidDepositTransactionType()
    {
        var result = DepositTransaction.Create(1, "TRANSFER", 1_000_000, null, 201);

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.InvalidDepositTransactionType.Code, result.Error.Code);
    }

    [Fact]
    public void Create_WhenDeductedWithoutReason_ShouldFailWithDeductionReasonRequired()
    {
        var result = DepositTransaction.Create(1, DepositTransactionType.Deducted, 500_000, "   ", 201);

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.DeductionReasonRequired.Code, result.Error.Code);
    }

    [Theory]
    [InlineData(DepositTransactionType.Received, null)]
    [InlineData(DepositTransactionType.Refunded, "Hoàn cọc cuối kỳ")]
    [InlineData(DepositTransactionType.Deducted, "  Hỏng khóa cửa  ")]
    public void Create_WhenValid_ShouldCreateAndTrimReason(string transactionType, string? reason)
    {
        var result = DepositTransaction.Create(10, transactionType, 1_000_000, reason, 201);

        Assert.True(result.IsSuccess);
        Assert.Equal(10, result.Value.ContractId);
        Assert.Equal(transactionType, result.Value.TransactionType);
        Assert.Equal(1_000_000, result.Value.Amount);
        Assert.Equal(reason?.Trim(), result.Value.Reason);
        Assert.Equal(201, result.Value.RecordedBy);
    }
}
