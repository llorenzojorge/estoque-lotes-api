using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Testcontainers.MsSql;

namespace EstoqueLotes.Tests.Integracao;

// Sobe as duas peças "de verdade" que o teste de integração precisa:
//   1) um SQL Server DESCARTÁVEL num container Docker (Testcontainers), com o schema do projeto;
//   2) a API inteira em memória (WebApplicationFactory), apontando para esse banco.
// Nada de mock: as requisições passam pelo Controller, Service, Repository, EF Core e chegam ao SQL Server.
//
// IAsyncLifetime (xUnit): InitializeAsync roda ANTES dos testes e DisposeAsync DEPOIS.
// Usada como IClassFixture, é criada uma vez só para todos os testes da classe (subir o banco leva segundos).
public class ApiComBancoReal : WebApplicationFactory<Program>, IAsyncLifetime
{
    // Mesma imagem do docker-compose.yml. O container é apagado no fim dos testes.
    private readonly MsSqlContainer _banco = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();

    public async Task InitializeAsync()
    {
        await _banco.StartAsync();

        // Cria o banco com o MESMO script do projeto (database/01-schema.sql, copiado pelo .csproj).
        // ExecScriptAsync roda o sqlcmd dentro do container, que entende os "GO" do script.
        var schema = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "database", "01-schema.sql"));
        var resultado = await _banco.ExecScriptAsync(schema);
        if (resultado.ExitCode != 0)
            throw new InvalidOperationException($"Falha ao criar o schema: {resultado.Stderr}");
    }

    // Ajusta a API antes de ela subir: ambiente próprio de teste (sem user-secrets) e a connection
    // string do container no lugar da do banco local.
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // O container entrega a connection string do banco "master"; o schema cria o EstoqueLotes.
        var connectionString = new SqlConnectionStringBuilder(_banco.GetConnectionString())
        {
            InitialCatalog = "EstoqueLotes"
        }.ConnectionString;

        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
    }

    // "new" + implementação explícita: a WebApplicationFactory já tem um DisposeAsync (ValueTask);
    // este é o do xUnit (Task). Derruba a API e apaga o container.
    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        await _banco.DisposeAsync();
    }
}
