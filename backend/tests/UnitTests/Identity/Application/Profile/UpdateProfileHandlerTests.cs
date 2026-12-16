using HomeMatch.Modules.Identity.Application.Features.Profile.UpdateProfile;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Entities;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.UnitTests.Identity.Fakes;

namespace HomeMatch.UnitTests.Identity.Application.Profile;

[Trait("Category", "Unit")]
public class UpdateProfileHandlerTests
{
    private static UserAccountDetails CreateActiveUser(int securityVersion = 2, UserStatus status = UserStatus.Active) =>
        new(10, "user@test.vn", "Tenant", status, true, securityVersion, null, DateTimeOffset.UtcNow.AddDays(-5), DateTimeOffset.UtcNow);

    [Fact]
    public async Task HandleAsync_WhenValidationFails_ShouldReturnValidationFailed()
    {
        var handler = new UpdateProfileHandler(new FakeIdentityAccountService(), new FakeProfileRepo());

        var result = await handler.HandleAsync(new UpdateProfileCommand(10, "", "invalid-phone", null, "UNKNOWN"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenUserNotFound_ShouldReturnAuthenticationRequired()
    {
        var accountSvc = new FakeIdentityAccountService { UserDetails = null };
        var handler = new UpdateProfileHandler(accountSvc, new FakeProfileRepo());

        var result = await handler.HandleAsync(new UpdateProfileCommand(10, "Nguyễn An", null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.AuthenticationRequired, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenUserSuspended_ShouldReturnAccountSuspended()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserDetails = CreateActiveUser(status: UserStatus.Suspended)
        };
        var handler = new UpdateProfileHandler(accountSvc, new FakeProfileRepo());

        var result = await handler.HandleAsync(new UpdateProfileCommand(10, "Nguyễn An", null, null, null));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.AccountSuspended, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenTokenSecurityVersionStale_ShouldReturnSessionInvalid()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserDetails = CreateActiveUser(securityVersion: 3)
        };
        var handler = new UpdateProfileHandler(accountSvc, new FakeProfileRepo());

        var result = await handler.HandleAsync(new UpdateProfileCommand(10, "Nguyễn An", null, null, null, TokenSecurityVersion: 2));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.SessionInvalid, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenProfileMissing_ShouldCreateNormalizedProfile()
    {
        var accountSvc = new FakeIdentityAccountService { UserDetails = CreateActiveUser() };
        var profileRepo = new FakeProfileRepo();
        var handler = new UpdateProfileHandler(accountSvc, profileRepo);
        var dob = new DateOnly(1998, 5, 20);

        var result = await handler.HandleAsync(new UpdateProfileCommand(
            10, "  Lê Minh Tuấn  ", " 0912-345-678 ", dob, "male"));

        Assert.True(result.IsSuccess);
        Assert.Equal("Lê Minh Tuấn", result.Value.FullName);
        Assert.Equal("0912345678", result.Value.PhoneNumber);
        Assert.Equal("0912345678", accountSvc.LastUpdatedPhoneNumber);
        Assert.Equal("MALE", result.Value.Gender);
        Assert.Equal(dob, result.Value.DateOfBirth);
        Assert.Single(profileRepo.Profiles);
    }

    [Fact]
    public async Task HandleAsync_WhenProfileExists_ShouldUpdateExistingProfile()
    {
        var accountSvc = new FakeIdentityAccountService { UserDetails = CreateActiveUser() };
        var existing = new UserProfile { UserId = 10, FullName = "Tên Cũ", AvatarUrl = "https://cdn.test/avt.jpg" };
        var profileRepo = new FakeProfileRepo(existing);
        var handler = new UpdateProfileHandler(accountSvc, profileRepo);

        var result = await handler.HandleAsync(new UpdateProfileCommand(
            10, "Tên Mới", "+84912345678", null, "female"));

        Assert.True(result.IsSuccess);
        Assert.Single(profileRepo.Profiles);
        Assert.Equal("Tên Mới", existing.FullName);
        Assert.Equal("FEMALE", existing.Gender);
        Assert.Equal("https://cdn.test/avt.jpg", result.Value.AvatarUrl);
    }
}
