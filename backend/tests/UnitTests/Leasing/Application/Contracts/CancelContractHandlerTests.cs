using HomeMatch.Modules.Leasing.Application.Commands.CancelContract;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class CancelContractHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        var handler = new CancelContractHandler(new FakeContractRepository(), NullLogger<CancelContractHandler>.Instance);

        var result = await handler.HandleAsync(new CancelContractCommand(999, 201, "Hủy nháp"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorNotLandlord_ShouldReturnForbidden()
    {
        var contract = Contract.Create("HD-CAN-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 40;
        var handler = new CancelContractHandler(new FakeContractRepository(contract), NullLogger<CancelContractHandler>.Instance);

        var result = await handler.HandleAsync(new CancelContractCommand(40, 301, "Tenant không được hủy"));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenLandlordCancelsDraft_ShouldTransitionToCancelled()
    {
        var contract = Contract.Create("HD-CAN-02", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 41;
        var handler = new CancelContractHandler(new FakeContractRepository(contract), NullLogger<CancelContractHandler>.Instance);

        var result = await handler.HandleAsync(new CancelContractCommand(41, 201, "Thay đổi thỏa thuận"));

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.Cancelled, result.Value.Status);
    }
}
