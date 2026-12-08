using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class CreateListingHandlerTests
{
    [Theory]
    [InlineData(0, "Tiêu đề hợp lệ", 3_500_000)]
    [InlineData(101, "   ", 3_500_000)]
    [InlineData(101, "Tiêu đề hợp lệ", 0)]
    public async Task HandleAsync_WhenInvalidInput_ShouldReturnInvalidInput(long roomId, string title, long price)
    {
        var handler = new CreateListingHandler(new FakeListingRepository(), new FakeRoomListingReader());

        var result = await handler.HandleAsync(new CreateListingCommand(
            201, roomId, title, "Mô tả phòng đầy đủ", price, 3_500_000, 6, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidInput.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomNotFound_ShouldReturnRoomNotFound()
    {
        var handler = new CreateListingHandler(new FakeListingRepository(), new FakeRoomListingReader());

        var result = await handler.HandleAsync(new CreateListingCommand(
            201, 999, "Phòng đẹp Cầu Giấy", "Mô tả chi tiết", 4_000_000, 4_000_000, 6, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.RoomNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomBelongsToAnotherLandlord_ShouldReturnRoomNotFound()
    {
        var rooms = new FakeRoomListingReader();
        rooms.RoomSnapshots[101] = new RoomListingSnapshot(101, 1, 888, "AVAILABLE", "01", "001", "Số 1", 21.0m, 105.8m);
        var handler = new CreateListingHandler(new FakeListingRepository(), rooms);

        var result = await handler.HandleAsync(new CreateListingCommand(
            201, 101, "Phòng đẹp Cầu Giấy", "Mô tả chi tiết", 4_000_000, 4_000_000, 6, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.RoomNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenRoomAlreadyHasListing_ShouldReturnRoomAlreadyListed()
    {
        var repo = new FakeListingRepository { RoomHasListing = true };
        var rooms = new FakeRoomListingReader();
        rooms.RoomSnapshots[101] = new RoomListingSnapshot(101, 1, 201, "AVAILABLE", "01", "001", "Số 1", 21.0m, 105.8m);
        var handler = new CreateListingHandler(repo, rooms);

        var result = await handler.HandleAsync(new CreateListingCommand(
            201, 101, "Phòng đẹp Cầu Giấy", "Mô tả chi tiết", 4_000_000, 4_000_000, 6, null));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.RoomAlreadyListed.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValidWithRoomCoordinates_ShouldCreateDraftListingAndSyncCoordinates()
    {
        var repo = new FakeListingRepository();
        var rooms = new FakeRoomListingReader();
        rooms.RoomSnapshots[101] = new RoomListingSnapshot(101, 1, 201, "AVAILABLE", "01", "001", "Số 1", 21.0285m, 105.8542m);
        var handler = new CreateListingHandler(repo, rooms);

        var result = await handler.HandleAsync(new CreateListingCommand(
            201, 101, "  Phòng Studio Hoàn Kiếm  ", "  Đầy đủ nội thất  ", 5_000_000, 5_000_000, 6, "  Không nuôi thú cưng  "));

        Assert.True(result.IsSuccess);
        Assert.Equal("DRAFT", result.Value.Status);
        Assert.Equal("Phòng Studio Hoàn Kiếm", result.Value.Title);
        Assert.Equal("Đầy đủ nội thất", result.Value.Description);
        Assert.Equal("Không nuôi thú cưng", result.Value.HouseRules);
        Assert.StartsWith("phong-studio-hoan-kiem-", result.Value.Slug);
        Assert.Equal(21.0285, result.Value.Latitude);
        Assert.Equal(105.8542, result.Value.Longitude);
        Assert.Single(repo.AddedListings);
        Assert.Single(repo.SetCoordinatesCalls);
    }
}
