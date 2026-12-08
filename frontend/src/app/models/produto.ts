// Saída da API (≈ ProdutoDto)
export interface Produto {
  id: number;
  nome: string;
  categoria: string;
  marca: string;
}

// Entrada do POST e do PUT (≈ CriarProdutoDto): não tem id, quem gera é o banco
export interface CriarProduto {
  nome: string;
  categoria: string;
  marca: string;
}
