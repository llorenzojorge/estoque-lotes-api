import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LoteService } from '../../services/lote.service';
import { ProdutoService } from '../../services/produto.service';
import { mensagemDeErro } from '../../services/erro-api';
import { Produto } from '../../models/produto';

// Cadastro de lote: é aqui que o produto ganha estoque.
@Component({
  selector: 'app-lote-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './lote-form.html',
  styleUrl: './lote-form.css',
})
export class LoteForm implements OnInit {
  private readonly loteService = inject(LoteService);
  private readonly produtoService = inject(ProdutoService);
  private readonly router = inject(Router);

  // /lotes/novo?produtoId=3 (vindo do link "+ Lote" da lista de produtos): já deixa o produto escolhido.
  // O withComponentInputBinding também entrega os parâmetros depois do "?" como input().
  readonly produtoId = input<string>();

  protected readonly produtos = signal<Produto[]>([]);   // as opções do <select>
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  // As mesmas regras do CriarLoteDto. "Validade depois da fabricação" fica para a API (vem um 400 com a mensagem).
  protected readonly form = new FormGroup({
    produtoId: new FormControl<number | null>(null, Validators.required),
    codigoLote: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
    dataFabricacao: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dataValidade: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    quantidade: new FormControl<number | null>(0, [Validators.required, Validators.min(0)]),
  });

  ngOnInit(): void {
    this.produtoService.listar().subscribe({
      next: (produtos) => this.produtos.set(produtos),
      error: (e: HttpErrorResponse) => this.erro.set(mensagemDeErro(e)),
    });

    const produtoId = this.produtoId();
    if (produtoId) this.form.patchValue({ produtoId: Number(produtoId) });
  }

  protected salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);
    const dados = this.form.getRawValue();

    // Os "!" dizem ao TypeScript que não é null: o formulário já foi validado (required)
    this.loteService.criar({ ...dados, produtoId: dados.produtoId!, quantidade: dados.quantidade! }).subscribe({
      next: (lote) => this.router.navigate(['/lotes', lote.id]),   // criou: abre o detalhe do lote novo
      error: (e: HttpErrorResponse) => {
        this.erro.set(mensagemDeErro(e));
        this.salvando.set(false);
      },
    });
  }
}
