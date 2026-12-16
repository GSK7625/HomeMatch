using HomeMatch.Modules.Identity.Application.Features.Profile.ChangePassword;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Profile;

[Trait("Category", "Unit")]
public class ChangePasswordHandlerTests
{
    [Fact]
    public async Task ChangePasswordHandler_ShouldValidateCurrentPasswordVersionAndRevokeTokens()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserDetails = new UserAccountDetails(10, "user@test.vn", "Tenant", UserStatus.Active, true, SecurityVersion: 2, null, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow)
        };
        var refreshRepo = new FakeRefreshTokenRepo(new RefreshToken { Id = 1, UserId = 10, TokenHash = "h1", ExpiresAt = DateTimeOffset.UtcNow.AddDays(1) });
        var handler = new ChangePasswordHandler(accountSvc, refreshRepo, NullLogger<ChangePasswordHandler>.Instance);

        // Mismatched confirmation
        var mismatch = await handler.HandleAsync(new ChangePasswordCommand(10, "OldPass1", "NewPass123", "Different123", 2));
        Assert.Equal(IdentityErrors.ValidationFailed, mismatch.Error.Code);

        // Stale security version
        var stale = await handler.HandleAsync(new ChangePasswordCommand(10, "OldPass1", "NewPass123", "NewPass123", TokenSecurityVersion: 1));
        Assert.Equal(IdentityErrors.SessionInvalid, stale.Error.Code);

        // Wrong current password
        accountSvc.ChangePasswordResult = new OperationResult(false, ["PasswordMismatch"]);
        var wrongOld = await handler.HandleAsync(new ChangePasswordCommand(10, "WrongPass1", "NewPass123", "NewPass123", 2));
        Assert.Equal(IdentityErrors.InvalidCredentials, wrongOld.Error.Code);

        // Valid change -> increments security version & revokes all tokens
        accountSvc.ChangePasswordResult = new OperationResult(true, []);
        var ok = await handler.HandleAsync(new ChangePasswordCommand(10, "OldPass1", "NewPass123", "NewPass123", 2));
        Assert.True(ok.IsSuccess);
        Assert.Equal(1, accountSvc.IncrementSecurityVersionCount);
        Assert.True(refreshRepo.RevokeAllCalled);
    }
}
