using System.Net;
using System.Reflection;
using System.Security.Claims;
using System.Text.Encodings.Web;
using HomeMatch.Modules.Identity.Application.Features.TenantOverview.GetTenantDashboard;
using HomeMatch.Modules.Identity.Application.Features.TenantOverview.GetViewedListings;
using HomeMatch.Modules.Identity.Presentation.Endpoints.Profile;
using HomeMatch.Modules.Listings;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Application.DTOs;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Presentation.Endpoints;
using HomeMatch.Modules.Properties;
using HomeMatch.Modules.Properties.Application.Interfaces;
using HomeMatch.Modules.Properties.Presentation.Endpoints;
using HomeMatch.Modules.Viewings;
using HomeMatch.Modules.Viewings.Application.Interfaces;
using HomeMatch.Shared.Common;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Messaging;
using HomeMatch.Shared.Contracts.Notifications;
using HomeMatch.Shared.Contracts.Viewings;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace HomeMatch.IntegrationTests;

// Real routing, binding, authorization and handlers; strict doubles replace external I/O.
public sealed class RegressionApi : IAsyncLifetime
{
    private WebApplication? _app;
    public HttpClient Client { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.ConfigureKestrel(options => options.Listen(IPAddress.Loopback, 0));
        builder.Logging.ClearProviders();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=unused_http_test"
        });
        builder.Services.AddPropertiesModule(builder.Configuration)
            .AddListingsModule(builder.Configuration).AddViewingsModule(builder.Configuration);
        builder.Services.RemoveAll<IHostedService>();
        builder.Services.AddScoped<GetTenantDashboardHandler>();
        builder.Services.AddScoped<GetViewedListingsHandler>();
        builder.Services.AddAuthentication("Regression")
            .AddScheme<AuthenticationSchemeOptions, RegressionAuthentication>("Regression", _ => { });
        builder.Services.AddAuthorization();

        builder.Services.AddSingleton(StrictDouble.Create<IIdentityUserReader>((method, args) => method switch
        {
            "GetUserByIdAsync" => Task.FromResult<IdentityUserInfo?>(new((long)args[0]!, "Tenant", "tenant@example.test", Role: "Tenant")),
            _ => throw new NotSupportedException(method)
        }));
        builder.Services.AddSingleton(StrictDouble.Create<ITenantListingActivityReader>((method, args) =>
        {
            Assert.Equal(7L, args[0]);
            return method switch
            {
                "GetTotalViewedListingsCountAsync" or "GetTotalSavedListingsCountAsync" => Task.FromResult(0),
                "GetViewedListingsPagedAsync" => Task.FromResult<(IReadOnlyList<ViewedListingContractItem>, int)>(([], 0)),
                _ => throw new NotSupportedException(method)
            };
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IViewingStatsReader>((_, args) =>
        {
            Assert.Equal(7L, args[0]);
            return Task.FromResult(0);
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IMessagingStatsReader>((_, args) =>
        {
            Assert.Equal(7L, args[0]);
            return Task.FromResult(0);
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IListingContractReader>((method, _) => method switch
        {
            "GetListingByIdAsync" => Task.FromResult<ListingContractInfo?>(new(1, 10, 99, "Room", 100, null, null, true)),
            "GetListingIdsByRoomIdAsync" => Task.FromResult<IReadOnlyList<long>>([1]),
            _ => throw new NotSupportedException(method)
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IViewingAppointmentRepository>((method, _) => method switch
        {
            "HasOverlappingAppointmentAsync" => Task.FromResult(false),
            "AddAsync" or "SaveChangesAsync" => Task.CompletedTask,
            _ => throw new NotSupportedException(method)
        }));
        builder.Services.AddSingleton(StrictDouble.Create<INotificationPublisher>((_, _) => Task.CompletedTask));
        builder.Services.AddSingleton(StrictDouble.Create<IRoomListingReader>((method, _) => method switch
        {
            "GetRoomAsync" => Task.FromResult<RoomListingSnapshot?>(new(10, 1, 7, "AVAILABLE", "01", "001", "Street", null, null)),
            _ => throw new NotSupportedException(method)
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IListingRepository>((method, args) => method switch
        {
            "RoomHasListingAsync" or "SlugExistsAsync" => Task.FromResult(false),
            "Add" => null,
            "SaveChangesAsync" => Task.FromResult(Result.Success()),
            "GetCoordinatesAsync" => Task.FromResult<ListingCoordinates?>(null),
            "GetOwnedAsync" => OwnedListing(args),
            "GetMineAsync" => Task.FromResult<IReadOnlyList<Listing>>([]),
            _ => throw new NotSupportedException(method)
        }));
        builder.Services.AddSingleton(StrictDouble.Create<IPropertyRepository>((method, args) =>
        {
            Assert.Equal(7L, args[0]);
            return method switch
            {
                "GetOwnedAsync" => Task.FromResult<HomeMatch.Modules.Properties.Domain.Entities.Property?>(null),
                "IsOwnedAsync" => Task.FromResult(false),
                "GetMineAsync" => Task.FromResult<IReadOnlyList<HomeMatch.Modules.Properties.Application.DTOs.PropertyResult>>([]),
                _ => throw new NotSupportedException(method)
            };
        }));

        _app = builder.Build();
        _app.UseAuthentication();
        _app.UseAuthorization();
        _app.MapViewingsEndpoints();
        _app.MapGroup("/api/v1/identity").MapTenantOverviewEndpoints();
        _app.MapGroup("/api/v1/properties").MapPropertyEndpoints();
        _app.MapGroup("/api/v1/properties").MapTariffEndpoints();
        _app.MapGroup("/api/v1/listings").MapListingEndpoints();
        await _app.StartAsync();
        var address = _app.Services.GetRequiredService<IServer>().Features
            .Get<IServerAddressesFeature>()!.Addresses.Single();
        Client = new HttpClient { BaseAddress = new Uri(address) };
    }

    public async Task DisposeAsync()
    {
        Client.Dispose();
        if (_app is not null) await _app.DisposeAsync();
    }

    private static Task<Listing?> OwnedListing(object?[] args)
    {
        Assert.Equal(7L, args[0]);
        return Task.FromResult<Listing?>((long)args[1]! == 1
            ? new Listing { Id = 1, LandlordId = 7, RoomId = 10, Title = "Room", Description = "Description", Price = 100, DepositAmount = 0, MinLeaseMonths = 1, Status = "DRAFT" }
            : null);
    }
}

public class StrictDouble : DispatchProxy
{
    private Func<string, object?[], object?> _invoke = null!;

    public static T Create<T>(Func<string, object?[], object?> invoke) where T : class
    {
        var proxy = Create<T, StrictDouble>();
        ((StrictDouble)(object)proxy)._invoke = invoke;
        return proxy;
    }

    protected override object? Invoke(MethodInfo? targetMethod, object?[]? args) =>
        _invoke(targetMethod!.Name, args ?? []);
}

// Test-only identity transport; production JWT authentication is not replaced in application code.
public sealed class RegressionAuthentication(IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger, UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("X-Test-Role", out var role))
            return Task.FromResult(AuthenticateResult.NoResult());
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, "7"), new Claim(ClaimTypes.Role, role.ToString())], Scheme.Name));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme.Name)));
    }
}
