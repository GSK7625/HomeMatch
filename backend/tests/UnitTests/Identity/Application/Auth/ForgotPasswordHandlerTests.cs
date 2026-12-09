using HomeMatch.Modules.Identity.Application.Features.Auth.ForgotPassword;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class ForgotPasswordHandlerTests
{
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
}
