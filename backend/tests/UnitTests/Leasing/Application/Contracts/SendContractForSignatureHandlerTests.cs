using HomeMatch.Modules.Leasing.Application.Commands.SendContractForSignature;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class SendContractForSignatureHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);
    private static readonly RoomListingSnapshot ValidRoom = new(101, 1, 201, "AVAILABLE", "01", "001", "Số 1");

    private static Contract CreateDraftContract()
    {
        var contract = Contract.Create("HD-SEND-01", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 10;
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        var handler = new SendContractForSignatureHandler(
            new FakeContractRepository(),
            new FakeRoomReader(ValidRoom),
            new FakeRoomLock(),
            new FakeNotifications(),
            NullLogger<SendContractForSignatureHandler>.Instance);

        var result = await handler.HandleAsync(new SendContractForSignatureCommand(999, 201, DateTimeOffset.UtcNow.AddDays(2)));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorNotLandlord_ShouldReturnForbidden()
    {
        var handler = new SendContractForSignatureHandler(
            new FakeContractRepository(CreateDraftContract()),
            new FakeRoomReader(ValidRoom),
            new FakeRoomLock(),
            new FakeNotifications(),
            NullLogger<SendContractForSignatureHandler>.Instance);

        var result = await handler.HandleAsync(new SendContractForSignatureCommand(10, 999, DateTimeOffset.UtcNow.AddDays(2)));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomMissing_ShouldReturnRoomNotFound()
    {
        var handler = new SendContractForSignatureHandler(
            new FakeContractRepository(CreateDraftContract()),
            new FakeRoomReader(null),
            new FakeRoomLock(),
            new FakeNotifications(),
            NullLogger<SendContractForSignatureHandler>.Instance);

        var result = await handler.HandleAsync(new SendContractForSignatureCommand(10, 201, DateTimeOffset.UtcNow.AddDays(2)));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.RoomNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenOverlappingOccupancyExists_ShouldReturnScheduleConflict()
    {
        var repo = new FakeContractRepository(CreateDraftContract()) { HasOverlap = true };
        var handler = new SendContractForSignatureHandler(
            repo,
            new FakeRoomReader(ValidRoom),
            new FakeRoomLock(),
            new FakeNotifications(),
            NullLogger<SendContractForSignatureHandler>.Instance);

        var result = await handler.HandleAsync(new SendContractForSignatureCommand(10, 201, DateTimeOffset.UtcNow.AddDays(2)));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.ScheduleConflict.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValid_ShouldTransitionToPendingSignatureAndNotifyTenant()
    {
        var contract = CreateDraftContract();
        var notifications = new FakeNotifications();
        var handler = new SendContractForSignatureHandler(
            new FakeContractRepository(contract),
            new FakeRoomReader(ValidRoom),
            new FakeRoomLock(),
            notifications,
            NullLogger<SendContractForSignatureHandler>.Instance);

        var result = await handler.HandleAsync(new SendContractForSignatureCommand(10, 201, DateTimeOffset.UtcNow.AddDays(3)));

        Assert.True(result.IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, result.Value.Status);
        Assert.Single(notifications.Published);
        Assert.Equal(301, notifications.Published[0].UserId);
    }
}
