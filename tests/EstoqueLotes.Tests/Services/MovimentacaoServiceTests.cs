using EstoqueLotes.Api.Dtos;
using EstoqueLotes.Api.Errors;
using EstoqueLotes.Api.Models;
using EstoqueLotes.Api.Repositories;
using EstoqueLotes.Api.Services;
using Microsoft.EntityFrameworkCore.Storage;
using Moq;

namespace EstoqueLotes.Tests.Services;

// Testes unitários da regra de movimentação. Não há banco: os repositories são MOCKS (objetos falsos
// criados pelo Moq a partir das interfaces). Isso só é possível porque o MovimentacaoService depende
// de ILoteRepository e IMovimentacaoRepository, e não das classes concretas que usam o EF Core.
// Padrão de cada teste: Arrange (preparar) / Act (executar) / Assert (conferir).
public class MovimentacaoServiceTests
{
    private readonly Mock<ILoteRepository> _loteRepositoryMock = new();
    private readonly Mock<IMovimentacaoRepository> _movimentacaoRepositoryMock = new();
    private readonly Mock<IDbContextTransaction> _transacaoMock = new();
    private readonly MovimentacaoService _service;

    private static readonly DateOnly Hoje = DateOnly.FromDateTime(DateTime.Today);

    // O xUnit cria uma instância NOVA da classe para cada teste: os mocks nunca são compartilhados.
    public MovimentacaoServiceTests()
    {
        _service = new MovimentacaoService(_loteRepositoryMock.Object, _movimentacaoRepositoryMock.Object);

        // A transação também é falsa: só queremos saber se o service chamou o Commit (ou não).
        _movimentacaoRepositoryMock.Setup(r => r.IniciarTransacaoAsync()).ReturnsAsync(_transacaoMock.Object);
    }

    // Lote de teste: por padrão válido (vence daqui a 30 dias) e com 100 unidades.
    private static Lote CriarLote(int quantidade = 100, int diasParaVencer = 30) => new()
    {
        Id = 1,
        ProdutoId = 1,
        CodigoLote = "TESTE-001",
        DataFabricacao = Hoje.AddDays(-60),
        DataValidade = Hoje.AddDays(diasParaVencer),
        Quantidade = quantidade
    };

    // "Quando o service pedir o lote 1 ao repository, devolva este objeto."
    private void ConfigurarLote(Lote lote) =>
        _loteRepositoryMock.Setup(r => r.ObterPorIdAsync(lote.Id)).ReturnsAsync(lote);

    // ---------- Exemplo 1: caminho feliz ----------

    [Fact]
    public async Task Entrada_SomaNaQuantidadeDoLote()
    {
        // Arrange
        var lote = CriarLote(quantidade: 100);
        ConfigurarLote(lote);
        var dto = new CriarMovimentacaoDto { LoteId = 1, Tipo = TipoMovimentacao.Entrada, Quantidade = 30 };

        // Act
        await _service.RegistrarAsync(dto);

        // Assert: o saldo agora muda NO BANCO (UPDATE ... Quantidade + 30). Sem banco, conferimos que o
        // service pediu ao repository a entrada certa, gravou a movimentação e confirmou a transação.
        _loteRepositoryMock.Verify(r => r.DarEntradaAsync(1, 30), Times.Once);
        _movimentacaoRepositoryMock.Verify(r => r.Adicionar(It.IsAny<Movimentacao>()), Times.Once);
        _movimentacaoRepositoryMock.Verify(r => r.SalvarAlteracoesAsync(), Times.Once);
        _transacaoMock.Verify(t => t.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    // ---------- Exemplo 2: exceção ----------

    [Fact]
    public async Task LoteInexistente_LancaNaoEncontradoException()
    {
        // Arrange: sem Setup, o mock devolve null para qualquer id (é o padrão do Moq)
        var dto = new CriarMovimentacaoDto { LoteId = 999, Tipo = TipoMovimentacao.Saida, Quantidade = 10 };

        // Act + Assert: o teste passa SE a exceção for lançada
        await Assert.ThrowsAsync<NaoEncontradoException>(() => _service.RegistrarAsync(dto));

        // Nada pode ter sido salvo
        _movimentacaoRepositoryMock.Verify(r => r.SalvarAlteracoesAsync(), Times.Never);
    }

    [Fact]
    public async Task Saida_SubtraiDaQuantidadeDoLote()
    {
        // Arrange: lote com 100, saída de 40
        var lote = CriarLote(quantidade: 100);
        ConfigurarLote(lote);
        // "O banco encontrou saldo": o UPDATE afetou 1 linha
        _loteRepositoryMock.Setup(r => r.DarSaidaAsync(1, 40)).ReturnsAsync(1);
        var dto = new CriarMovimentacaoDto { LoteId = 1, Tipo = TipoMovimentacao.Saida, Quantidade = 40 };

        // Act
        await _service.RegistrarAsync(dto);

        // Assert: pediu a saída de 40 ao banco, gravou a movimentação e confirmou a transação.
        _loteRepositoryMock.Verify(r => r.DarSaidaAsync(1, 40), Times.Once);
        _movimentacaoRepositoryMock.Verify(r => r.Adicionar(It.IsAny<Movimentacao>()), Times.Once);
        _movimentacaoRepositoryMock.Verify(r => r.SalvarAlteracoesAsync(), Times.Once);
        _transacaoMock.Verify(t => t.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SaidaSemSaldoNoBanco_LancaRegraDeNegocioException()
    {
        // Arrange: o lote LIDO tinha 100 (a checagem do C# passa), mas quando o UPDATE chegou ao banco
        // outra saída já tinha consumido o saldo: 0 linhas afetadas. É a corrida do lost update.
        var lote = CriarLote(quantidade: 100);
        ConfigurarLote(lote);
        _loteRepositoryMock.Setup(r => r.DarSaidaAsync(1, 40)).ReturnsAsync(0);
        var dto = new CriarMovimentacaoDto { LoteId = 1, Tipo = TipoMovimentacao.Saida, Quantidade = 40 };

        // Act + Assert
        await Assert.ThrowsAsync<RegraDeNegocioException>(() => _service.RegistrarAsync(dto));

        // Nenhuma movimentação gravada e nada confirmado: a transação será desfeita.
        _movimentacaoRepositoryMock.Verify(r => r.SalvarAlteracoesAsync(), Times.Never);
        _transacaoMock.Verify(t => t.CommitAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SaidaMaiorQueEstoque_LancaRegraDeNegocioException()
    {
        // Arrange: lote com POUCO estoque e uma saída maior que ele
        var lote = CriarLote(quantidade: 50);
        ConfigurarLote(lote);
        var dto = new CriarMovimentacaoDto { LoteId = 1, Tipo = TipoMovimentacao.Saida, Quantidade = 100 };

        // Act + Assert: qual exceção? (veja o Exemplo 2)
        await Assert.ThrowsAsync<RegraDeNegocioException>(() => _service.RegistrarAsync(dto));

        Assert.Equal(50, lote.Quantidade);

        // Bônus: o saldo do lote não pode ter mudado. Como conferir?
        _movimentacaoRepositoryMock.Verify(r => r.SalvarAlteracoesAsync(), Times.Never);
        // Barrado na checagem do C#: nem chegou a mandar o UPDATE ao banco.
        _loteRepositoryMock.Verify(r => r.DarSaidaAsync(It.IsAny<int>(), It.IsAny<int>()), Times.Never);

    }

    [Fact]
    public async Task SaidaDeLoteVencido_LancaRegraDeNegocioException()
    {
        // Arrange: como criar um lote que venceu ONTEM? (olhe os parâmetros do CriarLote)
        var lote = CriarLote(quantidade: 100, diasParaVencer: -1);   // venceu ontem
        ConfigurarLote(lote);
        var dto = new CriarMovimentacaoDto { LoteId = 1, Tipo = TipoMovimentacao.Saida, Quantidade = 10 };

        // Act + Assert
        await Assert.ThrowsAsync<RegraDeNegocioException>(() => _service.RegistrarAsync(dto));

    }
}
