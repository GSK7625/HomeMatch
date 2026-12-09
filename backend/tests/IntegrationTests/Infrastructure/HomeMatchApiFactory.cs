using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;

namespace HomeMatch.IntegrationTests.Infrastructure;

public class HomeMatchApiFactory : WebApplicationFactory<Program>
{
    public const string TestJwtSecret = "HomeMatch_IntegrationTests_SuperSecretKey_32CharsMinimum!";
    public const string TestIssuer = "HomeMatch";
    public const string TestAudience = "HomeMatchApp";

    public static string? PostgresConnectionString =>
        FirstNonBlank(
            Environment.GetEnvironmentVariable("TEST_CONNECTION_STRING"),
            Environment.GetEnvironmentVariable("HOMEMATCH_TEST_POSTGRES"));

    private static string? FirstNonBlank(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        var connectionString = string.IsNullOrWhiteSpace(PostgresConnectionString)
            ? "Host=127.0.0.1;Port=5432;Database=homematch_test_dummy;Username=postgres;Password=postgres"
            : PostgresConnectionString;

        builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
        builder.UseSetting("Jwt:Secret", TestJwtSecret);
        builder.UseSetting("Jwt:Issuer", TestIssuer);
        builder.UseSetting("Jwt:Audience", TestAudience);
        builder.UseSetting("R2:AccountId", "test-account");
        builder.UseSetting("R2:BucketName", "test-bucket");
        builder.UseSetting("R2:AccessKeyId", "test-key");
        builder.UseSetting("R2:SecretAccessKey", "test-secret");
        builder.UseSetting("R2:PublicCustomDomain", "https://cdn.test.homematch.vn");
        builder.UseSetting("VNPay:TmnCode", "TESTTMNCODE");
        builder.UseSetting("VNPay:HashSecret", "HOMEMATCH_TEST_VNPAY_HASH_SECRET_KEY_32CHARS");
        builder.UseSetting("VNPay:BaseUrl", "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html");
        builder.UseSetting("VNPay:ReturnUrl", "http://localhost:3000/billing/payment-callback");

        builder.ConfigureTestServices(services =>
        {
            // Gỡ các Hosted BackgroundService của modules khi chạy test HTTP/RBAC để tránh query DB định kỳ
            var hostedDescriptors = services
                .Where(d => d.ServiceType == typeof(IHostedService)
                    && d.ImplementationType?.Namespace?.StartsWith("HomeMatch.Modules.", StringComparison.Ordinal) == true)
                .ToList();

            foreach (var descriptor in hostedDescriptors)
            {
                services.Remove(descriptor);
            }
        });
    }

    public static string CreateBearerToken(long userId, string role, string? email = null, int securityVersion = 1)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(JwtRegisteredClaimNames.Email, email ?? $"{role.ToLowerInvariant()}{userId}@test.vn"),
            new(ClaimTypes.Role, role),
            new(ClaimTypes.Name, $"Test {role} {userId}"),
            new("security_version", securityVersion.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken(
            issuer: TestIssuer,
            audience: TestAudience,
            claims: claims,
            notBefore: now.AddMinutes(-1),
            expires: now.AddMinutes(30),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public HttpClient CreateAuthenticatedClient(long userId, string role)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            CreateBearerToken(userId, role));
        return client;
    }
}
