using EstoqueLotes.Api.Data;
using EstoqueLotes.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace EstoqueLotes.Api.Repositories;

public class LoteRepository : ILoteRepository
{
    private readonly AppDbContext _context;

    public LoteRepository(AppDbContext context) => _context = context;

    public Task<Lote?> ObterPorIdAsync(int id) =>
        _context.Lotes.FirstOrDefaultAsync(l => l.Id == id);

    // Include = JOIN com Produtos
    public Task<Lote?> ObterComProdutoAsync(int id) =>
        _context.Lotes.AsNoTracking().Include(l => l.Produto).FirstOrDefaultAsync(l => l.Id == id);

    // Lista para a tela. OrderBy pela validade: quem vence antes aparece no topo (o primeiro a sair do estoque)
    public Task<List<Lote>> ListarComProdutoAsync() =>
        _context.Lotes.AsNoTracking()
            .Include(l => l.Produto)
            .OrderBy(l => l.DataValidade)
            .ToListAsync();

    public Task<bool> CodigoExisteAsync(string codigoLote) =>
        _context.Lotes.AnyAsync(l => l.CodigoLote == codigoLote);

    public void Adicionar(Lote lote) => _context.Lotes.Add(lote);

    // ExecuteUpdateAsync (EF Core 7+) gera o SQL abaixo e executa NA HORA, sem passar pelo change tracker:
    //   UPDATE Lotes SET Quantidade = Quantidade - @qtd WHERE Id = @id AND Quantidade >= @qtd
    // A conferência do saldo (WHERE) e a subtração (SET) acontecem no MESMO comando, com a linha travada
    // pelo banco. Não existe janela entre ler e gravar, então duas saídas simultâneas não se atropelam.
    public Task<int> DarSaidaAsync(int id, int quantidade) =>
        _context.Lotes
            .Where(l => l.Id == id && l.Quantidade >= quantidade)
            .ExecuteUpdateAsync(s => s.SetProperty(l => l.Quantidade, l => l.Quantidade - quantidade));

    // A entrada também sofria lost update (duas entradas de 10 em 40 podiam virar 50 em vez de 60).
    // "Quantidade + @qtd" faz o banco somar sobre o valor atual, não sobre um valor lido antes.
    public Task<int> DarEntradaAsync(int id, int quantidade) =>
        _context.Lotes
            .Where(l => l.Id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(l => l.Quantidade, l => l.Quantidade + quantidade));

    public Task SalvarAlteracoesAsync() => _context.SaveChangesAsync();
}
