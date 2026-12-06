using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using HomeMatch.Modules.Viewings.Application.Commands.BookViewingAppointment;
using HomeMatch.Shared.Contracts.Identity;

namespace HomeMatch.IntegrationTests;

public sealed class BackendBugHttpTests(RegressionApi api) : IClassFixture<RegressionApi>
{
    [Theory]
    [InlineData(null, 401)]
    [InlineData("Landlord", 403)]
    [InlineData("Admin", 403)]
    [InlineData("Unknown", 403)]
    [InlineData("Tenant", 201)]
    public async Task Booking_OnlyTenantCanCreate(string? role, int status)
    {
        using var response = await Send(HttpMethod.Post, "/api/v1/viewings/appointments", role,
            new { listingId = 1, appointmentTime = DateTimeOffset.UtcNow.AddHours(1), notes = "  Visit  " });
        Assert.Equal(status, (int)response.StatusCode);
        if (status == 201)
        {
            var json = await Read(response);
            Assert.True(json.GetProperty("isSuccess").GetBoolean());
            Assert.Equal(7, json.GetProperty("data").GetProperty("tenantId").GetInt64());
            Assert.Equal("Visit", json.GetProperty("data").GetProperty("notes").GetString());
        }
    }

    [Theory]
    [InlineData(-60, 400)]
    [InlineData(0, 400)]
    [InlineData(4, 400)]
    [InlineData(5, 400)]
    [InlineData(6, 201)]
    public async Task Booking_RequiresMoreThanFiveMinutesNotice(int minutes, int status)
    {
        using var response = await Send(HttpMethod.Post, "/api/v1/viewings/appointments", "Tenant",
            new { listingId = 1, appointmentTime = DateTimeOffset.UtcNow.AddMinutes(minutes) });
        Assert.Equal(status, (int)response.StatusCode);
        if (status == 400) Assert.Equal("Viewing.TimeInPast", (await Read(response)).GetProperty("error").GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("{\"listingId\":1,\"appointmentTime\":\"invalid\"}")]
    [InlineData("{\"listingId\":1}")]
    public async Task Booking_RejectsMalformedOrMissingTime(string body)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/viewings/appointments");
        request.Headers.Add("X-Test-Role", "Tenant");
        request.Content = new StringContent(body, Encoding.UTF8, "application/json");
        using var response = await api.Client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("Admin", "Viewing.Forbidden")]
    [InlineData("Unknown", "Viewing.Forbidden")]
    [InlineData(null, "Viewing.Forbidden")]
    [InlineData("Landlord", "Viewing.LandlordBookingNotAllowed")]
    public async Task BookingHandler_RejectsNonTenantIdentity(string? role, string error)
    {
        var users = StrictDouble.Create<IIdentityUserReader>((_, _) =>
            Task.FromResult<IdentityUserInfo?>(role is null ? null : new(7, "User", "user@example.test", Role: role)));
        // All remaining dependencies are unreachable when the identity is unauthorized.
        var handler = new BookViewingAppointmentHandler(null!, null!, users, null!,
            Microsoft.Extensions.Logging.Abstractions.NullLogger<BookViewingAppointmentHandler>.Instance);
        var result = await handler.HandleAsync(new(7, 1, DateTimeOffset.UtcNow.AddHours(1), 30, null, false));
        Assert.Equal(error, result.Error.Code);
    }

    [Theory]
    [InlineData(14, 400)]
    [InlineData(15, 201)]
    [InlineData(180, 201)]
    [InlineData(181, 400)]
    public async Task Booking_EnforcesDurationBoundaries(int duration, int status)
    {
        using var response = await Send(HttpMethod.Post, "/api/v1/viewings/appointments", "Tenant",
            new { listingId = 1, appointmentTime = DateTimeOffset.UtcNow.AddHours(1), durationMinutes = duration });
        Assert.Equal(status, (int)response.StatusCode);
    }

    [Theory]
    [InlineData(null, 401)]
    [InlineData("Admin", 403)]
    [InlineData("Landlord", 403)]
    [InlineData("Tenant", 200)]
    public async Task TenantOverview_RestrictsBothEndpoints(string? role, int status)
    {
        foreach (var endpoint in new[] { "dashboard", "viewed-listings" })
        {
            using var response = await Send(HttpMethod.Get, "/api/v1/identity/tenant/" + endpoint, role);
            Assert.Equal(status, (int)response.StatusCode);
        }
    }

    [Theory]
    [InlineData(null, 401)]
    [InlineData("Tenant", 403)]
    [InlineData("Admin", 403)]
    [InlineData("Landlord", 200)]
    public async Task LandlordCollections_EnforceRole(string? role, int status)
    {
        foreach (var path in new[] { "/api/v1/properties/mine", "/api/v1/listings/mine" })
        {
            using var response = await Send(HttpMethod.Get, path, role);
            Assert.Equal(status, (int)response.StatusCode);
        }
    }

    [Theory]
    [InlineData(null, 401)]
    [InlineData("Tenant", 403)]
    [InlineData("Admin", 403)]
    [InlineData("Landlord", 404)]
    public async Task PropertyAndUtilities_EnforceRoleAndOwnership(string? role, int status)
    {
        foreach (var path in new[] { "/api/v1/properties/999", "/api/v1/properties/999/tariffs/" })
        {
            using var response = await Send(HttpMethod.Get, path, role);
            Assert.Equal(status, (int)response.StatusCode);
        }
    }

    [Fact]
    public async Task ListingReadAndUpdate_RejectNonOwnedResource()
    {
        using var read = await Send(HttpMethod.Get, "/api/v1/listings/mine/999", "Landlord");
        using var update = await Send(HttpMethod.Patch, "/api/v1/listings/999", "Landlord", new { price = 100 });
        Assert.Equal(HttpStatusCode.NotFound, read.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
    }

    [Theory]
    [InlineData(-500000L, 0L, 400)]
    [InlineData(0L, 0L, 400)]
    [InlineData(1L, -100000L, 400)]
    [InlineData(1L, 0L, 201)]
    [InlineData(long.MaxValue, long.MaxValue, 201)]
    public async Task ListingMoney_CreateAndUpdateEnforceBoundaries(long price, long deposit, int createStatus)
    {
        var body = new { roomId = 10, title = "Room", description = "Description", price, depositAmount = deposit, minLeaseMonths = 1 };
        using var create = await Send(HttpMethod.Post, "/api/v1/listings/", "Landlord", body);
        using var update = await Send(HttpMethod.Patch, "/api/v1/listings/1", "Landlord", body);
        Assert.Equal(createStatus, (int)create.StatusCode);
        Assert.Equal(createStatus == 201 ? 200 : 400, (int)update.StatusCode);
        foreach (var response in new[] { create, update })
        {
            var json = await Read(response);
            Assert.Equal(createStatus == 201, json.GetProperty("isSuccess").GetBoolean());
            if (createStatus == 201)
                Assert.Equal("DRAFT", json.GetProperty("data").GetProperty("status").GetString());
        }
    }

    [Fact]
    public async Task ListingMoney_PartialUpdatePreservesOmittedAmounts()
    {
        using var response = await Send(HttpMethod.Patch, "/api/v1/listings/1", "Landlord", new { title = "Updated" });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = (await Read(response)).GetProperty("data");
        Assert.Equal(100, data.GetProperty("price").GetInt64());
        Assert.Equal(0, data.GetProperty("depositAmount").GetInt64());
    }

    [Theory]
    [InlineData("/api/v1/listings/map-pins?limit=301", "Listing.InvalidMapPinLimit")]
    [InlineData("/api/v1/listings/map-pins?minLat=20.9&maxLat=21.1&minLng=105.7", "Listing.InvalidSearch")]
    public async Task MapPins_RejectsInvalidLimitOrPartialBoundingBox(string path, string expectedError)
    {
        using var response = await Send(HttpMethod.Get, path, role: null);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var json = await Read(response);
        Assert.False(json.GetProperty("isSuccess").GetBoolean());
        Assert.Equal(expectedError, json.GetProperty("error").GetProperty("code").GetString());
    }

    private async Task<HttpResponseMessage> Send(HttpMethod method, string path, string? role, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (role is not null) request.Headers.Add("X-Test-Role", role);
        if (body is not null) request.Content = JsonContent.Create(body);
        return await api.Client.SendAsync(request);
    }

    private static async Task<JsonElement> Read(HttpResponseMessage response) =>
        JsonSerializer.Deserialize<JsonElement>(await response.Content.ReadAsStringAsync());
}
