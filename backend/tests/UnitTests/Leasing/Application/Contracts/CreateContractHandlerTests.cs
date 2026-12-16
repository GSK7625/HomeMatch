using System.Text;
using HomeMatch.Modules.Leasing.Application.Commands.CreateContract;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class CreateContractHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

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
}
