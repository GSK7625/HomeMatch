using HomeMatch.Modules.Notifications;
using HomeMatch.Modules.Notifications.Application.Interfaces;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Notifications;
using HomeMatch.UnitTests.Notifications.Fakes;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace HomeMatch.UnitTests.Notifications.Application;

[Trait("Category", "Unit")]
public class NotificationPublisherTests
{
    private static INotificationPublisher BuildPublisher(
        INotificationRepository repo,
        INotificationRealtimeNotifier realtime,
        IUserNotificationPreferenceReader prefs)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=homematch_test;Username=u;Password=p"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddNotificationsModule(config);
        services.Replace(ServiceDescriptor.Scoped(_ => repo));
        services.Replace(ServiceDescriptor.Scoped(_ => realtime));
        services.Replace(ServiceDescriptor.Scoped(_ => prefs));

        return services.BuildServiceProvider().GetRequiredService<INotificationPublisher>();
    }

    [Fact]
    public async Task NotificationPublisher_WhenUserEnabledNotifications_ShouldPersistAndPushRealtime()
    {
        var repo = new FakeNotificationRepo();
        var realtime = new FakeRealtimeNotifier();
        var publisher = BuildPublisher(repo, realtime, new FakePreferenceReader(enabled: true));

        await publisher.PublishAsync(301, "Lịch hẹn mới", "Đã đặt lịch", "VIEWING_BOOKED", "VIEWING", 12);

        Assert.Single(repo.Notifications);
        Assert.Single(realtime.Items);
        Assert.Equal(301, realtime.Items[0].UserId);
    }

    [Fact]
    public async Task NotificationPublisher_WhenUserDisabledNotifications_ShouldSkipPersistAndRealtime()
    {
        var repo = new FakeNotificationRepo();
        var realtime = new FakeRealtimeNotifier();
        var publisher = BuildPublisher(repo, realtime, new FakePreferenceReader(enabled: false));

        await publisher.PublishAsync(301, "Lịch hẹn mới", "Đã đặt lịch", "VIEWING_BOOKED");

        Assert.Empty(repo.Notifications);
        Assert.Empty(realtime.Items);
    }
}
