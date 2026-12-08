using System.Reflection;
using System.Runtime.CompilerServices;
using HomeMatch.Modules.Billing;
using HomeMatch.Modules.Identity;
using HomeMatch.Modules.Leasing;
using HomeMatch.Modules.Listings;
using HomeMatch.Modules.Messaging;
using HomeMatch.Modules.Notifications;
using HomeMatch.Modules.Properties;
using HomeMatch.Modules.Viewings;

namespace HomeMatch.UnitTests.Architecture;

[Trait("Category", "Architecture")]
public class ModularMonolithArchitectureTests
{
    private sealed record ModuleDescriptor(string Name, Assembly Assembly);

    private static readonly IReadOnlyList<ModuleDescriptor> Modules =
    [
        new("Identity", typeof(IdentityModuleExtensions).Assembly),
        new("Properties", typeof(PropertiesModuleExtensions).Assembly),
        new("Listings", typeof(ListingsModuleExtensions).Assembly),
        new("Viewings", typeof(ViewingsModuleExtensions).Assembly),
        new("Messaging", typeof(MessagingModuleExtensions).Assembly),
        new("Leasing", typeof(LeasingModuleExtensions).Assembly),
        new("Billing", typeof(BillingModuleExtensions).Assembly),
        new("Notifications", typeof(NotificationsModuleExtensions).Assembly)
    ];

    [Fact]
    public void Modules_ShouldNotDirectlyReferenceOtherModules()
    {
        var violations = new List<string>();

        foreach (var module in Modules)
        {
            var moduleName = module.Assembly.GetName().Name;
            var crossModuleRefs = module.Assembly
                .GetReferencedAssemblies()
                .Select(a => a.Name)
                .Where(name => !string.IsNullOrEmpty(name)
                    && name.StartsWith("HomeMatch.Modules.", StringComparison.Ordinal)
                    && !string.Equals(name, moduleName, StringComparison.Ordinal))
                .ToList();

            foreach (var target in crossModuleRefs)
            {
                violations.Add($"{moduleName} references {target}");
            }
        }

        Assert.True(violations.Count == 0, $"Cross-module assembly reference violations:\n{string.Join('\n', violations)}");
    }

    [Fact]
    public void DomainLayer_ShouldNotDependOnOuterLayersOrFrameworks()
    {
        string[] forbiddenMarkers =
        [
            ".Application",
            ".Infrastructure",
            ".Presentation",
            "Microsoft.EntityFrameworkCore",
            "Microsoft.AspNetCore"
        ];

        var violations = InspectLayerTypeSignatures(
            layerMarker: ".Domain",
            forbiddenMarkers: forbiddenMarkers);

        Assert.True(violations.Count == 0, $"Domain layer dependency violations:\n{string.Join('\n', violations)}");
    }

    [Fact]
    public void ApplicationLayer_ShouldNotExposeInfrastructureOrPresentationTypes()
    {
        // Tracked pre-existing technical debt in backend/src/** so no new Application-layer leaks are introduced.
        HashSet<string> knownLegacyViolations = new(StringComparer.Ordinal)
        {
            "HomeMatch.Modules.Identity.Application.Features.Auth.ResendConfirmation.ResendConfirmationHandler -> HomeMatch.Modules.Identity.Infrastructure.Services.EmailSettings",
            "HomeMatch.Modules.Identity.Application.Features.Auth.Register.RegisterHandler -> HomeMatch.Modules.Identity.Infrastructure.Services.EmailSettings",
            "HomeMatch.Modules.Identity.Application.Features.Auth.ForgotPassword.ForgotPasswordHandler -> HomeMatch.Modules.Identity.Infrastructure.Services.EmailSettings",
            "HomeMatch.Modules.Billing.Application.Interfaces.IBillingDbContext -> Microsoft.EntityFrameworkCore.DbSet`1"
        };

        string[] forbiddenMarkers =
        [
            ".Infrastructure",
            ".Presentation",
            "Microsoft.EntityFrameworkCore",
            "Microsoft.AspNetCore"
        ];

        var violations = InspectLayerTypeSignatures(
                layerMarker: ".Application",
                forbiddenMarkers: forbiddenMarkers)
            .Where(v => !knownLegacyViolations.Contains(v))
            .ToList();

        Assert.True(violations.Count == 0, $"Application layer signature violations:\n{string.Join('\n', violations)}");
    }

    [Fact]
    public void AllModules_ShouldFollowModuleExtensionsNamingConvention()
    {
        var violations = new List<string>();

        foreach (var module in Modules)
        {
            var expectedTypeName = $"HomeMatch.Modules.{module.Name}.{module.Name}ModuleExtensions";
            var extensionType = module.Assembly.GetType(expectedTypeName);

            if (extensionType is null)
            {
                violations.Add($"Missing {expectedTypeName}");
                continue;
            }

            if (!(extensionType.IsPublic && extensionType.IsAbstract && extensionType.IsSealed))
            {
                violations.Add($"{expectedTypeName} must be public static");
            }

            var addMethodName = $"Add{module.Name}Module";
            var mapMethodName = $"Map{module.Name}Endpoints";

            var addMethod = extensionType.GetMethod(addMethodName, BindingFlags.Public | BindingFlags.Static);
            var mapMethod = extensionType.GetMethod(mapMethodName, BindingFlags.Public | BindingFlags.Static);

            if (addMethod is null)
            {
                violations.Add($"{expectedTypeName} missing public static {addMethodName}");
            }

            if (mapMethod is null)
            {
                violations.Add($"{expectedTypeName} missing public static {mapMethodName}");
            }
        }

        Assert.True(violations.Count == 0, $"ModuleExtensions convention violations:\n{string.Join('\n', violations)}");
    }

    private static List<string> InspectLayerTypeSignatures(string layerMarker, string[] forbiddenMarkers)
    {
        var violations = new List<string>();
        const BindingFlags MemberFlags = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

        foreach (var module in Modules)
        {
            var layerTypes = GetLoadableTypes(module.Assembly)
                .Where(t => !IsCompilerGenerated(t) && IsInLayer(t.Namespace, layerMarker));

            foreach (var type in layerTypes)
            {
                var referencedTypes = new HashSet<Type>();

                if (type.BaseType is not null)
                {
                    CollectTypeGraph(type.BaseType, referencedTypes);
                }

                foreach (var iface in type.GetInterfaces())
                {
                    CollectTypeGraph(iface, referencedTypes);
                }

                foreach (var field in type.GetFields(MemberFlags))
                {
                    CollectTypeGraph(field.FieldType, referencedTypes);
                }

                foreach (var prop in type.GetProperties(MemberFlags))
                {
                    CollectTypeGraph(prop.PropertyType, referencedTypes);
                }

                foreach (var ctor in type.GetConstructors(MemberFlags))
                {
                    foreach (var param in ctor.GetParameters())
                    {
                        CollectTypeGraph(param.ParameterType, referencedTypes);
                    }
                }

                foreach (var method in type.GetMethods(MemberFlags))
                {
                    CollectTypeGraph(method.ReturnType, referencedTypes);
                    foreach (var param in method.GetParameters())
                    {
                        CollectTypeGraph(param.ParameterType, referencedTypes);
                    }
                }

                foreach (var refType in referencedTypes)
                {
                    var fullName = refType.FullName ?? refType.Namespace ?? refType.Name;
                    if (MatchesAnyMarker(fullName, forbiddenMarkers))
                    {
                        violations.Add($"{type.FullName} -> {fullName}");
                    }
                }
            }
        }

        return violations;
    }

    private static bool IsInLayer(string? ns, string layerMarker)
    {
        if (string.IsNullOrEmpty(ns))
        {
            return false;
        }

        return ns.EndsWith(layerMarker, StringComparison.Ordinal)
            || ns.Contains($"{layerMarker}.", StringComparison.Ordinal);
    }

    private static bool MatchesAnyMarker(string typeFullName, string[] markers)
    {
        foreach (var marker in markers)
        {
            if (marker.StartsWith('.'))
            {
                if (typeFullName.Contains($"{marker}.", StringComparison.Ordinal)
                    || typeFullName.EndsWith(marker, StringComparison.Ordinal))
                {
                    return true;
                }
            }
            else if (typeFullName.StartsWith(marker, StringComparison.Ordinal))
            {
                return true;
            }
        }

        return false;
    }

    private static void CollectTypeGraph(Type type, HashSet<Type> collected)
    {
        if (type.HasElementType)
        {
            var element = type.GetElementType();
            if (element is not null)
            {
                CollectTypeGraph(element, collected);
            }
            return;
        }

        if (type.IsGenericParameter)
        {
            return;
        }

        if (type.IsGenericType)
        {
            var def = type.GetGenericTypeDefinition();
            if (collected.Add(def))
            {
                foreach (var arg in type.GetGenericArguments())
                {
                    CollectTypeGraph(arg, collected);
                }
            }
            return;
        }

        collected.Add(type);
    }

    private static bool IsCompilerGenerated(Type type) =>
        type.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
        || type.Name.StartsWith('<');

    private static IEnumerable<Type> GetLoadableTypes(Assembly assembly)
    {
        try
        {
            return assembly.GetTypes();
        }
        catch (ReflectionTypeLoadException ex)
        {
            return ex.Types.Where(t => t is not null)!;
        }
    }
}
