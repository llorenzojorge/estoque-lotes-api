namespace EstoqueLotes.Api.Dtos;

// DTO de saída: o formato que a API devolve.
// "record" é uma classe feita para carregar dados: imutável e com igualdade por valor.
// QuantidadeLotes: quantos lotes o produto tem (a tela usa para saber se ele pode ser excluído).
public record ProdutoDto(int Id, string Nome, string Categoria, string Marca, int QuantidadeLotes);
