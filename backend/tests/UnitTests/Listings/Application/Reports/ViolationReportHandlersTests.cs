using HomeMatch.Modules.Listings.Application.Features.Reports;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.UnitTests.Listings.Fakes;

namespace HomeMatch.UnitTests.Listings.Application.Reports;

[Trait("Category", "Unit")]
public class ViolationReportHandlersTests
{
    [Fact]
    public async Task ViolationReport_CreateAndResolveWithHideListing_ShouldHideListing()
    {
        var listing = new Listing { Id = 15, LandlordId = 2, RoomId = 5, Title = "Phong tro A", Status = "PUBLISHED" };
        var listingsRepo = new FakeListingRepository(listing);
        var reportsRepo = new FakeViolationReportRepository();
        var users = new FakeListingsIdentityReader();

        var createHandler = new CreateViolationReportHandler(reportsRepo, listingsRepo, users);
        var created = await createHandler.HandleAsync(new CreateViolationReportCommand(
            ReporterUserId: 3,
            TargetType: "LISTING",
            TargetId: 15,
            ListingId: 15,
            Reason: "Tin dang lua dao",
            Description: "Yeu cau coc truoc khi xem",
            EvidenceUrl: "https://example.com/proof.png"));

        Assert.True(created.IsSuccess);
        Assert.Equal("PENDING", created.Value.Status);

        var resolveHandler = new ResolveViolationReportHandler(reportsRepo, listingsRepo, users);
        var resolved = await resolveHandler.HandleAsync(new ResolveViolationReportCommand(
            AdminId: 1,
            ReportId: created.Value.Id,
            Resolution: "RESOLVED",
            AdminNote: "Da xac minh vi pham",
            HideListing: true));

        Assert.True(resolved.IsSuccess);
        Assert.Equal("RESOLVED", resolved.Value.Status);
        Assert.Equal("HIDDEN", listing.Status);

        var secondResolve = await resolveHandler.HandleAsync(new ResolveViolationReportCommand(1, created.Value.Id, "DISMISSED", null, false));
        Assert.True(secondResolve.IsFailure);
        Assert.Equal("Report.AlreadyResolved", secondResolve.Error.Code);
    }
}
