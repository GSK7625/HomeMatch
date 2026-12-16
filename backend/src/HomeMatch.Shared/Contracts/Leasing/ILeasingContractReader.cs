namespace HomeMatch.Shared.Contracts.Leasing;

public interface ILeasingContractReader
{
    Task<LeasingContractInfo?> GetContractByIdAsync(long contractId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<LeasingContractInfo>> GetActiveContractsByLandlordIdAsync(long landlordId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<LeasingContractInfo>> GetActiveContractsAsync(long? landlordId = null, CancellationToken cancellationToken = default);
    Task<long> GetTotalDepositAmountAsync(long landlordId, CancellationToken cancellationToken = default);
    Task<bool> ActivateContractOnPaymentAsync(long contractId, long paidAmount, long actorId, CancellationToken cancellationToken = default);
}
