using HomeMatch.Modules.Listings.Application;
using HomeMatch.Modules.Listings.Application.Common;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.UpdateListing;

namespace HomeMatch.UnitTests;

public sealed class ListingMoneyValidationTests
{
    [Theory]
    [InlineData(-500000L, -100000L)]
    [InlineData(-1L, 0L)]
    [InlineData(0L, 0L)]
    [InlineData(1L, -1L)]
    public async Task InvalidAmounts_AreRejectedBeforePersistence(long price, long deposit)
    {
        // Fail if either handler reaches persistence before rejecting invalid input.
        var create = await new CreateListingHandler(null!, null!).HandleAsync(
            new(7, 10, "Room", "Description", price, deposit, 1, null));
        var update = await new UpdateListingHandler(null!).HandleAsync(
            new(7, 1, null, null, price, deposit, null, null));
        Assert.True(create.IsFailure);
        Assert.True(update.IsFailure);
        Assert.Equal(ListingsErrors.InvalidInput, create.Error);
        Assert.Equal(ListingsErrors.InvalidInput, update.Error);
    }

    [Theory]
    [InlineData(1L, 0L)]
    [InlineData(long.MaxValue, long.MaxValue)]
    public void ValidBoundaries_AreAcceptedByBothValidators(long price, long deposit)
    {
        Assert.Null(CreateListingValidator.Validate(new(7, 10, "Room", "Description", price, deposit, 1, null)));
        Assert.Null(UpdateListingValidator.Validate(new(7, 1, null, null, price, deposit, null, null)));
    }

    [Theory]
    [InlineData("hihi", "hihi")]
    [InlineData("Phòng trọ Cầu Giấy", "phong-tro-cau-giay")]
    [InlineData("323", "323")]
    [InlineData("!!!", "phong-tro")]
    public void SlugHelper_Generate_OmitsRandomSuffix(string title, string expected)
    {
        Assert.Equal(expected, SlugHelper.Generate(title));
    }
}
