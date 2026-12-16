using HomeMatch.Modules.Messaging.Application.Commands.SendMessage;
using HomeMatch.Modules.Messaging.Domain.Constants;
using HomeMatch.Modules.Messaging.Domain.Entities;
using HomeMatch.UnitTests.Messaging.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace HomeMatch.UnitTests.Messaging.Application.Conversations;

[Trait("Category", "Unit")]
public class SendMessageHandlerTests
{
    [Fact]
    public async Task SendMessageHandler_ShouldValidateContentTypeParticipantAndNotifyReceiver()
    {
        var conversation = new Conversation { Id = 5, InitiatorId = 301, RecipientId = 201, ListingId = 10 };
        var convRepo = new FakeConversationRepo(conversation);
        var chatRealtime = new FakeChatRealtime();
        var notifPub = new FakeNotificationPublisher();
        var handler = new SendMessageHandler(convRepo, new FakeConversationUserReader(), chatRealtime, notifPub, NullLogger<SendMessageHandler>.Instance);

        // Empty content
        var emptyRes = await handler.HandleAsync(new SendMessageCommand(5, 301, "   "));
        Assert.Equal(MessagingErrors.EmptyMessageContent.Code, emptyRes.Error.Code);

        // Invalid message type
        var badTypeRes = await handler.HandleAsync(new SendMessageCommand(5, 301, "Xin chào", "VIDEO"));
        Assert.Equal(MessagingErrors.InvalidMessageType.Code, badTypeRes.Error.Code);

        // Outsider forbidden
        var forbidden = await handler.HandleAsync(new SendMessageCommand(5, 999, "Xin chào"));
        Assert.Equal(MessagingErrors.Forbidden.Code, forbidden.Error.Code);

        // Valid send deletes draft, notifies realtime & publishes notification to recipient 201
        var ok = await handler.HandleAsync(new SendMessageCommand(5, 301, "  Phòng còn trống không ạ?  "));
        Assert.True(ok.IsSuccess);
        Assert.Equal("Phòng còn trống không ạ?", ok.Value.Content);
        Assert.True(convRepo.DeletedDraft);
        Assert.Single(chatRealtime.SentMessages);
        Assert.Single(notifPub.TargetUserIds);
        Assert.Equal(201, notifPub.TargetUserIds[0]);
    }
}
