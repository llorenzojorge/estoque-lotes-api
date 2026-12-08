import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ProdutoService } from '../../services/produto.service';
import { mensagemDeErro } from '../../services/erro-api';

@Component({
  selector: 'app-produto-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './produto-form.html',
  styleUrl: './produto-form.css',
})
export class ProdutoForm {
  private readonly produtoService = inject(ProdutoService);
  private readonly router = inject(Router);

  // O formulário: um FormControl por campo, com as mesmas regras do CriarProdutoDto
  protected readonly form = new FormGroup({
    nome: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
    marca: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
  });

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();   // mostra as mensagens de todos os campos de uma vez
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    this.produtoService.criar(this.form.getRawValue()).subscribe({
      next: () => this.router.navigate(['/produtos']),   // salvou: volta para a lista
      error: (e: HttpErrorResponse) => {
        this.erro.set(mensagemDeErro(e));
        this.salvando.set(false);
      },
    });
  }
}