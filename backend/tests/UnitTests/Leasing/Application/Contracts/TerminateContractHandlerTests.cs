using HomeMatch.Modules.Leasing.Application.Commands.TerminateContract;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class TerminateContractHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private static Contract CreateActiveContract()
    {
        var contract = Contract.Create("HD-TERM-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 50;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));
        contract.SignByLandlord("hash", DateTimeOffset.UtcNow);
        contract.SignByTenant("hash", DateTimeOffset.UtcNow);
        contract.Activate(Start);
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        var handler = new TerminateContractHandler(new FakeContractRepository(), NullLogger<TerminateContractHandler>.Instance);

        var result = await handler.HandleAsync(new TerminateContractCommand(999, 201, "Chấm dứt"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorNotLandlord_ShouldReturnForbidden()
    {
        var handler = new TerminateContractHandler(new FakeContractRepository(CreateActiveContract()), NullLogger<TerminateContractHandler>.Instance);

        var result = await handler.HandleAsync(new TerminateContractCommand(50, 301, "Chấm dứt"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActiveAndValidReason_ShouldTransitionToTerminated()
    {
        var contract = CreateActiveContract();
        var handler = new TerminateContractHandler(new FakeContractRepository(contract), NullLogger<TerminateContractHandler>.Instance);

        var result = await handler.HandleAsync(new TerminateContractCommand(50, 201, "Hai bên đồng ý thanh lý sớm"));

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.Terminated, result.Value.Status);
    }
}
