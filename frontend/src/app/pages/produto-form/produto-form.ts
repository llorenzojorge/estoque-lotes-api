import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ProdutoService } from '../../services/produto.service';
import { mensagemDeErro } from '../../services/erro-api';

// Um formulário para dois casos: /produtos/novo (POST) e /produtos/:id/editar (PUT)
@Component({
  selector: 'app-produto-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './produto-form.html',
  styleUrl: './produto-form.css',
})
export class ProdutoForm implements OnInit {
  private readonly produtoService = inject(ProdutoService);
  private readonly router = inject(Router);

  // O ":id" da rota chega aqui sozinho (withComponentInputBinding no app.config.ts),
  // como o {id} da rota vira o parâmetro "int id" no Controller. Em /produtos/novo fica undefined.
  readonly id = input<string>();
  protected readonly editando = computed(() => this.id() !== undefined);

  // O formulário: um FormControl por campo, com as mesmas regras do CriarProdutoDto
  protected readonly form = new FormGroup({
    nome: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
    marca: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
  });

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  // Editando: busca o produto na API e preenche os campos
  ngOnInit(): void {
    const id = this.id();
    if (!id) return;

    this.produtoService.obter(Number(id)).subscribe({
      next: (produto) => this.form.patchValue(produto),   // copia nome, categoria e marca para os campos
      error: (e: HttpErrorResponse) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();   // mostra as mensagens de todos os campos de uma vez
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const dados = this.form.getRawValue();
    const id = this.id();
    const requisicao: Observable<unknown> = id
      ? this.produtoService.atualizar(Number(id), dados)   // PUT /api/produtos/5
      : this.produtoService.criar(dados);                  // POST /api/produtos

    requisicao.subscribe({
      next: () => this.router.navigate(['/produtos']),   // salvou: volta para a lista
      error: (e: HttpErrorResponse) => {
        this.erro.set(mensagemDeErro(e));
        this.salvando.set(false);
      },
    });
  }
}
