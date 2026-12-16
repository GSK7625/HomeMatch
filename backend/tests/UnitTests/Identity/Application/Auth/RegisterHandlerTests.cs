using HomeMatch.Modules.Identity.Application.Features.Auth.Register;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class RegisterHandlerTests
{
    private static RegisterHandler CreateHandler(
        FakeIdentityAccountService accountSvc,
        FakeProfileRepo profileRepo,
        FakeEmailSender emailSender) =>
        new(
            accountSvc,
            profileRepo,
            emailSender,
            Options.Create(new EmailSettings { FrontendUrl = "https://homematch.test/" }),
            NullLogger<RegisterHandler>.Instance);

    [Fact]
    public async Task HandleAsync_WhenInvalidInput_ShouldReturnValidationFailedWithoutCreatingUser()
    {
        var accountSvc = new FakeIdentityAccountService();
        var emailSender = new FakeEmailSender();
        var handler = CreateHandler(accountSvc, new FakeProfileRepo(), emailSender);

        var result = await handler.HandleAsync(new RegisterCommand("bad-email", "weak", "A", "Admin"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
        Assert.Equal(0, accountSvc.CreateUserCallCount);
        Assert.Empty(emailSender.SentEmails);
    }

    [Fact]
    public async Task HandleAsync_WhenEmailExistsAndConfirmed_ShouldReturnGenericSuccessWithoutSendingEmail()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserByEmail = 10,
            IsEmailConfirmed = true
        };
        var emailSender = new FakeEmailSender();
        var handler = CreateHandler(accountSvc, new FakeProfileRepo(), emailSender);

        var result = await handler.HandleAsync(new RegisterCommand("existing@test.vn", "Pass12345", "Nguyễn Văn A", "Tenant"));

        Assert.True(result.IsSuccess);
        Assert.Equal(0, accountSvc.CreateUserCallCount);
        Assert.Empty(emailSender.SentEmails);
    }

    [Fact]
    public async Task HandleAsync_WhenEmailExistsAndUnconfirmed_ShouldResendConfirmationEmailAndReturnSuccess()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            UserByEmail = 15,
            IsEmailConfirmed = false
        };
        var emailSender = new FakeEmailSender();
        var handler = CreateHandler(accountSvc, new FakeProfileRepo(), emailSender);

        var result = await handler.HandleAsync(new RegisterCommand("pending@test.vn", "Pass12345", "Nguyễn Văn B", "Tenant"));

        Assert.True(result.IsSuccess);
        Assert.Equal(0, accountSvc.CreateUserCallCount);
        Assert.Single(emailSender.SentEmails);
        Assert.Contains("https://homematch.test/verify-email?userId=15", emailSender.SentEmails[0].Body);
    }

    [Fact]
    public async Task HandleAsync_WhenCreateUserFails_ShouldReturnValidationFailed()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            CreateUserResult = new CreateUserResult(false, 0, ["Password too weak"])
        };
        var profileRepo = new FakeProfileRepo();
        var emailSender = new FakeEmailSender();
        var handler = CreateHandler(accountSvc, profileRepo, emailSender);

        var result = await handler.HandleAsync(new RegisterCommand("new@test.vn", "Pass12345", "Nguyễn Văn C", "Landlord"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
        Assert.Empty(profileRepo.Profiles);
        Assert.Empty(emailSender.SentEmails);
    }

    [Fact]
    public async Task HandleAsync_WhenNewValidUser_ShouldCreateProfileAndSendConfirmationEmail()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            CreateUserResult = new CreateUserResult(true, 42, [])
        };
        var profileRepo = new FakeProfileRepo();
        var emailSender = new FakeEmailSender();
        var handler = CreateHandler(accountSvc, profileRepo, emailSender);

        var result = await handler.HandleAsync(new RegisterCommand("  newuser@test.vn  ", "Pass12345", "  Trần Thị Hoa  ", "Landlord"));

        Assert.True(result.IsSuccess);
        Assert.Single(profileRepo.Profiles);
        Assert.Equal(42, profileRepo.Profiles[0].UserId);
        Assert.Equal("Trần Thị Hoa", profileRepo.Profiles[0].FullName);
        Assert.Single(emailSender.SentEmails);
        Assert.Equal("newuser@test.vn", emailSender.SentEmails[0].To);
        Assert.Contains("verify-email?userId=42&token=confirm%2Btok%2F1", emailSender.SentEmails[0].Body);
    }
}
