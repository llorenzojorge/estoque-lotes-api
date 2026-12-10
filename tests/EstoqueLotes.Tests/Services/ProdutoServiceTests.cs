using EstoqueLotes.Api.Models;
using EstoqueLotes.Api.Repositories;
using EstoqueLotes.Api.Services;
using Moq;

namespace EstoqueLotes.Tests.Services;

public class ProdutoServiceTests
{
    private readonly Mock<IProdutoRepository> _repositoryMock = new();
    private readonly ProdutoService _service;

    public ProdutoServiceTests()
    {
        _service = new ProdutoService(_repositoryMock.Object);
    }

    [Fact]
    public async Task Listar_InformaQuantosLotesCadaProdutoTem_ZeroQuandoNaoTem()
    {
        // Arrange: dois produtos; só o 1 tem lotes (o 2 nem aparece na contagem, como no GROUP BY)
        _repositoryMock.Setup(r => r.ListarAsync()).ReturnsAsync(new List<Produto>
        {
            new() { Id = 1, Nome = "Com lotes" },
            new() { Id = 2, Nome = "Sem lotes" }
        });
        _repositoryMock.Setup(r => r.ContarLotesPorProdutoAsync())
            .ReturnsAsync(new Dictionary<int, int> { [1] = 3 });

        // Act
        var produtos = await _service.ListarAsync();

        // Assert
        Assert.Equal(3, produtos.Single(p => p.Id == 1).QuantidadeLotes);
        Assert.Equal(0, produtos.Single(p => p.Id == 2).QuantidadeLotes);
    }
}
