import { RouterLink } from '@angular/router';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ProdutoService } from '../../services/produto.service';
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
  protected readonly erro = signal<string | null>(null);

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
}