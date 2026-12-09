using HomeMatch.Modules.Identity.Application.Features.Auth.RefreshToken;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class RefreshTokenHandlerTests
{
    [Fact]
    public async Task RefreshTokenHandler_WhenActive_ShouldRotateToken()
    {
        var rawToken = "raw-valid-token-123";
        var tokenEntity = new RefreshToken
        {
            Id = 1,
            UserId = 10,
            TokenHash = TokenHasher.HashToken(rawToken),
            TokenType = "REMEMBER_ME",
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(10)
        };
        var refreshRepo = new FakeRefreshTokenRepo(tokenEntity);
        var accountSvc = new FakeIdentityAccountService
        {
            UserDetails = new UserAccountDetails(10, "tenant@test.vn", "Tenant", UserStatus.Active, true, 2, null, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow)
        };
        var handler = new RefreshTokenHandler(refreshRepo, accountSvc, new FakeProfileRepo(), new FakeJwtService(), NullLogger<RefreshTokenHandler>.Instance);

        var res = await handler.HandleAsync(new RefreshTokenCommand(rawToken, "Edge", "127.0.0.1"));

        Assert.True(res.IsSuccess);
        Assert.NotNull(tokenEntity.RevokedAt);
        Assert.NotNull(tokenEntity.ReplacedByTokenHash);
        Assert.NotEqual(rawToken, res.Value.RefreshToken);
        Assert.Equal(2, refreshRepo.Tokens.Count);
        Assert.True(res.Value.RememberMe);
    }

    [Fact]
    public async Task RefreshTokenHandler_WhenReusedAfterRevocation_ShouldRevokeAllSessionsAndIncrementSecurityVersion()
    {
        var rawToken = "replayed-token";
        var revokedEntity = new RefreshToken
        {
            Id = 2,
            UserId = 10,
            TokenHash = TokenHasher.HashToken(rawToken),
            RevokedAt = DateTimeOffset.UtcNow.AddMinutes(-5),
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(10)
        };
        var otherActive = new RefreshToken
        {
            Id = 3,
            UserId = 10,
            TokenHash = "other-hash",
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(10)
        };
        var refreshRepo = new FakeRefreshTokenRepo(revokedEntity, otherActive);
        var accountSvc = new FakeIdentityAccountService();
        var handler = new RefreshTokenHandler(refreshRepo, accountSvc, new FakeProfileRepo(), new FakeJwtService(), NullLogger<RefreshTokenHandler>.Instance);

        var res = await handler.HandleAsync(new RefreshTokenCommand(rawToken));

        Assert.True(res.IsFailure);
        Assert.Equal(IdentityErrors.SessionInvalid, res.Error.Code);
        Assert.True(refreshRepo.RevokeAllCalled);
        Assert.Equal(1, accountSvc.IncrementSecurityVersionCount);
        Assert.NotNull(otherActive.RevokedAt);
    }

    [Fact]
    public async Task RefreshTokenHandler_WhenExpired_ShouldReturnSessionInvalid()
    {
        var rawToken = "expired-token";
        var expiredEntity = new RefreshToken
        {
            Id = 4,
            UserId = 10,
            TokenHash = TokenHasher.HashToken(rawToken),
            ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1)
        };
        var handler = new RefreshTokenHandler(new FakeRefreshTokenRepo(expiredEntity), new FakeIdentityAccountService(), new FakeProfileRepo(), new FakeJwtService(), NullLogger<RefreshTokenHandler>.Instance);

        var res = await handler.HandleAsync(new RefreshTokenCommand(rawToken));

        Assert.True(res.IsFailure);
        Assert.Equal(IdentityErrors.SessionInvalid, res.Error.Code);
    }
}
