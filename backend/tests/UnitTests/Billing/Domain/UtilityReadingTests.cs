using HomeMatch.Modules.Billing.Domain.Entities;

namespace HomeMatch.UnitTests.Billing.Domain;

[Trait("Category", "Unit")]
public class UtilityReadingTests
{
    [Fact]
    public void UtilityReading_CreateOrUpdate_WhenNewLessThanOld_ShouldReturnFailure()
    {
        var res = UtilityReading.CreateOrUpdate(
            existing: null,
            propertyId: 1,
            roomId: 101,
            contractId: 10,
            landlordId: 2,
            tenantId: 301,
            recordedBy: 2,
            billingMonth: 11,
            billingYear: 2026,
            electricityOld: 200,
            electricityNew: 180,
            electricityUnitPrice: 3800,
            waterOld: 10,
            waterNew: 15,
            waterUnitPrice: 25000,
            serviceCost: 150000,
            readingDate: new DateOnly(2026, 11, 20));

        Assert.True(res.IsFailure);
        Assert.Equal("UtilityReading.ElectricityNewLessThanOld", res.Error.Code);
    }

    [Fact]
    public void UtilityReading_CreateOrUpdate_WhenMultiplicationOverflows_ShouldReturnFailure()
    {
        var res = UtilityReading.CreateOrUpdate(
            existing: null,
            propertyId: 1,
            roomId: 101,
            contractId: 10,
            landlordId: 2,
            tenantId: 301,
            recordedBy: 2,
            billingMonth: 11,
            billingYear: 2026,
            electricityOld: 0,
            electricityNew: 1_000_000,
            electricityUnitPrice: long.MaxValue / 10,
            waterOld: 0,
            waterNew: 10,
            waterUnitPrice: 25_000,
            serviceCost: 0,
            readingDate: new DateOnly(2026, 11, 20));

        Assert.True(res.IsFailure);
        Assert.Equal("UtilityReading.AmountOverflow", res.Error.Code);
    }

    [Fact]
    public void UtilityReading_CreateOrUpdate_WithZeroAndLargeExactValues_ShouldHaveZeroRoundingError_TC_DATA_01_C()
    {
        var zeroRes = UtilityReading.CreateOrUpdate(
            existing: null,
            propertyId: 1,
            roomId: 101,
            contractId: 10,
            landlordId: 2,
            tenantId: 301,
            recordedBy: 2,
            billingMonth: 11,
            billingYear: 2026,
            electricityOld: 500,
            electricityNew: 500,
            electricityUnitPrice: 3850,
            waterOld: 20,
            waterNew: 20,
            waterUnitPrice: 18500,
            serviceCost: 0,
            readingDate: new DateOnly(2026, 11, 20));

        Assert.True(zeroRes.IsSuccess);
        Assert.Equal(0, zeroRes.Value.ElectricityUsage);
        Assert.Equal(0L, zeroRes.Value.ElectricityCost);
        Assert.Equal(0, zeroRes.Value.WaterUsage);
        Assert.Equal(0L, zeroRes.Value.WaterCost);

        var largeRes = UtilityReading.CreateOrUpdate(
            existing: null,
            propertyId: 1,
            roomId: 101,
            contractId: 10,
            landlordId: 2,
            tenantId: 301,
            recordedBy: 2,
            billingMonth: 11,
            billingYear: 2026,
            electricityOld: 1_000,
            electricityNew: 1_137,
            electricityUnitPrice: 3_857,
            waterOld: 100,
            waterNew: 119,
            waterUnitPrice: 18_533,
            serviceCost: 150_007,
            readingDate: new DateOnly(2026, 11, 20));

        Assert.True(largeRes.IsSuccess);
        Assert.Equal(137, largeRes.Value.ElectricityUsage);
        Assert.Equal(137L * 3_857L, largeRes.Value.ElectricityCost);
        Assert.Equal(19, largeRes.Value.WaterUsage);
        Assert.Equal(19L * 18_533L, largeRes.Value.WaterCost);
        Assert.Equal(150_007L, largeRes.Value.ServiceCost);
    }
}
