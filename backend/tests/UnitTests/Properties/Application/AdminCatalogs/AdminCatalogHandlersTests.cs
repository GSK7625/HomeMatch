using HomeMatch.Modules.Properties.Application.Features.AdminCatalogs;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.AdminCatalogs;

[Trait("Category", "Unit")]
public class AdminCatalogHandlersTests
{
    [Fact]
    public async Task AdminCatalog_CreateRoomTypeAndToggleAmenity_ShouldWork()
    {
        var repo = new FakeCatalogRepo();
        var createRoomType = new CreateRoomTypeHandler(repo);
        var rtRes = await createRoomType.HandleAsync(new CreateRoomTypeCommand("loft_studio", "Phong gac lung", true));
        Assert.True(rtRes.IsSuccess);
        Assert.Equal("LOFT_STUDIO", rtRes.Value.Code);

        var dupRes = await createRoomType.HandleAsync(new CreateRoomTypeCommand("LOFT_STUDIO", "Ten khac", true));
        Assert.True(dupRes.IsFailure);
        Assert.Equal("Catalog.Duplicate", dupRes.Error.Code);

        var updateAmenity = new UpdateAmenityHandler(repo);
        var amRes = await updateAmenity.HandleAsync(new UpdateAmenityCommand(1, null, "Dieu hoa Inverter", false));
        Assert.True(amRes.IsSuccess);
        Assert.False(amRes.Value.IsActive);
        Assert.Equal("Dieu hoa Inverter", amRes.Value.Name);
    }
}
