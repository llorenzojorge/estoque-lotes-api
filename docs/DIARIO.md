# Diário de desenvolvimento

Registro do que foi feito, do que aprendi e dos problemas que resolvi ao longo do projeto.

---

## Sessão 1: ambiente e banco de dados

### O que foi feito
- Instalei o **.NET SDK 8** (versão 8.0.427) com `winget install Microsoft.DotNet.SDK.8`.
  Escolhi o 8 por ser **LTS** (suporte longo), o mais usado nas empresas.
- Instalei a extensão **C# Dev Kit** no VS Code.
- Instalei o **SSMS 20** (SQL Server Management Studio), a ferramenta padrão para administrar o SQL Server.
- Baixei a imagem do **SQL Server 2022** no Docker e subi o banco com um `docker-compose.yml`.
- Guardei a senha do usuário `sa` num arquivo `.env`, que está no `.gitignore`.
- Conectei no banco pelo SSMS e criei o banco `EstoqueLotes` com 3 tabelas, escrevendo o SQL à mão
  (`database/01-schema.sql`).

### O que aprendi
- **Container:** um ambiente isolado e descartável. Rodo o SQL Server sem instalar nada no Windows.
  Se der problema, apago e subo de novo.
- **docker-compose.yml:** descreve os serviços. `image` (o software), `environment` (configurações como a senha),
  `ports` (`1433:1433` liga a porta do container à do meu PC) e `volumes` (dados persistem mesmo se o container for recriado).
- **Comandos:** `docker compose up -d` liga, `docker compose down` desliga, `docker ps` lista os containers e
  `docker logs <nome>` mostra os logs.
- **Modelagem:** `PRIMARY KEY`, `FOREIGN KEY` (relacionamento 1:N), `IDENTITY` (auto incremento),
  `NOT NULL`, `UNIQUE`, `CHECK` (regra validada pelo próprio banco), `DEFAULT`, `NVARCHAR` (texto com acentos), `GO`.
- **Índice:** criei `IX_Lotes_DataValidade` porque o relatório de vencimento filtra por essa coluna.

### Problemas que resolvi

**1. "Login failed for user 'sa'" logo depois de subir o container**
- Sintoma: a primeira tentativa de conexão falhou com erro 18456.
- Investigação: li os logs com `docker logs estoque-sqlserver` e vi que o servidor ainda estava inicializando.
  A mensagem "SQL Server is now ready for client connections" só apareceu alguns segundos depois.
- Solução: esperar o servidor ficar pronto. Na segunda tentativa conectou.
- Lição: **ler os logs antes de sair mudando configuração**.

**2. "The certificate chain was issued by an authority that is not trusted" no SSMS**
- Sintoma: o SSMS não conectava.
- Investigação: a mensagem dizia que a conexão **foi estabelecida** e o problema estava no certificado.
  Então rede, porta e senha estavam certas.
- Causa: o SQL Server do container usa um certificado **autoassinado**, e o SSMS exige conexão criptografada
  com certificado confiável.
- Solução: marcar **Trust server certificate** (só em ambiente local; em produção o servidor teria um certificado válido).
  Na API, o equivalente é `TrustServerCertificate=True` na connection string.
- Lição: ler a mensagem de erro inteira me disse exatamente onde estava o problema.

---

## Sessão 2: integridade, dados de exemplo e consultas

### O que foi feito
- Adicionei ao schema a constraint `CK_Lotes_Validade CHECK (DataValidade > DataFabricacao)`.
- Escrevi `database/02-seed.sql`: 8 produtos, 11 lotes e 21 movimentações, cada lote planejado para
  cobrir um cenário (vencido, vence hoje, vencendo em poucos dias, estoque zerado, produto sem lote…).
- Escrevi `database/03-consultas.sql` com 8 consultas: lotes vencendo, lotes vencidos com estoque,
  estoque por categoria, produtos abaixo do estoque mínimo, produtos sem lote, top 5 lotes com mais saídas,
  histórico de um lote com saldo acumulado e conferência de consistência.

### O que aprendi
- **Constraint de coluna × constraint de tabela:** a de coluna só pode olhar a própria coluna. Para comparar
  duas colunas (validade × fabricação), a constraint precisa ser de tabela, declarada depois das colunas.
- **Defesa em profundidade:** a API vai validar as regras e responder com uma mensagem amigável, mas o banco
  também valida, como última barreira contra dados inválidos.
- **Script idempotente:** o seed apaga tudo (na ordem inversa das FKs) e insere de novo. Rodar 1 ou 10 vezes
  dá o mesmo resultado.
- **`IDENTITY` não volta sozinho:** depois de um `DELETE`, o próximo Id continua de onde parou.
  `DBCC CHECKIDENT (..., RESEED, 0)` reinicia o contador. Pegadinha: numa tabela que **nunca** teve linhas,
  `RESEED 0` faz o primeiro Id ser 0, e não 1. Por isso o seed só reinicia quando `sys.identity_columns.last_value`
  não é nulo.
- **Transação no script:** `BEGIN TRANSACTION` + `SET XACT_ABORT ON` + `COMMIT`. Se qualquer comando falhar,
  nada é gravado pela metade.
- **Datas relativas:** `DATEADD(DAY, n, @hoje)` em vez de datas fixas, para os cenários continuarem válidos
  em qualquer dia. `CAST(GETDATE() AS DATE)` tira a hora; comparar `DATE` com `DATETIME` faria um lote que
  vence hoje "sumir" do relatório depois da meia-noite.
- **Denormalização:** `Lotes.Quantidade` é um dado derivado (entradas − saídas). Ler fica rápido, mas a
  consistência precisa ser garantida. O seed confere isso antes do `COMMIT` e a consulta 8 audita.
- **`WHERE` × `HAVING`:** `WHERE` filtra linhas antes de agrupar; `HAVING` filtra os grupos depois.
- **`LEFT JOIN` + `COALESCE`:** traz linhas sem correspondência (categoria sem lote) e troca o `NULL` da soma por 0.
- **Consultas que aproveitam índice:** comparar a coluna "pura" (`DataValidade BETWEEN ...`) permite usar o
  índice. Envolver a coluna numa função (`DATEDIFF(..., DataValidade)`) impede. Com poucas linhas o
  otimizador pode preferir ler a tabela toda, e isso é normal.
- **Window function:** `SUM(...) OVER (ORDER BY ...)` calcula o saldo acumulado movimento a movimento.

### Problemas que resolvi

**3. Constraint de validade sem vírgula**
- Sintoma: ao adicionar a constraint dentro do `CREATE TABLE`, esqueci a vírgula depois da última coluna.
- Causa: sem a vírgula, o SQL Server entende a constraint como sendo da coluna `Quantidade`, e uma constraint
  de coluna não pode citar outras colunas.
- Solução: vírgula depois da coluna. Validei o script inteiro num banco descartável antes de dar como pronto.

**4. Índice faltando no banco local**
- Sintoma: comparando o banco com o `01-schema.sql`, o índice `IX_Lotes_DataValidade` não existia.
- Causa: o banco local tinha sido criado com uma versão do script anterior ao índice.
- Solução: criei o índice. Lição: o arquivo do repositório é a fonte da verdade, e o banco precisa ser conferido contra ele.

### Como testei
- Rodei o seed 2 vezes seguidas: mesmas contagens e Ids começando em 1 nas duas execuções.
- Provoquei dois erros de propósito numa cópia do seed (saldo inconsistente e validade antes da fabricação):
  nos dois casos o script abortou e os dados anteriores ficaram intactos.
- Conferi o resultado de cada consulta contra o esperado pelos cenários do seed.

---

## Sessão 3: solução .NET e configuração

### O que foi feito
- Criei a solução `EstoqueLotes.sln` e o projeto `src/EstoqueLotes.Api` (ASP.NET Core Web API com Controllers).
- Instalei pelo NuGet o `Microsoft.EntityFrameworkCore.SqlServer` (8.0.11) e o `Dapper` (2.1.35).
- Guardei a connection string no **user-secrets**, fora do repositório.
- Apaguei o exemplo `WeatherForecast` e comentei o `Program.cs`.
- Rodei a API e abri o Swagger em `/swagger`.

### O que aprendi
- **Solution × project:** o `.csproj` descreve um projeto e suas dependências (parecido com o `package.json`).
  A `.sln` agrupa vários projetos; aqui vão ser a API e os testes.
- **NuGet** é o gerenciador de pacotes do .NET: `dotnet add package` equivale a `npm install`.
- **Configuração em camadas:** o `CreateBuilder` junta `appsettings.json`, `appsettings.Development.json`,
  user-secrets e variáveis de ambiente. A chave `ConnectionStrings:DefaultConnection` pode vir de qualquer
  uma delas, e o código lê sempre do mesmo jeito.
- **User-secrets:** fica num arquivo no perfil do usuário (`%APPDATA%\Microsoft\UserSecrets`), só é carregado
  em Development e nunca entra no Git. O `UserSecretsId` no `.csproj` é só um identificador, não é segredo.
- **`Program.cs` tem duas fases:** registrar serviços na injeção de dependência (`builder.Services`) e montar
  o pipeline de middlewares (`app.Use...`), por onde cada requisição passa em ordem.

### Problemas que resolvi

**5. Commit sem a pasta do projeto**
- Sintoma: depois do push, o `git status` ainda mostrava `src/` como *untracked*. O commit tinha levado só o `.sln`.
- Solução: um commit novo com a pasta. Não usei `--amend` + `push --force`, porque o commit já estava no
  GitHub e reescrever histórico publicado é má prática.
- Lição: rodar `git status` **entre** o `git add` e o `git commit`.

---

## Sessão 4: CRUD de produtos em camadas

### O que foi feito
- Entidade `Produto`, `AppDbContext` (só mapeia a tabela existente, sem migrations) e os DTOs
  `ProdutoDto` (saída) e `CriarProdutoDto` (entrada, com `[Required]` e `[MaxLength]`).
- `IProdutoRepository`/`ProdutoRepository`, `IProdutoService`/`ProdutoService` e `ProdutosController`.
- Registro do `AppDbContext`, do repository e do service na injeção de dependência.
- Endpoints: `GET /api/produtos`, `GET /api/produtos/{id}`, `POST`, `PUT` e `DELETE`.

### O que aprendi
- **Camadas:** o Controller só lida com HTTP, o Service converte DTO ↔ entidade e terá as regras, e o
  Repository só fala com o banco.
- **Entidade × DTO:** a entidade espelha a tabela; o DTO é o contrato da API. O DTO de entrada não tem `Id`,
  porque quem gera o Id é o banco.
- **Validação automática:** com `[ApiController]`, um DTO inválido devolve `400` com os erros de cada campo,
  antes de chegar no meu código.
- **Change tracking do EF Core:** ao buscar uma entidade sem `AsNoTracking`, o EF vigia as alterações. No PUT
  basta mudar as propriedades e chamar `SaveChangesAsync`, que ele gera o `UPDATE` só com o que mudou.
- **`SaveChangesAsync` é a transação:** `Adicionar`/`Remover` só marcam a mudança. Tudo vai para o banco junto,
  numa transação, no `SaveChangesAsync`. Isso vai ser a base da regra de movimentação.
- **Status codes:** `201 Created` com o cabeçalho `Location` (`CreatedAtAction`), `204 No Content` no PUT e no
  DELETE, `404` quando o Id não existe.

### Problemas que encontrei

**6. Excluir um produto que tem lotes devolvia 500**
- Sintoma: `DELETE /api/produtos/1` respondeu `500 Internal Server Error`.
- Causa: o produto 1 tem lotes, e a `FOREIGN KEY` de `Lotes.ProdutoId` impede a exclusão. O banco protegeu
  os dados (é a defesa em profundidade funcionando), mas a API não traduziu o erro.
- Correção planejada: quando a entidade `Lote` existir, o service vai conferir se o produto tem lotes antes
  de excluir e responder com uma mensagem clara em vez de `500`.

**7. Id 1001 em vez de 9**
- Sintoma: o primeiro produto criado pela API recebeu o Id 1001.
- Causa: o SQL Server reserva valores de `IDENTITY` em cache (blocos de 1000) e os perde quando o serviço é
  reiniciado sem um desligamento limpo, como acontece com o container. É um comportamento documentado.
- Lição: `IDENTITY` garante valores únicos e crescentes, não sem buracos. Nunca usar o Id como contagem.

**8. Acento quebrado ao testar pelo terminal**
- Sintoma: um POST com "Laticínios" feito com `curl` no Git Bash voltou `400` dizendo que o JSON era inválido.
- Causa: o terminal não enviou o texto em UTF-8. No Swagger funcionou normalmente.
- Solução: escapar o caractere no JSON (`í`) ao testar pelo terminal.

---

## Sessão 5: lotes, movimentações e a regra de estoque

### O que foi feito
- Entidades `Lote` e `Movimentacao`, com os relacionamentos 1:N mapeados no `AppDbContext`, e o enum
  `TipoMovimentacao` (`Entrada`/`Saida`), convertido para `'ENTRADA'`/`'SAIDA'` no banco.
- `POST /api/lotes`: valida validade × fabricação, se o produto existe e se o código é único. A quantidade
  inicial vira uma `ENTRADA` no histórico, gravada junto com o lote.
- `GET /api/lotes/{id}` (com o nome do produto e se está vencido) e `GET /api/lotes/{id}/movimentacoes`.
- Tratamento global de erros: `RegraDeNegocioException` → 400, `NaoEncontradoException` → 404, qualquer outra
  → 500 sem expor detalhes internos, sempre no formato `ProblemDetails`.
- Corrigido o 500 ao excluir produto com lotes: agora responde 400 com mensagem.
- **Escrevi a regra de movimentação** (`MovimentacaoService.RegistrarAsync`): lote inexistente → 404, saída de
  lote vencido → 400, saída maior que o estoque → 400, entrada soma, saída subtrai, e tudo é gravado com um
  único `SaveChangesAsync`.

### O que aprendi
- **Classe × objeto na prática:** `Lote` é a classe; `lote` é o objeto que o repository devolveu. Eu não fiz
  `new Lote()`: quem instancia é o EF Core, que roda o `SELECT` e preenche um objeto com a linha do banco.
  Como o objeto é um `Lote`, ele tem os métodos da classe, como `EstaVencido`.
- **Namespace × import do TypeScript:** no C# o módulo é o namespace, não o arquivo. Um `using` traz todas as
  classes do namespace, e o `public` faz o papel do `export`. O `ImplicitUsings` do `.csproj` importa sozinho
  o básico (`System`, `System.Linq`...).
- **Encapsulamento:** a regra "vencido = validade antes de hoje" fica num método do próprio `Lote`, num lugar só.
- **`DateOnly` × `DateTime`:** o método pedia `DateOnly` e eu passei `DateTime.Today`. O compilador não converte
  sozinho: `DateOnly.FromDateTime(DateTime.Today)`. É a regra de comparar sempre data com data.
- **Nullable e o operador `!`:** `dto.Tipo` é `TipoMovimentacao?`. O `[Required]` garante que vem preenchido,
  mas o compilador não sabe disso; `dto.Tipo!.Value` diz "aqui não é nulo" (igual ao `!` do TypeScript).
- **Teste de mesa:** simulando a regra com números (lote com 120, entrada de 20), descobri que meu código
  subtraía sempre e depois somava na entrada, ou seja, a entrada não mudava nada. Resolvi separando os casos
  num `if`/`else`.
- **Transação pelo change tracking:** não chamo nada para salvar o lote. O EF percebe que a `Quantidade` mudou
  e, no mesmo `SaveChangesAsync`, gera o `INSERT` da movimentação e o `UPDATE` do lote numa transação.
- **Duas camadas de validação:** o formato é validado no DTO (`quantidade: 0` volta 400 antes de chegar ao
  Service); a regra de negócio, que depende do lote no banco, é validada no Service.
- **Ler erro do compilador:** `Arquivo.cs(58,20)` é linha e coluna; `CS0103` é o código do erro. C# diferencia
  maiúsculas de minúsculas (`Datetime` ≠ `DateTime`).
- **Staging area do Git:** ela é uma "foto" do próximo commit e não precisa ser igual ao disco. Usei isso para
  separar em dois commits o esqueleto do service e a regra que escrevi.

### Problemas que resolvi

**9. Rodar só um pedaço da consulta no SSMS**
- Sintoma: ao conferir a consulta de consistência, apareceram `Incorrect syntax near 'FROM'` e
  `The multi-part identifier "l.CodigoLote" could not be bound`.
- Causa: selecionei só o começo da consulta. Sem o `FROM Lotes l`, o apelido `l` não existe.
- Lição: o SQL Server processa o `FROM`/`JOIN` antes do `SELECT`, e é o `FROM` que cria os apelidos.

### Como testei
- No Swagger: saída e entrada no lote 1, saída no lote zerado (400), no lote vencido (400), no lote que vence
  hoje (201, caso de borda), lote inexistente (404) e quantidade zero (400 pela validação do DTO).
- No SSMS: a consulta de consistência voltou vazia, ou seja, o saldo de todos os lotes bate com o histórico.
  Depois rodei o seed para voltar ao estado original.

---

## Sessão 6: README e relatórios com Dapper

### O que foi feito
- README com o problema de negócio, modelo de dados (diagrama Mermaid), regras, endpoints, passo a passo para
  rodar, decisões técnicas e um print do Swagger. Também um `.env.example`.
- `GET /api/relatorios/vencendo?dias=30` e `GET /api/relatorios/estoque-por-categoria`, executando com Dapper as
  consultas 1 e 3 que eu tinha escrito em `database/03-consultas.sql`.
- Fuso horário do container configurado (`TZ: America/Sao_Paulo` no `docker-compose.yml`).

### O que aprendi
- **Dapper é um micro-ORM:** eu escrevo o SQL e ele só executa e transforma cada linha num objeto, casando o nome
  da coluna (ou do alias `AS`) com o nome da propriedade. Não gera SQL, não rastreia mudanças e não tem
  `SaveChanges`. O EF Core faz tudo isso, mas em troca escondo o SQL.
- **Quando usar cada um:** EF Core no CRUD (evita SQL repetitivo, change tracking, transação no `SaveChanges`);
  Dapper em relatórios, com JOIN, GROUP BY e agregações, onde quero controlar a consulta exata.
- **Parâmetros contra SQL Injection:** `new { hoje, dias }` vira `@hoje` e `@dias`. O valor viaja separado do
  texto da consulta, então nunca é interpretado como SQL. Concatenar a entrada do usuário na string é o que abre
  a brecha.
- **Conexão com `using`:** a `SqlConnection` é aberta por consulta e fechada no fim do método. Na prática ela volta
  para um *pool* e é reaproveitada, então abrir e fechar é barato.
- **Validação de query string:** `[FromQuery, Range(0, 365)] int dias = 30` dá valor padrão e devolve 400 se
  vier fora da faixa ou se não for número.

### Problemas que resolvi

**10. O container do SQL Server estava em UTC**
- Sintoma: às 22h do dia 29, o `GETDATE()` do banco já respondia dia 30.
- Causa: containers rodam em UTC por padrão, 3 horas à frente de Brasília. O seed calcula as datas com
  `GETDATE()` e a API usa `DateTime.Today` do computador: das 21h à meia-noite, os dois discordavam sobre que dia
  era hoje. Um seed rodado nesse horário deslocaria todos os cenários em um dia (o lote "que vence hoje" passaria
  a vencer amanhã).
- Solução: `TZ: America/Sao_Paulo` no `docker-compose.yml` e `docker compose up -d` para recriar o container.
  Os dados sobreviveram porque ficam no volume, não no container. Nos relatórios, a data de hoje vai da API como
  parâmetro, então API e banco usam sempre a mesma.

**11. Dapper não converte `DATE` para `DateOnly`**
- Sintoma: o relatório de vencimento deu 500 com `Error parsing column 2 (DataValidade=... - DateTime)`.
- Causa: o driver do SQL Server entrega a coluna `DATE` como `DateTime`. O EF Core 8 converte para `DateOnly`
  sozinho; o Dapper, por ser "micro", não.
- Solução: um *type handler* (`DateOnlyTypeHandler`) que ensina o Dapper a converter nos dois sentidos, ao ler o
  resultado e ao enviar parâmetros, registrado uma vez no `Program.cs`.

### Como testei
- `vencendo` sem parâmetro trouxe exatamente o esperado no comentário da consulta 1 (lotes que vencem hoje, em 7 e
  em 8 dias); com `dias=7` e `dias=0` a lista diminui como esperado.
- `dias=500` e `dias=1;DROP TABLE Lotes` voltam 400.
- `estoque-por-categoria` bateu com a consulta 3, inclusive a categoria sem lotes aparecendo com 0.

---

## Sessão 7: testes unitários e CI

### O que fiz
- Criei o projeto `tests/EstoqueLotes.Tests` com xUnit e Moq e testei a regra de movimentação do
  `MovimentacaoService`: entrada soma, saída subtrai, saída maior que o estoque, saída de lote vencido e lote
  inexistente.
- Configurei o GitHub Actions (`.github/workflows/ci.yml`): a cada push, o projeto é compilado e testado numa
  máquina limpa.

### O que aprendi
- **Mock:** um objeto falso criado a partir de uma interface. Como o Service depende de `ILoteRepository`, e não
  da classe que usa o EF Core, dá para testar a regra sem banco e em milissegundos.
- **Arrange / Act / Assert:** preparar o cenário, executar e conferir o resultado.
- **Testar o que não pode acontecer:** além de esperar a exceção, `Verify(..., Times.Never)` confere que nada foi
  salvo quando a regra barra a operação.
- **Referência:** o mock devolve o mesmo objeto `Lote` que o teste criou, por isso o teste enxerga a alteração
  feita dentro do Service.
- **Um motivo para falhar:** no teste do lote vencido, a saída é menor que o estoque. Assim, a exceção só pode vir
  da regra de vencimento, e não da de estoque insuficiente.
- **CI:** os testes não dependem do banco, então rodam no GitHub sem connection string nem senha.

---

## Sessão 8: front-end em Angular, primeira tela consumindo a API

### O que fiz
- Criei o app Angular na pasta `frontend/` com o Angular CLI (`ng new`), numa branch separada
  (`feat/frontend-angular`).
- Liberei o **CORS** na API para a origem `http://localhost:4200` (`AddCors` + `UseCors` no `Program.cs`).
- Montei o caminho completo de uma tela: `interface Produto` → `ProdutoService` (com `HttpClient`) → componente
  `ProdutosLista` → rota `/produtos`. A tela mostra os produtos do SQL Server, com estados de "carregando" e de erro.

### O que aprendi
- **O front é um segundo programa:** roda no navegador e só conversa com a API por HTTP. A API continua igual.
- **CORS:** o navegador só deixa uma página ler respostas da mesma origem (protocolo + endereço + porta). A API
  precisa autorizar a origem do front. O Swagger não esbarra nisso porque é servido pela própria API.
- **As camadas se repetem no front:** a `interface` faz o papel do DTO; o service busca os dados (como o
  repository); o componente cuida da tela (como o controller); os `providers` do `app.config.ts` são os registros
  da injeção de dependência, como o `builder.Services` do `Program.cs`.
- **Observable é preguiçoso:** a requisição só sai no `subscribe`, parecido com a consulta LINQ que só vai ao banco
  no `ToListAsync()`.
- **Signals:** guardam o estado da tela (lista, carregando, erro); quando o valor muda, a tela se atualiza.
- **Testes do front:** ao trocar a página de exemplo, o teste gerado pelo CLI quebrou porque procurava o texto
  antigo. Mudou a tela, roda `ng test`.

### Como testei
- Antes do CORS, um `fetch` no console do navegador (em `localhost:4200`) foi bloqueado pela política de CORS,
  mesmo com a API respondendo. Depois do CORS, a mesma chamada trouxe a lista.
- `/produtos` lista os produtos do banco; com a API desligada, a tela mostra a mensagem de erro em vez de ficar em
  branco. `ng build` e `ng test` passando.

---

## Sessão 9: CRUD de produtos no front, com rotas e Reactive Forms

### O que fiz
- Rotas `/produtos/novo` e `/produtos/:id/editar`, as duas usando o **mesmo componente de formulário**.
- Formulário com **Reactive Forms**: os campos são obrigatórios e têm limite de tamanho, com as mesmas regras do
  DTO da API.
- Edição: o `:id` da URL chega ao componente como `input()` (com `withComponentInputBinding()`); o formulário
  carrega o produto e escolhe entre `PUT` e `POST`.
- Exclusão na lista, com confirmação. Quando a API recusa, a tela mostra a mensagem do `ProblemDetails`.

### O que aprendi
- **`import` × `imports`:** o `import` no topo traz código para o arquivo TypeScript; o `imports: []` do
  `@Component` diz o que o **template** pode usar. Sem `RouterLink` no `imports`, o link aparece mas não navega, e
  nenhum erro é mostrado.
- **`invalid` e `touched`:** `invalid` diz se o campo quebra algum validador (`required`, `maxLength`); `touched` diz
  se o usuário já passou por ele. A mensagem só aparece quando os dois são verdadeiros, para a tela não abrir cheia
  de erros. Quem impede o envio é a checagem do `form.invalid` no `salvar()`.
- **Validação dos dois lados:** a do front é para o usuário (resposta imediata, sem viagem à API); a da API é a que
  protege os dados, porque qualquer um pode chamar a API sem passar pela tela.
- **O caminho de um "Salvar":** formulário válido → service faz o `POST` → a API passa pelos middlewares, roteia
  para o controller, valida o DTO, grava → `201` → o front volta para a lista, que busca os dados de novo.
- **Parâmetro de rota no front ≈ no controller:** o `:id` da rota vira `input()` como o `{id}` do `[HttpGet]` vira
  o parâmetro `int id`.

### Como testei
- Cadastro com campos vazios: as mensagens aparecem e nada é enviado. Cadastro preenchido: o produto aparece na
  lista.
- Edição: os campos vêm preenchidos, a alteração aparece na lista.
- Exclusão do produto recém-criado: ele some da lista. Cancelar a confirmação não exclui nada.
- `ng build` e `ng test` passando.

---

## Sessão 10: lotes e movimentações no front, e o fechamento do front-end

### O que fiz
- Backend: `GET /api/lotes` (lista com o nome do produto, ordenada pela validade) e a quantidade de lotes no
  `ProdutoDto`, cada um com teste unitário.
- Tela `/lotes`: lotes vencidos em vermelho, os que vencem em até 30 dias em amarelo e um resumo no topo.
- Tela `/lotes/:id`: dados do lote, histórico e formulário de entrada e saída.
- Cadastro de lote (`/lotes/novo`), com atalho a partir de cada produto.
- Na lista de produtos, a coluna de lotes e o botão de excluir desabilitado para produto com lotes.
- CI do front (build e testes) e README com a seção do front.

### O que aprendi
- **Produto, lote e movimentação são níveis diferentes:** produto é catálogo (não tem quantidade), lote é o
  estoque físico (quantidade e validade) e movimentação é o evento de entrada ou saída. Testando a tela, percebi
  que sem o cadastro de lote o fluxo não fechava: dava para criar produto, mas não dar entrada nele.
- **Onde buscar um dado é uma decisão de projeto:** para mostrar se um produto tem lotes, o front poderia baixar
  todos os lotes e contar, mas isso cresce com o banco. A API contando com um `GROUP BY` devolve só um número
  por produto. Contar produto por produto seria o problema N+1 (uma consulta para a lista e mais uma por item).
- **Atualizar a tela localmente ou buscar de novo:** ao excluir, o resultado é previsível (o item some), então o
  front tira o item da lista com `filter`. Depois de uma movimentação, quem calcula o novo saldo é a API, então a
  tela busca o lote de novo, em vez de repetir a regra no front.
- **`AsNoTracking`:** o EF Core guarda uma cópia de cada objeto que carrega para descobrir o que mudou no
  `SaveChanges`. Em consultas só de leitura, essa cópia é desperdício, e o `AsNoTracking` a desliga.
- **Datas no front:** a data `"2026-12-31"` é lida como meia-noite UTC; formatada no fuso do Brasil, apareceria
  como o dia anterior. Por isso o pipe `date` usa `'UTC'` para as datas sem hora.
- **Concorrência:** a checagem de vencido não sofre com requisições simultâneas (as duas veem a mesma data), mas
  o saldo sofre: duas saídas lidas ao mesmo tempo podem passar na mesma validação (*lost update*). É o próximo
  passo do projeto.

### Como testei
- Pela tela, cada regra de negócio: validade antes da fabricação, código de lote repetido, saída de lote vencido,
  saída maior que o estoque (todas com a mensagem da API) e entrada somando no saldo e no histórico.
- `dotnet test` (7 testes), `ng build` e `ng test`.

---

## Sessão 11: correção de concorrência nas movimentações (lost update)

### O que fiz
- Reproduzi o problema com um script que dispara 20 saídas de 10 ao mesmo tempo num lote com 50: todas as 20
  foram aceitas e o saldo terminou em 20, sem bater com o histórico.
- Rodei à mão o `UPDATE` condicional no banco para ver o `1 row affected` virar `0 rows affected` quando o saldo
  acaba.
- Troquei o cálculo do saldo em memória por um `UPDATE` atômico (`ExecuteUpdateAsync`) na saída e na entrada,
  com a movimentação e o saldo numa transação explícita.
- Criei testes de integração com Testcontainers e `WebApplicationFactory`. Eles falham com a regra antiga e
  passam com a nova.

### O que aprendi
- **Lost update:** o problema não estava no `if` de estoque, e sim na janela entre ler e gravar. Cada requisição
  conferia um saldo que já estava desatualizado quando ela gravava. O EF gravava `SET Quantidade = 40` (um valor
  pronto); agora o banco recebe `SET Quantidade = Quantidade - 10` e faz a conta sobre o valor atual.
- **Linhas afetadas:** o banco informa quantas linhas o `UPDATE` alterou. Com a condição de saldo no `WHERE`,
  0 linhas significa "não havia saldo", e a API transforma isso em `400`.
- **Atomicidade × transação:** o `UPDATE` atômico resolve a corrida; a transação garante que o saldo e o
  histórico mudem juntos (ou nenhum dos dois). São problemas diferentes.
- **Change tracker × atualização direta:** o EF "vigia" os objetos carregados e grava o que mudou no
  `SaveChanges`, o que incentiva o padrão ler-alterar-gravar. O `ExecuteUpdateAsync` (EF Core 7+) manda o
  `UPDATE` direto, sem carregar nem vigiar o objeto.
- **Lock no C# não basta:** um `lock` só protege dentro de um processo. Com duas instâncias da API, cada uma tem o
  seu, e a corrida volta. A proteção tem que ficar onde o dado mora: no banco.
- **Teste unitário × integração:** o unitário testa a regra isolada, com mocks, e por isso nunca veria a
  corrida. O de integração usa o banco de verdade e pegou o bug: com a regra antiga, 20 saídas aceitas em vez de
  5, e 60 em vez de 140 em 10 entradas simultâneas.

### Como testei
- Script de concorrência antes (20 aceitas) e depois da correção (5 aceitas, 15 recusadas, saldo 0).
- `dotnet test`: 8 unitários e 2 de integração. Rodei os de integração também contra a regra antiga, para
  conferir que eles falham.

---

## Próximas sessões

(Novas sessões são registradas aqui.)
