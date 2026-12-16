using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Rooms.UpdateRoom;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Rooms;

[Trait("Category", "Unit")]
public class UpdateRoomHandlerTests
{
    private static Room CreateSeedRoom(long id = 101, string number = "P.101") => new()
    {
        Id = id,
        PropertyId = 1,
        RoomNumber = number,
        Floor = 1,
        AreaSqm = 25m,
        RoomType = "STUDIO",
        MaxOccupants = 2,
        Status = "AVAILABLE",
        AvailableFrom = new DateOnly(2026, 12, 1)
    };

    [Fact]
    public async Task HandleAsync_WhenRoomNotFound_ShouldReturnRoomNotFound()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var handler = new UpdateRoomHandler(propRepo, new FakeRoomRepo(), new FakeCatalogReader(), new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdateRoomCommand(
            201, 1, 999, "P.102", null, null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.RoomNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomEditLocked_ShouldReturnRoomEditLocked()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(CreateSeedRoom());
        var editReader = new FakeRoomListingEditReader();
        editReader.BlockedRoomIds.Add(101);
        var handler = new UpdateRoomHandler(propRepo, roomRepo, new FakeCatalogReader(), editReader);

        var result = await handler.HandleAsync(new UpdateRoomCommand(
            201, 1, 101, "P.102", null, null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.RoomEditLocked.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenChangingToDuplicateRoomNumber_ShouldReturnDuplicateRoomNumber()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(CreateSeedRoom(101, "P.101"), CreateSeedRoom(102, "P.102"));
        var handler = new UpdateRoomHandler(propRepo, roomRepo, new FakeCatalogReader(), new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdateRoomCommand(
            201, 1, 101, "P.102", null, null, null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.DuplicateRoomNumber.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValidAndAmenitiesChanged_ShouldUpdateRoomAndReplaceAmenities()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(CreateSeedRoom(101, "P.101"));
        roomRepo.AmenityIdsByRoom[101] = [1, 2];
        var handler = new UpdateRoomHandler(propRepo, roomRepo, new FakeCatalogReader(), new FakeRoomListingEditReader());

        var result = await handler.HandleAsync(new UpdateRoomCommand(
            201, 1, 101, "P.101A", 3, 32m, "private_room", 3, null, [2, 4]));

        Assert.True(result.IsSuccess);
        Assert.Equal("P.101A", result.Value.RoomNumber);
        Assert.Equal(3, result.Value.Floor);
        Assert.Equal(32m, result.Value.AreaSqm);
        Assert.Equal("PRIVATE_ROOM", result.Value.RoomType);
        Assert.Equal([2L, 4L], result.Value.AmenityIds);
        Assert.Single(roomRepo.ReplacedAmenitiesCalls);
    }
}
