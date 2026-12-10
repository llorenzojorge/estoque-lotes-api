import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LoteService } from '../../services/lote.service';
import { mensagemDeErro } from '../../services/erro-api';
import { Lote, Movimentacao, TipoMovimentacao } from '../../models/lote';

@Component({
  selector: 'app-lote-detalhe',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './lote-detalhe.html',
  styleUrl: './lote-detalhe.css',
})
export class LoteDetalhe implements OnInit {
  private readonly loteService = inject(LoteService);

  // O :id da rota /lotes/:id (input.required: esta tela não existe sem um id)
  readonly id = input.required<string>();

  protected readonly lote = signal<Lote | null>(null);
  protected readonly movimentacoes = signal<Movimentacao[]>([]);
  protected readonly erro = signal<string | null>(null);              // erro ao carregar a tela
  protected readonly erroMovimentacao = signal<string | null>(null);  // a API recusou a movimentação
  protected readonly salvando = signal(false);

  protected readonly form = new FormGroup({
    tipo: new FormControl<TipoMovimentacao>('Saida', { nonNullable: true }),
    quantidade: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
  });

  ngOnInit(): void {
    this.carregar();
  }

  // Busca o lote e o histórico. Roda ao abrir a tela e depois de cada movimentação (a quantidade mudou).
  private carregar(): void {
    const id = Number(this.id());
    this.loteService.obter(id).subscribe({
      next: (lote) => this.lote.set(lote),
      error: (e: HttpErrorResponse) => this.erro.set(mensagemDeErro(e)),
    });
    this.loteService.movimentacoes(id).subscribe({
      next: (lista) => this.movimentacoes.set(lista),
      error: (e: HttpErrorResponse) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected registrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    this.erroMovimentacao.set(null);
    const { tipo, quantidade } = this.form.getRawValue();   // desestruturação: tira os dois campos do objeto

    // A regra fica na API: o front não confere se o lote está vencido nem se há estoque.
    // Se a regra recusar, chega um 400 com a mensagem no ProblemDetails.
    // O "!" diz ao TypeScript que a quantidade não é null aqui (o formulário já foi validado).
    this.loteService.registrarMovimentacao({ loteId: Number(this.id()), tipo, quantidade: quantidade! }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.form.controls.quantidade.reset();
        this.carregar();                       // busca de novo: a quantidade e o histórico mudaram
      },
      error: (e: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erroMovimentacao.set(mensagemDeErro(e));
      },
    });
  }
}
