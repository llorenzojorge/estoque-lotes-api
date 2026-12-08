import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CriarProduto, Produto } from '../models/produto';

// Um método para cada endpoint do ProdutosController
@Injectable({ providedIn: 'root' })      // registra o service na DI: uma instância para o app todo (≈ AddSingleton)
export class ProdutoService {
  private readonly http = inject(HttpClient);                     // ≈ receber a dependência no constructor
  private readonly apiUrl = 'http://localhost:5092/api/produtos';

  // GET /api/produtos
  listar(): Observable<Produto[]> {                               // ≈ Task<List<ProdutoDto>> ListarAsync()
    return this.http.get<Produto[]>(this.apiUrl);                 // GET na API; a resposta vira Produto[]
  }

  // GET /api/produtos/5. A crase monta o texto com o valor dentro (≈ $"{apiUrl}/{id}" no C#)
  obter(id: number): Observable<Produto> {
    return this.http.get<Produto>(`${this.apiUrl}/${id}`);
  }

  // POST /api/produtos → 201 com o produto criado
  criar(produto: CriarProduto): Observable<Produto> {
    return this.http.post<Produto>(this.apiUrl, produto);
  }

  // PUT /api/produtos/5 → 204, sem corpo (por isso void)
  atualizar(id: number, produto: CriarProduto): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, produto);
  }

  // DELETE /api/produtos/5 → 204, ou 400 se o produto tiver lotes
  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
