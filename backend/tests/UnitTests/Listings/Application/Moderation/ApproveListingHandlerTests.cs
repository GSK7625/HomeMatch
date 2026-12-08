using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Moderation.ApproveListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Moderation;

[Trait("Category", "Unit")]
public class ApproveListingHandlerTests
{
    private static Listing CreatePendingListing()
    {
        var listing = new Listing
        {
            Id = 10,
            RoomId = 101,
            LandlordId = 201,
            Title = "Phòng trọ chờ duyệt",
            Slug = "phong-tro-cho-duyet-123456",
            Description = "Mô tả",
            Price = 4_000_000,
            DepositAmount = 4_000_000,
            MinLeaseMonths = 6,
            Status = "PENDING_APPROVAL",
            RejectionReason = "Cũ"
        };
        listing.Images.Add(new ListingImage
        {
            Id = 1,
            ListingId = 10,
            ImageUrl = "https://cdn.test/cover.jpg",
            IsPrimary = true
        });
        return listing;
    }

    private static FakeRoomListingReader CreateRoomReader(decimal lat = 21.0285m, decimal lng = 105.8542m)
    {
        var reader = new FakeRoomListingReader();
        reader.RoomSnapshots[101] = new RoomListingSnapshot(101, 1, 201, "AVAILABLE", "01", "001", "Số 1", lat, lng);
        return reader;
    }

    [Fact]
    public async Task HandleAsync_WhenAdminIdInvalid_ShouldReturnInvalidReview()
    {
        var handler = new ApproveListingHandler(new FakeListingRepository(), CreateRoomReader());

        var result = await handler.HandleAsync(new ApproveListingCommand(0, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidReview.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenListingNotFound_ShouldReturnListingNotFound()
    {
        var handler = new ApproveListingHandler(new FakeListingRepository(), CreateRoomReader());

        var result = await handler.HandleAsync(new ApproveListingCommand(1, 999));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenListingNotPendingApproval_ShouldReturnInvalidStatus()
    {
        var listing = CreatePendingListing();
        listing.Status = "DRAFT";
        var handler = new ApproveListingHandler(new FakeListingRepository(listing), CreateRoomReader());

        var result = await handler.HandleAsync(new ApproveListingCommand(1, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidStatus.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenCoordinatesDoNotMatchRoom_ShouldReturnCoordinatesOutOfDate()
    {
        var listing = CreatePendingListing();
        var repo = new FakeListingRepository(listing);
        repo.Coords[10] = new ListingCoordinates(105.7000, 21.0000);
        var handler = new ApproveListingHandler(repo, CreateRoomReader(21.0285m, 105.8542m));

        var result = await handler.HandleAsync(new ApproveListingCommand(1, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.CoordinatesOutOfDate.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValid_ShouldPublishWith30DayExpiryAndClearRejectionReason()
    {
        var listing = CreatePendingListing();
        var repo = new FakeListingRepository(listing);
        repo.Coords[10] = new ListingCoordinates(105.8542, 21.0285);
        var handler = new ApproveListingHandler(repo, CreateRoomReader(21.0285m, 105.8542m));

        var result = await handler.HandleAsync(new ApproveListingCommand(AdminId: 5, ListingId: 10));

        Assert.True(result.IsSuccess);
        Assert.Equal("PUBLISHED", result.Value.Status);
        Assert.Equal(5, listing.ReviewedBy);
        Assert.Null(listing.RejectionReason);
        Assert.NotNull(listing.PublishedAt);
        Assert.Equal(listing.PublishedAt!.Value.AddDays(30), listing.ExpiresAt);
    }
}
