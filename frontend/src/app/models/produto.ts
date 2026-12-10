// Saída da API (≈ ProdutoDto)
export interface Produto {
  id: number;
  nome: string;
  categoria: string;
  marca: string;
  quantidadeLotes: number;   // 0 = pode excluir
}

// Entrada do POST e do PUT (≈ CriarProdutoDto): não tem id, quem gera é o banco
export interface CriarProduto {
  nome: string;
  categoria: string;
  marca: string;
}
