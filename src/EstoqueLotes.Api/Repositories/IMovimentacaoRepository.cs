using EstoqueLotes.Api.Models;
using Microsoft.EntityFrameworkCore.Storage;

namespace EstoqueLotes.Api.Repositories;

public interface IMovimentacaoRepository
{
    Task<List<Movimentacao>> ListarPorLoteAsync(int loteId);
    void Adicionar(Movimentacao movimentacao);

    Task SalvarAlteracoesAsync();

    // Transação explícita. Necessária porque o saldo agora é alterado pelo ExecuteUpdateAsync, que roda
    // na hora (fora do SaveChanges). Os repositories recebem o MESMO AppDbContext na requisição (Scoped),
    // então o UPDATE do lote e o INSERT da movimentação entram nesta mesma transação.
    Task<IDbContextTransaction> IniciarTransacaoAsync();
}
