import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { LoteService } from '../../services/lote.service';
import { mensagemDeErro } from '../../services/erro-api';
import { diasAte } from '../../services/datas';
import { Lote } from '../../models/lote';

// "Vencendo" = vence nos próximos 30 dias: o mesmo padrão do relatório GET /api/relatorios/vencendo
const DIAS_ALERTA = 30;

type Situacao = 'vencido' | 'vencendo' | 'ok';

@Component({
  selector: 'app-lotes-lista',
  imports: [RouterLink, DatePipe],
  templateUrl: './lotes-lista.html',
  styleUrl: './lotes-lista.css',
})
export class LotesLista implements OnInit {
  private readonly loteService = inject(LoteService);

  protected readonly lotes = signal<Lote[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);

  // computed: recalcula sozinho quando "lotes" muda (≈ uma propriedade só com get, no C#).
  // O map junta a cada lote a situação e o texto que a tela mostra (≈ Select do LINQ).
  protected readonly linhas = computed(() =>
    this.lotes().map((lote) => {
      const dias = diasAte(lote.dataValidade);
      const situacao = this.situacao(lote, dias);
      return { ...lote, situacao, texto: this.texto(situacao, dias) };   // ...lote = copia os campos do lote
    }),
  );

  protected readonly totalVencidos = computed(() => this.linhas().filter((l) => l.situacao === 'vencido').length);
  protected readonly totalVencendo = computed(() => this.linhas().filter((l) => l.situacao === 'vencendo').length);

  ngOnInit(): void {
    this.loteService.listar().subscribe({
      next: (lotes) => {
        this.lotes.set(lotes);
        this.carregando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  private situacao(lote: Lote, dias: number): Situacao {
    if (lote.vencido) return 'vencido';                  // quem decide o que é vencido é a API (regra de negócio)
    return dias <= DIAS_ALERTA ? 'vencendo' : 'ok';
  }

  private texto(situacao: Situacao, dias: number): string {
    if (situacao === 'vencido') return `Vencido há ${-dias} dia(s)`;
    if (situacao === 'ok') return 'No prazo';
    return dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia(s)`;
  }
}
