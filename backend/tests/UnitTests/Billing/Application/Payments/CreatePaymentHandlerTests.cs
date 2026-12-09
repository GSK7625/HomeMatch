using HomeMatch.Modules.Billing.Application.Commands.CreatePayment;
using HomeMatch.Modules.Billing.Domain.Constants;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.UnitTests.Billing.Fakes;

namespace HomeMatch.UnitTests.Billing.Application.Payments;

[Trait("Category", "Unit")]
public class CreatePaymentHandlerTests
{
    private static Invoice CreateSampleInvoice(long id = 1, long landlordId = 201, long tenantId = 301, long total = 5_000_000, string status = InvoiceStatus.Unpaid) =>
        new()
        {
            Id = id,
            InvoiceCode = $"INV-202612-{id:D3}",
            ContractId = 10,
            LandlordId = landlordId,
            TenantId = tenantId,
            RoomId = 101,
            PropertyId = 1,
            BillingMonth = 12,
            BillingYear = 2026,
            RentAmount = total,
            TotalAmount = total,
            PaidAmount = status == InvoiceStatus.Paid ? total : 0,
            DueDate = new DateOnly(2026, 12, 10),
            Status = status
        };

    [Fact]
    public async Task CreatePaymentHandler_WhenValidTenant_ShouldCreatePendingPaymentWithUrl()
    {
        var invoiceRepo = new FakeInvoiceRepository(CreateSampleInvoice());
        var paymentRepo = new FakePaymentRepository();
        var gateway = new FakeVNPayGateway();
        var handler = new CreatePaymentHandler(invoiceRepo, paymentRepo, gateway);

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsSuccess);
        Assert.Equal(PaymentStatus.Pending, res.Value.Status);
        Assert.Equal(5_000_000, res.Value.Amount);
        Assert.StartsWith("https://sandbox.vnpayment.vn/", res.Value.PaymentUrl);
    }

    [Fact]
    public async Task CreatePaymentHandler_WhenDifferentTenant_ShouldReturnForbidden()
    {
        var invoiceRepo = new FakeInvoiceRepository(CreateSampleInvoice(tenantId: 301));
        var handler = new CreatePaymentHandler(invoiceRepo, new FakePaymentRepository(), new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 999, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsFailure);
        Assert.Equal(BillingErrors.Forbidden.Code, res.Error.Code);
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, "Billing.InvoiceAlreadyPaid")]
    [InlineData(InvoiceStatus.Cancelled, "Billing.InvoiceCancelled")]
    public async Task CreatePaymentHandler_WhenInvoicePaidOrCancelled_ShouldFail(string status, string expectedCode)
    {
        var invoiceRepo = new FakeInvoiceRepository(CreateSampleInvoice(status: status));
        var handler = new CreatePaymentHandler(invoiceRepo, new FakePaymentRepository(), new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsFailure);
        Assert.Equal(expectedCode, res.Error.Code);
    }

    [Fact]
    public async Task CreatePaymentHandler_WhenActivePendingPaymentExists_ShouldPreventDuplicatePayment()
    {
        var invoice = CreateSampleInvoice();
        var existingPending = Payment.CreatePending("PAY-OLD-01", 1, 5_000_000, PaymentMethod.VNPay, expirationMinutes: 15).Value;
        var paymentRepo = new FakePaymentRepository(existingPending);
        var handler = new CreatePaymentHandler(new FakeInvoiceRepository(invoice), paymentRepo, new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsFailure);
        Assert.Equal(BillingErrors.PendingPaymentAlreadyExists.Code, res.Error.Code);
    }

    [Fact]
    public async Task CreatePaymentHandler_WhenOldPendingPaymentExpired_ShouldExpireOldAndCreateNew()
    {
        var invoice = CreateSampleInvoice();
        var expiredPending = Payment.CreatePending("PAY-EXP-01", 1, 5_000_000, PaymentMethod.VNPay, expirationMinutes: 15).Value;
        expiredPending.ExpiredAt = DateTimeOffset.UtcNow.AddMinutes(-5);
        var paymentRepo = new FakePaymentRepository(expiredPending);
        var handler = new CreatePaymentHandler(new FakeInvoiceRepository(invoice), paymentRepo, new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsSuccess);
        Assert.Equal(PaymentStatus.Expired, expiredPending.Status);
        Assert.Equal(PaymentStatus.Pending, res.Value.Status);
        Assert.NotEqual("PAY-EXP-01", res.Value.PaymentCode);
    }
}
