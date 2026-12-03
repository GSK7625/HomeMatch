using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;
using HomeMatch.Modules.Properties.Domain.Entities;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace HomeMatch.IntegrationTests;

public sealed class DistrictSearchTests
{
    [PostgresFact]
    public async Task DistrictKeyword_ComposesWithFiltersAndPreservesTotalsAcrossPages()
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
            var filter = new SearchListingsQuery(MinPrice: 2000, MaxPrice: 3000, ProvinceCode: "01", WardCode: "001",
                Keyword: "  hai   bà trưng  ", RoomType: "studio", Occupants: 2, MinArea: 20, MaxArea: 30,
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

            foreach (var keyword in new[] { "Hai Bà Trưng", "Bạch Mai", "Hà Nội", "Neutral room" })
            {
                var result = await handler.HandleAsync(filter with { Keyword = keyword });
                Assert.Equal(3, result.Value.TotalCount);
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
        properties.AdministrativeProvinces.AddRange(
            new AdministrativeProvince { Code = "01", Name = "Hà Nội", FullName = "Thành phố Hà Nội" },
            new AdministrativeProvince { Code = "02", Name = "Other", FullName = "Other province" });
        properties.AdministrativeWards.AddRange(
            new AdministrativeWard { Code = "001", ProvinceCode = "01", Name = "Bạch Mai", FullName = "Phường Bạch Mai", DistrictName = "Hai Bà Trưng" },
            new AdministrativeWard { Code = "002", ProvinceCode = "01", Name = "Other", FullName = "Other ward", DistrictName = "Cầu Giấy" },
            new AdministrativeWard { Code = "003", ProvinceCode = "02", Name = "Other", FullName = "Other ward", DistrictName = "Hai Bà Trưng" });
        properties.RoomTypes.AddRange(new RoomTypeCatalog { Id = 1, Code = "STUDIO", Name = "Studio" },
            new RoomTypeCatalog { Id = 2, Code = "SINGLE", Name = "Single" });
        properties.Amenities.Add(new Amenity { Id = 1, Code = "AIR_CONDITIONER", Name = "Air conditioner" });
        properties.Properties.AddRange(
            new Property { Id = 1, LandlordId = 7, Name = "Building A", AddressDetail = "123 Street", ProvinceCode = "01", WardCode = "001" },
            new Property { Id = 2, LandlordId = 7, Name = "Building B", AddressDetail = "456 Street", ProvinceCode = "01", WardCode = "002" },
            new Property { Id = 3, LandlordId = 7, Name = "Deleted building", AddressDetail = "789 Street", ProvinceCode = "01", WardCode = "001", DeletedAt = now },
            new Property { Id = 4, LandlordId = 7, Name = "Other province", AddressDetail = "123 Street", ProvinceCode = "02", WardCode = "003" });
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
}

public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES")))
            Skip = "Set HOMEMATCH_TEST_POSTGRES to a local PostgreSQL/PostGIS test server connection with CREATE DATABASE permission.";
    }
}
