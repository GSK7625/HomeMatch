using HomeMatch.Modules.Leasing.Application.Queries.GetContractDocumentUrl;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Infrastructure.Services;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace HomeMatch.UnitTests.Leasing.Application.Contracts;

[Trait("Category", "Unit")]
public class GetContractDocumentHandlerTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    [Fact]
    public async Task GetContractDocumentHandler_ShouldEnforceAuthorizationAndRequireUploadedFile()
    {
        var contract = Contract.Create("HD-DOC-01", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 88;
        var repo = new FakeContractRepository(contract);
        var storage = new FakeContractStorage();
        var handler = new GetContractDocumentHandler(repo, storage, NullLogger<GetContractDocumentHandler>.Instance);

        // Unauthorized user
        var forbidden = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 999));
        Assert.True(forbidden.IsFailure);
        Assert.Equal(LeasingErrors.Forbidden.Code, forbidden.Error.Code);

        // Missing file
        var missingFile = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 301));
        Assert.True(missingFile.IsFailure);
        Assert.Equal("Leasing.DocumentNotUploadedYet", missingFile.Error.Code);

        // Valid presigned URL for tenant
        contract.ContractFileUrl = "contracts/88/v1/HD-DOC-01.pdf";
        var ok = await handler.HandleAsync(new GetContractDocumentQuery(88, ActorId: 301));
        Assert.True(ok.IsSuccess);
        Assert.Contains("contracts/88/v1/HD-DOC-01.pdf", ok.Value.DownloadUrl);
    }

    [Fact]
    public async Task GetContractDocumentHandler_PresignedUrlExpiration_ShouldNotExceed15Minutes_TC_SEC_04_C()
    {
        var contract = Contract.Create("HD-DOC-NFR", 101, 301, 201, Start, End, 5_000_000, 5_000_000).Value;
        contract.Id = 89;
        contract.ContractFileUrl = "contracts/89/v1/HD-DOC-NFR.pdf";

        var repo = new FakeContractRepository(contract);
        var storage = new FakeContractStorage();
        var handler = new GetContractDocumentHandler(repo, storage, NullLogger<GetContractDocumentHandler>.Instance);

        var before = DateTimeOffset.UtcNow;
        var result = await handler.HandleAsync(new GetContractDocumentQuery(89, ActorId: 301));

        Assert.True(result.IsSuccess);
        Assert.NotNull(storage.LastRequestedExpiry);
        Assert.True(
            storage.LastRequestedExpiry <= TimeSpan.FromMinutes(15),
            $"Thời hạn Pre-signed URL ({storage.LastRequestedExpiry.Value.TotalMinutes:F1} phút) vượt ngưỡng NFR-SEC-04 (<= 15 phút).");
        Assert.True(
            result.Value.ExpiresAt - before <= TimeSpan.FromMinutes(15).Add(TimeSpan.FromSeconds(5)),
            $"ExpiresAt ({result.Value.ExpiresAt}) vượt quá 15 phút kể từ thời điểm cấp.");
    }

    [Fact]
    public async Task R2DocumentStorageService_GetPresignedDownloadUrl_ShouldSetAmzExpiresWithinRequestedWindow_TC_SEC_04_C()
    {
        var settings = Options.Create(new R2Settings
        {
            AccountId = "test-account-id",
            BucketName = "homematch-contracts-private",
            AccessKeyId = "test-access-key",
            SecretAccessKey = "test-secret-key"
        });
        var service = new R2DocumentStorageService(settings, NullLogger<R2DocumentStorageService>.Instance);

        var url = await service.GetPresignedDownloadUrlAsync("contracts/89/v1/HD-DOC-NFR.pdf", TimeSpan.FromMinutes(15));
        var uri = new Uri(url);
        Assert.Contains("X-Amz-Expires=", uri.Query);
        Assert.Contains("X-Amz-Signature=", uri.Query);

        var expiresParam = uri.Query.TrimStart('?')
            .Split('&')
            .First(p => p.StartsWith("X-Amz-Expires=", StringComparison.Ordinal))
            .Split('=')[1];
        var seconds = int.Parse(expiresParam);
        Assert.InRange(seconds, 1, 900);
    }
}
