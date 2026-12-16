using HomeMatch.Modules.Identity.Application.Features.Auth.ResetPassword;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class ResetPasswordHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenValidationFails_ShouldReturnValidationFailed()
    {
        var accountSvc = new FakeIdentityAccountService();
        var handler = new ResetPasswordHandler(accountSvc, new FakeRefreshTokenRepo(), NullLogger<ResetPasswordHandler>.Instance);

        var result = await handler.HandleAsync(new ResetPasswordCommand(0, "", "short"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
        Assert.Equal(0, accountSvc.IncrementSecurityVersionCount);
    }

    [Fact]
    public async Task HandleAsync_WhenResetTokenInvalid_ShouldReturnTokenInvalidWithoutRevokingSessions()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            ResetPasswordResult = new OperationResult(false, ["Expired"])
        };
        var refreshRepo = new FakeRefreshTokenRepo(new RefreshToken { Id = 1, UserId = 10, TokenHash = "h1" });
        var handler = new ResetPasswordHandler(accountSvc, refreshRepo, NullLogger<ResetPasswordHandler>.Instance);

        var result = await handler.HandleAsync(new ResetPasswordCommand(10, "bad-token", "NewPass123"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TokenInvalid, result.Error.Code);
        Assert.False(refreshRepo.RevokeAllCalled);
        Assert.Equal(0, accountSvc.IncrementSecurityVersionCount);
    }

    [Fact]
    public async Task HandleAsync_WhenValid_ShouldDecodeTokenIncrementSecurityVersionAndRevokeAllTokens()
    {
        var accountSvc = new FakeIdentityAccountService();
        var activeToken = new RefreshToken { Id = 1, UserId = 10, TokenHash = "h1", ExpiresAt = DateTimeOffset.UtcNow.AddDays(7) };
        var refreshRepo = new FakeRefreshTokenRepo(activeToken);
        var handler = new ResetPasswordHandler(accountSvc, refreshRepo, NullLogger<ResetPasswordHandler>.Instance);

        var result = await handler.HandleAsync(new ResetPasswordCommand(10, "reset%2Btok%2F99", "NewPass123"));

        Assert.True(result.IsSuccess);
        Assert.Equal("reset+tok/99", accountSvc.LastResetToken);
        Assert.Equal(1, accountSvc.IncrementSecurityVersionCount);
        Assert.True(refreshRepo.RevokeAllCalled);
        Assert.NotNull(activeToken.RevokedAt);
    }
}
