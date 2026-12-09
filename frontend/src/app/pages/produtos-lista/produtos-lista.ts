import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ProdutoService } from '../../services/produto.service';
import { mensagemDeErro } from '../../services/erro-api';
import { Produto } from '../../models/produto';

@Component({
  selector: 'app-produtos-lista',
  imports: [RouterLink],
  templateUrl: './produtos-lista.html',
  styleUrl: './produtos-lista.css',
})
export class ProdutosLista implements OnInit {
  private readonly produtoService = inject(ProdutoService);

  // O estado da tela. Signal: quando o valor muda, a tela se atualiza sozinha.
  protected readonly produtos = signal<Produto[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);        // erro ao carregar a lista
  protected readonly erroAcao = signal<string | null>(null);    // erro ao excluir (a lista continua na tela)

  // Roda uma vez, quando a tela abre
  ngOnInit(): void {
    this.produtoService.listar().subscribe({
      next: (produtos) => {               // deu certo: chegou a lista
        this.produtos.set(produtos);
        this.carregando.set(false);
      },
      error: () => {                      // deu errado: API desligada, rede etc.
        this.erro.set('Não foi possível carregar os produtos. A API está rodando?');
        this.carregando.set(false);
      },
    });
  }

  protected excluir(produto: Produto): void {
    if (!confirm(`Excluir o produto "${produto.nome}"?`)) return;   // caixa de confirmação do navegador

    this.erroAcao.set(null);
    this.produtoService.excluir(produto.id).subscribe({
      // Excluiu: tira da lista na tela, sem buscar tudo de novo na API (o filter cria uma lista nova)
      next: () => this.produtos.update((lista) => lista.filter((p) => p.id !== produto.id)),
      // Ex.: produto com lotes → 400 com a mensagem da regra de negócio no ProblemDetails
      error: (e: HttpErrorResponse) => this.erroAcao.set(mensagemDeErro(e)),
    });
  }
}
