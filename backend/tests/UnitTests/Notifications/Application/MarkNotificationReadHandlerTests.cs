using HomeMatch.Modules.Notifications.Application.Commands.MarkNotificationRead;
using HomeMatch.Modules.Notifications.Domain.Constants;
using HomeMatch.Modules.Notifications.Domain.Entities;
using HomeMatch.UnitTests.Notifications.Fakes;

namespace HomeMatch.UnitTests.Notifications.Application;

[Trait("Category", "Unit")]
public class MarkNotificationReadHandlerTests
{
    [Fact]
    public async Task MarkNotificationRead_ShouldCheckOwnershipAndMarkRead()
    {
        var notif = new Notification { Id = 10, UserId = 301, Title = "Test", Content = "Body", Type = "INFO", IsRead = false };
        var repo = new FakeNotificationRepo(notif);
        var handler = new MarkNotificationReadHandler(repo);

        var notFound = await handler.HandleAsync(new MarkNotificationReadCommand(999, 301));
        Assert.Equal(NotificationErrors.NotFound.Code, notFound.Error.Code);

        var forbidden = await handler.HandleAsync(new MarkNotificationReadCommand(10, 999));
        Assert.Equal(NotificationErrors.Forbidden.Code, forbidden.Error.Code);

        var ok = await handler.HandleAsync(new MarkNotificationReadCommand(10, 301));
        Assert.True(ok.IsSuccess);
        Assert.True(ok.Value.IsRead);
        Assert.True(notif.IsRead);
    }
}
