<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/specs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md
- Hash: 21354fe27045831edf95914ba7225017
- Sign: e7344bc233852309a0447e1939887f8f36300c244da4f4cccf7cb36b1574ce70
- ============================================================================ -->

# ESPECIFICACAO EXAUSTIVA DO FORMATO JSON (`.json`) - LINGUAGEM MARCA

> **FICHA DE TABELA DOCUMENTAL (`TB-19`)**
> - **Arquivo:** `docs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md` | **Categoria:** `Especificacao de Schema JSON & AST Nativa`
> - **Importador / Exportador Oficial:** `JusGovOptionsAutomate.exportarJson` / `importarJson` / `_aplicarContextoImportado` em `src/mod-automate/automate-studio.js` e executor `JusGovAutomateMotorFluxo` em `src/mod-automate/automate-motor-fluxo.js`.
> - **Finalidade:** Documentar com 100% de fidelidade o schema JSON nativo da linguagem **Marca (`.marca`)**, incluindo todas as propriedades de contexto, variaveis, objetos, eventos, dialogos e **todas as acoes declarativas de `passos[]`**, para importacao/exportacao sem nenhuma perda de informacao.
> - **Referencias Irmas:** Linguagem Marca (`docs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md`, `TB-17`) e Formato Markdown (`docs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md`, `TB-18`).

---

## 1. ENVELOPE, MODOS DE IMPORTACAO E DETECCAO DE FORMATO

### 1.1 Envelope de Hash (Opcional na Criacao Externa)
Na exportacao pelo Studio, o JSON e precedido pelo comentario de cabecalho com Hash:
```text
/* ============================================================================
 * Addon: JusGovBR
 * Escopo: contexto_unico
 * Data: 02/12/2026 21:45:00
 * Hash: <32-hex-chars>
 * ============================================================================ */
{ ... }
```
- **Para IAs e ferramentas externas:** Gere **JSON puro** (sem o comentario `/* ... */`). O importador `_validarEExtrairCabecalhoHash` aceita JSON puro diretamente (`temHash: false`). Se incluir o bloco com `Hash:`, o valor sera verificado matematicamente e qualquer divergencia bloqueia a importacao.

### 1.2 Estruturas Raiz Aceitas por `importarJson`
1. **Pacote Padrao (Recomendado - Multi ou Unico Contexto):**
   ```json
   {
     "tipoExportacao": "contexto_unico",
     "variaveisGlobaisPreDefinidas": [],
     "variaveisPadrao": {},
     "contextos": [ { ... } ]
   }
   ```
   *(Use `"tipoExportacao": "backup_todos"` quando exportar multiplos contextos + globais.)*
2. **Objeto de Contexto Direto (Avulso):**
   Um objeto JSON raiz contendo `"id"` e ao menos uma das chaves `"subtelas"`, `"comandosInternos"` ou `"repositorioObjetos"`. O importador o envolve automaticamente em `[j]`.
3. **Dump Bruto de Storage (Apenas importacao global fora de contexto):**
   Contendo `contextosUsuario`, `comandosUsuario`, `comandosOverrides`, `objetosUsuario`, `globaisUsuario`.

### 1.3 Semantica dos 3 Modos de Importacao no Studio
| Modo | Onde Aciona | Comportamento |
| :--- | :--- | :--- |
| **Externa (Global)** | Botao de importar na barra geral | Importa todos os contextos e `variaveisGlobaisPreDefinidas`. |
| **Interna: Substituir (`modoAnexar=false`)** | Dentro de `Configuracoes do Contexto` | Preserva `id`, `nome` e `urlsBase` do contexto destino; **substitui** `subtelas`, `repositorioObjetos`, `comandosInternos`, `estadoInicial.variaveis`, `variaveisVinculadasDom`, `matrizes`, `eventos`. |
| **Interna: Anexar Diff (`modoAnexar=true`)** | Dentro de `Configuracoes do Contexto` | Preserva itens existentes e faz merge por chave (`id` em `subtelas`/`comandosInternos`/`eventos`, chave em `repositorioObjetos`/`escalares`/`matrizes`, `variavel` em `vinculosDom`). |

---

## 2. SCHEMA COMPLETO DAS ENTIDADES DO PACOTE

### 2.1 Raiz do Pacote
| Campo | Tipo | Obrigatorio | Descricao |
| :--- | :--- | :---: | :--- |
| `tipoExportacao` | `string` | Nao | `"contexto_unico"` ou `"backup_todos"` |
| `variaveisGlobaisPreDefinidas` | `GlobalDef[]` | Nao | Globais compartilhadas multi-contexto |
| `variaveisPadrao` | `Record<string, any>` | Nao | Mapa legado/global de valores padrao de variaveis |
| `contextos` | `Contexto[]` | Sim | Array com 1 ou mais contextos |

### 2.2 `GlobalDef` (`variaveisGlobaisPreDefinidas[]`)
```json
{
  "nome": "g_CNJ_Ativo",
  "tipo": "string",
  "valorPadrao": "",
  "descricao": "CNJ sincronizado entre abas",
  "semaforo": {
    "ativo": true,
    "modo": "rwlock",
    "maxPermissoes": 1,
    "tempoBloqueioSeg": 15,
    "esperaSeg": -1,
    "retencaoEscritaMs": 0,
    "chaveAcesso": ""
  }
}
```
- `semaforo.modo`: `"rwlock"` | `"rwlock_intent"` | `"mutex"`.
- `semaforo.esperaSeg`: `-1` aguarda indefinidamente; `>= 0` define timeout em segundos.

### 2.3 `Contexto` (`contextos[]`)
| Campo | Tipo | Obrigatorio | Descricao / Padrao |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Sim | UID unico (`[a-zA-Z0-9_-]+`) |
| `nome` | `string` | Sim | Nome/descricao exibida na UI |
| `canal` | `string` | Nao | `"beta"` (padrao) |
| `habilitado` | `boolean` | Nao | `true` (padrao) |
| `isolamento` | `string` | Nao | `"fechado_poo"` |
| `escopoExecucao` | `string` | Nao | `"global_browser"` (padrao) ou `"guia_mestre"` |
| `modoPartida` | `string` | Nao | `"manual_guia"` (padrao) ou `"auto_url"` |
| `permitirExecucoesParalelas` | `boolean` | Nao | `false` (padrao) |
| `urlsBase` | `string[]` | Sim | Dominios raiz (ex.: `["https://pje1g.trf1.jus.br/"]`) |
| `dominiosAutoAtivacao` | `string[]` | Nao | Padroes glob para auto-ativacao (ex.: `["https://pje1g.trf1.jus.br/*"]`) |
| `subtelas` | `Subtela[]` | Nao | Janelas, subframes, regioes e estados declarativos |
| `repositorioObjetos` | `Record<string, ObjetoDom>` | Nao | Mapa `{ "Obj_Id": { ... } }` |
| `estadoInicial` | `{ configuracao?: object, sessao?: object, variaveis: Record<string, any> }` | Nao | Variaveis escalares comuns do contexto |
| `variaveisVinculadasDom` | `VinculoDom[]` | Nao | Variaveis reativas ligadas a objetos DOM |
| `variaveisInternasSemaforo` | `GlobalDef[]` | Nao | Variaveis internas protegidas por semaforo |
| `variaveisGlobaisAssociadas` | `{ apelido: string, globalNome: string }[]` | Nao | Apelidos locais para globais compartilhadas |
| `matrizes` | `Record<string, Record<string, any>[]>` | Nao | Tabelas consultaveis via `TABLE_LOOKUP` |
| `telasDialogo` | `Record<string, TelaDialogo>` | Nao | Formularios de configuracao/dialogo |
| `parametrosInicializacao` | `{ dialogoInicialId?: string, [k: string]: any }` | Nao | Se `dialogoInicialId` definido (ou `telasDialogo` nao vazio), habilita botao de configuracao no popup enquanto parado |
| `comandosInternos` | `Comando[]` | Nao | Lista de procedimentos e funcoes do contexto |
| `eventos` | `Evento[]` | Nao | Lista de observers reativos de Janela e Objeto |

### 2.4 `Subtela`, `EstadoSubtela` e `SubframeRegiao`
```json
{
  "id": "Win_Painel-Interno",
  "tipoContainer": "janela",
  "paiSubtelaId": "",
  "nome": "Painel Interno",
  "rotas": ["./pje/ng2/dev.seam#/painel-usuario-interno"],
  "excluirRotas": [],
  "estadosSubtela": [
    {
      "id": "Est_CNJ",
      "nome": "Est_CNJ",
      "variavel": "Var_CNJ",
      "fonte": "objeto_dom",
      "objeto": "Obj_Titulo",
      "regex": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})",
      "grupo": 1
    }
  ],
  "subframesRegioes": [
    {
      "id": "Reg_FrameTarefa",
      "tipo": "iframe",
      "nome": "Frame da Tarefa",
      "seletor": "iframe#ngFrame >> iframe#frame-tarefa"
    }
  ]
}
```

### 2.5 `ObjetoDom` (`repositorioObjetos[id]`)
```json
{
  "contextoId": "pje_trf1_1g",
  "subtelaId": "Win_Consulta-Processo",
  "descricao": "Autos Abertos para Leitura",
  "cardinalidade": "unico",
  "indicePadrao": "",
  "desabilitado": false,
  "seletores": [
    { "tipo": "CSS", "expressao": ".titulo-topo" },
    { "tipo": "XPATH", "expressao": "//div[contains(@class,'titulo-topo')]" }
  ]
}
```
- `seletores[].tipo`: `"CSS"` | `"XPATH"` (para texto exato ou QSA, use `XPATH` equivalente no JSON ou `CSS` valido para garantir maxima portabilidade no motor DOM).
- `cardinalidade`: `"unico"` (`1:1`), `"lista"` (`1:N`).

### 2.6 `VinculoDom` (`variaveisVinculadasDom[]`)
```json
{
  "variavel": "Var_Autos-Processo",
  "objeto": "Obj_Autos",
  "indice": "1",
  "propriedade": "text",
  "eventos": "auto",
  "aoMudarRotina": "",
  "regex": "",
  "aoErro": "zerar"
}
```
- `aoErro`: `"zerar"` (padrao) ou `"manter_anterior"`.

### 2.7 `TelaDialogo` (`telasDialogo[id]`)
```json
{
  "id": "Tela_Config",
  "titulo": "Parametros Iniciais",
  "compacta": true,
  "botoes": ["OK", "Cancelar"],
  "campos": [
    {
      "variavel": "Var_Modo",
      "tipo": "select",
      "rotulo": "Modo de Execucao",
      "opcoes": ["Sequencial", "Lote"],
      "grupo": "Geral"
    }
  ]
}
```

### 2.8 `Comando` (`comandosInternos[]`)
```json
{
  "contextoId": "pje_trf1_1g",
  "subtelaId": "",
  "id": "Cmd_VerificarProcessos",
  "nome": "Verifica igualdade entre processo listado e selecionado",
  "descricao": "Verifica igualdade entre processo listado e selecionado",
  "origem": "interno",
  "ativo": true,
  "gatilho": "manual",
  "tipoRotina": "funcao",
  "parametrosEntrada": "procId, modo = \"Sequencial\"",
  "retornoSaida": "Var_Resultado",
  "execucaoParalela": false,
  "urlsAlvo": ["https://pje1g.trf1.jus.br/*"],
  "passos": []
}
```
- `tipoRotina`: `"procedimento"` | `"funcao"` (ou legado `"primaria"` | `"interna"`).
- `parametrosEntrada`: Variaveis locais ou existentes separadas por virgula (ex.: `procId, modo = "Sequencial"`).
- `retornoSaida`: Deve referenciar uma variavel escalar existente em `estadoInicial.variaveis`.
- `descricao` e `nome`: Mantidos sincronizados (campo unico `Descricao` na UI).

### 2.9 `Evento` (`eventos[]`)
```json
{
  "id": "Evt_Painel-Interno_Abertura",
  "ativo": true,
  "categoriaAlvo": "janela",
  "alvoId": "Win_Painel-Interno",
  "tipoEvento": "abertura",
  "eventoPai": "",
  "modoExecucao": "sequencial",
  "executarUmaVezPor": "",
  "comandos": ["Cmd_VerificarProcessos"]
}
```
- `categoriaAlvo`: `"janela"` | `"objeto"`.
- `modoExecucao`: `"sequencial"` | `"paralelo"` (controla apenas a ordem interna entre `comandos[]`; em relacao ao resto do sistema, o evento sempre executa em paralelo).

---

## 3. SCHEMA DE `condicao` (USADO EM `IF_CONDITION` E `LOOP_WHILE`)

Existem **2 formatos** validos de `condicao`:

1. **Formato Estruturado (Editavel diretamente nos selects do Studio Visual):**
   ```json
   {
     "operador": "igual",
     "variavel": "Var_A",
     "direitaVariavel": "Var_B"
   }
   ```
   Ou comparando contra valor literal:
   ```json
   {
     "operador": "igual",
     "variavel": "Var_A",
     "direita": "Concluido"
   }
   ```
   Ou testando existencia de objeto DOM / texto na pagina:
   ```json
   { "operador": "existeElemento", "objeto": "Obj_Modal" }
   { "operador": "paginaContemTexto", "texto": "Assinado com sucesso" }
   ```
   - `operador`: `"igual"`, `"diferente"`, `"contem"`, `"comecacom"`, `"terminacom"`, `"regex"`, `"maior"`, `"menor"`, `"maiorigual"`, `"menorigual"`, `"truthy"`, `"falsy"`, `"existeElemento"`, `"naoExisteElemento"`, `"paginaContemTexto"`, `"paginaNaoContemTexto"`.
   - **Regra critica:** Use `direitaVariavel` para comparar com outra variavel (local, global comum ou global vinculada a objeto) e `direita` para valor literal (com interpolacao `${Var}`).

2. **Formato Expressao Declarativa (`fx`):**
   ```json
   { "fx": "toNumber(Var_Qtd) > 0 && contains(Var_Status, \"Aberto\")" }
   ```
   *(Tambem pode ser repetido na raiz do passo em `"fx"`.)*

---

## 4. PROPRIEDADES COMUNS A QUALQUER PASSO EM `passos[]`

Qualquer objeto em `passos[]` aceita estes metadados opcionais universais:
| Campo | Tipo | Padrao | Descricao |
| :--- | :--- | :--- | :--- |
| `acao` | `string` | Obrigatorio | Nome da primitiva em MAIUSCULAS |
| `desabilitado` | `boolean` | `false` | Se `true`, o motor pula o passo sem erro |
| `politicaErro` | `string` | `"continuar"` | `"continuar"` (anti-abort), `"abortar"`, `"capturar"` |
| `autoRetry` | `number` | `0` | Quantidade de novas tentativas automaticas em erro |
| `timeoutMaxMs` / `timeoutMs` | `number` | `25000` | Watchdog maximo do passo |
| `comentario` | `string` | `""` | Anotacao documental |

---

## 5. CATALOGO EXAUSTIVO DE SCHEMAS JSON DE TODAS AS ACOES (`passos[]`)

### 5.1 Controle de Fluxo & Blocos Container
| `acao` | Campos Exatos |
| :--- | :--- |
| `IF_CONDITION` | `condicao` (`Condicao`), `fx?` (`string`), `entao` (`Passo[]`), `senao` (`Passo[]`) |
| `SWITCH` | `expressao` (`string`), `casos`: `Array<{ tipo: "igual"\|"contem"\|"comecacom"\|"vazio"\|"padrao", valor?: string, passos: Passo[] }>` |
| `LOOP_WHILE` | `condicao` (`Condicao`), `fx?` (`string`), `maxIteracoes` (`number`, padrao `100`), `label?` (`string`), `passos` (`Passo[]`) |
| `LOOP_FOREACH` | `variavelItem` (`string`), `variavelLista?` (`string`) ou `expressaoLista?` (`string`), `passos` (`Passo[]`) |
| `LOOP_RANGE` | `variavelIndice` (`string`), `de` (`number\|string`), `ate` (`number\|string`), `passo` (`number`, padrao `1`), `passos` (`Passo[]`) |
| `TRY_CATCH` | `variavelErro` (`string`, padrao `"_ErroCapturado"`), `tentar` (`Passo[]`), `capturar` (`Passo[]`) |
| `ERROR_BLOCK` | `nome` (`string`), `modoErro` (`"continue"\|"ignore"\|"abort"`), `variavelErro` (`string`), `tentar` (`Passo[]`), `capturar` (`Passo[]`) |
| `RETRY_BLOCK` | `vezes` (`number`, `1..20`), `esperaMs` (`number`), `backoff` (`"linear"\|"exponential"`), `maxEsperaMs` (`number`), `passos` (`Passo[]`) |
| `PARALLEL` | `modo` (`"allSettled"\|"race"`), `timeoutRamoMs` (`number`, padrao `20000`), `variavelResultados?` / `variavelDestino?` (`string`), `ramos` (`Passo[][]`) |
| `REGION` | `nome` (`string`), `passos` (`Passo[]`) |
| `TAB_SCOPE` | `tabRef` (`string`), `passos` (`Passo[]`) |
| `ONCE_PER_KEY` | `chave` (`string`), `passos` (`Passo[]`) |
| `BREAK` / `CONTINUE` | *(sem campos obrigatorios)* |
| `RETURN` | `valor?` (`any`), `variavel?` (`string`) |
| `THROW_ERROR` | `mensagem` (`string`) |
| `GET_LAST_ERROR` | `variavelDestino` (`string`) |
| `STOP_FLOW` | `mensagem` (`string`) |
| `IF_STOP_REQUESTED` | *(interrompe imediatamente se usuario clicou em Parar)* |
| `EXIT_SUBFLOW` | *(encerra sub-rotina atual)* |
| `COMMENT` / `LABEL` / `GOTO` | `COMMENT`: `texto`; `LABEL`: `nome`; `GOTO`: `label` |

### 5.2 Variaveis, Expressoes, Matematica, Datas, Regex e JSON
| `acao` | Campos Exatos |
| :--- | :--- |
| `SET_VAR` | `variavel` (`string`), `valor?` (`any`), `fx?` (`string`) |
| `EVAL_EXPRESSION` | `variavel` (`string`), `expressao` (`string`) |
| `VAR_INC` / `VAR_DEC` | `variavel` (`string`), `valor` (`number\|string`, padrao `1`) |
| `MATH_TRUNC` | `variavelFonte` / `valor`, `variavelDestino` |
| `MATH_RANDOM` | `min` (`number`), `max` (`number`), `variavelDestino` (`string`) |
| `COMPUTE_DATE_OFFSET` | `dataBase` (`string`), `dias` (`number`), `variavelDestino` (`string`) |
| `REGEX_PARSE` | `variavelFonte` (`string`), `padrao` (`string`), `grupo` (`number`, padrao `1`), `variavelDestino` (`string`) |
| `REGEX_REPLACE` | `variavelFonte` (`string`), `padrao` (`string`), `substituto` (`string`), `variavelDestino` (`string`) |
| `JSON_PARSE` | `variavelFonte` (`string`), `variavelDestino` (`string`) |
| `JSON_STRINGIFY` | `variavelFonte` (`string`), `variavelDestino` (`string`) |

### 5.3 Listas, Matrizes e Tabelas
| `acao` | Campos Exatos |
| :--- | :--- |
| `LIST_CREATE` / `LIST_CLEAR` / `LIST_SORT` / `LIST_REVERSE` / `LIST_SHUFFLE` / `LIST_UNIQUE` | `variavel` (`string`) |
| `LIST_ADD` / `LIST_REMOVE` | `variavel` (`string`), `item` (`any`) |
| `LIST_MERGE` / `LIST_COMMON` / `LIST_SUBTRACT` | `listaA` (`string`), `listaB` (`string`), `variavelDestino` (`string`) |
| `LIST_FILTER` | `variavel` (`string`), `termo` (`string`), `variavelDestino` (`string`) |
| `MATRIX_OP` | `op` (`"create"\|"set"\|"get"`), `nome` (`string`), `dimensoes?` (`string\|string[]`), `chaves?` (`string[]`), `valor?` (`any`), `variavelDestino?` (`string`) |
| `TABLE_LOOKUP` | `tabela` (`string`), `colunaBusca` (`string`), `valorBusca` (`string`), `operador` (`"igual"\|"contem"\|"comecacom"`), `destinoEncontrada?` (`string`), `mapearColunas?` (`string`, ex.: `"ColA->VarA,ColB->VarB"`) |

### 5.4 Web, DOM, Reatividade e Navegador
| `acao` | Campos Exatos |
| :--- | :--- |
| `CLICK` | `objeto` (`string`), `variavelResultado?` (`string`) |
| `CLICK_IF_UNCHECKED` | `objeto` (`string`), `variavelResultado?` (`string`) |
| `POPULATE_TEXT` | `objeto` (`string`), `texto` (`string`) |
| `GET_ELEMENT_DETAIL` | `objeto` (`string`), `atributo` (`string`, ex.: `"Text"`, `"Own Text"`, `"value"`, `"number"`, `"exists"`, `"count"`, `"pagetitle"`), `variavelDestino` (`string`) |
| `WEB_READ_ALL` | `objeto` (`string`), `atributo` (`string`), `variavelDestino` (`string`) |
| `WEB_CLICK_MATCHING` | `objeto` (`string`), `atributo` (`string`, padrao `"title"`), `regex` (`string`), `excluirRegex?` (`string`), `delayMs?` (`number`), `variavelDestino?` (`string`) |
| `CLICK_LINK` / `CLICK_DOWNLOAD` / `WEB_CLICK_TEXT` | `objetoMenu` / `objeto` (`string`), `texto` (`string`) |
| `HOVER_ELEMENT` | `objeto` (`string`) |
| `SEND_KEYS` | `tecla` (`string`, ex.: `"Enter"`), `objeto?` (`string`) |
| `WAIT_ELEMENT` | `objeto` (`string`), `timeoutMs` (`number`, padrao `10000`) |
| `WAIT_NOT_ELEMENT` | `objeto` (`string`), `timeoutMs` (`number`, padrao `12000`) |
| `WAIT_WEB_CONTENT` | `texto` (`string`), `objeto?` (`string`), `timeoutMs` (`number`) |
| `IF_WEB_CONTAINS` | `texto?` (`string`), `objeto?` (`string`), `regex?` (`string`), `variavelDestino` (`string`) |
| `DOM_WAIT_CHANGE` | `objeto` (`string`), `diferenteDe?` (`string`), `timeoutMs` (`number`) |
| `UI_ENSURE_OPEN` / `UI_ENSURE_CLOSED` | `objetoBotao` (`string`), `objetoIndicador` (`string`), `timeoutMs?` (`number`) |
| `NET_AFTER_ACTION` | `urlMatch` (`string`), `timeoutMs?` (`number`), `passos` (`Passo[]`) |
| `BIND_VAR_DOM` | `variavel` (`string`), `objeto` (`string`), `indice?` (`string`), `propriedade` (`string`), `eventos` (`string`), `aoMudarSubfluxo?` (`string`), `regex?` (`string`) |
| `READ_SUBTELA_STATES` | `subtelaId` (`string`) |
| `NAVIGATE_URL` | `url` (`string`) |
| `WAIT_MS` | `ms` (`number`) |
| `BROWSER_ACTION` | `metodo` (`"url"\|"domain"\|"title"\|"reload"\|"back"\|"forward"\|"scrollto"\|"scrollintoview"\|"focus"\|"blur"\|"selectoption"\|"opentab"\|"closetab"\|"storageget"\|"storageset"\|"cookieget"`), `alvo?` (`string`), `valor?` (`any`), `variavelDestino?` (`string`) |

### 5.5 Multi-Guias, Dialogos, Status, Clipboard, Sub-rotinas, Eventos e Semaforos
| `acao` | Campos Exatos |
| :--- | :--- |
| `TAB_CHECK_MATCH` | `padraoUrl` (`string`), `objetoVerificar` (`string`), `regexExtrair?` (`string`), `textoEsperado` (`string`), `modoMatch` (`"igual"\|"diferente"\|"contem"\|"sempre"`), `variavelDestino` (`string`) |
| `TAB_ACTION_MATCH` | `padraoUrl` (`string`), `objetoVerificar` (`string`), `regexExtrair?` (`string`), `textoEsperado` (`string`), `modoMatch` (`string`), `acaoNaAba` (`"clicar_e_fechar"\|"preencher"\|"fechar"`), `objetoAcao?` (`string`), `variavelExecutarAcao?` (`string`), `textoPreencher?` (`string`) |
| `CREATE_TAB` / `CLOSE_TAB` / `ATTACH_TAB` | `url?` (`string`), `padraoUrl?` (`string`), `variavelDestino?` (`string`) |
| `SET_STATUS` | `substatus` (`string`), `status?` (`string`) |
| `MSGBOX` | `mensagem` (`string`), `confirmar?` (`boolean`), `variavelDestino?` (`string`) |
| `DIALOG_MESSAGE` | `titulo` (`string`), `mensagem` (`string`), `botoes` (`string`, ex.: `"OK\|Cancelar"`), `timeoutSeg` (`number`), `botaoDestino?` (`string`) |
| `DIALOG_INPUT` | `titulo` (`string`), `mensagem` (`string`), `valorPadrao?` (`string`), `variavelDestino` (`string`), `botaoDestino?` (`string`) |
| `DIALOG_SELECT_LIST` | `titulo` (`string`), `mensagem` (`string`), `itensVar?` (`string`), `opcoesFixas?` (`string`), `itemDestino` (`string`), `botaoDestino?` (`string`) |
| `DIALOG_DATE` | `titulo` (`string`), `mensagem` (`string`), `valorPadrao?` (`string`), `variavelDestino` (`string`), `botaoDestino?` (`string`) |
| `DIALOG_FORM` | `telaId` (`string`), `botaoDestino?` (`string`) |
| `CLIPBOARD_GET` / `CLIPBOARD_SET` / `CLIPBOARD_CLEAR` | `CLIPBOARD_GET`: `variavelDestino`; `CLIPBOARD_SET`: `texto` |
| `CALL_SUBFLOW` | `subfluxo` (`string`), `contextoAlvo?` (`string`), `escopoChamada?` (`"interna"\|"externa"`), `modoExecucaoExterna?` (`"local_isolado"\|"aba_remota"`), `argumentos?` (`object`), `variavelRetorno?` / `variavelDestino?` (`string`), `execucaoParalela?` (`boolean`) |
| `CALL_EVENT` | `evento` (`string`), `argumentos?` (`object`), `variavelDestino?` (`string`) |
| `EVENT_EMIT` / `EVENT_WAIT` / `SCOPE_CANCEL` | `EVENT_EMIT`: `nome`, `payload?`; `EVENT_WAIT`: `nome`, `filtro?`, `timeoutMs?`, `variavelDestino?`; `SCOPE_CANCEL`: `chave` |
| `GLOBAL_GET` | `variavel` (`string`), `variavelDestino` (`string`), `variavelMetadados?` (`string`), `aguardarMudanca?` (`boolean`), `desdeVersao?` (`number`), `desdeTimestamp?` (`number`), `chaveAcesso?` (`string`) |
| `GLOBAL_SET` | `variavel` (`string`), `valor` (`any`), `operacaoEscrita` (`"definir"\|"se_diferente"`), `versaoEsperada?` (`number`), `retencaoEscritaMs?` (`number`), `chaveAcesso?` (`string`), `variavelDestino?` (`string`), `variavelMetadados?` (`string`) |
| `SEMAPHORE_ACQUIRE` | `escopo` (`"global"\|"interno"`), `variavel` (`string`), `tipoAcesso` (`"exclusive"\|"shared"\|"intent_write"`), `maxPermissoes?` (`number`), `chaveAcesso?` (`string`), `variavelDestino?` (`string`), `variavelToken?` (`string`) |
| `SEMAPHORE_RELEASE` | `escopo` (`"global"\|"interno"`), `variavel` (`string`), `chaveAcesso?` (`string`) |
| `SEMAPHORE_DELEGATE` | `escopo` (`"global"\|"interno"`), `variavel` (`string`), `destinatario` (`string`), `comReserva` (`boolean`), `duracaoMs?` (`number`), `maxUsos?` (`number`), `variavelToken?` (`string`) |
| `SEMAPHORE_REVOKE` | `escopo` (`"global"\|"interno"`), `variavel` (`string`), `tokenDelegado` (`string`) |
| `DISPATCH_ACTION` | `acaoSw` (`string`), `payload?` (`object`), `variavelDestino?` (`string`) |

---

## 6. EXEMPLO COMPLETO DE ARQUIVO `.json` PRONTO PARA IMPORTACAO

```json
{
  "tipoExportacao": "contexto_unico",
  "variaveisGlobaisPreDefinidas": [
    {
      "nome": "g_UltimoProcesso",
      "tipo": "string",
      "valorPadrao": "",
      "descricao": "Ultimo processo processado",
      "semaforo": {
        "ativo": true,
        "modo": "rwlock",
        "maxPermissoes": 1,
        "tempoBloqueioSeg": 15,
        "esperaSeg": -1
      }
    }
  ],
  "variaveisPadrao": {},
  "contextos": [
    {
      "id": "portal_exemplo",
      "nome": "Portal Web Exemplo",
      "canal": "beta",
      "habilitado": true,
      "isolamento": "fechado_poo",
      "escopoExecucao": "global_browser",
      "modoPartida": "manual_guia",
      "permitirExecucoesParalelas": false,
      "urlsBase": [
        "https://sistema.exemplo.gov.br/"
      ],
      "dominiosAutoAtivacao": [
        "https://sistema.exemplo.gov.br/*"
      ],
      "subtelas": [
        {
          "id": "Win_Detalhe",
          "tipoContainer": "janela",
          "nome": "Detalhe do Processo",
          "rotas": [
            "./painel/detalhe/*"
          ],
          "estadosSubtela": [],
          "subframesRegioes": []
        }
      ],
      "repositorioObjetos": {
        "Obj_Titulo": {
          "contextoId": "portal_exemplo",
          "subtelaId": "Win_Detalhe",
          "descricao": "Titulo com numero do processo",
          "cardinalidade": "unico",
          "indicePadrao": "",
          "seletores": [
            { "tipo": "CSS", "expressao": ".cabecalho-processo h1" },
            { "tipo": "XPATH", "expressao": "//h1[contains(@class,'cnj')]" }
          ]
        },
        "Obj_BtnConfirmar": {
          "contextoId": "portal_exemplo",
          "subtelaId": "Win_Detalhe",
          "descricao": "Botao Confirmar",
          "cardinalidade": "unico",
          "indicePadrao": "",
          "seletores": [
            { "tipo": "CSS", "expressao": "button#btnConfirmar" }
          ]
        }
      },
      "estadoInicial": {
        "configuracao": {},
        "sessao": {},
        "variaveis": {
          "Var_ProcessoEsperado": "",
          "Var_Resultado": ""
        }
      },
      "variaveisVinculadasDom": [
        {
          "variavel": "Var_ProcessoTela",
          "objeto": "Obj_Titulo",
          "indice": "1",
          "propriedade": "text",
          "eventos": "auto",
          "aoMudarRotina": "",
          "regex": ""
        }
      ],
      "variaveisInternasSemaforo": [],
      "variaveisGlobaisAssociadas": [],
      "matrizes": {},
      "telasDialogo": {
        "Tela_Config": {
          "id": "Tela_Config",
          "titulo": "Configuracao Inicial",
          "compacta": true,
          "botoes": ["OK", "Cancelar"],
          "campos": [
            {
              "variavel": "Var_ProcessoEsperado",
              "tipo": "text",
              "rotulo": "Numero Esperado",
              "opcoes": [],
              "grupo": "Geral"
            }
          ]
        }
      },
      "parametrosInicializacao": {
        "dialogoInicialId": "Tela_Config"
      },
      "comandosInternos": [
        {
          "contextoId": "portal_exemplo",
          "subtelaId": "Win_Detalhe",
          "id": "Cmd_VerificarEConfirmar",
          "nome": "Compara processo em tela com esperado e confirma",
          "descricao": "Compara processo em tela com esperado e confirma",
          "origem": "interno",
          "ativo": true,
          "gatilho": "manual",
          "tipoRotina": "funcao",
          "parametrosEntrada": "modo = \"Sequencial\"",
          "retornoSaida": "Var_Resultado",
          "execucaoParalela": false,
          "urlsAlvo": [
            "./painel/detalhe/*"
          ],
          "passos": [
            {
              "acao": "IF_CONDITION",
              "condicao": {
                "operador": "igual",
                "variavel": "Var_ProcessoTela",
                "direitaVariavel": "Var_ProcessoEsperado"
              },
              "entao": [
                {
                  "acao": "CLICK",
                  "objeto": "Obj_BtnConfirmar"
                },
                {
                  "acao": "SET_VAR",
                  "variavel": "Var_Resultado",
                  "valor": "CONFIRMADO_${modo}"
                }
              ],
              "senao": [
                {
                  "acao": "SET_VAR",
                  "variavel": "Var_Resultado",
                  "valor": "DIVERGENTE"
                }
              ]
            }
          ]
        }
      ],
      "eventos": [
        {
          "id": "Evt_Detalhe_Abertura",
          "ativo": true,
          "categoriaAlvo": "janela",
          "alvoId": "Win_Detalhe",
          "tipoEvento": "abertura",
          "eventoPai": "",
          "modoExecucao": "sequencial",
          "executarUmaVezPor": "${Var_ProcessoTela}",
          "comandos": [
            "Cmd_VerificarEConfirmar"
          ]
        }
      ]
    }
  ]
}
```

---

## Adendo de Schema JSON & Novas Ações Declarativas (`v26.1212.79-beta` - `ADR-042` a `ADR-046`)
- **Novas Ações Oficiais em `passos[]` (`ACOES_MOTOR_CONHECIDAS`):**
  * `TAB_READ_ALL`: `{ acao: "TAB_READ_ALL", padraoUrl, objetoVerificar, regexExtrair, aguardarCargaMs, variavelDestino }`
  * `TAB_OPEN`: `{ acao: "TAB_OPEN", url, ativa, aguardarCargaMs, variavelDestino }`
  * `TAB_FOCUS`: `{ acao: "TAB_FOCUS", padraoUrl, titulo, modo: "url"|"anterior", variavelDestino }`
  * `TAB_WAIT_FOCUS`: `{ acao: "TAB_WAIT_FOCUS", timeoutMs, variavelDestino }`
  * `TAB_WAIT_CLOSE`: `{ acao: "TAB_WAIT_CLOSE", padraoUrl, timeoutMs, variavelDestino }`
  * `WEB_CLICK_FIRST_VISIBLE`: `{ acao: "WEB_CLICK_FIRST_VISIBLE", objeto, variavelResultado }`
  * `WEB_READ_FIRST_VISIBLE`: `{ acao: "WEB_READ_FIRST_VISIBLE", objeto, atributo, variavelDestino }`
  * `TABLE_ADD`: `{ acao: "TABLE_ADD", tabela, registro, dadosJson }`
- **Novos Campos em `telasDialogo[].campos[]`:** `tipo: "multiselect"` suportando `opcoes: ["Rotulo => Valor", ...]` e `separador: "|"`.
- **Resolução de Variáveis e Escopos:** Todas as ações internas respeitam precedência de `variaveisLocais` (`_definirVariavelNoEscopo` / `_obterVariavelNoEscopo`), interpolação nativa `$Var` / `$page.url` / `$page.title` e avaliação de expressões puras (`Concat`, `coalesce`, `str.*`, `math.*`, `date.*`, `regex.*`) em argumentos textuais.
- **Novas Ações de Sincronização Web (`ADR-051`):** `SYNC_DOM_STABLE`, `SYNC_IN_VIEWPORT`, `SYNC_NET_IDLE`, `SYNC_NET_WAIT`, `SYNC_ROUTE_WAIT`, `SYNC_RATE_LIMIT`, `SYNC_SIGNAL`, `SYNC_WAIT_SIGNAL`, `SYNC_BARRIER`, `SYNC_LATCH`, `SYNC_QUEUE` e `SYNC_WAIT_STATE`.

---

## Adendo de Schema JSON Completo (`v26.1212.131-beta` - `ADR-086` a `ADR-094` - 162 Ações Sincronizadas)

### 1. Novo Bloco no Objeto `contextos[]`: `constantesContexto` (`ADR-088` / `ADR-090`)
Armazena as constantes imutáveis declaradas na seção `## Constantes Imutaveis` ou na sub-aba `💎 Constantes` do Studio:

```json
"constantesContexto": {
  "C_TIMEOUT_AUTOS_MS": {
    "nome": "C_TIMEOUT_AUTOS_MS",
    "tipo": "number",
    "valor": 10000,
    "descricao": "Timeout padrao de carga de autos digitais"
  },
  "C_BUSY_SELECTORS": {
    "nome": "C_BUSY_SELECTORS",
    "tipo": "string",
    "valor": "[id$=\":status.start\"]|.loading|.spinner",
    "descricao": "Seletores de carregamento especificos deste portal"
  }
}
```

### 2. Novos Campos em `DIALOG_SELECT_LIST` (`ADR-089`)
```json
{
  "acao": "DIALOG_SELECT_LIST",
  "titulo": "Movimentar Processo",
  "mensagem": "1 : $Var_Selecionado-Processo",
  "itensVar": "v_Lista_Movimentos",
  "opcoesFixas": ">>> Próximo Processo >>>|...",
  "botoes": "⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK",
  "acaoFechar": "Configurar",
  "itemDestino": "v_Movimento_Selecionado",
  "botaoDestino": "_BntDlg"
}
```

### 3. Schemas JSON das Novas Ações Declarativas (`passos[]` - Paridade 162/162 com Motor, Auditor e Studio)
- **Estados de Guia/Janela (`#Win`) e Subframes (`ADR-088` / `ADR-089` / `ADR-094`):**
  * `TAB_STATE`: `{ "acao": "TAB_STATE", "padraoUrl": "#Win_Consulta-Processo", "objetoVerificar": "Obj_Autos", "regexExtrair": "", "frameSeletor": "iframe#frame-tarefa", "apenasFilhas": true, "variavelDestino": "_Est" }`
  * `TAB_WAIT_LOADED`: `{ "acao": "TAB_WAIT_LOADED", "padraoUrl": "#Win_Consulta-Processo", "timeoutMs": 12000 | "$C_TIMEOUT_AUTOS_MS", "exigirNaoBranco": true, "frameSeletor": "", "apenasFilhas": true, "variavelDestino": "_Carregou" }`
  * `TAB_IS_BLANK`: `{ "acao": "TAB_IS_BLANK", "padraoUrl": "#Win_Consulta-Processo", "frameSeletor": "", "apenasFilhas": true, "variavelDestino": "_EmBranco" }`
  * `TAB_HAS_OBJECT`: `{ "acao": "TAB_HAS_OBJECT", "padraoUrl": "#Win_Consulta-Processo", "objetoVerificar": "Obj_Autos", "frameSeletor": "", "apenasFilhas": true, "variavelDestino": "_TemObj" }`
  * `TAB_WAIT_OBJECT`: `{ "acao": "TAB_WAIT_OBJECT", "padraoUrl": "#Win_Consulta-Processo", "objetoVerificar": "Obj_Autos", "timeoutMs": 6000 | "$waitMs", "frameSeletor": "", "apenasFilhas": true, "variavelDestino": "_TemObj" }`
  * `TAB_VERIFY`: `{ "acao": "TAB_VERIFY", "padraoUrl": "#Win_Consulta-Processo", "objetoVerificar": "Obj_Autos", "textoEsperado": "$_Proc_Abrir", "regexExtrair": "(\\d{7}-\\d{2}\\.\\d{4}\\.\\d\\.\\d{2}\\.\\d{4})", "frameSeletor": "", "aguardarCargaMs": 4000 | "$waitMs", "exigirNaoBranco": true, "apenasFilhas": true, "variavelDestino": "_VerifAutos" }`
  * `TAB_CLOSE`: `{ "acao": "TAB_CLOSE", "padraoUrl": "#Win_Consulta-Processo", "apenasFilhas": true, "variavelDestino": "_Fechadas" }`
- **Primitivas Web Resilientes Agnósticas (`ROOT-21` / `ADR-091`):**
  * `WEB_SMART_CLICK`: `{ "acao": "WEB_SMART_CLICK", "objeto": "Confirmar", "withinFrame": "", "busySelectors": "$C_BUSY_SELECTORS", "strictUnique": true, "timeoutMs": 15000, "variavelResultado": "_Ok" }`
  * `WEB_SMART_FILL`: `{ "acao": "WEB_SMART_FILL", "objeto": "Campo", "texto": "$v_Valor", "withinFrame": "", "busySelectors": "$C_BUSY_SELECTORS", "timeoutMs": 15000, "variavelResultado": "_Ok" }`
  * `WEB_SMART_SELECT`: `{ "acao": "WEB_SMART_SELECT", "objeto": "Combo", "opcao": "Opcao", "withinFrame": "", "busySelectors": "$C_BUSY_SELECTORS", "timeoutMs": 15000, "variavelDestino": "_Sel" }`
  * `WEB_LOCATE`: `{ "acao": "WEB_LOCATE", "objeto": "Confirmar", "withinFrame": "", "busySelectors": "$C_BUSY_SELECTORS", "strictUnique": false, "timeoutMs": 15000, "variavelDestino": "_Match" }`
  * `WEB_WAIT_READY`: `{ "acao": "WEB_WAIT_READY", "timeoutMs": 6000 | "$C_TIMEOUT_AUTOS_MS", "busySelectors": "$C_BUSY_SELECTORS", "variavelDestino": "_Pronto" }`
- **Constantes, Memória, Listas, Eventos e Controle (`ADR-086` / `ADR-090` / `ADR-094`):**
  * `CONST_SET`: `{ "acao": "CONST_SET", "variavel": "C_LIMITE", "valor": 10 }`
  * `VAR_DESTROY`: `{ "acao": "VAR_DESTROY", "variavel": "v_Temp", "variavelDestino": "_Removida" }`
  * `LIST_CLEAR` / `LIST_REVERSE` / `LIST_SHUFFLE`: `{ "acao": "LIST_CLEAR", "variavel": "v_Lista" }`
  * `LIST_COMMON` / `LIST_SUBTRACT`: `{ "acao": "LIST_COMMON", "listaA": "v_A", "listaB": "v_B", "variavelDestino": "v_Res" }`
  * `EVENT_EMIT`: `{ "acao": "EVENT_EMIT", "evento": "meu_evento", "payload": {} }`
  * `EVENT_WAIT`: `{ "acao": "EVENT_WAIT", "evento": "meu_evento", "timeoutMs": 15000, "variavelResultado": "_Ev" }`
  * `SCOPE_CANCEL`: `{ "acao": "SCOPE_CANCEL", "padrao": "*" }`
  * `NET_AFTER_ACTION`: `{ "acao": "NET_AFTER_ACTION", "urlMatch": "*/api/*", "objeto": "Obj_Salvar", "timeoutMs": 5000, "variavelResultado": "_Ok" }`
  * `CLICK_DOWNLOAD`: `{ "acao": "CLICK_DOWNLOAD", "objeto": "Obj_Download", "texto": "" }`
  * `GET_LAST_ERROR`: `{ "acao": "GET_LAST_ERROR", "variavelDestino": "_UltimoErro" }`
  * `WEB_CLICK_TEXT`: `{ "acao": "WEB_CLICK_TEXT", "objeto": "Obj_Menu", "texto": "Item", "modo": "cascata", "variavelResultado": "_Ok" }`

### 4. Regra de Paridade e Catálogo Único (`ADR-090` / `ADR-094`)
- Todas as **162 ações executáveis** de `src/mod-automate/automate-motor-fluxo.js` estão sincronizadas 1:1 com `ACOES_MOTOR_CONHECIDAS` (`compiler/auditor-parser-profundo.js`), `automate-studio-catalogo.json`, `CATALOGO_ACOES` (`automate-studio.js`), `ponte-wit-webidl.js` e `compiler/definicao-linguagem-marca.json` (`funcoesNativas` + `catalogoAjuda`).
- Referências de sigilos em valores JSON seguem `ROOT-27` (padrão limpo `$Var`, `@Obj`, `#Win`, `%Evt` sem `{}`; valores com `${}`/`@{}`/`#{}`/`%{}` continuam aceitos na importação e são normalizados automaticamente).

---

## Adendo de Sigilos Canônicos `<símbolo>_<UID>` (`ROOT-29`) e UID-First (`ROOT-30`) no Schema JSON - `v26.1212.139-beta` (`ADR-102` / `ADR-103`)
- **Identificadores puros (UIDs) nas chaves JSON:** `constantesContexto`, `repositorioObjetos`, `subtelas[].id`, `eventos[].id`, `comandosInternos[].id` e `telasDialogo` armazenam UIDs limpos sem prefixos textuais redundantes (`Obj_`, `Win_`, `Var_`, `Evt_`, `C_`, `v_`, `g_`).
- **Referências de sigilo nos campos de passos (`passos[]`):**
  * Variável de contexto / vínculo DOM: `"$_Selecionado-Processo"`
  * Variável local de rotina: `"$__Proc_Abrir"`
  * Constante imutável: `"&_REGEX_CNJ"`, `"&_TIMEOUT_MS"`, `"&_BUSY_SELECTORS"` (aceito em `regexExtrair`, `timeoutMs`, `aguardarCargaMs`, `busySelectors` e expressões)
  * Variável global compartilhada: `"$$_ProcessoAtivoGlobal"`
  * Alvo de subtela/janela (`padraoUrl`): `"#_Consulta-Processo"` (o motor também resolve o UID puro contra `ctx.subtelas`)
  * Objeto DOM (`objeto` / `objetoVerificar`): `"BntAutos"` ou `"@_BntAutos"`
  * Evento (`evento`): `"Painel_Abertura"` ou `"%_Painel_Abertura"`
  * Diálogo (`telaId`): `"cfg_inicial"` ou `"@@_cfg_inicial"`
  * Tabela (`tabela`): `"tabelaRegras"` ou `"##_tabelaRegras"`
- **Comentário como facilitador (`ROOT-30`):** Propriedades `descricao` e `nome` servem como descrição amigável em tooltips na UI do Studio, enquanto `id` (UID) é usado em todas as invocações (`CALL_SUBFLOW`, `CALL_EVENT`, `TAB_VERIFY`, etc.).
---

## Adendo de Cláusulas de Contrato Universal de Parâmetros no Schema JSON - `v26.1212.149-beta` (`ADR-115` / `UX-101`)
- **Nível de Contexto (`ctx.contratosParametros[]`):** Array opcional de cláusulas persistidas com paridade 1:1 em relação à tabela `## Contratos de Parametros` do formato `.md`:
```json
"contratosParametros": [
  {
    "escopo": "contexto",
    "alvo": "global",
    "clausula": "root00=estrito; timeoutMs<=600000; exigirSeletoresValidos=true",
    "severidade": "erro",
    "descricao": "Blindagem padrão MV3 e estabilidade"
  }
]
```
- **Nível de Método / Procedimento (`comandosInternos[].contrato`):** String opcional de cláusulas separadas por `;` (ex.: `"timeoutMs<=30000; maxPassos<=80; exigirRetorno=true"`), serializada como `- contrato:` no `.md` e verificada nos 4 Portões (**Salvar**, **Exportar**, **Importar**, **Executar**).
- **Catálogo de Contratos de Campos (`automate-studio-catalogo.json` -> `contratosPadraoCampos`) e Catálogo de Funções (`compiler/catalogo-funcoes-pipe.json` v2.2):** Fonte única de verdade para os 17 domínios de campo do Studio e as cláusulas contratuais (`clausulaContrato`, `in`, `out`, `args`, `minArgs`, `maxArgs`) das 592 funções/procedimentos das 90 categorias.

---

## Adendo Schema `.json` (v26.1214.12)
- Variaveis e parametros de entrada aceitam `"tipo": "objeto"` (ou `"object"`).
- O catalogo `catalogo-funcoes-pipe.json` expoe `contratoTipo`, `pertenceLinguagemBase` e `disponivelNoStudio` por categoria e por funcao para filtragem automatica no Studio e validacao de permissoes no `manifest.json`.
---

## Serialização JSON de Matrizes Multidimensionais e Mistas (`FEAT-163` - `v26.1214.52`)
- Matrizes multidimensionais e objetos mistos serializam de forma canônica em JSON via `matrix.toJson()` / `matrix.fromJson()` e round-trip CSV (`matrix.toCsv()` / `matrix.fromCsv()`).

---

## Adendo Schema JSON v2.5: Sub-Automações (Layers), Rotinas Externas, Eventos, Tabela de Controle e Operadores Estendidos

### 1. Extensão `contextos[].subAutomacoes[]`
```json
{
  "id": "layer_principal",
  "nome": "Fluxo Principal",
  "descricao": "Execução padrão do contexto",
  "ativo": true,
  "autoIniciar": false,
  "permitirConcorrencia": false,
  "modoPartida": "manual_guia",
  "escopoExecucao": "guia_mestre",
  "cicloMs": 0,
  "janelas": ["tela_principal"],
  "comandos": ["main", "atualizarPainel"],
  "eventos": ["ev_painel_criado"],
  "variaveis": ["Etapa"]
}
```

### 2. Extensão `contextos[].comandosInternos[]`
- `externa`: `boolean` - quando `true`, exibe a rotina no minipopup para execução paralela em janelas compatíveis.
- `parametrosEntrada`: `string[]` - nomes dos parâmetros formais ligados pelo interpretador AST na chamada.
- `variaveisLocais`: `string[]` - variáveis locais associadas à rotina.
- `contrato`: `string` - cláusulas contratuais validadas nos 4 portões.
- `codigoFonteMarca`: `string` - fonte canônico em Marca v2.5 (100% inglês).
- `unidadeIrAst`: `object | null` - representação normalizada AST/IR.

### 3. Extensão `contextos[].eventos[]`
```json
{
  "id": "ev_painel_criado",
  "nome": "Ao exibir painel",
  "alvoTipo": "objeto",
  "objetoId": "Painel",
  "subtelaId": "tela_principal",
  "evento": "criacao",
  "comandos": ["atualizarPainel"],
  "executarUmaVezPor": "",
  "ativo": true
}
```

### 4. `tabelaControle` e `operadoresCatalogo`
- `tabelaControle`: snapshot unificado de símbolos (`variaveis`, `constantes`, `objetos`, `janelas`, `tabelas`, `rotinas`) com escopo (`LOCAL`, `GLOBAL`, `SHARED`), estado e origem.
- `linguagem.operadoresCatalogo`: catálogo SSOT estruturado expondo `comparacaoIgualdade`, `padraoTextoPositivos`, `padraoTextoNegados`, `logicosEConjunto`, `seletoresCompostos`, `consultaTabela` e `metodosValorDiretos`.
- `studio.operadores`: inclui `naoContem`, `iniciaCom`, `naoIniciaCom`, `terminaCom`, `naoTerminaCom`, `regex` e `naoRegex`.