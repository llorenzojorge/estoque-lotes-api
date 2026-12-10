using EstoqueLotes.Api.Models;
using EstoqueLotes.Api.Repositories;
using EstoqueLotes.Api.Services;
using Moq;

namespace EstoqueLotes.Tests.Services;

// Testes do LoteService com os repositories simulados pelo Moq (sem banco).
public class LoteServiceTests
{
    private readonly Mock<ILoteRepository> _loteRepositoryMock = new();
    private readonly Mock<IProdutoRepository> _produtoRepositoryMock = new();
    private readonly LoteService _service;

    private static readonly DateOnly Hoje = DateOnly.FromDateTime(DateTime.Today);

    public LoteServiceTests()
    {
        _service = new LoteService(_loteRepositoryMock.Object, _produtoRepositoryMock.Object);
    }

    private static Lote CriarLote(int id, DateOnly validade) => new()
    {
        Id = id,
        ProdutoId = 1,
        Produto = new Produto { Id = 1, Nome = "Produto de teste" },
        CodigoLote = $"TESTE-{id:000}",
        DataFabricacao = Hoje.AddDays(-90),
        DataValidade = validade,
        Quantidade = 10
    };

    [Fact]
    public async Task Listar_ConverteParaDto_ComNomeDoProdutoEVencido()
    {
        // Arrange: um lote vencido ontem e um que vence hoje (no dia da validade ainda é válido)
        _loteRepositoryMock.Setup(r => r.ListarComProdutoAsync()).ReturnsAsync(new List<Lote>
        {
            CriarLote(1, Hoje.AddDays(-1)),
            CriarLote(2, Hoje)
        });

        // Act
        var lotes = await _service.ListarAsync();

        // Assert
        Assert.Equal(2, lotes.Count);
        Assert.All(lotes, l => Assert.Equal("Produto de teste", l.ProdutoNome));
        Assert.True(lotes[0].Vencido);
        Assert.False(lotes[1].Vencido);
    }
}
