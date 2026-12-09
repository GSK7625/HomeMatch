using HomeMatch.Modules.Billing.Application.DTOs;
using HomeMatch.Modules.Billing.Application.Interfaces;
using HomeMatch.Modules.Billing.Application.Models;
using HomeMatch.Modules.Billing.Domain.Entities;
using HomeMatch.Modules.Billing.Domain.Enums;
using HomeMatch.Shared.Contracts;
using HomeMatch.Shared.Contracts.Identity;
using HomeMatch.Shared.Contracts.Leasing;
using HomeMatch.Shared.Contracts.Listings;
using HomeMatch.Shared.Contracts.Messaging;
using HomeMatch.Shared.Contracts.Properties;
using HomeMatch.Shared.Contracts.Viewings;

namespace HomeMatch.UnitTests.Billing.Fakes;

internal sealed class FakeInvoiceRepository(params Invoice[] seed) : IInvoiceRepository
{
    public List<Invoice> Invoices { get; } = [.. seed];
    public int UpdateCount { get; private set; }

    public Task<Invoice?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Invoices.FirstOrDefault(i => i.Id == id));

    public Task<Invoice?> GetByIdWithPaymentsAsync(long id, CancellationToken cancellationToken = default) =>
        GetByIdAsync(id, cancellationToken);

    public Task<Invoice?> GetByCodeAsync(string invoiceCode, CancellationToken cancellationToken = default) =>
        Task.FromResult(Invoices.FirstOrDefault(i => i.InvoiceCode == invoiceCode));

    public Task<bool> HasActiveInvoiceForPeriodAsync(long contractId, int billingMonth, int billingYear, CancellationToken cancellationToken = default) =>
        Task.FromResult(Invoices.Any(i => i.ContractId == contractId && i.BillingMonth == billingMonth && i.BillingYear == billingYear && i.Status != InvoiceStatus.Cancelled));

    public Task<(IReadOnlyList<Invoice> Items, int TotalCount)> GetPagedAsync(InvoiceFilter filter, int page, int pageSize, CancellationToken cancellationToken = default) =>
        Task.FromResult<(IReadOnlyList<Invoice>, int)>((Invoices, Invoices.Count));

    public Task<IReadOnlyList<Invoice>> GetForDashboardAsync(
        long? landlordId,
        long? propertyId,
        int? billingMonth,
        int? billingYear,
        CancellationToken cancellationToken = default)
    {
        var query = Invoices.Where(i => i.Status != InvoiceStatus.Cancelled);
        if (landlordId.HasValue) query = query.Where(i => i.LandlordId == landlordId.Value);
        if (propertyId.HasValue) query = query.Where(i => i.PropertyId == propertyId.Value);
        if (billingMonth.HasValue && billingYear.HasValue)
        {
            query = query.Where(i => i.BillingMonth == billingMonth.Value && i.BillingYear == billingYear.Value);
        }
        return Task.FromResult<IReadOnlyList<Invoice>>(query.ToList());
    }

    public Task AddAsync(Invoice invoice, CancellationToken cancellationToken = default)
    {
        if (invoice.Id == 0) invoice.Id = Invoices.Count + 1;
        Invoices.Add(invoice);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(Invoice invoice, CancellationToken cancellationToken = default)
    {
        UpdateCount++;
        return Task.CompletedTask;
    }
}

internal sealed class FakePaymentRepository(params Payment[] seed) : IPaymentRepository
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

internal sealed class FakeVNPayGateway : IVNPayGateway
{
    public VNPayCallbackResult NextCallback { get; set; } = new(true, true, string.Empty, "TXN", "NCB", "ATM", "00", "00", 0, string.Empty);

    public string CreatePaymentUrl(VNPayPaymentRequest request) =>
        $"https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef={request.PaymentCode}&vnp_Amount={request.Amount * 100}";

    public VNPayCallbackResult ProcessCallback(IEnumerable<KeyValuePair<string, string>> queryParameters) => NextCallback;
}

internal sealed class FakeUtilityReadingRepository : IUtilityReadingRepository
{
    public List<UtilityReading> Readings { get; } = [];

    public Task<UtilityReading?> GetByRoomAndPeriodAsync(long roomId, int billingMonth, int billingYear, CancellationToken cancellationToken = default) =>
        Task.FromResult(Readings.FirstOrDefault(u => u.RoomId == roomId && u.BillingMonth == billingMonth && u.BillingYear == billingYear));

    public Task<UtilityReading?> GetByContractAndPeriodAsync(long contractId, int billingMonth, int billingYear, CancellationToken cancellationToken = default) =>
        Task.FromResult(Readings.FirstOrDefault(u => u.ContractId == contractId && u.BillingMonth == billingMonth && u.BillingYear == billingYear));

    public Task<UtilityReading?> GetLatestBeforePeriodAsync(long roomId, int billingMonth, int billingYear, CancellationToken cancellationToken = default) =>
        Task.FromResult(Readings
            .Where(u => u.RoomId == roomId && (u.BillingYear < billingYear || (u.BillingYear == billingYear && u.BillingMonth < billingMonth)))
            .OrderByDescending(u => u.BillingYear)
            .ThenByDescending(u => u.BillingMonth)
            .FirstOrDefault());

    public Task<IReadOnlyList<UtilityReading>> GetListAsync(UtilityReadingFilter filter, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<UtilityReading>>(Readings.ToList());

    public Task AddAsync(UtilityReading reading, CancellationToken cancellationToken = default)
    {
        reading.Id = Readings.Count + 1;
        Readings.Add(reading);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(UtilityReading reading, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;
}

internal sealed class FakeLeasingContractReader : ILeasingContractReader
{
    public List<LeasingContractInfo> Contracts { get; } = [];

    public Task<LeasingContractInfo?> GetContractByIdAsync(long contractId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Contracts.FirstOrDefault(c => c.Id == contractId));

    public Task<IReadOnlyList<LeasingContractInfo>> GetActiveContractsByLandlordIdAsync(long landlordId, CancellationToken cancellationToken = default) =>
        GetActiveContractsAsync(landlordId, cancellationToken);

    public Task<IReadOnlyList<LeasingContractInfo>> GetActiveContractsAsync(long? landlordId = null, CancellationToken cancellationToken = default)
    {
        var query = Contracts.Where(c => c.Status == "ACTIVE");
        if (landlordId.HasValue) query = query.Where(c => c.LandlordId == landlordId.Value);
        return Task.FromResult<IReadOnlyList<LeasingContractInfo>>(query.ToList());
    }

    public Task<long> GetTotalDepositAmountAsync(long landlordId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Contracts.Where(c => c.LandlordId == landlordId && c.Status == "ACTIVE").Sum(c => c.DepositAmount));
}

internal sealed class FakeBillingRoomListingReader : IRoomListingReader
{
    public List<RoomListingTariffSnapshot> Tariffs { get; } = [];

    public Task<IReadOnlyList<RoomListingSearchMatch>> SearchAvailableRoomsAsync(RoomListingSearchFilter filter, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingSearchMatch>>([]);

    public Task<RoomListingSnapshot?> GetRoomAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<RoomListingSnapshot?>(new RoomListingSnapshot(roomId, 1, 2, "RENTED", "01", "001", "So 1"));

    public Task<RoomListingDetailSnapshot?> GetRoomDetailAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<RoomListingDetailSnapshot?>(null);

    public Task<IReadOnlyDictionary<long, RoomListingSnapshot>> GetRoomsAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomListingSnapshot>>(new Dictionary<long, RoomListingSnapshot>());

    public Task<IReadOnlyDictionary<long, RoomCardSummary>> GetRoomCardSummariesAsync(IReadOnlyCollection<long> roomIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<long, RoomCardSummary>>(new Dictionary<long, RoomCardSummary>());

    public Task<bool> HasElectricityAndWaterRatesAsync(long roomId, DateOnly date, CancellationToken cancellationToken) =>
        Task.FromResult(true);

    public Task<IReadOnlyList<RoomListingTariffSnapshot>> GetEffectiveRoomTariffsAsync(long roomId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<RoomListingTariffSnapshot>>(Tariffs);

    public Task<bool> RoomTypeExistsAsync(string code, CancellationToken cancellationToken) =>
        Task.FromResult(true);
}

internal sealed class FakePropertyDashboardReader : IPropertyDashboardReader
{
    public List<DashboardRoomInfo> Rooms { get; } = [];

    public Task<IReadOnlyList<DashboardRoomInfo>> GetRoomsForDashboardAsync(
        long? landlordId,
        long? propertyId = null,
        CancellationToken cancellationToken = default)
    {
        var query = Rooms.AsEnumerable();
        if (propertyId.HasValue) query = query.Where(r => r.PropertyId == propertyId.Value);
        return Task.FromResult<IReadOnlyList<DashboardRoomInfo>>(query.ToList());
    }
}

internal sealed class FakeListingDashboardReader : IListingDashboardReader
{
    public List<DashboardListingInfo> Listings { get; } = [];

    public Task<IReadOnlyList<DashboardListingInfo>> GetListingsForDashboardAsync(
        long? landlordId,
        IReadOnlyCollection<long>? roomIds = null,
        CancellationToken cancellationToken = default)
    {
        if (roomIds is not null && roomIds.Count == 0)
        {
            return Task.FromResult<IReadOnlyList<DashboardListingInfo>>([]);
        }

        var query = Listings.AsEnumerable();
        if (landlordId.HasValue) query = query.Where(l => l.LandlordId == landlordId.Value);
        if (roomIds is not null) query = query.Where(l => roomIds.Contains(l.RoomId));
        return Task.FromResult<IReadOnlyList<DashboardListingInfo>>(query.ToList());
    }
}

internal sealed class FakeViewingDashboardReader : IViewingDashboardReader
{
    public List<DashboardViewingInfo> Viewings { get; } = [];

    public Task<IReadOnlyList<DashboardViewingInfo>> GetViewingsByListingIdsAsync(
        IReadOnlyCollection<long> listingIds,
        CancellationToken cancellationToken = default)
    {
        if (listingIds.Count == 0)
        {
            return Task.FromResult<IReadOnlyList<DashboardViewingInfo>>([]);
        }

        return Task.FromResult<IReadOnlyList<DashboardViewingInfo>>(
            Viewings.Where(v => listingIds.Contains(v.ListingId)).ToList());
    }
}

internal sealed class FakeMessagingDashboardReader : IMessagingDashboardReader
{
    public DashboardLeadFunnelStats Stats { get; set; } = new(0, 0, 0, 0);

    public Task<DashboardLeadFunnelStats> GetLeadFunnelByListingIdsAsync(
        IReadOnlyCollection<long> listingIds,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(listingIds.Count == 0 ? new DashboardLeadFunnelStats(0, 0, 0, 0) : Stats);
}

internal sealed class FakeBillingIdentityUserReader : IIdentityUserReader
{
    public Dictionary<long, IdentityUserInfo> Users { get; } = [];

    public Task<IdentityUserInfo?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.TryGetValue(userId, out var user) ? user : null);

    public Task<IReadOnlyList<IdentityUserInfo>> GetTenantsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<IdentityUserInfo>>(Users.Values.ToList());
}
