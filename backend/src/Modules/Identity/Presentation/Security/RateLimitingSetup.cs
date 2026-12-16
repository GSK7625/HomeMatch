using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using HomeMatch.Modules.Identity.Domain.Constants;
using HomeMatch.Shared.Common;

namespace HomeMatch.Modules.Identity.Presentation.Security;

public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    public int RegisterPermitLimit { get; set; } = 100;
    public int RegisterWindowMinutes { get; set; } = 15;

    public int LoginPermitLimit { get; set; } = 100;
    public int LoginWindowMinutes { get; set; } = 1;

    public int ForgotPasswordPermitLimit { get; set; } = 30;
    public int ForgotPasswordWindowMinutes { get; set; } = 15;
}

public static class RateLimitingSetup
{
    public const string RegisterPolicy = "auth-register";
    public const string LoginPolicy = "auth-login";
    public const string ForgotPasswordPolicy = "auth-forgot";

    public static string ResolveClientIp(HttpContext httpContext)
    {
        var cfIp = httpContext.Request.Headers["CF-Connecting-IP"].FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(cfIp))
        {
            return cfIp.Trim();
        }

        var remoteIp = httpContext.Connection.RemoteIpAddress?.ToString();
        return string.IsNullOrWhiteSpace(remoteIp) ? "unknown" : remoteIp;
    }

    public static IServiceCollection AddIdentityRateLimiting(
        this IServiceCollection services,
        IConfiguration? configuration = null)
    {
        var rateLimitingOptions = new RateLimitingOptions();
        configuration?.GetSection(RateLimitingOptions.SectionName).Bind(rateLimitingOptions);

        var registerPermit = Math.Max(1, rateLimitingOptions.RegisterPermitLimit);
        var registerWindow = Math.Max(1, rateLimitingOptions.RegisterWindowMinutes);
        var loginPermit = Math.Max(1, rateLimitingOptions.LoginPermitLimit);
        var loginWindow = Math.Max(1, rateLimitingOptions.LoginWindowMinutes);
        var forgotPermit = Math.Max(1, rateLimitingOptions.ForgotPasswordPermitLimit);
        var forgotWindow = Math.Max(1, rateLimitingOptions.ForgotPasswordWindowMinutes);

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (context, token) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                context.HttpContext.Response.ContentType = "application/json";

                var error = new Error(
                    IdentityErrors.RateLimitExceeded,
                    "Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít phút.");

                await context.HttpContext.Response.WriteAsJsonAsync(
                    ApiResponse.Failure<object>(error),
                    cancellationToken: token);
            };

            // 1. Policy Đăng ký
            options.AddPolicy(RegisterPolicy, httpContext =>
            {
                var clientIp = ResolveClientIp(httpContext);
                return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = registerPermit,
                    Window = TimeSpan.FromMinutes(registerWindow),
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                });
            });

            // 2. Policy Đăng nhập
            options.AddPolicy(LoginPolicy, httpContext =>
            {
                var clientIp = ResolveClientIp(httpContext);
                return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = loginPermit,
                    Window = TimeSpan.FromMinutes(loginWindow),
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                });
            });

            // 3. Policy Quên mật khẩu
            options.AddPolicy(ForgotPasswordPolicy, httpContext =>
            {
                var clientIp = ResolveClientIp(httpContext);
                return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = forgotPermit,
                    Window = TimeSpan.FromMinutes(forgotWindow),
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                });
            });
        });

        return services;
    }
}
