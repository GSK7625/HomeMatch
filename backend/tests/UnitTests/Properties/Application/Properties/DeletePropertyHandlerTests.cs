using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Properties.DeleteProperty;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Properties;

[Trait("Category", "Unit")]
public class DeletePropertyHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenPropertyNotOwned_ShouldReturnPropertyNotFound()
    {
        var repo = new FakePropertyRepo(new Property { Id = 1, LandlordId = 201, Name = "Nhà A" });
        var handler = new DeletePropertyHandler(repo);

        var result = await handler.HandleAsync(new DeletePropertyCommand(999, 1));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.PropertyNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenPropertyStillHasRooms_ShouldReturnPropertyHasRooms()
    {
        var prop = new Property { Id = 1, LandlordId = 201, Name = "Nhà A" };
        var repo = new FakePropertyRepo(prop);
        repo.RoomIdsByProperty[1] = [101];
        var handler = new DeletePropertyHandler(repo);

        var result = await handler.HandleAsync(new DeletePropertyCommand(201, 1));

        Assert.True(result.IsFailure);
        Assert.Equal(PropertiesErrors.PropertyHasRooms.Code, result.Error.Code);
        Assert.Null(prop.DeletedAt);
    }

    [Fact]
    public async Task HandleAsync_WhenPropertyHasNoRooms_ShouldSoftDeleteProperty()
    {
        var prop = new Property { Id = 1, LandlordId = 201, Name = "Nhà A" };
        var repo = new FakePropertyRepo(prop);
        var handler = new DeletePropertyHandler(repo);

        var result = await handler.HandleAsync(new DeletePropertyCommand(201, 1));

        Assert.True(result.IsSuccess);
        Assert.NotNull(prop.DeletedAt);
        Assert.Equal(prop.DeletedAt, prop.UpdatedAt);
    }
}
