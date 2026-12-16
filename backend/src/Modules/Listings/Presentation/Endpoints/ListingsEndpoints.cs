using System.Security.Claims;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.AddComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.ClearComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.GetMyComparisons;
using HomeMatch.Modules.Listings.Application.Features.Comparisons.RemoveComparisonItem;
using HomeMatch.Modules.Listings.Application.Features.Listings.DeleteListing;
using HomeMatch.Modules.Listings.Presentation.Endpoints.Requests;
using HomeMatch.Modules.Listings.Presentation.Endpoints.Responses;
using HomeMatch.Modules.Listings.Application.Features.Listings.CreateListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.CompareRooms;
using HomeMatch.Modules.Listings.Application.Features.Listings.EstimateRoomPrice;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetMyListingById;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetMyListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetPublicListingById;
using HomeMatch.Modules.Listings.Application.Features.Listings.GetPublicListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchMapPins;
using HomeMatch.Modules.Listings.Application.Features.Listings.HideListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.SubmitListing;
using HomeMatch.Modules.Listings.Application.Features.Listings.UpdateListing;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.GetSavedListings;
using HomeMatch.Modules.Listings.Application.Features.SavedListings.ToggleSaveListing;
using HomeMatch.Shared.Common;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace HomeMatch.Modules.Listings.Presentation.Endpoints;

public static class ListingsEndpoints
{
    public static void MapListingEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("/compare", CompareRoomsAsync)
            .RequireAuthorization()
            .WithName("Listings.CompareRooms")
            .WithSummary("So sánh tối đa 3 phòng có tin đăng công khai")
            .Produces<ApiResponse<IReadOnlyList<PublicListingDetailResponse>>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapGet("/comparisons", GetMyComparisonsAsync)
            .RequireAuthorization()
            .WithName("Listings.GetComparisons")
            .WithSummary("Lấy danh sách phòng đang nằm trong khay so sánh của tài khoản")
            .Produces<ApiResponse<IReadOnlyList<PublicListingDetailResponse>>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/comparisons/{listingId:long}", AddComparisonItemAsync)
            .RequireAuthorization()
            .WithName("Listings.AddComparisonItem")
            .WithSummary("Thêm một tin đăng vào khay so sánh của tài khoản (tối đa 3)")
            .Produces<ApiResponse<IReadOnlyList<PublicListingDetailResponse>>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<object>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<object>>(StatusCodes.Status409Conflict);

        group.MapDelete("/comparisons/{listingId:long}", RemoveComparisonItemAsync)
            .RequireAuthorization()
            .WithName("Listings.RemoveComparisonItem")
            .WithSummary("Xóa một tin đăng khỏi khay so sánh của tài khoản")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<object>>(StatusCodes.Status404NotFound);

        group.MapDelete("/comparisons", ClearComparisonsAsync)
            .RequireAuthorization()
            .WithName("Listings.ClearComparisons")
            .WithSummary("Xóa toàn bộ khay so sánh của tài khoản")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapGet("/search", SearchAsync)
            .AllowAnonymous()
            .WithName("Listings.Search")
            .WithSummary("Tìm phòng theo giá, địa điểm, từ khóa, loại phòng, số người, diện tích và tiện nghi")
            .Produces<ApiResponse<SearchListingsResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapGet("/map-pins", SearchMapPinsAsync)
            .AllowAnonymous()
            .WithName("Listings.MapPins")
            .WithSummary("Lấy danh sách ghim bản đồ nhẹ theo bộ lọc và vùng nhìn bbox")
            .Produces<ApiResponse<SearchMapPinsResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapGet("/", GetPublicAsync)
            .AllowAnonymous()
            .WithName("Listings.GetPublic")
            .WithSummary("Lấy danh sách tin đăng công khai")
            .Produces<ApiResponse<IReadOnlyList<ListingSummaryResponse>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapGet("/{listingId:long}", GetPublicByIdAsync)
            .AllowAnonymous()
            .WithName("Listings.GetPublicById")
            .WithSummary("Lấy chi tiết tin đăng công khai")
            .Produces<ApiResponse<PublicListingDetailResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status404NotFound);

        group.MapPost("/estimate-price", EstimateRoomPriceAsync)
            .RequireAuthorization()
            .WithName("Listings.EstimatePrice")
            .WithSummary("Dự đoán khoảng giá thuê đề xuất từ AI (P10-P50-P90) cho một phòng")
            .Produces<ApiResponse<PriceEstimateResult>>(StatusCodes.Status200OK);

        group.MapGet("/{listingId:long}/price-benchmark", GetListingPriceBenchmarkAsync)
            .AllowAnonymous()
            .WithName("Listings.PriceBenchmark")
            .WithSummary("Lấy đánh giá mức giá thị trường từ AI (P10-P50-P90) cho tin đăng")
            .Produces<ApiResponse<PriceEstimateResult>>(StatusCodes.Status200OK);

        group.MapDelete("/{listingId:long}", DeleteAsync)
            .RequireAuthorization(policy => policy.RequireAuthenticatedUser().RequireRole("Landlord"))
            .WithName("Listings.Delete")
            .WithSummary("Xóa mềm tài nguyên, giữ dữ liệu lịch sử")
            .Produces(StatusCodes.Status204NoContent)
            .Produces<ApiResponse<object>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<object>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<object>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<object>>(StatusCodes.Status409Conflict);

        group.MapPost("/", CreateAsync)
            .RequireAuthorization()
            .WithName("Listings.Create")
            .WithSummary("Tạo mới tin đăng")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapGet("/mine", GetMineAsync)
            .RequireAuthorization()
            .WithName("Listings.GetMine")
            .WithSummary("Lấy danh sách tin đăng của chủ nhà")
            .Produces<ApiResponse<IReadOnlyList<ListingSummaryResponse>>>(StatusCodes.Status200OK);

        group.MapGet("/mine/{listingId:long}", GetMineByIdAsync)
            .RequireAuthorization()
            .WithName("Listings.GetMineById")
            .WithSummary("Lấy chi tiết tin đăng của chủ nhà")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status404NotFound);

        group.MapPatch("/{listingId:long}", UpdateAsync)
            .RequireAuthorization()
            .WithName("Listings.Update")
            .WithSummary("Cập nhật thông tin tin đăng")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapPost("/{listingId:long}/submit", SubmitAsync)
            .RequireAuthorization(policy => policy.RequireAuthenticatedUser().RequireRole("Landlord"))
            .WithName("Listings.Submit")
            .WithSummary("Chủ nhà gửi tin đăng để Admin duyệt")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapPost("/{listingId:long}/publish", SubmitAsync)
            .RequireAuthorization(policy => policy.RequireAuthenticatedUser().RequireRole("Landlord"))
            .WithMetadata(new ObsoleteAttribute("Dùng POST /api/v1/listings/{listingId}/submit."))
            .WithName("Listings.Publish")
            .WithSummary("[Deprecated] Gửi duyệt tin; dùng /submit. Không tự công khai tin.")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        group.MapPost("/{listingId:long}/hide", HideAsync)
            .RequireAuthorization()
            .WithName("Listings.Hide")
            .WithSummary("Ẩn tin đăng")
            .Produces<ApiResponse<ListingResponse>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<string>>(StatusCodes.Status400BadRequest);

        // ── Saved Listings (Favorites) ──────────────────────────────────────────
        group.MapPost("/{listingId:long}/save", ToggleSaveAsync)
            .RequireAuthorization(policy => policy.RequireAuthenticatedUser().RequireRole("Tenant"))
            .WithName("Listings.ToggleSave")
            .WithSummary("Người thuê lưu hoặc bỏ lưu tin đăng yêu thích")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status403Forbidden);

        group.MapGet("/saved", GetSavedAsync)
            .RequireAuthorization(policy => policy.RequireAuthenticatedUser().RequireRole("Tenant"))
            .WithName("Listings.GetSaved")
            .WithSummary("Lấy danh sách tin đăng yêu thích của người thuê")
            .Produces<ApiResponse<IReadOnlyList<SavedListingResponse>>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status403Forbidden);

    }

    private static async Task<IResult> DeleteAsync(ClaimsPrincipal user, long listingId,
        DeleteListingHandler handler, CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();
        var result = await handler.HandleAsync(new(landlordId.Value, listingId), cancellationToken);
        return result.IsFailure ? ListingsHttpErrors.Failure(result.Error) : Results.NoContent();
    }

    private static async Task<IResult> CompareRoomsAsync(
        [FromQuery] long[]? roomIds, CompareRoomsHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new(roomIds), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<PublicListingDetailResponse>>.Success(
            result.Value.Select(ListingResponseMapper.ToResponse).ToArray()));
    }

    private static async Task<IResult> SearchAsync(
        [FromQuery] long? minPrice, [FromQuery] long? maxPrice,
        [FromQuery] string? provinceCode, [FromQuery] string? wardCode,
        [FromQuery] string? keyword, [FromQuery] string? roomType,
        [FromQuery] int? occupants, [FromQuery] decimal? minArea, [FromQuery] decimal? maxArea,
        [FromQuery] long[]? amenityIds, [FromQuery] int? page, [FromQuery] int? pageSize,
        [FromQuery] string? propertyType, [FromQuery] double? latitude, [FromQuery] double? longitude, [FromQuery] int? radiusMeters,
        SearchListingsHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new(minPrice, maxPrice, provinceCode, wardCode,
            keyword, roomType, occupants, minArea, maxArea, amenityIds, page ?? 1, pageSize ?? 20, propertyType, latitude, longitude, radiusMeters), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        var value = result.Value;
        return Results.Ok(ApiResponse<SearchListingsResponse>.Success(new(
            ListingResponseMapper.ToResponse(value.Items), value.Page, value.PageSize, value.TotalCount)));
    }

    private static async Task<IResult> SearchMapPinsAsync(
        [FromQuery] long? minPrice, [FromQuery] long? maxPrice,
        [FromQuery] string? provinceCode, [FromQuery] string? wardCode,
        [FromQuery] string? keyword, [FromQuery] string? roomType,
        [FromQuery] int? occupants, [FromQuery] decimal? minArea, [FromQuery] decimal? maxArea,
        [FromQuery] long[]? amenityIds, [FromQuery] string? propertyType,
        [FromQuery] double? latitude, [FromQuery] double? longitude, [FromQuery] int? radiusMeters,
        [FromQuery] double? minLat, [FromQuery] double? maxLat,
        [FromQuery] double? minLng, [FromQuery] double? maxLng,
        [FromQuery] int? limit,
        SearchMapPinsHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new(
            minPrice, maxPrice, provinceCode, wardCode, keyword, roomType, occupants,
            minArea, maxArea, amenityIds, propertyType, latitude, longitude, radiusMeters,
            minLat, maxLat, minLng, maxLng, limit ?? 200), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<SearchMapPinsResponse>.Success(ListingResponseMapper.ToResponse(result.Value)));
    }

    private static async Task<IResult> GetPublicAsync(
        [FromQuery] int? limit,
        GetPublicListingsHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetPublicListingsQuery(limit ?? 20), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<ListingSummaryResponse>>.Success(ListingResponseMapper.ToResponse(result.Value)));
    }

    private static async Task<IResult> GetPublicByIdAsync(
        HttpContext httpContext,
        long listingId,
        GetPublicListingByIdHandler handler,
        CancellationToken cancellationToken)
    {
        var viewerUserId = RequestActor.UserId(httpContext.User);
        var ipAddress = ExtractClientIp(httpContext);
        var result = await handler.HandleAsync(
            new GetPublicListingByIdQuery(listingId, viewerUserId, ipAddress),
            cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<PublicListingDetailResponse>.Success(ListingResponseMapper.ToResponse(result.Value)));
    }

    private static string? ExtractClientIp(HttpContext httpContext)
    {
        var rawIp = httpContext.Connection.RemoteIpAddress?.ToString();
        if (string.IsNullOrWhiteSpace(rawIp)) return null;
        rawIp = rawIp.Trim();
        return rawIp.Length <= 45 ? rawIp : rawIp[..45];
    }

    private static async Task<IResult> CreateAsync(
        ClaimsPrincipal user,
        [FromBody] CreateListingRequest request,
        CreateListingHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var command = new CreateListingCommand(
            landlordId.Value,
            request.RoomId,
            request.Title,
            request.Description,
            request.Price,
            request.DepositAmount,
            request.MinLeaseMonths,
            request.HouseRules);

        var result = await handler.HandleAsync(command, cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Created($"/api/v1/listings/mine/{result.Value.Id}", ApiResponse<ListingResponse>.Success(ListingResponseMapper.ToResponse(result.Value, includeReview: true)));
    }

    private static async Task<IResult> GetMineAsync(
        ClaimsPrincipal user,
        GetMyListingsHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var result = await handler.HandleAsync(new GetMyListingsQuery(landlordId.Value), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<ListingSummaryResponse>>.Success(ListingResponseMapper.ToResponse(result.Value)));
    }

    private static async Task<IResult> GetMineByIdAsync(
        ClaimsPrincipal user,
        long listingId,
        GetMyListingByIdHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var result = await handler.HandleAsync(new GetMyListingByIdQuery(landlordId.Value, listingId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<ListingResponse>.Success(ListingResponseMapper.ToResponse(result.Value, includeReview: true)));
    }

    private static async Task<IResult> UpdateAsync(
        ClaimsPrincipal user,
        long listingId,
        [FromBody] UpdateListingRequest request,
        UpdateListingHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var command = new UpdateListingCommand(
            landlordId.Value,
            listingId,
            request.Title,
            request.Description,
            request.Price,
            request.DepositAmount,
            request.MinLeaseMonths,
            request.HouseRules);

        var result = await handler.HandleAsync(command, cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<ListingResponse>.Success(ListingResponseMapper.ToResponse(result.Value, includeReview: true)));
    }

    private static async Task<IResult> SubmitAsync(
        ClaimsPrincipal user,
        long listingId,
        SubmitListingHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var result = await handler.HandleAsync(new SubmitListingCommand(landlordId.Value, listingId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<ListingResponse>.Success(ListingResponseMapper.ToResponse(result.Value, includeReview: true)));
    }

    private static async Task<IResult> HideAsync(
        ClaimsPrincipal user,
        long listingId,
        HideListingHandler handler,
        CancellationToken cancellationToken)
    {
        var landlordId = RequestActor.LandlordId(user);
        if (landlordId is null) return ListingsHttpErrors.MissingLandlord();

        var result = await handler.HandleAsync(new HideListingCommand(landlordId.Value, listingId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<ListingResponse>.Success(ListingResponseMapper.ToResponse(result.Value, includeReview: true)));
    }

    private static async Task<IResult> ToggleSaveAsync(
        ClaimsPrincipal user,
        long listingId,
        ToggleSaveListingHandler handler,
        CancellationToken cancellationToken)
    {
        var tenantId = RequestActor.TenantId(user);
        if (tenantId is null) return ListingsHttpErrors.MissingTenant();

        var result = await handler.HandleAsync(new ToggleSaveListingCommand(tenantId.Value, listingId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<bool>.Success(result.Value));
    }

    private static async Task<IResult> GetSavedAsync(
        ClaimsPrincipal user,
        GetSavedListingsHandler handler,
        CancellationToken cancellationToken)
    {
        var tenantId = RequestActor.TenantId(user);
        if (tenantId is null) return ListingsHttpErrors.MissingTenant();

        var result = await handler.HandleAsync(new GetSavedListingsQuery(tenantId.Value), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<SavedListingResponse>>.Success(ListingResponseMapper.ToResponse(result.Value)));
    }

    private sealed record EstimatePriceRequestBody(long RoomId);

    private static async Task<IResult> EstimateRoomPriceAsync(
        [FromBody] EstimatePriceRequestBody request,
        EstimateRoomPriceHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new EstimateRoomPriceQuery(request.RoomId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<PriceEstimateResult>.Success(result.Value));
    }

    private static async Task<IResult> GetListingPriceBenchmarkAsync(
        long listingId,
        GetPublicListingByIdHandler listingHandler,
        EstimateRoomPriceHandler estimateHandler,
        CancellationToken cancellationToken)
    {
        var listingResult = await listingHandler.HandleAsync(new GetPublicListingByIdQuery(listingId), cancellationToken);
        if (listingResult.IsFailure) return ListingsHttpErrors.Failure(listingResult.Error);

        var estimateResult = await estimateHandler.HandleAsync(
            new EstimateRoomPriceQuery(listingResult.Value.Listing.RoomId), cancellationToken);
        if (estimateResult.IsFailure) return ListingsHttpErrors.Failure(estimateResult.Error);

        return Results.Ok(ApiResponse<PriceEstimateResult>.Success(estimateResult.Value));
    }

    private static async Task<IResult> GetMyComparisonsAsync(
        ClaimsPrincipal user,
        GetMyComparisonsHandler handler,
        CancellationToken cancellationToken)
    {
        var userId = RequestActor.UserId(user);
        if (userId is null) return ListingsHttpErrors.MissingUser();

        var result = await handler.HandleAsync(new GetMyComparisonsQuery(userId.Value), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<PublicListingDetailResponse>>.Success(
            result.Value.Select(ListingResponseMapper.ToResponse).ToArray()));
    }

    private static async Task<IResult> AddComparisonItemAsync(
        ClaimsPrincipal user,
        long listingId,
        AddComparisonItemHandler handler,
        CancellationToken cancellationToken)
    {
        var userId = RequestActor.UserId(user);
        if (userId is null) return ListingsHttpErrors.MissingUser();

        var result = await handler.HandleAsync(new AddComparisonItemCommand(userId.Value, listingId), cancellationToken);
        if (result.IsFailure) return ListingsHttpErrors.Failure(result.Error);
        return Results.Ok(ApiResponse<IReadOnlyList<PublicListingDetailResponse>>.Success(
            result.Value.Select(ListingResponseMapper.ToResponse).ToArray()));
    }

    private static async Task<IResult> RemoveComparisonItemAsync(
        ClaimsPrincipal user,
        long listingId,
        RemoveComparisonItemHandler handler,
        CancellationToken cancellationToken)
    {
        var userId = RequestActor.UserId(user);
        if (userId is null) return ListingsHttpErrors.MissingUser();

        var result = await handler.HandleAsync(new RemoveComparisonItemCommand(userId.Value, listingId), cancellationToken);
        return result.IsFailure ? ListingsHttpErrors.Failure(result.Error) : Results.NoContent();
    }

    private static async Task<IResult> ClearComparisonsAsync(
        ClaimsPrincipal user,
        ClearComparisonsHandler handler,
        CancellationToken cancellationToken)
    {
        var userId = RequestActor.UserId(user);
        if (userId is null) return ListingsHttpErrors.MissingUser();

        var result = await handler.HandleAsync(new ClearComparisonsCommand(userId.Value), cancellationToken);
        return result.IsFailure ? ListingsHttpErrors.Failure(result.Error) : Results.NoContent();
    }
}
