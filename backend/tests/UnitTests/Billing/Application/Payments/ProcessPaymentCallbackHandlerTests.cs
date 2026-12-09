using HomeMatch.Modules.Billing.Application.Commands.ProcessPaymentCallback;
using HomeMatch.Modules.Billing.Application.Models;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.UnitTests.Billing.Fakes;

namespace HomeMatch.UnitTests.Billing.Application.Payments;

[Trait("Category", "Unit")]
public class ProcessPaymentCallbackHandlerTests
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
    public async Task ProcessPaymentCallback_WhenInvalidSignature_ShouldReturnInvalidSignature()
    {
        var gateway = new FakeVNPayGateway
        {
            NextCallback = new VNPayCallbackResult(false, false, "PAY001", null, null, null, "97", null, 5_000_000, "raw", "Bad hash")
        };
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepository(), new FakePaymentRepository(), gateway);

        var res = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));

        Assert.True(res.IsSuccess);
        Assert.False(res.Value.IsSuccess);
        Assert.Equal("97", res.Value.IpnResponse.RspCode);
    }

    [Fact]
    public async Task ProcessPaymentCallback_WhenAmountMismatches_ShouldReturnInvalidAmount()
    {
        var payment = Payment.CreatePending("PAY001", 1, 5_000_000).Value;
        var gateway = new FakeVNPayGateway
        {
            NextCallback = new VNPayCallbackResult(true, true, "PAY001", "TXN1", "NCB", "ATM", "00", "00", 4_000_000, "raw")
        };
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepository(CreateSampleInvoice()), new FakePaymentRepository(payment), gateway);

        var res = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));

        Assert.True(res.IsSuccess);
        Assert.False(res.Value.IsSuccess);
        Assert.Equal("04", res.Value.IpnResponse.RspCode);
        Assert.Equal(PaymentStatus.Pending, payment.Status);
    }

    [Fact]
    public async Task ProcessPaymentCallback_WhenSuccessAndRepeated_ShouldMarkPaidOnceAndBeIdempotent()
    {
        var invoice = CreateSampleInvoice();
        var invoiceRepo = new FakeInvoiceRepository(invoice);
        var payment = Payment.CreatePending("PAY001", 1, 5_000_000).Value;
        var paymentRepo = new FakePaymentRepository(payment);
        var gateway = new FakeVNPayGateway
        {
            NextCallback = new VNPayCallbackResult(true, true, "PAY001", "VNP123", "NCB", "ATM", "00", "00", 5_000_000, "raw")
        };
        var handler = new ProcessPaymentCallbackHandler(invoiceRepo, paymentRepo, gateway);

        // First callback (IPN)
        var first = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));
        Assert.True(first.Value.IsSuccess);
        Assert.Equal("00", first.Value.IpnResponse.RspCode);
        Assert.Equal(PaymentStatus.Success, payment.Status);
        Assert.Equal(InvoiceStatus.Paid, invoice.Status);
        Assert.Equal(5_000_000, invoice.PaidAmount);
        Assert.Equal(1, invoiceRepo.UpdateCount);

        // Second callback (Return URL or IPN retry) -> idempotent
        var second = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));
        Assert.True(second.Value.IsSuccess);
        Assert.Equal("02", second.Value.IpnResponse.RspCode);
        Assert.Equal(1, invoiceRepo.UpdateCount);
    }

    [Fact]
    public async Task ProcessPaymentCallback_WhenGatewayFailed_ShouldMarkPaymentFailedAndKeepInvoiceUnpaid()
    {
        var invoice = CreateSampleInvoice();
        var payment = Payment.CreatePending("PAY002", 1, 5_000_000).Value;
        var gateway = new FakeVNPayGateway
        {
            NextCallback = new VNPayCallbackResult(true, false, "PAY002", "VNP999", "NCB", "ATM", "24", "02", 5_000_000, "raw")
        };
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepository(invoice), new FakePaymentRepository(payment), gateway);

        var res = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));

        Assert.False(res.Value.IsSuccess);
        Assert.Equal(PaymentStatus.Failed, payment.Status);
        Assert.Equal(InvoiceStatus.Unpaid, invoice.Status);
    }
}
