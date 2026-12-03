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