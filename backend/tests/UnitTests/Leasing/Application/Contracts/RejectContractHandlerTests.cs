using HomeMatch.Modules.Leasing.Application.Commands.RejectContract;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class RejectContractHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private static Contract CreatePendingContract()
    {
        var contract = Contract.Create("HD-REJ-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 30;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        var handler = new RejectContractHandler(new FakeContractRepository(), NullLogger<RejectContractHandler>.Instance);

        var result = await handler.HandleAsync(new RejectContractCommand(999, 301, "Không phù hợp"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorIsOutsider_ShouldReturnForbidden()
    {
        var handler = new RejectContractHandler(new FakeContractRepository(CreatePendingContract()), NullLogger<RejectContractHandler>.Instance);

        var result = await handler.HandleAsync(new RejectContractCommand(30, 999, "Không phù hợp"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, result.Error.Code);
    }

    [Theory]
    [InlineData(301)]
    [InlineData(201)]
    public async Task HandleAsync_WhenTenantOrLandlordRejectsPending_ShouldTransitionToRejected(long actorId)
    {
        var contract = CreatePendingContract();
        var handler = new RejectContractHandler(new FakeContractRepository(contract), NullLogger<RejectContractHandler>.Instance);

        var result = await handler.HandleAsync(new RejectContractCommand(30, actorId, "Điều khoản chưa rõ"));

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.Rejected, result.Value.Status);
    }
}
