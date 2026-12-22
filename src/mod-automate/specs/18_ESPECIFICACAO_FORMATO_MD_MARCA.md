<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/specs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md
- Hash: 89ff8497ddd7040f03e1358b57a57747
- Sign: ba3b4c0bfa30600293d1897bab213fb70fafc736f2e8a223c6f02c7c67306230
- ============================================================================ -->

# ESPECIFICACAO EXAUSTIVA DO FORMATO MARKDOWN (`.md`) - LINGUAGEM MARCA

> **FICHA DE TABELA DOCUMENTAL (`TB-18`)**
> - **Arquivo:** `docs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md` | **Categoria:** `Especificacao de Formato de Intercambio (.md)`
> - **Compilador / Serializador Oficial:** `JusGovAutomateParserMd` em `src/mod-automate/automate-parser-md.js` (`compilarMarkdownParaDados` / `serializarDadosParaMarkdown`).
> - **Finalidade:** Documentar linha por linha, cabecalho por cabecalho e coluna por coluna o contrato exato do formato **Markdown Estruturado (Literate RPA)** para que qualquer arquivo `.md` criado por humanos ou IAs seja **importado e exportado sem perda de dados (round-trip 100% fiel)** no Studio do JusGovBR.
> - **Referencias Irmas:** Linguagem Marca (`docs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md`, `TB-17`) e Formato JSON (`docs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md`, `TB-19`).

> **Sintaxe Oficial Marca v2.3 (`ADR-218`..`ADR-223` / `v26.1218.186-beta`):** Blocos ```` ```marca ```` adotam a sintaxe canônica **Algoritmo Condensado + Pascal (`BEGIN ... END`) + Parâmetros C++ + Multi-Parâmetros Automáticos** (`EXPR` em atribuições, instruções 100% em inglês MAIÚSCULO, zero `{ }`, zero `;` final, zero `await`, `FOR` estilo C++, `GUARD`/`UNLESS`/`UNTIL`/`REPEAT`/`ASSERT`/`SWAP`/`DEFER`, Destructuring, Comprehension, Lambdas, Spread, `MATCH` ranges/guards/wildcard, interpolação `$"..."`/`...${...}`, comparações encadeadas `0 < x <= 100`, `IF..THEN..ELSE` inline, `1_000_000` e durações `500ms`/`2s`/`1.5m`/`1h`). No Studio, o Switch Visual `PT-BR ⇄ EN-US` traduz apenas a exibição, mantendo `.md` e execução 100% em inglês (`en_US`).
---

## 1. REGRAS DE ARQUIVO, CODIFICACAO E CARREGAMENTO EM `pacotes/`

1. **Codificacao Obrigatoria:** UTF-8 nativo **sem BOM** (`\uFEFF` e tolerado na importacao manual, mas deve ser evitado).
2. **Quebras de Linha:** `\n` (LF) ou `\r\n` (CRLF) sao normalizadas internamente para `\n`.
3. **Carregamento Automatico da Pasta `src/mod-automate/pacotes/`:**
   - O Studio carrega **exclusivamente** arquivos terminados em `.md` ou `.json` puros presentes em `src/mod-automate/pacotes/` em carga sequencial **`1.md, 2.md, 3.md...`** e **`1.json, 2.json, 3.json...`** (parando imediatamente no primeiro numero inexistente, sem `index.json`, via `OBTER_PACOTES_MODULO`).
   - Arquivos com extensoes auxiliares (`.md.old`, `.md.mod`, `.json.old`, `.json.mod`) sao estritamente ignorados.
   - Se a pasta estiver vazia, nenhum contexto legado e carregado.
   - Se dois ou mais pacotes definirem contextos com o mesmo `nome`, o carregador sufixa automaticamente ` (1)`, ` (2)`, etc. e deduplica `id` (`_1`, `_2`) caso haja colisao.

---

## 2. ENVELOPE OPCIONAL DE HASH DE INTEGRIDADE

Na **exportacao** pelo Studio (`exportarJson`), o arquivo `.md` recebe automaticamente um bloco de comentario no topo:

```text
/* ============================================================================
 * Addon: JusGovBR
 * Escopo: contexto_unico
 * Data: 02/12/2026 21:45:00
 * Hash: b7fce3d6a8f8e7131ef9040aaa66f777
 * ============================================================================ */
```

### Regras na Importacao (`_validarEExtrairCabecalhoHash`)
- **Sem cabecalho de Hash (ex.: arquivo escrito por humano ou IA):** Aceito normalmente (`temHash: false`). **Recomendado omitir a linha `Hash:` ao gerar `.md` externamente**, pois qualquer 1 byte diferente invalida o hash.
- **Com linha `Hash:` presente:** O importador remove a linha `Hash:` do cabecalho, normaliza quebras de linha para `\n` e calcula o hash FNV-1a duplo 64+64 bits (32 digitos hexadecimais). Se divergir, a importacao e rejeitada como corrompida/adulterada.
- **Valores de `Escopo`:** `contexto_unico` ou `backup_todos`.

---

## 3. REGRAS DE ESCAPE DE TABELAS MARKDOWN

O parser divide celulas de tabela Markdown por `|` respeitando escapes:
- Pipe literal dentro de seletor CSS/XPath ou Regex **deve** ser escapado como `\|` (o parser executa `desescaparCelulaMd` ao ler).
- Celula vazia ou valor ausente em colunas opcionais deve ser escrita como `-`.
- Toda tabela exige **exatamente**:
  1. Linha de cabecalho: `| Col1 | Col2 | ... |`
  2. Linha separadora: `| :--- | :--- | ... |`
  3. Zero ou mais linhas de dados iniciadas por `|`.
- Uma linha em branco (ou qualquer linha que nao comece com `|`) encerra e dispara o processamento da tabela pendente.

### Conversao Automatica de Valores (`converterValorTipado`)
| Coluna `Tipo` | Comportamento |
| :--- | :--- |
| `boolean` | `"true"` -> `true`, demais -> `false` |
| `number` | Converte para `Number` (troca `,` por `.`) |
| `json` | `JSON.parse(...)` (arrays ou objetos) |
| `string` (padrao) | Texto bruto (`-` vira `""`) |

---

## 4. ANATOMIA COMPLETA DAS SECOES DO ARQUIVO `.md`

A ordem abaixo e a ordem canonica emitida por `serializarDadosParaMarkdown` e 100% reconhecida por `compilarMarkdownParaDados`.

### 4.1 Secao Global (Opcional, antes de `# Contexto:`)

#### `## Globais Compartilhadas`
Declara `dados.variaveisGlobaisPreDefinidas[]` (variaveis multi-contexto com semaforo no Service Worker).

| Coluna (Indice) | Nome Canonico | Obrigatoria | Descricao / Padrao |
| :---: | :--- | :---: | :--- |
| `0` | `Nome` | Sim | Nome unico da global (ex.: `g_CNJ_Ativo`) |
| `1` | `Tipo` | Nao | `string` (padrao), `number`, `boolean`, `json` |
| `2` | `Valor Inicial` | Nao | Valor padrao (`-` para vazio) |
| `3` | `Semaforo` | Nao | `rwlock` (padrao), `rwlock_intent`, `mutex` |
| `4` | `Permissoes` | Nao | Inteiro `>= 1` (`maxPermissoes`, padrao `1`) |
| `5` | `Descricao` | Nao | Texto descritivo |

---

### 4.2 Declaracao de Contexto (`H1`)

```markdown
# Contexto: <id> - <nome>
```
*(Aceita tambem `# Classe: <id> - <nome>`. Se nao houver ` - `, `nome` assume o valor de `id`.)*

Logo abaixo do `# Contexto:` (antes de qualquer `## `), declare os metadados em lista `- chave: valor`:

| Chave | Valores Aceitos | Padrao | Observacao |
| :--- | :--- | :--- | :--- |
| `canal` | `beta` \| `estavel` | `beta` | Canal do modulo |
| `habilitado` | `true` \| `false` | `true` | Contexto ativo no runtime |
| `urlsBase` | URLs separadas por ` \| ` | `[]` | Ex.: `https://pje1g.trf1.jus.br/ \| https://pje1gbeta.trf1.jus.br/` |
| `escopoExecucao` | `global_browser` \| `guia_mestre` | `global_browser` | Escopo de atuacao nas abas |
| `permitirExecucoesParalelas` | `true` \| `false` | `false` | Permite multiplas instancias paralelas do mesmo contexto |
| `modoPartida` | `manual_guia` \| `auto_url` | `manual_guia` | Disparo manual ou automatico por URL |
| `dominiosAutoAtivacao` | Padroes separados por ` \| ` | `[]` | Ex.: `https://pje1g.trf1.jus.br/*` |
| `configuracaoInicial` | String (ID de tela/config) | `""` | Opcional |

---

### 4.3 Variaveis do Contexto (`H2`)

#### A) `## Propriedades e Estado Inicial`
*(Aliases aceitos no H2: qualquer titulo contendo `estado inicial`, `variaveis padrao` ou `propriedades`.)*
Popula `ctx.estadoInicial.variaveis` e `dados.variaveisPadrao`.

| Indice | Coluna | Exemplo |
| :---: | :--- | :--- |
| `0` | `Variavel` | `Var_ProcessoAtual` |
| `1` | `Tipo` | `string` \| `number` \| `boolean` \| `json` |
| `2` | `Valor Inicial` | `-` ou `0` ou `false` ou `["A","B"]` |

#### B) `## Variaveis Internas com Semaforo`
*(Aliases aceitos: contendo `variaveis internas` ou `semaforo`.)*
Popula `ctx.variaveisInternasSemaforo[]`.

| Indice | Coluna | Padrao / Exemplo |
| :---: | :--- | :--- |
| `0` | `Nome` | `s_LockMovimento` |
| `1` | `Tipo` | `string` \| `boolean` \| `number` |
| `2` | `Semaforo` | `rwlock` \| `rwlock_intent` \| `mutex` |
| `3` | `Permissoes` | `1` |
| `4` | `EsperaSeg` | `1` (`-1` = esperar indefinidamente) |
| `5` | `Descricao` | Texto livre |

#### C) `## Vinculos de Variaveis DOM`
*(Aliases aceitos: contendo `vinculos de variaveis` ou `variaveis vinculadas`.)*
Popula `ctx.variaveisVinculadasDom[]`.

| Indice | Coluna | Padrao / Exemplo |
| :---: | :--- | :--- |
| `0` | `Variavel` | `Var_CNJ_Tela` |
| `1` | `Objeto` | `Obj_TituloProcesso` (ou `__page__`) |
| `2` | `Indice` | `-` ou `1` ou `last` |
| `3` | `Propriedade` | `text`, `Text`, `Own Text`, `value`, `number`, `hasnumber`, `exists`, `count`, `pagetitle`, `href`, `title`, etc. |
| `4` | `Eventos` | `auto` ou lista separada por virgula (`change,input,mutate`) |
| `5` | `AoMudarRotina` | `-` ou UID de comando (ex.: `Cmd_AoMudarCNJ`) |
| `6` | `Regex` | `-` ou padrao regex (escapar `|` como `\|`) |

#### D) `## Globais Associadas por Apelido`
*(Aliases aceitos: contendo `apelido`.)*
Popula `ctx.variaveisGlobaisAssociadas[]`.

| Indice | Coluna | Exemplo |
| :---: | :--- | :--- |
| `0` | `Apelido Local` | `g_CNJ` |
| `1` | `Global Origem` | `g_CNJ_Ativo` |

---

### 4.4 Telas e Dialogos Compactos (`H2` + `H3`)

```markdown
## Telas e Dialogos Compactos

### Tela: Tela_ConfigInicial - Configuracao da Rotina
- compacta: true
- botoes: OK | Cancelar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| Var_Modo | select | Modo de Execucao | Sequencial, Lote | Geral |
| Var_AbrirAutos | checkbox | Abrir Autos Automaticamente | - | Geral |
```
- `### Tela: <id> - <titulo>` cria `ctx.telasDialogo[id]`.
- Metadados opcionais: `- titulo:`, `- compacta: true|false`, `- botoes: Botao1 | Botao2`.
- Colunas da tabela: `0: Variavel`, `1: Tipo` (`text`, `number`, `checkbox`, `select`, `date`, `textarea`), `2: Rotulo`, `3: Opcoes` (separadas por `,` ou `-`), `4: Grupo` (ou `-`).

---

### 4.5 Subtelas, Subframes, Regioes e Estados (`H2` + `H3`)

#### A) `## Subtelas, Subframes & Estados`
*(Qualquer H2 contendo `subtelas`.)* Popula `ctx.subtelas[]`.

| Indice | Coluna | Padrao / Exemplo |
| :---: | :--- | :--- |
| `0` | `ID` | `Win_Painel-Interno` |
| `1` | `Tipo` | `janela` \| `iframe` |
| `2` | `Pai` | `-` ou `Win_Painel-Interno` (`paiSubtelaId`) |
| `3` | `Nome` | `Painel Interno` |
| `4` | `Rotas` | Rotas separadas por `,` (ex.: `./pje/ng2/dev.seam#/painel-usuario-interno`) |
| `5` | `Excluir Rotas` | `-` ou rotas separadas por `,` |

#### B) `### Estados Declarativos das Subtelas`
*(H3 contendo `estados declarativos`.)* Anexa a `st.estadosSubtela[]`.

| Indice | Coluna | Exemplo |
| :---: | :--- | :--- |
| `0` | `Subtela` | `Win_Painel-Interno` |
| `1` | `ID Estado` | `Est_CNJ` |
| `2` | `Variavel` | `Var_CNJ` |
| `3` | `Fonte` | `objeto_dom` \| `url` \| `titulo` |
| `4` | `Objeto` | `Obj_Titulo` ou `-` |
| `5` | `Regex` | `(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})` ou `-` |
| `6` | `Grupo` | `1` |

#### C) `### Subframes & Regioes`
*(H3 contendo `subframes` ou `regioes`.)* Anexa a `st.subframesRegioes[]`.

| Indice | Coluna | Exemplo |
| :---: | :--- | :--- |
| `0` | `Subtela` | `Win_Painel-Interno` |
| `1` | `ID Regiao` | `Reg_FrameTarefa` |
| `2` | `Tipo` | `iframe` \| `div` |
| `3` | `Nome` | `Frame da Tarefa` |
| `4` | `Seletor` | `iframe#ngFrame >> iframe#frame-tarefa` |

---

### 4.6 Repositorio de Objetos DOM (`## Objetos DOM`)

Popula `ctx.repositorioObjetos[id]`. **Multiplas linhas com o mesmo `ID`** adicionam seletores de fallback em ordem de prioridade (1a linha = 1a prioridade).

| Indice | Coluna | Obrigatoria | Descricao / Padrao |
| :---: | :--- | :---: | :--- |
| `0` | `ID` | Sim | UID do objeto (ex.: `Obj_Autos`) |
| `1` | `Subtela` | Sim | ID da subtela ou raiz |
| `2` | `Tipo` | Sim | `CSS` ou `XPATH` |
| `3` | `Seletor` | Sim | Expressao CSS ou XPath (escapar `|` como `\|`) |
| `4` | `Descricao` | Nao | Descricao legivel (padrao = `ID`) |
| `5` | `Cardinalidade` | Nao | `unico` (padrao), `lista` (opcional na tabela) |
| `6` | `IndicePadrao` | Nao | `-`, `1`, `last` (opcional na tabela) |

---

### 4.7 Tabelas de Dados Dinamicas (`## Tabela: <idMatriz>`)

Permite embutir qualquer matriz/tabela consultavel via `table.<idMatriz>.lookup(...)`:

```markdown
## Tabela: tabelaMenuMovimentos
| Tarefa_Cadastrada | Movimento_Selecionado | VisualizarAutos | Historico |
| :--- | :--- | :--- | :--- |
| Minutar Despacho | Encaminhar Assinatura | true | true |
```
- Todas as colunas sao preservadas dinamicamente em `ctx.matrizes[idMatriz]` e `ctx[idMatriz]`.
- Celulas com `-` viram `""`; `"true"`/`"false"` viram booleanos; numeros viram `Number`.

---

### 4.8 Comandos / Metodos (`H2` + Metadados + Bloco ```` ```marca ````)

Cabecalho aceito pelo regex do compilador:
```markdown
## Metodo Primario: <id> - <nome>
## Metodo Interno: <id> - <nome>
```
*(Aliases aceitos: `Rotina` ou `Metodo`; modificadores `Primario`/`Primaria`/`Publico`/`Publica` -> `tipoRotina: "primaria"`, e `Interno`/`Interna`/`Privado`/`Privada` -> `tipoRotina: "interna"`.)*

#### Metadados suportados logo abaixo do `H2` (formato `- chave: valor`)
| Chave | Descricao |
| :--- | :--- |
| `subtela` | ID da subtela alvo |
| `gatilho` | `manual`, `ao_abrir_pagina`, `ao_carregar_frame`, `ao_carregar_parte`, `ao_existir_objeto`, `ao_ocultar_objeto`, `ao_evento_objeto`, `ao_mudar_titulo`, `ao_mutar_dom`, `ao_selecionar_processo`, `ao_carregar_frame_tarefa`, `ciclo_continuo` |
| `ativo` | `true` \| `false` |
| `concorrencia` | `sequencial` \| `paralela` |
| `rotas` (ou `urlsAlvo`) | Rotas separadas por ` \| ` (se omitido, herda da `subtela` ou de `urlsBase`) |
| `descricao` | Descricao detalhada |
| `executarUmaVezPor` | Expressao de chave unica (ex.: `${Var_CNJ}`) |
| `quandoTarefa` / `quandoMovimento` | Filtros declarativos de ativacao |
| `quandoObjetoExiste` / `quandoObjetoAusente` | Condicoes de objeto no DOM |
| `quandoObjetoNumero` / `quandoObjetoEvento` | Condicao numerica ou evento de objeto |
| `quandoTextoPagina` / `quandoNaoTextoPagina` | Filtro de texto na pagina |
| `quandoTituloPagina` / `quandoFrame` | Filtro de titulo ou iframe |

#### Corpo de Codigo (```` ```marca ```` - Marca v2.3)
- **Fence canonico obrigatorio:** ```` ```marca ```` (estilos CSS usam ```` ```css ```` sob `## Estilos CSS`).
- **Sintaxe canonica v2.3:** instrucoes 100% em ingles MAIUSCULO, `EXPR` em atribuicoes, `BEGIN ... END` em blocos com multiplas linhas (opcional em linha unica; aceito tambem no fim da linha do cabecalho), `FOR` estilo C++ e multi-parametros automaticos em comandos basicos (`LET`, `EXPR`, `RETURN`, `SWAP`, `UNSET`, `DELETE`, `G.GET`, `G.SET`, `LOCK`, `UNLOCK`, `WAIT`, `CLICK`, `FILL`, `READ`, `CALL`, `PRINT`, `STATUS`, `STOP`, `ASSERT`), sem `{ }`, sem `;` final e sem `await`.
- Caso um passo especial nao tenha sintaxe abreviada dedicada no serializador, emite `<ACAO_MAIUSCULA> <JSON_DO_PASSO>` com round-trip fiel.

---

## 5. EXEMPLO COMPLETO DE ARQUIVO `.md` PRONTO PARA IMPORTACAO

```markdown
## Globais Compartilhadas
| Nome | Tipo | Valor Inicial | Semaforo | Permissoes | Descricao |
| :--- | :--- | :--- | :--- | :--- | :--- |
| g_UltimoProcesso | string | - | rwlock | 1 | Ultimo CNJ tratado entre contextos |

# Contexto: portal_exemplo - Portal Web Exemplo

- canal: beta
- habilitado: true
- urlsBase: https://sistema.exemplo.gov.br/
- escopoExecucao: global_browser
- permitirExecucoesParalelas: false
- modoPartida: manual_guia
- dominiosAutoAtivacao: https://sistema.exemplo.gov.br/*

## Propriedades e Estado Inicial
| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| Var_ProcessoAtual | string | - |
| Var_Destino | string | - |
| Var_Encontrou | boolean | false |

## Vinculos de Variaveis DOM
| Variavel | Objeto | Indice | Propriedade | Eventos | AoMudarRotina | Regex |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Var_TituloTela | Obj_Titulo | - | Text | auto | - | - |

## Telas e Dialogos Compactos

### Tela: Tela_Opcoes - Parametros Iniciais
- compacta: true
- botoes: Iniciar | Cancelar
| Variavel | Tipo | Rotulo | Opcoes | Grupo |
| :--- | :--- | :--- | :--- | :--- |
| Var_Destino | select | Destino Padrao | Gabinete, Secretaria | Geral |

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Win_Lista | janela | - | Listagem de Processos | ./painel/lista* | - |
| Win_Detalhe | janela | Win_Lista | Detalhe do Processo | ./painel/detalhe/* | - |

### Estados Declarativos das Subtelas
| Subtela | ID Estado | Variavel | Fonte | Objeto | Regex | Grupo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Win_Detalhe | Est_CNJ | Var_ProcessoAtual | objeto_dom | Obj_Titulo | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | 1 |

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| Obj_Titulo | Win_Detalhe | CSS | .cabecalho-processo h1 | Titulo com numero CNJ |
| Obj_Titulo | Win_Detalhe | XPATH | //h1[contains(@class,"cnj")] | Fallback XPath do titulo |
| Obj_BtnConfirmar | Win_Detalhe | CSS | button#btnConfirmar | Botao Confirmar |
| Obj_Spinner | Win_Detalhe | CSS | .loading-overlay | Ampulheta de carregamento |

## Tabela: tabelaDestinos
| Origem | Destino | AutoConfirmar |
| :--- | :--- | :--- |
| Gabinete | Assinatura | true |
| Secretaria | Publicacao | false |

## Metodo Primario: Cmd_ProcessarDetalhe - Processar tela de detalhe
- subtela: Win_Detalhe
- gatilho: ao_abrir_pagina
- ativo: true
- concorrencia: sequencial

```marca
// Marca v2.3: aguarda carregamento, consulta tabela e confirma com seguranca
web.waitGone(@_Spinner, 12s)
subscreen.read(#_Detalhe)
EXPR $_Encontrou = table.lookup(##_TabelaDestinos, "Origem", $_Destino, operator = "equal", map = "Destino:$_Destino")
GUARD $_Encontrou === TRUE ELSE RETURN
STATUS $"Confirmando processo {$_ProcessoAtual}"
TRY "Confirmar" onError = "continue"
BEGIN
  web.wait(@_BtnConfirmar, 8s)
  CLICK @_BtnConfirmar
  G.SET $$_UltimoProcesso = $_ProcessoAtual, op = "ifDifferent"
END
CATCH $__Erro
  STATUS $"Falha ao confirmar: {$__Erro.message}"
```
```

---

## 6. NOTAS DE PARIDADE `.md` vs `.json`

- **Eventos de Janela/Objeto (`ctx.eventos[]`), `parametrosEntrada` e `retornoSaida`:** No momento atual do parser `compilarMarkdownParaDados`, campos estendidos como a lista estruturada `ctx.eventos[]` (observers de janela/objeto criados na aba Eventos), `parametrosEntrada`, `retornoSaida` e `condicao.direitaVariavel` sao serializados integralmente no formato **`.json`** (`TB-19`). Quando o projeto usa esses recursos avancados sem perda, prefira exportar/importar em `.json` ou combinar o bloco `.md` com importacao `.json`.

### 4.9 Eventos Reativos (`## Eventos`)
Suportado nativamente na importacao e exportacao `.md` (round-trip completo):

| ID | Ativo | Categoria | Alvo | TipoEvento | Modo | Comandos | Executar1xPor | EventoPai |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Evt_Id` | `true` \| `false` | `janela` \| `objeto` | UID do alvo | `abertura`, `criacao`, `mudanca_conteudo`, etc. | `sequencial` \| `paralelo` | `Cmd_1, Cmd_2` | `${Var}` ou `-` | `Evt_Pai` ou `-` |

- **Metadados adicionais de metodo suportados:** `- parametrosEntrada:`, `- retornoSaida:`, `- tipoRotina:`, `- descricao:`.
- **Coluna opcional `Prioridade` em `## Objetos DOM`:** O compilador detecta automaticamente `| ID | Prioridade | Subtela | Tipo | Seletor | Descricao |` ou `| ID | Subtela | Tipo | Seletor | Descricao |`.
- **Fences aceitos:** ```` ```marca ````, ```` ```marca ````, ```` ```js ````, ```` ```rpa ````.
- **Identificadores com hifen `-`:** Nomes como `Var_Selecionado-Processo` e `Obj_Nome-Tarefa` sao tokenizados como identificador unico quando o hifen esta colado a letras/digitos/underscore (enquanto `a - b` com espacos continua sendo subtracao).
---

## Atualização de Formato `.md` - Padrão Oficial JavaScript OO (`v26.1212.45` / `ADR-015`)
- Os blocos de algoritmo gerados pelo Studio e salvos em pacotes `.md` passam a utilizar a cerca ```` ```javascript ```` com metadado `- linguagemPadrao: javascript_oo`, empregando sintaxe **JavaScript OO** (`this.<var>`, `await this.<metodo>()`, `===`, `!==`, `const`/`let`, `;`).
- Blocos legados ou importados com cercas ```` ```marca ````, ```` ```marca ````, ```` ```pascal ````, ```` ```cpp ````, ```` ```c++ ````, ```` ```vbscript ````, ```` ```vbs ```` ou ```` ```rpa ```` continuam 100% aceitos na importação via `compiler/normalizador-sintaxe.js` e são reemitidos automaticamente no padrão JavaScript OO ao salvar.
---

## Importação Parcial, Tradutores Multi-Linguagem e Diff Nativo (`v26.1212.49` / `ADR-018`)
- **Padrão de Importação/Compilação:** **Merge Parcial** (sem apagar o restante do contexto) com botão explícito **Sobrescrever Tudo**; suporte nativo a `.diff`/`.patch`, Unified Diff (`@@`), ```` ```diff ```` e Diff sintético (`-/+`).
- **Tradutores:** cercas e arquivos `.js`, `.ts`, `.py`, `.cpp`, `.java`, `.cs`, `.vbs`, `.pas` traduzidos automaticamente para JavaScript OO estendido.

---

## Adendo de Formato Markdown Estruturado (`v26.1212.79-beta` - `ADR-042` a `ADR-046`)
- **Sigilos Canônicos em Tabelas, Metadados e Seletores:** Utilizar `$Var` e `$page.url` em `Executar1xPor`, `- executarUmaVezPor:`, seletores CSS/XPath (`:eq($v_Idx)`, `[title*="$_Etiqueta" i]`) e chamadas de código (`button = $_Bnt`, `items = $v_Lista`, `ifVar = $v_Flag`, `for ($x of $lista)`, `global.set($g_X, ...)`). A forma `${...}` permanece aceita apenas por compatibilidade legada.
- **Campo `multiselect` em `## Telas e Dialogos Compactos`:** Coluna `Tipo` aceita `multiselect` com opções separadas por vírgula no formato `Rotulo => Valor` (escapando `|` internos como `\|`).
- **Subtelas `iframe` Cross-Origin:** Declarar a origem do iframe em `- urlsBase:` e `- dominiosAutoAtivacao:`, criar subtela com `Tipo = iframe` e vincular a ela objetos, estados e métodos que executam dentro daquele frame.
- **Imutabilidade de Vínculos DOM:** Variáveis em `## Vinculos de Variaveis DOM` (`Var_*`) são estritamente somente leitura; declarar variáveis de trabalho graváveis em `## Propriedades e Estado Inicial` (`v_*`) ou `- variaveisLocais:` (`$_*`).
- **Linguagem Padrão e Fence Oficial (`ADR-050`):** `- linguagemPadrao: marca` e blocos ```` ```marca ```` em inglês canônico (`waitForElements`, `waitForPageLoad`, `waitForWindow`, `stabilizeMs`, `visibleOnly`), mantendo leitura flexível na importação para todas as 15 sub-linguagens via `intermediador-linguagem.js` e definições externas `.json`/`.md`.

---

## Adendo de Evolução do Formato Markdown (`.md`) (`v26.1212.131-beta` - `ADR-086` a `ADR-094` / `ROOT-21` & `ROOT-27`)

### 1. Nova Seção Oficial: `## Constantes Imutaveis` (`ADR-088` / `ADR-090`)
Opcionalmente declarada logo antes de `## Propriedades e Estado Inicial`. Cada linha declara uma constante imutável do contexto (`ctx.constantesContexto`), injetada automaticamente no runtime (Motor de Fluxo e Interpretador AST) no grupo `💎 Constantes` e editável na sub-aba `💎 Constantes` do Studio:

```markdown
## Constantes Imutaveis

| Nome | Tipo | Valor | Descricao |
| :--- | :--- | :--- | :--- |
| C_REGEX_CNJ | string | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | Padrao CNJ oficial |
| C_TIMEOUT_AUTOS_MS | number | 10000 | Timeout padrao de carga de autos digitais |
| C_MAX_TENTATIVAS_AUTOS | number | 2 | Limite de tentativas seguras de abertura |
| C_BUSY_SELECTORS | string | [id$=":status.start"]\|[id*="mpnlLoading"]\|.loading\|.spinner | Seletores de carregamento especificos deste portal |
```

### 2. Padrão Obrigatório de Sigilos Sem `{}` (`ROOT-27` - `ADR-087`)
- **Entrada/Importação:** O parser `.md` aceita sempre `${Var}`, `${$Var}`, `@{Obj}`, `#{Jan}` e `%{Evt}` em qualquer bloco de código, tabela ou metadado.
- **Persistência/Serialização:** Ao importar e ao exportar `.md`, todas as chaves `{}` são removidas automaticamente (`$Var`, `@Obj`, `#Jan`, `%Evt`), preservando `${...}` apenas dentro de *template literals* JS com crase.
- **Escapes Regex em Blocos ```` ```marca ````:** Em literais de string dentro de blocos de código, usar barra dupla (`"(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})"`). Nas colunas de tabela Markdown (ex.: `## Constantes Imutaveis` ou `### Estados Declarativos`), usar barra simples (`(\d{7}-...)`) e escapar o caractere pipe como `\|`.

### 3. Novas Assinaturas Suportadas em Blocos ```` ```marca ```` e Round-Trip Limpo (`ADR-088` a `ADR-094`)
- **Estados de guia/janela (`#Win`) e subframes específicos (`frame = "iframe#..."`):**
  * `$_Verif = await tab.verify(#Win_Detalhe, @Obj_Titulo, expected = $v_Alvo, regex = "...", frame = "iframe#conteudo", waitMs = $waitMs, onlyChildren = true) fallback null;`
  * `$_Car = await tab.waitLoaded(#Win_Detalhe, $C_TIMEOUT_AUTOS_MS, requireNonBlank=true, frame = "", onlyChildren = true) fallback false;`
  * `$_Tem = await tab.waitObject(#Win_Detalhe, @Obj_Titulo, 6000, frame = "", onlyChildren = true) fallback false;`
  * `$_St = await tab.state(#Win_Detalhe, @Obj_Titulo, frame = "iframe#conteudo");` / `await tab.isBlank(#Win_Detalhe);` / `await tab.hasObject(#Win_Detalhe, @Obj_Titulo);` / `await tab.close(#Win_Detalhe, onlyChildren = true);`
  * Equivalentes pontuados em `#Win`: `#Win_Detalhe.state()`, `#Win_Detalhe.verify(...)`, `#Win_Detalhe.waitLoaded(...)`, `#Win_Detalhe.isBlank()`, `#Win_Detalhe.hasObject(@Obj)`, `#Win_Detalhe.waitObject(@Obj, 6000)`, `#Win_Detalhe.close()`.
- **Primitivas Web Resilientes Agnósticas (`ROOT-21` - seletores do portal no `.md` via `$C_BUSY_SELECTORS`):**
  * `await web.waitReady(6000, busySelectors=$C_BUSY_SELECTORS) fallback null;`
  * `await web.smartClick("Confirmar", frame = "iframe#principal", strictUnique=true, busySelectors=$C_BUSY_SELECTORS);`
  * `await web.smartFill("Campo", $v_Texto, frame = "iframe#principal");` / `await web.smartSelect("Combo", "Opcao");` / `$_Loc = await web.locate("Confirmar");`
- **Diálogo de Seleção com Botões e Ação de Fechamento Configuráveis (`ADR-089`):**
  * `$v_Sel = await dialog.select("Titulo", "Mensagem", items = $v_Lista, fixed = "...", buttons = "⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK", onClose="Configurar", button = $_Bnt);`
- **Constantes, Destruição de Variáveis, Listas e Eventos:**
  * `const.set("NOME", valor);`, `var.destroy("v_Temp");`, `list.clear($L);`, `list.reverse($L);`, `list.shuffle($L);`, `$C = list.common($A, $B);`, `$D = list.subtract($A, $B);`, `event.emit("evt", payload);`, `await event.wait("evt", 15000);`, `scope.cancel("*");`, `await net.afterAction("*/api/*", @Obj, 5000);`, `await web.clickDownload(@Obj);`, `$err = error.last();`.
- **Preservação de Variáveis em Timeouts (`ADR-094`):** Parâmetros numéricos de espera (`waitMs = $waitMs`, `timeoutMs = $C_TIMEOUT_AUTOS_MS`) são preservados como referências `$Var` no parser e na serialização `.md`, sendo resolvidos dinamicamente em tempo de execução.

---

## Adendo de Sigilos Canônicos `<símbolo>_<UID>` (`ROOT-29`) e UID-First (`ROOT-30`) - `v26.1212.139-beta` (`ADR-102` / `ADR-103`)
- **Nomenclatura limpa em tabelas Markdown:** Declarar nomes puros (UIDs) sem prefixos `Obj_`, `Win_`, `Var_`, `Evt_`, `Cmd_`, `v_`, `c_`, `g_` ou `C_` nas tabelas `## Constantes Imutaveis`, `## Propriedades e Estado Inicial`, `## Subtelas, Subframes & Estados`, `## Objetos DOM` e `## Eventos`.
- **Referências em blocos ```` ```marca ```` e metadados:** Utilizar sempre `<símbolo>_<UID>`: `$_Var` (contexto/vínculo DOM), `$__Local` (variável local), `&_CONST` (constante imutável), `$$_Global` (global compartilhada), `@_Objeto` (objeto DOM), `#_Tela` (janela/subtela), `%_Evento` (evento), `@@_Dialogo` (diálogo), `##_Tabela` (tabela/matriz) e `uid()` (`main()`, `movimentarMenuEncaminhar()`).
- **Exemplo atualizado de bloco `## Constantes Imutaveis` e chamada:**
```markdown
## Constantes Imutaveis

| Nome | Tipo | Valor | Descricao |
| :--- | :--- | :--- | :--- |
| REGEX_CNJ | string | (\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}) | Padrao oficial |
| TIMEOUT_MS | number | 10000 | Timeout padrao de carga |
| BUSY_SELECTORS | string | .loading\|.spinner\|[aria-busy="true"] | Seletores de carregamento |
```
```marca
web.waitReady(2500, busySelectors=&_BUSY_SELECTORS) FALLBACK NULL
EXPR $__Verif = tab.verify(#_Consulta-Processo, @_Autos, expected = $_Selecionado-Processo, regex = &_REGEX_CNJ, waitMs = &_TIMEOUT_MS, onlyChildren = TRUE) FALLBACK NULL
```
- **Retrocompatibilidade garantida na importação:** Formas antigas sem `_` (`$Var`, `@Obj`, `#Win`, `%Evt`, `$C_CONST`, `$$Glob`) e com `{}` (`${Var}`, `@{Obj}`, `#{Win}`, `%{Evt}`, `&{CONST}`) continuam aceitas na leitura e são normalizadas automaticamente para `<símbolo>_<UID>`.
---

## Adendo de Cláusulas de Contrato Universal de Parâmetros e Funções Pipe (90 Categorias) - `v26.1212.149-beta` (`ADR-115` / `UX-101`)
- **Persistência em `.md` de Cláusulas Contratuais no Contexto (`## Contratos de Parametros`):**
  * Permite gravar no próprio `.md` do contexto regras contratuais imutáveis de estabilidade e segurança (`ROOT-00`, limites de `timeoutMs`, `maxPassos`, obrigatoriedade de retorno e validadores de seletores/regex/pipes), preservadas em round-trip completo por `compilarMarkdownParaDados()` e `serializarDadosParaMarkdown()`.
```markdown
## Contratos de Parametros

| Escopo | Alvo | Clausula | Severidade | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| contexto | global | root00=estrito; timeoutMs<=600000; exigirSeletoresValidos=true | erro | Blindagem padrao MV3 e estabilidade |
| metodo | Cmd_CalcularPrazo | maxPassos<=80; timeoutMs<=30000; exigirRetorno=true | erro | Limite operacional da rotina |
```
- **Persistência em `.md` no Nível de Método / Procedimento (`- contrato:`):**
  * Junto a `- parametrosEntrada:` e `- retornoSaida:`, cada `## Metodo Primario:` ou `## Metodo Interno:` aceita a diretiva `- contrato:` com cláusulas separadas por `;`:
```markdown
## Metodo Primario: Cmd_CalcularPrazo - Calcular prazo processual
- parametrosEntrada: dataPub:date!, dias:int!=15, modo:enum(cpc/cpp)?="cpc"
- retornoSaida: date
- contrato: timeoutMs<=30000; maxPassos<=80; root00=estrito
```
- **Integração com o Catálogo Mestre (`21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md`):** As 592 funções e procedimentos das 90 categorias (bilíngues `en_US` ⇄ `pt_BR`, com ajuda sempre em `pt_BR`) têm suas cláusulas formais (`in -> out`, aridade `[min..max]`, tipos, `enum` e política `ROOT-00`) catalogadas em `21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md` e `compiler/catalogo-funcoes-pipe.json`, auditadas nos 4 Portões (**Salvar**, **Exportar**, **Importar**, **Executar**).

---

## Adendo Formato `.md` (v26.1214.12)
- A tabela de variaveis aceita o tipo universal `objeto` (`object`).
- Blocos ```` ```marca ```` aceitam `;` opcional ao final da linha e multiplas instrucoes separadas por `;` na mesma linha na importacao, alem dos operadores polimorficos (`&`, `&=`, `%=`, `**=`, `^=`, `++`, `--`).
---

## Matrizes Multidimensionais `[]` no Formato Markdown (`FEAT-163` - `v26.1214.52`)
- Suporte nativo a indexação multidimensional `matriz[1, 2]`, `matriz[1, 3]["registro"] = $_v` e tabelas Markdown convertíveis via `matrix.toMarkdownTable()` / `matrix.fromMarkdownTable()`.

---

## Herança Declarativa (`Base.md`), Reatividade (`signal`/`effect`), Modularidade Local (`import`/`export`) e Round-Trip AST-First (`ADR-181` - `Onda 1`)
- **Herança de Contextos Base (`- somenteBase: true` e `- herda: <ContextoBase>`):**
  * Um pacote estrutural (ex.: `Base.md`) declara `- somenteBase: true` e `- habilitado: false`, reunindo `## Globais Compartilhadas`, `## Constantes Imutaveis`, `## Vinculos de Variaveis DOM`, `## Subtelas, Subframes & Estados` e `## Objetos DOM` sem rotinas executáveis.
  * Contextos derivados declaram `- herda: <UID_Contexto_Base>` (separados por `|` se múltiplos), herdando automaticamente URLs base, domínios, subtelas, objetos DOM, vínculos, constantes, matrizes, diálogos, variáveis padrão e semáforos via `resolverHerancaContextos()`, com prevalência do filho em colisões de ID e omissão automática de itens marcados com `_herdadoDe` na exportação `.md`.
  * Qualquer tentativa de herança via URL externa (`http://`, `https://`, `//`) é bloqueada com `SEC_HERANCA_REMOTA_PROIBIDA` (`ROOT-00`).
- **Reatividade e Modularidade Local em Blocos ```` ```marca ````:** suportam integralmente `signal $_Var = valor;`, `effect ($_Dep) { ... }`, `import ... from "./modulo_local";` (com bloqueio estrito `SEC_IMPORT_REMOTO_PROIBIDO` contra URLs externas ou `..` sob `ROOT-00`) e `export ...`.
- **Round-Trip AST-First no Studio:** preserva `codigoFonteMarca` + `ast` canônica e projeta o fluxograma visual via `JusGovAstVisualAdapter` (`codigoFonteMarca -> AST -> Visual`), mantendo 100% inglês nas palavras-chave e espaços obrigatórios antes e depois de operadores (`ROOT-39`).

---

## Blocos Declarativos `css` & Primitivas In-Place `0ms` (`ARQ-142` / `ADR-181` / `ADR-185` - Parte `2.1`)
- Um contexto pode declarar uma seção `## Estilos CSS` (ou blocos cercados ```` ```css ```` diretamente no contexto), compilados em `ctx.estilosCss` (`[{ id, escopo, css }]`), herdados via `- herda:` (omitindo `_herdadoDe` na exportação) e injetados nativamente via `chrome.scripting.insertCSS({ origin: 'USER' })` com limpeza automática no `DisposableStack` ao encerrar a sessão.
- Primitivas nativas disponíveis na Ponte WIT: `ui.mount`, `ui.unmount`, `ui.enhanceEach`, `ui.unenhance`, `ui.popover`, `ui.closePopover`, `ui.moveBefore`, `ui.clearAll`, `ui.insertCss`, `ui.removeCss`, `dom.addClass`, `dom.removeClass`, `dom.toggleClass`, `dom.setStyle`, `dom.removeStyle` e `dom.moveBefore`.

---

## Preferências Declarativas (`## Preferencias`), Tabelas Persistentes (`- persistente: true`) & Dados Locais (`ADR-187` - Parte `2.2`)
- Seção `## Preferencias` (`| Chave | Tipo | Valor Padrao | Descricao |`): compilada em `ctx.preferenciasDeclaradas`, herdada via `- herda:` (omitindo `_herdadoDe` na exportação) e hidratada em `ctx.prefs` via `prefs.get`/`prefs.set`/`prefs.all`/`prefs.reset`.
- Diretiva `- persistente: true` sob `## Tabela: <Nome>`: hidrata automaticamente a tabela no IndexedDB (`CompressionStream` gzip) no início da sessão e persiste alterações no `DisposableStack` ao encerrar.
- Primitivas WIT adicionais: `db.put`/`get`/`delete`/`list`/`query`/`clear`, `file.opfsWrite`/`opfsRead`/`opfsDelete`/`opfsList`/`download` (`optional_permissions: ["downloads"]`), `trigger.hotkey`/`unhotkey`/`menu`/`unmenu`/`schedule`, `date.plainDate`/`plainAddDays`/`plainDiffDays` (`Temporal.PlainDate`), `math.sumPrecise`, `text.fuzzyMatch` e `browser.publicSuffix`.

---

## Exportação e Clonagem Seletiva por Estrutura Base (`FEAT-167` / `ADR-190` - `v26.1218.153-beta`)
- `JusGovAutomateParserMd.filtrarContextoEstruturaBase(ctx, selecao, modo)` e `serializarDadosParaMarkdown(dados, { selecaoSeletiva, modo })` preservam sempre a **Estrutura Base** (`subtelas`, `repositorioObjetos`, `variaveisVinculadasDom`) e permitem incluir individualmente `dialogos`, `eventos`, `comandos`, `outrasVariaveis` e `configuracoes` (padrão `false` na exportação e `true` na clonagem).

---

## Preservação de Estado `desabilitado` no Round-Trip `.md` (`ADR-194` - `v26.1218.157-beta`)
- **100% Retrocompatível:** a coluna opcional `Ativo` (`true`/`false`) nas tabelas (`## Globais Compartilhadas`, `## Parametros de Inicializacao`, `## Constantes Imutaveis`, `## Variaveis Funcao`, `## Propriedades e Estado Inicial`, `## Vinculos de Variaveis DOM`, `## Subtelas, Subframes & Estados`, `## Objetos DOM`) e a diretiva `- ativo: false` em `### Tela: <id>` são emitidas exclusivamente quando pelo menos um item da seção estiver desabilitado.
- Na leitura, o parser identifica `Ativo`, `Filtros`, `Cardinalidade` e `Valor Inicial` pelo cabeçalho real da tabela, impedindo colisões posicionais.

---

## Padrão Exclusivo Marca & Forma de Objeto Obrigatória em `.md` (`ROOT-40` / `ADR-201` - `v26.1218.164-beta`)
- Todo arquivo `.md` gerado ou preparado para importação declara `- linguagemPadrao: marca`, utiliza exclusivamente cercas ```` ```marca ```` (e ```` ```css ```` sob `## Estilos CSS`) e emite funções/procedimentos nativos exclusivamente em forma de objeto (`flow.wait`, `flow.status`, `flow.stop`, `flow.checkStop`, `text.concat`, `math.add`, `type.isBlank`, `logic.coalesce`, `web.waitForElements`, `web.waitForPageLoad`, `window.waitForOpen`, `dialog.msgbox`).
- Arquivos legados ou escritos em outras linguagens são traduzidos automaticamente na importação via tradutor ativo (`normalizarChamadasParaFormaObjeto()`).

---

## Especificação Completa de Pacotes Independentes, Sub-Automações (Layers), Eventos, Rotinas Externas e Contrato IA (.md)

### 1. Pacotes Sequenciais Independentes
- Os pacotes em `pacotes/` seguem carregamento sequencial automático (`0.md`, `1.md`, `2.md`... até existir), sem arquivo de índice paralelo.
- Cada arquivo `.md` é independente (sem herança obrigatória entre arquivos).

### 2. Seção `## Sub-Automacoes` (13 Colunas)
| Coluna | Descrição | Padrão |
| :--- | :--- | :--- |
| `ID` | Identificador único do layer | obrigatório |
| `Nome` | Rótulo exibido na interface | `ID` |
| `Descricao` | Resumo funcional do layer | `-` |
| `Ativo` | Habilitado (`true`/`false`); somente desabilitados podem ser removidos | `true` |
| `AutoIniciar` | Inicia automaticamente ao abrir rota compatível | `false` |
| `Concorrente` | Permite execução simultânea com outros layers | `false` |
| `ModoPartida` | `manual_guia`, `automatico`, etc. | `manual_guia` |
| `Escopo` | `guia_mestre`, `guia_filha`, etc. | `guia_mestre` |
| `CicloMs` | Intervalo de ciclo contínuo em ms (`0` = evento/manual) | `0` |
| `Janelas` | Lista de `#_Janela` visíveis pelo layer (define visibilidade dos `@_Objetos` da janela) | vazio |
| `Comandos` | Lista de rotinas vinculadas ao layer | vazio |
| `Eventos` | Lista de `%_Eventos` vinculados ao layer | vazio |
| `Variaveis` | Lista de variáveis visíveis/prioritárias do layer | vazio |

### 3. Seção `## Eventos` (9 Colunas)
| Coluna | Descrição |
| :--- | :--- |
| `ID` | Identificador único do evento (`%_UID`) |
| `Nome` | Rótulo legível |
| `AlvoTipo` | `objeto` ou `janela` |
| `ObjetoId` | ID do objeto DOM monitorado (ex.: `PainelEtiquetas`) |
| `SubtelaId` | ID da subtela onde o evento se aplica |
| `Evento` | Gatilho (ex.: `criacao`, `remocao`, `click`, `mudanca_conteudo`) |
| `Comandos` | Lista de rotinas disparadas em ordem |
| `UmaVezPor` | Chave opcional para deduplicação |
| `Ativo` | `true` ou `false` |

### 4. Diretivas de Cabeçalho de Rotina
- `- subtela: <id>` - vincula a rotina a uma subtela `#_`.
- `- gatilho: <tipo>` - define disparo (`manual`, `ao_abrir_pagina`, `ao_existir_objeto`, etc.).
- `- externa: true` - expõe a rotina (Primária ou Interna) no minipopup para disparo manual em paralelo quando a janela for compatível.
- `- parametrosEntrada: $__p1, $__p2` - declara parâmetros formais ligados na chamada.
- `- variaveisLocais: $__a, $__b` - declara variáveis locais com ciclo de vida da rotina.
- `- contrato: timeoutMs<=30000` - cláusula de validação nos 4 portões.
- `- ativo: false` - desativa a rotina sem apagá-la.

### 5. Modelo Mínimo Completo e Contrato de IA (Merge Parcial / Diff)
```markdown
# Contexto: exemplo_site - Exemplo Genérico
- linguagemPadrao: marca
- urlsBase: https://exemplo.gov.br/*

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descricao |
| :--- | :--- | :--- | :--- | :--- |
| Painel | tela_principal | CSS | div[class*="painel"][class!*="oculto"] | Painel ativo |

## Metodo Interno: atualizarPainel - Atualização rápida
- subtela: tela_principal
- gatilho: manual
- externa: true
```marca
LOCAL $__msg = "OK"
IF web.hasClass(@_Painel, "aberto") AND $__msg !~= "erro" THEN
  STATUS $__msg
UNSET $__msg
```
```
Na importação assistida por IA, o modo padrão é **Merge Parcial** (apenas trechos alterados ou bloco diff `-`/`+`); o modo **Sobrescrever Tudo** é explícito.