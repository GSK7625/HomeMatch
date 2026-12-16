namespace HomeMatch.IntegrationTests.Infrastructure;

public sealed class PostgresIntegrationFactAttribute : FactAttribute
{
    public PostgresIntegrationFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(HomeMatchApiFactory.PostgresConnectionString))
        {
            Skip = "Bỏ qua do chưa cấu hình biến môi trường TEST_CONNECTION_STRING trỏ tới PostgreSQL/PostGIS.";
        }
    }
}
