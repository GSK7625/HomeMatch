namespace HomeMatch.IntegrationTests.Infrastructure;

public sealed class PostgresIntegrationFactAttribute : FactAttribute
{
    public PostgresIntegrationFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(HomeMatchApiFactory.PostgresConnectionString))
        {
            Skip = "Bỏ qua do chưa cấu hình TEST_CONNECTION_STRING hoặc HOMEMATCH_TEST_POSTGRES trỏ tới PostgreSQL/PostGIS.";
        }
    }
}

public sealed class PostgresIntegrationTheoryAttribute : TheoryAttribute
{
    public PostgresIntegrationTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(HomeMatchApiFactory.PostgresConnectionString))
        {
            Skip = "Bỏ qua do chưa cấu hình TEST_CONNECTION_STRING hoặc HOMEMATCH_TEST_POSTGRES trỏ tới PostgreSQL/PostGIS.";
        }
    }
}
