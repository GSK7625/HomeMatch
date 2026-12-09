using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Rooms.CreateRoom;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Rooms;

[Trait("Category", "Unit")]
public class CreateRoomHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenPropertyNotOwned_ShouldReturnPropertyNotFound()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var handler = new CreateRoomHandler(propRepo, new FakeRoomRepo(), new FakeCatalogReader());

        var result = await handler.HandleAsync(new CreateRoomCommand(
            999, 1, "P.101", 1, 25m, "STUDIO", 2, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.PropertyNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomTypeNotActiveInCatalog_ShouldReturnInvalidRoom()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var handler = new CreateRoomHandler(propRepo, new FakeRoomRepo(), new FakeCatalogReader());

        var result = await handler.HandleAsync(new CreateRoomCommand(
            201, 1, "P.101", 1, 25m, "PENTHOUSE", 2, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidRoom.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomNumberAlreadyExists_ShouldReturnDuplicateRoomNumber()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(new Room { Id = 10, PropertyId = 1, RoomNumber = "P.101" });
        var handler = new CreateRoomHandler(propRepo, roomRepo, new FakeCatalogReader());

        var result = await handler.HandleAsync(new CreateRoomCommand(
            201, 1, "P.101", 1, 25m, "STUDIO", 2, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.DuplicateRoomNumber.Code, result.Error.Code);
    }

    [Theory]
    [InlineData(new long[] { 0, 1 }, true)]
    [InlineData(new long[] { 1, 1 }, true)]
    [InlineData(new long[] { 1, 99 }, false)]
    public async Task HandleAsync_WhenAmenitiesInvalid_ShouldReturnInvalidAmenities(long[] amenityIds, bool amenitiesExist)
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo { AmenitiesExistResult = amenitiesExist };
        var handler = new CreateRoomHandler(propRepo, roomRepo, new FakeCatalogReader());

        var result = await handler.HandleAsync(new CreateRoomCommand(
            201, 1, "P.102", 1, 25m, "STUDIO", 2, null, amenityIds));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.InvalidAmenities.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValidWithAmenities_ShouldCreateAvailableRoomAndAssignAmenities()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo();
        var handler = new CreateRoomHandler(propRepo, roomRepo, new FakeCatalogReader());
        var availableFrom = new DateOnly(2027, 1, 1);

        var result = await handler.HandleAsync(new CreateRoomCommand(
            201, 1, "  P.201 ", 2, 28.5m, "studio", 2, availableFrom, [1, 3]));

        Assert.True(result.IsSuccess);
        Assert.Equal("P.201", result.Value.RoomNumber);
        Assert.Equal("STUDIO", result.Value.RoomType);
        Assert.Equal("AVAILABLE", result.Value.Status);
        Assert.Equal(availableFrom, result.Value.AvailableFrom);
        Assert.Equal([1L, 3L], result.Value.AmenityIds);
        Assert.Single(roomRepo.Rooms);
        Assert.Single(roomRepo.ReplacedAmenitiesCalls);
    }
}
