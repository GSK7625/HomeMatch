using HomeMatch.Api.Middleware;
using HomeMatch.Modules.Billing;
using HomeMatch.Modules.Billing.Infrastructure.Persistence;
using HomeMatch.Modules.Identity;
using HomeMatch.Modules.Identity.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Infrastructure.Persistence.Seed;
using HomeMatch.Modules.Leasing;
using HomeMatch.Modules.Leasing.Infrastructure.Persistence;
using HomeMatch.Modules.Listings;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Messaging;
using HomeMatch.Modules.Messaging.Infrastructure.Persistence;
using HomeMatch.Modules.Notifications;
using HomeMatch.Modules.Notifications.Infrastructure.Persistence;
using HomeMatch.Modules.Properties;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Infrastructure.Persistence.Seed;
using HomeMatch.Modules.Viewings;
using HomeMatch.Modules.Viewings.Infrastructure.Persistence;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// 1. Core Services & OpenAPI (Chỉ kích hoạt trên Development)
if (builder.Environment.IsDevelopment())
{
    builder.Services.AddOpenApi(options =>
    {
        options.AddDocumentTransformer((document, context, cancellationToken) =>
        {
            document.Components ??= new OpenApiComponents();
            document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
            document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Description = "Dán Access Token vào đây (không cần gõ chữ 'Bearer '):"
            };

            document.Security ??= [];
            document.Security.Add(new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer", document)] = []
            });

            // Chuẩn hóa Type cho các Query Parameter để Swagger UI hiển thị đúng integer($int64)
            if (document.Paths != null)
            {
                foreach (var path in document.Paths.Values)
                {
                    if (path.Operations != null)
                    {
                        foreach (var operation in path.Operations.Values)
                        {
                            if (operation.Parameters != null)
                            {
                                foreach (var param in operation.Parameters)
                                {
                                    if (param.Schema is OpenApiSchema schema && schema.Type.HasValue)
                                    {
                                        if ((schema.Type.Value & JsonSchemaType.Integer) != 0)
                                        {
                                            schema.Type = JsonSchemaType.Integer;
                                        }
                                        else if ((schema.Type.Value & JsonSchemaType.String) != 0)
                                        {
                                            schema.Type = JsonSchemaType.String;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            return Task.CompletedTask;
        });
    });
}

// 2. CORS configuration (reads allowed origins dynamically from appsettings / environment)
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000", "http://127.0.0.1:3000"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 3. Register Modules
builder.Services
    .AddIdentityModule(builder.Configuration)
    .AddPropertiesModule(builder.Configuration)
    .AddListingsModule(builder.Configuration)
    .AddViewingsModule(builder.Configuration)
    .AddMessagingModule(builder.Configuration)
    .AddLeasingModule(builder.Configuration)
    .AddBillingModule(builder.Configuration)
    .AddNotificationsModule(builder.Configuration);

// 3.5 Forwarded Headers (Nginx / Docker bridge & Cloudflare)
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var app = builder.Build();

// 4. HTTP Pipeline & Middlewares
app.UseForwardedHeaders();
app.UseTraceId();
app.UseCustomExceptionHandling();

// OpenAPI & Swagger UI (Tuyệt đối không mở trên Production)
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "HomeMatch API v1");
        options.RoutePrefix = "swagger";
    });
}

// Tự động chạy Migration và Seed dữ liệu khi khởi động (bỏ qua trong môi trường Testing để chạy WebApplicationFactory độc lập DB)
if (!app.Environment.IsEnvironment("Testing"))
{
    using var scope = app.Services.CreateScope();
    var identityDb = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
    await identityDb.Database.MigrateAsync();
    var propertiesDb = scope.ServiceProvider.GetRequiredService<PropertiesDbContext>();
    await propertiesDb.Database.MigrateAsync();
    var listingsDb = scope.ServiceProvider.GetRequiredService<ListingsDbContext>();
    await listingsDb.Database.MigrateAsync();
    await PropertiesDataSeeder.SeedAsync(propertiesDb);
    await IdentityDataSeeder.SeedRolesAsync(scope.ServiceProvider);
    if (app.Environment.IsDevelopment())
    {
        await IdentityDataSeeder.SeedDefaultUsersAsync(scope.ServiceProvider);
    }
    else
    {
        await IdentityDataSeeder.SeedInitialAdminAsync(scope.ServiceProvider, app.Configuration);
    }
    var viewingsDb = scope.ServiceProvider.GetRequiredService<ViewingsDbContext>();
    await viewingsDb.Database.MigrateAsync();

    var messagingDb = scope.ServiceProvider.GetRequiredService<MessagingDbContext>();
    await messagingDb.Database.MigrateAsync();

    var notificationsDb = scope.ServiceProvider.GetRequiredService<NotificationsDbContext>();
    await notificationsDb.Database.MigrateAsync();

    var leasingDb = scope.ServiceProvider.GetRequiredService<LeasingDbContext>();
    await leasingDb.Database.MigrateAsync();

    var billingDb = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
    await billingDb.Database.MigrateAsync();
}

app.UseCors("AllowFrontend");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

// 5. System Health & Status Endpoints
app.MapGet("/health", () => Results.Ok(new
{
    status = "Healthy",
    timestamp = DateTime.UtcNow,
    environment = app.Environment.EnvironmentName,
    framework = ".NET 10"
})).WithTags("System");

app.MapGet("/api/v1/system/status", () => Results.Ok(new
{
    application = "HomeMatch Modular Monolith API",
    version = "1.0.0",
    framework = ".NET 10",
    modules = new[]
    {
        "Identity", "Properties", "Listings", "Viewings",
        "Messaging", "Leasing", "Billing", "Notifications"
    },
    status = "Online",
    serverTime = DateTime.UtcNow
})).WithTags("System");

// 6. Map Module Endpoints
app.MapIdentityEndpoints();
app.MapPropertiesEndpoints();
app.MapListingsEndpoints();
app.MapViewingsEndpoints();
app.MapMessagingEndpoints();
app.MapLeasingEndpoints();
app.MapBillingEndpoints();
app.MapNotificationsEndpoints();

app.Run();

public partial class Program { }
