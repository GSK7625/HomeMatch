using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Properties.UpdateProperty;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Properties;

[Trait("Category", "Unit")]
public class UpdatePropertyHandlerTests
{
    private static Property CreateSeedProperty(long id = 1, long landlordId = 201) => new()
    {
        Id = id,
        LandlordId = landlordId,
        Name = "Nhà trọ Cũ",
        ProvinceCode = "01",
        WardCode = "00001",
        AddressDetail = "Số 1 Hàng Trống",
        PropertyType = "BOARDING_HOUSE",
        Latitude = 21.028500m,
        Longitude = 105.854200m
    };

    [Fact]
    public async Task HandleAsync_WhenPropertyNotOwned_ShouldReturnPropertyNotFound()
    {
        var repo = new FakePropertyRepo(CreateSeedProperty());
        var handler = new UpdatePropertyHandler(repo, new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdatePropertyCommand(
            LandlordId: 999, PropertyId: 1, Name: "Tên mới", null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.PropertyNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenAnyRoomEditBlocked_ShouldReturnPropertyEditLocked()
    {
        var repo = new FakePropertyRepo(CreateSeedProperty());
        repo.RoomIdsByProperty[1] = [101, 102];
        var editReader = new FakeRoomListingEditReader();
        editReader.BlockedRoomIds.Add(102);

        var handler = new UpdatePropertyHandler(repo, editReader);

        var result = await handler.HandleAsync(new UpdatePropertyCommand(
            LandlordId: 201, PropertyId: 1, Name: "Tên mới", null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.PropertyEditLocked.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenAddressChangedWithoutCoordinates_ShouldReturnInvalidCoordinates()
    {
        var repo = new FakePropertyRepo(CreateSeedProperty());
        var handler = new UpdatePropertyHandler(repo, new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdatePropertyCommand(
            LandlordId: 201, PropertyId: 1, Name: null, ProvinceCode: null, WardCode: null,
            AddressDetail: "Số 99 Phố Huế", PropertyType: null, Latitude: null, Longitude: null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidCoordinates.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenOnlyNameChangedWithoutCoordinates_ShouldSucceedAndPreserveCoordinates()
    {
        var prop = CreateSeedProperty();
        var repo = new FakePropertyRepo(prop);
        var handler = new UpdatePropertyHandler(repo, new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdatePropertyCommand(
            LandlordId: 201, PropertyId: 1, Name: "  Nhà trọ Mới  ", null, null, null, "APARTMENT"));

        Assert.True(result.IsSuccess);
        Assert.Equal("Nhà trọ Mới", result.Value.Name);
        Assert.Equal("APARTMENT", result.Value.PropertyType);
        Assert.Equal(21.028500m, result.Value.Latitude);
        Assert.Equal(105.854200m, result.Value.Longitude);
    }

    [Fact]
    public async Task HandleAsync_WhenAddressChangedWithValidCoordinates_ShouldUpdateAndRoundCoordinates()
    {
        var prop = CreateSeedProperty();
        var repo = new FakePropertyRepo(prop);
        var handler = new UpdatePropertyHandler(repo, new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdatePropertyCommand(
            LandlordId: 201, PropertyId: 1, Name: null, ProvinceCode: "01", WardCode: "00002",
            AddressDetail: "Số 10 Cầu Giấy", PropertyType: null, Latitude: 21.0333339m, Longitude: 105.7999991m));

        Assert.True(result.IsSuccess);
        Assert.Equal("00002", result.Value.WardCode);
        Assert.Equal("Số 10 Cầu Giấy", result.Value.AddressDetail);
        Assert.Equal(21.033334m, result.Value.Latitude);
        Assert.Equal(105.799999m, result.Value.Longitude);
    }
}
