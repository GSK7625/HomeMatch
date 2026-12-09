using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using HomeMatch.IntegrationTests.Infrastructure;

namespace HomeMatch.IntegrationTests.Security;

[Trait("Category", "Integration")]
public class RbacAuthorizationIntegrationTests(HomeMatchApiFactory factory) : IClassFixture<HomeMatchApiFactory>
{
    [Theory]
    [InlineData("/health")]
    [InlineData("/api/v1/system/status")]
    public async Task SystemEndpoints_ShouldReturnOkWithTraceIdHeader(string path)
    {
        using var client = factory.CreateClient();

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.Contains("X-Trace-Id"));
    }

    [Theory]
    [InlineData("GET", "/api/v1/identity/me")]
    [InlineData("GET", "/api/v1/identity/tenant/dashboard")]
    [InlineData("GET", "/api/v1/properties/mine")]
    [InlineData("POST", "/api/v1/properties")]
    [InlineData("GET", "/api/v1/listings/mine")]
    [InlineData("POST", "/api/v1/listings")]
    [InlineData("GET", "/api/v1/listings/saved")]
    [InlineData("GET", "/api/v1/viewings/appointments")]
    [InlineData("POST", "/api/v1/viewings/appointments")]
    [InlineData("GET", "/api/v1/messaging/conversations")]
    [InlineData("GET", "/api/v1/messaging/leads")]
    [InlineData("GET", "/api/v1/leasing/contracts")]
    [InlineData("POST", "/api/v1/leasing/contracts")]
    [InlineData("GET", "/api/v1/billing/invoices")]
    [InlineData("POST", "/api/v1/billing/invoices")]
    [InlineData("GET", "/api/v1/notifications")]
    [InlineData("GET", "/api/v1/admin/dashboard")]
    [InlineData("GET", "/api/v1/admin/users")]
    [InlineData("GET", "/api/v1/admin/listings")]
    public async Task ProtectedEndpoints_WithoutToken_ShouldReturn401Unauthorized(string method, string path)
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), path);

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.True(response.Headers.Contains("X-Trace-Id"));
    }

    [Theory]
    [InlineData("GET", "/api/v1/properties/mine")]
    [InlineData("POST", "/api/v1/properties")]
    [InlineData("GET", "/api/v1/listings/mine")]
    [InlineData("POST", "/api/v1/listings")]
    [InlineData("POST", "/api/v1/listings/1/submit")]
    [InlineData("DELETE", "/api/v1/listings/1")]
    [InlineData("POST", "/api/v1/listings/1/images/uploads")]
    [InlineData("GET", "/api/v1/landlord/dashboard")]
    [InlineData("GET", "/api/v1/messaging/leads")]
    [InlineData("POST", "/api/v1/leasing/contracts")]
    [InlineData("POST", "/api/v1/billing/invoices")]
    [InlineData("GET", "/api/v1/admin/dashboard")]
    [InlineData("GET", "/api/v1/admin/users")]
    [InlineData("GET", "/api/v1/admin/listings")]
    [InlineData("GET", "/api/v1/admin/reports")]
    [InlineData("GET", "/api/v1/admin/catalogs/amenities")]
    public async Task TenantRole_AccessingLandlordOrAdminEndpoints_ShouldReturn403Forbidden(string method, string path)
    {
        using var client = factory.CreateAuthenticatedClient(userId: 301, role: "Tenant");
        using var request = CreateRequestForRoleTest(method, path);

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("GET", "/api/v1/identity/tenant/dashboard")]
    [InlineData("GET", "/api/v1/listings/saved")]
    [InlineData("POST", "/api/v1/listings/1/save")]
    [InlineData("POST", "/api/v1/viewings/appointments")]
    [InlineData("GET", "/api/v1/admin/dashboard")]
    [InlineData("GET", "/api/v1/admin/users")]
    [InlineData("GET", "/api/v1/admin/listings")]
    [InlineData("GET", "/api/v1/admin/reports")]
    public async Task LandlordRole_AccessingTenantOrAdminEndpoints_ShouldReturn403Forbidden(string method, string path)
    {
        using var client = factory.CreateAuthenticatedClient(userId: 201, role: "Landlord");
        using var request = CreateRequestForRoleTest(method, path);

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("GET", "/api/v1/identity/tenant/dashboard")]
    [InlineData("GET", "/api/v1/listings/saved")]
    [InlineData("POST", "/api/v1/listings/1/save")]
    [InlineData("POST", "/api/v1/viewings/appointments")]
    [InlineData("GET", "/api/v1/properties/mine")]
    [InlineData("POST", "/api/v1/properties")]
    [InlineData("GET", "/api/v1/listings/mine")]
    [InlineData("POST", "/api/v1/listings")]
    [InlineData("POST", "/api/v1/listings/1/submit")]
    [InlineData("DELETE", "/api/v1/listings/1")]
    public async Task AdminRole_AccessingTenantOrLandlordOnlyEndpoints_ShouldReturn403Forbidden(string method, string path)
    {
        using var client = factory.CreateAuthenticatedClient(userId: 1, role: "Admin");
        using var request = CreateRequestForRoleTest(method, path);

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static HttpRequestMessage CreateRequestForRoleTest(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (method != "POST") return request;

        if (path.EndsWith("/images/uploads", StringComparison.Ordinal))
        {
            var form = new MultipartFormDataContent();
            form.Add(new StringContent("false"), "isPrimary");
            form.Add(new StringContent("0"), "sortOrder");
            request.Content = form;
        }
        else if (path == "/api/v1/leasing/contracts")
        {
            var form = new MultipartFormDataContent();
            form.Add(new StringContent("1"), "roomId");
            form.Add(new StringContent("301"), "tenantId");
            request.Content = form;
        }
        else if (path == "/api/v1/listings")
        {
            request.Content = JsonContent.Create(new
            {
                roomId = 1L,
                title = "RBAC Test Listing",
                description = "RBAC test description",
                price = 3_000_000L,
                depositAmount = 3_000_000L,
                minLeaseMonths = 6
            });
        }
        else if (path == "/api/v1/billing/invoices")
        {
            request.Content = JsonContent.Create(new
            {
                contractId = 1L,
                billingMonth = 12,
                billingYear = 2026
            });
        }
        else
        {
            request.Content = JsonContent.Create(new { });
        }

        return request;
    }

    [Fact]
    public async Task SearchListings_WithInvalidPriceRange_ShouldReturn400ApiResponseEnvelope()
    {
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/listings/search?minPrice=5000000&maxPrice=1000000");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True(response.Headers.Contains("X-Trace-Id"));

        using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
        Assert.Equal("Listing.InvalidSearch", json.RootElement.GetProperty("error").GetProperty("code").GetString());
    }

    [Fact]
    public async Task CompareRooms_WithMoreThanThreeRooms_ShouldReturn400BadRequest()
    {
        using var client = factory.CreateAuthenticatedClient(userId: 301, role: "Tenant");

        var response = await client.GetAsync("/api/v1/listings/compare?roomIds=1&roomIds=2&roomIds=3&roomIds=4");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
        Assert.Equal("Listing.InvalidComparison", json.RootElement.GetProperty("error").GetProperty("code").GetString());
    }

    [Fact]
    public async Task ForgotPassword_WithInvalidEmailFormat_ShouldReturn400BadRequest()
    {
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/identity/auth/forgot-password", new { email = "invalid-email" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
        Assert.Equal("Identity.ValidationFailed", json.RootElement.GetProperty("error").GetProperty("code").GetString());
    }
}
