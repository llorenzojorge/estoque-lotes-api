using EstoqueLotes.Api.Models;

namespace EstoqueLotes.Api.Repositories;

public interface ILoteRepository
{
    Task<Lote?> ObterPorIdAsync(int id);              // rastreado (o EF "vigia" o objeto)
    Task<Lote?> ObterComProdutoAsync(int id);         // só leitura, com o Produto carregado (para o nome)
    Task<List<Lote>> ListarComProdutoAsync();         // todos, só leitura, com o Produto; os que vencem antes primeiro
    Task<bool> CodigoExisteAsync(string codigoLote);
    void Adicionar(Lote lote);

    // Alteram o saldo direto no banco, num único UPDATE (sem carregar o lote antes).
    // Devolvem quantas linhas foram afetadas: na saída, 0 = o banco não encontrou saldo suficiente.
    Task<int> DarSaidaAsync(int id, int quantidade);
    Task<int> DarEntradaAsync(int id, int quantidade);
    Task SalvarAlteracoesAsync();
}
