using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Messaging;
using HomeMatch.Shared.Contracts.Viewings;

namespace HomeMatch.UnitTests.Identity.Fakes;

internal sealed class FakeIdentityAccountService : IIdentityAccountService
{
    public VerifyCredentialsResult VerifyResult { get; set; } = new(true, 10, "user@test.vn", "Tenant", UserStatus.Active, true, 1);
    public UserAccountDetails? UserDetails { get; set; }
    public long? UserByEmail { get; set; }
    public OperationResult ChangePasswordResult { get; set; } = new(true, []);
    public int IncrementSecurityVersionCount { get; private set; }

    public Task<CreateUserResult> CreateUserAsync(string email, string password, string role, CancellationToken cancellationToken = default) =>
        Task.FromResult(new CreateUserResult(true, 1, []));

    public Task<string> GenerateEmailConfirmationTokenAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult("confirm-tok");

    public Task<OperationResult> ConfirmEmailAsync(long userId, string token, CancellationToken cancellationToken = default) =>
        Task.FromResult(new OperationResult(true, []));

    public Task<bool> CheckEmailExistsAsync(string email, CancellationToken cancellationToken = default) =>
        Task.FromResult(UserByEmail.HasValue);

    public Task<bool> IsEmailConfirmedAsync(string email, CancellationToken cancellationToken = default) =>
        Task.FromResult(true);

    public Task<long?> GetUserIdByEmailAsync(string email, CancellationToken cancellationToken = default) =>
        Task.FromResult(UserByEmail);

    public Task<VerifyCredentialsResult> VerifyCredentialsAsync(string email, string password, CancellationToken cancellationToken = default) =>
        Task.FromResult(VerifyResult);

    public Task<UserAccountDetails?> GetUserDetailsByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(UserDetails);

    public Task<int> IncrementSecurityVersionAsync(long userId, CancellationToken cancellationToken = default)
    {
        IncrementSecurityVersionCount++;
        return Task.FromResult(IncrementSecurityVersionCount + 1);
    }

    public Task<string> GeneratePasswordResetTokenAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult("reset-tok");

    public Task<OperationResult> ResetPasswordAsync(long userId, string token, string newPassword, CancellationToken cancellationToken = default) =>
        Task.FromResult(new OperationResult(true, []));

    public Task<OperationResult> UpdatePhoneNumberAsync(long userId, string? phoneNumber, CancellationToken cancellationToken = default) =>
        Task.FromResult(new OperationResult(true, []));

    public Task<OperationResult> ChangePasswordAsync(long userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default) =>
        Task.FromResult(ChangePasswordResult);
}

internal sealed class FakeRefreshTokenRepo(params RefreshToken[] seed) : IRefreshTokenRepository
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

internal sealed class FakeProfileRepo(params UserProfile[] seed) : IUserProfileRepository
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

internal sealed class FakeJwtService : IJwtTokenService
{
    public int AccessTokenExpirationSeconds => 900;

    public string GenerateAccessToken(long userId, string email, string role, string fullName, int securityVersion) =>
        $"jwt-token-{userId}-v{securityVersion}";
}

internal sealed class FakeEmailSender : IEmailSender
{
    public List<(string To, string Subject, string Body)> SentEmails { get; } = [];

    public Task SendEmailAsync(string toEmail, string subject, string htmlContent, CancellationToken cancellationToken = default)
    {
        SentEmails.Add((toEmail, subject, htmlContent));
        return Task.CompletedTask;
    }
}

internal sealed class FakeUserReader : IIdentityUserReader
{
    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IdentityUserInfo?>(new IdentityUserInfo(userId, "Người thuê", "t@test.vn", "0900000000", "Tenant"));

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IdentityUserInfo>>([]);
}

internal sealed class FakeListingActivityReader(int viewed, int saved) : ITenantListingActivityReader
{
    public Task<int> GetTotalViewedListingsCountAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(viewed);

    public Task<int> GetTotalSavedListingsCountAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(saved);

    public Task<(IReadOnlyList<ViewedListingContractItem> Items, int TotalCount)> GetViewedListingsPagedAsync(long userId, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult<(IReadOnlyList<ViewedListingContractItem>, int)>(([], 0));
}

internal sealed class FakeViewingStatsReader(int total) : IViewingStatsReader
{
    public Task<int> GetTotalAppointmentsCountByTenantAsync(long tenantId, CancellationToken cancellationToken = default) =>
        Task.FromResult(total);
}

internal sealed class FakeMessagingStatsReader(int total) : IMessagingStatsReader
{
    public Task<int> GetTotalConversationsCountByUserAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(total);
}

internal sealed class FakeAdminUserService : IAdminUserService
{
    public Task<PagedAdminUsersResult> GetUsersAsync(string? search, string? role, string? status, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult(new PagedAdminUsersResult([], page, pageSize, 0));

    public Task<Result<AdminUserItemDto>> SetUserStatusAsync(long targetUserId, UserStatus newStatus, CancellationToken cancellationToken = default) =>
        Task.FromResult(Result.Success(new AdminUserItemDto(targetUserId, "Tenant", "t@test.vn", null, "Tenant", newStatus.ToString(), true, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow)));
}
