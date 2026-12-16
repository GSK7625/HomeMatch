using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Properties.CreateProperty;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Properties;

[Trait("Category", "Unit")]
public class CreatePropertyHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenValid_ShouldCreateTrimmedPropertyWithRoundedCoordinates()
    {
        var repo = new FakePropertyRepo();
        var handler = new CreatePropertyHandler(repo);

        var result = await handler.HandleAsync(new CreatePropertyCommand(
            LandlordId: 201,
            Name: "  Nhà trọ Hoa Mai  ",
            ProvinceCode: " 01 ",
            WardCode: " 00001 ",
            AddressDetail: "  Số 12 ngõ 5 Hàng Trống  ",
            PropertyType: "BOARDING_HOUSE",
            Latitude: 21.0285129m,
            Longitude: 105.8542124m));

        Assert.True(result.IsSuccess);
        Assert.Equal("Nhà trọ Hoa Mai", result.Value.Name);
        Assert.Equal("01", result.Value.ProvinceCode);
        Assert.Equal("00001", result.Value.WardCode);
        Assert.Equal("Số 12 ngõ 5 Hàng Trống", result.Value.AddressDetail);
        Assert.Equal(21.028513m, result.Value.Latitude);
        Assert.Equal(105.854212m, result.Value.Longitude);
        Assert.Single(repo.Properties);
    }

    [Theory]
    [InlineData("", "BOARDING_HOUSE")]
    [InlineData("Nhà trọ A", "UNKNOWN_TYPE")]
    public async Task HandleAsync_WhenPropertyInputInvalid_ShouldReturnInvalidProperty(string name, string propertyType)
    {
        var repo = new FakePropertyRepo();
        var handler = new CreatePropertyHandler(repo);

        var result = await handler.HandleAsync(new CreatePropertyCommand(
            201, name, "01", "00001", "Số 1", propertyType, 21.0m, 105.8m));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidProperty.Code, result.Error.Code);
        Assert.Empty(repo.Properties);
    }

    [Theory]
    [InlineData(null, 105.8)]
    [InlineData(21.0, null)]
    [InlineData(95.0, 105.8)]
    [InlineData(21.0, 185.0)]
    public async Task HandleAsync_WhenCoordinatesMissingOrOutOfRange_ShouldReturnInvalidCoordinates(double? lat, double? lng)
    {
        var repo = new FakePropertyRepo();
        var handler = new CreatePropertyHandler(repo);

        var result = await handler.HandleAsync(new CreatePropertyCommand(
            201, "Nhà trọ A", "01", "00001", "Số 1", "BOARDING_HOUSE",
            lat.HasValue ? (decimal)lat.Value : null,
            lng.HasValue ? (decimal)lng.Value : null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidCoordinates.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenAddressNotFound_ShouldReturnInvalidAddress()
    {
        var repo = new FakePropertyRepo { FullAddressResult = null };
        var handler = new CreatePropertyHandler(repo);

        var result = await handler.HandleAsync(new CreatePropertyCommand(
            201, "Nhà trọ A", "01", "99999", "Số 1", "APARTMENT", 21.0m, 105.8m));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidAddress.Code, result.Error.Code);
        Assert.Empty(repo.Properties);
    }
}
