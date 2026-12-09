import { Routes } from '@angular/router';
import { ProdutosLista } from './pages/produtos-lista/produtos-lista';
import { ProdutoForm } from './pages/produto-form/produto-form';

export const routes: Routes = [
  { path: '', redirectTo: 'produtos', pathMatch: 'full' },  // abriu "/", vai para /produtos
  { path: 'produtos', component: ProdutosLista },           // /produtos mostra a lista
  { path: 'produtos/novo', component: ProdutoForm },         // cadastro
  { path: 'produtos/:id/editar', component: ProdutoForm },   // edição: o mesmo formulário
];