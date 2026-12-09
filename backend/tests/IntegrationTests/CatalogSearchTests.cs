using System.Text.Json;
using HomeMatch.Modules.Listings.Application.Common;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;
using Npgsql;

namespace HomeMatch.IntegrationTests;

public sealed class CatalogSearchTests
{
    [Fact]
    public void TrackedHanoiCatalog_HasNoLegacyDistrictAssignments()
    {
        var wards = LoadCatalog<AdministrativeWard>("vietnam_wards.json");
        var hanoi = wards.Where(ward => ward.ProvinceCode == "01").ToArray();
        Assert.Equal(126, hanoi.Length);
        Assert.All(hanoi, ward => Assert.Null(ward.DistrictName));
        Assert.Equal("Phường Bạch Mai", Assert.Single(hanoi, ward => ward.Code == "00292").FullName);
    }

    [PostgresFact]
    public async Task NormalSearch_UsesTrackedWardNamesAndPreservesFiltersTotalsAndPaging()
    {
        // This connection is only used to create/drop a uniquely named disposable database.
        var source = new NpgsqlConnectionStringBuilder(
            Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES")
            ?? Environment.GetEnvironmentVariable("TEST_CONNECTION_STRING"));
        var databaseName = "homematch_bug_tests_" + Guid.NewGuid().ToString("N");
        await using var admin = new NpgsqlConnection(source.ConnectionString);
        await admin.OpenAsync();
        await using (var create = new NpgsqlCommand($"CREATE DATABASE \"{databaseName}\"", admin))
            await create.ExecuteNonQueryAsync();
        try
        {
            source.Database = databaseName;
            source.Pooling = false;
            await using var properties = new PropertiesDbContext(new DbContextOptionsBuilder<PropertiesDbContext>()
                .UseNpgsql(source.ConnectionString).Options);
            await using var listings = new ListingsDbContext(new DbContextOptionsBuilder<ListingsDbContext>()
                .UseNpgsql(source.ConnectionString, options => options.UseNetTopologySuite()).Options);
            await properties.Database.ExecuteSqlRawAsync(properties.Database.GenerateCreateScript());
            await listings.Database.ExecuteSqlRawAsync(listings.Database.GenerateCreateScript());
            await listings.Database.OpenConnectionAsync();
            await ((NpgsqlConnection)listings.Database.GetDbConnection()).ReloadTypesAsync();
            await listings.Database.CloseConnectionAsync();
            await Seed(properties, listings);
            var rooms = new RoomListingReader(properties);
            var listingRepository = new ListingRepository(listings, rooms);
            var propertyRepository = new HomeMatch.Modules.Properties.Infrastructure.Persistence.Repositories.PropertyRepository(properties);
            Assert.Null(await propertyRepository.GetOwnedAsync(99, 1, default));
            Assert.False(await propertyRepository.IsOwnedAsync(99, 1, default));
            Assert.Null(await listingRepository.GetOwnedAsync(99, 1, default));
            Assert.NotNull(await propertyRepository.GetOwnedAsync(7, 1, default));
            Assert.NotNull(await listingRepository.GetOwnedAsync(7, 1, default));
            var handler = new SearchListingsHandler(listingRepository, rooms);

            // Exact normal-search requests: province and keyword only, with unmodified catalog metadata.
            var wardSearch = await handler.HandleAsync(new(ProvinceCode: "01", Keyword: "Bạch Mai"));
            Assert.True(wardSearch.IsSuccess);
            Assert.Equal(6, wardSearch.Value.TotalCount);
            Assert.DoesNotContain(wardSearch.Value.Items, item => item.Id == 4);
            var namedWard = await handler.HandleAsync(new(ProvinceCode: "01", Keyword: "Hai Bà Trưng"));
            Assert.Equal(4L, Assert.Single(namedWard.Value.Items).Id);
            Assert.Equal(1, namedWard.Value.TotalCount);

            var filter = new SearchListingsQuery(MinPrice: 2000, MaxPrice: 3000, ProvinceCode: "01",
                Keyword: "  bạch   mai  ", RoomType: "studio", Occupants: 2, MinArea: 20, MaxArea: 30,
                AmenityIds: [1], PageSize: 2, PropertyType: "boarding_house");

            var first = await handler.HandleAsync(filter);
            Assert.True(first.IsSuccess);
            Assert.Equal(3, first.Value.TotalCount);
            Assert.Equal(new long[] { 3, 2 }, first.Value.Items.Select(item => item.Id));
            var second = await handler.HandleAsync(filter with { Page = 2 });
            Assert.True(second.IsSuccess);
            Assert.Equal(3, second.Value.TotalCount);
            Assert.Equal(1L, Assert.Single(second.Value.Items).Id);
            var beyond = await handler.HandleAsync(filter with { Page = 3 });
            Assert.Equal(3, beyond.Value.TotalCount);
            Assert.Empty(beyond.Value.Items);

            foreach (var keyword in new[] { "Bạch Mai", "Hà Nội", "Neutral room" })
            {
                var result = await handler.HandleAsync(filter with { Keyword = keyword });
                Assert.Equal(keyword == "Bạch Mai" ? 3 : 4, result.Value.TotalCount);
            }
            foreach (var keyword in new[] { "Cầu Giấy", "%", "_", "\\", "No such district" })
            {
                var result = await handler.HandleAsync(filter with { Keyword = keyword });
                Assert.Empty(result.Value.Items);
                Assert.Equal(0, result.Value.TotalCount);
            }
            var wrongType = await handler.HandleAsync(filter with { PropertyType = "APARTMENT" });
            Assert.Equal(0, wrongType.Value.TotalCount);
            var wrongRoomType = await handler.HandleAsync(filter with { RoomType = "SINGLE" });
            Assert.Equal(0, wrongRoomType.Value.TotalCount);
            var wrongWard = await handler.HandleAsync(filter with { WardCode = "00256" });
            Assert.Equal(0, wrongWard.Value.TotalCount);

            var mapHandler = new SearchMapPinsHandler(listingRepository, rooms);
            var allMapPins = await mapHandler.HandleAsync(new SearchMapPinsQuery(Limit: 3));
            Assert.True(allMapPins.IsSuccess);
            Assert.Equal(5, allMapPins.Value.TotalCount);
            Assert.Equal(3, allMapPins.Value.Items.Count);
            Assert.True(allMapPins.Value.Truncated);

            var hanoiBboxPins = await mapHandler.HandleAsync(new SearchMapPinsQuery(
                MinLat: 20.99, MaxLat: 21.05, MinLng: 105.80, MaxLng: 105.90, Limit: 200));
            Assert.True(hanoiBboxPins.IsSuccess);
            Assert.Equal(4, hanoiBboxPins.Value.TotalCount);
            Assert.False(hanoiBboxPins.Value.Truncated);
            Assert.All(hanoiBboxPins.Value.Items, pin => Assert.False(string.IsNullOrWhiteSpace(pin.Slug)));
            Assert.DoesNotContain(hanoiBboxPins.Value.Items, pin => pin.Id == 13);

            var nearbyPins = await mapHandler.HandleAsync(new SearchMapPinsQuery(
                Latitude: 21.005, Longitude: 105.845, RadiusMeters: 1200));
            Assert.True(nearbyPins.IsSuccess);
            Assert.Equal(3, nearbyPins.Value.TotalCount);
            Assert.All(nearbyPins.Value.Items, pin => Assert.NotNull(pin.DistanceMeters));

            var batchedMapHandler = new SearchMapPinsHandler(listingRepository, rooms) { SpatialBatchSize = 2 };
            var batchedHanoiPins = await batchedMapHandler.HandleAsync(new SearchMapPinsQuery(
                MinLat: 20.99, MaxLat: 21.05, MinLng: 105.80, MaxLng: 105.90, Limit: 200));
            Assert.True(batchedHanoiPins.IsSuccess);
            Assert.Equal(4, batchedHanoiPins.Value.TotalCount);
            Assert.DoesNotContain(batchedHanoiPins.Value.Items, pin => pin.Id == 13);
        }
        finally
        {
            await using var drop = new NpgsqlCommand($"DROP DATABASE \"{databaseName}\" WITH (FORCE)", admin);
            await drop.ExecuteNonQueryAsync();
        }
    }

    [PostgresFact]
    public async Task SearchMapPins_SpatialFirstAndFallback_ScaleCleanlyOn1200Rooms()
    {
        var source = new NpgsqlConnectionStringBuilder(
            Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES")
            ?? Environment.GetEnvironmentVariable("TEST_CONNECTION_STRING"));
        var databaseName = "homematch_map_bench_" + Guid.NewGuid().ToString("N");
        await using var admin = new NpgsqlConnection(source.ConnectionString);
        await admin.OpenAsync();
        await using (var create = new NpgsqlCommand($"CREATE DATABASE \"{databaseName}\"", admin))
            await create.ExecuteNonQueryAsync();
        try
        {
            source.Database = databaseName;
            source.Pooling = false;
            await using var properties = new PropertiesDbContext(new DbContextOptionsBuilder<PropertiesDbContext>()
                .UseNpgsql(source.ConnectionString).Options);
            await using var listings = new ListingsDbContext(new DbContextOptionsBuilder<ListingsDbContext>()
                .UseNpgsql(source.ConnectionString, options => options.UseNetTopologySuite()).Options);
            await properties.Database.ExecuteSqlRawAsync(properties.Database.GenerateCreateScript());
            await listings.Database.ExecuteSqlRawAsync(listings.Database.GenerateCreateScript());
            await listings.Database.OpenConnectionAsync();
            await ((NpgsqlConnection)listings.Database.GetDbConnection()).ReloadTypesAsync();
            await listings.Database.CloseConnectionAsync();

            var now = DateTimeOffset.UtcNow;
            var wards = LoadCatalog<AdministrativeWard>("vietnam_wards.json");
            var bachMai = Assert.Single(wards, ward => ward.ProvinceCode == "01" && ward.Code == "00292");
            var otherWard = wards.First(ward => ward.ProvinceCode != "01");
            properties.AdministrativeProvinces.AddRange(LoadCatalog<AdministrativeProvince>("vietnam_provinces.json")
                .Where(province => province.Code == "01" || province.Code == otherWard.ProvinceCode));
            properties.AdministrativeWards.AddRange(bachMai, otherWard);
            properties.RoomTypes.Add(new RoomTypeCatalog { Id = 1, Code = "STUDIO", Name = "Studio" });
            properties.Properties.AddRange(
                new Property { Id = 1, LandlordId = 7, Name = "Hanoi Cluster", AddressDetail = "10 Bach Mai", ProvinceCode = "01", WardCode = bachMai.Code, Latitude = 21.005m, Longitude = 105.845m },
                new Property { Id = 2, LandlordId = 7, Name = "South Cluster", AddressDetail = "20 Le Loi", ProvinceCode = otherWard.ProvinceCode, WardCode = otherWard.Code, Latitude = 10.776m, Longitude = 106.700m });

            for (var i = 1; i <= 1200; i++)
            {
                var inTargetViewport = i <= 60;
                var lat = inTargetViewport ? 21.002 + (i % 10) * 0.001 : 10.70 + (i % 50) * 0.002;
                var lng = inTargetViewport ? 105.842 + (i / 10) * 0.001 : 106.65 + (i / 50) * 0.002;
                properties.Rooms.Add(new Room
                {
                    Id = i, PropertyId = inTargetViewport ? 1 : 2, RoomNumber = i.ToString(),
                    RoomType = "STUDIO", AreaSqm = 24, MaxOccupants = 2, Status = "AVAILABLE"
                });
                listings.Listings.Add(new Listing
                {
                    Id = i, RoomId = i, LandlordId = 7, Title = $"Phòng {i}", Description = "Desc",
                    Slug = $"bench-room-{i}", Price = 3_000_000 + (i % 10) * 100_000, DepositAmount = 0, MinLeaseMonths = 1,
                    Status = "PUBLISHED", PublishedAt = now, ExpiresAt = now.AddDays(5)
                });
                listings.ListingLocations.Add(new ListingLocation
                {
                    ListingId = i,
                    Coordinates = new Point(lng, lat) { SRID = 4326 }
                });
            }
            await properties.SaveChangesAsync();
            await listings.SaveChangesAsync();

            var rooms = new RoomListingReader(properties);
            var listingRepository = new ListingRepository(listings, rooms);
            var handler = new SearchMapPinsHandler(listingRepository, rooms);

            var sw = System.Diagnostics.Stopwatch.StartNew();
            var viewportResult = await handler.HandleAsync(new SearchMapPinsQuery(
                MinLat: 20.99, MaxLat: 21.02, MinLng: 105.83, MaxLng: 105.86, Limit: 200));
            sw.Stop();

            Assert.True(viewportResult.IsSuccess);
            Assert.Equal(60, viewportResult.Value.TotalCount);
            Assert.Equal(60, viewportResult.Value.Items.Count);
            Assert.False(viewportResult.Value.Truncated);
            Assert.True(sw.ElapsedMilliseconds < 2000, $"Expected fast spatial-first bbox query, took {sw.ElapsedMilliseconds}ms");

            var batchedNoBboxHandler = new SearchMapPinsHandler(listingRepository, rooms) { SpatialBatchSize = 500 };
            var wideResult = await batchedNoBboxHandler.HandleAsync(new SearchMapPinsQuery(Limit: 200));
            Assert.True(wideResult.IsSuccess);
            Assert.Equal(200, wideResult.Value.Items.Count);
            Assert.Null(wideResult.Value.TotalCount);
            Assert.True(wideResult.Value.Truncated);

            // Pin sát bốn cạnh bbox (ST_Y / ST_X geometry BETWEEN bao gồm đúng mép và loại pin ngoài mép 0.0001°)
            const double bMinLat = 15.0;
            const double bMaxLat = 15.1;
            const double bMinLng = 108.0;
            const double bMaxLng = 108.1;
            var edgeSpecs = new (long Id, double Lat, double Lng, bool ExpectedIn)[]
            {
                (2001, bMinLat, 108.05, true),
                (2002, bMaxLat, 108.05, true),
                (2003, 15.05, bMinLng, true),
                (2004, 15.05, bMaxLng, true),
                (2005, bMinLat - 0.0001, 108.05, false),
                (2006, bMaxLat + 0.0001, 108.05, false),
                (2007, 15.05, bMinLng - 0.0001, false),
                (2008, 15.05, bMaxLng + 0.0001, false),
            };
            foreach (var spec in edgeSpecs)
            {
                properties.Rooms.Add(new Room
                {
                    Id = spec.Id, PropertyId = 1, RoomNumber = spec.Id.ToString(),
                    RoomType = "STUDIO", AreaSqm = 24, MaxOccupants = 2, Status = "AVAILABLE"
                });
                listings.Listings.Add(new Listing
                {
                    Id = spec.Id, RoomId = spec.Id, LandlordId = 7, Title = $"Edge {spec.Id}", Description = "Desc",
                    Slug = $"edge-{spec.Id}", Price = 3_500_000, DepositAmount = 0, MinLeaseMonths = 1,
                    Status = "PUBLISHED", PublishedAt = now, ExpiresAt = now.AddDays(5)
                });
                listings.ListingLocations.Add(new ListingLocation
                {
                    ListingId = spec.Id,
                    Coordinates = new Point(spec.Lng, spec.Lat) { SRID = 4326 }
                });
            }
            await properties.SaveChangesAsync();
            await listings.SaveChangesAsync();

            var swEdge = System.Diagnostics.Stopwatch.StartNew();
            var edgeResult = await handler.HandleAsync(new SearchMapPinsQuery(
                MinLat: bMinLat, MaxLat: bMaxLat, MinLng: bMinLng, MaxLng: bMaxLng, Limit: 200));
            swEdge.Stop();

            Assert.True(edgeResult.IsSuccess);
            Assert.Equal(4, edgeResult.Value.TotalCount);
            Assert.False(edgeResult.Value.Truncated);
            Assert.Equal(new long[] { 2004, 2003, 2002, 2001 }, edgeResult.Value.Items.Select(p => p.Id));
            Assert.True(swEdge.ElapsedMilliseconds < 2000, $"Expected fast geometry bbox query, took {swEdge.ElapsedMilliseconds}ms");
        }
        finally
        {
            await using var drop = new NpgsqlCommand($"DROP DATABASE \"{databaseName}\" WITH (FORCE)", admin);
            await drop.ExecuteNonQueryAsync();
        }
    }

    [PostgresFact]
    public async Task DropUniqueListingSlugMigration_StripsLegacySuffixAndAllowsDuplicateSlugs()
    {
        var serverConnection = Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES")!;
        var databaseName = $"homematch_slug_mig_{Guid.NewGuid():N}";
        await using var admin = new NpgsqlConnection(serverConnection);
        await admin.OpenAsync();
        await using (var create = new NpgsqlCommand($"CREATE DATABASE \"{databaseName}\"", admin))
            await create.ExecuteNonQueryAsync();
        try
        {
            var dbConnection = new NpgsqlConnectionStringBuilder(serverConnection) { Database = databaseName }.ConnectionString;
            var propertiesOptions = new DbContextOptionsBuilder<PropertiesDbContext>().UseNpgsql(dbConnection).Options;
            var listingsOptions = new DbContextOptionsBuilder<ListingsDbContext>().UseNpgsql(dbConnection, sql => sql.UseNetTopologySuite()).Options;
            await using var properties = new PropertiesDbContext(propertiesOptions);
            await using var listings = new ListingsDbContext(listingsOptions);
            await properties.Database.MigrateAsync();

            var migrator = listings.GetService<IMigrator>();
            await migrator.MigrateAsync("20261122134245_AddViolationReports");

            listings.Listings.AddRange(
                new Listing { RoomId = 1, LandlordId = 7, Title = "hihi", Slug = "hihi-9ae572", Description = "Desc", Price = 3_000_000, DepositAmount = 0, MinLeaseMonths = 6, Status = "PENDING_APPROVAL" },
                new Listing { RoomId = 2, LandlordId = 7, Title = "oke", Slug = "oke-1c062e", Description = "Desc", Price = 3_000_000, DepositAmount = 0, MinLeaseMonths = 6, Status = "PUBLISHED" },
                new Listing { RoomId = 3, LandlordId = 7, Title = "oke", Slug = "oke-86f42e", Description = "Desc", Price = 3_000_000, DepositAmount = 0, MinLeaseMonths = 6, Status = "PUBLISHED" },
                new Listing { RoomId = 4, LandlordId = 7, Title = "Phong test", Slug = "phong-tro-test", Description = "Desc", Price = 3_000_000, DepositAmount = 0, MinLeaseMonths = 6, Status = "PUBLISHED" });
            await listings.SaveChangesAsync();

            await listings.Database.MigrateAsync();

            var slugs = await listings.Listings.AsNoTracking().OrderBy(l => l.Id).Select(l => l.Slug).ToArrayAsync();
            Assert.Equal(new[] { "hihi", "oke", "oke", "phong-tro-test" }, slugs);

            var province01 = Assert.Single(LoadCatalog<AdministrativeProvince>("vietnam_provinces.json"), p => p.Code == "01");
            var ward00292 = Assert.Single(LoadCatalog<AdministrativeWard>("vietnam_wards.json"), w => w.ProvinceCode == "01" && w.Code == "00292");
            properties.AdministrativeProvinces.Add(province01);
            properties.AdministrativeWards.Add(ward00292);
            properties.RoomTypes.Add(new RoomTypeCatalog { Id = 1, Code = "STUDIO", Name = "Studio" });
            properties.Properties.Add(new Property { Id = 10, LandlordId = 7, Name = "Building", AddressDetail = "1 Street", ProvinceCode = "01", WardCode = ward00292.Code });
            properties.Rooms.AddRange(
                new Room { Id = 101, PropertyId = 10, RoomNumber = "101", RoomType = "STUDIO", AreaSqm = 20, MaxOccupants = 2, Status = "AVAILABLE" },
                new Room { Id = 102, PropertyId = 10, RoomNumber = "102", RoomType = "STUDIO", AreaSqm = 20, MaxOccupants = 2, Status = "AVAILABLE" });
            await properties.SaveChangesAsync();

            var repo = new ListingRepository(listings);
            var roomReader = new RoomListingReader(properties);
            var createHandler = new CreateListingHandler(repo, roomReader);
            var first = await createHandler.HandleAsync(new(7, 101, "hihi", "Mô tả 1", 3_000_000, 0, 6, null));
            var second = await createHandler.HandleAsync(new(7, 102, "hihi", "Mô tả 2", 3_000_000, 0, 6, null));

            Assert.True(first.IsSuccess);
            Assert.True(second.IsSuccess);
            Assert.Equal("hihi", first.Value.Slug);
            Assert.Equal("hihi", second.Value.Slug);
            Assert.Equal(SlugHelper.Generate("hihi"), second.Value.Slug);

            // Rollback with duplicate slugs and a max-length 300-char slug must succeed cleanly
            listings.Listings.Add(new Listing
            {
                RoomId = 103,
                LandlordId = 7,
                Title = "Max length slug",
                Slug = new string('a', 298) + "-x",
                Description = "Desc",
                Price = 3_000_000,
                DepositAmount = 0,
                MinLeaseMonths = 6,
                Status = "DRAFT"
            });
            await listings.SaveChangesAsync();

            await migrator.MigrateAsync("20261122134245_AddViolationReports");

            var rolledBack = await listings.Listings.AsNoTracking()
                .OrderBy(l => l.Id)
                .Select(l => new { l.Id, l.Slug })
                .ToArrayAsync();

            Assert.Equal(rolledBack.Length, rolledBack.Select(x => x.Slug).Distinct().Count());
            Assert.All(rolledBack, row =>
            {
                Assert.True(row.Slug.Length <= 300, $"Slug exceeded 300 chars: {row.Slug.Length}");
                Assert.EndsWith($"-{row.Id}", row.Slug, StringComparison.Ordinal);
            });
        }
        finally
        {
            await using var drop = new NpgsqlCommand($"DROP DATABASE \"{databaseName}\" WITH (FORCE)", admin);
            await drop.ExecuteNonQueryAsync();
        }
    }

    private static async Task Seed(PropertiesDbContext properties, ListingsDbContext listings)
    {
        var now = DateTimeOffset.UtcNow;
        var wards = LoadCatalog<AdministrativeWard>("vietnam_wards.json");
        var bachMai = Assert.Single(wards, ward => ward.ProvinceCode == "01" && ward.Code == "00292");
        var haiBaTrung = Assert.Single(wards, ward => ward.ProvinceCode == "01" && ward.Code == "00256");
        var otherProvinceWard = wards.First(ward => ward.ProvinceCode != "01");
        Assert.Null(bachMai.DistrictName);
        Assert.Null(haiBaTrung.DistrictName);
        properties.AdministrativeProvinces.AddRange(LoadCatalog<AdministrativeProvince>("vietnam_provinces.json")
            .Where(province => province.Code == "01" || province.Code == otherProvinceWard.ProvinceCode));
        properties.AdministrativeWards.AddRange(bachMai, haiBaTrung, otherProvinceWard);
        properties.RoomTypes.AddRange(new RoomTypeCatalog { Id = 1, Code = "STUDIO", Name = "Studio" },
            new RoomTypeCatalog { Id = 2, Code = "SINGLE", Name = "Single" });
        properties.Amenities.Add(new Amenity { Id = 1, Code = "AIR_CONDITIONER", Name = "Air conditioner" });
        properties.Properties.AddRange(
            new Property { Id = 1, LandlordId = 7, Name = "Building A", AddressDetail = "123 Street", ProvinceCode = "01", WardCode = bachMai.Code, Latitude = 21.008m, Longitude = 105.848m },
            new Property { Id = 2, LandlordId = 7, Name = "Building B", AddressDetail = "456 Street", ProvinceCode = "01", WardCode = haiBaTrung.Code, Latitude = 21.016m, Longitude = 105.856m },
            new Property { Id = 3, LandlordId = 7, Name = "Deleted building", AddressDetail = "789 Street", ProvinceCode = "01", WardCode = bachMai.Code, DeletedAt = now },
            new Property { Id = 4, LandlordId = 7, Name = "Other province", AddressDetail = "123 Street", ProvinceCode = otherProvinceWard.ProvinceCode, WardCode = otherProvinceWard.Code, Latitude = 10.7769m, Longitude = 106.7009m });
        for (var id = 1; id <= 13; id++)
        {
            properties.Rooms.Add(new Room
            {
                Id = id, PropertyId = id == 4 ? 2 : id == 11 ? 3 : id == 13 ? 4 : 1,
                RoomNumber = id.ToString(), RoomType = "STUDIO", AreaSqm = id == 6 ? 10 : 25,
                MaxOccupants = 2, Status = id == 7 ? "RENTED" : "AVAILABLE", DeletedAt = id == 12 ? now : null
            });
            if (id != 10) properties.RoomAmenities.Add(new RoomAmenity { RoomId = id, AmenityId = 1 });
            listings.Listings.Add(new Listing
            {
                Id = id, RoomId = id, LandlordId = 7, Title = "Neutral room", Description = "Description",
                Slug = "room-" + id, Price = id == 5 ? 9000 : 2000, DepositAmount = 0, MinLeaseMonths = 1,
                Status = id == 8 ? "DRAFT" : "PUBLISHED", PublishedAt = now, ExpiresAt = id == 9 ? now.AddDays(-1) : now.AddDays(1)
            });
            if (id is 1 or 2 or 3 or 4 or 13)
            {
                var (lng, lat) = id == 13
                    ? (106.7009, 10.7769)
                    : (105.84 + id * 0.004, 21.00 + id * 0.004);
                listings.ListingLocations.Add(new ListingLocation
                {
                    ListingId = id,
                    Coordinates = new Point(lng, lat) { SRID = 4326 }
                });
            }
        }
        await properties.SaveChangesAsync();
        await listings.SaveChangesAsync();
    }

    private static List<T> LoadCatalog<T>(string fileName)
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Infrastructure", "Persistence", "Seed", "Data", fileName);
        return JsonSerializer.Deserialize<List<T>>(File.ReadAllText(path))
            ?? throw new InvalidOperationException($"Empty tracked catalog: {fileName}");
    }
}

public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES"))
            && string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("TEST_CONNECTION_STRING")))
            Skip = "Set HOMEMATCH_TEST_POSTGRES or TEST_CONNECTION_STRING to a local PostgreSQL/PostGIS test server connection with CREATE DATABASE permission.";
    }
}
