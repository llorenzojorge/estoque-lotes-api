// Saída da API (≈ LoteDto). As datas chegam como texto "2026-12-31": no C# são DateOnly (só data, sem hora).
export interface Lote {
  id: number;
  produtoId: number;
  produtoNome: string;
  codigoLote: string;
  dataFabricacao: string;
  dataValidade: string;
  quantidade: number;
  vencido: boolean;     // calculado pela API (regra: validade antes de hoje)
}

// Entrada do POST /api/lotes (≈ CriarLoteDto). As datas vão como texto "2026-12-31", o formato do <input type="date">.
export interface CriarLote {
  produtoId: number;
  codigoLote: string;
  dataFabricacao: string;
  dataValidade: string;
  quantidade: number;     // estoque inicial: a API registra como a primeira ENTRADA do lote
}

// A API manda o enum TipoMovimentacao como texto (JsonStringEnumConverter).
// Um tipo que só aceita esses dois textos faz o papel do enum do C#.
export type TipoMovimentacao = 'Entrada' | 'Saida';

// Saída da API (≈ MovimentacaoDto). Aqui a data tem hora: no C# é DateTime.
export interface Movimentacao {
  id: number;
  loteId: number;
  tipo: TipoMovimentacao;
  quantidade: number;
  data: string;
}

// Entrada do POST /api/movimentacoes (≈ CriarMovimentacaoDto)
export interface CriarMovimentacao {
  loteId: number;
  tipo: TipoMovimentacao;
  quantidade: number;
}
