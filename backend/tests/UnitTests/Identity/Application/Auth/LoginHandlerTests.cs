using HomeMatch.Modules.Identity.Application.Features.Auth.Login;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class LoginHandlerTests
{
    [Theory]
    [InlineData(true, 30)]
    [InlineData(false, 1)]
    public async Task LoginHandler_WithValidCredentials_ShouldIssueTokensAndRespectRememberMe(bool rememberMe, int expectedDaysApprox)
    {
        var accountSvc = new FakeIdentityAccountService
        {
            VerifyResult = new VerifyCredentialsResult(true, 10, "tenant@test.vn", "Tenant", UserStatus.Active, true, 1)
        };
        var refreshRepo = new FakeRefreshTokenRepo();
        var profileRepo = new FakeProfileRepo(new UserProfile { UserId = 10, FullName = "Nguyễn Thuê" });
        var handler = new LoginHandler(accountSvc, profileRepo, refreshRepo, new FakeJwtService(), NullLogger<LoginHandler>.Instance);

        var res = await handler.HandleAsync(new LoginCommand("tenant@test.vn", "Pass12345", "Chrome", "127.0.0.1", rememberMe));

        Assert.True(res.IsSuccess);
        Assert.Equal("jwt-token-10-v1", res.Value.AccessToken);
        Assert.Equal(rememberMe, res.Value.RememberMe);
        Assert.Single(refreshRepo.Tokens);
        var expectedHours = expectedDaysApprox * 24;
        var diffHours = (res.Value.SessionExpiresAt - DateTimeOffset.UtcNow).TotalHours;
        Assert.InRange(diffHours, expectedHours - 1, expectedHours + 1);
    }

    [Fact]
    public async Task LoginHandler_WhenWrongPasswordSuspendedOrUnconfirmed_ShouldReturnExpectedErrors()
    {
        var refreshRepo = new FakeRefreshTokenRepo();
        var profileRepo = new FakeProfileRepo();

        // Wrong password
        var badCredSvc = new FakeIdentityAccountService
        {
            VerifyResult = new VerifyCredentialsResult(false, 0, "", "", UserStatus.Active, false, 0)
        };
        var h1 = new LoginHandler(badCredSvc, profileRepo, refreshRepo, new FakeJwtService(), NullLogger<LoginHandler>.Instance);
        var r1 = await h1.HandleAsync(new LoginCommand("a@test.vn", "wrong"));
        Assert.Equal(IdentityErrors.InvalidCredentials, r1.Error.Code);

        // Suspended
        var suspendedSvc = new FakeIdentityAccountService
        {
            VerifyResult = new VerifyCredentialsResult(true, 10, "a@test.vn", "Tenant", UserStatus.Suspended, true, 1)
        };
        var h2 = new LoginHandler(suspendedSvc, profileRepo, refreshRepo, new FakeJwtService(), NullLogger<LoginHandler>.Instance);
        var r2 = await h2.HandleAsync(new LoginCommand("a@test.vn", "Pass12345"));
        Assert.Equal(IdentityErrors.AccountSuspended, r2.Error.Code);

        // Unconfirmed email
        var unconfirmedSvc = new FakeIdentityAccountService
        {
            VerifyResult = new VerifyCredentialsResult(true, 10, "a@test.vn", "Tenant", UserStatus.Active, false, 1)
        };
        var h3 = new LoginHandler(unconfirmedSvc, profileRepo, refreshRepo, new FakeJwtService(), NullLogger<LoginHandler>.Instance);
        var r3 = await h3.HandleAsync(new LoginCommand("a@test.vn", "Pass12345"));
        Assert.Equal(IdentityErrors.EmailNotVerified, r3.Error.Code);
    }
}
