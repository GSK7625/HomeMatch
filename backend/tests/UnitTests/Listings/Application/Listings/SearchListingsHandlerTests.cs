using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Shared.Contracts;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Listings;

[Trait("Category", "Unit")]
public class SearchListingsHandlerTests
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
    public async Task SearchListings_WithInvalidFilters_ShouldReturnValidationFailure()
    {
        var handler = new SearchListingsHandler(new FakeListingRepository(), new FakeRoomListingReader());

        // MinPrice > MaxPrice
        var r1 = await handler.HandleAsync(new SearchListingsQuery(MinPrice: 5_000_000, MaxPrice: 2_000_000));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r1.Error.Code);

        // MinArea > MaxArea
        var r2 = await handler.HandleAsync(new SearchListingsQuery(MinArea: 40, MaxArea: 20));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r2.Error.Code);

        // PageSize > 100
        var r3 = await handler.HandleAsync(new SearchListingsQuery(Page: 1, PageSize: 101));
        Assert.Equal(ListingsErrors.InvalidPage.Code, r3.Error.Code);

        // Latitude without Longitude
        var r4 = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r4.Error.Code);

        // RadiusMeters > 20000
        var r5 = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285, Longitude: 105.8542, RadiusMeters: 25000));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r5.Error.Code);

        // Invalid PropertyType
        var r6 = await handler.HandleAsync(new SearchListingsQuery(PropertyType: "CASTLE"));
        Assert.Equal(ListingsErrors.InvalidSearch.Code, r6.Error.Code);
    }

    [Fact]
    public async Task SearchListings_WhenLatLonProvidedWithoutRadius_ShouldDefaultRadiusTo3000MetersAndReturnCards()
    {
        var listingRepo = new FakeListingRepository
        {
            SearchResult = ([new ListingSearchItemDto(CreatePublishedListing(10, 101), DistanceMeters: 450.5)], 1)
        };
        listingRepo.Coords[10] = new ListingCoordinates(105.85, 21.02);

        var roomReader = new FakeRoomListingReader();
        roomReader.Matches.Add(new RoomListingSearchMatch(101, false));
        roomReader.Cards[101] = new RoomCardSummary(101, "STUDIO", 25m, "Hoàn Kiếm", "Hà Nội", "Số 1", 3500, 25000, ["Wifi"]);

        var handler = new SearchListingsHandler(listingRepo, roomReader);

        var res = await handler.HandleAsync(new SearchListingsQuery(Latitude: 21.0285, Longitude: 105.8542));

        Assert.True(res.IsSuccess);
        Assert.Equal(3000, listingRepo.LastSearchQuery?.RadiusMeters);
        Assert.Single(res.Value.Items);
        Assert.Equal(450.5, res.Value.Items[0].DistanceMeters);
        Assert.Equal(21.02, res.Value.Items[0].Latitude);
    }
}
