using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetPublicListingById;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class GetPublicListingByIdHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenTenantViewsPublishedListing_ShouldRecordViewAndIncrementViewCount()
    {
        var listing = CreatePublishedListing(id: 10, landlordId: 99, viewCount: 5);
        var repo = new FakeListingRepository(listing, recordViewResult: true)
        {
            DefaultCoordinates = new ListingCoordinates(105.8, 21.0)
        };
        var handler = new GetPublicListingByIdHandler(repo, new FakeRoomListingReader("AVAILABLE"));

        var result = await handler.HandleAsync(new GetPublicListingByIdQuery(10, ViewerUserId: 7, IpAddress: "10.0.0.1"));

        Assert.True(result.IsSuccess);
        Assert.Equal(6, result.Value.Listing.ViewCount);
        Assert.Single(repo.RecordedViews);
        Assert.Equal((10L, 7L, "10.0.0.1"), repo.RecordedViews[0]);
    }

    [Fact]
    public async Task HandleAsync_WhenViewIsDeduplicated_ShouldNotIncrementViewCount()
    {
        var listing = CreatePublishedListing(id: 10, landlordId: 99, viewCount: 5);
        var repo = new FakeListingRepository(listing, recordViewResult: false)
        {
            DefaultCoordinates = new ListingCoordinates(105.8, 21.0)
        };
        var handler = new GetPublicListingByIdHandler(repo, new FakeRoomListingReader("AVAILABLE"));

        var result = await handler.HandleAsync(new GetPublicListingByIdQuery(10, ViewerUserId: 7, IpAddress: "10.0.0.1"));

        Assert.True(result.IsSuccess);
        Assert.Equal(5, result.Value.Listing.ViewCount);
        Assert.Single(repo.RecordedViews);
    }

    [Fact]
    public async Task HandleAsync_WhenLandlordViewsOwnListing_ShouldSkipRecordingView()
    {
        var listing = CreatePublishedListing(id: 10, landlordId: 99, viewCount: 5);
        var repo = new FakeListingRepository(listing, recordViewResult: true)
        {
            DefaultCoordinates = new ListingCoordinates(105.8, 21.0)
        };
        var handler = new GetPublicListingByIdHandler(repo, new FakeRoomListingReader("AVAILABLE"));

        var result = await handler.HandleAsync(new GetPublicListingByIdQuery(10, ViewerUserId: 99, IpAddress: "10.0.0.1"));

        Assert.True(result.IsSuccess);
        Assert.Equal(5, result.Value.Listing.ViewCount);
        Assert.Empty(repo.RecordedViews);
    }

    [Fact]
    public async Task HandleAsync_WhenAnonymousVisitorViewsListing_ShouldRecordIpView()
    {
        var listing = CreatePublishedListing(id: 10, landlordId: 99, viewCount: 0);
        var repo = new FakeListingRepository(listing, recordViewResult: true)
        {
            DefaultCoordinates = new ListingCoordinates(105.8, 21.0)
        };
        var handler = new GetPublicListingByIdHandler(repo, new FakeRoomListingReader("AVAILABLE"));

        var result = await handler.HandleAsync(new GetPublicListingByIdQuery(10, ViewerUserId: null, IpAddress: "203.0.113.5"));

        Assert.True(result.IsSuccess);
        Assert.Equal(1, result.Value.Listing.ViewCount);
        Assert.Single(repo.RecordedViews);
        Assert.Equal((10L, (long?)null, "203.0.113.5"), repo.RecordedViews[0]);
    }

    [Fact]
    public async Task HandleAsync_WhenListingNotPublished_ShouldReturnFailureWithoutRecordingView()
    {
        var listing = CreatePublishedListing(id: 10, landlordId: 99, viewCount: 5);
        listing.Status = "DRAFT";
        var repo = new FakeListingRepository(listing, recordViewResult: true)
        {
            DefaultCoordinates = new ListingCoordinates(105.8, 21.0)
        };
        var handler = new GetPublicListingByIdHandler(repo, new FakeRoomListingReader("AVAILABLE"));

        var result = await handler.HandleAsync(new GetPublicListingByIdQuery(10, ViewerUserId: 7, IpAddress: "10.0.0.1"));

        Assert.True(result.IsFailure);
        Assert.Empty(repo.RecordedViews);
    }

    private static Listing CreatePublishedListing(long id, long landlordId, long viewCount) => new()
    {
        Id = id,
        RoomId = 20,
        LandlordId = landlordId,
        Title = "Phong tro test",
        Slug = "phong-tro-test",
        Description = "Mo ta",
        Price = 3_500_000,
        DepositAmount = 3_500_000,
        MinLeaseMonths = 6,
        Status = "PUBLISHED",
        ViewCount = viewCount,
        PublishedAt = DateTimeOffset.UtcNow.AddDays(-1),
        ExpiresAt = DateTimeOffset.UtcNow.AddDays(30)
    };
}
