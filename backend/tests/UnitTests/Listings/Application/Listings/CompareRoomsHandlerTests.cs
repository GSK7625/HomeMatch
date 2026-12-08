using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.CompareRooms;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class CompareRoomsHandlerTests
{
    private static Listing CreatePublishedListing(long id, long roomId, long price = 4_000_000) => new()
    {
        Id = id,
        RoomId = roomId,
        LandlordId = 201,
        Title = $"Phòng #{roomId}",
        Slug = $"phong-{roomId}",
        Description = "Mô tả",
        Price = price,
        DepositAmount = price,
        MinLeaseMonths = 6,
        Status = "PUBLISHED",
        PublishedAt = DateTimeOffset.UtcNow.AddDays(-1),
        ExpiresAt = DateTimeOffset.UtcNow.AddDays(30)
    };

    [Fact]
    public async Task CompareRooms_ShouldEnforceMaxThreeUniquePositiveIdsAndFilterUnavailableRooms()
    {
        var listingRepo = new FakeListingRepository
        {
            PublicByRoom =
            [
                CreatePublishedListing(1, 101, 3_500_000),
                CreatePublishedListing(2, 102, 4_500_000),
                CreatePublishedListing(3, 103, 5_500_000)
            ]
        };
        var roomReader = new FakeRoomListingReader();
        roomReader.RoomStatuses[101] = "AVAILABLE";
        roomReader.RoomStatuses[102] = "RENTED"; // should be skipped
        roomReader.RoomStatuses[103] = "AVAILABLE";

        var handler = new CompareRoomsHandler(listingRepo, roomReader);

        // > 3 rooms fails
        var tooMany = await handler.HandleAsync(new CompareRoomsQuery([101, 102, 103, 104]));
        Assert.Equal(ListingsErrors.InvalidComparison.Code, tooMany.Error.Code);

        // Duplicate roomIds fail
        var dup = await handler.HandleAsync(new CompareRoomsQuery([101, 101]));
        Assert.Equal(ListingsErrors.InvalidComparison.Code, dup.Error.Code);

        // Valid request returns available rooms in requested order
        var ok = await handler.HandleAsync(new CompareRoomsQuery([103, 102, 101]));
        Assert.True(ok.IsSuccess);
        Assert.Equal(2, ok.Value.Count);
        Assert.Equal(103, ok.Value[0].Room.RoomId);
        Assert.Equal(101, ok.Value[1].Room.RoomId);
    }
}
