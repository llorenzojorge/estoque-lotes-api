using EstoqueLotes.Api.Dtos;
using EstoqueLotes.Api.Errors;
using EstoqueLotes.Api.Models;
using EstoqueLotes.Api.Repositories;

namespace EstoqueLotes.Api.Services;

public class MovimentacaoService : IMovimentacaoService
{
    private readonly ILoteRepository _loteRepository;
    private readonly IMovimentacaoRepository _movimentacaoRepository;

    public MovimentacaoService(ILoteRepository loteRepository, IMovimentacaoRepository movimentacaoRepository)
    {
        _loteRepository = loteRepository;
        _movimentacaoRepository = movimentacaoRepository;
    }

    public async Task<MovimentacaoDto> RegistrarAsync(CriarMovimentacaoDto dto)
    {
        // 1. Buscar o lote. Se não existir -> NaoEncontradoException (vira 404).
        var lote = await _loteRepository.ObterPorIdAsync(dto.LoteId)
            ?? throw new NaoEncontradoException($"Lote {dto.LoteId} não encontrado.");

        // 2. Regras da SAÍDA conferidas com o lote lido no passo 1:
        //    a) lote vencido -> 400. A validade não muda entre a leitura e a gravação, então aqui não há corrida.
        //    b) estoque insuficiente -> 400. Esta checagem responde rápido, com o saldo na mensagem, no caso
        //       comum. Mas ela SOZINHA não garante nada: o saldo lido pode ficar velho até a gravação, se
        //       outra requisição gravar no meio (lost update). Quem garante é o UPDATE do passo 3.
        if (dto.Tipo == TipoMovimentacao.Saida)
        {
            if (lote.EstaVencido(DateOnly.FromDateTime(DateTime.Today)))
                throw new RegraDeNegocioException($"O Lote {dto.LoteId} está vencido e não pode ser movimentado.");
            if (dto.Quantidade > lote.Quantidade)
                throw new RegraDeNegocioException($"Estoque insuficiente no lote {dto.LoteId}: disponível {lote.Quantidade}, solicitado {dto.Quantidade}.");
        }

        // 3. Saldo e movimentação na MESMA transação (regra 5).
        //    "await using": se qualquer linha abaixo lançar exceção antes do Commit, a transação é desfeita
        //    (rollback) ao sair do método. Nada fica gravado pela metade.
        await using var transacao = await _movimentacaoRepository.IniciarTransacaoAsync();

        //    O saldo é alterado pelo próprio banco, sobre o valor ATUAL (Quantidade - X / Quantidade + X),
        //    e não mais em memória (lote.Quantidade -= X), que gravava um valor calculado com um dado velho.
        if (dto.Tipo == TipoMovimentacao.Saida)
        {
            var linhasAfetadas = await _loteRepository.DarSaidaAsync(dto.LoteId, dto.Quantidade);

            // 0 linhas = o WHERE "Quantidade >= X" falhou: outra movimentação consumiu o saldo entre o
            // passo 1 e agora. É exatamente a corrida que antes passava despercebida.
            if (linhasAfetadas == 0)
                throw new RegraDeNegocioException($"Estoque insuficiente no lote {dto.LoteId}: o saldo mudou durante a operação. Consulte o lote e tente novamente.");
        }
        else
        {
            await _loteRepository.DarEntradaAsync(dto.LoteId, dto.Quantidade);
        }

        // 4. Criar a Movimentacao e gravar (INSERT) dentro da mesma transação.
        //    dto.Tipo é "TipoMovimentacao?" (nullable): o [Required] do DTO garante que veio preenchido.
        var movimentacao = new Movimentacao
        {
            LoteId = dto.LoteId,
            Tipo = dto.Tipo!.Value,
            Quantidade = dto.Quantidade,
            Data = DateTime.Now
        };

        _movimentacaoRepository.Adicionar(movimentacao);
        await _movimentacaoRepository.SalvarAlteracoesAsync();

        // 5. Confirma o UPDATE do lote e o INSERT da movimentação juntos.
        await transacao.CommitAsync();

        return ParaDto(movimentacao);
    }

    public async Task<List<MovimentacaoDto>> ListarPorLoteAsync(int loteId)
    {
        _ = await _loteRepository.ObterPorIdAsync(loteId)
            ?? throw new NaoEncontradoException($"Lote {loteId} não encontrado.");

        var movimentacoes = await _movimentacaoRepository.ListarPorLoteAsync(loteId);
        return movimentacoes.Select(ParaDto).ToList();
    }

    private static MovimentacaoDto ParaDto(Movimentacao m) => new(m.Id, m.LoteId, m.Tipo, m.Quantidade, m.Data);
}
