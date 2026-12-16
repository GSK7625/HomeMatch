using HomeMatch.Modules.Leasing.Application.Commands.ConfirmHandover;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class ConfirmHandoverHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 6, 30);

    private static Contract CreateExpiredPendingHandoverContract()
    {
        var contract = Contract.Create("HD-HO-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 60;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));
        contract.SignByLandlord("hash", DateTimeOffset.UtcNow);
        contract.SignByTenant("hash", DateTimeOffset.UtcNow);
        contract.Activate(Start);
        contract.MarkExpiredPendingHandover(End.AddDays(1));
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        var handler = new ConfirmHandoverHandler(new FakeContractRepository(), NullLogger<ConfirmHandoverHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmHandoverCommand(999, 201, End));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorNotLandlord_ShouldReturnOnlyLandlordCanConfirmHandover()
    {
        var handler = new ConfirmHandoverHandler(
            new FakeContractRepository(CreateExpiredPendingHandoverContract()),
            NullLogger<ConfirmHandoverHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmHandoverCommand(60, 301, End));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.OnlyLandlordCanConfirmHandover.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenExpiredPendingHandover_ShouldConfirmAndComplete()
    {
        var contract = CreateExpiredPendingHandoverContract();
        var handler = new ConfirmHandoverHandler(new FakeContractRepository(contract), NullLogger<ConfirmHandoverHandler>.Instance);
        var actualEnd = new DateOnly(2026, 7, 1);

        var result = await handler.HandleAsync(new ConfirmHandoverCommand(60, 201, actualEnd));

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.Completed, result.Value.Status);
        Assert.Equal(201, result.Value.HandoverConfirmedBy);
        Assert.NotNull(result.Value.HandoverConfirmedAt);
        Assert.Equal(actualEnd, result.Value.ActualOccupancyEndDate);
    }
}
