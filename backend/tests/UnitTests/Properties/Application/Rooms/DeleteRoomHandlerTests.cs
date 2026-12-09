using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Rooms.DeleteRoom;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Rooms;

[Trait("Category", "Unit")]
public class DeleteRoomHandlerTests
{
    private static DeleteRoomHandler CreateHandler(
        FakePropertyRepo propRepo,
        FakeRoomRepo roomRepo,
        FakeRoomListingEditReader? editReader = null,
        FakeListingDeletionWriter? listingDeletion = null,
        FakeRoomDeletionGuard? deletionGuard = null) =>
        new(
            propRepo,
            roomRepo,
            editReader ?? new FakeRoomListingEditReader(),
            listingDeletion ?? new FakeListingDeletionWriter(),
            deletionGuard ?? new FakeRoomDeletionGuard(),
            new FakeRoomOperationLock());

    [Fact]
    public async Task HandleAsync_WhenRoomAlreadySoftDeleted_ShouldBeIdempotentSuccess()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", DeletedAt = DateTimeOffset.UtcNow.AddDays(-1) };
        var listingDeletion = new FakeListingDeletionWriter();
        var handler = CreateHandler(propRepo, new FakeRoomRepo(room), listingDeletion: listingDeletion);

        var result = await handler.HandleAsync(new DeleteRoomCommand(201, 1, 101));

        Assert.True(result.IsSuccess);
        Assert.Empty(listingDeletion.DeletedCalls);
    }

    [Theory]
    [InlineData("RENTED", false)]
    [InlineData("AVAILABLE", true)]
    public async Task HandleAsync_WhenRoomRentedOrHasReservingContract_ShouldReturnRoomHasContract(string status, bool hasContract)
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", Status = status };
        var guard = new FakeRoomDeletionGuard();
        if (hasContract) guard.ReservingRoomIds.Add(101);
        var handler = CreateHandler(propRepo, new FakeRoomRepo(room), deletionGuard: guard);

        var result = await handler.HandleAsync(new DeleteRoomCommand(201, 1, 101));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.RoomHasContract.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomEditLocked_ShouldReturnRoomEditLocked()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", Status = "AVAILABLE" };
        var editReader = new FakeRoomListingEditReader();
        editReader.BlockedRoomIds.Add(101);
        var handler = CreateHandler(propRepo, new FakeRoomRepo(room), editReader: editReader);

        var result = await handler.HandleAsync(new DeleteRoomCommand(201, 1, 101));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.RoomEditLocked.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValid_ShouldDeleteListingsAndSoftDeleteRoom()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var room = new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101", Status = "AVAILABLE" };
        var listingDeletion = new FakeListingDeletionWriter();
        var handler = CreateHandler(propRepo, new FakeRoomRepo(room), listingDeletion: listingDeletion);

        var result = await handler.HandleAsync(new DeleteRoomCommand(201, 1, 101));

        Assert.True(result.IsSuccess);
        Assert.NotNull(room.DeletionRequestedAt);
        Assert.Equal(room.DeletionRequestedAt, room.DeletedAt);
        Assert.Single(listingDeletion.DeletedCalls);
        Assert.Equal((201L, 101L), (listingDeletion.DeletedCalls[0].LandlordId, listingDeletion.DeletedCalls[0].RoomId));
    }
}
