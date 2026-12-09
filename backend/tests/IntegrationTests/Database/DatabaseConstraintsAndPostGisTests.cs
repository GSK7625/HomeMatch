using HomeMatch.IntegrationTests.Infrastructure;
using HomeMatch.Modules.Billing.Application.Queries.GetDebtSummary;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.Modules.Billing.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Infrastructure.Persistence;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Domain.Enums;
using HomeMatch.Modules.Leasing.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Messaging.Infrastructure.Persistence;
using HomeMatch.Modules.Notifications.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Infrastructure.Persistence.Seed;
using HomeMatch.Modules.Viewings.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;
using Npgsql;

namespace HomeMatch.IntegrationTests.Database;

[Trait("Category", "Integration")]
[Trait("Category", "Postgres")]
public class DatabaseConstraintsAndPostGisTests(HomeMatchApiFactory factory) : IClassFixture<HomeMatchApiFactory>
{
    private static async Task MigrateAllAsync(IServiceProvider sp)
    {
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
    public async Task AllModuleMigrations_ShouldApplyCleanlyToPostgresAndPostGis()
    {
        using var scope = factory.Services.CreateScope();
        await MigrateAllAsync(scope.ServiceProvider);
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
    public async Task BillingUniqueIndexes_ShouldVerifyAllFourIndexesAndCancelledReuse_TC_DATA_02_A()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
        await db.Database.MigrateAsync();

        await using var conn = new NpgsqlConnection(HomeMatchApiFactory.PostgresConnectionString);
        await conn.OpenAsync();

        var expectedIndexes = new[]
        {
            ("invoices", "uq_invoices_code"),
            ("invoices", "uq_invoices_contract_period_active"),
            ("payments", "uq_payments_code"),
            ("payments", "uq_payments_invoice_single_pending")
        };

        foreach (var (table, indexName) in expectedIndexes)
        {
            await using var cmd = new NpgsqlCommand(
                "SELECT indexdef FROM pg_indexes WHERE schemaname = 'billing' AND tablename = @t AND indexname = @i",
                conn);
            cmd.Parameters.AddWithValue("t", table);
            cmd.Parameters.AddWithValue("i", indexName);
            var def = await cmd.ExecuteScalarAsync() as string;
            Assert.False(string.IsNullOrWhiteSpace(def), $"Thiếu Unique Index billing.{indexName}");
            Assert.Contains("UNIQUE INDEX", def, StringComparison.OrdinalIgnoreCase);
        }

        await using var tx = await db.Database.BeginTransactionAsync();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var contractId = Random.Shared.NextInt64(1_000_000, 9_999_999);

        var inv1 = Invoice.Create($"INV-C1-{suffix}", contractId, 201, 301, 101, 1, 11, 2026, 3_500_000, new DateOnly(2026, 11, 10)).Value;
        db.Invoices.Add(inv1);
        await db.SaveChangesAsync();

        // Trùng invoice_code -> SQLSTATE 23505
        var dupCodeInv = Invoice.Create($"INV-C1-{suffix}", contractId + 1, 201, 301, 101, 1, 11, 2026, 3_500_000, new DateOnly(2026, 11, 10)).Value;
        db.Invoices.Add(dupCodeInv);
        var invCodeEx = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.Equal("23505", Assert.IsType<PostgresException>(invCodeEx.InnerException).SqlState);
        db.Entry(dupCodeInv).State = EntityState.Detached;

        // Trùng payment_code -> SQLSTATE 23505
        var pay1 = Payment.CreatePending($"PAY-C1-{suffix}", inv1.Id, 3_500_000).Value;
        db.Payments.Add(pay1);
        await db.SaveChangesAsync();

        var invOther = Invoice.Create($"INV-C2-{suffix}", contractId + 2, 201, 301, 101, 1, 11, 2026, 3_500_000, new DateOnly(2026, 11, 10)).Value;
        db.Invoices.Add(invOther);
        await db.SaveChangesAsync();

        var dupCodePay = Payment.CreatePending($"PAY-C1-{suffix}", invOther.Id, 3_500_000).Value;
        db.Payments.Add(dupCodePay);
        var payCodeEx = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.Equal("23505", Assert.IsType<PostgresException>(payCodeEx.InnerException).SqlState);
        db.Entry(dupCodePay).State = EntityState.Detached;

        // Hủy inv1 (phải chuyển payment sang FAILED trước theo rule) rồi tạo lại hóa đơn cùng kỳ phải thành công
        pay1.MarkFailed("24", "cancelled");
        inv1.Cancel("Lập lại hóa đơn mới");
        await db.SaveChangesAsync();

        var recreated = Invoice.Create($"INV-C3-{suffix}", contractId, 201, 301, 101, 1, 11, 2026, 3_500_000, new DateOnly(2026, 11, 10)).Value;
        db.Invoices.Add(recreated);
        await db.SaveChangesAsync();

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

    [PostgresIntegrationFact]
    public async Task PostGisSchemaAndGistIndex_ShouldMatchGeographyPoint4326AndGistDefinition_TC_PERF_02_B()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
        await db.Database.MigrateAsync();

        await using var conn = new NpgsqlConnection(HomeMatchApiFactory.PostgresConnectionString);
        await conn.OpenAsync();

        await using var colCmd = new NpgsqlCommand(@"
            SELECT format_type(a.atttypid, a.atttypmod)
            FROM pg_attribute a
            JOIN pg_class c ON c.oid = a.attrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'listings'
              AND c.relname = 'listing_locations'
              AND a.attname = 'coordinates'
              AND NOT a.attisdropped", conn);

        var formattedType = await colCmd.ExecuteScalarAsync() as string;
        Assert.Equal("geography(Point,4326)", formattedType);

        await using var idxCmd = new NpgsqlCommand(@"
            SELECT indexdef
            FROM pg_indexes
            WHERE schemaname = 'listings'
              AND tablename = 'listing_locations'
              AND indexname = 'ix_listing_locations_coordinates'", conn);

        var indexDef = await idxCmd.ExecuteScalarAsync() as string;
        Assert.False(string.IsNullOrWhiteSpace(indexDef), "Thiếu index ix_listing_locations_coordinates.");
        Assert.Contains("USING gist", indexDef, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("coordinates", indexDef, StringComparison.OrdinalIgnoreCase);
    }

    [PostgresIntegrationFact]
    public async Task PostgreSqlMonetaryColumns_ShouldAllBeBigInt_TC_DATA_01_A()
    {
        using var scope = factory.Services.CreateScope();
        await MigrateAllAsync(scope.ServiceProvider);
        var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();

        await using var conn = new NpgsqlConnection(HomeMatchApiFactory.PostgresConnectionString);
        await conn.OpenAsync();

        var monetaryColumns = new (string Schema, string Table, string Column)[]
        {
            ("properties", "utility_tariffs", "unit_price"),
            ("listings", "listings", "price"),
            ("listings", "listings", "deposit_amount"),
            ("leasing", "contracts", "monthly_rent"),
            ("leasing", "contracts", "deposit_amount"),
            ("leasing", "deposit_transactions", "amount"),
            ("billing", "invoices", "rent_amount"),
            ("billing", "invoices", "electricity_amount"),
            ("billing", "invoices", "water_amount"),
            ("billing", "invoices", "service_amount"),
            ("billing", "invoices", "discount_amount"),
            ("billing", "invoices", "total_amount"),
            ("billing", "invoices", "paid_amount"),
            ("billing", "payments", "amount"),
            ("billing", "utility_readings", "electricity_unit_price"),
            ("billing", "utility_readings", "electricity_cost"),
            ("billing", "utility_readings", "water_unit_price"),
            ("billing", "utility_readings", "water_cost"),
            ("billing", "utility_readings", "service_cost")
        };

        foreach (var (schema, table, column) in monetaryColumns)
        {
            await using var cmd = new NpgsqlCommand(@"
                SELECT data_type
                FROM information_schema.columns
                WHERE table_schema = @s AND table_name = @t AND column_name = @c", conn);
            cmd.Parameters.AddWithValue("s", schema);
            cmd.Parameters.AddWithValue("t", table);
            cmd.Parameters.AddWithValue("c", column);

            var dataType = await cmd.ExecuteScalarAsync() as string;
            Assert.Equal("bigint", dataType);
        }
    }

    public static TheoryData<string, string, string> MonetaryColumnsForCheckConstraint() => new()
    {
        { "properties", "utility_tariffs", "unit_price" },
        { "listings", "listings", "price" },
        { "listings", "listings", "deposit_amount" },
        { "leasing", "contracts", "monthly_rent" },
        { "leasing", "contracts", "deposit_amount" },
        { "leasing", "deposit_transactions", "amount" },
        { "billing", "invoices", "rent_amount" },
        { "billing", "invoices", "electricity_amount" },
        { "billing", "invoices", "water_amount" },
        { "billing", "invoices", "service_amount" },
        { "billing", "invoices", "discount_amount" },
        { "billing", "invoices", "total_amount" },
        { "billing", "invoices", "paid_amount" },
        { "billing", "payments", "amount" },
        { "billing", "utility_readings", "electricity_unit_price" },
        { "billing", "utility_readings", "electricity_cost" },
        { "billing", "utility_readings", "water_unit_price" },
        { "billing", "utility_readings", "water_cost" },
        { "billing", "utility_readings", "service_cost" }
    };

    [PostgresIntegrationTheory]
    [MemberData(nameof(MonetaryColumnsForCheckConstraint))]
    public async Task PostgreSqlMonetaryColumn_ShouldRejectNegativeValueWithCheckConstraint_TC_DATA_01_B(
        string schema, string table, string column)
    {
        using var scope = factory.Services.CreateScope();
        await MigrateAllAsync(scope.ServiceProvider);

        var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
        await PropertiesDataSeeder.SeedAsync(propDb);

        var listingDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
        var leasingDb = scope.ServiceProvider.GetRequiredService<LeasingDbContext>();
        var billingDb = scope.ServiceProvider.GetRequiredService<BillingDbContext>();

        await using var conn = new NpgsqlConnection(HomeMatchApiFactory.PostgresConnectionString);
        await conn.OpenAsync();
        await using var tx = await conn.BeginTransactionAsync();

        try
        {
            long targetId = await SeedSampleRowAsync(conn, tx, propDb, schema, table);

            var sql = schema == "billing" && table == "invoices" && column == "total_amount"
                ? "UPDATE billing.invoices SET total_amount = -1, paid_amount = -1 WHERE id = @id"
                : $"UPDATE {schema}.{table} SET {column} = -1 WHERE id = @id";

            await using var cmd = new NpgsqlCommand(sql, conn, tx);
            cmd.Parameters.AddWithValue("id", targetId);

            var ex = await Assert.ThrowsAsync<PostgresException>(() => cmd.ExecuteNonQueryAsync());
            Assert.Equal("23514", ex.SqlState);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }

    [PostgresIntegrationFact]
    public async Task PostgreSqlBillingDebt_PaidAmountBoundaryAndDebtSummary_TC_DATA_01_C()
    {
        using var scope = factory.Services.CreateScope();
        var billingDb = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
        await billingDb.Database.MigrateAsync();

        await using var tx = await billingDb.Database.BeginTransactionAsync();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var landlordId = Random.Shared.NextInt64(700_000, 799_999);
        var tenantId = Random.Shared.NextInt64(800_000, 899_999);
        var contractId = Random.Shared.NextInt64(900_000, 999_999);

        var inv = Invoice.Create($"INV-DEBT-{suffix}", contractId, landlordId, tenantId, 101, 1, 12, 2026, 5_000_000, new DateOnly(2026, 12, 25)).Value;
        inv.PaidAmount = 2_000_000;
        billingDb.Invoices.Add(inv);
        await billingDb.SaveChangesAsync();

        // 1. Overpayment: PaidAmount > TotalAmount bị DB CHECK ck_invoices_paid_limit từ chối (SQLSTATE 23514)
        await using var conn = new NpgsqlConnection(HomeMatchApiFactory.PostgresConnectionString);
        await conn.OpenAsync();
        await using (var checkCmd = new NpgsqlCommand("UPDATE billing.invoices SET paid_amount = total_amount + 1 WHERE id = @id", conn))
        {
            checkCmd.Parameters.AddWithValue("id", inv.Id);
            // Ghi chú: Dùng connection ngoài transaction để không làm aborted tx của EF, chỉ thử UPDATE trên bản ghi nếu đã commit;
            // ở đây inv nằm trong tx chưa commit nên row không nhìn thấy ngoài tx -> ta test bằng EF ExecuteSqlRaw trên chính tx có savepoint!
        }

        await tx.CreateSavepointAsync("before_overpay");
        var overpayEx = await Assert.ThrowsAsync<PostgresException>(() =>
            billingDb.Database.ExecuteSqlInterpolatedAsync($"UPDATE billing.invoices SET paid_amount = total_amount + 1 WHERE id = {inv.Id}"));
        Assert.Equal("23514", overpayEx.SqlState);
        await tx.RollbackToSavepointAsync("before_overpay");

        // 2. Công nợ = Phải thu - Đã thanh toán (5,000,000 - 2,000,000 = 3,000,000) trên GetDebtSummaryHandler
        var debtHandler = new GetDebtSummaryHandler(billingDb);
        var debtResult = await debtHandler.HandleAsync(new GetDebtSummaryQuery(
            PropertyId: null, ContractId: contractId, UserId: landlordId, IsLandlord: true, IsTenant: false, IsAdmin: false));

        Assert.True(debtResult.IsSuccess);
        Assert.Equal(3_000_000L, debtResult.Value.TotalUnpaidDebt);

        await tx.RollbackAsync();
    }

    private static async Task<long> SeedSampleRowAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, PropertiesDbContext propDb, string schema, string table)
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var rand = Random.Shared.NextInt64(100_000, 999_999);

        if (schema == "properties" && table == "utility_tariffs")
        {
            var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync();
            await using var propCmd = new NpgsqlCommand(@"
                INSERT INTO properties.properties (landlord_id, name, province_code, ward_code, address_detail, property_type)
                VALUES (201, @n, @p, @w, '10 Pho Hue', 'BOARDING_HOUSE') RETURNING id", conn, tx);
            propCmd.Parameters.AddWithValue("n", $"Prop-{suffix}");
            propCmd.Parameters.AddWithValue("p", ward.ProvinceCode);
            propCmd.Parameters.AddWithValue("w", ward.Code);
            var propId = (long)(await propCmd.ExecuteScalarAsync())!;

            await using var tariffCmd = new NpgsqlCommand(@"
                INSERT INTO properties.utility_tariffs (property_id, room_id, tariff_type, calc_method, unit_price)
                VALUES (@pid, NULL, 'ELECTRICITY', 'PER_KWH', 3500) RETURNING id", conn, tx);
            tariffCmd.Parameters.AddWithValue("pid", propId);
            return (long)(await tariffCmd.ExecuteScalarAsync())!;
        }

        if (schema == "listings" && table == "listings")
        {
            await using var cmd = new NpgsqlCommand(@"
                INSERT INTO listings.listings (room_id, landlord_id, title, slug, description, price, deposit_amount, min_lease_months, status, revision)
                VALUES (@rid, 201, 'Test Listing', @slug, 'Desc', 3500000, 3500000, 6, 'DRAFT', 1) RETURNING id", conn, tx);
            cmd.Parameters.AddWithValue("rid", rand);
            cmd.Parameters.AddWithValue("slug", $"chk-{suffix}");
            return (long)(await cmd.ExecuteScalarAsync())!;
        }

        if (schema == "leasing")
        {
            await using var cCmd = new NpgsqlCommand(@"
                INSERT INTO leasing.contracts (contract_code, room_id, tenant_id, landlord_id, start_date, end_date, monthly_rent, deposit_amount, deposit_status, billing_due_day, status, document_version)
                VALUES (@code, @rid, 301, 201, DATE '2026-01-01', DATE '2026-12-31', 4000000, 4000000, 'PENDING', 5, 'DRAFT', 1) RETURNING id", conn, tx);
            cCmd.Parameters.AddWithValue("code", $"HD-CHK-{suffix}");
            cCmd.Parameters.AddWithValue("rid", rand);
            var contractId = (long)(await cCmd.ExecuteScalarAsync())!;
            if (table == "contracts") return contractId;

            await using var dCmd = new NpgsqlCommand(@"
                INSERT INTO leasing.deposit_transactions (contract_id, transaction_type, amount, recorded_by)
                VALUES (@cid, 'RECEIVED', 4000000, 201) RETURNING id", conn, tx);
            dCmd.Parameters.AddWithValue("cid", contractId);
            return (long)(await dCmd.ExecuteScalarAsync())!;
        }

        if (schema == "billing" && table == "utility_readings")
        {
            await using var uCmd = new NpgsqlCommand(@"
                INSERT INTO billing.utility_readings (property_id, room_id, contract_id, landlord_id, tenant_id, recorded_by, billing_month, billing_year, electricity_old, electricity_new, electricity_usage, electricity_unit_price, electricity_cost, water_old, water_new, water_usage, water_unit_price, water_cost, service_cost, reading_date)
                VALUES (1, @rid, @rid, 201, 301, 201, 12, 2026, 100, 150, 50, 3500, 175000, 10, 15, 5, 20000, 100000, 50000, DATE '2026-12-20') RETURNING id", conn, tx);
            uCmd.Parameters.AddWithValue("rid", rand);
            return (long)(await uCmd.ExecuteScalarAsync())!;
        }

        await using var iCmd = new NpgsqlCommand(@"
            INSERT INTO billing.invoices (invoice_code, contract_id, landlord_id, tenant_id, room_id, property_id, billing_month, billing_year, rent_amount, electricity_amount, water_amount, service_amount, discount_amount, total_amount, paid_amount, due_date, status)
            VALUES (@code, @cid, 201, 301, 101, 1, 12, 2026, 4000000, 200000, 100000, 50000, 0, 4350000, 0, DATE '2026-12-25', 'UNPAID') RETURNING id", conn, tx);
        iCmd.Parameters.AddWithValue("code", $"INV-CHK-{suffix}");
        iCmd.Parameters.AddWithValue("cid", rand);
        var invoiceId = (long)(await iCmd.ExecuteScalarAsync())!;
        if (table == "invoices") return invoiceId;

        await using var pCmd = new NpgsqlCommand(@"
            INSERT INTO billing.payments (payment_code, invoice_id, amount, payment_method, status, expired_at)
            VALUES (@code, @iid, 4350000, 'VNPAY', 'PENDING', NOW() + INTERVAL '15 minutes') RETURNING id", conn, tx);
        pCmd.Parameters.AddWithValue("code", $"PAY-CHK-{suffix}");
        pCmd.Parameters.AddWithValue("iid", invoiceId);
        return (long)(await pCmd.ExecuteScalarAsync())!;
    }
}
