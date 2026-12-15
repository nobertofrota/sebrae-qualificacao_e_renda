# Dashboard + Qualificação e Renda — Sebrae/CE

Painel institucional e analítico 2024–2026, inspirado em [sebrae-premiacao](https://github.com/nobertofrota/sebrae-premiacao). Quatro abas: Visão geral, Todos, Seminários de Sensibilização e Trilhas Quero Empreender.

## Executar localmente

Requisitos: Node.js 18+ e Python 3.9+; sem dependências npm ou pip.

1. Extraia o pacote de fontes privado na raiz do repositório (ou copie as cinco planilhas com os nomes abaixo para `data/raw/`).
2. Execute `npm run import -- --baseline` para conciliar a versão inicial.
3. Execute `npm test` e `npm start`.
4. Acesse http://localhost:3000.

```
data/raw/
  03.01  2024 PARA SISTEMA NOBERTO.xlsx
  consolidado 25 e 26.xlsx
  escritorios regionais.xlsx
  SEMINARIOS_RESUMOS_COM_2024.xlsx
  TRILHAS_RESUMOS_COM_2024.xlsx
```

As fontes brutas são ignoradas pelo Git. A base normalizada aprovada para publicação pode ser versionada em data/normalized/dataset.json e carregada sem as planilhas. Sem essa base, a aba institucional permanece disponível, e as análises informam a ausência dos dados. Não há dados fictícios em produção.

## Fonte e regras

- 2024: data registrada e contagem de inscritos para seminários; 2025/26: ano e mês declarados, mantendo a data/intervalo original.
- Registros individuais são a fonte analítica. Resumos municipais/regionais são controles, nunca somados novamente.
- Versão inicial: 773 seminários (14.435 participações), 741 trilhas (13.566), 170 municípios atendidos de 184, 12 regionais.
- Importação rejeita identificadores duplicados, municípios desconhecidos, valores inválidos e divergências dos resumos. A versão validada anterior permanece ativa. A flag `--baseline` é um teste de aceitação desta versão, não bloqueia futuras atualizações.
- Normalização conservadora de UGs e cozinhas: acentos, caixa e espaços. Não inferimos equivalência de organizações por semelhança. Cozinhas compostas são separadas apenas por ponto e vírgula explícito; os demais nomes são preservados.
- Uma ação é contada uma vez no total, mesmo se houver várias cozinhas. Agrupamentos por cozinha podem se sobrepor. Não há conversão individual nem pessoas únicas.
- O ano/mês declarado tem prioridade sobre datas conflitantes, registradas em auditoria. Linhas de continuação de texto não geram ações.
- Metas e metodologia: `data/institutional.json`; a carga horária total de cada trilha é de 16 horas, conforme confirmação institucional.
- Mapa: malha municipal e cadastro IBGE. O servidor consulta o IBGE quando necessário; para uso offline, coloque `ceara.geojson` e `ibge-municipios.json` em data/raw. O ranking/lista territorial funciona mesmo sem malha.

## Atualização, segurança e exportações

Substitua o conjunto de cinco planilhas atualizado; a API verifica mudanças e tenta reimportar. Se a conciliação falhar, mantém a última base válida. Consulte `data/audit/last-import.json` e o indicador de qualidade. Para evitar leituras intermediárias, substitua os arquivos em conjunto e execute `npm run import`.

O servidor inicia em 127.0.0.1. Para publicar em rede, defina HOST=0.0.0.0, DASHBOARD_USER e DASHBOARD_PASSWORD e utilize HTTPS no proxy reverso. Não publique planilhas brutas ou informações pessoais ou sigilosas. A base normalizada só deve ser versionada após aprovação para divulgação. A autenticação básica protege também os endpoints de detalhe, auditoria e exportação. Adote controle institucional de acesso antes da publicação.

CSV e Excel (.xlsx) são gerados no servidor. PDF: relatório HTML de impressão, com opção de salvar como PDF no navegador. Exportações respeitam filtros, agrupamento, pesquisa e ordenação (todas as páginas).

## API

`/api/overview`, `/api/status`, `/api/dashboard`, `/api/filters`, `/api/regions`, `/api/municipalities`, `/api/profile`, `/api/actions`, `/api/table`, `/api/compare`, `/api/export`, `/api/data-quality`, `/api/map`.

Exemplo: `/api/dashboard?type=trilha&year=2025&region=metropolitano`. Filtros repetidos usam parâmetros repetidos (year, month, region, city, ug, kitchen); intervalos usam from/to YYYY-MM. Tipo all, seminario ou trilha.

## Testes

`npm test` verifica agregações, filtros combinados, intervalo, cobertura, continuidade e conciliação de tabela; quando o dataset inicial existe, verifica os totais reais. `npm run check` valida sintaxe JS. `npm run import -- --baseline` verifica a matriz e ambos os resumos por município e regional.

Identidade visual e header adaptados do dashboard Prêmio Sebrae.

### Escala do mapa

Cobertura é binária. Ações e participações usam até cinco classes por quantis dos municípios com valores positivos no recorte; empates não são divididos. A legenda informa limites numéricos e quantidade de municípios em cada classe. A cor cinza significa ausência de ações no recorte; zero participações com ação é uma categoria própria. As faixas mudam com os filtros, portanto não representam uma escala absoluta comparável entre recortes. A malha é confrontada com os 184 IDs municipais antes da renderização; em caso de divergência, a lista territorial permanece disponível.

### Filtros e mapa

Os filtros usam o componente MultiSelect compartilhado, com pesquisa sem acentos, checkboxes e aplicação em lote. O mapa mostra tooltip com dados do município no recorte, inclusive zero para municípios sem ações. Erros de fórmulas Excel em campos textuais opcionais são tratados como ausentes, com célula e valor registrados na auditoria. A ação e sua contagem são preservadas. Após atualizar o código, execute `npm run import -- --baseline` para regenerar a base local e reinicie o servidor.

A cobertura acumulada apresenta municípios distintos, percentual sobre os 184 municípios do Ceará, novos municípios no último ano do recorte, maior expansão mensal e marco de 50%. A primeira ocorrência é relativa aos filtros selecionados, não à primeira ação histórica.

A seção de metas apresenta o realizado, a meta, o percentual real e a diferença em unidades originais. As barras têm limite visual de 100%, sem limitar o percentual ou o excedente. O status diferencia superação, cumprimento exato e cumprimento parcial; os limiares visuais de 95% e 80% não são avaliações do cronograma.


## Deploy na Vercel com base versionada

O arquivo `data/normalized/dataset.json` deve acompanhar o código no Git. É o único arquivo de dados necessário para o painel; não é preciso criar Blob, banco, variáveis de ambiente ou executar Python no deploy. O servidor valida o JSON e o carrega no início da instância. A publicação é feita com os dados aprovados para divulgação; não inclua informações pessoais ou sigilosas. A autenticação via DASHBOARD_PASSWORD permanece opcional na Vercel.

Para publicar ou atualizar os dados, execute no computador com as fontes originais:

```bash
npm run import -- --baseline
git add data/normalized/dataset.json
git commit -m "data: versionar base consolidada"
git push origin main
```

A flag --baseline é para a versão inicial de 2024–2026; para uma atualização de quantitativos, execute a importação sem ela, usando as fontes e os resumos correspondentes. As planilhas brutas continuam ignoradas pelo Git. Após o push, a Vercel recebe a nova versão da base pelo deploy automático. O endpoint /api/status deve retornar ready: true. Excel, CSV e impressão funcionam com Node.js.

### Artes institucionais

As imagens originais do projeto e dos parceiros estão versionadas em `public/assets/institutional/`, independentes da pasta privada e das planilhas. O teste de integração verifica a entrega das duas imagens via HTTP no modo Vercel. Não é necessário copiar imagens manualmente.

## Relação consolidada de ações

As três abas analíticas têm uma tabela independente, sem paginação, com cabeçalho fixo, rolagem interna, tela cheia, pesquisa, ordenação de todas as colunas e seleção de colunas persistida por aba. O endpoint /api/consolidated retorna todos os registros do recorte e os totais após a pesquisa. /api/consolidated/export exporta o mesmo recorte, ordem e colunas escolhidas, em CSV, XLSX ou HTML de impressão (salvar como PDF). A geração de Excel de ambas as tabelas agora é nativa em Node.js, sem Python no deploy; Python continua necessário apenas para importar as planilhas de origem localmente.

## Normalização das cozinhas

A base publicada preserva nomes originais, ações e participações. Na inicialização do servidor, a dimensão de cozinha é reconciliada por município e nome normalizado (acentos, caixa, espaços, pontuação editorial), com aliases revisados para grafias equivalentes. O mesmo catálogo é usado no ranking, filtros, perfis, continuidade e agrupamentos. Nomes compostos com barra são preservados sem rateio de participantes; a quantidade é de entidades ou agrupamentos identificados, não de cozinhas individuais certificadas. As relações consolidadas e suas exportações usam o nome canônico da cozinha; a base original mantém o texto da fonte, e locais de realização, endereços e UGs não são substituídos por identidades de cozinha. No ranking de cozinhas, registros sem identificação são excluídos; empates em ações são resolvidos por participações e vice-versa. A auditoria informa os quantitativos antes e depois da normalização.

A revisão v2 amplia o catálogo de equivalências para siglas e nomes operacionais (COMPASA, CONVIDA, etc.), incluindo aliases revisados por município e contexto de endereço. Cozinhas com nomes semelhantes e evidência conflitante ou agrupamentos com múltiplas entidades não são fundidas automaticamente.

## Auditoria de cozinhas v3

Cadastro canônico em data/kitchens/registry.json; decisões e exceções com evidências em decisions.json; relatório de pares em audit.json. A base original permanece intocada. As quatro equivalências aprovadas pelo responsável estão registradas. A resolução é executada a cada carregamento (inclusive após importação) e não consolida candidatos médios ou baixos. Novos nomes sem correspondência única ficam provisórios. Para simular uma atualização, execute npm run audit:kitchens; para persistir os vínculos revisados, execute npm run audit:kitchens -- --write-registry e versione os arquivos atualizados após revisar as pendências. O comando cria backup local do cadastro. O endpoint /api/kitchen-audit e os três arquivos Excel acessíveis em Qualidade dos dados permitem revisar nomes originais, identidades, históricos e correspondências. Os IDs são persistidos no cadastro; alterações de nome devem manter o ID, não recriá-lo. Não se trata de certificação oficial de cozinhas individuais. Backup anterior: branch backup/pre-auditoria-cozinhas-20261215.

## Intenção Empreendedora

Última aba do painel, independente da base de ações. Dados agregados transcritos do relatório de pesquisa de dezembro de 2026 (Nacional Dados, 102 entrevistados), em `data/entrepreneurial-intention.json`. O endpoint `/api/entrepreneurial-intention` disponibiliza as distribuições publicadas; a aba apresenta indicadores, gráficos, tabela integral, CSV e impressão. Não há extrapolação para a população do projeto nem reconstrução de microdados.
