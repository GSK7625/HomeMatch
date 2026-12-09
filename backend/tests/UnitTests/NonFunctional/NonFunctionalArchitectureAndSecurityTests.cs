using System.Buffers.Binary;
using System.IdentityModel.Tokens.Jwt;
using System.Reflection;
using System.Security.Claims;
using System.Text;
using HomeMatch.Modules.Billing.Infrastructure.Persistence;
using HomeMatch.Modules.Identity;
using HomeMatch.Modules.Identity.Infrastructure.Identity;
using HomeMatch.Modules.Identity.Infrastructure.Persistence;
using HomeMatch.Modules.Identity.Infrastructure.Services;
using HomeMatch.Modules.Leasing.Infrastructure.Persistence;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.AddListingImage;
using HomeMatch.Modules.Listings.Application.Features.ListingImages.UploadListingImage;
using HomeMatch.Modules.Listings.Application.Features.Listings.SearchListings;
using HomeMatch.Modules.Listings.Application.Interfaces;
using HomeMatch.Modules.Listings.Domain.Entities;
using HomeMatch.Modules.Listings.Infrastructure.Persistence;
using HomeMatch.Modules.Messaging.Infrastructure.Persistence;
using HomeMatch.Modules.Notifications.Infrastructure.Persistence;
using HomeMatch.Modules.Properties.Infrastructure.Persistence;
using HomeMatch.Modules.Viewings.Infrastructure.Persistence;
using HomeMatch.Shared.Contracts;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.IdentityModel.Tokens;

namespace HomeMatch.UnitTests.NonFunctional;

/// <summary>
/// Bộ kiểm thử đơn vị chuyên biệt cho Yêu cầu phi chức năng (NFR):
/// Kiểm chứng cô lập kiến trúc Modular Monolith, tách biệt 8 Schema CSDL,
/// độ chính xác tiền tệ nguyên (BIGINT), mật mã băm mật khẩu PBKDF2, JWT,
/// kiểm tra chữ ký nhị phân (Magic Bytes) tệp tải lên và chống tràn phân trang.
/// </summary>
public sealed class NonFunctionalArchitectureAndSecurityTests
{
    private static readonly Type[] ModuleDbContextTypes =
    [
        typeof(IdentityDbContext),
        typeof(PropertiesDbContext),
        typeof(ListingsDbContext),
        typeof(ViewingsDbContext),
        typeof(MessagingDbContext),
        typeof(LeasingDbContext),
        typeof(BillingDbContext),
        typeof(NotificationsDbContext)
    ];

    // =========================================================================
    // 1. KIẾN TRÚC MODULAR MONOLITH & CÔ LẬP SCHEMA (TC-NFR-REL-01, TC-NFR-REL-02)
    // =========================================================================

    [Fact]
    public void ModularMonolith_ModuleAssemblies_ShouldNotReferenceOtherBusinessModules()
    {
        var moduleAssemblies = ModuleDbContextTypes
            .Select(t => t.Assembly)
            .Distinct()
            .ToArray();

        Assert.Equal(8, moduleAssemblies.Length);

        foreach (var assembly in moduleAssemblies)
        {
            var currentName = assembly.GetName().Name!;
            var forbiddenReferences = assembly.GetReferencedAssemblies()
                .Select(r => r.Name!)
                .Where(name => name.StartsWith("HomeMatch.Modules.", StringComparison.Ordinal)
                               && !string.Equals(name, currentName, StringComparison.Ordinal))
                .ToArray();

            Assert.True(
                forbiddenReferences.Length == 0,
                $"Module '{currentName}' tham chiếu trực tiếp trái phép sang module khác: {string.Join(", ", forbiddenReferences)}");
        }
    }

    [Fact]
    public void ModularMonolith_EachModuleDbContext_ShouldIsolateAllTablesInDedicatedSchema()
    {
        const string dummyConn = "Host=127.0.0.1;Database=homematch_schema_check;Username=u;Password=p";

        (DbContext Context, string ExpectedSchema)[] contexts =
        [
            (new IdentityDbContext(new DbContextOptionsBuilder<IdentityDbContext>().UseNpgsql(dummyConn).Options), "identity"),
            (new PropertiesDbContext(new DbContextOptionsBuilder<PropertiesDbContext>().UseNpgsql(dummyConn, o => o.UseNetTopologySuite()).Options), "properties"),
            (new ListingsDbContext(new DbContextOptionsBuilder<ListingsDbContext>().UseNpgsql(dummyConn, o => o.UseNetTopologySuite()).Options), "listings"),
            (new ViewingsDbContext(new DbContextOptionsBuilder<ViewingsDbContext>().UseNpgsql(dummyConn).Options), "viewings"),
            (new MessagingDbContext(new DbContextOptionsBuilder<MessagingDbContext>().UseNpgsql(dummyConn).Options), "messaging"),
            (new LeasingDbContext(new DbContextOptionsBuilder<LeasingDbContext>().UseNpgsql(dummyConn).Options), "leasing"),
            (new BillingDbContext(new DbContextOptionsBuilder<BillingDbContext>().UseNpgsql(dummyConn).Options), "billing"),
            (new NotificationsDbContext(new DbContextOptionsBuilder<NotificationsDbContext>().UseNpgsql(dummyConn).Options), "notifications")
        ];

        var distinctSchemas = contexts.Select(c => c.ExpectedSchema).Distinct().Count();
        Assert.Equal(8, distinctSchemas);

        foreach (var (context, expectedSchema) in contexts)
        {
            using (context)
            {
                var entityTypes = context.Model.GetEntityTypes()
                    .Where(e => !e.IsOwned() && e.GetTableName() is not null)
                    .ToArray();

                Assert.NotEmpty(entityTypes);

                foreach (var entity in entityTypes)
                {
                    var actualSchema = entity.GetSchema();
                    Assert.Equal(expectedSchema, actualSchema);
                }
            }
        }
    }

    [Fact]
    public void CleanArchitecture_DomainLayerTypes_ShouldNotDependOnWebOrEfCoreFrameworks()
    {
        var domainTypes = ModuleDbContextTypes
            .Select(t => t.Assembly)
            .Distinct()
            .SelectMany(a => a.GetTypes())
            .Where(t => t.Namespace is not null && t.Namespace.Contains(".Domain", StringComparison.Ordinal))
            .ToArray();

        Assert.NotEmpty(domainTypes);

        foreach (var type in domainTypes)
        {
            var propsAndFieldsTypes = type
                .GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Select(p => p.PropertyType)
                .Concat(type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance).Select(f => f.FieldType));

            foreach (var memberType in propsAndFieldsTypes)
            {
                var ns = memberType.Namespace ?? string.Empty;
                Assert.False(
                    ns.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal) ||
                    ns.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal) ||
                    ns.StartsWith("Npgsql", StringComparison.Ordinal),
                    $"Thực thể Domain '{type.FullName}' phụ thuộc trái phép vào hạ tầng '{ns}'.");
            }
        }
    }

    // =========================================================================
    // 2. TOÀN VẸN DỮ LIỆU TIỀN TỆ SỐ NGUYÊN BIGINT (TC-NFR-DATA-01)
    // =========================================================================

    [Fact]
    public void DataIntegrity_MonetaryColumnsAcrossModules_ShouldUseExact64BitInteger()
    {
        const string dummyConn = "Host=127.0.0.1;Database=homematch_money_check;Username=u;Password=p";
        string[] moneyColumnSuffixes = ["_price", "_amount", "_cost", "price", "amount", "monthly_rent"];

        DbContext[] financialContexts =
        [
            new PropertiesDbContext(new DbContextOptionsBuilder<PropertiesDbContext>().UseNpgsql(dummyConn, o => o.UseNetTopologySuite()).Options),
            new ListingsDbContext(new DbContextOptionsBuilder<ListingsDbContext>().UseNpgsql(dummyConn, o => o.UseNetTopologySuite()).Options),
            new LeasingDbContext(new DbContextOptionsBuilder<LeasingDbContext>().UseNpgsql(dummyConn).Options),
            new BillingDbContext(new DbContextOptionsBuilder<BillingDbContext>().UseNpgsql(dummyConn).Options)
        ];

        var checkedColumns = new List<string>();
        foreach (var context in financialContexts)
        {
            using (context)
            {
                foreach (var entity in context.Model.GetEntityTypes())
                {
                    var tableName = $"{entity.GetSchema()}.{entity.GetTableName()}";
                    foreach (var prop in entity.GetProperties())
                    {
                        var colName = prop.GetColumnName();
                        if (moneyColumnSuffixes.Any(s => colName.EndsWith(s, StringComparison.OrdinalIgnoreCase)
                                                      || string.Equals(colName, s, StringComparison.OrdinalIgnoreCase)))
                        {
                            var clrType = Nullable.GetUnderlyingType(prop.ClrType) ?? prop.ClrType;
                            Assert.Equal(typeof(long), clrType);
                            checkedColumns.Add($"{tableName}.{colName}");
                        }
                    }
                }
            }
        }

        Assert.True(checkedColumns.Count >= 18, $"Số cột tiền tệ được kiểm tra ({checkedColumns.Count}) thấp hơn dự kiến (19).");
        Assert.Contains("leasing.contracts.monthly_rent", checkedColumns);
        Assert.Contains("leasing.deposit_transactions.amount", checkedColumns);
        Assert.Contains("billing.payments.amount", checkedColumns);
        Assert.Contains("billing.utility_readings.electricity_cost", checkedColumns);
        Assert.Contains("billing.utility_readings.water_cost", checkedColumns);
        Assert.Contains("billing.utility_readings.service_cost", checkedColumns);
    }

    // =========================================================================
    // 3. BẢO MẬT MẬT KHẨU PBKDF2 & CHỮ KÝ JWT (TC-NFR-SEC-01, TC-NFR-REL-02)
    // =========================================================================

    [Fact]
    public void Security_Pbkdf2PasswordHasher_ShouldGenerateUniqueSaltedHashesAndVerify()
    {
        var hasher = new PasswordHasher<ApplicationUser>();
        var user = new ApplicationUser { Id = 101, Email = "nfr.security@homematch.vn", UserName = "nfr.security@homematch.vn" };
        const string plainPassword = "StrongPassword123@";

        var hash1 = hasher.HashPassword(user, plainPassword);
        var hash2 = hasher.HashPassword(user, plainPassword);

        Assert.NotEqual(plainPassword, hash1);
        Assert.NotEqual(hash1, hash2); // Muối ngẫu nhiên (random salt) cho mỗi lần băm

        Assert.NotEqual(PasswordVerificationResult.Failed, hasher.VerifyHashedPassword(user, hash1, plainPassword));
        Assert.Equal(PasswordVerificationResult.Failed, hasher.VerifyHashedPassword(user, hash1, "WrongPassword123@"));
    }

    [Fact]
    public void Security_IdentityDiPasswordHasher_ShouldUsePbkdf2HmacSha512WithRandomSalt_TC_SEC_01_A()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=127.0.0.1;Database=homematch_di_test;Username=u;Password=p",
                ["Jwt:Secret"] = "HomeMatch_ValidSecretKey_Exactly32!"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddIdentityModule(config);
        using var provider = services.BuildServiceProvider();

        var hasher = provider.GetRequiredService<IPasswordHasher<ApplicationUser>>();
        var user = new ApplicationUser { Id = 101, Email = "nfr.sec01@homematch.vn", UserName = "nfr.sec01@homematch.vn" };
        const string plainPassword = "StrongPassword123@";

        var hash1 = hasher.HashPassword(user, plainPassword);
        var hash2 = hasher.HashPassword(user, plainPassword);

        Assert.NotEqual(hash1, hash2);

        var decoded1 = Convert.FromBase64String(hash1);
        var decoded2 = Convert.FromBase64String(hash2);

        // ASP.NET Identity V3 format: [0]=0x01, [1..4]=PRF(uint32 BE), [5..8]=Iter(uint32 BE), [9..12]=SaltLen(uint32 BE)
        Assert.True(decoded1.Length > 13);
        Assert.Equal(0x01, decoded1[0]);
        var prf = BinaryPrimitives.ReadUInt32BigEndian(decoded1.AsSpan(1, 4));
        var iterCount = BinaryPrimitives.ReadUInt32BigEndian(decoded1.AsSpan(5, 4));
        var saltLength = BinaryPrimitives.ReadUInt32BigEndian(decoded1.AsSpan(9, 4));

        Assert.Equal(2u, prf); // KeyDerivationPrf.HMACSHA512 == 2
        Assert.True(iterCount > 0);
        Assert.True(saltLength >= 16);

        var salt1 = decoded1.AsSpan(13, (int)saltLength);
        var salt2 = decoded2.AsSpan(13, (int)saltLength);
        Assert.False(salt1.SequenceEqual(salt2), "Hai lần hash cùng mật khẩu phải sinh salt ngẫu nhiên khác nhau.");

        Assert.NotEqual(PasswordVerificationResult.Failed, hasher.VerifyHashedPassword(user, hash1, plainPassword));
        Assert.Equal(PasswordVerificationResult.Failed, hasher.VerifyHashedPassword(user, hash1, "WrongPassword123@"));
    }

    [Fact]
    public void Security_JwtSecret_WithExact32Chars_ShouldInitializeServiceAndIdentityModule_TC_SEC_01_B()
    {
        const string exact32Secret = "12345678901234567890123456789012";
        Assert.Equal(32, exact32Secret.Length);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=127.0.0.1;Database=homematch_di_test;Username=u;Password=p",
                ["Jwt:Secret"] = exact32Secret,
                ["Jwt:Issuer"] = "HomeMatch",
                ["Jwt:Audience"] = "HomeMatchApp"
            })
            .Build();

        var service = new JwtTokenService(config);
        Assert.Equal(900, service.AccessTokenExpirationSeconds);

        var services = new ServiceCollection();
        services.AddIdentityModule(config);
        Assert.Contains(services, d => d.ServiceType == typeof(Microsoft.AspNetCore.Authentication.IAuthenticationService));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("short_secret_31_chars_123456789")]
    public void Security_JwtTokenService_WithMissingOrShortSecret_ShouldFailFast(string? invalidSecret)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Secret"] = invalidSecret })
            .Build();

        Assert.Throws<InvalidOperationException>(() => new JwtTokenService(config));
    }

    [Fact]
    public void Security_JwtTokenService_ShouldEnforceHmacSignatureClaimsAndRejectTampering()
    {
        const string secret = "HomeMatch_NfrUnitTests_ValidSecretKey_AtLeast32Chars!";
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Secret"] = secret,
                ["Jwt:Issuer"] = "HomeMatch",
                ["Jwt:Audience"] = "HomeMatchApp"
            })
            .Build();

        var service = new JwtTokenService(config);
        Assert.Equal(900, service.AccessTokenExpirationSeconds);

        var token = service.GenerateAccessToken(301, "tenant@homematch.vn", "Tenant", "Người thuê NFR", securityVersion: 2);
        var validationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = "HomeMatch",
            ValidateAudience = true,
            ValidAudience = "HomeMatchApp",
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
            ClockSkew = TimeSpan.Zero
        };

        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(token, validationParameters, out _);
        Assert.Equal("301", principal.FindFirstValue(ClaimTypes.NameIdentifier));
        Assert.Equal("Tenant", principal.FindFirstValue(ClaimTypes.Role));
        Assert.Equal("2", principal.FindFirstValue("security_version"));

        // Giả mạo chữ ký (đổi ký tự cuối của JWT signature) phải bị từ chối
        var parts = token.Split('.');
        var lastChar = parts[2][^1] == 'a' ? 'b' : 'a';
        var tamperedToken = $"{parts[0]}.{parts[1]}.{parts[2][..^1]}{lastChar}";

        Assert.ThrowsAny<SecurityTokenException>(() =>
            handler.ValidateToken(tamperedToken, validationParameters, out _));
    }

    // =========================================================================
    // 4. AN TOÀN TẢI TỆP MAGIC BYTES & KÍCH THƯỚC BIÊN (TC-NFR-SEC-03)
    // =========================================================================

    [Theory]
    [InlineData("malware.exe", "application/octet-stream", 1024)]
    [InlineData("xss.svg", "image/svg+xml", 512)]
    [InlineData("mismatch.jpg", "image/png", 1024)]
    [InlineData("oversize.jpg", "image/jpeg", UploadListingImageHandler.MaxFileBytes + 1L)]
    [InlineData("oversize.mp4", "video/mp4", UploadListingImageHandler.MaxVideoBytes + 1L)]
    public async Task Security_UploadListingImage_WithDisallowedTypeOrOversizedPayload_ShouldRejectBeforeStorage(
        string fileName, string contentType, long declaredLength)
    {
        var storageCalled = false;
        var handler = CreateUploadHandler(onStorageUpload: () => storageCalled = true);
        using var stream = new MemoryStream("dummy-bytes"u8.ToArray());

        var result = await handler.HandleAsync(new UploadListingImageCommand(
            LandlordId: 201, ListingId: 10, Content: stream, Length: declaredLength,
            FileName: fileName, ContentType: contentType));

        Assert.True(result.IsFailure);
        Assert.Equal("Listing.InvalidImageFile", result.Error.Code);
        Assert.False(storageCalled);
    }

    [Theory]
    [InlineData("spoofed.jpg", "image/jpeg")]
    [InlineData("spoofed.png", "image/png")]
    [InlineData("spoofed.webp", "image/webp")]
    [InlineData("spoofed.mp4", "video/mp4")]
    public async Task Security_UploadListingImage_WithSpoofedMagicBytes_ShouldRejectDisguisedExecutable(
        string fileName, string contentType)
    {
        var storageCalled = false;
        var handler = CreateUploadHandler(onStorageUpload: () => storageCalled = true);
        // Giả lập mã độc PE/HTML ("MZ<script>alert(1)</script>") đội lốt đuôi ảnh/video hợp lệ
        var maliciousBytes = "MZ<script>alert('xss')</script>0123456789"u8.ToArray();
        using var stream = new MemoryStream(maliciousBytes);

        var result = await handler.HandleAsync(new UploadListingImageCommand(
            LandlordId: 201, ListingId: 10, Content: stream, Length: maliciousBytes.Length,
            FileName: fileName, ContentType: contentType));

        Assert.True(result.IsFailure);
        Assert.Equal("Listing.InvalidImageFile", result.Error.Code);
        Assert.False(storageCalled);
    }

    // =========================================================================
    // 5. CHỐNG TRÀN PHÂN TRANG & DoS TRUY VẤN TÌM KIẾM (TC-NFR-PERF-02)
    // =========================================================================

    [Theory]
    [InlineData(0, 10)]
    [InlineData(-1, 10)]
    [InlineData(1, 0)]
    [InlineData(1, 101)]
    [InlineData(int.MaxValue, 100)]
    public async Task Performance_SearchListings_WithInvalidPageBoundsOrOverflow_ShouldRejectWithoutQueryingDb(
        int page, int pageSize)
    {
        var repoCalled = false;
        var listingsProxy = StubProxy.Create<IListingRepository>((method, _) =>
        {
            repoCalled = true;
            throw new InvalidOperationException($"Không được gọi '{method.Name}' khi tham số phân trang không hợp lệ.");
        });
        var roomsProxy = StubProxy.Create<IRoomListingReader>((_, _) =>
            throw new InvalidOperationException("Không được truy vấn phòng khi phân trang không hợp lệ."));

        var handler = new SearchListingsHandler(listingsProxy, roomsProxy);
        var result = await handler.HandleAsync(new SearchListingsQuery(Page: page, PageSize: pageSize));

        Assert.True(result.IsFailure);
        Assert.Equal("Listing.InvalidPage", result.Error.Code);
        Assert.False(repoCalled);
    }

    // =========================================================================
    // 6. CẤU HÌNH TĨNH NGINX SSL / HTTPS 301 / TLS 1.2-1.3 (TC-SEC-04-D)
    // =========================================================================

    [Fact]
    public void Security_NginxSslStaticConfig_ShouldEnforce301RedirectAndTls12Or13_TC_SEC_04_D()
    {
        var repoRoot = FindRepoRoot();
        var sslConfPath = Path.Combine(repoRoot, "infrastructure", "nginx", "nginx.ssl.conf");
        Assert.True(File.Exists(sslConfPath), $"Không tìm thấy file cấu hình SSL: {sslConfPath}");

        var content = File.ReadAllText(sslConfPath);
        Assert.Contains("return 301 https://$host$request_uri;", content);
        Assert.Contains("ssl_protocols", content);
        Assert.Contains("TLSv1.2", content);
        Assert.Contains("TLSv1.3", content);
        Assert.DoesNotContain("TLSv1 ", content);
        Assert.DoesNotContain("TLSv1.1", content);
    }

    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "compose.yaml"))
                && Directory.Exists(Path.Combine(dir.FullName, "infrastructure")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Không tìm thấy thư mục gốc repository HomeMatch.");
    }

    private static UploadListingImageHandler CreateUploadHandler(Action onStorageUpload)
    {
        var editableListing = new Listing { Id = 10, LandlordId = 201, RoomId = 5, Status = "DRAFT", Price = 3_000_000 };

        var listingsRepo = StubProxy.Create<IListingRepository>((method, _) =>
            method.Name == nameof(IListingRepository.GetOwnedAsync)
                ? Task.FromResult<Listing?>(editableListing)
                : throw new NotSupportedException(method.Name));

        var imageRepo = StubProxy.Create<IListingImageRepository>((method, _) =>
            throw new NotSupportedException(method.Name));

        var storage = StubProxy.Create<IListingImageStorage>((method, _) =>
        {
            if (method.Name == nameof(IListingImageStorage.UploadAsync))
            {
                onStorageUpload();
                return Task.FromResult("https://cdn.homematch.vn/test.jpg");
            }
            return Task.CompletedTask;
        });

        var addImageHandler = new AddListingImageHandler(listingsRepo, imageRepo);
        return new UploadListingImageHandler(listingsRepo, storage, addImageHandler, NullLogger<UploadListingImageHandler>.Instance);
    }

    public class StubProxy : DispatchProxy
    {
        private Func<MethodInfo, object?[]?, object?> _handler = default!;

        public static T Create<T>(Func<MethodInfo, object?[]?, object?> handler) where T : class
        {
            var proxy = Create<T, StubProxy>() as StubProxy
                        ?? throw new InvalidOperationException("Không thể khởi tạo DispatchProxy.");
            proxy._handler = handler;
            return (T)(object)proxy;
        }

        protected override object? Invoke(MethodInfo? targetMethod, object?[]? args) =>
            _handler(targetMethod!, args);
    }
}
