using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.Modules.Billing.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Infrastructure.Persistence;
using HomeMatch.Modules.Leasing.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Messaging.Infrastructure.Persistence;
using HomeMatch.Modules.Notifications.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using HomeMatch.Modules.Viewings.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;

namespace HomeMatch.IntegrationTests;

public sealed class PostgresIntegrationFactAttribute : FactAttribute
{
    public PostgresIntegrationFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(HomeMatchApiFactory.PostgresConnectionString))
        {
            Skip = "Bỏ qua do chưa cấu hình biến môi trường TEST_CONNECTION_STRING trỏ tới PostgreSQL/PostGIS.";
        }
    }
}

public class DatabaseConstraintsAndPostGisTests(HomeMatchApiFactory factory) : IClassFixture<HomeMatchApiFactory>
{
    [PostgresIntegrationFact]
    public async Task AllModuleMigrations_ShouldApplyCleanlyToPostgresAndPostGis()
    {
        using var scope = factory.Services.CreateScope();
        var sp = scope.ServiceProvider;

        await sp.GetRequiredService<IdentityDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<PropertiesDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<ListingsDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<ViewingsDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<MessagingDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<LeasingDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<BillingDbContext>().Database.MigrateAsync();
        await sp.GetRequiredService<NotificationsDbContext>().Database.MigrateAsync();
    }

    [PostgresIntegrationFact]
    public async Task BillingUniqueIndexes_ShouldRejectDuplicateActiveInvoiceAndPendingPayment()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
        await db.Database.MigrateAsync();

        await using var tx = await db.Database.BeginTransactionAsync();

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var contractId = Random.Shared.NextInt64(100_000, 999_999);

        var inv1 = Invoice.Create($"INV-IT1-{suffix}", contractId, 201, 301, 101, 1, 12, 2026, 4_000_000, new DateOnly(2026, 12, 10)).Value;
        db.Invoices.Add(inv1);
        await db.SaveChangesAsync();

        // Trùng (ContractId, BillingMonth, BillingYear) chưa hủy -> phải ném DbUpdateException
        var invDup = Invoice.Create($"INV-IT2-{suffix}", contractId, 201, 301, 101, 1, 12, 2026, 4_000_000, new DateOnly(2026, 12, 10)).Value;
        db.Invoices.Add(invDup);
        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        db.Entry(invDup).State = EntityState.Detached;

        // Trùng 2 payment PENDING trên cùng InvoiceId -> phải ném DbUpdateException
        var pay1 = Payment.CreatePending($"PAY-IT1-{suffix}", inv1.Id, 4_000_000).Value;
        db.Payments.Add(pay1);
        await db.SaveChangesAsync();

        var payDup = Payment.CreatePending($"PAY-IT2-{suffix}", inv1.Id, 4_000_000).Value;
        db.Payments.Add(payDup);
        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());

        await tx.RollbackAsync();
    }

    [PostgresIntegrationFact]
    public async Task PostGisSpatialSearch_ShouldFilterListingsWithinRadius()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
        await db.Database.MigrateAsync();

        await using var tx = await db.Database.BeginTransactionAsync();

        var uniqueRoomId = Random.Shared.NextInt64(100_000, 999_999);
        var listing = new Listing
        {
            RoomId = uniqueRoomId,
            LandlordId = 201,
            Title = "Phòng PostGIS Test",
            Slug = $"postgis-test-{uniqueRoomId}",
            Description = "Kiểm tra ST_DWithin",
            Price = 4_000_000,
            DepositAmount = 4_000_000,
            MinLeaseMonths = 6,
            Status = "PUBLISHED",
            Revision = 1
        };

        var hoanKiemPoint = new Point(105.8542, 21.0285) { SRID = 4326 };
        db.ListingLocations.Add(new ListingLocation { Listing = listing, Coordinates = hoanKiemPoint });
        await db.SaveChangesAsync();

        // Trong bán kính 1000m quanh Hoàn Kiếm -> tìm thấy
        var nearCenter = new Point(105.8550, 21.0290) { SRID = 4326 };
        var foundNear = await db.ListingLocations
            .AnyAsync(l => l.ListingId == listing.Id && l.Coordinates != null && l.Coordinates.IsWithinDistance(nearCenter, 1000));
        Assert.True(foundNear);

        // Cách xa ~10km (Hà Đông) với bán kính 1000m -> không thấy
        var farCenter = new Point(105.7800, 20.9700) { SRID = 4326 };
        var foundFar = await db.ListingLocations
            .AnyAsync(l => l.ListingId == listing.Id && l.Coordinates != null && l.Coordinates.IsWithinDistance(farCenter, 1000));
        Assert.False(foundFar);

        await tx.RollbackAsync();
    }
}
