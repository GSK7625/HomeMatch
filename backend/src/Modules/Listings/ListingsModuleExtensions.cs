using HomeMatch.Modules.Listings.Application.Features.AdminDashboard;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.AddComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.ClearComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.GetMyComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.RemoveComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.AddListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.UploadListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.DeleteListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.UpdateListingImage;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.DeleteListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.CompareRooms;
using HomeMatch.Modules.Listings.Application.Features.Listings.EstimateRoomPrice;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetMyListingById;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetMyListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetPublicListingById;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetPublicListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Application.Features.Listings.HideListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.SubmitListing;
using HomeMatch.Modules.Listings.Application.Features.Moderation.AdminHideListing;
using HomeMatch.Modules.Listings.Application.Features.Moderation.ApproveListing;
using HomeMatch.Modules.Listings.Application.Features.Moderation.GetAdminListings;
using HomeMatch.Modules.Listings.Application.Features.Moderation.RejectListing;
using HomeMatch.Modules.Listings.Application.Features.Moderation.GetPendingListings;
using HomeMatch.Modules.Listings.Application.Features.Moderation.GetReviewListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.UpdateListing;
using HomeMatch.Modules.Listings.Application.Features.Reports;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.GetSavedListings;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.ToggleSaveListing;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Infrastructure.Persistence.Repositories;
using HomeMatch.Modules.Listings.Infrastructure.Services;
using HomeMatch.Modules.Listings.Infrastructure.BackgroundServices;
using HomeMatch.Modules.Listings.Presentation.Endpoints;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Listings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace HomeMatch.Modules.Listings;

public static class ListingsModuleExtensions
{
    public static IServiceCollection AddListingsModule(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        services.AddDbContext<ListingsDbContext>(options =>
        {
            if (!string.IsNullOrEmpty(connectionString))
            {
                options.UseNpgsql(connectionString, npgsql =>
                {
                    npgsql.UseNetTopologySuite();
                    npgsql.MigrationsHistoryTable("__EFMigrationsHistory", "listings");
                });
            }
        });

        services.AddScoped<DeleteListingHandler>();
        services.AddScoped<IListingDeletionWriter, ListingDeletionWriter>();
        services.AddScoped<IListingRepository, ListingRepository>();
        services.AddScoped<IViolationReportRepository, ViolationReportRepository>();
        services.AddHostedService<ListingExpirationService>();
        services.AddScoped<IListingImageRepository, ListingImageRepository>();
        services.Configure<ListingR2Settings>(configuration.GetSection("R2"));
        services.AddSingleton<IListingImageStorage, R2ImageStorage>();
        services.AddSingleton<IListingImageProcessor, ImageSharpWebpProcessor>();
        services.AddScoped<UploadListingImageHandler>();
        services.AddScoped<ISavedListingRepository, SavedListingRepository>();
        services.AddScoped<IComparisonRepository, ComparisonRepository>();

        // Cross-module writers & readers
        services.AddScoped<IListingVisibilityWriter, ListingVisibilityWriter>();
        services.AddScoped<IRoomListingEditReader, ListingContractReader>();
        services.AddScoped<IListingContractReader, ListingContractReader>();
        services.AddScoped<IListingDashboardReader, ListingDashboardReader>();
        services.AddScoped<ITenantListingActivityReader, TenantListingActivityReader>();

        // Listings Handlers
        services.AddScoped<CreateListingHandler>();
        services.AddScoped<UpdateListingHandler>();
        services.AddScoped<SubmitListingHandler>();
        services.AddScoped<ApproveListingHandler>();
        services.AddScoped<RejectListingHandler>();
        services.AddScoped<GetPendingListingsHandler>();
        services.AddScoped<GetAdminListingsHandler>();
        services.AddScoped<GetReviewListingHandler>();
        services.AddScoped<AdminHideListingHandler>();
        services.AddScoped<GetAdminDashboardHandler>();
        services.AddScoped<CreateViolationReportHandler>();
        services.AddScoped<GetViolationReportsHandler>();
        services.AddScoped<ResolveViolationReportHandler>();
        services.AddScoped<HideListingHandler>();
        services.AddScoped<GetPublicListingsHandler>();
        services.AddScoped<SearchListingsHandler>();
        services.AddScoped<SearchMapPinsHandler>();
        services.AddScoped<GetPublicListingByIdHandler>();
        services.AddScoped<CompareRoomsHandler>();
        services.AddScoped<GetMyListingsHandler>();
        services.AddScoped<GetMyListingByIdHandler>();
        services.AddScoped<EstimateRoomPriceHandler>();

        // AI Price Estimation Microservice Client
        services.Configure<PriceEstimationOptions>(configuration.GetSection(PriceEstimationOptions.SectionName));
        services.AddHttpClient<IPriceEstimationService, HttpPriceEstimationService>((sp, client) =>
        {
            var opts = configuration.GetSection(PriceEstimationOptions.SectionName).Get<PriceEstimationOptions>()
                       ?? new PriceEstimationOptions();
            var baseUrl = string.IsNullOrWhiteSpace(opts.BaseUrl) ? "http://localhost:8000" : opts.BaseUrl;
            client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
            client.Timeout = TimeSpan.FromSeconds(10);
        });

        // Listing Images Handlers
        services.AddScoped<AddListingImageHandler>();
        services.AddScoped<UpdateListingImageHandler>();
        services.AddScoped<DeleteListingImageHandler>();

        // Saved Listings Handlers
        services.AddScoped<ToggleSaveListingHandler>();
        services.AddScoped<GetSavedListingsHandler>();

        // Comparisons Handlers
        services.AddScoped<GetMyComparisonsHandler>();
        services.AddScoped<AddComparisonItemHandler>();
        services.AddScoped<RemoveComparisonItemHandler>();
        services.AddScoped<ClearComparisonsHandler>();

        return services;
    }

    public static IEndpointRouteBuilder MapListingsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/listings").WithTags("Listings")
            .AddEndpointFilter<ListingRequestFilter>()
            .DisableValidation();
        group.MapGet("/ping", () => Results.Ok(new { module = "Listings", status = "Healthy", timestamp = DateTime.UtcNow }));
        group.MapListingEndpoints();
        group.MapListingImageEndpoints();
        endpoints.MapAdminListingEndpoints();
        endpoints.MapViolationReportEndpoints();

        return endpoints;
    }
}
