using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Features.Moderation.RejectListing;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Moderation;

[Trait("Category", "Unit")]
public class RejectListingHandlerTests
{
    [Theory]
    [InlineData(0, "Thiếu ảnh")]
    [InlineData(1, null)]
    [InlineData(1, "   ")]
    public async Task HandleAsync_WhenAdminIdOrReasonBlank_ShouldReturnInvalidReview(long adminId, string? reason)
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PENDING_APPROVAL" };
        var handler = new RejectListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new RejectListingCommand(adminId, 10, reason));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidReview.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenReasonExceeds500Chars_ShouldReturnInvalidReview()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PENDING_APPROVAL" };
        var handler = new RejectListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new RejectListingCommand(1, 10, new string('a', 501)));

        Assert.True(result.IsFailure);
        Assert.Equal(ListingsErrors.InvalidReview.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenListingMissingOrNotPending_ShouldFailAppropriately()
    {
        var handlerMissing = new RejectListingHandler(new FakeListingRepository());
        var missingRes = await handlerMissing.HandleAsync(new RejectListingCommand(1, 999, "Lý do hợp lệ"));
        Assert.Equal(ListingsErrors.ListingNotFound.Code, missingRes.Error.Code);

        var draft = new Listing { Id = 10, LandlordId = 201, Status = "DRAFT" };
        var handlerDraft = new RejectListingHandler(new FakeListingRepository(draft));
        var draftRes = await handlerDraft.HandleAsync(new RejectListingCommand(1, 10, "Lý do hợp lệ"));
        Assert.Equal(ListingsErrors.InvalidStatus.Code, draftRes.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValid_ShouldSetRejectedAndTrimReason()
    {
        var listing = new Listing { Id = 10, LandlordId = 201, Status = "PENDING_APPROVAL" };
        var handler = new RejectListingHandler(new FakeListingRepository(listing));

        var result = await handler.HandleAsync(new RejectListingCommand(7, 10, "  Ảnh không rõ nét  "));

        Assert.True(result.IsSuccess);
        Assert.Equal("REJECTED", result.Value.Status);
        Assert.Equal("Ảnh không rõ nét", listing.RejectionReason);
        Assert.Equal(7, listing.ReviewedBy);
        Assert.NotNull(listing.ReviewedAt);
    }
}
