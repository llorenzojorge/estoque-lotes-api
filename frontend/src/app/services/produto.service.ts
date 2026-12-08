import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Produto } from '../models/produto';

@Injectable({ providedIn: 'root' })      // registra o service na DI: uma instância para o app todo (≈ AddSingleton)
export class ProdutoService {
  private readonly http = inject(HttpClient);                     // ≈ receber a dependência no constructor
  private readonly apiUrl = 'http://localhost:5092/api/produtos';

  listar(): Observable<Produto[]> {                               // ≈ Task<List<ProdutoDto>> ListarAsync()
    return this.http.get<Produto[]>(this.apiUrl);                 // GET na API; a resposta vira Produto[]
  }
}