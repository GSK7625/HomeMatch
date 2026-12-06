using HomeMatch.Modules.Billing.Application.Commands.CancelInvoice;
using HomeMatch.Modules.Billing.Application.Commands.CreatePayment;
using HomeMatch.Modules.Billing.Application.Commands.ProcessPaymentCallback;
using HomeMatch.Modules.Billing.Application.DTOs;
using HomeMatch.Modules.Billing.Application.Interfaces;
using HomeMatch.Modules.Billing.Application.Models;
using HomeMatch.Modules.Billing.Domain.Constants;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;

namespace HomeMatch.UnitTests;

public class BillingPaymentAndInvoiceTests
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
        var invoiceRepo = new FakeInvoiceRepo(CreateSampleInvoice());
        var paymentRepo = new FakePaymentRepo();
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
        var invoiceRepo = new FakeInvoiceRepo(CreateSampleInvoice(tenantId: 301));
        var handler = new CreatePaymentHandler(invoiceRepo, new FakePaymentRepo(), new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 999, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsFailure);
        Assert.Equal(BillingErrors.Forbidden.Code, res.Error.Code);
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, "Billing.InvoiceAlreadyPaid")]
    [InlineData(InvoiceStatus.Cancelled, "Billing.InvoiceCancelled")]
    public async Task CreatePaymentHandler_WhenInvoicePaidOrCancelled_ShouldFail(string status, string expectedCode)
    {
        var invoiceRepo = new FakeInvoiceRepo(CreateSampleInvoice(status: status));
        var handler = new CreatePaymentHandler(invoiceRepo, new FakePaymentRepo(), new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsFailure);
        Assert.Equal(expectedCode, res.Error.Code);
    }

    [Fact]
    public async Task CreatePaymentHandler_WhenActivePendingPaymentExists_ShouldPreventDuplicatePayment()
    {
        var invoice = CreateSampleInvoice();
        var existingPending = Payment.CreatePending("PAY-OLD-01", 1, 5_000_000, PaymentMethod.VNPay, expirationMinutes: 15).Value;
        var paymentRepo = new FakePaymentRepo(existingPending);
        var handler = new CreatePaymentHandler(new FakeInvoiceRepo(invoice), paymentRepo, new FakeVNPayGateway());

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
        var paymentRepo = new FakePaymentRepo(expiredPending);
        var handler = new CreatePaymentHandler(new FakeInvoiceRepo(invoice), paymentRepo, new FakeVNPayGateway());

        var res = await handler.HandleAsync(new CreatePaymentCommand(1, UserId: 301, IsAdmin: false, ClientIpAddress: "127.0.0.1"));

        Assert.True(res.IsSuccess);
        Assert.Equal(PaymentStatus.Expired, expiredPending.Status);
        Assert.Equal(PaymentStatus.Pending, res.Value.Status);
        Assert.NotEqual("PAY-EXP-01", res.Value.PaymentCode);
    }

    [Fact]
    public async Task ProcessPaymentCallback_WhenInvalidSignature_ShouldReturnInvalidSignature()
    {
        var gateway = new FakeVNPayGateway
        {
            NextCallback = new VNPayCallbackResult(false, false, "PAY001", null, null, null, "97", null, 5_000_000, "raw", "Bad hash")
        };
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepo(), new FakePaymentRepo(), gateway);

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
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepo(CreateSampleInvoice()), new FakePaymentRepo(payment), gateway);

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
        var invoiceRepo = new FakeInvoiceRepo(invoice);
        var payment = Payment.CreatePending("PAY001", 1, 5_000_000).Value;
        var paymentRepo = new FakePaymentRepo(payment);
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
        var handler = new ProcessPaymentCallbackHandler(new FakeInvoiceRepo(invoice), new FakePaymentRepo(payment), gateway);

        var res = await handler.HandleAsync(new ProcessPaymentCallbackCommand([]));

        Assert.False(res.Value.IsSuccess);
        Assert.Equal(PaymentStatus.Failed, payment.Status);
        Assert.Equal(InvoiceStatus.Unpaid, invoice.Status);
    }

    [Fact]
    public async Task CancelInvoiceHandler_ShouldEnforceOwnershipReasonAndStatusRules()
    {
        var unpaid = CreateSampleInvoice(id: 1);
        var paid = CreateSampleInvoice(id: 2, status: InvoiceStatus.Paid);
        var withPending = CreateSampleInvoice(id: 3);
        withPending.Payments.Add(Payment.CreatePending("PAY-PEND", 3, 5_000_000).Value);

        var repo = new FakeInvoiceRepo(unpaid, paid, withPending);
        var handler = new CancelInvoiceHandler(repo);

        // Missing reason
        var noReason = await handler.HandleAsync(new CancelInvoiceCommand(1, "  ", 201, false));
        Assert.Equal("Billing.ReasonRequired", noReason.Error.Code);

        // Wrong landlord
        var forbidden = await handler.HandleAsync(new CancelInvoiceCommand(1, "Sai thông tin", 999, false));
        Assert.Equal(BillingErrors.Forbidden.Code, forbidden.Error.Code);

        // Paid invoice
        var cancelPaid = await handler.HandleAsync(new CancelInvoiceCommand(2, "Hủy nhầm", 201, false));
        Assert.Equal(BillingErrors.CannotCancelPaidInvoice.Code, cancelPaid.Error.Code);

        // Pending payment
        var cancelPending = await handler.HandleAsync(new CancelInvoiceCommand(3, "Hủy", 201, false));
        Assert.Equal(BillingErrors.CannotCancelInvoiceWithPendingPayment.Code, cancelPending.Error.Code);

        // Valid cancellation
        var ok = await handler.HandleAsync(new CancelInvoiceCommand(1, "Lập nhầm tháng", 201, false));
        Assert.True(ok.IsSuccess);
        Assert.Equal(InvoiceStatus.Cancelled, ok.Value.Status);
    }

    [Fact]
    public void Invoice_CheckAndSetOverdue_ShouldTransitionOnlyUnpaidPastDueDate()
    {
        var unpaidOverdue = CreateSampleInvoice(id: 1);
        var unpaidNotDue = CreateSampleInvoice(id: 2);
        var paidPastDue = CreateSampleInvoice(id: 3, status: InvoiceStatus.Paid);

        Assert.True(unpaidOverdue.CheckAndSetOverdue(new DateOnly(2026, 12, 11)));
        Assert.Equal(InvoiceStatus.Overdue, unpaidOverdue.Status);

        Assert.False(unpaidNotDue.CheckAndSetOverdue(new DateOnly(2026, 12, 10)));
        Assert.Equal(InvoiceStatus.Unpaid, unpaidNotDue.Status);

        Assert.False(paidPastDue.CheckAndSetOverdue(new DateOnly(2026, 12, 11)));
        Assert.Equal(InvoiceStatus.Paid, paidPastDue.Status);
    }

    // --- Fakes ---

    private sealed class FakeInvoiceRepo(params Invoice[] seed) : IInvoiceRepository
    {
        private readonly List<Invoice> _items = [.. seed];
        public int UpdateCount { get; private set; }

        public Task<Invoice?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.FirstOrDefault(i => i.Id == id));

        public Task<Invoice?> GetByIdWithPaymentsAsync(long id, CancellationToken cancellationToken = default) =>
            GetByIdAsync(id, cancellationToken);

        public Task<Invoice?> GetByCodeAsync(string invoiceCode, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.FirstOrDefault(i => i.InvoiceCode == invoiceCode));

        public Task<bool> HasActiveInvoiceForPeriodAsync(long contractId, int billingMonth, int billingYear, CancellationToken cancellationToken = default) =>
            Task.FromResult(false);

        public Task<(IReadOnlyList<Invoice> Items, int TotalCount)> GetPagedAsync(InvoiceFilter filter, int page, int pageSize, CancellationToken cancellationToken = default) =>
            Task.FromResult<(IReadOnlyList<Invoice>, int)>((_items, _items.Count));

        public Task<IReadOnlyList<Invoice>> GetForDashboardAsync(long? landlordId, long? propertyId, int? billingMonth, int? billingYear, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Invoice>>(_items);

        public Task AddAsync(Invoice invoice, CancellationToken cancellationToken = default)
        {
            _items.Add(invoice);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Invoice invoice, CancellationToken cancellationToken = default)
        {
            UpdateCount++;
            return Task.CompletedTask;
        }
    }

    private sealed class FakePaymentRepo(params Payment[] seed) : IPaymentRepository
    {
        private readonly List<Payment> _items = [.. seed];
        private long _nextId = 1;

        public Task<Payment?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.FirstOrDefault(p => p.Id == id));

        public Task<Payment?> GetByCodeAsync(string paymentCode, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.FirstOrDefault(p => p.PaymentCode == paymentCode));

        public Task<bool> HasPendingPaymentAsync(long invoiceId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.Any(p => p.InvoiceId == invoiceId && p.Status == PaymentStatus.Pending));

        public Task<Payment?> GetPendingPaymentByInvoiceIdAsync(long invoiceId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_items.FirstOrDefault(p => p.InvoiceId == invoiceId && p.Status == PaymentStatus.Pending));

        public Task AddAsync(Payment payment, CancellationToken cancellationToken = default)
        {
            if (payment.Id == 0) payment.Id = _nextId++;
            _items.Add(payment);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Payment payment, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeVNPayGateway : IVNPayGateway
    {
        public VNPayCallbackResult NextCallback { get; set; } = new(true, true, string.Empty, "TXN", "NCB", "ATM", "00", "00", 0, string.Empty);

        public string CreatePaymentUrl(VNPayPaymentRequest request) =>
            $"https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef={request.PaymentCode}&vnp_Amount={request.Amount * 100}";

        public VNPayCallbackResult ProcessCallback(IEnumerable<KeyValuePair<string, string>> queryParameters) => NextCallback;
    }
}
