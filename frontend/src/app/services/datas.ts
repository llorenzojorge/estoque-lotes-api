// Quantos dias faltam de hoje até a data ("2026-12-31"). Negativo = a data já passou.
// Compara só datas, sem hora (a mesma regra da API): as duas viram meia-noite UTC,
// e a diferença em milissegundos é convertida em dias.
export function diasAte(data: string): number {
  const hoje = new Date();
  const hojeUtc = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const dataUtc = Date.parse(data);                          // "2026-12-31" é lido como meia-noite UTC
  return Math.round((dataUtc - hojeUtc) / 86_400_000);       // 86.400.000 ms = 1 dia
}
