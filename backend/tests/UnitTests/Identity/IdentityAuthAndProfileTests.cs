using HomeMatch.Modules.Identity.Application.Features.Auth.ForgotPassword;
using HomeMatch.Modules.Identity.Application.Features.Auth.Login;
using HomeMatch.Modules.Identity.Application.Features.Auth.RefreshToken;
using HomeMatch.Modules.Identity.Application.Features.Profile.ChangePassword;
using HomeMatch.Modules.Identity.Application.Features.TenantOverview.GetTenantDashboard;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Messaging;
using HomeMatch.Shared.Contracts.Viewings;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace HomeMatch.UnitTests;

public class IdentityAuthAndProfileTests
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

    [Fact]
    public async Task ForgotPasswordHandler_ShouldPreventEmailEnumerationAndValidateEmailFormat()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserByEmail = null
        };
        var emailSender = new FakeEmailSender();
        var handler = new ForgotPasswordHandler(
            accountSvc,
            emailSender,
            Options.Create(new EmailSettings { FrontendUrl = "https://homematch2005.id.vn" }),
            NullLogger<ForgotPasswordHandler>.Instance);

        // Invalid email format fails validation
        var badFormat = await handler.HandleAsync(new ForgotPasswordCommand("not-an-email"));
        Assert.True(badFormat.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, badFormat.Error.Code);

        // Non-existent email still returns generic success without sending email
        var unknownEmail = await handler.HandleAsync(new ForgotPasswordCommand("missing@test.vn"));
        Assert.True(unknownEmail.IsSuccess);
        Assert.Empty(emailSender.SentEmails);

        // Active & confirmed email sends reset link
        accountSvc.UserByEmail = 10;
        accountSvc.UserDetails = new UserAccountDetails(10, "user@test.vn", "Tenant", UserStatus.Active, true, 1, null, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow);
        var activeEmail = await handler.HandleAsync(new ForgotPasswordCommand("user@test.vn"));
        Assert.True(activeEmail.IsSuccess);
        Assert.Single(emailSender.SentEmails);
        Assert.Contains("reset-password?userId=10", emailSender.SentEmails[0].Body);
    }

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

    [Fact]
    public async Task GetTenantDashboardHandler_ShouldAggregateActivityViewingAndMessagingCounts()
    {
        var handler = new GetTenantDashboardHandler(
            new FakeUserReader(),
            new FakeListingActivityReader(viewed: 14, saved: 5),
            new FakeViewingStatsReader(3),
            new FakeMessagingStatsReader(4));

        var res = await handler.HandleAsync(new GetTenantDashboardQuery(301));

        Assert.True(res.IsSuccess);
        Assert.Equal(14, res.Value.TotalViewedListings);
        Assert.Equal(5, res.Value.TotalSavedListings);
        Assert.Equal(3, res.Value.TotalAppointments);
        Assert.Equal(4, res.Value.TotalConversations);
    }

    // --- Fakes ---

    private sealed class FakeIdentityAccountService : IIdentityAccountService
    {
        public VerifyCredentialsResult VerifyResult { get; set; } = new(true, 10, "user@test.vn", "Tenant", UserStatus.Active, true, 1);
        public UserAccountDetails? UserDetails { get; set; }
        public long? UserByEmail { get; set; }
        public OperationResult ChangePasswordResult { get; set; } = new(true, []);
        public int IncrementSecurityVersionCount { get; private set; }

        public Task<CreateUserResult> CreateUserAsync(string email, string password, string role, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CreateUserResult(true, 1, []));
        public Task<string> GenerateEmailConfirmationTokenAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult("confirm-tok");
        public Task<OperationResult> ConfirmEmailAsync(long userId, string token, CancellationToken cancellationToken = default) => Task.FromResult(new OperationResult(true, []));
        public Task<bool> CheckEmailExistsAsync(string email, CancellationToken cancellationToken = default) => Task.FromResult(UserByEmail.HasValue);
        public Task<bool> IsEmailConfirmedAsync(string email, CancellationToken cancellationToken = default) => Task.FromResult(true);
        public Task<long?> GetUserIdByEmailAsync(string email, CancellationToken cancellationToken = default) => Task.FromResult(UserByEmail);
        public Task<VerifyCredentialsResult> VerifyCredentialsAsync(string email, string password, CancellationToken cancellationToken = default) => Task.FromResult(VerifyResult);
        public Task<UserAccountDetails?> GetUserDetailsByIdAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult(UserDetails);
        public Task<int> IncrementSecurityVersionAsync(long userId, CancellationToken cancellationToken = default)
        {
            IncrementSecurityVersionCount++;
            return Task.FromResult(IncrementSecurityVersionCount + 1);
        }
        public Task<string> GeneratePasswordResetTokenAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult("reset-tok");
        public Task<OperationResult> ResetPasswordAsync(long userId, string token, string newPassword, CancellationToken cancellationToken = default) => Task.FromResult(new OperationResult(true, []));
        public Task<OperationResult> UpdatePhoneNumberAsync(long userId, string? phoneNumber, CancellationToken cancellationToken = default) => Task.FromResult(new OperationResult(true, []));
        public Task<OperationResult> ChangePasswordAsync(long userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default) => Task.FromResult(ChangePasswordResult);
    }

    private sealed class FakeRefreshTokenRepo(params RefreshToken[] seed) : IRefreshTokenRepository
    {
        public List<RefreshToken> Tokens { get; } = [.. seed];
        public bool RevokeAllCalled { get; private set; }

        public Task AddAsync(RefreshToken token, CancellationToken cancellationToken = default)
        {
            Tokens.Add(token);
            return Task.CompletedTask;
        }

        public Task<RefreshToken?> GetByHashAsync(string tokenHash, CancellationToken cancellationToken = default) =>
            Task.FromResult(Tokens.FirstOrDefault(t => t.TokenHash == tokenHash));

        public Task RevokeAllUserTokensAsync(long userId, CancellationToken cancellationToken = default)
        {
            RevokeAllCalled = true;
            foreach (var t in Tokens.Where(t => t.UserId == userId && t.RevokedAt is null))
            {
                t.RevokedAt = DateTimeOffset.UtcNow;
            }
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeProfileRepo(params UserProfile[] seed) : IUserProfileRepository
    {
        private readonly List<UserProfile> _profiles = [.. seed];

        public Task AddAsync(UserProfile profile, CancellationToken cancellationToken = default)
        {
            _profiles.Add(profile);
            return Task.CompletedTask;
        }

        public Task<UserProfile?> GetByUserIdAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_profiles.FirstOrDefault(p => p.UserId == userId));

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeJwtService : IJwtTokenService
    {
        public int AccessTokenExpirationSeconds => 900;

        public string GenerateAccessToken(long userId, string email, string role, string fullName, int securityVersion) =>
            $"jwt-token-{userId}-v{securityVersion}";
    }

    private sealed class FakeEmailSender : IEmailSender
    {
        public List<(string To, string Subject, string Body)> SentEmails { get; } = [];

        public Task SendEmailAsync(string toEmail, string subject, string htmlContent, CancellationToken cancellationToken = default)
        {
            SentEmails.Add((toEmail, subject, htmlContent));
            return Task.CompletedTask;
        }
    }

    private sealed class FakeUserReader : IIdentityUserReader
    {
        public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IdentityUserInfo?>(new IdentityUserInfo(userId, "Người thuê", "t@test.vn", "0900000000", "Tenant"));

        public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
    }

    private sealed class FakeListingActivityReader(int viewed, int saved) : ITenantListingActivityReader
    {
        public Task<int> GetTotalViewedListingsCountAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult(viewed);
        public Task<int> GetTotalSavedListingsCountAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult(saved);
        public Task<(IReadOnlyList<ViewedListingContractItem> Items, int TotalCount)> GetViewedListingsPagedAsync(long userId, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<ViewedListingContractItem>, int)>(([], 0));
    }

    private sealed class FakeViewingStatsReader(int total) : IViewingStatsReader
    {
        public Task<int> GetTotalAppointmentsCountByTenantAsync(long tenantId, CancellationToken cancellationToken = default) => Task.FromResult(total);
    }

    private sealed class FakeMessagingStatsReader(int total) : IMessagingStatsReader
    {
        public Task<int> GetTotalConversationsCountByUserAsync(long userId, CancellationToken cancellationToken = default) => Task.FromResult(total);
    }
}
