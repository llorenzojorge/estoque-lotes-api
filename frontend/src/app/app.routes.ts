import { Routes } from '@angular/router';
import { ProdutosLista } from './pages/produtos-lista/produtos-lista';

export const routes: Routes = [
  { path: '', redirectTo: 'produtos', pathMatch: 'full' },  // abriu "/", vai para /produtos
  { path: 'produtos', component: ProdutosLista },           // /produtos mostra a lista
];