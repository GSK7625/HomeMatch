using HomeMatch.Modules.Properties.Application;
using HomeMatch.Modules.Properties.Application.Features.Tariffs.SetPropertyTariffs;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.UnitTests.Properties.Fakes;

namespace HomeMatch.UnitTests.Properties.Application.Tariffs;

[Trait("Category", "Unit")]
public class SetPropertyTariffsHandlerTests
{
    [Fact]
    public async Task SetPropertyTariffs_ShouldSupportPropertyAndRoomScopeAndRejectInvalidInputs()
    {
        var propRepo = new FakePropertyRepo(ownedPropertyIds: [1]);
        var roomRepo = new FakeRoomRepo(new Room { Id = 101, PropertyId = 1, RoomNumber = "P.101" });
        var tariffRepo = new FakeTariffRepo();
        var handler = new SetPropertyTariffsHandler(propRepo, roomRepo, tariffRepo);

        // Non-owned property
        var notOwned = await handler.HandleAsync(new SetPropertyTariffsCommand(999, 1, [new("ELECTRICITY", "PER_KWH", 3800)]));
        Assert.Equal(PropertiesErrors.PropertyNotFound.Code, notOwned.Error.Code);

        // Duplicate tariff type
        var dup = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 3800),
            new("ELECTRICITY", "PER_KWH", 4000)
        ]));
        Assert.Equal(PropertiesErrors.DuplicateTariffType.Code, dup.Error.Code);

        // FREE method with non-zero unit price
        var freeWithPrice = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("INTERNET", "FREE", 50_000)
        ]));
        Assert.Equal(PropertiesErrors.InvalidTariff.Code, freeWithPrice.Error.Code);

        // Valid property-level tariffs
        var propOk = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 3800),
            new("WATER", "PER_M3", 25000),
            new("INTERNET", "FREE", 0)
        ]));
        Assert.True(propOk.IsSuccess);
        Assert.Equal(3, propOk.Value.Count);

        // Valid room-level override
        var roomOk = await handler.HandleAsync(new SetPropertyTariffsCommand(201, 1,
        [
            new("ELECTRICITY", "PER_KWH", 4000)
        ], RoomId: 101));
        Assert.True(roomOk.IsSuccess);
        Assert.Equal(101, tariffRepo.LastRoomId);
    }
}
