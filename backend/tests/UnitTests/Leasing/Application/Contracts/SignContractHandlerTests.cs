using HomeMatch.Modules.Leasing.Application.Commands.SignContract;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class SignContractHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    [Fact]
    public async Task SignContractHandler_WhenWrongOtpFiveTimes_ShouldLockoutOnSixthAttempt()
    {
        var contract = Contract.Create("HD-OTP-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 55;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));

        var repo = new FakeContractRepository(contract);
        var otp = new FakeOtpService(validOtp: "123456");
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new SignContractHandler(
            repo,
            otp,
            new FakeUsersReader(),
            new FakeNotifications(),
            new FakeEmailService(),
            NullLogger<SignContractHandler>.Instance,
            cache);

        for (int i = 0; i < 5; i++)
        {
            var failRes = await handler.HandleAsync(new SignContractCommand(55, 301, "doc-hash", "000000"));
            Assert.True(failRes.IsFailure);
            Assert.Equal(LeasingErrors.InvalidOtp.Code, failRes.Error.Code);
        }

        // 6th attempt even with valid OTP is locked out
        var lockedRes = await handler.HandleAsync(new SignContractCommand(55, 301, "doc-hash", "123456"));
        Assert.True(lockedRes.IsFailure);
        Assert.Equal(LeasingErrors.TooManyOtpAttempts.Code, lockedRes.Error.Code);
    }

    [Fact]
    public async Task SignContractHandler_WhenBothPartiesSign_ShouldMarkSignedAndPreventDuplicateSign()
    {
        var contract = Contract.Create("HD-SIGN-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 77;
        contract.SendForSignature(DateTimeOffset.UtcNow.AddDays(2));

        var repo = new FakeContractRepository(contract);
        var otp = new FakeOtpService(validOtp: "654321");
        var notifications = new FakeNotifications();
        var emailService = new FakeEmailService();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var handler = new SignContractHandler(
            repo,
            otp,
            new FakeUsersReader(),
            notifications,
            emailService,
            NullLogger<SignContractHandler>.Instance,
            cache);

        var landlordSign = await handler.HandleAsync(new SignContractCommand(77, 201, "hash-xyz", "654321"));
        Assert.True(landlordSign.IsSuccess);
        Assert.Equal(ContractStatus.PendingSignature, landlordSign.Value.Status);

        // Landlord cannot sign twice
        var duplicateSign = await handler.HandleAsync(new SignContractCommand(77, 201, "hash-xyz", "654321"));
        Assert.True(duplicateSign.IsFailure);
        Assert.Equal(LeasingErrors.AlreadySignedByParty.Code, duplicateSign.Error.Code);

        // Tenant signs -> Signed
        var tenantSign = await handler.HandleAsync(new SignContractCommand(77, 301, "hash-xyz", "654321"));
        Assert.True(tenantSign.IsSuccess);
        Assert.Equal(ContractStatus.Signed, tenantSign.Value.Status);
        Assert.Equal(2, notifications.Published.Count);
        Assert.Equal(2, emailService.SignedEmailsSent);
    }
}
