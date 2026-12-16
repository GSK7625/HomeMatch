using HomeMatch.Modules.Identity.Application.Features.Auth.Login;
using HomeMatch.Modules.Identity.Application.Features.Auth.Register;
using HomeMatch.Modules.Identity.Application.Features.Auth.ResetPassword;
using HomeMatch.Modules.Identity.Application.Features.Profile.ChangePassword;
using HomeMatch.Modules.Identity.Application.Features.Profile.UpdateProfile;
using HomeMatch.Modules.Identity.Domain.Constants;

namespace HomeMatch.UnitTests.Identity.Application.Validators;

[Trait("Category", "Unit")]
public class IdentityValidatorsTests
{
    [Theory]
    [InlineData("Tenant")]
    [InlineData("Landlord")]
    public void RegisterValidator_WhenValidTenantOrLandlord_ShouldReturnNull(string role)
    {
        var error = RegisterValidator.Validate(new RegisterCommand("user@test.vn", "Pass1234", "Nguyễn Văn An", role));

        Assert.Null(error);
    }

    [Theory]
    [InlineData("", "Pass1234", "Nguyễn An", "Tenant")]
    [InlineData("not-email", "Pass1234", "Nguyễn An", "Tenant")]
    [InlineData("user@test.vn", "Pass1", "Nguyễn An", "Tenant")]
    [InlineData("user@test.vn", "OnlyLetters", "Nguyễn An", "Tenant")]
    [InlineData("user@test.vn", "12345678", "Nguyễn An", "Tenant")]
    [InlineData("user@test.vn", "Pass1234", "A", "Tenant")]
    [InlineData("user@test.vn", "Pass1234", "An\nTest", "Tenant")]
    [InlineData("user@test.vn", "Pass1234", "Nguyễn An", "Admin")]
    public void RegisterValidator_WhenInvalid_ShouldReturnValidationFailed(
        string email, string password, string fullName, string role)
    {
        var error = RegisterValidator.Validate(new RegisterCommand(email, password, fullName, role));

        Assert.NotNull(error);
        Assert.Equal(IdentityErrors.ValidationFailed, error.Code);
    }

    [Fact]
    public void LoginValidator_ShouldRejectMissingEmailOrPasswordAndAcceptValid()
    {
        Assert.Null(LoginValidator.Validate(new LoginCommand("user@test.vn", "Pass1234")));

        var badEmail = LoginValidator.Validate(new LoginCommand(" ", "Pass1234"));
        var badPass = LoginValidator.Validate(new LoginCommand("user@test.vn", ""));

        Assert.Equal(IdentityErrors.ValidationFailed, badEmail?.Code);
        Assert.Equal(IdentityErrors.ValidationFailed, badPass?.Code);
    }

    [Fact]
    public void ChangePasswordValidator_WhenValid_ShouldReturnNull()
    {
        var error = ChangePasswordValidator.Validate(new ChangePasswordCommand(
            10, "OldPass123", "NewPass123", "NewPass123"));

        Assert.Null(error);
    }

    [Theory]
    [InlineData(0, "Old12345", "New12345", "New12345")]
    [InlineData(10, "", "New12345", "New12345")]
    [InlineData(10, "Pass1234", "Pass1234", "Pass1234")]
    [InlineData(10, "Old12345", "New12345", "Mismatch1")]
    [InlineData(10, "Old12345", "weak", "weak")]
    public void ChangePasswordValidator_WhenInvalid_ShouldReturnValidationFailed(
        long userId, string current, string next, string confirm)
    {
        var error = ChangePasswordValidator.Validate(new ChangePasswordCommand(userId, current, next, confirm));

        Assert.NotNull(error);
        Assert.Equal(IdentityErrors.ValidationFailed, error.Code);
    }

    [Fact]
    public void ResetPasswordValidator_ShouldRejectInvalidInputsAndAcceptValid()
    {
        Assert.Null(ResetPasswordValidator.Validate(new ResetPasswordCommand(10, "tok-1", "NewPass123")));

        Assert.Equal(IdentityErrors.ValidationFailed, ResetPasswordValidator.Validate(new ResetPasswordCommand(0, "tok-1", "NewPass123"))?.Code);
        Assert.Equal(IdentityErrors.ValidationFailed, ResetPasswordValidator.Validate(new ResetPasswordCommand(10, " ", "NewPass123"))?.Code);
        Assert.Equal(IdentityErrors.ValidationFailed, ResetPasswordValidator.Validate(new ResetPasswordCommand(10, "tok-1", "onlyletters"))?.Code);
    }

    [Fact]
    public void UpdateProfileValidator_WhenValid_ShouldReturnNull()
    {
        var error = UpdateProfileValidator.Validate(new UpdateProfileCommand(
            10, "Trần Văn Nam", "0912 345 678", new DateOnly(1999, 10, 15), "OTHER"));

        Assert.Null(error);
    }

    [Theory]
    [InlineData(0, "Nguyễn An", "0912345678", "MALE")]
    [InlineData(10, " ", "0912345678", "MALE")]
    [InlineData(10, "Nguyễn An", "12345", "MALE")]
    [InlineData(10, "Nguyễn An", "0912345678", "UNKNOWN")]
    public void UpdateProfileValidator_WhenInvalidFields_ShouldReturnValidationFailed(
        long userId, string fullName, string? phone, string? gender)
    {
        var error = UpdateProfileValidator.Validate(new UpdateProfileCommand(userId, fullName, phone, null, gender));

        Assert.NotNull(error);
        Assert.Equal(IdentityErrors.ValidationFailed, error.Code);
    }

    [Fact]
    public void UpdateProfileValidator_WhenDateOfBirthInFutureOrBefore1900_ShouldReturnValidationFailed()
    {
        var future = UpdateProfileValidator.Validate(new UpdateProfileCommand(
            10, "Nguyễn An", null, DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)), null));
        var tooOld = UpdateProfileValidator.Validate(new UpdateProfileCommand(
            10, "Nguyễn An", null, new DateOnly(1899, 12, 31), null));

        Assert.Equal(IdentityErrors.ValidationFailed, future?.Code);
        Assert.Equal(IdentityErrors.ValidationFailed, tooOld?.Code);
    }
}
