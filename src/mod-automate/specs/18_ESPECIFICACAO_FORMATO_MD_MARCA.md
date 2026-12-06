# ESPECIFICACAO EXAUSTIVA DO FORMATO MARKDOWN (`.md`) - LINGUAGEM MARCA

> **FICHA DE TABELA DOCUMENTAL (`TB-18`)**
> - **Arquivo:** `docs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md` | **Categoria:** `Especificacao de Formato de Intercambio (.md)`
> - **Compilador / Serializador Oficial:** `JusGovAutomateParserMd` em `src/mod-automate/automate-parser-md.js` (`compilarMarkdownParaDados` / `serializarDadosParaMarkdown`).
> - **Finalidade:** Documentar linha por linha, cabecalho por cabecalho e coluna por coluna o contrato exato do formato **Markdown Estruturado (Literate RPA)** para que qualquer arquivo `.md` criado por humanos ou IAs seja **importado e exportado sem perda de dados (round-trip 100% fiel)** no Studio do JusGovBR.
> - **Referencias Irmas:** Linguagem Marca (`docs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md`, `TB-17`) e Formato JSON (`docs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md`, `TB-19`).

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
 * Hash: 0123456789abcdef0123456789abcdef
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

### 4.8 Comandos / Metodos (`H2` + Metadados + Bloco ```` ```jg ````)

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

#### Corpo de Codigo (```` ```jg ````)
- Fences aceitos pelo compilador: ```` ```jg ````, ```` ```js ````, ```` ```rpa ```` (legado), ou ```` ``` ```` simples dentro de um metodo.
- **Padrao canonico de serializacao:** ```` ```jg ```` (mantido ate conclusao da migracao `UX-35` para ```` ```marca ````).
- Caso uma acao nao tenha sintaxe abreviada dedicada no serializador, ele emite a linha de fallback `<ACAO_MAIUSCULA> <JSON_DO_PASSO>`, que e reimportada fielmente.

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

```jg
// Aguarda carregamento e le estado da subtela
web.waitGone(obj.Obj_Spinner, 12000)
subscreen.read("Win_Detalhe")
this.Var_Encontrou = table.tabelaDestinos.lookup("Origem", "${Var_Destino}", operator="equal", map="Destino->Var_Destino")
if (this.Var_Encontrou == true) {
  status("Confirmando processo ${Var_ProcessoAtual}")
  try "Confirmar" onError="continue" {
    web.wait(obj.Obj_BtnConfirmar, 8000)
    web.click(obj.Obj_BtnConfirmar)
    global.set("g_UltimoProcesso", "${Var_ProcessoAtual}", op="ifDifferent")
  } catch (v_Erro) {
    status("Falha ao confirmar: ${v_Erro}")
  }
}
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
- **Fences aceitos:** ```` ```marca ````, ```` ```jg ````, ```` ```js ````, ```` ```rpa ````.
- **Identificadores com hifen `-`:** Nomes como `Var_Selecionado-Processo` e `Obj_Nome-Tarefa` sao tokenizados como identificador unico quando o hifen esta colado a letras/digitos/underscore (enquanto `a - b` com espacos continua sendo subtracao).