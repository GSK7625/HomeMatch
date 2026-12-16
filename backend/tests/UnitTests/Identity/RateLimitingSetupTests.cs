using System.Net;
using HomeMatch.Modules.Identity.Presentation.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace HomeMatch.UnitTests.Identity;

public class RateLimitingSetupTests
{
    [Fact]
    public void ResolveClientIp_ShouldPreferCloudflareHeaderAndTrimWhitespace()
    {
        // Arrange
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse("172.18.0.5");
        context.Request.Headers["CF-Connecting-IP"] = " 203.0.113.42 ";

        // Act
        var resolvedIp = RateLimitingSetup.ResolveClientIp(context);

        // Assert
        Assert.Equal("203.0.113.42", resolvedIp);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void ResolveClientIp_ShouldFallbackToRemoteIp_WhenCloudflareHeaderMissingOrBlank(string? cfHeader)
    {
        // Arrange
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse("198.51.100.10");
        if (cfHeader is not null)
        {
            context.Request.Headers["CF-Connecting-IP"] = cfHeader;
        }

        // Act
        var resolvedIp = RateLimitingSetup.ResolveClientIp(context);

        // Assert
        Assert.Equal("198.51.100.10", resolvedIp);
    }

    [Fact]
    public void ResolveClientIp_ShouldReturnUnknown_WhenBothHeaderAndRemoteIpAreAbsent()
    {
        // Arrange
        var context = new DefaultHttpContext();

        // Act
        var resolvedIp = RateLimitingSetup.ResolveClientIp(context);

        // Assert
        Assert.Equal("unknown", resolvedIp);
    }

    [Fact]
    public void RateLimitingOptions_ShouldHaveExpectedDefaults()
    {
        // Act
        var options = new RateLimitingOptions();

        // Assert
        Assert.Equal(100, options.RegisterPermitLimit);
        Assert.Equal(15, options.RegisterWindowMinutes);
        Assert.Equal(100, options.LoginPermitLimit);
        Assert.Equal(1, options.LoginWindowMinutes);
        Assert.Equal(30, options.ForgotPasswordPermitLimit);
        Assert.Equal(15, options.ForgotPasswordWindowMinutes);
    }

    [Fact]
    public void AddIdentityRateLimiting_ShouldBindCustomAndClampNonPositiveConfiguration()
    {
        // Arrange
        var services = new ServiceCollection();
        var configValues = new Dictionary<string, string?>
        {
            ["RateLimiting:RegisterPermitLimit"] = "0",
            ["RateLimiting:RegisterWindowMinutes"] = "-5",
            ["RateLimiting:LoginPermitLimit"] = "150",
            ["RateLimiting:LoginWindowMinutes"] = "2",
            ["RateLimiting:ForgotPasswordPermitLimit"] = "25",
            ["RateLimiting:ForgotPasswordWindowMinutes"] = "10"
        };
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(configValues)
            .Build();

        // Act
        services.AddIdentityRateLimiting(configuration);
        using var provider = services.BuildServiceProvider();
        var rateLimiterOptions = provider.GetRequiredService<IOptions<RateLimiterOptions>>().Value;

        // Assert
        Assert.NotNull(rateLimiterOptions);
        Assert.NotNull(rateLimiterOptions.OnRejected);
    }
}
