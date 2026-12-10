import { Routes } from '@angular/router';
import { ProdutosLista } from './pages/produtos-lista/produtos-lista';
import { ProdutoForm } from './pages/produto-form/produto-form';
import { LotesLista } from './pages/lotes-lista/lotes-lista';
import { LoteForm } from './pages/lote-form/lote-form';
import { LoteDetalhe } from './pages/lote-detalhe/lote-detalhe';

export const routes: Routes = [
  { path: '', redirectTo: 'produtos', pathMatch: 'full' },  // abriu "/", vai para /produtos
  { path: 'produtos', component: ProdutosLista },           // /produtos mostra a lista
  { path: 'produtos/novo', component: ProdutoForm },         // cadastro
  { path: 'produtos/:id/editar', component: ProdutoForm },   // edição: o mesmo formulário
  { path: 'lotes', component: LotesLista },                 // lotes com destaque de vencido/vencendo
  { path: 'lotes/novo', component: LoteForm },              // antes do :id, senão "novo" seria lido como um id
  { path: 'lotes/:id', component: LoteDetalhe },            // detalhe, histórico e movimentação
];
