using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HomeMatch.IntegrationTests.Infrastructure;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.Modules.Billing.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Modules.Identity.Domain.Enums;
using HomeMatch.Modules.Identity.Infrastructure.Identity;
using HomeMatch.Modules.Identity.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Infrastructure.Persistence.Seed;
using HomeMatch.Modules.Leasing.Domain.Entities;
using HomeMatch.Modules.Leasing.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Messaging.Domain.Entities;
using HomeMatch.Modules.Messaging.Infrastructure.Persistence;
using HomeMatch.Modules.Notifications.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Infrastructure.Persistence.Seed;
using HomeMatch.Modules.Viewings.Domain.Entities;
using HomeMatch.Modules.Viewings.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NetTopologySuite.Geometries;
using Npgsql;

namespace HomeMatch.IntegrationTests.Security;

[Trait("Category", "Integration")]
[Trait("Category", "Postgres")]
public class NfrPostgresIntegrationTests
{
    private const string TestVnPayHashSecret = "HOMEMATCH_TEST_VNPAY_HASH_SECRET_KEY_32CHARS";

    private static async Task<(IsolatedApp App, NpgsqlConnectionStringBuilder DbConn)> CreateIsolatedAppAsync(
        Action<IServiceCollection>? configureTestServices = null)
    {
        var source = new NpgsqlConnectionStringBuilder(HomeMatchApiFactory.PostgresConnectionString);
        var dbName = "homematch_nfr_" + Guid.NewGuid().ToString("N");

        await using (var admin = new NpgsqlConnection(source.ConnectionString))
        {
            await admin.OpenAsync();
            await using var cmd = new NpgsqlCommand($"CREATE DATABASE \"{dbName}\"", admin);
            await cmd.ExecuteNonQueryAsync();
        }

        var testDb = new NpgsqlConnectionStringBuilder(source.ConnectionString)
        {
            Database = dbName,
            Pooling = false
        };

        var factory = new IsolatedWebFactory(testDb.ConnectionString, configureTestServices);
        using (var scope = factory.Services.CreateScope())
        {
            var sp = scope.ServiceProvider;
            await sp.GetRequiredService<IdentityDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<PropertiesDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<ListingsDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<ViewingsDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<MessagingDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<LeasingDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<BillingDbContext>().Database.MigrateAsync();
            await sp.GetRequiredService<NotificationsDbContext>().Database.MigrateAsync();

            await PropertiesDataSeeder.SeedAsync(sp.GetRequiredService<PropertiesDbContext>());
            await IdentityDataSeeder.SeedRolesAsync(sp);
        }

        return (new IsolatedApp(factory, source.ConnectionString, dbName), testDb);
    }

    private sealed class IsolatedWebFactory(
        string connectionString,
        Action<IServiceCollection>? configureExtra) : HomeMatchApiFactory
    {
        protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
            if (configureExtra is not null)
            {
                builder.ConfigureTestServices(configureExtra);
            }
        }
    }

    private sealed class IsolatedApp(
        WebApplicationFactory<Program> factory,
        string adminConnectionString,
        string databaseName) : IAsyncDisposable
    {
        public WebApplicationFactory<Program> Factory { get; } = factory;

        public HttpClient CreateAuthClient(long userId, string role)
        {
            var client = Factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer", HomeMatchApiFactory.CreateBearerToken(userId, role));
            return client;
        }

        public async ValueTask DisposeAsync()
        {
            await Factory.DisposeAsync();
            await using var admin = new NpgsqlConnection(adminConnectionString);
            await admin.OpenAsync();
            await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{databaseName}\" WITH (FORCE)", admin);
            await drop.ExecuteNonQueryAsync();
        }
    }

    [PostgresIntegrationFact]
    public async Task MapPins_HttpBoundaryOnRealPostgres_ShouldEnforceLimit1To300AndRejectOutOfRange_TC_PERF_02_C()
    {
        var (app, _) = await CreateIsolatedAppAsync();
        await using (app)
        {
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var listDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync(w => w.ProvinceCode == "01");

                var prop = new Property
                {
                    LandlordId = 201,
                    Name = "MapPin Scale House",
                    ProvinceCode = ward.ProvinceCode,
                    WardCode = ward.Code,
                    AddressDetail = "100 Pho Hue",
                    PropertyType = "BOARDING_HOUSE",
                    Latitude = 21.0285m,
                    Longitude = 105.8542m
                };
                propDb.Properties.Add(prop);
                await propDb.SaveChangesAsync();

                var now = DateTimeOffset.UtcNow;
                var rooms = new List<Room>(305);
                for (var i = 1; i <= 305; i++)
                {
                    rooms.Add(new Room
                    {
                        PropertyId = prop.Id,
                        RoomNumber = $"P.{i:D3}",
                        Floor = 1,
                        AreaSqm = 24m,
                        RoomType = "STUDIO",
                        MaxOccupants = 2,
                        Status = "AVAILABLE"
                    });
                }
                propDb.Rooms.AddRange(rooms);
                await propDb.SaveChangesAsync();

                for (var i = 0; i < rooms.Count; i++)
                {
                    var listing = new Listing
                    {
                        RoomId = rooms[i].Id,
                        LandlordId = 201,
                        Title = $"Pin {i + 1}",
                        Slug = $"pin-{i + 1}",
                        Description = "Map pin boundary test",
                        Price = 3_500_000,
                        DepositAmount = 3_500_000,
                        MinLeaseMonths = 6,
                        Status = "PUBLISHED",
                        PublishedAt = now,
                        ExpiresAt = now.AddDays(30)
                    };
                    listDb.Listings.Add(listing);
                    listDb.ListingLocations.Add(new ListingLocation
                    {
                        Listing = listing,
                        Coordinates = new Point(105.8542 + i * 0.0001, 21.0285 + i * 0.0001) { SRID = 4326 }
                    });
                }
                await listDb.SaveChangesAsync();
            }

            using var client = app.Factory.CreateClient();

            foreach (var validLimit in new[] { 1, 200, 300 })
            {
                var res = await client.GetAsync($"/api/v1/listings/map-pins?limit={validLimit}");
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
                using var json = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync());
                var data = json.RootElement.GetProperty("data");
                Assert.Equal(validLimit, data.GetProperty("items").GetArrayLength());
                Assert.True(data.GetProperty("items").GetArrayLength() <= 300);
                Assert.True(data.GetProperty("truncated").GetBoolean());
            }

            foreach (var invalidLimit in new[] { 0, -1, 301 })
            {
                var res = await client.GetAsync($"/api/v1/listings/map-pins?limit={invalidLimit}");
                Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
                using var json = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync());
                Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
                Assert.Equal("Listing.InvalidMapPinLimit", json.RootElement.GetProperty("error").GetProperty("code").GetString());
            }
        }
    }

    [PostgresIntegrationFact]
    public async Task IdorOwnership_Properties_LandlordBAccessingLandlordA_ShouldReturn403_TC_SEC_02_C()
    {
        var (app, _) = await CreateIsolatedAppAsync();
        await using (app)
        {
            long propId;
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync();
                var prop = new Property
                {
                    LandlordId = 201,
                    Name = "Landlord A Property",
                    ProvinceCode = ward.ProvinceCode,
                    WardCode = ward.Code,
                    AddressDetail = "12 Xuan Thuy",
                    PropertyType = "BOARDING_HOUSE"
                };
                propDb.Properties.Add(prop);
                await propDb.SaveChangesAsync();
                propId = prop.Id;
            }

            using var landlordBClient = app.CreateAuthClient(userId: 202, role: "Landlord");
            var res = await landlordBClient.GetAsync($"/api/v1/properties/{propId}");
            Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        }
    }

    [PostgresIntegrationFact]
    public async Task IdorOwnership_Listings_LandlordBAccessingLandlordA_ShouldReturn403_TC_SEC_02_C()
    {
        var (app, _) = await CreateIsolatedAppAsync();
        await using (app)
        {
            long listingId;
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var listDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync();
                var prop = new Property
                {
                    LandlordId = 201, Name = "House A", ProvinceCode = ward.ProvinceCode, WardCode = ward.Code,
                    AddressDetail = "12 Xuan Thuy", PropertyType = "BOARDING_HOUSE"
                };
                propDb.Properties.Add(prop);
                await propDb.SaveChangesAsync();

                var room = new Room { PropertyId = prop.Id, RoomNumber = "101", RoomType = "STUDIO", AreaSqm = 25m, MaxOccupants = 2 };
                propDb.Rooms.Add(room);
                await propDb.SaveChangesAsync();

                var listing = new Listing
                {
                    RoomId = room.Id, LandlordId = 201, Title = "Listing A", Slug = "listing-a",
                    Description = "Desc", Price = 3_000_000, DepositAmount = 3_000_000, MinLeaseMonths = 6, Status = "DRAFT"
                };
                listDb.Listings.Add(listing);
                await listDb.SaveChangesAsync();
                listingId = listing.Id;
            }

            using var landlordBClient = app.CreateAuthClient(userId: 202, role: "Landlord");
            var res = await landlordBClient.GetAsync($"/api/v1/listings/mine/{listingId}");
            Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        }
    }

    [PostgresIntegrationFact]
    public async Task IdorOwnership_LeasingBillingViewingsMessaging_OtherAccount_ShouldReturn403_TC_SEC_02_C()
    {
        var (app, _) = await CreateIsolatedAppAsync();
        await using (app)
        {
            long contractId, invoiceId, paymentId, viewingId, conversationId;
            using (var scope = app.Factory.Services.CreateScope())
            {
                var sp = scope.ServiceProvider;
                var leasingDb = sp.GetRequiredService<LeasingDbContext>();
                var contract = Contract.Create("HD-IDOR-01", 101, tenantId: 301, landlordId: 201,
                    new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), 4_000_000, 4_000_000).Value;
                leasingDb.Contracts.Add(contract);
                await leasingDb.SaveChangesAsync();
                contractId = contract.Id;

                var billingDb = sp.GetRequiredService<BillingDbContext>();
                var inv = Invoice.Create("INV-IDOR-01", contractId, landlordId: 201, tenantId: 301, roomId: 101, propertyId: 1,
                    12, 2026, 4_000_000, new DateOnly(2026, 12, 20)).Value;
                billingDb.Invoices.Add(inv);
                await billingDb.SaveChangesAsync();
                invoiceId = inv.Id;

                var pay = Payment.CreatePending("PAY-IDOR-01", invoiceId, 4_000_000).Value;
                billingDb.Payments.Add(pay);
                await billingDb.SaveChangesAsync();
                paymentId = pay.Id;

                var viewDb = sp.GetRequiredService<ViewingsDbContext>();
                var viewing = new ViewingAppointment
                {
                    TenantId = 301, ListingId = 1, AppointmentTime = DateTimeOffset.UtcNow.AddDays(1), DurationMinutes = 30
                };
                viewDb.ViewingAppointments.Add(viewing);
                await viewDb.SaveChangesAsync();
                viewingId = viewing.Id;

                var msgDb = sp.GetRequiredService<MessagingDbContext>();
                var conv = new Conversation { InitiatorId = 301, RecipientId = 201, ListingId = 1 };
                msgDb.Conversations.Add(conv);
                await msgDb.SaveChangesAsync();
                conversationId = conv.Id;
            }

            using var tenantBClient = app.CreateAuthClient(userId: 302, role: "Tenant");
            using var landlordBClient = app.CreateAuthClient(userId: 202, role: "Landlord");
            using var adminClient = app.CreateAuthClient(userId: 1, role: "Admin");

            Assert.Equal(HttpStatusCode.Forbidden, (await tenantBClient.GetAsync($"/api/v1/leasing/contracts/{contractId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await landlordBClient.GetAsync($"/api/v1/leasing/contracts/{contractId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await tenantBClient.GetAsync($"/api/v1/billing/invoices/{invoiceId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await landlordBClient.GetAsync($"/api/v1/billing/invoices/{invoiceId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await tenantBClient.GetAsync($"/api/v1/billing/payments/{paymentId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await tenantBClient.GetAsync($"/api/v1/viewings/appointments/{viewingId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await adminClient.GetAsync($"/api/v1/messaging/conversations/{conversationId}/messages")).StatusCode);
        }
    }

    private sealed class StubImageStorage : IListingImageStorage
    {
        public Task<string> UploadAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken) =>
            Task.FromResult($"https://cdn.test.homematch.vn/{objectKey}");

        public Task DeleteAsync(string objectKey, CancellationToken cancellationToken) => Task.CompletedTask;
    }

    [PostgresIntegrationFact]
    public async Task UploadMedia_HttpMultipartSizeBoundariesAndMagicBytes_ShouldEnforceLimits_TC_SEC_03_B()
    {
        var (app, _) = await CreateIsolatedAppAsync(services =>
        {
            services.RemoveAll<IListingImageStorage>();
            services.AddSingleton<IListingImageStorage, StubImageStorage>();
        });

        await using (app)
        {
            long listingId;
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var listDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync(w => w.ProvinceCode == "01");
                var prop = new Property
                {
                    LandlordId = 201, Name = "Upload House", ProvinceCode = ward.ProvinceCode, WardCode = ward.Code,
                    AddressDetail = "12 Pho Hue", PropertyType = "BOARDING_HOUSE", Latitude = 21.0285m, Longitude = 105.8542m
                };
                propDb.Properties.Add(prop);
                await propDb.SaveChangesAsync();

                var room = new Room
                {
                    PropertyId = prop.Id, RoomNumber = "U101", RoomType = "STUDIO", AreaSqm = 25m, MaxOccupants = 2, Status = "AVAILABLE"
                };
                propDb.Rooms.Add(room);
                await propDb.SaveChangesAsync();

                var listing = new Listing
                {
                    RoomId = room.Id, LandlordId = 201, Title = "Upload Test", Slug = "upload-test",
                    Description = "Desc", Price = 3_000_000, DepositAmount = 3_000_000, MinLeaseMonths = 6, Status = "DRAFT"
                };
                listDb.Listings.Add(listing);
                await listDb.SaveChangesAsync();
                listingId = listing.Id;
            }

            using var client = app.CreateAuthClient(userId: 201, role: "Landlord");

            // 1. Valid exact 5 MB JPEG -> 201 Created
            var jpeg5Mb = new byte[5 * 1024 * 1024];
            jpeg5Mb[0] = 0xff; jpeg5Mb[1] = 0xd8; jpeg5Mb[2] = 0xff; jpeg5Mb[3] = 0xe0;
            using (var res = await UploadMultipartAsync(client, listingId, "valid-5mb.jpg", "image/jpeg", jpeg5Mb))
            {
                Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            }

            // 2. Oversized 5 MB + 1 byte JPEG -> 400 Bad Request
            var jpegOver = new byte[5 * 1024 * 1024 + 1];
            jpegOver[0] = 0xff; jpegOver[1] = 0xd8; jpegOver[2] = 0xff;
            using (var res = await UploadMultipartAsync(client, listingId, "over-5mb.jpg", "image/jpeg", jpegOver))
            {
                Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
            }

            // 3. Valid exact 50 MB MP4 (at Kestrel TestServer) -> 201 Created
            var mp450Mb = new byte[50 * 1024 * 1024];
            mp450Mb[3] = 0x18; // ftyp box size = 24
            "ftypisom"u8.CopyTo(mp450Mb.AsSpan(4));
            using (var res = await UploadMultipartAsync(client, listingId, "valid-50mb.mp4", "video/mp4", mp450Mb))
            {
                Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            }

            // 4. Oversized 50 MB + 1 byte MP4 -> 400 Bad Request
            var mp4Over = new byte[50 * 1024 * 1024 + 1];
            mp4Over[3] = 0x18;
            "ftypisom"u8.CopyTo(mp4Over.AsSpan(4));
            using (var res = await UploadMultipartAsync(client, listingId, "over-50mb.mp4", "video/mp4", mp4Over))
            {
                Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
            }

            // 5. Spoofed Magic Bytes -> 400 Bad Request
            var spoofed = "MZ<script>alert(1)</script>0123456789"u8.ToArray();
            foreach (var (name, mime) in new[] { ("evil.jpg", "image/jpeg"), ("evil.png", "image/png"), ("evil.webp", "image/webp"), ("evil.mp4", "video/mp4") })
            {
                using var res = await UploadMultipartAsync(client, listingId, name, mime, spoofed);
                Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
            }
        }
    }

    private static Task<HttpResponseMessage> UploadMultipartAsync(
        HttpClient client, long listingId, string fileName, string contentType, byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(fileContent, "file", fileName);
        form.Add(new StringContent("false"), "isPrimary");
        form.Add(new StringContent("0"), "sortOrder");
        return client.PostAsync($"/api/v1/listings/{listingId}/images/uploads", form);
    }

    [PostgresIntegrationFact]
    public async Task SqlInjection_SearchMapPinsAndAuth_ShouldRemainSafeOnIsolatedPostgres_TC_SEC_03_C()
    {
        var (app, dbConn) = await CreateIsolatedAppAsync();
        await using (app)
        {
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var listDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync(w => w.ProvinceCode == "01");
                var prop = new Property
                {
                    LandlordId = 201, Name = "Safe House", ProvinceCode = ward.ProvinceCode, WardCode = ward.Code,
                    AddressDetail = "10 Bach Mai", PropertyType = "BOARDING_HOUSE", Latitude = 21.0285m, Longitude = 105.8542m
                };
                propDb.Properties.Add(prop);
                await propDb.SaveChangesAsync();
                var room = new Room { PropertyId = prop.Id, RoomNumber = "101", RoomType = "STUDIO", AreaSqm = 25m, MaxOccupants = 2 };
                propDb.Rooms.Add(room);
                await propDb.SaveChangesAsync();

                var listing = new Listing
                {
                    RoomId = room.Id, LandlordId = 201, Title = "Normal Room", Slug = "normal-room",
                    Description = "Safe", Price = 3_000_000, DepositAmount = 3_000_000, MinLeaseMonths = 6,
                    Status = "PUBLISHED", PublishedAt = DateTimeOffset.UtcNow, ExpiresAt = DateTimeOffset.UtcNow.AddDays(10)
                };
                listDb.Listings.Add(listing);
                listDb.ListingLocations.Add(new ListingLocation { Listing = listing, Coordinates = new Point(105.8542, 21.0285) { SRID = 4326 } });
                await listDb.SaveChangesAsync();
            }

            using var client = app.Factory.CreateClient();
            var payloads = new[]
            {
                "' OR '1'='1",
                "'; DROP TABLE listings.listings; --",
                "1' UNION SELECT null, null--",
                "%\\%_\\"
            };

            foreach (var payload in payloads)
            {
                var enc = Uri.EscapeDataString(payload);
                var searchRes = await client.GetAsync($"/api/v1/listings/search?keyword={enc}");
                Assert.NotEqual(HttpStatusCode.InternalServerError, searchRes.StatusCode);
                if (searchRes.StatusCode == HttpStatusCode.OK)
                {
                    using var json = await JsonDocument.ParseAsync(await searchRes.Content.ReadAsStreamAsync());
                    Assert.Equal(0, json.RootElement.GetProperty("data").GetProperty("totalCount").GetInt32());
                }

                var pinRes = await client.GetAsync($"/api/v1/listings/map-pins?keyword={enc}");
                Assert.NotEqual(HttpStatusCode.InternalServerError, pinRes.StatusCode);

                var loginRes = await client.PostAsJsonAsync("/api/v1/identity/auth/login", new { email = payload, password = payload });
                Assert.NotEqual(HttpStatusCode.InternalServerError, loginRes.StatusCode);
                Assert.NotEqual(HttpStatusCode.OK, loginRes.StatusCode);

                var forgotRes = await client.PostAsJsonAsync("/api/v1/identity/auth/forgot-password", new { email = payload });
                Assert.NotEqual(HttpStatusCode.InternalServerError, forgotRes.StatusCode);
            }

            await using var conn = new NpgsqlConnection(dbConn.ConnectionString);
            await conn.OpenAsync();
            await using var countCmd = new NpgsqlCommand("SELECT count(*) FROM listings.listings", conn);
            Assert.Equal(1L, (long)(await countCmd.ExecuteScalarAsync())!);
        }
    }

    [PostgresIntegrationFact]
    public async Task VnPayIpnCallback_Sequential_ShouldBeIdempotentOnPostgres_TC_DATA_02_B()
    {
        var (app, dbConn) = await CreateIsolatedAppAsync();
        await using (app)
        {
            long invoiceId;
            var paymentCode = "PAY-SEQ-001";
            const long amount = 4_500_000;

            using (var scope = app.Factory.Services.CreateScope())
            {
                var billingDb = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
                var inv = Invoice.Create("INV-SEQ-001", 10, 201, 301, 101, 1, 12, 2026, amount, new DateOnly(2026, 12, 25)).Value;
                billingDb.Invoices.Add(inv);
                await billingDb.SaveChangesAsync();
                invoiceId = inv.Id;

                var pay = Payment.CreatePending(paymentCode, invoiceId, amount).Value;
                billingDb.Payments.Add(pay);
                await billingDb.SaveChangesAsync();
            }

            using var client = app.Factory.CreateClient();

            // 1. Chữ ký giả -> RspCode = 97, DB giữ PENDING/UNPAID
            var badSigUrl = BuildSignedIpnUrl(paymentCode, amount, "00", "TXN01", TestVnPayHashSecret + "BAD");
            using (var badSigRes = await client.GetAsync(badSigUrl))
            {
                Assert.Equal(HttpStatusCode.OK, badSigRes.StatusCode);
                using var json = await JsonDocument.ParseAsync(await badSigRes.Content.ReadAsStreamAsync());
                Assert.Equal("97", GetJsonStringIgnoreCase(json.RootElement, "RspCode"));
            }

            // 2. Sai số tiền -> RspCode = 04, DB giữ PENDING/UNPAID
            var badAmtUrl = BuildSignedIpnUrl(paymentCode, amount - 100_000, "00", "TXN01", TestVnPayHashSecret);
            using (var badAmtRes = await client.GetAsync(badAmtUrl))
            {
                Assert.Equal(HttpStatusCode.OK, badAmtRes.StatusCode);
                using var json = await JsonDocument.ParseAsync(await badAmtRes.Content.ReadAsStreamAsync());
                Assert.Equal("04", GetJsonStringIgnoreCase(json.RootElement, "RspCode"));
            }

            // 3. Callback hợp lệ 3 lần liên tiếp -> 00, 02, 02
            var validUrl = BuildSignedIpnUrl(paymentCode, amount, "00", "VNP-REAL-1", TestVnPayHashSecret);
            var expectedCodes = new[] { "00", "02", "02" };
            foreach (var expectedCode in expectedCodes)
            {
                using var res = await client.GetAsync(validUrl);
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
                using var json = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync());
                Assert.Equal(expectedCode, GetJsonStringIgnoreCase(json.RootElement, "RspCode"));
            }

            await using var conn = new NpgsqlConnection(dbConn.ConnectionString);
            await conn.OpenAsync();
            await using var checkCmd = new NpgsqlCommand(
                "SELECT (SELECT count(*) FROM billing.payments WHERE invoice_id = @iid), p.status, i.status, i.paid_amount, i.total_amount FROM billing.payments p JOIN billing.invoices i ON i.id = p.invoice_id WHERE i.id = @iid",
                conn);
            checkCmd.Parameters.AddWithValue("iid", invoiceId);
            await using var reader = await checkCmd.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync());
            Assert.Equal(1L, reader.GetInt64(0));
            Assert.Equal("SUCCESS", reader.GetString(1));
            Assert.Equal("PAID", reader.GetString(2));
            Assert.Equal(amount, reader.GetInt64(3));
            Assert.Equal(amount, reader.GetInt64(4));
        }
    }

    [PostgresIntegrationFact]
    public async Task VnPayIpnCallback_Concurrent10Requests_ShouldBeIdempotentWithZero5xx_TC_DATA_02_C()
    {
        var (app, dbConn) = await CreateIsolatedAppAsync();
        await using (app)
        {
            long invoiceId;
            var paymentCode = "PAY-CONC-001";
            const long amount = 5_200_000;

            using (var scope = app.Factory.Services.CreateScope())
            {
                var billingDb = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
                var inv = Invoice.Create("INV-CONC-001", 20, 201, 301, 102, 1, 12, 2026, amount, new DateOnly(2026, 12, 25)).Value;
                billingDb.Invoices.Add(inv);
                await billingDb.SaveChangesAsync();
                invoiceId = inv.Id;

                var pay = Payment.CreatePending(paymentCode, invoiceId, amount).Value;
                billingDb.Payments.Add(pay);
                await billingDb.SaveChangesAsync();
            }

            var validUrl = BuildSignedIpnUrl(paymentCode, amount, "00", "VNP-CONC-1", TestVnPayHashSecret);
            using var client = app.Factory.CreateClient();

            var responses = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => client.GetAsync(validUrl)));
            Assert.All(responses, r => Assert.True((int)r.StatusCode < 500, $"Phát sinh HTTP {(int)r.StatusCode}"));

            var rspCodes = new List<string?>();
            foreach (var r in responses)
            {
                Assert.Equal(HttpStatusCode.OK, r.StatusCode);
                using var json = await JsonDocument.ParseAsync(await r.Content.ReadAsStreamAsync());
                rspCodes.Add(GetJsonStringIgnoreCase(json.RootElement, "RspCode"));
                r.Dispose();
            }

            // Chỉ đúng 1 lần ghi nhận thanh toán thành công (RspCode=00), các callback đồng thời còn lại phải nhận 02 (OrderAlreadyConfirmed)
            Assert.Equal(1, rspCodes.Count(c => c == "00"));
            Assert.Equal(9, rspCodes.Count(c => c == "02"));

            await using var conn = new NpgsqlConnection(dbConn.ConnectionString);
            await conn.OpenAsync();
            await using var checkCmd = new NpgsqlCommand(
                "SELECT (SELECT count(*) FROM billing.payments WHERE invoice_id = @iid), p.status, i.status, i.paid_amount, i.total_amount FROM billing.payments p JOIN billing.invoices i ON i.id = p.invoice_id WHERE i.id = @iid",
                conn);
            checkCmd.Parameters.AddWithValue("iid", invoiceId);
            await using var reader = await checkCmd.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync());
            Assert.Equal(1L, reader.GetInt64(0));
            Assert.Equal("SUCCESS", reader.GetString(1));
            Assert.Equal("PAID", reader.GetString(2));
            Assert.Equal(amount, reader.GetInt64(3));
            Assert.Equal(amount, reader.GetInt64(4));
        }
    }

    [PostgresIntegrationFact]
    public async Task ReadAfterWrite_ConsistencyOnRealPostgres_ShouldMatchWrittenDataImmediately_TC_DATA_02_D()
    {
        var (app, _) = await CreateIsolatedAppAsync();
        await using (app)
        {
            string provinceCode, wardCode;
            long tenantId = 301;
            using (var scope = app.Factory.Services.CreateScope())
            {
                var propDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
                var ward = await propDb.AdministrativeWards.AsNoTracking().FirstAsync(w => w.ProvinceCode == "01");
                provinceCode = ward.ProvinceCode;
                wardCode = ward.Code;

                var identityDb = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                identityDb.Users.Add(new ApplicationUser
                {
                    Id = tenantId,
                    UserName = "tenant.raw@homematch.vn",
                    NormalizedUserName = "TENANT.RAW@HOMEMATCH.VN",
                    Email = "tenant.raw@homematch.vn",
                    NormalizedEmail = "TENANT.RAW@HOMEMATCH.VN",
                    EmailConfirmed = true,
                    Status = UserStatus.Active
                });
                await identityDb.SaveChangesAsync();
            }

            using var landlordClient = app.CreateAuthClient(userId: 201, role: "Landlord");
            using var tenantClient = app.CreateAuthClient(userId: tenantId, role: "Tenant");

            // 1. Write Property -> immediate Read Property
            var createPropRes = await landlordClient.PostAsJsonAsync("/api/v1/properties", new
            {
                name = "RAW Consistency House",
                provinceCode,
                wardCode,
                addressDetail = "88 Lang Ha",
                propertyType = "BOARDING_HOUSE",
                latitude = 21.015m,
                longitude = 105.815m
            });
            Assert.Equal(HttpStatusCode.Created, createPropRes.StatusCode);
            using var propJson = await JsonDocument.ParseAsync(await createPropRes.Content.ReadAsStreamAsync());
            var propId = propJson.RootElement.GetProperty("data").GetProperty("id").GetInt64();

            var getPropRes = await landlordClient.GetAsync($"/api/v1/properties/{propId}");
            Assert.Equal(HttpStatusCode.OK, getPropRes.StatusCode);
            using var getPropJson = await JsonDocument.ParseAsync(await getPropRes.Content.ReadAsStreamAsync());
            Assert.Equal("RAW Consistency House", getPropJson.RootElement.GetProperty("data").GetProperty("name").GetString());

            // 2. Write Room + Listing -> immediate Read Listing
            var createRoomRes = await landlordClient.PostAsJsonAsync($"/api/v1/properties/{propId}/rooms", new
            {
                roomNumber = "R101",
                floor = 1,
                areaSqm = 25m,
                roomType = "STUDIO",
                maxOccupants = 2
            });
            Assert.Equal(HttpStatusCode.Created, createRoomRes.StatusCode);
            using var roomJson = await JsonDocument.ParseAsync(await createRoomRes.Content.ReadAsStreamAsync());
            var roomId = roomJson.RootElement.GetProperty("data").GetProperty("id").GetInt64();

            var createListingRes = await landlordClient.PostAsJsonAsync("/api/v1/listings", new
            {
                roomId,
                title = "RAW Studio Lang Ha",
                description = "Read after write test",
                price = 4_200_000L,
                depositAmount = 4_200_000L,
                minLeaseMonths = 6
            });
            Assert.Equal(HttpStatusCode.Created, createListingRes.StatusCode);
            using var listingJson = await JsonDocument.ParseAsync(await createListingRes.Content.ReadAsStreamAsync());
            var listingId = listingJson.RootElement.GetProperty("data").GetProperty("id").GetInt64();

            var getMineRes = await landlordClient.GetAsync($"/api/v1/listings/mine/{listingId}");
            Assert.Equal(HttpStatusCode.OK, getMineRes.StatusCode);
            using var getMineJson = await JsonDocument.ParseAsync(await getMineRes.Content.ReadAsStreamAsync());
            Assert.Equal(4_200_000L, getMineJson.RootElement.GetProperty("data").GetProperty("price").GetInt64());

            // Publish listing so Tenant Save/Saved works cleanly
            using (var scope = app.Factory.Services.CreateScope())
            {
                var listDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
                var entity = await listDb.Listings.FirstAsync(l => l.Id == listingId);
                entity.Status = "PUBLISHED";
                entity.PublishedAt = DateTimeOffset.UtcNow;
                entity.ExpiresAt = DateTimeOffset.UtcNow.AddDays(30);
                await listDb.SaveChangesAsync();
            }

            // 3. Save listing -> immediate GetSaved
            var saveRes = await tenantClient.PostAsync($"/api/v1/listings/{listingId}/save", null);
            Assert.Equal(HttpStatusCode.OK, saveRes.StatusCode);
            var savedRes = await tenantClient.GetAsync("/api/v1/listings/saved");
            Assert.Equal(HttpStatusCode.OK, savedRes.StatusCode);
            using var savedJson = await JsonDocument.ParseAsync(await savedRes.Content.ReadAsStreamAsync());
            var savedIds = savedJson.RootElement.GetProperty("data").EnumerateArray()
                .Select(x => x.GetProperty("listingId").GetInt64())
                .ToArray();
            Assert.Contains(listingId, savedIds);
        }
    }

    private static string? GetJsonStringIgnoreCase(JsonElement element, string propertyName)
    {
        foreach (var prop in element.EnumerateObject())
        {
            if (string.Equals(prop.Name, propertyName, StringComparison.OrdinalIgnoreCase))
            {
                return prop.Value.GetString();
            }
        }

        throw new KeyNotFoundException($"Property '{propertyName}' was not found in JSON response: {element.GetRawText()}");
    }

    private static string BuildSignedIpnUrl(
        string paymentCode, long amountInVnd, string responseCode, string transactionNo, string hashSecret)
    {
        var comparer = Comparer<string>.Create((x, y) => CompareInfo.GetCompareInfo("en-US").Compare(x, y, CompareOptions.Ordinal));
        var data = new SortedDictionary<string, string>(comparer)
        {
            ["vnp_Amount"] = (amountInVnd * 100).ToString(CultureInfo.InvariantCulture),
            ["vnp_BankCode"] = "NCB",
            ["vnp_CardType"] = "ATM",
            ["vnp_OrderInfo"] = $"Thanh toan {paymentCode}",
            ["vnp_PayDate"] = "20261209120000",
            ["vnp_ResponseCode"] = responseCode,
            ["vnp_TmnCode"] = "TESTTMNCODE",
            ["vnp_TransactionNo"] = transactionNo,
            ["vnp_TransactionStatus"] = responseCode,
            ["vnp_TxnRef"] = paymentCode
        };

        var query = string.Join("&", data.Select(kv => $"{WebUtility.UrlEncode(kv.Key)}={WebUtility.UrlEncode(kv.Value)}"));
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(hashSecret));
        var hash = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(query))).ToLowerInvariant();
        return $"/api/v1/billing/payments/vnpay-ipn?{query}&vnp_SecureHash={hash}";
    }
}
