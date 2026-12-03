using System.Text.Json;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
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
        var source = new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES"));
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
            new Property { Id = 1, LandlordId = 7, Name = "Building A", AddressDetail = "123 Street", ProvinceCode = "01", WardCode = bachMai.Code },
            new Property { Id = 2, LandlordId = 7, Name = "Building B", AddressDetail = "456 Street", ProvinceCode = "01", WardCode = haiBaTrung.Code },
            new Property { Id = 3, LandlordId = 7, Name = "Deleted building", AddressDetail = "789 Street", ProvinceCode = "01", WardCode = bachMai.Code, DeletedAt = now },
            new Property { Id = 4, LandlordId = 7, Name = "Other province", AddressDetail = "123 Street", ProvinceCode = otherProvinceWard.ProvinceCode, WardCode = otherProvinceWard.Code });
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
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES")))
            Skip = "Set HOMEMATCH_TEST_POSTGRES to a local PostgreSQL/PostGIS test server connection with CREATE DATABASE permission.";
    }
}
