using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using HomeMatch.IntegrationTests.Infrastructure;
using Microsoft.IdentityModel.Tokens;

namespace HomeMatch.IntegrationTests;

/// <summary>
/// Kiểm thử tích hợp HTTP cho Yêu cầu phi chức năng (NFR):
/// Xác minh từ chối JWT hết hạn / sai khóa ký (401), thực thi Rate Limiting chống Brute-force theo IP (429),
/// chặn nguồn CORS lạ và gắn mã vết quan sát hệ thống (X-Trace-Id).
/// </summary>
public sealed class NonFunctionalSecurityHttpTests(HomeMatchApiFactory factory) : IClassFixture<HomeMatchApiFactory>
{
    [Fact]
    public async Task JwtAuthentication_WithExpiredAccessToken_ShouldReturn401Unauthorized()
    {
        using var client = factory.CreateClient();
        var expiredToken = CreateCustomToken(
            secret: HomeMatchApiFactory.TestJwtSecret,
            issuer: HomeMatchApiFactory.TestIssuer,
            audience: HomeMatchApiFactory.TestAudience,
            notBefore: DateTime.UtcNow.AddMinutes(-20),
            expires: DateTime.UtcNow.AddMinutes(-5));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", expiredToken);

        var response = await client.GetAsync("/api/v1/identity/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.True(response.Headers.Contains("X-Trace-Id"));
    }

    [Fact]
    public async Task JwtAuthentication_WithUntrustedSigningKey_ShouldReturn401Unauthorized()
    {
        using var client = factory.CreateClient();
        var forgedToken = CreateCustomToken(
            secret: "Attacker_ForgedSigningKey_MustBeRejected_32Chars!",
            issuer: HomeMatchApiFactory.TestIssuer,
            audience: HomeMatchApiFactory.TestAudience,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(15));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", forgedToken);

        var response = await client.GetAsync("/api/v1/admin/users");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("invalid.jwt.token")]
    [InlineData("not-a-bearer-token")]
    public async Task JwtAuthentication_WithMalformedToken_ShouldReturn401Unauthorized_TC_SEC_01_C(string badToken)
    {
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", badToken);

        var response = await client.GetAsync("/api/v1/identity/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("WrongIssuer", HomeMatchApiFactory.TestAudience)]
    [InlineData(HomeMatchApiFactory.TestIssuer, "WrongAudience")]
    public async Task JwtAuthentication_WithWrongIssuerOrAudience_ShouldReturn401Unauthorized_TC_SEC_01_C(
        string issuer, string audience)
    {
        using var client = factory.CreateClient();
        var token = CreateCustomToken(
            secret: HomeMatchApiFactory.TestJwtSecret,
            issuer: issuer,
            audience: audience,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(15));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.GetAsync("/api/v1/identity/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task JwtAuthentication_WithTamperedPayload_ShouldReturn401Unauthorized_TC_SEC_01_C()
    {
        using var client = factory.CreateClient();
        var validToken = CreateCustomToken(
            secret: HomeMatchApiFactory.TestJwtSecret,
            issuer: HomeMatchApiFactory.TestIssuer,
            audience: HomeMatchApiFactory.TestAudience,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(15));

        var parts = validToken.Split('.');
        var payloadJson = Encoding.UTF8.GetString(Microsoft.IdentityModel.Tokens.Base64UrlEncoder.DecodeBytes(parts[1]));
        var tamperedPayload = Microsoft.IdentityModel.Tokens.Base64UrlEncoder.Encode(payloadJson.Replace("\"301\"", "\"999\""));
        var tamperedToken = $"{parts[0]}.{tamperedPayload}.{parts[2]}";

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tamperedToken);
        var response = await client.GetAsync("/api/v1/identity/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task RateLimiting_ExceedingPermitLimitPerClientIp_ShouldReturn429AndIsolateOtherIps()
    {
        await using var customFactory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("RateLimiting:ForgotPasswordPermitLimit", "3");
            builder.UseSetting("RateLimiting:ForgotPasswordWindowMinutes", "15");
        });

        using var client = customFactory.CreateClient();

        // 3 request đầu tiên từ cùng IP 198.51.100.42 được đi qua RateLimiter (dừng ở bước validate email -> 400)
        for (var i = 0; i < 3; i++)
        {
            using var req = CreateForgotPasswordRequest("invalid-email-format", "198.51.100.42");
            using var res = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        }

        // Request thứ 4 từ cùng IP vượt ngưỡng -> phải bị chặn ngay ở Middleware với HTTP 429 + ApiResponse chuẩn
        using (var blockedReq = CreateForgotPasswordRequest("invalid-email-format", "198.51.100.42"))
        using (var blockedRes = await client.SendAsync(blockedReq))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, blockedRes.StatusCode);

            using var json = await JsonDocument.ParseAsync(await blockedRes.Content.ReadAsStreamAsync());
            Assert.False(json.RootElement.GetProperty("isSuccess").GetBoolean());
            Assert.Equal("Identity.RateLimitExceeded", json.RootElement.GetProperty("error").GetProperty("code").GetString());
        }

        // Request từ một địa chỉ IP khác (198.51.100.99) không bị ảnh hưởng bởi IP đang bị chặn
        using (var otherIpReq = CreateForgotPasswordRequest("invalid-email-format", "198.51.100.99"))
        using (var otherIpRes = await client.SendAsync(otherIpReq))
        {
            Assert.Equal(HttpStatusCode.BadRequest, otherIpRes.StatusCode);
        }
    }

    [Fact]
    public async Task RateLimiting_LoginAndRegister_ShouldEnforce429IndependentlyAndIsolateIps_TC_SEC_03_A()
    {
        await using var customFactory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("RateLimiting:LoginPermitLimit", "3");
            builder.UseSetting("RateLimiting:LoginWindowMinutes", "1");
            builder.UseSetting("RateLimiting:RegisterPermitLimit", "3");
            builder.UseSetting("RateLimiting:RegisterWindowMinutes", "15");
        });

        using var client = customFactory.CreateClient();

        // 1. /login độc lập trên IP 198.51.100.51
        for (var i = 0; i < 3; i++)
        {
            using var req = CreateJsonPost("/api/v1/identity/auth/login", new { email = "invalid-email", password = "" }, "198.51.100.51");
            using var res = await client.SendAsync(req);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, res.StatusCode);
        }
        using (var loginBlockedReq = CreateJsonPost("/api/v1/identity/auth/login", new { email = "invalid-email", password = "" }, "198.51.100.51"))
        using (var loginBlockedRes = await client.SendAsync(loginBlockedReq))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, loginBlockedRes.StatusCode);
        }
        using (var loginOtherIpReq = CreateJsonPost("/api/v1/identity/auth/login", new { email = "invalid-email", password = "" }, "198.51.100.52"))
        using (var loginOtherIpRes = await client.SendAsync(loginOtherIpReq))
        {
            Assert.NotEqual(HttpStatusCode.TooManyRequests, loginOtherIpRes.StatusCode);
        }

        // 2. /register độc lập trên chính IP 198.51.100.51 vẫn chưa bị chạm hạn mức
        for (var i = 0; i < 3; i++)
        {
            using var req = CreateJsonPost("/api/v1/identity/auth/register", new { email = "bad", password = "123", fullName = "A", role = "Tenant" }, "198.51.100.51");
            using var res = await client.SendAsync(req);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, res.StatusCode);
        }
        using (var regBlockedReq = CreateJsonPost("/api/v1/identity/auth/register", new { email = "bad", password = "123", fullName = "A", role = "Tenant" }, "198.51.100.51"))
        using (var regBlockedRes = await client.SendAsync(regBlockedReq))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, regBlockedRes.StatusCode);
        }
    }

    [Fact]
    public async Task RateLimiting_UntrustedCfConnectingIpSpoofing_ShouldNotBypassRateLimit_TC_SEC_03_A()
    {
        await using var customFactory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("RateLimiting:ForgotPasswordPermitLimit", "3");
            builder.UseSetting("RateLimiting:ForgotPasswordWindowMinutes", "15");
        });

        using var client = customFactory.CreateClient();

        // Giả lập kẻ tấn công từ cùng nguồn TCP nhưng đổi header CF-Connecting-IP liên tục qua 6 request
        var statuses = new List<HttpStatusCode>();
        for (var i = 1; i <= 6; i++)
        {
            using var req = CreateForgotPasswordRequest("invalid-email-format", $"203.0.113.{i}");
            using var res = await client.SendAsync(req);
            statuses.Add(res.StatusCode);
        }

        Assert.Contains(HttpStatusCode.TooManyRequests, statuses);
    }

    [Fact]
    public async Task CorsPolicy_UntrustedExternalOrigin_ShouldNotReceiveAllowOriginHeader()
    {
        using var client = factory.CreateClient();
        using var preflight = new HttpRequestMessage(HttpMethod.Options, "/api/v1/listings/search");
        preflight.Headers.Add("Origin", "https://malicious-site.example.org");
        preflight.Headers.Add("Access-Control-Request-Method", "GET");

        using var response = await client.SendAsync(preflight);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    private static HttpRequestMessage CreateJsonPost(string path, object body, string clientIp)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body)
        };
        req.Headers.Add("CF-Connecting-IP", clientIp);
        return req;
    }

    private static HttpRequestMessage CreateForgotPasswordRequest(string email, string clientIp) =>
        CreateJsonPost("/api/v1/identity/auth/forgot-password", new { email }, clientIp);

    private static string CreateCustomToken(
        string secret, string issuer, string audience, DateTime notBefore, DateTime expires)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, "301"),
            new Claim(ClaimTypes.NameIdentifier, "301"),
            new Claim(ClaimTypes.Role, "Admin"),
            new Claim("security_version", "1")
        };

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            notBefore: notBefore,
            expires: expires,
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
