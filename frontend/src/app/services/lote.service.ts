import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CriarLote, CriarMovimentacao, Lote, Movimentacao } from '../models/lote';

// Endpoints de lotes e de movimentações (o mesmo padrão do ProdutoService)
@Injectable({ providedIn: 'root' })
export class LoteService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5092/api';

  // GET /api/lotes (a API já devolve ordenado pela validade)
  listar(): Observable<Lote[]> {
    return this.http.get<Lote[]>(`${this.apiUrl}/lotes`);
  }

  // GET /api/lotes/5
  obter(id: number): Observable<Lote> {
    return this.http.get<Lote>(`${this.apiUrl}/lotes/${id}`);
  }

  // POST /api/lotes → 201 com o lote criado, ou 400 (validade antes da fabricação, código repetido)
  criar(lote: CriarLote): Observable<Lote> {
    return this.http.post<Lote>(`${this.apiUrl}/lotes`, lote);
  }

  // GET /api/lotes/5/movimentacoes (o histórico do lote)
  movimentacoes(loteId: number): Observable<Movimentacao[]> {
    return this.http.get<Movimentacao[]>(`${this.apiUrl}/lotes/${loteId}/movimentacoes`);
  }

  // POST /api/movimentacoes → 201, ou 400 se a regra recusar (lote vencido, estoque insuficiente)
  registrarMovimentacao(movimentacao: CriarMovimentacao): Observable<Movimentacao> {
    return this.http.post<Movimentacao>(`${this.apiUrl}/movimentacoes`, movimentacao);
  }
}
