using HomeMatch.Modules.Identity.Application.Features.Admin.SetUserLockStatus;
using HomeMatch.UnitTests.Identity.Fakes;

namespace HomeMatch.UnitTests.Identity.Application.Admin;

[Trait("Category", "Unit")]
public class SetUserLockStatusHandlerTests
{
    [Fact]
    public async Task SetUserLockStatus_WhenLockingSelf_ShouldFail()
    {
        var handler = new SetUserLockStatusHandler(new FakeAdminUserService());
        var result = await handler.HandleAsync(new SetUserLockStatusCommand(AdminId: 1, TargetUserId: 1, Lock: true));
        Assert.True(result.IsFailure);
        Assert.Equal("Identity.CannotLockSelf", result.Error.Code);
    }

    [Fact]
    public async Task SetUserLockStatus_WhenLockingAndUnlockingTenant_ShouldSucceed()
    {
        var svc = new FakeAdminUserService();
        var handler = new SetUserLockStatusHandler(svc);

        var lockRes = await handler.HandleAsync(new SetUserLockStatusCommand(AdminId: 1, TargetUserId: 3, Lock: true));
        Assert.True(lockRes.IsSuccess);
        Assert.Equal("Suspended", lockRes.Value.Status);

        var unlockRes = await handler.HandleAsync(new SetUserLockStatusCommand(AdminId: 1, TargetUserId: 3, Lock: false));
        Assert.True(unlockRes.IsSuccess);
        Assert.Equal("Active", unlockRes.Value.Status);
    }
}
