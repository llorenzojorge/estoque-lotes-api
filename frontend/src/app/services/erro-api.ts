import { HttpErrorResponse } from '@angular/common/http';

// Transforma o erro de uma chamada HTTP numa mensagem para o usuário.
// A API devolve os erros como ProblemDetails: { status, title, detail, ... }.
export function mensagemDeErro(erro: HttpErrorResponse): string {
  if (erro.status === 0) {
    // Status 0: a requisição nem chegou à API (API desligada, sem rede ou bloqueio de CORS)
    return 'Não foi possível falar com a API. Ela está rodando?';
  }

  // Regra de negócio (400 do GlobalExceptionHandler) vem no "detail";
  // validação automática do [ApiController] vem só no "title".
  return erro.error?.detail ?? erro.error?.title ?? 'Erro inesperado. Tente de novo.';
}
