using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace EstoqueLotes.Tests.Integracao;

// Teste de INTEGRAÇÃO: o mesmo cenário do lost update, agora com o banco de verdade.
// Os testes unitários (com mock) nunca pegariam este bug: sem banco, não existe disputa pela mesma linha.
// Pré-requisito para rodar: Docker ligado (o Testcontainers sobe o SQL Server).
public class MovimentacoesConcorrentesTests : IClassFixture<ApiComBancoReal>
{
    private readonly HttpClient _client;

    // O xUnit injeta a fixture (a API + o banco, criados uma vez). CreateClient devolve um HttpClient
    // que fala com a API em memória, sem porta de rede.
    public MovimentacoesConcorrentesTests(ApiComBancoReal api) => _client = api.CreateClient();

    [Fact]
    public async Task SaidasSimultaneas_NaoVendemMaisDoQueOEstoque()
    {
        // Arrange: um produto e um lote com 50 unidades, criados pela própria API
        var loteId = await CriarLoteAsync(quantidade: 50);

        // Act: 20 saídas de 10 AO MESMO TEMPO. Cada PostAsJsonAsync começa a requisição e devolve uma
        // Task sem esperar; o Task.WhenAll espera todas. Pela regra, só 5 cabem nas 50 unidades.
        var saidas = Enumerable.Range(0, 20).Select(_ =>
            _client.PostAsJsonAsync("/api/movimentacoes", new { loteId, tipo = "Saida", quantidade = 10 }));
        var respostas = await Task.WhenAll(saidas);

        // Assert 1: exatamente 5 aceitas (201) e 15 recusadas (400). Nenhum erro 500.
        Assert.Equal(5, respostas.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(15, respostas.Count(r => r.StatusCode == HttpStatusCode.BadRequest));

        // Assert 2: o saldo do lote zerou (com o lost update, sobrava saldo mesmo com mais saídas aceitas)
        var lote = await _client.GetFromJsonAsync<JsonElement>($"/api/lotes/{loteId}");
        Assert.Equal(0, lote.GetProperty("quantidade").GetInt32());

        // Assert 3: o histórico bate com o saldo: 5 saídas gravadas (50 - 5 x 10 = 0)
        var historico = await _client.GetFromJsonAsync<JsonElement[]>($"/api/lotes/{loteId}/movimentacoes");
        Assert.Equal(5, historico!.Count(m => m.GetProperty("tipo").GetString() == "Saida"));
    }

    [Fact]
    public async Task EntradasSimultaneas_SomamTodas()
    {
        // Arrange: lote com 40
        var loteId = await CriarLoteAsync(quantidade: 40);

        // Act: 10 entradas de 10 ao mesmo tempo
        var entradas = Enumerable.Range(0, 10).Select(_ =>
            _client.PostAsJsonAsync("/api/movimentacoes", new { loteId, tipo = "Entrada", quantidade = 10 }));
        var respostas = await Task.WhenAll(entradas);

        // Assert: todas aceitas e nenhuma "engolida": 40 + 10 x 10 = 140
        Assert.All(respostas, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var lote = await _client.GetFromJsonAsync<JsonElement>($"/api/lotes/{loteId}");
        Assert.Equal(140, lote.GetProperty("quantidade").GetInt32());
    }

    // Cria um produto e um lote válido (vence daqui a 6 meses) e devolve o id do lote.
    // Código do lote único por teste (Guid), porque os testes da classe compartilham o mesmo banco.
    private async Task<int> CriarLoteAsync(int quantidade)
    {
        var respostaProduto = await _client.PostAsJsonAsync("/api/produtos",
            new { nome = "Produto de teste", categoria = "Teste", marca = "Teste" });
        respostaProduto.EnsureSuccessStatusCode();
        var produto = await respostaProduto.Content.ReadFromJsonAsync<JsonElement>();

        var hoje = DateOnly.FromDateTime(DateTime.Today);
        var respostaLote = await _client.PostAsJsonAsync("/api/lotes", new
        {
            produtoId = produto.GetProperty("id").GetInt32(),
            codigoLote = "TESTE-" + Guid.NewGuid().ToString("N")[..8],
            dataFabricacao = hoje,
            dataValidade = hoje.AddMonths(6),
            quantidade
        });
        respostaLote.EnsureSuccessStatusCode();
        var lote = await respostaLote.Content.ReadFromJsonAsync<JsonElement>();
        return lote.GetProperty("id").GetInt32();
    }
}
