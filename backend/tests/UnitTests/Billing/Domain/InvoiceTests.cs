using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;

namespace HomeMatch.UnitTests.Billing.Domain;

[Trait("Category", "Unit")]
public class InvoiceTests
{
    private static Invoice CreateSampleInvoice(long id = 1, long total = 5_000_000, string status = InvoiceStatus.Unpaid) =>
        new()
        {
            Id = id,
            InvoiceCode = $"INV-202612-{id:D3}",
            ContractId = 10,
            LandlordId = 201,
            TenantId = 301,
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
}
