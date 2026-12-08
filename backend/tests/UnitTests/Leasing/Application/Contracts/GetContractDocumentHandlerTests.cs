using HomeMatch.Modules.Leasing.Application.Queries.GetContractDocumentUrl;
using HomeMatch.Modules.Leasing.Domain.Constants;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.UnitTests.Leasing.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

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
}
