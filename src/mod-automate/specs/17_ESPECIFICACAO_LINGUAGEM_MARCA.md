# ESPECIFICACAO FORMAL EXAUSTIVA DA LINGUAGEM MARCA (`.marca`)

> **FICHA DE TABELA DOCUMENTAL (`TB-17`)**
> - **Arquivo:** `docs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md` | **Categoria:** `Especificacao Formal de Linguagem & Runtime`
> - **Identidade:** Linguagem **Marca (`.marca`)** (nome oficial da DSL anteriormente referenciada como `JusGovAutomate` / `.jg`).
> - **Publico-Alvo:** Humanos, engenheiros de automacao e IAs que precisem ler, projetar, validar ou **transpilar outras linguagens** (JavaScript, TypeScript, Python/Playwright/Selenium, AutoHotkey, Power Automate Desktop, UiPath) para pacotes `.md` ou `.json` 100% executaveis no runtime e editaveis no Studio Visual do JusGovBR.
> - **Documentos Irmaos Obrigatorios:**
>   - Formato `.md` (Literate RPA): `docs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md` (`TB-18`)
>   - Formato `.json` (AST / Schema Nativo): `docs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md` (`TB-19`)

---

## 1. VISAO GERAL, FILOSOFIA E GARANTIAS DO RUNTIME

**Marca** e uma linguagem declarativa, orientada a objetos de contexto, reativa a eventos de janela/DOM e com concorrencia estruturada, projetada para rodar com seguranca dentro do navegador (Chrome Manifest V3) **sem `eval`, sem `new Function` e sem execucao arbitraria de JavaScript nao sancionado**.

### 1.1 Principios Arquiteturais Inegociaveis
1. **Zero `eval` / 100% AST Declarativa:** Todo codigo escrito em blocos textuais (```` ```jg ```` / ```` ```marca ````) e compilado pelo `JusGovAutomateParserMd` (`src/mod-automate/automate-parser-md.js`) para uma Arvore Sintatica Abstrata (AST) em JSON de passos declarativos executados pelo `JusGovAutomateMotorFluxo` (`src/mod-automate/automate-motor-fluxo.js`).
2. **Isolamento por Contexto (Encapsulamento POO):** Cada site ou sistema alvo e um **Contexto** (`id` unico). Contextos distintos nunca colidem em objetos DOM, subtelas ou variaveis internas; comunicam-se entre si apenas por **Variaveis Globais Compartilhadas** (com semaforo atomico) ou chamadas explicitas `contextoAlvo::subfluxo`.
3. **Execucao Multi-Contexto Paralela:** Contextos diferentes executam simultaneamente em paralelo, cada qual com sua propria maquina de estados e arvore de tarefas paralelas.
4. **Concorrencia Estruturada (Zero Tarefas Orfas):** Todo ramo paralelo (`PARALLEL`) e toda chamada paralela (`CALL_SUBFLOW` com `execucaoParalela: true`) registra-se numa arvore pai->filho. Ao encerrar, abortar ou vencer um `race`, todos os filhos descendentes sao cancelados em cascata.
5. **Anti-Abort por Padrao:** Erros em passos individuais respeitam politica configuravel (`continuar`, `abortar`, `capturar`) e `autoRetry`, evitando quedas silenciosas ou congelamentos; existe watchdog de seguranca por passo (padrao `25000ms`).
6. **Isomorfismo Codigo <-> Fluxograma <-> JSON:** Todo fluxo valido em Marca pode ser representado equivalentemente em codigo textual (`.md`), fluxograma visual no Studio (`automate-studio-visual.js`) e AST JSON (`.json`).

---

## 2. MODELO DE EXECUCAO: CONTEXTOS, ESCOPOS E SUBTELAS

### 2.1 Contexto (Unidade Raiz)
Um Contexto define o ambiente completo de uma automacao:
- `id` (UID): Identificador alfanumerico (`[a-zA-Z0-9_-]+`), ex.: `pje_trf1_1g`. Editavel nas configuracoes do contexto com verificacao de unicidade.
- `nome`: Descricao legivel apresentada na interface.
- `habilitado`: `true` ou `false`.
- `escopoExecucao`:
  - `global_browser` (padrao): A automacao atua no navegador inteiro sobre qualquer guia compativel com `urlsBase`.
  - `guia_mestre`: A automacao atua exclusivamente na guia onde foi iniciada e nas guias filhas abertas a partir dela.
- `modoPartida`:
  - `manual_guia` (padrao): Usuario inicia manualmente pelo botao `Iniciar` (popup ou minipopup).
  - `auto_url`: Inicia automaticamente ao detectar uma URL correspondente a `dominiosAutoAtivacao` / `urlsBase`.
- `permitirExecucoesParalelas`: Controla se multiplas instancias do mesmo contexto podem rodar simultaneamente (`false` = execucao unica por contexto).
- `urlsBase`: Lista de URLs raiz (ex.: `https://pje1g.trf1.jus.br/`). Rotas relativas nas subtelas (`/pje/...` ou `./pje/...`) herdam automaticamente todos os dominios de `urlsBase`.

### 2.2 Subtelas, Subframes, Regioes e Estados Declarativos
Dentro de um Contexto, a navegacao e particionada em:
- **Subtela (`tipoContainer: "janela"`):** Rota especifica de pagina/SPA (com `rotas[]` e `excluirRotas[]` suportando curingas `*`). Pode ter `paiSubtelaId` para hierarquia logica (ex.: `Win_Consulta-Processo` filha de `Win_Painel-Interno`).
- **Subframe (`tipoContainer: "iframe"`):** Iframe isolado dentro de uma subtela.
- **Regioes (`subframesRegioes[]`):** Recortes nomeados (`div`, `iframe`, `section`) identificados por seletor CSS/XPath.
- **Estados Declarativos (`estadosSubtela[]`):** Variaveis derivadas automaticamente ao chamar `READ_SUBTELA_STATES` (`subscreen.read("subtelaId")`), extraindo valores de `objeto_dom`, `url` ou `titulo` com `regex` e `grupo`.

---

## 3. SISTEMA DE TIPOS, ESCOPOS DE VARIAVEIS E LOCKS

### 3.1 Tipos de Dados
| Tipo | Descricao | Exemplos |
| :--- | :--- | :--- |
| `string` | Texto UTF-8 | `"Certidao"`, `"${Var_CNJ}"` |
| `number` | Numero real ou inteiro (virgula decimal convertida via `toNumber`) | `0`, `42`, `3.14` |
| `boolean` | Logico | `true`, `false` |
| `date` | Data/hora (`Date`, parseia `DD/MM/AAAA [HH:MM[:SS]]` e ISO-8601) | `date.today()`, `date.parse("15/08/2026")` |
| `list<T>` | Array ordenado de valores | `list.create()`, `web.readAll(...)` |
| `record` | Objeto chave-valor (JSON / linha de tabela) | `{ "ok": true }` |
| `table` | Lista de registros (`ctx.matrizes[id]`) consultavel via `table.<id>.lookup` | `tabelaMenuMovimentos` |
| `matrix` | Matriz nomeada ou N-dimensional (`__matrizNomeada: true`, `dimensoes[]`, `dados{}`) | `matrix.create(...)` |
| `tabRef` | Referencia a guia do navegador para `tab.on(...)` | `tabAutos` |
| `error` | Objeto/mensagem de erro capturado em `TRY_CATCH` / `ERROR_BLOCK` | `v_LastError` |

### 3.2 Os 5 Escopos de Variaveis (Regra de Resolucao)
A resolucao de nomes em expressoes e comparacoes segue ordem estrita de prioridade:

1. **Variaveis Locais da Rotina (Maior Prioridade):**
   - Declaradas em `parametrosEntrada` do comando/funcao (ex.: `procId, modo = "Sequencial"`), ou recebidas em `variaveisLocais` (como `variavelItem` de `LOOP_FOREACH`, `variavelIndice` de `LOOP_RANGE`, `variavelErro` de `TRY_CATCH`, ou argumentos de `CALL_SUBFLOW`).
   - **Isolamento estrito:** Existem apenas durante a execucao daquela chamada de rotina. Nunca vazam para o contexto externo.
2. **Variaveis Globais Comuns do Contexto (`estadoInicial.variaveis` / `this.<nome>`):**
   - Variaveis escalares declaradas no contexto (convencao `Var_*` ou `v_*`).
   - Sao as unicas que podem ser alvo de atribuicao manual direta (`SET_VAR`, `EVAL_EXPRESSION`, `VAR_INC`, `VAR_DEC`) e selecionadas como `retornoSaida` de um comando.
3. **Variaveis Globais Associadas a Objetos DOM (`variaveisVinculadasDom` / `BIND_VAR_DOM`):**
   - Espelham continuamente uma propriedade/atributo de um **Objeto DOM existente** de uma janela (`Text`, `Own Text`, `value`, `number`, `hasnumber`, `exists`, `count`, `pagetitle`, `hidden`, `href`, `src`, `title`, `checked`, `disabled`, etc.).
   - Atualizam reativamente (`eventos: "auto"` ou lista explicita como `change,input,mutate`) e podem disparar uma sub-rotina (`aoMudarRotina`) e aplicar filtro `regex`.
   - **Nao** podem receber atribuicao escalar direta (seu valor pertence ao objeto DOM).
4. **Variaveis Internas com Semaforo (`variaveisInternasSemaforo`):**
   - Variaveis do contexto protegidas por lock interno (`ctx:<ctxId>:<nome>`) com `modo` (`rwlock`, `rwlock_intent`, `mutex`), `maxPermissoes`, `esperaSeg` (`-1` = espera indefinida), `leaseMs` (padrao `15000ms`).
5. **Variaveis Globais Compartilhadas Multi-Contexto (`variaveisGlobaisPreDefinidas`):**
   - Acessadas exclusivamente via `GLOBAL_GET` / `GLOBAL_SET` (ou apelidos locais em `variaveisGlobaisAssociadas`).
   - Sincronizadas no Service Worker via **Async Lock (Mutex 1:1 + Deferred Barrier)**, com versionamento (`versaoEsperada`), `aguardarMudanca`, `desdeVersao`, `desdeTimestamp`, `retencaoEscritaMs`, `chaveAcesso` e operacoes `definir` (`set`) ou `se_diferente` (`ifDifferent`).
   - **Regra de Seguranca:** Uma variavel global **deve estar pre-definida**; tentativas de ler/gravar globais nao pre-definidas sao bloqueadas (`GLOBAL_NAO_PRE_DEFINIDA`).

### 3.3 Interpolacao de Strings e Caminhos Multidimensionais
- **Interpolacao:** Qualquer string em parametros de instrucao suporta `${NomeVariavel}` (ex.: `"Processo ${Var_CNJ} concluido"`).
- **Acesso Multidimensional em Expressoes `fx`:** Suporta ponto e colchetes com indices numericos (incluindo negativos como `lista[-1]`), chaves string (`matriz["Linha1"]["Col2"]`), ou variaveis como indice (`matriz[chaveDinamica]`).
- **Referencias entre colchetes com arroba:** `[@NomeComEspacoOuEspecial]` resolve identificadores com caracteres especiais no tokenizador de expressoes.

---

## 4. OBJETOS DOM, SELETORES E INSPECAO AO VIVO

### 4.1 Definicao de Objeto DOM
Cada objeto reside em `repositorioObjetos[id]` (convencao `Obj_*`):
- `id`: UID do objeto (ex.: `Obj_BtnEncaminhar`).
- `contextoId`: UID do contexto dono.
- `subtelaId`: Subtela/Subframe onde o objeto existe (ou vazio para raiz do contexto).
- `descricao`: Descricao legivel.
- `cardinalidade`: `unico` (`1:1`), `lista` (`1:N`), ou indice fixo/variavel.
- `indicePadrao`: Indice padrao opcional (`1`, `last`, `${i}`).
- `desabilitado`: Se `true`, o objeto e tratado como ausente/ignorado em passos que o referenciam (em `IF`, avalia como ausente sem erro).
- `seletores`: Array ordenado de estrategias de localizacao. **Avaliado do 1o ao ultimo; o 1o que localizar elemento vence.**

### 4.2 Tipos de Seletores Suportados
| Tipo | Sintaxe / Exemplo | Comportamento no Runtime e Validador |
| :--- | :--- | :--- |
| `CSS` | `#btnSalvar`, `.titulo-topo`, `input[name="cpf"]` | `querySelectorAll` cross-frame. Suporta combinador `>>` para travessia de iframes aninhados (ex.: `iframe#ngFrame >> iframe#frame-tarefa >> .box`). |
| `XPATH` | `//*[normalize-space(text())="Assinar"]` | `document.evaluate(..., ORDERED_NODE_SNAPSHOT_TYPE)` cross-frame. |
| `TEXT` | `2308665201 - Certidao de Intimacao` | Modo `Text (Texto exato)`. Convertido internamente para XPath equivalente (`normalize-space(text())`, `normalize-space(.)` ou `@value`). |
| `QSA_TEXT` | `Array.from(document.querySelectorAll('span')).find(el => (el.value \|\| el.textContent \|\| '').trim().toLowerCase() === 'valor')` | Modo `querySelectorAll (Tag + Text/Value)`. Avaliado de forma segura sem `eval` extraindo tag e texto alvo. |

### 4.3 Notacao de Indice e Qualificacao em Codigo
- `obj.Obj_Item[1]`: 1o elemento correspondente (base 1 na notacao amigavel de objeto).
- `obj.Obj_Item[last]`: Ultimo elemento correspondente.
- `Win_Pai.Win_Filha.Obj_Item[1]`: Referencia totalmente qualificada por hierarquia de subtelas.
- `__page__`: Pseudo-objeto reservado representando a pagina atual (usado para `pagetitle`, URL, etc.).

### 4.4 Propriedades, Funcoes e Eventos de Objeto
- **Atributos/Propriedades extraiveis (`web.read` / `GET_ELEMENT_DETAIL` / `BIND_VAR_DOM`):**
  `exists`, `count`, `pagetitle`, `PageTitle`, `tag`, `Text`, `Own Text`, `number`, `hasnumber`, `hidden`, `id`, `class`, `role`, `title`, `style`, `value`, `href`, `src`, `name`, `checked`, `disabled`, `selected`, `aria-label`, `data-id`, `innerHTML`, ou qualquer atributo HTML via nome exato.
- **Funcoes de Objeto (inspecao/acao):**
  `click()`, `focus()`, `blur()`, `scrollIntoView()`, `select()`, `submit()`, `getText()`, `getAttribute()`, `exists()`, `count()`.

---

## 5. GRAMATICA FORMAL DA LINGUAGEM MARCA (BLOCOS `jg` / `marca`)

### 5.1 Lexico e Regras Basicas
- **Comentarios:** Linhas iniciadas por `//` ou `#` viram `{ "acao": "COMMENT", "texto": "..." }`.
- **Desabilitar instrucao sem apagar:** Prefixo `off ` ou `disable ` antes de qualquer bloco ou linha (ex.: `off web.click(obj.Obj_Botao)` -> `desabilitado: true`).
- **Ponto e virgula `;`:** Opcional ao final de cada instrucao.
- **Estilo de blocos:** Aceita chaves estilo C/JS (`{ ... }`) **e** estilo Pascal/Estruturado (`then ... begin ... end`, `end if`, `end while`, `end case`, `end for`, `end try`, `end region`).
- **Idioma flexivel:** Aceita palavras-chave canonicas em ingles (`if`, `else if`, `else`, `while`, `for`, `switch`, `case`, `default`, `try`, `catch`, `parallel`, `branch`, `with lock`, `return`, `break`, `continue`, `throw`, `stop`) e aliases em portugues (`se ... entao`, `senao se`, `senao`, `clicar em`, `variavel X recebe texto de Y em auto`).

### 5.2 Estruturas de Controle (EBNF Simplificada)
```ebnf
Programa       := { Comentario | Regiao | Bloco | Instrucao } ;
Regiao         := "region" String "{" Programa "}" ;
Bloco          := BlocoIf | BlocoSwitch | BlocoWhile | BlocoLoop | BlocoForEach
                | BlocoForRange | BlocoTry | BlocoRetry | BlocoParallel
                | BlocoLock | BlocoTabOn | BlocoOnce ;

BlocoIf        := "if" "(" Expr ")" "{" Programa "}"
                  { "else if" "(" Expr ")" "{" Programa "}" }
                  [ "else" "{" Programa "}" ] ;

BlocoSwitch    := "switch" "(" Expr ")" "{"
                  { ("case" [ "==" | "~" | "^" ] String ":"
                   | "case" ("contains" | "startsWith" | "isEmpty") "(" [Args] ")" ":"
                   | "default" ":") Programa }
                  "}" ;

BlocoWhile     := "while" "(" Expr ")" [ "max=" Int ] "{" Programa "}" ;
BlocoLoop      := "loop" Ident "{" Programa "}" ;
BlocoForEach   := "for" "(" [ "var" | "let" | "const" ] Ident ("of" | "in") Expr ")" "{" Programa "}" ;
BlocoForRange  := "for" "(" Ident "=" Expr ".." Expr ")" "{" Programa "}" ;
BlocoTry       := "try" [ String ] [ "onError=" ("continue" | "ignore" | "abort") ] "{" Programa "}"
                  [ "catch" [ "(" Ident ")" ] "{" Programa "}" ] ;
BlocoRetry     := "retry" "(" [Args] ")" "{" Programa "}" ;
BlocoParallel  := "parallel" [ "(" [Args] ")" ] "{" { "branch" "{" Programa "}" } "}" ;
BlocoLock      := "with" "lock" "(" VarRef [ "," Mode ] ")" "{" Programa "}" ;
BlocoTabOn     := "tab.on" "(" TabRef ")" "{" Programa "}" ;
BlocoOnce      := "oncePerKey" "(" Expr ")" "{" Programa "}" ;
```

### 5.3 Precedencia e Operadores em Expressoes Declarativas (`fx`)
Tokenizador e avaliador em `automate-parser-md.js`:
1. **Parenteses e Chamadas de Funcao:** `( ... )`, `func(a, b, ...)`
2. **Unarios:** `!`, `NOT`, `-`
3. **Multiplicativos:** `*`, `/`, `%`
4. **Aditivos e Concatenacao:** `+`, `-`, `&` (concatenacao estilo Excel/Power Fx)
5. **Relacionais e Padroes:**
   - Igualdade/Desigualdade: `==`, `===`, `=`, `!=`, `!==`, `<>`
   - Ordem numerica/data: `>`, `<`, `>=`, `<=`
   - Texto/Regex inline: `~=` (contem case-insensitive), `^=` (comeca com), `$=` (termina com), `~/` (regex match)
6. **Logicos:** `&&` / `AND`, `||` / `OR`

### 5.4 Semantica de Comparacoes Estruturadas (`IF_CONDITION` / `LOOP_WHILE`)
Quando uma condicao e estruturada (sem `fx` livre), o motor suporta:
- **Operadores:** `igual` (`==`), `diferente` (`!=`), `contem`, `comecacom` (`startswith`), `terminacom` (`endswith`), `regex`, `maior` (`>`), `menor` (`<`), `maiorigual` (`>=`), `menorigual` (`<=`), `truthy` (`nao_vazio`), `falsy` (`vazio`), `existeElemento`, `naoExisteElemento`, `paginaContemTexto`, `paginaNaoContemTexto`.
- **Lado Esquerdo:** `condicao.variavel` (resolvida primeiro em `variaveisLocais`, depois em `obterVariavel`, abrangendo locais, globais comuns e globais vinculadas a objetos) ou `condicao.esquerda` / `condicao.esquerdo` (interpolado).
- **Lado Direito:**
  - **Modo Variavel (`condicao.direitaVariavel`):** Compara dinamicamente contra outra variavel (local, global comum ou global vinculada a objeto), sem transformar o nome em string literal.
  - **Modo Valor (`condicao.direita` / `condicao.direito`):** Valor literal (com suporte a interpolacao `${Var}`).

---

## 6. BIBLIOTECA PADRAO DE FUNCOES `fx` (EXPRESSOES PURAS)

Todas disponiveis dentro de `EVAL_EXPRESSION`, `SET_VAR` (`fx`), `IF_CONDITION` (`fx`) e `LOOP_WHILE` (`fx`). Case-insensitive; prefixos `str.` e `math.` sao opcionais.

### 6.1 Coercao, Validacao e Logica
| Funcao | Assinatura | Retorno / Semantica |
| :--- | :--- | :--- |
| `isBlank` / `isEmpty` / `isBlankOrError` | `isBlank(v)` | `true` se `undefined`, `null`, string vazia/espacos ou array vazio |
| `isError` | `isError(v)` | `true` se objeto de erro (`Error`, `__isError`, `.code`) |
| `toString` / `text` | `toString(v)` | Converte para string (nulo vira `""`) |
| `toNumber` / `number` / `value` | `toNumber(v)` | Converte para numero (troca `,` por `.`; fallback `0`) |
| `toInt` / `int` / `trunc` | `toInt(v)` | Parte inteira truncada |
| `toBoolean` | `toBoolean(v)` | `true` para `true`, `1`, `"true"`, `"1"` |
| `parseInt` / `parseFloat` | `parseInt(s, base=10)` / `parseFloat(s)` | Conversao numerica explicita |
| `if` | `if(cond, valTrue, valFalse)` | Operador ternario declarativo |
| `coalesce` | `coalesce(a, b, ...)` | Primeiro argumento nao-nulo e nao-vazio |
| `switch` | `switch(alvo, k1, v1, k2, v2, [padrao])` | Selecao funcional inline |
| `in` | `in(alvo, v1, v2, ...)` | `true` se `alvo` igual (como string) a algum item |
| `between` | `between(n, min, max)` | `true` se `min <= n <= max` |
| `list` | `list(a, b, ...)` | Constroi array literal `[a, b, ...]` |

### 6.2 Strings (`str.*`)
| Funcao | Assinatura | Retorno |
| :--- | :--- | :--- |
| `trim` | `trim(s)` | Remove espacos nas pontas |
| `upper` / `lower` | `upper(s)` / `lower(s)` | Maiusculas / Minusculas |
| `titleCase` | `titleCase(s)` | Primeira letra de cada palavra maiuscula |
| `len` | `len(sOuLista)` | Comprimento de string ou tamanho de array |
| `contains` | `contains(s, sub)` | Busca substring case-insensitive |
| `startsWith` / `endsWith` | `startsWith(s, pre)` / `endsWith(s, suf)` | Prefixo/sufixo case-insensitive |
| `indexOf` | `indexOf(s, sub)` | Indice da 1a ocorrencia ou `-1` |
| `charAt` | `charAt(s, idx)` | Caractere na posicao `idx` |
| `left` / `str.left` | `str.left(s, n)` | Primeiros `n` caracteres |
| `right` / `str.right` | `str.right(s, n)` | Ultimos `n` caracteres |
| `substr` / `slice` | `slice(sOuArr, ini, [fim])` | Fatia de string ou array |
| `replace` | `replace(s, antigo, novo)` | Substitui todas as ocorrencias literais |
| `replaceRegex` | `replaceRegex(s, padrao, novo, flags="g")` | Substituicao via Regex |
| `split` / `join` | `split(s, sep=",")` / `join(arr, sep=", ")` | Quebra / Junta strings |
| `padLeft` / `padRight` | `padLeft(s, tam, char="0")` / `padRight(s, tam, char=" ")` | Preenchimento |
| `onlyDigits` | `onlyDigits(s)` | Mantem apenas digitos `0-9` |
| `normalizeSpaces` | `normalizeSpaces(s)` | Colapsa espacos multiplos em 1 espaco + trim |
| `format` | `format("Ola {0}, proc {1}", a, b)` | Formatacao posicional `{0}`, `{1}` |

### 6.3 Expressoes Regulares (`regex.*`)
| Funcao | Assinatura | Retorno |
| :--- | :--- | :--- |
| `regex.escape` | `regex.escape(s)` | Escapa metacaracteres Regex |
| `regex.parse` / `regexExtract` | `regex.parse(s, padrao, grupo=0, ignoreCase=false)` | Texto do grupo capturado ou `""` |
| `regex.match` / `regexMatch` | `regex.match(s, padrao, ignoreCase=false)` | Booleano |
| `regex.matchAll` | `regex.matchAll(s, padrao, ignoreCase=false)` | Array de todos os matches |
| `regex.replace` | `regex.replace(s, padrao, subst, ignoreCase=false)` | String substituida globalmente |

### 6.4 Matematica (`math.*`)
`sum(...)`, `min(...)`, `max(...)`, `avg(...)`, `abs(n)`, `floor(n)`, `ceil(n)`, `round(n)`, `trunc(n)`, `pow(a, b)`, `sqrt(n)`, `mod(a, b)`, `clamp(n, min, max)`, `toFixed(n, casas=2)`, `random(min=0, max=1)`.

### 6.5 Datas (`date.*`)
| Funcao | Assinatura | Retorno |
| :--- | :--- | :--- |
| `date.today()` | `date.today()` | Objeto `Date` de hoje as `00:00:00` |
| `date.now()` | `date.now()` | Objeto `Date` com data e hora atuais |
| `date.parse(s)` | `date.parse("28/10/2026 06:28")` | `Date` (aceita `DD/MM/AAAA [HH:MM[:SS]]` ou ISO) ou `null` |
| `date.diff(d1, d2, unid="days")` | `date.diff(d1, d2, "days"\|"hours"\|"minutes"\|"seconds")` | Diferenca inteira `d2 - d1` |
| `date.compare(d1, d2)` | `date.compare(d1, d2)` | `-1`, `0` ou `1` |

---

## 7. CATALOGO COMPLETO DE APIS E PRIMITIVAS DE INSTRUCAO

### 7.1 Automacao Web & DOM (`web.*`, `dom.*`, `ui.*`, `net.*`)
| Sintaxe Marca (`.md`) | Acao AST (`.json`) | Descricao |
| :--- | :--- | :--- |
| `web.click(obj.X)` ou `obj.X.click()` ou `clicar em X` | `CLICK` | Clica no objeto DOM; opcionalmente salva sucesso em `variavelResultado`. |
| `web.check(obj.X)` | `CLICK_IF_UNCHECKED` | Marca checkbox somente se desmarcado. |
| `web.fill(obj.X, "texto")` | `POPULATE_TEXT` | Preenche input/textarea disparando eventos `input`/`change`. |
| `this.v = web.read(obj.X, "Own Text")` | `GET_ELEMENT_DETAIL` | Le atributo/propriedade (`Text`, `Own Text`, `value`, `number`, `hasnumber`, `exists`, `count`, `pagetitle`, etc.). Atalhos: `web.text`, `web.number`, `web.count`, `web.hasnumber`, `web.exists`, `web.title`. |
| `this.lista = web.readAll(obj.X, "Text")` | `WEB_READ_ALL` | Le lista de valores de todos os elementos correspondentes ao seletor. |
| `web.clickMatching(obj.X, "regex", attr="title", excludeRegex="", delayMs=120)` | `WEB_CLICK_MATCHING` | Clica em todos os elementos cujo atributo casa com a regex. |
| `web.clickText(obj.Menu, "Texto")` | `CLICK_LINK` / `WEB_CLICK_TEXT` | Clica em link/item de menu por texto. |
| `web.hover(obj.X)` | `HOVER_ELEMENT` | Simula `mouseover`/`mouseenter` no elemento. |
| `web.sendKeys("Enter", target=obj.X)` | `SEND_KEYS` | Envia tecla ao elemento focado ou alvo. |
| `web.wait(obj.X, 10000)` | `WAIT_ELEMENT` | Aguarda elemento existir no DOM ate `timeoutMs`. |
| `web.waitGone(obj.X, 12000)` | `WAIT_NOT_ELEMENT` | Aguarda elemento desaparecer (ex.: ampulheta/spinner). |
| `web.waitContent("texto", target=obj.X, timeoutMs=10000)` | `WAIT_WEB_CONTENT` | Aguarda texto aparecer na pagina ou objeto. |
| `this.ok = web.contains("texto", target=obj.X)` | `IF_WEB_CONTAINS` | Verifica se pagina/objeto contem texto ou regex. |
| `web.navigate("https://...")` | `NAVIGATE_URL` | Navega a guia atual para a URL. |
| `bind(this.Var, obj.X, "Text", event="auto", routine="Cmd_Y", regex="...")` | `BIND_VAR_DOM` | Vincula variavel ao objeto DOM reativamente. |
| `subscreen.read("Win_X")` | `READ_SUBTELA_STATES` | Avalia todos os estados declarativos da subtela. |
| *(AST)* | `DOM_WAIT_CHANGE`, `UI_ENSURE_OPEN`, `UI_ENSURE_CLOSED`, `NET_AFTER_ACTION` | Primitivas reativas avancadas de mudanca DOM, abertura/fechamento idempotente de paineis e espera pos-rede. |

### 7.2 Navegador, Guias e Clipboard (`browser.*`, `tab.*`, `clipboard.*`)
- **`browser.<metodo>(alvo, valor)` (`BROWSER_ACTION`):**
  - Leitura: `browser.url()`, `browser.domain()`, `browser.title()`, `browser.storageGet("chave")`, `browser.cookieGet("nome")`.
  - Navegacao/Janela: `browser.reload()`, `browser.back()`, `browser.forward()`, `browser.scrollTo(x, y)`, `browser.openTab("url")`, `browser.closeTab("padraoUrl")`.
  - Elemento: `browser.scrollIntoView(obj.X)`, `browser.focus(obj.X)`, `browser.blur(obj.X)`, `browser.selectOption(obj.Sel, "val")`, `browser.storageSet("chave", "val")`.
- **Multi-Guias (`tab.*`):**
  - `this.ok = tab.check("padraoUrl", obj.X, regex="...", expected="${Var}", mode="equal"|"notEqual"|"always")` (`TAB_CHECK_MATCH`).
  - `tab.action("padraoUrl", target=obj.X, regex="...", expected="${Var}", mode="notEqual", action="clickAndClose"|"fill"|"close", actionTarget=obj.Btn, ifVar="Var_Cond", text="...")` (`TAB_ACTION_MATCH`).
  - `tab.on(tabRef) { ... }` (`TAB_SCOPE`), alem de `CREATE_TAB`, `CLOSE_TAB`, `ATTACH_TAB`.
- **Clipboard (`clipboard.*`):**
  - `this.txt = clipboard.get()` (`CLIPBOARD_GET`), `clipboard.set("texto")` (`CLIPBOARD_SET`), `clipboard.clear()` (`CLIPBOARD_CLEAR`).

### 7.3 Dialogos, Mensagens e Barra de Status (`dialog.*`, `msgbox`, `status`)
- `status("Lendo autos...")` (`SET_STATUS`): Atualiza substatus na barra flutuante.
- `msgbox("Mensagem")` ou `this.ok = msgbox("Confirmar?")` (`MSGBOX`): Alerta ou confirmacao JS.
- `this.btn = dialog.message("Titulo", "Msg", buttons="OK|Cancelar", timeout=30)` (`DIALOG_MESSAGE`).
- `this.val = dialog.input("Titulo", "Msg", default="", button="v_Btn")` (`DIALOG_INPUT`).
- `this.item = dialog.select("Titulo", "Msg", items="v_Lista", fixed="Op1,Op2", button="v_Btn")` (`DIALOG_SELECT_LIST`).
- `this.dt = dialog.date("Titulo", "Msg", default="", button="v_Btn")` (`DIALOG_DATE`).
- `this.btn = dialog.form("Tela_Config")` (`DIALOG_FORM`): Abre formulario compacto declarado em `telasDialogo`.

### 7.4 Variaveis, Listas, Matrizes, Tabelas, JSON, Regex e Datas
- **Variaveis:** `this.x = "val"` (`SET_VAR`), `this.x = a + b` (`EVAL_EXPRESSION`), `this.x += 1` (`VAR_INC`), `this.x -= 1` (`VAR_DEC`), `MATH_TRUNC`, `MATH_RANDOM`, `date.offset(base, dias)` (`COMPUTE_DATE_OFFSET`).
- **Listas:** `list.create()` (`LIST_CREATE`), `LIST_CLEAR`, `list.add(v, item)` (`LIST_ADD`), `LIST_REMOVE`, `LIST_SORT`, `LIST_REVERSE`, `LIST_SHUFFLE`, `list.unique(v)` (`LIST_UNIQUE`), `list.merge(a, b)` (`LIST_MERGE`), `LIST_COMMON`, `LIST_SUBTRACT`, `LIST_FILTER`.
- **Matrizes e Tabelas:**
  - `this.m = matrix.create("Linha,Coluna")` / `matrix.set(this.m, k1, k2, val)` / `this.v = matrix.get(this.m, k1, k2)` (`MATRIX_OP`).
  - `this.achou = table.MinhaTabela.lookup("Coluna", "${Val}", operator="equal"|"contains"|"startsWith", map="ColA->VarA,ColB->VarB")` (`TABLE_LOOKUP`).
- **JSON e Regex:** `JSON_PARSE`, `JSON_STRINGIFY`, `regex.parse(this.src, "rx", 1)` (`REGEX_PARSE`), `regex.replace(this.src, "rx", "sub")` (`REGEX_REPLACE`).

### 7.5 Sub-rotinas, Eventos, Semaforos e IPC
- **Sub-rotinas:** `this.res = this.Cmd_Sub(arg1, chave=val)` ou `call Cmd_Sub()` (`CALL_SUBFLOW`). Suporta chamadas inter-contexto `OutroCtx::Cmd_Sub` em modo `local_isolado` ou `aba_remota`, sequencial (padrao) ou paralela (`paralelo=true`).
- **Eventos:** `dispararEvento("Evt_Nome")` / `CALL_EVENT Evt_Nome` (`CALL_EVENT`), `EVENT_EMIT`, `EVENT_WAIT`.
- **Semaforos e Globais:** `global.get("g_X")` (`GLOBAL_GET`), `global.set("g_X", val, op="set"|"ifDifferent")` (`GLOBAL_SET`), `with lock(this.s_Lock, "exclusive") { ... }` (`SEMAPHORE_ACQUIRE` + `SEMAPHORE_RELEASE` automaticos), `SEMAPHORE_DELEGATE`, `SEMAPHORE_REVOKE`.
- **Controle e IPC:** `wait(300)` (`WAIT_MS`), `checkStop()` (`IF_STOP_REQUESTED`), `stop("motivo")` (`STOP_FLOW`), `return val` (`RETURN`), `throw "erro"` (`THROW_ERROR`), `DISPATCH_ACTION` (mensagem direta ao Service Worker), `SCOPE_CANCEL`, `GET_LAST_ERROR`.

---

## 8. SISTEMA DE EVENTOS (OBSERVERS REATIVOS)

### 8.1 Regra de Concorrencia de Eventos
- **Em relacao ao sistema externo:** Todo Evento sempre dispara em **Paralelo** ao fluxo principal. Um evento jamais para ou bloqueia outras rotinas fora dele (mesmo quando dispara apenas 1 comando).
- **Internamente ao Evento:** O campo `modoExecucao` (`sequencial` ou `paralelo`) controla exclusivamente se multiplos comandos listados dentro daquele mesmo Evento executam um apos o outro (`sequencial`) ou simultaneamente (`paralelo`).
- Suportam `eventoPai` (aninhamento, ex.: observar objeto somente apos abertura da janela) e `executarUmaVezPor` (deduplicacao por chave interpolada, ex.: `${_Processo_Agora_Tarefa}`).

### 8.2 Catalogo Completo de Eventos de Janela (13 tipos)
`abertura` (`load/route`), `pre_fechamento` (`beforeunload/pagehide`), `fechamento` (`unload/route_exit`), `refresh` (`navigation.reload`), `mudanca_conteudo` (`MutationObserver`), `navegacao` (`hashchange/popstate`), `mudanca_titulo` (`title_observer`), `foco` (`window.focus`), `perda_foco` (`window.blur`), `visibilidade` (`visibilitychange`), `redimensionar` (`window.resize`), `carregar_frame` (`iframe.load`), `ciclo_continuo` (`interval`).

### 8.3 Catalogo Completo de Eventos de Objeto (20 tipos)
`criacao` (`appear`), `remocao` (`disappear`), `click`, `dblclick`, `contextmenu`, `mudanca_conteudo` (`text`), `mudanca_atributo` (`attr`), `change`, `input`, `focus`, `blur`, `mouseover`, `keydown`, `keyup`, `submit`, `habilitado` (`!disabled`), `desabilitado` (`disabled`), `visivel` (`visible`), `oculto` (`hidden`), `contem_numero` (`hasNumber`).

---

## 9. REGRAS DE INTERFACE E ERGONOMIA DO STUDIO (PARA INTEROPERABILIDADE)

1. **Carregamento de Pacotes:** O Studio carrega exclusivamente arquivos `.md` e `.json` puros contidos em `src/mod-automate/pacotes/`. Contextos com nomes duplicados sao sufixados automaticamente com ` (1)`, ` (2)`, etc.
2. **Comandos:** Possuem campo unico `descricao` (sincronizado com `nome`), `retornoSaida` selecionavel dentre variaveis escalares existentes no contexto e `parametrosEntrada` com suporte a variaveis locais (ex.: `procId, modo = "Sequencial"`).
3. **Fluxograma Visual:** Blocos container (`IF_CONDITION`, `LOOP_WHILE`, `LOOP_FOREACH`, `TRY_CATCH`, `ERROR_BLOCK`, `PARALLEL`) abrem o inspetor inline **dentro da propria instrucao**, logo abaixo do cabecalho e antes dos ramos filhos.
4. **Popup:** Se o contexto definir `telasDialogo` ou `parametrosInicializacao.dialogoInicialId`, o botao de configuracao aparece ao lado de `Iniciar` enquanto a rotina estiver parada.

---

## 10. GUIA PRATICO DE TRANSPILACAO (OUTRAS LINGUAGENS -> MARCA)

Esta secao permite que uma IA ou desenvolvedor converta scripts de outras ferramentas diretamente para **Marca** com garantia de funcionamento no runtime do JusGovBR.

### 10.1 Tabela de Equivalencia Direta
| Conceito na Linguagem de Origem | Equivalente em Marca (`.md` / `jg`) | Equivalente em AST JSON |
| :--- | :--- | :--- |
| **Playwright/Puppeteer:** `await page.click('#btn')` | Declarar `Obj_Btn` em `## Objetos DOM` (`#btn`) + `web.click(obj.Obj_Btn)` | `{ "acao": "CLICK", "objeto": "Obj_Btn" }` |
| **Selenium:** `driver.find_element(By.XPATH, "//a").send_keys("oi")` | Declarar `Obj_Campo` (`XPATH`) + `web.fill(obj.Obj_Campo, "oi")` | `{ "acao": "POPULATE_TEXT", "objeto": "Obj_Campo", "texto": "oi" }` |
| **Playwright:** `page.frameLocator('#f1').locator('.ok')` | Seletor CSS com travessia: `iframe#f1 >> .ok` | `{ "tipo": "CSS", "expressao": "iframe#f1 >> .ok" }` |
| **JS/Python:** `const txt = el.innerText.trim()` | `this.v_Txt = web.read(obj.Obj_El, "Text")` + `this.v_Txt = trim(this.v_Txt)` | `GET_ELEMENT_DETAIL` + `EVAL_EXPRESSION` |
| **JS:** `if (a === b)` (duas variaveis) | `if (a == b) { ... }` | `{ "acao": "IF_CONDITION", "condicao": { "operador": "igual", "variavel": "a", "direitaVariavel": "b" }, "entao": [...], "senao": [...] }` |
| **JS:** `if (a === "ok")` (variavel vs literal) | `if (a == "ok") { ... }` | `{ "acao": "IF_CONDITION", "condicao": { "operador": "igual", "variavel": "a", "direita": "ok" }, "entao": [...], "senao": [...] }` |
| **JS:** `await Promise.allSettled([f1(), f2()])` | `parallel(mode="allSettled") { branch { this.f1() } branch { this.f2() } }` | `{ "acao": "PARALLEL", "modo": "allSettled", "ramos": [[...], [...]] }` |
| **JS/Python:** `try { ... } catch (e) { ... }` | `try "Bloco" onError="continue" { ... } catch (v_Err) { ... }` | `{ "acao": "TRY_CATCH", "variavelErro": "v_Err", "tentar": [...], "capturar": [...] }` |
| **AutoHotkey:** `MsgBox, Ola` / `Clipboard := x` | `msgbox("Ola")` / `clipboard.set("${x}")` | `MSGBOX` / `CLIPBOARD_SET` |
| **Power Automate:** `Wait for web page content` | `web.wait(obj.Obj_Alvo, 10000)` ou `web.waitContent("texto")` | `WAIT_ELEMENT` / `WAIT_WEB_CONTENT` |
| **UiPath:** `Lookup Data Table` | `this.ok = table.MinhaTab.lookup("Col", "${v}", map="Out->Var_Out")` | `TABLE_LOOKUP` |
| **Qualquer:** Loop com retry/backoff | `retry(times=3, waitMs=1000, backoff="exponential") { ... }` | `RETRY_BLOCK` |
| **Qualquer:** Mutex entre abas/contextos | Declarar em `## Globais Compartilhadas` + `with lock(g_Lock, "exclusive") { ... }` | `SEMAPHORE_ACQUIRE` ... `SEMAPHORE_RELEASE` |

### 10.2 Checklist de Validacao para Transpilacao por IA
1. **Nunca gerar seletores soltos dentro do codigo:** Todo elemento DOM deve ser declarado primeiro em `repositorioObjetos` (`## Objetos DOM`) com ID `Obj_*` e ao menos 1 seletor valido (`CSS` ou `XPATH`).
2. **Separar variaveis locais de globais:** Variaveis temporarias de parametro ficam em `parametrosEntrada`; variaveis persistentes do contexto ficam em `estadoInicial.variaveis` (`## Propriedades e Estado Inicial`); variaveis globais entre contextos ficam em `variaveisGlobaisPreDefinidas`.
3. **Nunca usar JS arbitrario (ex.: `.map()`, `.filter()`, `fetch()`, `setTimeout()`):** Substituir `setTimeout` por `wait(ms)`, `.map`/`.filter` por `LOOP_FOREACH` + `LIST_*`, regex por `regex.parse`/`regex.replace`, e manipulacao de string/data pelas funcoes da biblioteca `fx` (Secao 6).
4. **Limitar todo `while`:** Sempre informar `max=N` (`maxIteracoes`) para prevenir loops infinitos.
5. **Proteger pontos instaveis de rede/DOM:** Usar `web.wait` / `web.waitGone` antes de clicar ou ler, e envolver operacoes sujeitas a falha em `try ... catch` ou `retry(...)`.
6. **Usar `direitaVariavel` em JSON quando comparar duas variaveis:** Em JSON estruturado de `IF_CONDITION`/`LOOP_WHILE`, nunca colocar nome de variavel em `direita` (que e literal); usar `direitaVariavel`.