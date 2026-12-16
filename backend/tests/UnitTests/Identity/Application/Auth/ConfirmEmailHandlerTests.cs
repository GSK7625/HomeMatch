using HomeMatch.Modules.Identity.Application.Features.Auth.ConfirmEmail;
using HomeMatch.Modules.Identity.Application.Interfaces;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.UnitTests.Identity.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Identity.Application.Auth;

[Trait("Category", "Unit")]
public class ConfirmEmailHandlerTests
{
    [Fact]
    public async Task HandleAsync_WhenUserIdNonPositive_ShouldReturnValidationFailed()
    {
        var handler = new ConfirmEmailHandler(new FakeIdentityAccountService(), NullLogger<ConfirmEmailHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmEmailCommand(0, "valid-token"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenTokenBlank_ShouldReturnValidationFailed()
    {
        var handler = new ConfirmEmailHandler(new FakeIdentityAccountService(), NullLogger<ConfirmEmailHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmEmailCommand(10, "   "));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.ValidationFailed, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenConfirmEmailFails_ShouldReturnTokenInvalid()
    {
        var accountSvc = new FakeIdentityAccountService
        {
            ConfirmEmailResult = new OperationResult(false, ["Invalid token"])
        };
        var handler = new ConfirmEmailHandler(accountSvc, NullLogger<ConfirmEmailHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmEmailCommand(10, "expired-token"));

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TokenInvalid, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenUrlEncodedTokenValid_ShouldUrlDecodeAndConfirm()
    {
        var accountSvc = new FakeIdentityAccountService();
        var handler = new ConfirmEmailHandler(accountSvc, NullLogger<ConfirmEmailHandler>.Instance);

        var result = await handler.HandleAsync(new ConfirmEmailCommand(10, "  abc%2Bdef%2F123%3D%3D  "));

        Assert.True(result.IsSuccess);
        Assert.Equal("abc+def/123==", accountSvc.LastConfirmToken);
    }
}
