using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Rooms.SetRoomStatus;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Rooms;

[Trait("Category", "Unit")]
public class SetRoomStatusHandlerTests
{
    [Fact]
    public async Task SetRoomStatus_WhenChangedToRentedOrSuspended_ShouldHidePublishedListingsAndRejectInvalidStatus()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", Status = "AVAILABLE" };
        var roomRepo = new FakeRoomRepo(room);
        var visibility = new FakeListingVisibilityWriter();
        var handler = new SetRoomStatusHandler(propRepo, roomRepo, visibility);

        // Invalid status
        var invalid = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "MAINTENANCE"));
        Assert.Equal(PropertiesErrors.InvalidRoomStatus.Code, invalid.Error.Code);

        // RENTED hides published listings
        var rented = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "RENTED"));
        Assert.True(rented.IsSuccess);
        Assert.Equal("RENTED", room.Status);
        Assert.Equal([101L], visibility.HiddenRoomIds);

        // AVAILABLE does not hide listings
        visibility.HiddenRoomIds.Clear();
        var avail = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "AVAILABLE"));
        Assert.True(avail.IsSuccess);
        Assert.Empty(visibility.HiddenRoomIds);

        // SUSPENDED hides published listings
        var suspended = await handler.HandleAsync(new SetRoomStatusCommand(201, 1, 101, "SUSPENDED"));
        Assert.True(suspended.IsSuccess);
        Assert.Equal([101L], visibility.HiddenRoomIds);
    }
}
