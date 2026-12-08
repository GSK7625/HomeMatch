using HomeMatch.Modules.Identity.Application.Features.Auth.Logout;
using HomeMatch.Modules.Identity.Application.Features.Auth.LogoutAll;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class LogoutHandlersTests
{
    [Fact]
    public async Task LogoutHandler_WhenTokenMissingOrUnknown_ShouldReturnSuccessWithoutSideEffects()
    {
        var active = new RefreshToken { Id = 1, UserId = 10, TokenHash = TokenHasher.HashToken("tok-1") };
        var repo = new FakeRefreshTokenRepo(active);
        var handler = new LogoutHandler(repo, NullLogger<LogoutHandler>.Instance);

        var blankRes = await handler.HandleAsync(new LogoutCommand("  "));
        var unknownRes = await handler.HandleAsync(new LogoutCommand("unknown-token"));

        Assert.True(blankRes.IsSuccess);
        Assert.True(unknownRes.IsSuccess);
        Assert.Null(active.RevokedAt);
    }

    [Fact]
    public async Task LogoutHandler_WhenActiveTokenProvided_ShouldRevokeToken()
    {
        var active = new RefreshToken { Id = 1, UserId = 10, TokenHash = TokenHasher.HashToken("tok-active") };
        var repo = new FakeRefreshTokenRepo(active);
        var handler = new LogoutHandler(repo, NullLogger<LogoutHandler>.Instance);

        var result = await handler.HandleAsync(new LogoutCommand("  tok-active  "));

        Assert.True(result.IsSuccess);
        Assert.NotNull(active.RevokedAt);
    }

    [Fact]
    public async Task LogoutAllHandler_WhenUserIdInvalid_ShouldReturnValidationFailed()
    {
        var accountSvc = new FakeIdentityAccountService();
        var repo = new FakeRefreshTokenRepo();
        var handler = new LogoutAllHandler(accountSvc, repo, NullLogger<LogoutAllHandler>.Instance);

        var result = await handler.HandleAsync(new LogoutAllCommand(0));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
        Assert.False(repo.RevokeAllCalled);
    }

    [Fact]
    public async Task LogoutAllHandler_WhenValid_ShouldIncrementSecurityVersionAndRevokeAllTokens()
    {
        var accountSvc = new FakeIdentityAccountService();
        var token1 = new RefreshToken { Id = 1, UserId = 10, TokenHash = "h1" };
        var token2 = new RefreshToken { Id = 2, UserId = 10, TokenHash = "h2" };
        var repo = new FakeRefreshTokenRepo(token1, token2);
        var handler = new LogoutAllHandler(accountSvc, repo, NullLogger<LogoutAllHandler>.Instance);

        var result = await handler.HandleAsync(new LogoutAllCommand(10));

        Assert.True(result.IsSuccess);
        Assert.Equal(1, accountSvc.IncrementSecurityVersionCount);
        Assert.True(repo.RevokeAllCalled);
        Assert.NotNull(token1.RevokedAt);
        Assert.NotNull(token2.RevokedAt);
    }
}
