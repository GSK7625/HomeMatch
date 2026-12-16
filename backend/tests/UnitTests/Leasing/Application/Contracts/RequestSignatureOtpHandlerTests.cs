using HomeMatch.Modules.Leasing.Application.Commands.RequestSignatureOtp;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Caching.Memory;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class RequestSignatureOtpHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    private static Contract CreatePendingContract()
    {
        var contract = Contract.Create("HD-OTP-REQ", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 20;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));
        return contract;
    }

    [Fact]
    public async Task HandleAsync_WhenContractNotFound_ShouldReturnNotFound()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(),
            new FakeUsersReader(),
            new FakeOtpService("123456"),
            new FakeEmailService(),
            cache);

        var result = await handler.HandleAsync(new RequestSignatureOtpCommand(999, 301));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenStatusNotPendingSignature_ShouldReturnInvalidStatusTransition()
    {
        var contract = Contract.Create("HD-DRAFT", 101, 301, 201, Start, End, 4_500_000, 4_500_000).Value;
        contract.Id = 20;
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(contract),
            new FakeUsersReader(),
            new FakeOtpService("123456"),
            new FakeEmailService(),
            cache);

        var result = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 301));

        Assert.True(result.IsFailure);
        Assert.Equal("Leasing.InvalidStatusTransition", result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenSignatureWindowExpired_ShouldReturnSignatureExpired()
    {
        var contract = CreatePendingContract();
        contract.SignatureExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(contract),
            new FakeUsersReader(),
            new FakeOtpService("123456"),
            new FakeEmailService(),
            cache);

        var result = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 301));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.SignatureExpired.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenActorUnauthorizedOrAlreadySigned_ShouldFailAppropriately()
    {
        var contract = CreatePendingContract();
        contract.SignByLandlord("hash-1", DateTimeOffset.UtcNow);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(contract),
            new FakeUsersReader(),
            new FakeOtpService("123456"),
            new FakeEmailService(),
            cache);

        var outsider = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 999));
        var alreadySigned = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 201));

        Assert.Equal(LeasingErrors.UnauthorizedSigner.Code, outsider.Error.Code);
        Assert.Equal(LeasingErrors.AlreadySignedByParty.Code, alreadySigned.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenUserEmailMissing_ShouldReturnUserEmailNotFound()
    {
        var users = new FakeUsersReader();
        users.RemoveUser(301);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(CreatePendingContract()),
            users,
            new FakeOtpService("123456"),
            new FakeEmailService(),
            cache);

        var result = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 301));

        Assert.True(result.IsFailure);
        Assert.Equal(LeasingErrors.UserEmailNotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task HandleAsync_WhenValidAndRepeatedWithin60Seconds_ShouldSendMaskedEmailThenEnforceCooldown()
    {
        var emailService = new FakeEmailService();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new RequestSignatureOtpHandler(
            new FakeContractRepository(CreatePendingContract()),
            new FakeUsersReader(),
            new FakeOtpService("888999"),
            emailService,
            cache);

        var first = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 301));
        Assert.True(first.IsSuccess);
        Assert.Equal("t***@test.vn", first.Value.MaskedEmail);
        Assert.Single(emailService.OtpEmailsSent);
        Assert.Equal(("tenant@test.vn", "HD-OTP-REQ", "888999"), emailService.OtpEmailsSent[0]);

        var second = await handler.HandleAsync(new RequestSignatureOtpCommand(20, 301));
        Assert.True(second.IsFailure);
        Assert.Equal("Leasing.OtpCooldownActive", second.Error.Code);
        Assert.Single(emailService.OtpEmailsSent);
    }
}
