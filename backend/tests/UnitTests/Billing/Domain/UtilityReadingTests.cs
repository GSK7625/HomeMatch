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
}
