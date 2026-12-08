using HomeMatch.Modules.Billing.Application.Commands.CancelInvoice;
using HomeMatch.Modules.Billing.Domain.Constants;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.UnitTests.Billing.Fakes;

namespace HomeMatch.UnitTests.Billing.Application.Invoices;

[Trait("Category", "Unit")]
public class CancelInvoiceHandlerTests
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
    public async Task CancelInvoiceHandler_ShouldEnforceOwnershipReasonAndStatusRules()
    {
        var unpaid = CreateSampleInvoice(id: 1);
        var paid = CreateSampleInvoice(id: 2, status: InvoiceStatus.Paid);
        var withPending = CreateSampleInvoice(id: 3);
        withPending.Payments.Add(Payment.CreatePending("PAY-PEND", 3, 5_000_000).Value);

        var repo = new FakeInvoiceRepository(unpaid, paid, withPending);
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
}
