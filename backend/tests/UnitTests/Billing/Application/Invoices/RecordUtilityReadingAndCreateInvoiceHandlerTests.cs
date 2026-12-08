using HomeMatch.Modules.Billing.Application.Commands.CreateInvoice;
using HomeMatch.Modules.Billing.Application.Commands.RecordUtilityReading;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Leasing;
using HomeMatch.UnitTests.Billing.Fakes;

namespace HomeMatch.UnitTests.Billing.Application.Invoices;

[Trait("Category", "Unit")]
public class RecordUtilityReadingAndCreateInvoiceHandlerTests
{
    [Fact]
    public async Task RecordUtilityReading_And_CreateInvoice_ShouldCalculateConsumptionAndTotalAmountCorrectly()
    {
        // Arrange
        var readingRepo = new FakeUtilityReadingRepository();
        var invoiceRepo = new FakeInvoiceRepository();
        var contractReader = new FakeLeasingContractReader();
        var roomReader = new FakeBillingRoomListingReader();

        var today = BusinessDate.Today();
        var startOfMonth = new DateOnly(today.Year, today.Month, 1);
        var endOfMonth = new DateOnly(today.Year, today.Month, DateTime.DaysInMonth(today.Year, today.Month));

        contractReader.Contracts.Add(new LeasingContractInfo(
            Id: 10,
            ContractCode: "HD-2026-010",
            RoomId: 101,
            TenantId: 301,
            LandlordId: 2,
            StartDate: startOfMonth,
            EndDate: endOfMonth,
            MonthlyRent: 5_000_000,
            DepositAmount: 5_000_000,
            BillingDueDay: 5,
            Status: "ACTIVE"));

        roomReader.Tariffs.AddRange(
        [
            new RoomListingTariffSnapshot(1, "ELECTRICITY", "PER_KWH", 3_800),
            new RoomListingTariffSnapshot(2, "WATER", "PER_M3", 25_000),
            new RoomListingTariffSnapshot(3, "INTERNET", "FIXED_PER_MONTH", 100_000),
            new RoomListingTariffSnapshot(4, "SERVICE", "FIXED_PER_MONTH", 150_000)
        ]);

        var recordHandler = new RecordUtilityReadingHandler(readingRepo, invoiceRepo, contractReader, roomReader);
        var createInvoiceHandler = new CreateInvoiceHandler(invoiceRepo, contractReader, roomReader, readingRepo);

        // Act 1: Ghi chỉ số điện nước (Điện: 120 -> 220 = 100 kWh; Nước: 40 -> 48 = 8 m3)
        var recordCmd = new RecordUtilityReadingCommand(
            ContractId: 10,
            BillingMonth: today.Month,
            BillingYear: today.Year,
            ElectricityOld: 120,
            ElectricityNew: 220,
            WaterOld: 40,
            WaterNew: 48,
            ElectricityUnitPriceOverride: null,
            WaterUnitPriceOverride: null,
            ServiceCostOverride: null,
            ReadingDate: today,
            RequestUserId: 2,
            IsAdmin: false);

        var readingRes = await recordHandler.HandleAsync(recordCmd);

        // Assert 1: Kiểm tra lượng tiêu thụ và tiền điện nước
        Assert.True(readingRes.IsSuccess);
        Assert.Equal(100, readingRes.Value.ElectricityUsage);
        Assert.Equal(380_000, readingRes.Value.ElectricityCost);
        Assert.Equal(8, readingRes.Value.WaterUsage);
        Assert.Equal(200_000, readingRes.Value.WaterCost);
        Assert.Equal(250_000, readingRes.Value.ServiceCost);

        // Act 2: Phát hành hóa đơn cho kỳ đó
        var createInvCmd = new CreateInvoiceCommand(
            ContractId: 10,
            BillingMonth: today.Month,
            BillingYear: today.Year,
            RequestUserId: 2,
            IsAdmin: false);

        var invoiceRes = await createInvoiceHandler.HandleAsync(createInvCmd);

        // Assert 2: Hóa đơn tự động cộng tiền thuê + tiền điện + tiền nước + phí dịch vụ
        Assert.True(invoiceRes.IsSuccess);
        Assert.Equal(5_000_000, invoiceRes.Value.RentAmount);
        Assert.Equal(380_000, invoiceRes.Value.ElectricityAmount);
        Assert.Equal(200_000, invoiceRes.Value.WaterAmount);
        Assert.Equal(250_000, invoiceRes.Value.ServiceAmount);
        Assert.Equal(5_830_000, invoiceRes.Value.TotalAmount);

        // Act 3: Thử sửa chỉ số khi đã có hóa đơn UNPAID (BR-BIL-13 phải chặn)
        var modifyRes = await recordHandler.HandleAsync(recordCmd with { ElectricityNew = 250 });
        Assert.True(modifyRes.IsFailure);
        Assert.Equal("Billing.CannotModifyReadingWithActiveInvoice", modifyRes.Error.Code);
    }

    [Fact]
    public async Task RecordUtilityReading_WhenLandlordDoesNotOwnContract_ShouldReturnForbidden()
    {
        var readingRepo = new FakeUtilityReadingRepository();
        var invoiceRepo = new FakeInvoiceRepository();
        var contractReader = new FakeLeasingContractReader();
        var roomReader = new FakeBillingRoomListingReader();

        contractReader.Contracts.Add(new LeasingContractInfo(
            Id: 10,
            ContractCode: "HD-2026-010",
            RoomId: 101,
            TenantId: 301,
            LandlordId: 2,
            StartDate: new DateOnly(2026, 11, 1),
            EndDate: new DateOnly(2026, 11, 30),
            MonthlyRent: 5_000_000,
            DepositAmount: 5_000_000,
            BillingDueDay: 5,
            Status: "ACTIVE"));

        var recordHandler = new RecordUtilityReadingHandler(readingRepo, invoiceRepo, contractReader, roomReader);

        var res = await recordHandler.HandleAsync(new RecordUtilityReadingCommand(
            ContractId: 10,
            BillingMonth: 11,
            BillingYear: 2026,
            ElectricityOld: 100,
            ElectricityNew: 150,
            WaterOld: 10,
            WaterNew: 15,
            ElectricityUnitPriceOverride: null,
            WaterUnitPriceOverride: null,
            ServiceCostOverride: null,
            ReadingDate: new DateOnly(2026, 11, 20),
            RequestUserId: 999, // Chủ nhà khác cố tình ghi đè (IDOR)
            IsAdmin: false));

        Assert.True(res.IsFailure);
        Assert.Equal("Billing.Forbidden", res.Error.Code);
    }

    [Fact]
    public async Task RecordUtilityReading_WhenContractIsDraftOrPeriodOutOfRange_ShouldFail()
    {
        var readingRepo = new FakeUtilityReadingRepository();
        var invoiceRepo = new FakeInvoiceRepository();
        var contractReader = new FakeLeasingContractReader();
        var roomReader = new FakeBillingRoomListingReader();

        contractReader.Contracts.Add(new LeasingContractInfo(
            Id: 11,
            ContractCode: "HD-DRAFT",
            RoomId: 101,
            TenantId: 301,
            LandlordId: 2,
            StartDate: new DateOnly(2026, 11, 1),
            EndDate: new DateOnly(2026, 11, 30),
            MonthlyRent: 5_000_000,
            DepositAmount: 5_000_000,
            BillingDueDay: 5,
            Status: "DRAFT"));

        var recordHandler = new RecordUtilityReadingHandler(readingRepo, invoiceRepo, contractReader, roomReader);

        var draftRes = await recordHandler.HandleAsync(new RecordUtilityReadingCommand(
            ContractId: 11,
            BillingMonth: 11,
            BillingYear: 2026,
            ElectricityOld: 100,
            ElectricityNew: 150,
            WaterOld: 10,
            WaterNew: 15,
            ElectricityUnitPriceOverride: null,
            WaterUnitPriceOverride: null,
            ServiceCostOverride: null,
            ReadingDate: new DateOnly(2026, 11, 20),
            RequestUserId: 2,
            IsAdmin: false));

        Assert.True(draftRes.IsFailure);
        Assert.Equal("Billing.ContractNotActive", draftRes.Error.Code);
    }
}
