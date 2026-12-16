using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Listings.SubmitListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class SubmitListingHandlerTests
{
    private static Listing CreateDraftListing(bool withPrimaryImage = true)
    {
        var listing = new Listing
        {
            Id = 10,
            RoomId = 101,
            LandlordId = 201,
            Title = "Phòng trọ mới",
            Slug = "phong-tro-moi-abc123",
            Description = "Đầy đủ tiện nghi",
            Price = 4_000_000,
            DepositAmount = 4_000_000,
            MinLeaseMonths = 6,
            Status = "DRAFT",
            ReviewedBy = 1,
            ReviewedAt = DateTimeOffset.UtcNow.AddDays(-2),
            RejectionReason = "Ảnh mờ"
        };
        if (withPrimaryImage)
        {
            listing.Images.Add(new ListingImage
            {
                Id = 1,
                ListingId = 10,
                ImageUrl = "https://cdn.test/img1.jpg",
                IsPrimary = true,
                SortOrder = 0
            });
        }
        return listing;
    }

    private static FakeRoomListingReader CreateReadyRoomReader(bool withCoordinates = true, bool hasRates = true)
    {
        var reader = new FakeRoomListingReader { HasRates = hasRates };
        reader.RoomSnapshots[101] = new RoomListingSnapshot(
            101, 1, 201, "AVAILABLE", "01", "001", "Số 1",
            Latitude: withCoordinates ? 21.0285m : null,
            Longitude: withCoordinates ? 105.8542m : null);
        return reader;
    }

    [Fact]
    public async Task HandleAsync_WhenListingNotOwned_ShouldReturnListingNotFound()
    {
        var repo = new FakeListingRepository(CreateDraftListing());
        var handler = new SubmitListingHandler(repo, CreateReadyRoomReader());

        var result = await handler.HandleAsync(new SubmitListingCommand(999, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.ListingNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenStatusNotEditable_ShouldReturnInvalidStatus()
    {
        var listing = CreateDraftListing();
        listing.Status = "PUBLISHED";
        var handler = new SubmitListingHandler(new FakeListingRepository(listing), CreateReadyRoomReader());

        var result = await handler.HandleAsync(new SubmitListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidStatus.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenMissingPrimaryImageOrCoordinates_ShouldReturnIncomplete()
    {
        var listing = CreateDraftListing(withPrimaryImage: false);
        var handler = new SubmitListingHandler(new FakeListingRepository(listing), CreateReadyRoomReader());

        var result = await handler.HandleAsync(new SubmitListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.Incomplete.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenMissingElectricityOrWaterTariffs_ShouldReturnMissingTariffs()
    {
        var listing = CreateDraftListing();
        var handler = new SubmitListingHandler(new FakeListingRepository(listing), CreateReadyRoomReader(hasRates: false));

        var result = await handler.HandleAsync(new SubmitListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.MissingTariffs.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenAnotherListingAlreadyPublishedForRoom_ShouldReturnRoomAlreadyPublished()
    {
        var listing = CreateDraftListing();
        var repo = new FakeListingRepository(listing) { HasOtherPublished = true };
        var handler = new SubmitListingHandler(repo, CreateReadyRoomReader());

        var result = await handler.HandleAsync(new SubmitListingCommand(201, 10));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.RoomAlreadyPublished.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenReady_ShouldMoveToPendingApprovalAndClearReviewFields()
    {
        var listing = CreateDraftListing();
        listing.Status = "REJECTED";
        var repo = new FakeListingRepository(listing);
        var handler = new SubmitListingHandler(repo, CreateReadyRoomReader());

        var result = await handler.HandleAsync(new SubmitListingCommand(201, 10));

        Assert.True(result.IsSuccess);
        Assert.Equal("PENDING_APPROVAL", result.Value.Status);
        Assert.Null(listing.ReviewedBy);
        Assert.Null(listing.ReviewedAt);
        Assert.Null(listing.RejectionReason);
        Assert.Null(listing.PublishedAt);
        Assert.Null(listing.ExpiresAt);
        Assert.Single(repo.SetCoordinatesCalls);
    }
}
