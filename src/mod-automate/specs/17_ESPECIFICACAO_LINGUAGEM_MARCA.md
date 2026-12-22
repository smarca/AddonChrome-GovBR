<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/specs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md
- Hash: bdb3f232f9b8bf523d0800650059cc4a
- Sign: c3245be1f09051cf894a237fba1f371bbdc9ebce9a91117317c5232b006922b5
- ============================================================================ -->

# MANUAL DEFINITIVO E ESPECIFICAÇÃO FORMAL EXAUSTIVA DA LINGUAGEM MARCA v2.3 (v26.1218.186-beta)

> **Propósito desta obra:** Guia completo - estruturado progressivamente como um livro de *"Aprenda a Programar"* - que leva o leitor desde o primeiro comando simples (nível leigo) até automações concorrentes, Shadow DOM, Statecharts, Programação Reativa, AST Normalizada + Motor Único AST em Chromium 159+ (zero bytecode - `ROOT-25` / `ADR-181`), tradução multi-linguagem e expressões simbólicas formais voltadas a especialistas, administradores de sistemas (SysAdmins/DBAs), agentes autônomos e IAs externas.
> **Compatibilidade:** 100% compatível com a arquitetura de 4 Níveis Pragmáticos (Zero Bytecode - `ROOT-25`), Motor Único AST cooperativo (`interpretador-ast.js`, `modo1_interpretado` com *Hot-Swap* ao vivo) em Topologia Dual-Plane (`automate-scheduler.js` + `hal-frame-router-sw.js` + `hal-tab-router-sw.js`), Ponte WIT (`ponte-wit-contexto.js` + `ponte-wit-webidl.js`), parser Literate RPA (`automate-parser-md.js`), Chrome MV3 (zero `eval`, zero `new Function`) e **100% agnóstico a sites** (nenhum domínio, seletor ou variável específica existe no código-fonte da extensão; tudo vive nos arquivos `.md`).

> **Definição Oficial Vigente - Marca v2.3 (`ADR-218`..`ADR-223` / `v26.1218.186-beta`):**
> - **Estilo Canônico:** Algoritmo Condensado + Blocos Pascal **`BEGIN ... END`** (obrigatório em múltiplas linhas; dispensado em instrução única; aceita `BEGIN` na mesma linha do cabeçalho: `IF cond THEN BEGIN`) + Parâmetros estilo **C++** + **`EXPR`** em atribuições + **100% das instruções e operadores-palavra em inglês MAIÚSCULO** + **zero `{ }`, zero `;` final e zero `await`**.
> - **Multi-Parâmetros Automáticos em Todos os Comandos Básicos (`ADR-221`):** `LET`/`VAR`/`CONST`, `EXPR`, `RETURN` (tupla Go/Python), `SWAP` (rotação cíclica N-way), `UNSET`/`DELETE`, `G.GET`/`G.SET`, `LOCK`/`UNLOCK` (multi-lock ordenado anti-deadlock), `WAIT` (`1.5s`/`500ms` ou `@_O1, @_O2`), `CLICK`, `FILL` (`@_C1 = "A", @_C2 = "B"`), `READ`, `CALL`, `PRINT`/`LOG`/`STATUS`/`STOP`/`ASSERT` e toda a biblioteca básica variádica (`text.*`, `math.*`, `type.*`, `logic.*`, `list.*`, `web.exists`/`notExists`, `obj.has`).
> - **Recursos das Melhores Linguagens Modernas (`ADR-219`..`ADR-222`):** `FOR` estilo C++ (`(init; cond; step)`, `(init; step; cond)`, multi-var por vírgula, `MAX = N`, range-based `:`, `OF`/`IN`, `1..10 STEP 2`), `GUARD ... ELSE` (Swift), `UNLESS ... THEN` (Ruby), `UNTIL ... DO` pré-testado e `REPEAT ... UNTIL` (Pascal), `ASSERT`, `DEFER` LIFO em `finally` (Go/Swift), `MATCH`/`SWITCH` (múltiplos casos, ranges `1..10`, guards `IF`, `~`, `^`, wildcard `CASE _:`), `FUNCTION` (tipos, defaults, destructuring e `...$__rest`), Lambdas `($__x) => expr`, List Comprehension Python (`[$__x * 2 FOR $__x IN 0..10 STEP 2 IF $__x BETWEEN 2 AND 8]`), Destructuring completo, Spread `...`, Interpolação nativa `$"..."` / `` `...${...}` ``, Comparações encadeadas (`0 < $__x <= 100`), `IF cond THEN a ELSE b` inline, `XOR`, `IN`/`NOT IN`, `BETWEEN ... AND ...`, `IS`/`IS NOT`, `??=`/`||=`/`&&=`, separadores `1_000_000`, durações `500ms`/`2s`/`1.5m`/`1h` e `BREAK`/`CONTINUE` com rótulo em `LOOP`.
> - **Switch Visual `PT-BR ⇄ EN-US`:** traduz exclusivamente a visualização no Studio, preservando código salvo, executado e exportado `.md` 100% em inglês (`en_US`).
---

## SUMÁRIO NAVEGÁVEL

* **PARTE I - APRENDA A PROGRAMAR EM MARCA (NÍVEL INICIANTE / LEIGO)**
  * [Capítulo 1 - Filosofia, Arquitetura Genérica e Garantias do Runtime](#capítulo-1--filosofia-arquitetura-genérica-e-garantias-do-runtime)
  * [Capítulo 2 - Primeiro Script, Anatomia de um Contexto e Símbolos de Tipo (Sigilos)](#capítulo-2--primeiro-script-anatomia-de-um-contexto-e-símbolos-de-tipo-sigilos)
  * [Capítulo 3 - Variáveis, Tipos, Os 5 Escopos, Condições e Funções em Variáveis](#capítulo-3--variáveis-tipos-os-5-escopos-condições-e-funções-em-variáveis)
  * [Capítulo 4 - Decisões e Repetições (Controle de Fluxo Completo)](#capítulo-4--decisões-e-repetições-controle-de-fluxo-completo)
  * [Capítulo 5 - Funções, Procedimentos, Parâmetros Opcionais e Flexibilidade Sintática](#capítulo-5--funções-procedimentos-parâmetros-opcionais-e-flexibilidade-sintática)
* **PARTE II - AMBIENTE WEB MODERNO, SELETORES, JANELAS E OBSERVADORES (INTERMEDIÁRIO)**
  * [Capítulo 6 - Objetos DOM, CSS Moderno, XPath Reverso e Auto-Cura Semântica](#capítulo-6--objetos-dom-css-moderno-xpath-reverso-e-auto-cura-semântica)
  * [Capítulo 7 - Shadow DOM, Iframes, Eventos Realistas, DOMRect, Dataset e WeakMap/WeakSet](#capítulo-7--shadow-dom-iframes-eventos-realistas-domrect-dataset-e-weakmapweakset)
  * [Capítulo 8 - Esperas Inteligentes vs. Waits em Milissegundos](#capítulo-8--esperas-inteligentes-vs-waits-em-milissegundos)
  * [Capítulo 9 - Existência e Controle de Objetos, Janelas, Subtelas e Múltiplas Abas](#capítulo-9--existência-e-controle-de-objetos-janelas-subtelas-e-múltiplas-abas)
  * [Capítulo 10 - Observadores Reativos em 2 Níveis (Zero-Polling) e Sistema de Eventos](#capítulo-10--observadores-reativos-em-2-níveis-zero-polling-e-sistema-de-eventos)
* **PARTE III - BIBLIOTECA PADRÃO, JS/TS AVANÇADO, TRADUTORES E DIFF (AVANÇADO)**
  * [Capítulo 11 - Catálogo Exaustivo da Biblioteca Padrão (StdLib Marca)](#capítulo-11--catálogo-exaustivo-da-biblioteca-padrão-stdlib-marca)
  * [Capítulo 12 - JavaScript / TypeScript Avançado Nativo e Blocos `code { ... }`](#-capítulo-12--javascript--typescript-avançado-nativo-e-blocos-code---)
  * [Capítulo 13 - Tradutores de 8 Linguagens, Merge Parcial e Diff Nativo](#capítulo-13--tradutores-de-8-linguagens-merge-parcial-e-diff-nativo)
* **PARTE IV - ENGENHARIA ULTRA-AVANÇADA PARA ESPECIALISTAS, SYSADMINS E DBAs**
  * [Capítulo 14 - Os 6 Paradigmas Nativos (POO, Eventos, Funcional, Reativo/Signals, FSM e JSON Schema)](#capítulo-14--os-6-paradigmas-nativos-poo-eventos-funcional-reativosignals-fsm-e-json-schema)
  * [Capítulo 15 - Concorrência, Semáforos Distribuídos, Web Locks, Watchdog e Failbacks Prioritários](#capítulo-15--concorrência-semáforos-distribuídos-web-locks-watchdog-e-failbacks-prioritários)
  * [Capítulo 16 - Arquitetura Interna Consolidada (4 Níveis Pragmáticos, Motor Único AST, Topologia Dual-Plane, WIT, Offscreen & Side Panel)](#capítulo-16--arquitetura-interna-consolidada-4-níveis-pragmáticos-motor-único-ast-topologia-dual-plane-wit-offscreen--side-panel)
* **PARTE V - ESPECIFICAÇÃO SIMBÓLICA FORMAL PARA AUTÔNOMOS E IAs + RECEITAS COMPLETAS**
  * [Capítulo 17 - Gramática Formal EBNF, Álgebra Simbólica de Tipos e Protocolo IA/Diff](#capítulo-17--gramática-formal-ebnf-álgebra-simbólica-de-tipos-e-protocolo-iadiff)
  * [Capítulo 18 - 5 Projetos Completos Prontos (Do Iniciante ao Engenheiro/SysAdmin)](#capítulo-18--5-projetos-completos-prontos-do-iniciante-ao-engenheirosysadmin)

---

# PARTE I - APRENDA A PROGRAMAR EM MARCA (NÍVEL INICIANTE / LEIGO)

> **Linguagem Base Oficial (`ROOT-23` / `ADR-061`):** **Marca** (fences `` ```marca ``) é a linguagem base única da plataforma. Todo fluxo criado no Studio é escrito e persistido em **Marca**; as demais 15 linguagens e dialetos (JavaScript, TypeScript, Python, Pascal, Pascal OO, C, C++, C#, Java, VBScript, Fórmulas Reativas, Automação Externa, CSS, Markdown, JSON) servem para **importação e tradução automática** para esta base canônica.

## Capítulo 1 - Filosofia, Arquitetura Genérica e Garantias do Runtime

A **Linguagem Marca** (também chamada de **JavaScript/TypeScript OO Estendido do JusGovBR**) foi desenhada para unir dois mundos que normalmente se excluem:

1. **Simplicidade para quem está começando:** qualquer pessoa consegue ler um fluxo e entender imediatamente o que é uma variável (`$Nome`), o que é um botão na tela (`@BotaoSalvar`), o que é uma janela (`#TelaCadastro`), o que é um evento (`%AoAbrir`) e o que é uma ação ou função (`salvarDados()`).
2. **Poder completo para engenheiros, SysAdmins, DBAs e IAs:** suporta recursos modernos de JavaScript e TypeScript, Shadow DOM, XPath reverso, Observadores Reativos sem polling, Statecharts (Máquinas de Estado), Signals reativos, Semáforos distribuídos com CAS/Fila JSON, validação por JSON Schema, AST Normalizada + Closures V8 CWS-Safe (zero bytecode), tradução automática de 15 linguagens/dialetos externos e aplicação nativa de patches Diff.

### 1.1 Garantias Inegociáveis da Plataforma

| Garantia | Como funciona na prática |
| :--- | :--- |
| **100% MV3-Safe (Zero `eval`)** | Nenhuma instrução executa `eval()` ou `new Function()`. Todo código JS/TS é tokenizado e interpretado pelo avaliador seguro (`compiler/avaliador-jsts.js`) ou executado pelo interpretador AST cooperativo (`runtime/interpretador-ast.js` - Motor Único AST `modo1_interpretado`, zero bytecode `ROOT-25` / `ADR-181`). |
| **100% Genérico (Zero Hardcoding)** | O motor não conhece nenhum site específico. Todos os domínios, seletores, variáveis, diálogos e rotinas são declarados em arquivos `.md` portáteis. |
| **100% Case-Insensitive** | `IF`, `if`, `If`, `$Total`, `$total`, `@Botao`, `@BOTAO`, `WEB.CLICK` e `web.click` significam exatamente a mesma coisa. |
| **Zero-Polling em Repouso** | O runtime reage via `MutationObserver` (2 níveis: global na raiz + direcionado por objeto encontrado) e eventos nativos do navegador, sem `setInterval` drenando CPU. |
| **Failbacks Múltiplos Prioritários (`P1 → P4`)** | Expressões, execução (VM → Declarativo → FFI), localização de elementos (Seletor → Shadow DOM/Iframe → Auto-Cura → XPath textual), cliques, preenchimentos, yields e locks possuem camadas automáticas de contingência em ordem de prioridade. |

---

## Capítulo 2 - Primeiro Script, Anatomia de um Contexto e Símbolos de Tipo (Sigilos)

### 2.1 Seu Primeiro Script em 5 Linhas (Nível Zero - Marca v2.3)

Imagine que você quer esperar um campo aparecer, preenchê-lo, clicar em salvar e avisar o usuário:

```marca
// Exemplo 2.1 - Primeiro fluxo simples, limpo e sem chaves/ponto-e-virgula/await
LET $__NomeCliente = "Maria Silva"
WAIT @_CampoNome
FILL @_CampoNome = $__NomeCliente
CLICK @_BotaoSalvar
STATUS $"Cadastro salvo para: {$__NomeCliente}"
```

### 2.2 Convenção Visual Oficial de Sigilos Sem Chaves (`ROOT-27` / `ROOT-29`)

O compilador e o Studio utilizam **Sigilos Canônicos sem `{}`** e **sem prefixos redundantes** (`v_`, `g_`, `s_`, `al_`, `Obj_`, `Win_`):

| Entidade | Sigilo Canônico | Escopo / Papel | Exemplo Canônico (Marca v2.3) |
| :--- | :--- | :--- | :--- |
| **Variável de Contexto / DOM** | **`$_<UID>`** | Compartilhada no contexto ou vínculo DOM read-only | `EXPR $_Contador = $_Contador + 1` |
| **Variável Local** | **`$__<UID>`** | Privada da rotina/fibra (UUID isolado) | `LET $__Ok = TRUE, $__Tentativas = 0` |
| **Constante Imutável** | **`&_<UID>`** | Valor fixo protegido contra reatribuição | `CONST &_TIMEOUT = 10s, &_MAX = 1_000` |
| **Global Multi-Guia** | **`$$_<UID>`** | Sincronizada entre abas e contextos | `G.GET $$_RegistroAtivo -> $__Atual` |
| **Objeto DOM** | **`@_<UID>`** | Elemento da página (`CSS`, `XPATH`, auto-cura) | `CLICK @_BtnEnviar` |
| **Janela / Subtela / Iframe** | **`#_<UID>`** | Guia, subtela ou subframe | `IF #_Detalhe.exists THEN` |
| **Evento Declarativo** | **`%_<UID>`** | Evento reativo de objeto/janela | `event.trigger(%_Concluido)` |
| **Diálogo Declarativo** | **`@@_<UID>`** | Tela modal declarada em `## Telas e Dialogos` | `DIALOG form(@@_ConfigInicial) -> $__Btn` |
| **Tabela / Matriz** | **`##_<UID>`** | Tabela de lookup / matriz 2D | `table.lookup(##_Regras, "Tipo", $_Tp)` |
| **Rotina / Função** | **`<UID>()`** | Rotina do contexto ou função declarada | `CALL validarFormulario` / `validarFormulario()` |

### 2.3 Anatomia Completa de um Arquivo de Contexto (`.md`)

```markdown
# Contexto: MeuSistema - Automação do Portal Web
- linguagemPadrao: marca
- urlsBase: https://portal.exemplo.gov.br/
- data: 20/12/2026 03:35:00

## Subtelas, Subframes & Estados
| ID | Tipo | Pai | Nome | Rotas | Excluir Rotas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Lista | janela | - | Lista Principal | /lista* | - |
| Detalhe | iframe | Lista | Detalhe Interno | /detalhe* | - |

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| CampoBusca | Lista | CSS | input[name="q"] | Campo de pesquisa |
| BtnPesquisar | Lista | XPATH | //button[contains(normalize-space(), "Buscar")] | Botão buscar |

## Propriedades e Estado Inicial
| Variavel | Tipo | Valor Inicial |
| :--- | :--- | :--- |
| Termo | string | - |
| Limite | number | 20 |

## Metodo Primario: main - Fluxo Principal
- subtela: Lista
- gatilho: manual
- parametrosEntrada: $__termo: string = "", $__limite: number = 20

```marca
EXPR $_Termo = logic.coalesce($__termo, "Relatorio")
FILL @_CampoBusca = $_Termo
CLICK @_BtnPesquisar
```
```

---

## Capítulo 3 - Variáveis, Tipos, Escopos, Multi-Parâmetros & Literais Modernos

### 3.1 Tipos de Dados e Literais Modernos (`ADR-221`)

| Tipo / Literal | Exemplos Canônicos | Observações |
| :--- | :--- | :--- |
| `string` & Interpolação | `"Texto"`, `$"Proc {$_Proc}: {$__a + $__b}"`, `` `Total=${$__n}` `` | Escape `{{`/`}}` em `$"..."`; expressões internas auto-espaçadas |
| `number` & Separador | `42`, `3.14`, `1_000_000`, `2_500.50` | `type.toNumber("10,5", "20")` aceita 1 ou N valores |
| Duração (`ms`/`s`/`m`/`h`) | `500ms`, `2s` (`2000`), `1.5m` (`90000`), `1h` (`3600000`) | Convertido em milissegundos no Lexer; usável em `WAIT`, `timeoutMs`, expressões |
| `boolean` | `TRUE`, `FALSE` | Case-insensitive; canônico MAIÚSCULO |
| `list` (Array) | `["A", "B"]`, `[...$__a, ...$__b]`, `[$__x * 2 FOR $__x IN 0..10 STEP 2 IF $__x > 2]` | Suporta spread `...` e List Comprehension Python |
| `record` (Objeto) | `{ nome: "Ana", ativo: TRUE }`, `{ ...$__base, [$__k]: $__v, $__shorthand }` | Acesso seguro `$__rec?.nome` |
| `table` (Matriz 2D) | `##_RegrasFluxo` | Consultas com `table.lookup(...)` e `matrix.*` |
| `null` | `NULL` | Operadores `??`, `??=`, `type.isBlank(...)`, `$__v IS "null"` |

### 3.2 Os 5 Escopos Hierárquicos (Ordem de Resolução)

1. **Local da Rotina (`$__<UID>` / `LET` / `VAR`):** isolado por árvore de chamada/fibra via UUID.
2. **Parâmetro de Entrada:** declarado em `parametrosEntrada` ou `FUNCTION (...)`.
3. **Vínculo DOM Reativo (`$_<UID>` somente-leitura):** sincronizado automaticamente pelo observador de 2 níveis.
4. **Contexto (`$_<UID>`):** compartilhado entre todas as rotinas do contexto.
5. **Global Multi-Guia (`$$_<UID>`):** sincronizado via `G.GET` / `G.SET` entre abas e contextos.

### 3.3 Comandos Básicos com Multi-Parâmetros Automáticos (`ADR-221`)

Todos os comandos básicos aceitam **1 ou N parâmetros automaticamente** sem cerimônia:

```marca
// Multi-declaração, multi-expressão, duração e separador numérico
LET $__a = 1_000, $__b = 2s, $__c = 500ms
CONST &_MIN = 1, &_MAX = 100
EXPR $__a += 500, $__b -= 500, $__c++

// Destructuring de lista/objeto + SWAP N-way + UNSET/DELETE múltiplos
LET [$__prim, $__seg = 10, ...$__resto] = [7, 8, 9, 10]
LET { nome: $__nm, ativo = TRUE } = { nome: "JEF" }
SWAP $__a, $__b, $__c
UNSET $__tmp1, $__tmp2
DELETE $__obj.cache, $__obj.temp

// Globais, Locks, DOM e Fluxo multi-parâmetro
G.GET $$_Setor, $$_Proc -> [$__setor, $__proc]
G.SET $$_Setor = "JEF", $$_Proc = $__proc, op = "ifDifferent"
WAIT @_CampoA, @_CampoB
FILL @_CampoA = "Valor 1", @_CampoB = "Valor 2"
CLICK @_BtnValidar, @_BtnConfirmar
READ @_CampoA, @_CampoB -> [$__va, $__vb]
STATUS $"Setor={$__setor} | Proc={$__proc}"
PRINT "Debug:", $__a, $__b, $__c
```

### 3.4 Operadores Compostos, Lógicos, Comparações Encadeadas & Expressões

```marca
// Incrementos (inclusive em propriedades e índices) e atribuição lógica
EXPR $__total = 10, $__obj = { n: 5 }, $__arr = [10, 20]
EXPR $__total += 5, $__obj.n++, $__arr[0]--
EXPR $__texto ??= "Padrao", $__flag ||= TRUE, $__ok &&= $__valido

// Comparações encadeadas Python, BETWEEN, IN/NOT IN, IS/IS NOT e XOR
EXPR $__noIntervalo = 0 < $__total <= 100
EXPR $__naFaixa = $__total BETWEEN 10 AND 50
EXPR $__pertence = "JEF" IN ["JEF", "Civel"] AND "X" NOT IN ["A", "B"]
EXPR $__tipoOk = $__arr IS "array" AND $__total IS NOT "string"
EXPR $__exclusivo = TRUE XOR FALSE

// Expressão condicional inline IF..THEN..ELSE (Kotlin/SQL) e ternário
EXPR $__rotulo = IF 0 < $__total <= 50 THEN "Normal" ELSE "Alto"
```

---

## Capítulo 4 - Decisões, Repetições, Match, Guard, Defer & Controle de Fluxo

### 4.1 Condicionais `IF` / `ELSEIF` / `ELIF` / `ELSE`, `GUARD` & `UNLESS`

* **1 instrução:** `BEGIN ... END` é dispensado (mas funciona se escrito).
* **Múltiplas instruções:** delimite com **`BEGIN ... END`** (na linha seguinte ou ao fim da linha do cabeçalho: `IF cond THEN BEGIN`).

```marca
// GUARD (Swift): validação precoce sem aninhar código
GUARD !type.isBlank($_Processo) ELSE RETURN ""
ASSERT $__Limite > 0, "Limite invalido:", $__Limite

// IF / ELSEIF / ELIF / ELSE
IF web.exists(@_AlertaErro) THEN
BEGIN
  EXPR $__Msg = web.read(@_AlertaErro)
  STATUS $"Erro encontrado: {$__Msg}"
  RETURN FALSE
END
ELSEIF #_Confirmacao.exists THEN
  CLICK @_BtnConfirmar
ELIF $_Modo === "Silente" THEN
  STATUS "Modo silente ativo"
ELSE
  STATUS "Prosseguindo fluxo normal..."

// UNLESS (Ruby): executa quando a condição é falsa
UNLESS $_Cancelado THEN
  CALL processarItem
```

### 4.2 Seleção Múltipla `MATCH` / `SWITCH` (Múltiplos Casos, Ranges, Guards & Wildcard)

```marca
MATCH $__StatusAtual
BEGIN
  CASE "CONCLUIDO", "ARQUIVADO":
    CALL arquivarItem
  CASE ~"URGENTE":
    CALL priorizarItem
  CASE ^"ERR_":
    registrarFalha($__StatusAtual)
  CASE 1..10 IF $__Ativo:
    STATUS "Faixa prioritaria"
  CASE _:
    STATUS $"Status neutro: {$__StatusAtual}"
END
```

### 4.3 Laços `FOR` Estilo C++, Range-Based, `WHILE`, `UNTIL`, `REPEAT..UNTIL` & `LOOP` Rotulado

```marca
// 1) FOR estilo C++ completo (3 cláusulas, vírgulas, MAX = N; aceita também init; step; cond)
FOR ($__i = 0, $__j = 10; $__i < 33 AND $__y > 20; $__i++, $__j--) MAX = 50 DO
BEGIN
  STATUS $"Passo {$__i}/{$__j}"
END

// 2) FOR range-based C++ (:) e ranges com STEP
FOR ($__item : $_ListaPendencias) DO
  IF !type.isBlank($__item) THEN
    tratarPendencia($__item)

FOR ($__n IN 0..=10 STEP 2) DO
  EXPR $__soma += $__n

// 3) WHILE, UNTIL pré-testado e REPEAT..UNTIL pós-testado (Pascal)
LET $__tent = 0
WHILE !web.exists(@_Resultado) AND $__tent < 5 MAX = 20 DO
BEGIN
  EXPR $__tent++
  CLICK @_BtnAtualizar
  WAIT 500ms
END

UNTIL web.exists(@_Pronto) MAX = 10 DO
  WAIT 250ms

REPEAT
  EXPR $__pagina++
UNTIL $__pagina >= 5

// 4) LOOP rotulado com BREAK/CONTINUE nomeado (sai de múltiplos laços aninhados)
LOOP externo BEGIN
  FOR ($__k = 0; $__k < 10; $__k++) DO BEGIN
    IF $__k === 3 THEN
      BREAK externo
  END
END
```

### 4.4 `DEFER` (LIFO Garantido), `OFF` & `REGION`

```marca
// DEFER (Go/Swift): executa em ordem LIFO ao sair do bloco/função, mesmo com RETURN ou THROW
DEFER STATUS "Rotina finalizada"
DEFER UNLOCK $_TravaAux

// OFF desabilita sem apagar; REGION organiza blocos dobráveis
OFF CLICK @_BtnExcluir
REGION "Etapa 1 - Validacao"
BEGIN
  flow.checkStop()
  CALL validarAmbiente
END
```

---

## Capítulo 5 - Funções, Multi-Retorno, Lambdas, Comprehension & Flexibilidade

### 5.1 Declaração `FUNCTION` (Tipos, Defaults, Destructuring, `...rest` & Multi-Retorno)

```marca
FUNCTION calcularLote($__base:number = 10, [$__min, $__max] = [1, 100], ...$__extras)
BEGIN
  EXPR $__soma = math.add($__base, $__extras)
  RETURN $__soma, ($__soma BETWEEN $__min AND $__max)
END

LET [$__total, $__valido] = calcularLote(20, [10, 50], 5, 10)
```

### 5.2 Lambdas Inline & List Comprehension Python

```marca
EXPR $__dobrar = ($__v) => $__v * 2
EXPR $__pares = [$__dobrar($__n) FOR $__n IN 0..10 STEP 2 IF $__n BETWEEN 2 AND 8]
```

### 5.3 Chamadas entre Contextos Diferentes (`Contexto::Rotina`) & `CALL` Multi-Rotina

```marca
CALL validarAmbiente, carregarParametros, processarFila()
EXPR $__res = OutroContexto::obterDados($_Processo)
```

# PARTE II - AMBIENTE WEB MODERNO, SELETORES, JANELAS E OBSERVADORES (INTERMEDIÁRIO)

## Capítulo 6 - Objetos DOM, CSS Moderno, XPath Reverso e Auto-Cura Semântica

### 6.1 Quando Usar CSS Moderno vs. XPath Moderno

| Critério | Melhor Escolha | Exemplos Reais |
| :--- | :--- | :--- |
| Velocidade, legibilidade, ID/classe/atributo | **CSS Moderno** | `div.card:has(button.ativo)`, `button[id^="btn_"]`, `[id$="_salvar"]`, `[class*="modal"]`, `:is(.ok, .sucesso)`, `:where(section, article) h2` |
| Buscar por texto visível ou subir na árvore (`..`, `ancestor::`) | **XPath Moderno** | `//button[contains(normalize-space(), 'Marcar todos como lidos')]`, `//span[text()='Processo']/ancestor::tr//button` |
| Web Component encapsulado (`#shadow-root`) | **CSS com `>>>` / `::shadow`** | `meu-componente >>> button.confirmar`, `app-shell >>> nav-bar >>> a.sair` |
| Elemento dentro de `<iframe>` same-origin | **Cadeia `>>`** | `iframe#conteudo >> form#cadastro >> button[type="submit"]` |

### 6.2 Índices e Qualificação de Objetos

```marca
// Exemplo 6.1 - Acessando o 1º, 2º, enésimo ou último elemento correspondente ao seletor
web.click(@Obj_ItemLista[1]) // Primeiro item (1-based)
EXPR $TextoSegundo = web.text(@Obj_ItemLista[2])
web.click(@Obj_ItemLista[last]) // Último item
EXPR $QtdTotal = web.count(@Obj_ItemLista)
```

### 6.3 Cadeia Automática de 4 Níveis de Localização (Auto-Cura)

Sempre que você referencia `@Objeto`, o `lib-seletor.js` percorre automaticamente esta cadeia de failbacks prioritários:
1. **`P1` - Seletores declarados por prioridade (1, 2, 3...):** testa cada seletor CSS/XPath cadastrado na ordem de prioridade.
2. **`P2` - Travessia profunda automática:** varre recursivamente todos os `#shadow-root` abertos e `<iframe>` same-origin sem exigir configuração manual.
3. **`P3` - Auto-Cura Semântica (`self-healing-locators.js`):** se o site mudou IDs/classes, pontua candidatos por `data-testid`, `aria-label`, `role`, `name`, texto e tag (inclusive dentro de Shadow DOM) e reporta a recuperação.
4. **`P4` - XPath textual normalizado:** se o objeto possui rótulo/texto esperado, busca elementos interativos contendo o texto normalizado.

---

## Capítulo 7 - Shadow DOM, Iframes, Eventos Realistas, DOMRect, Dataset e WeakMap/WeakSet

Todas as capacidades abaixo estão integradas no módulo `runtime/web-dom-moderno.js` e disponíveis tanto nos seletores quanto diretamente no código:

### 7.1 Shadow DOM (`#shadow-root`) e Iframes (`<iframe>`)

```marca
// Exemplo 7.1 - Travessia direta de Shadow DOM (via função ou seletor >>>)
EXPR $BotaoInterno = web.shadow("meu-componente", "button.salvar")
EXPR $TodosItens = web.shadowAll("lista-web-component", "li.ativo")

// Exemplo 7.2 - Consulta em Iframe same-origin com detecção segura de cross-origin
EXPR $ResFrame = web.inFrame("iframe.editor", "textarea#corpo")
IF $ResFrame.crossOrigin THEN
BEGIN
  STATUS "Iframe protegido por política cross-origin."
END
```

### 7.2 Interação Realista para React, Angular, Vue e Web Components

Alterar `input.value` diretamente falha em frameworks modernos porque eles escutam eventos sintéticos que propagam (`bubbles: true`) e atravessam Shadow DOM (`composed: true`). O motor aplica automaticamente:
* **`web.pointerClick(@Obj)`:** calcula o centro real via `DOMRect` e dispara `pointerover → pointerenter → mouseover → pointerdown → mousedown → pointerup → mouseup → click` com `{ bubbles: true, cancelable: true, composed: true }`.
* **`web.fill(@Obj, $texto)`:** usa o setter nativo do protótipo (`HTMLInputElement`/`HTMLTextAreaElement`/`HTMLSelectElement`) ou `contentEditable`, disparando `focus → beforeinput → input → change → keyup → blur` com `composed: true`.
* **`web.dispatch(@Obj, $tipo, $opcoes)`:** dispara qualquer `Event`, `CustomEvent`, `PointerEvent`, `MouseEvent`, `KeyboardEvent` ou `InputEvent`.

```marca
// Exemplo 7.3 - Clique realista e disparo de evento customizado atravessando Shadow DOM
web.pointerClick(@Obj_CardAngular)
web.dispatch(@Obj_CampoReact, "input", { bubbles: TRUE, composed: TRUE })
web.dispatch(@Obj_Componente, "meu-evento-custom", { detail: { id: 42 }, composed: TRUE })
```

### 7.3 `DOMRect`, Visibilidade, Sobreposição, `dataset` e `WeakMap`/`WeakSet` (Zero Memory Leak)

```marca
// Exemplo 7.4 - Checar geometria, visibilidade e se há modal cobrindo o botão
EXPR $Rect = web.rect(@Obj_BtnEnviar) // { top, left, width, height, visivel, naViewport, sobreposto, elementoSobreposto }
IF web.isVisible(@Obj_BtnEnviar) && !web.isObscured(@Obj_BtnEnviar) THEN
BEGIN
  web.pointerClick(@Obj_BtnEnviar)
END

// Exemplo 7.5 - Ler e gravar atributos data-* via elemento.dataset (mapeamento camelCase automático)
EXPR $IdRegistro = web.dataset(@Obj_Linha, "processoId") // Lê data-processo-id
EXPR $TodosData = web.dataset(@Obj_Linha) // Retorna objeto com todos os data-*
web.setDataset(@Obj_Linha, "statusAutomacao", "processado")

// Exemplo 7.6 - Rastrear elementos já processados sem vazar memória (WeakMap / WeakSet)
IF !dom.isSeen(@Obj_Linha, "lote_diario") THEN
BEGIN
  dom.metaSet(@Obj_Linha, "inicioTs", date.now())
  processarLinha(@Obj_Linha)
  dom.markSeen(@Obj_Linha, "lote_diario")
END
```

---

## Capítulo 8 - Esperas Inteligentes vs. Waits em Milissegundos

A linguagem oferece **os dois modelos de forma complementar e obrigatória**:

### 8.1 Waits em Milissegundos (Obrigatórios - Literal ou Variável)

Úteis para cadenciamento humano, animações CSS ou intervalos explícitos entre requisições. Suportados em todos os motores (sem alertas espúrios), com failback automático via `setTimeout`:

```marca
// Exemplo 8.1 - Formas equivalentes de espera em milissegundos
WAIT 300 // Padrão oficial
waitMs(500) // Alias explícito
aguardar(250) // Alias PT-BR
sleep(1000) // Alias universal
wait 400 // Forma curta sem parênteses

// Espera dinâmica usando variável ou expressão
EXPR $AtrasoMs = 350
WAIT $AtrasoMs
```

### 8.2 Esperas Orientadas a Eventos (Zero Polling, Acordam no Milissegundo Exato)

```marca
// Exemplo 8.2 - Aguardar página estabilizar e múltiplos objetos ficarem visíveis
aguardarCarregamentoPagina(estabilizacaoMs=200)
EXPR $Ok = aguardarElementos(@Obj_TabelaResultados, estabilizacaoMs=150, apenasVisiveis=TRUE)

// Aguardar aparecimento, sumiço (spinner/loader) ou mudança de texto
web.wait(@Obj_ModalSucesso, 8000)
web.waitGone(@Obj_SpinnerCarregando, 15000)
EXPR $NovoValor = web.waitChange(@Obj_ContadorTotal, 10000)

// Aguardar abertura de nova guia/janela filha
EXPR $GuiaNova = aguardarAberturaJanela("relatorio", timeoutMs = 12000)

// Aguardar resposta de rede AJAX/fetch após uma ação
EXPR $RedeOk = net.afterAction("/api/salvar", 10000)
```

---

## Capítulo 9 - Existência e Controle de Objetos, Janelas, Subtelas e Múltiplas Abas

### 9.1 Verificação de Existência / Inexistência

```marca
// Exemplo 9.1 - Objetos DOM (com ou sem sigilo @)
EXPR $TemBotao = @Obj_BotaoEnviar.exists
EXPR $SemErro = !@Obj_MsgErro.exists
EXPR $TemModal = web.exists(@Obj_Modal)
EXPR $ModalFechou = web.notExists(@Obj_Modal)

// Exemplo 9.2 - Janelas / Subtelas locais e Guias abertas em todo o navegador
EXPR $EstouNaLista = #Win_Lista.exists
EXPR $GuiaRelatorioAberta = tab.exists("relatorio-detalhado")
EXPR $JanelaDetalheExiste = window.exists(#Win_Detalhe)

IF $GuiaRelatorioAberta && @Obj_BtnAtualizar.exists THEN
BEGIN
  web.click(@Obj_BtnAtualizar)
END
```

### 9.2 Inspeção e Ação em Outras Guias (`tab.check`, `tab.action`, `tab.on`)

```marca
// Exemplo 9.3 - Verificar se outra guia já exibe o registro desejado
EXPR $JaAberta = tab.check(
  "detalhe-registro",
  @Obj_CabecalhoCodigo,
  regex = "([0-9]{6}-[0-9]{2})",
  expected = "${$CodigoAtual}",
  mode = "equal",
  waitMs = 5000
)

// Exemplo 9.4 - Agir e fechar guias antigas cujo código seja diferente do atual
tab.action(
  "detalhe-registro",
  target = "Obj_CabecalhoCodigo",
  regex = "([0-9]{6}-[0-9]{2})",
  expected = "${$CodigoAtual}",
  mode = "notEqual",
  action="clickAndClose",
  actionTarget="Obj_BtnMarcarLido",
  ifVar = "v_MarcarLidoAntesDeFechar"
)
```

---

## Capítulo 10 - Observadores Reativos em 2 Níveis (Zero-Polling) e Sistema de Eventos

### 10.1 Arquitetura de 2 Níveis (`runtime/observador-objetos-reativo.js`)

Em vez de ficar perguntando em loop *"o objeto apareceu? mudou?"* (gastando CPU), o motor opera em 2 níveis:
* **Nível 1 (Global Raiz):** um único `MutationObserver` por documento/iframe/ShadowRoot observa quando um `@Objeto` entra ou sai da árvore.
* **Nível 2 (Por Objeto Encontrado):** assim que o elemento é encontrado, anexa um `MutationObserver` cirúrgico + ouvintes `input`/`change` **somente naquele elemento**. Qualquer mudança nele atualiza imediatamente a `$Variavel` associada, atualiza o Signal FRP (se configurado) e chama `onRefresh()`.

```marca
// Exemplo 10.1 - Observar um objeto continuamente e manter $StatusPedido sincronizado automaticamente
EXPR $ObsId = dom.watchObject(
  @Obj_BadgeStatus,
  VAR = "$StatusPedido",
  prop = "Text",
  onRefresh = "aoMudarStatusPedido"
)

// Exemplo 10.2 - Aguardar o objeto existir e já sincronizar a variável de uma só vez (sem wait cego!)
dom.waitAndSync(@Obj_HrefDownload, "$UrlArquivo", "href", 8000)

// Exemplo 10.3 - Forçar refresh manual imediato e depois desconectar
dom.refreshBindings(@Obj_BadgeStatus)
dom.unwatchObject($ObsId)
```

### 10.2 Catálogo de Eventos Declarativos (Janela e Objeto)

* **Eventos de Janela (13):** `abertura`, `carregamento`, `dom_pronto`, `refresh`, `navegacao`, `pre_fechamento`, `fechamento`, `foco`, `perda_foco`, `visibilidade`, `redimensionar`, `mudanca_titulo`, `mudanca_conteudo`.
* **Eventos de Objeto (20):** `criacao`, `remocao`, `visivel`, `oculto`, `click`, `dblclick`, `contextmenu`, `input`, `change`, `focus`, `blur`, `keydown`, `keyup`, `mouseenter`, `mouseleave`, `submit`, `mudanca_texto`, `mudanca_atributo`, `mudanca_filhos`, `mudanca_valor`.

---

# PARTE III - BIBLIOTECA PADRÃO, JS/TS AVANÇADO, TRADUTORES E DIFF (AVANÇADO)

## Capítulo 11 - Catálogo Exaustivo da Biblioteca Padrão (StdLib Marca)

### 11.1 Álgebra de Strings (`+`, `-`, `Concat()`, `""` e `''`), `str.*` e Regex (`regex.*`)

Textos e caracteres podem ser delimitados indiferentemente por **aspas duplas (`"..."`)** ou **aspas simples (`'...'`)**, além de template strings (`` `...${$v}...` ``). A linguagem suporta nativamente concatenação (`+` e função `Concat` / `Concatenar` / `str.concat`) e **subtração/remoção de trechos (`-` e `str.remove` / `str.subtract`)**, aceitando variáveis, retornos de funções e chamadas recursivas em qualquer profundidade:

```marca
// 1) Concatenação com operador + e função Concat / Concatenar (aspas duplas ou simples, recursivo)
EXPR $Unido1 = "xxx" + 'xxxx' // "xxxxxxx"
EXPR $Unido2 = Concat("abc", 'def') // "abcdef"
EXPR $Recursivo = Concat("Proc: ", $Numero, Concat(" [", obterStatus(), ']'))

// 2) Subtração direta de strings com operador - (remove todas as ocorrências; trechos ausentes são ignorados)
EXPR $Limpo = "123abcde456" - "abcde" - "6" - "xxx" + "rrr" // "12345rrr"
EXPR $SemPrefixo = $TextoBruto - '[URGENTE] ' - '  ' + ' (OK)'
EXPR $SemTrechos = str.remove("A-B-C-B", "-B", "A-") // "C"

// 3) Funções clássicas de manipulação de strings e Regex
EXPR $Aparado = str.trim("  Protocolo 123  ") // "Protocolo 123"
EXPR $Maiusc = str.upper($Aparado) // "PROTOCOLO 123"
EXPR $Partes = str.split("A;B;C", ";") // ["A", "B", "C"]
EXPR $Junto = str.join($Partes, " | ") // "A | B | C"
EXPR $Tem = str.contains($Aparado, "123") // true
EXPR $Num = regex.parse($Aparado, "(\\d+)", 1) // "123"
EXPR $SemEsp = regex.replace($Aparado, "\\s+", "_") // "Protocolo_123"
```

### 11.2 Matemática (`math.*`), Datas (`date.*`) e Coerções Seguras

```marca
EXPR $Valor = toNumber("R$ 1.250,75") // 1250.75
EXPR $Seguro = this.coalesce($CampoOpcional, "N/D") // "N/D" se vazio/nulo
EXPR $Vazio = isBlank($Texto) // true se null, undefined ou espaços
EXPR $Hoje = date.today() // Data atual
EXPR $DtAlvo = date.parse("15/01/2027", "dd/MM/yyyy", "pt-BR")
EXPR $Dias = date.diff($Hoje, $DtAlvo, "days")
EXPR $MaxVal = math.max(10, 42, 7) // 42
```

### 11.3 Listas (`list.*`), Tabelas Declarativas (`table.*`), Matrizes (`matrix.*`) e JSON

```marca
// Listas
EXPR $Lista = list.create()
list.add($Lista, "Item A")
list.unique($Lista)

// Consulta em Tabela Declarativa do .md
EXPR $Achou = table.tabelaRegras.lookup("Chave", $Codigo, operator = "contains", map = "Acao=>v_Acao;Prazo=>v_Prazo")

// Matrizes Multidimensionais
EXPR $Matriz = matrix.create("CacheLote", "2D")
matrix.set($Matriz, "L1", "Status", "OK")
EXPR $St = matrix.get($Matriz, "L1", "Status")

// JSON
EXPR $Obj = json.parse('{"ok":TRUE,"qtd":3}')
EXPR $TxtJson = json.stringify($Obj)
```

### 11.4 Diálogos Interativos (`dialog.*`), Clipboard e Status

```marca
EXPR $Confirmou = dialog.message("Confirmação", "Deseja prosseguir?", buttons = "OK|Cancel", timeout = 30)
EXPR $Obs = dialog.input("Observação", "Digite a nota:", default = "Padrão")
EXPR $Escolha = dialog.select("Ação", "Escolha o destino:", items = "v_Opcoes", fixed = "Cancelar")
EXPR $BtnForm = dialog.form("dlg_parametros")

EXPR $AreaTransf = clipboard.get()
clipboard.set("Texto formatado")
STATUS "Etapa concluída com sucesso"
```

---

## Capítulo 12 - JavaScript / TypeScript Avançado Nativo e Blocos `code { ... }`

O avaliador `compiler/avaliador-jsts.js` executa **sem `eval`** expressões modernas JS/TS diretamente em variáveis, condições `if`, laços `while`/`do..while` e dentro de blocos `code { ... }`:

```marca
// Exemplo 12.1 - Expressões avançadas JS/TS em qualquer linha do fluxo
$Cidade = $Usuario?.endereco?.cidade ?? "Não informada";
$Rotulo = $Total > 0 ? `Encontrados: ${$Total} itens` : "Lista vazia";
$NomesAtivos = $Registros.filter(r => r.ativo).map(r => r.nome.toUpperCase());

// Exemplo 12.2 - Bloco `code { ... }` com destructuring, spread, operadores compostos e tipos TypeScript
code {
  interface ItemFila { id: string; prioridade?: number; }
  const { id, prioridade = 5 }: ItemFila = $ItemAtual;
  const [primeiro, ...restante] = $ListaCodigos;
  const combinado = [...restante, id];
  $Resumo ??= `Primeiro=${primeiro} | Prio=${prioridade} | Total=${combinado.length}`;
  return $Resumo;
}
```

---

## Capítulo 13 - Tradutores de 16 Linguagens/Dialetos (Importação para a Base Marca), Merge Parcial e Diff Nativo

### 13.1 Tradução Automática na Importação e no Editor do Studio

O código **gerado** pelo Studio segue sempre o padrão JavaScript OO estendido com sigilos (`$`, `@`, `#`, `%`, `funcao()`). Na **importação** (arquivos `.md`, `.js`, `.ts`, `.py`, `.cpp`, `.java`, `.cs`, `.vbs`, `.pas`) ou no botão **Compilar** do Studio, o front-end `compiler/normalizador-sintaxe.js` detecta e traduz automaticamente:

| Linguagem | Exemplo de Entrada Aceita | Tradução Automática no Motor |
| :--- | :--- | :--- |
| **TypeScript** | `const qtd: number = total as number;` | Remove tipos/interfaces/`as`, preserva lógica e defaults |
| **Python** | `if total > 0:\n    print(f"Qtd: {total}")` | Converte indentação em `{ ... }`, `f""` em `` `${}` ``, `print` em `status` |
| **C++** | `for (const auto& x : lista) { std::cout << x; }` | Converte para `for (x of lista) { status(x); }` |
| **Java** | `if (a.equals("OK")) { System.out.println(a); }` | Converte `.equals()` para `===` e `println` para `status()` |
| **C#** | `foreach (var x in itens) { Console.WriteLine($"#{x}"); }` | Converte `foreach`, `$"..."`, `string.IsNullOrEmpty` → `isBlank()` |
| **VBScript** | `If X = 1 And Not Y Then ... End If` | Converte para `if (X == 1 && !Y) { ... }` |
| **Pascal** | `if x <> 0 then begin y := x; end;` | Converte `:=`, `<>`, `begin..end` para JS OO |

### 13.2 Merge Parcial (Padrão Seguro) vs. Sobrescrever e Diff Nativo

* **Merge Parcial (Padrão):** ao importar um `.md` contendo apenas 1 rotina alterada ou 2 objetos novos (mesmo sem `# Contexto:`), o Studio mescla apenas aqueles itens e **preserva todo o resto do contexto**.
* **Sobrescrever Tudo:** disponível mediante botão explícito com confirmação.
* **Diff Nativo (`compiler/diff-patcher.js`):** aceita tanto **Unified Diff** (`---`/`+++`/`@@`) quanto **Diff sintético** (`-linha antiga` / `+linha nova`):

```diff
- await wait(1000);
+ await aguardarElementos(@Obj_BtnSalvar, estabilizacaoMs=150);
```

---

# PARTE IV - ENGENHARIA ULTRA-AVANÇADA PARA ESPECIALISTAS, SYSADMINS E DBAs

## Capítulo 14 - Os 6 Paradigmas Nativos (POO, Eventos, Funcional, Reativo/Signals, FSM e JSON Schema)

```marca
// 1) Statechart / Máquina de Estados Finita (FSM) - fluxo determinístico sem flags soltas
fsm.define("fsm_lote",
BEGIN
  inicial: "ocioso",
  estados:
  BEGIN
    ocioso: { on: { INICIAR: "carregando" } },
    carregando: { on: { PRONTO: "processando", ERRO: "falha" } },
    processando: { on: { CONCLUIR: "concluido", ERRO: "falha" } },
    falha: { on: { RETENTAR: "carregando" } },
    concluido: { final: TRUE }
  END
END
)
fsm.transition("fsm_lote", "INICIAR")
EXPR $EstadoFsm = fsm.state("fsm_lote")

// 2) Programação Reativa com Signals (FRP)
signal.create("sig_itens_restantes", 10)
signal.set("sig_itens_restantes", 9)
EXPR $Restantes = signal.get("sig_itens_restantes")

// 3) Programação Funcional Imutável (transformações puras sem mutação)
EXPR $Filtrados = fn.filter($Registros, "ativo")
EXPR $Ordenados = fn.sortBy($Filtrados, "prioridade")
EXPR $Congelado = fn.freeze($Ordenados)

// 4) Validação por Contrato JSON Schema (garantia de integridade para DBAs/SysAdmins)
$Validacao = schema.validate($Payload,
BEGIN
  type: "object",
  required: ["id", "status"],
  properties: { id: { type: "string", minLength: 3 }, status: { enum: ["ABERTO", "FECHADO"] } }
END
)
IF !$Validacao.valido THEN
BEGIN
  THROW "Contrato JSON inválido: " + json.stringify($Validacao.erros)
END
```

---

## Capítulo 15 - Concorrência, Semáforos Distribuídos, Web Locks, Watchdog e Failbacks Prioritários

### 15.1 Execução Paralela Estruturada (Fork-Join) e Proteção de Erro

```marca
// Exemplo 15.1 - Dois ramos executando simultaneamente com timeout individual
PARALLEL mode = "allSettled", timeoutMs = 20000
BEGIN
  BRANCH
  BEGIN
    carregarAbaDetalhes()
  END
  BRANCH
  BEGIN
    atualizarEtiquetas()
  END
END

// Exemplo 15.2 - Try / Catch com Retry exponencial
RETRY max = 3, backoffMs = 400
BEGIN
  TRY "SalvarRegistro" onError = "continue"
  BEGIN
    web.pointerClick(@Obj_BtnSalvar)
    net.afterAction("/api/commit", 8000)
  END
  CATCH $v_Erro
  BEGIN
    STATUS "Tentativa recuperada: " + $v_Erro
  END
END
```

### 15.2 Semáforos Multi-Guia, Web Locks e Fila JSON Atômica (Nível DBA/SysAdmin)

```marca
// Exemplo 15.3 - Exclusão mútua entre múltiplas guias do navegador (evita condição de corrida)
LOCK $global.s_EscritaLote, "exclusive"
BEGIN
  EXPR $Proximo = global.set("g_FilaTarefas", "", op="fila_shift")
  IF !isBlank($Proximo) THEN
  BEGIN
    processarRegistro($Proximo)
  END
END
```

### 15.3 Tabela de Cadeias de Failbacks Prioritários (`runtime/nucleo-failback-ci.js`)

| Domínio | P1 (Primário) | P2 (Contingência 1) | P3 (Contingência 2) | P4 (Última Linha) |
| :--- | :--- | :--- | :--- | :--- |
| **Expressões** | Avaliador JS/TS Avançado (CI) | Avaliador Declarativo (CI) | Lookup Direto CI em Escopos | Interpolação Segura |
| **Execução** | Motor Único AST (`interpretador-ast.js` + Hot-Swap) | Executor Declarativo (transição Strangler Fig) | FFI / Bloco JS/TS (`default:`) | Diagnóstico + Watchdog |
| **Localização DOM** | Seletores por Prioridade | Shadow DOM + Iframes | Auto-Cura Semântica | XPath Textual Normalizado |
| **Clique / Input** | PointerEvent+MouseEvent (`composed`) | `el.click()` / Prototype Setter | `MouseEvent` / `Event` | Ancestral Interativo / `textContent` |
| **Yield / Lock** | `scheduler.yield()` / `navigator.locks` | `MessageChannel` / Semáforo RAM | `setTimeout(0)` / TTL 30s | - |

---

### 15.4 Cláusula Universal `fallback` / `failback` na Linguagem e Ponte Cross-Origin (`ARQ-35`)

Toda instrução, chamada ou atribuição da linguagem aceita contingência declarativa (case-insensitive, tanto `fallback` quanto `failback`):
* **Bloco encadeado prioritário:** `fallback { ... } or { ... } or { ... }` ou `try { ... } fallback { ... }`
* **Inline com valor literal ou `null`:** `$Valor = await web.read(@Obj) fallback null;` / `fallback "";` / `fallback 0;`
* **Inline com chamada de função ou cadeia:** `$Res = await acaoA() fallback funcaoReserva() fallback null;`
* **Inline com bloco de comandos:** `await web.pointerClick(@Obj) fallback { await wait(200); await @Obj.click(); }`
* **Parâmetro nomeado:** `tab.read("url", @Obj, regex = "...", fallback = "")` e `web.inFrame("iframe", "button", "click", fallback = false)` (com ponte MV3 cross-origin automática `P1 same-origin → P2 webNavigation.getAllFrames + executeScript(frameIds) → P3 allFrames: true → P4 tabs.sendMessage(frameId)`).

---

## Capítulo 16 - Arquitetura Interna Consolidada (4 Níveis Pragmáticos, Motor Único AST, Topologia Dual-Plane, WIT, Offscreen & Side Panel)
> **📌 Referência Mestre Consolidada (`TB-20`):** Todos os detalhes aprofundados de Compilador, AST Normalizada, Motor Único AST com *Hot-Swap* ao vivo (Zero Bytecode - `ROOT-25` / `ADR-181`), Topologia Dual-Plane (`Offscreen+SW` Coordenador + Agente Local enxuto + `BrowserHAL`), Contratos `WebIDL`/`WIT` e Baseline **Chromium 159+ (`structured_clone`)** residem em `docs/20_ARQUITETURA_COMPILADOR_VM_RUNTIME_WEB.md`.


```
Código (.md / Marca / JS / TS / Py / C++ / Java / C# / VBS / Pascal / Diff)
   │
   ▼  [Camada 1 - Front-end]  diff-patcher → normalizador-sintaxe → lexer → parser → AST (+ ast-visual-adapter) → semantico + tipos
   ▼  [Nível 1+2 - IR/AST]    ir-ast-normalizada (Tipos Leves + Slots O(1)) → otimizador AOT
   ▼  [Nível 4 - Offscreen]   automate-scheduler (Escalonador + Lease) → interpretador-ast (Motor Único AST + Hot-Swap) ↔ signals-reativos ↔ ponte-wit-contexto + ponte-wit-webidl
   ▼  [SW & Página]           hal-frame-router-sw + hal-tab-router-sw ↔ Agente Local (`6` scripts allFrames: true + `BrowserHAL`) + UI/Diálogos no topo + Side Panel Nativo
```

---

# PARTE V - ESPECIFICAÇÃO SIMBÓLICA FORMAL PARA AUTÔNOMOS E IAs + RECEITAS COMPLETAS

## Capítulo 17 - Especificação Formal EBNF (Marca v2.3+), Álgebra Simbólica, Semântica Operacional & Protocolo para IA Externa

### 17.1 Gramática Léxica & Convenções de Tokenização (`lexer.js` v2.3+)

```ebnf
(* 1. Espaços, Comentários & Delimitadores *)
Espaco         ::= " " | "\t" ;
QuebraLinha    ::= "\n" | "\r\n" ;
(* Comentários: espaço obrigatório após // e #; # e REM somente no início da linha; inline apenas // texto; sigilos #_, ##_, #{ protegidos *)
ComentInline   ::= "//" ( Espaco { QualquerChar - "\n" } | "" ) ;
ComentInicio   ::= ( "//" | "#" | "REM" ) ( Espaco { QualquerChar - "\n" } | "" ) ;
ComentBloco    ::= "/*" { QualquerChar } "*/" ;

(* 2. Identificadores & Sigilos Canônicos Sem Chaves (ROOT-27 / ROOT-29) *)
LetraId        ::= "A".."Z" | "a".."z" | "_" | CharUnicodeMaior127 ;
Digito         ::= "0".."9" ;
CorpoId        ::= LetraId { LetraId | Digito | ( "-" | "/" ) ( LetraId | Digito ) } ;
Ident          ::= CorpoId ;

SigiloVarCtx   ::= "$_"  CorpoId ;                      (* Variável de contexto ou vínculo DOM read-only *)
SigiloVarLoc   ::= "$__" CorpoId ;                      (* Variável local isolada por fibra/UUID *)
SigiloConst    ::= "&_"  CorpoId ;                      (* Constante imutável *)
SigiloGlobal   ::= "$$_" CorpoId ;                      (* Global persistente/compartilhada entre guias *)
SigiloVar      ::= SigiloVarCtx | SigiloVarLoc | SigiloConst | SigiloGlobal ;

SigiloObj      ::= "@_"  CorpoId [ "[" ( Expressao | "first" | "last" ) "]" ] ;
SigiloJan      ::= "#_"  CorpoId ;                      (* Janela, guia, subtela ou iframe *)
SigiloEvt      ::= "%_"  CorpoId ;                      (* Evento declarativo *)
SigiloDlg      ::= "@@_" CorpoId ;                      (* Tela/diálogo declarativo *)
SigiloTab      ::= "##_" CorpoId ;                      (* Tabela / matriz nomeada *)

(* 3. Literais Numéricos, Durações, Strings & Interpolação Nativa *)
NumeroBase     ::= Digito { [ "_" ] Digito } [ "." Digito { [ "_" ] Digito } ] ;
NumeroHexBin   ::= "0x" Hex { [ "_" ] Hex } | "0b" Bit { [ "_" ] Bit } | "0o" Oct { [ "_" ] Oct } ;
UnidadeTempo   ::= "ms" | "s" | "m" | "h" | "d" ;       (* ms=x1, s=x1000, m=x60000, h=x3600000, d=x86400000 *)
LiteralNum     ::= NumeroBase [ UnidadeTempo ] ;
LiteralBool    ::= "TRUE" | "FALSE" ;                   (* Case-insensitive; canônico MAIÚSCULO *)
LiteralNull    ::= "NULL" ;

EscapeStr      ::= "\\" ( "n" | "r" | "t" | "\\" | '"' | "'" | "`" | "u" Hex4 ) ;
StringSimples  ::= '"' { CharSemAspaDupla | EscapeStr } '"'
                 | "'" { CharSemAspaSimples | EscapeStr } "'" ;
TemplateDollar ::= '$"' { TextoSemChave | "{{" | "}}" | "{" Expressao "}" } '"'
                 | "$'" { TextoSemChave | "{{" | "}}" | "{" Expressao "}" } "'" ;
TemplateCrase  ::= "`" { CharSemCrase | EscapeStr | "${" Expressao "}" } "`" ;
LiteralString  ::= StringSimples | TemplateDollar | TemplateCrase ;

(* 4. Regra Estrita de Espaçamento em Operadores (ROOT-31 / ROOT-39 / ADR-222) *)
(* Obrigatório espaço antes e depois de operadores binários: a + b, x === y, k = v *)
(* Dispensam espaço: unários (!, ~, +/- unário), ++, --, ..., .., ..=, ::, ?., => *)
```

---

### 17.2 Gramática Sintática Formal EBNF (Núcleo Completo Marca v2.3+ - `ADR-218`..`ADR-224`)

```ebnf
(* 1. Estrutura de Programa e Blocos Estilo Pascal *)
Programa       ::= { Declaracao | Instrucao } EOF ;
Declaracao     ::= DeclSignal | BlocoEffect | DeclImport | DeclExport | DeclClasse | DeclFuncao ;

(* BEGIN...END obrigatório para >= 2 instruções; dispensado em instrução única;
   BEGIN pode vir na linha seguinte OU ao final da linha do cabeçalho: IF cond THEN BEGIN *)
BlocoPascal    ::= "BEGIN" { Instrucao } "END" ;
BlocoOuStmt    ::= BlocoPascal | Instrucao ;

Instrucao      ::= [ "OFF" ] ( BlocoIf | CmdGuard | BlocoUnless | BlocoMatch
                             | BlocoFor | BlocoWhile | BlocoUntil | BlocoRepeat | BlocoLoop
                             | BlocoTry | BlocoFallback | BlocoRetry | BlocoParallel
                             | BlocoLock | BlocoTimeout | BlocoScope | BlocoSpawn
                             | BlocoRegion | BlocoGroup | BlocoOn | CmdDefer
                             | DeclVar | CmdExpr | CmdAcaoBasica | CmdSwap | CmdIncDec
                             | CmdPush | CmdClamp | CmdDefault | CmdSilent | CmdAssert
                             | CmdUnsetDelete | CmdRetorno | CmdControle | BlocoCode | Chamada ) ;

(* 2. Condicionais, Guard & Seleção Múltipla *)
BlocoIf        ::= "IF" Expressao [ "THEN" ] BlocoOuStmt
                   { ( "ELSEIF" | "ELIF" | "ELSE" "IF" ) Expressao [ "THEN" ] BlocoOuStmt }
                   [ "ELSE" BlocoOuStmt ] ;
CmdGuard       ::= "GUARD" Expressao "ELSE" BlocoOuStmt ;
BlocoUnless    ::= "UNLESS" Expressao [ "THEN" ] BlocoOuStmt ;

BlocoMatch     ::= ( "MATCH" | "SWITCH" ) Expressao "BEGIN"
                   { ClausulaCase }
                   [ "DEFAULT" ":" { Instrucao } ]
                   "END" ;
ClausulaCase   ::= ( "CASE" | "WHEN" ) [ OpCaso ] ListaExprCaso [ "IF" Expressao ] ":" { Instrucao } ;
OpCaso         ::= "==" | "!=" | "~" | "~=" | "^" | "$=" | "~/" | "<" | "<=" | ">" | ">=" ;
ListaExprCaso  ::= ItemCaso { "," ItemCaso } ;
ItemCaso       ::= "_" | RangeExpr | Expressao ;        (* "_" = wildcard; "1..10" = intervalo *)

(* 3. Repetições (C++ 3 Cláusulas, Multi-Var, Range-Based, Python STEP, Pascal REPEAT..UNTIL, Labeled LOOP) *)
BlocoFor       ::= "FOR" "(" CabecalhoFor ")" [ "MAX" "=" Expressao ] [ "DO" ] BlocoOuStmt ;
CabecalhoFor   ::= ClausulaFor ";" ClausulaFor ";" ClausulaFor   (* Padrão (init; cond; step) OU auto-detectado (init; step; cond) *)
                 | [ "LET" | "VAR" | "CONST" ] PadraoDestr ( ":" | "OF" | "IN" ) Expressao ;
ClausulaFor    ::= [ ItemClausulaFor { "," ItemClausulaFor } ] ;
ItemClausulaFor::= [ "LET" | "VAR" | "CONST" ] Expressao [ OpAtrib Expressao ] ;

BlocoWhile     ::= "WHILE" Expressao [ "MAX" "=" Expressao ] [ "DO" ] BlocoOuStmt ;
BlocoUntil     ::= "UNTIL" Expressao [ "MAX" "=" Expressao ] [ "DO" ] BlocoOuStmt ;
BlocoRepeat    ::= "REPEAT" { Instrucao } "UNTIL" Expressao ;
BlocoLoop      ::= "LOOP" [ Ident ] BlocoOuStmt ;

(* 4. Resiliência, Concorrência Estruturada, Travas & Limpeza LIFO *)
BlocoTry       ::= "TRY" [ StringSimples ] [ "onError" "=" StringSimples ] BlocoOuStmt
                   [ "CATCH" [ "(" ] [ Ident ] [ ")" ] BlocoOuStmt ]
                   [ "FINALLY" BlocoOuStmt ] ;
BlocoFallback  ::= ( "FALLBACK" | "FAILBACK" | "FAILBK" ) BlocoOuStmt { "OR" BlocoOuStmt } ;
BlocoRetry     ::= "RETRY" [ "(" ListaArgs ")" | ListaArgs ] BlocoOuStmt
                   [ "ONFAIL" [ "(" ] [ Ident ] [ ")" ] BlocoOuStmt ] ;
BlocoParallel  ::= "PARALLEL" [ "(" ListaArgs ")" | ListaArgs ] "BEGIN"
                   { "BRANCH" BlocoOuStmt } "END" ;
BlocoLock      ::= ( "LOCK" | "WITH" "LOCK" ) ListaArgs BlocoOuStmt ;  (* Multi-lock ordenado anti-deadlock *)
BlocoTimeout   ::= "WITH" "TIMEOUT" Expressao BlocoOuStmt ;
BlocoScope     ::= "SCOPE" "(" ListaArgs ")" BlocoOuStmt ;
BlocoSpawn     ::= "SPAWN" "(" ListaArgs ")" BlocoOuStmt ;
BlocoRegion    ::= "REGION" [ StringSimples ] BlocoOuStmt ;
BlocoGroup     ::= "GROUP"  [ StringSimples ] BlocoOuStmt ;
BlocoOn        ::= "ON" Expressao BlocoOuStmt ;
CmdDefer       ::= "DEFER" BlocoOuStmt ;                (* Pilha LIFO executada no finally do bloco/rotina *)
BlocoCode      ::= "CODE" "{" CodigoJsTsSandbox "}" ;

(* 5. Comandos Básicos com Multi-Parâmetros Automáticos (ADR-221 / ADR-224) *)
DeclVar        ::= ( "LET" | "VAR" | "CONST" ) ItemDecl { "," ItemDecl } ;
ItemDecl       ::= ( PadraoDestr | SigiloVar [ ":" Tipo ] ) [ "=" Expressao [ ClausulaFb ] ] ;
CmdExpr        ::= "EXPR" ItemExpr { "," ItemExpr } ;
ItemExpr       ::= AlvoAtrib OpAtrib Expressao [ ClausulaFb ] | Expressao ;
AlvoAtrib      ::= PadraoDestr | AcessoMembro | SigiloVar ;
OpAtrib        ::= "=" | ":=" | "+=" | "-=" | "*=" | "/=" | "%=" | "**=" | "&=" | "^=" | "??=" | "||=" | "&&=" ;

CmdRetorno     ::= "RETURN" [ Expressao { "," Expressao } ] ;          (* >= 2 expressões -> tupla [e1, e2, ...] *)
CmdControle    ::= ( "BREAK" | "CONTINUE" ) [ Ident ]                  (* Ident = rótulo de LOOP *)
                 | "THROW" Expressao
                 | ( "EXIT" | "STOP" ) [ ListaArgs ] ;
CmdSwap        ::= "SWAP" SigiloVar "," SigiloVar { "," SigiloVar } ;  (* 2 vars = troca; N vars = rotação cíclica *)
CmdIncDec      ::= ( "INC" | "DEC" ) ( SigiloVar "," Expressao | SigiloVar { "," SigiloVar } ) ;
CmdPush        ::= ( "PUSH" | "UNSHIFT" ) SigiloVar "," Expressao { "," Expressao } ;
CmdPopShift    ::= ( "POP" | "SHIFT" ) SigiloVar [ "->" SigiloVar ] ;
BlocoTimes     ::= "TIMES" Expressao [ "AS" SigiloVar ] [ "DO" ] BlocoOuStmt ;
BlocoEvery     ::= "EVERY" Expressao [ "MAX" "=" Expressao ] [ "DO" ] BlocoOuStmt ;
BlocoMeasure   ::= "MEASURE" [ StringSimples ] "->" SigiloVar BlocoOuStmt ;
CmdClamp       ::= "CLAMP" SigiloVar "," Expressao "," Expressao ;
CmdDefault     ::= "DEFAULT" SigiloVar "=" Expressao { "," SigiloVar "=" Expressao } ;
CmdSilent      ::= "SILENT" Instrucao ;                                (* Executa com try/catch silencioso *)
CmdAssert      ::= ( "ASSERT" | "REQUIRE" ) Expressao { "," Expressao } ;
CmdUnsetDelete ::= ( "UNSET" | "DELETE" ) Expressao { "," Expressao } ;

CmdAcaoBasica  ::= ( "G.GET"   ListaGlobais   [ "->" DestinoSeta ]
                   | "G.SET"   ItemGlobalSet  { "," ItemGlobalSet }
                   | "LOCK"    ListaArgs                               (* Forma inline sem bloco: lock.acquire *)
                   | "UNLOCK"  ListaArgs
                   | "STATUS"  [ "sub" "=" ] ListaArgs
                   | "PRINT"   ListaArgs
                   | "LOG"     ListaArgs
                   | "WAIT"    ( ListaObjsDom | ListaArgs )            (* Duração/ms OU 1..N @_Objetos *)
                   | "STOP"    [ ListaArgs ]
                   | "DIALOG"  ( Ident "(" ListaArgs ")" | ListaArgs ) [ "->" DestinoSeta ]
                   | "CLICK"   ListaArgs                               (* 1..N @_Objetos *)
                   | "FILL"    ( ItemFill { "," ItemFill } | ListaArgs )
                   | "READ"    ListaArgs [ "->" DestinoSeta ]          (* 1..N @_Objetos -> $v ou [$v1, $v2] *)
                   | "CALL"    ItemCall { "," ItemCall } )
                   [ ClausulaFb ] ;
ItemGlobalSet  ::= ( SigiloGlobal "=" Expressao ) | ( ( "op" | "mode" | "ttl" ) "=" Expressao ) ;
ItemFill       ::= SigiloObj "=" Expressao ;
ItemCall       ::= IdentQualif [ "(" [ ListaArgs ] ")" ] ;
DestinoSeta    ::= SigiloVar | "[" SigiloVar { "," SigiloVar } "]" ;
ClausulaFb     ::= ( "FALLBACK" | "FAILBACK" | "FAILBK" ) ( "WAIT" Expressao | "STOP" [ Expressao ] | "STATUS" Expressao | Expressao ) ;

(* 6. Desestruturação Recursiva (LET / VAR / CONST / FOR / FUNCTION / Atribuição) *)
PadraoDestr    ::= PadraoArray | PadraoObjeto | SigiloVar ;
PadraoArray    ::= "[" [ ItemPadArr { "," ItemPadArr } ] "]" ;
ItemPadArr     ::= "..." SigiloVar | PadraoDestr [ "=" Expressao ] ;
PadraoObjeto   ::= "{" [ ItemPadObj { "," ItemPadObj } ] "}" ;
ItemPadObj     ::= "..." SigiloVar | Ident [ ":" PadraoDestr ] [ "=" Expressao ] ;

(* 7. Funções, Classes, Reatividade & Módulos Locais (MV3-Safe) *)
DeclFuncao     ::= [ "ASYNC" ] "FUNCTION" Ident "(" [ ListaParams ] ")" [ ":" Tipo ] BlocoOuStmt ;
ListaParams    ::= ParamDecl { "," ParamDecl } ;
ParamDecl      ::= "..." SigiloVar | ( PadraoDestr | SigiloVar [ ":" Tipo ] ) [ "=" Expressao ] ;
DeclClasse     ::= "CLASS" Ident [ ( "EXTENDS" | ":" ) Ident ] "BEGIN" { DeclFuncao } "END" ;
DeclSignal     ::= "SIGNAL" SigiloVar [ ":" Tipo ] [ "=" Expressao ] [ ClausulaFb ] ;
BlocoEffect    ::= "EFFECT" [ "(" [ ListaDeps ] ")" ] BlocoOuStmt ;
DeclImport     ::= "IMPORT" ( StringSimples | "{" ListaSpecs "}" "FROM" StringSimples | "*" "AS" Ident "FROM" StringSimples ) ;
DeclExport     ::= "EXPORT" ( "DEFAULT" ( Declaracao | Expressao ) | "{" ListaSpecs "}" | Declaracao ) ;

(* 8. Hierarquia de Precedência de Expressões (da menor para a maior) *)
Expressao      ::= IfInline | Ternario ;
IfInline       ::= "IF" Expressao "THEN" Expressao { ( "ELSEIF" | "ELIF" ) Expressao "THEN" Expressao } "ELSE" Expressao ;
MatchInline    ::= ( "MATCH" | "SWITCH" ) Expressao "BEGIN" { ClausulaCase } [ "DEFAULT" ":" { Instrucao } ] "END" ;
Ternario       ::= PipeExpr [ "?" Expressao ":" Expressao ] ;
PipeExpr       ::= LogicoOr   { ( "|" | "|>" | "->" ) LogicoOr } ;
LogicoOr       ::= LogicoXor  { ( "OR"  | "||" | "??" | "?:" ) LogicoXor } ;
LogicoXor      ::= LogicoAnd  { "XOR" LogicoAnd } ;
LogicoAnd      ::= Igualdade  { ( "AND" | "&&" ) Igualdade } ;
Igualdade      ::= Relacional { ( "===" | "!==" | "==" | "!=" | "<>" | "~=" | "$=" | "~/" | "IS" [ "NOT" ] ) Relacional } ;
Relacional     ::= RangeExpr  ( ( "<" | "<=" | ">" | ">=" ) RangeExpr { ( "<" | "<=" | ">" | ">=" ) RangeExpr }
                              | "BETWEEN" RangeExpr "AND" RangeExpr
                              | [ "NOT" ] "IN" RangeExpr )? ;
RangeExpr      ::= Soma [ ( ".." | "..=" ) Soma [ "STEP" Mult ] ] ;
Soma           ::= Mult   { ( "+" | "-" | "&" ) Mult } ;
Mult           ::= Pow { ( "*" | "/" | "DIV" | "%" | "MOD" ) Pow } ;
Pow            ::= Unaria [ "**" Pow ] ;                (* Associativa à direita: 2 ** 3 ** 2 === 512 *)
Unaria         ::= ( "NOT" | "!" | "~" | "-" | "+" | "++" | "--" | "TYPEOF" | "NEW" ) Unaria | Posfixa ;
Posfixa        ::= Primaria { ( "." | "?." | "::" ) Ident
                            | [ "?." ] "[" Expressao { "," Expressao } "]"
                            | [ "?." ] "(" [ ListaArgs ] ")"
                            | ( "++" | "--" ) } ;
Primaria       ::= LiteralNum | LiteralString | LiteralBool | LiteralNull
                 | Lambda | ListComp | LiteralArray | LiteralObjeto
                 | "(" Expressao [ ClausulaFb ] ")"
                 | SigiloVar | SigiloObj | SigiloJan | SigiloEvt | SigiloDlg | SigiloTab | Ident ;

Lambda         ::= ( "(" [ ListaParams ] ")" | SigiloVar | Ident ) "=>" ( BlocoPascal | Expressao ) ;
ListComp       ::= "[" Expressao "FOR" PadraoDestr ( "IN" | "OF" | ":" ) Expressao [ "IF" Expressao ] "]" ;
DictComp       ::= "{" "[" Expressao "]" ":" Expressao "FOR" PadraoDestr ( "IN" | "OF" | ":" ) Expressao [ "IF" Expressao ] "}" ;
LiteralArray   ::= "[" [ ( "..." Expressao | Expressao ) { "," ( "..." Expressao | Expressao ) } ] "]" ;
LiteralObjeto  ::= "{" [ ItemObjLit { "," ItemObjLit } ] "}" ;
ItemObjLit     ::= "..." Expressao | "[" Expressao "]" ":" Expressao | Ident ":" Expressao | SigiloVar ;

ListaArgs      ::= ArgItem { "," ArgItem } ;
ArgItem        ::= "..." Expressao | Ident "=" Expressao | Expressao ;
IdentQualif    ::= Ident { ( "." | "::" ) Ident } ;
Tipo           ::= "auto" | "any" | "string" | "number" | "boolean" | "list" | "record" | "table" | "object" | "date" | "error" | "void" ;
```

---

### 17.3 Álgebra Simbólica, Sistema de Tipos & Semântica Operacional Formal

```text
1. Universo de Sigilos & Resolução Case-Insensitive:
   Σ = { $_:Ctx/DOM, $__:LocalUUID, &_:ConstImutavel, $$_:GlobalMultiGuia,
         @_:ObjDOM, #_:Janela/Subtela, %_:Evento, @@_:Dialogo, ##_:Tabela, ():Rotina }
   ∀ x ∈ Σ : resolve(x) ≡ resolve(toLowerCase(x))
   Ordem de lookup léxico-dinâmico:
     env.* ≻ const.* ≻ dynFrame(UUID) ≻ lexEnv(closure/param) ≻ pilhaEscopos ≻ signal ≻ contexto ≻ global

2. Álgebra de Blocos Pascal & Preservação de Linha:
   Desugar₁:₁ : FonteMarcaV23 → FonteAstCompilavel
   |linhas(Desugar₁:₁(S))| = |linhas(S)|   (invariante para breakpoints, profiler e diagnósticos)
   Bloco(k) = BEGIN s₁ ... sₙ END  (n ≥ 0)   |   s₁  (n = 1, dispensando BEGIN..END)

3. Álgebra de Multi-Parâmetros Automáticos (Morfismo 1 ⇄ N):
   • Funções unárias puras f ∈ {text.trim, text.upper, text.lower, text.len, type.toNumber, type.toInt, type.toString, type.toBoolean}:
       f(x)          ↦ v
       f(x₁,...,xₙ)  ↦ [f(x₁), ..., f(xₙ)]    (n ≥ 2)
   • Redutores variádicos r ∈ {math.add, math.sub, math.mul, math.div, math.min, math.max, math.avg, logic.all, logic.any, logic.none, logic.xor, logic.coalesce}:
       r(a₁,...,aₙ)  ≡ fold(flatten([a₁,...,aₙ]))
   • Comandos declarativos multi-alvo:
       SWAP(v₁, v₂, ..., vₙ)       ≡ [v₁, v₂, ..., vₙ] ← [v₂, ..., vₙ, v₁]
       INC(v₁, ..., vₙ) / INC(v,k) ≡ v₁++; ...; vₙ++   |   v += k
       PUSH(L, e₁, ..., eₙ)        ≡ L ← [...L, e₁, ..., eₙ]
       CLAMP(v, lo, hi)            ≡ v ← math.clamp(v, lo, hi)
       DEFAULT(v₁=e₁, ..., vₙ=eₙ)  ≡ v₁ ??= e₁; ...; vₙ ??= eₙ
       RETURN e₁, ..., eₙ          ≡ RETURN [e₁, ..., eₙ]   (n ≥ 2)
       LOCK(s₁, ..., sₙ)           ≡ acquire(sort(unique({s₁,...,sₙ})))   (ordem total ⇒ livre de deadlock)
       DEFER(d₁); ...; DEFER(dₖ)   ⇒ finally { eval(dₖ); ...; eval(d₁) }  (ordem LIFO garantida em RETURN/THROW)

4. Comparações Encadeadas & Intervalos:
   a ≺₁ b ≺₂ c   ≡   (a ≺₁ b) ∧ (b ≺₂ c)     onde ≺ᵢ ∈ {<, <=, >, >=}
   x BETWEEN a AND b   ≡   (x >= a) ∧ (x <= b)
   (a .. b STEP s)     ≡   [k | k = a + i·s, i ≥ 0, (s>0 ⇒ k≤b) ∧ (s<0 ⇒ k≥b)], |lista| ≤ 2000

5. Pipeline Completo da Cadeia Fase 2 & Invariantes de Segurança (ROOT-00 / ROOT-25 / ROOT-40):
   Pipeline(S) = Lexer(v2.3) ▷ Desugar₁:₁ ▷ Parser(49 Nós AST) ▷ Semântico(ROOT-40) ▷ Otimizador(SSA/CSE) ▷ IR_Normalizada ▷ CFG/SSA ▷ MotorÚnicoAST(Dual-Plane + PonteWIT)
   Sec(S)      ⇒ ¬∃ eval ∧ ¬∃ new Function ∧ ¬∃ ImportRemoto(http/https/data/blob/ftp) ∧ ¬∃ Escrita(__proto__|prototype|constructor)
   Import(Δ)   = MergeParcial(padrão) ∨ Diff(Unified @@ ∨ Sintético -/+) ∨ Sobrescrever(explícito)
```

---

### 17.4 Regras de Ouro & Protocolo de Geração para IAs Externas (`Marca v2.3+`)

1. **Sintaxe Canônica Única (Zero Hibridismo):** gere exclusivamente blocos ```` ```marca ```` em **Marca v2.3+** (instruções e operadores-palavra em inglês **MAIÚSCULO**, `EXPR` em atribuições, `BEGIN ... END` em blocos com múltiplas linhas e omitido em linha única, **zero `{ }`, zero `;` final e zero `await`**). Estilos vão em ```` ```css ```` sob `## Estilos CSS`.
2. **Multi-Parâmetros & Expressividade Primeiro:** prefira formas enxutas nativas (`LET $__a = 1, $__b = 2`, `DEFAULT $__a = 10, $__b = "X"`, `GUARD !type.isBlank($_P) ELSE RETURN`, `REQUIRE $__x > 0, "Veio:", $__x`, `INC $__i, 2`, `PUSH $__lista, 1, 2`, `CLAMP $__v, 0, 100`, `SILENT CLICK @_Banner`, `DEFER STATUS "Fim"`, `WAIT 1.5s`, `WAIT @_A, @_B`, `FILL @_A = "x", @_B = "y"`, `READ @_A, @_B -> [$__a, $__b]`, `G.GET $$_A, $$_B -> [$__a, $__b]`, `$"Proc {$_P}: {$__n}"`, `0 < $__x <= 100`, `FOR ($__i = 0; $__i < 10; $__i++) MAX = 50 DO`, `MATCH $__v BEGIN CASE 1..10: ... CASE _: ... END`).
3. **Forma de Objeto Obrigatória (`ROOT-40`):** toda função nativa usa `objeto.metodo(...)` (`text.*`, `math.*`, `type.*`, `logic.*`, `list.*`, `obj.*`, `date.*`, `calendar.*`, `regex.*`, `crypto.*`, `web.*`, `dom.*`, `ui.*`, `tab.*`, `window.*`, `subscreen.*`, `sync.*`, `http.*`, `db.*`, `prefs.*`, `file.*`, `trigger.*`, `dialog.*`, `table.*`, `flow.*`, `fn.*`).
4. **Sigilos Sem Chaves (`ROOT-27` / `ROOT-29`):** use sempre `$_`, `$__`, `&_`, `$$_`, `@_`, `#_`, `%_`, `@@_`, `##_` e `rotina()`, sem `${...}` fora de template crase `` `...` `` e sem prefixos redundantes (`v_`, `g_`, `s_`, `al_`, `Obj_`, `Win_`).
5. **Segurança & Isolamento (`ROOT-00` / `ROOT-21`):** jamais emita `eval()`, `new Function()`, `document.querySelector()`, `fetch()` direto ou URLs remotas em `IMPORT`/`herda`. Toda URL, seletor e variável pertence ao `.md`.
6. **Imutabilidade de Vínculos DOM & Entidades Desabilitadas (`ROOT-30`):** nunca atribua valor a variáveis DOM vinculadas (somente leitura) nem referencie objetos/rotinas com `Ativo: false`; para desabilitar uma linha temporariamente use `OFF <instrucao>`.
7. **Formato de Resposta para Edições (Merge Parcial / Diff):** em alterações sobre um `.md` existente, devolva apenas as seções/rotinas modificadas ou um bloco diff (`-`/`+` ou `@@`) preservando intactos os demais contextos, tabelas e cabeçalhos.
8. **Checklist de Auto-Auditoria antes de responder:** (a) todo `BEGIN` tem seu `END`? (b) nenhum `{`/`}` de bloco, `;` final ou `await` vazou? (c) operadores binários têm espaço antes/depois e todo comentário `//` ou `#` tem espaço após o marcador (padrão canônico da IA externa: `// texto`)? (d) toda rotina referenciada e todo `@_Objeto` estão declarados nas tabelas do `.md`?

---

## Capítulo 18 - 5 Projetos Completos Prontos (Do Iniciante ao Engenheiro/SysAdmin)

### Projeto 1 (Iniciante) - Preenchimento de Formulário com Validação
```marca
aguardarElementos(@Obj_CampoEmail, estabilizacaoMs=150, apenasVisiveis=TRUE)
EXPR $EmailValido = regex.match($v_Email, "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")
IF !$EmailValido THEN
BEGIN
  dialog.message("Validação", "E-mail inválido: " + $v_Email)
  RETURN FALSE
END
web.fill(@Obj_CampoEmail, $v_Email)
WAIT 200
web.pointerClick(@Obj_BtnEnviar)
```

### Projeto 2 (Intermediário) - Raspagem em Shadow DOM + Tabela com XPath Reverso
```marca
EXPR $HostCard = web.shadow("painel-resultados", "table.dados")
EXPR $Itens = web.readAll(@Obj_CelulasCodigo, "Text")
EXPR $Unicos = fn.unique($Itens)
FOR ($Cod OF $Unicos) DO
BEGIN
  IF !dom.isSeen(@Obj_CelulasCodigo, $Cod) THEN
  BEGIN
    dom.markSeen(@Obj_CelulasCodigo, $Cod)
    STATUS "Coletado: " + $Cod
  END
END
```

### Projeto 3 (Intermediário/Avançado) - Monitoramento Reativo 2 Níveis com Auto-Refresh
```marca
// Observa aparecimento do painel e mantém $TotalPendentes atualizado em tempo real sem polling
EXPR $IdObs = dom.watchObject(@Obj_ContadorPendentes, var = "$TotalPendentes", prop = "Text", onRefresh = "reagirMudancaFila")
dom.waitAndSync(@Obj_TituloItem, "$ItemAtual", "Text", 10000)
EXPR $Mudou = ($ItemAtual !== $UltimoItemProcessado)
IF $Mudou THEN
BEGIN
  EXPR $UltimoItemProcessado = $ItemAtual
  processarItemAtual()
END
```

### Projeto 4 (Especialista / SysAdmin / DBA) - Pipeline Concorrente + Web Lock + FSM + JSON Schema
```marca
fsm.define("fsm_sync", {
  inicial: "idle",
  estados: { idle: { on: { GO: "running" } }, running: { on: { DONE: "ok", FAIL: "err" } }, ok: { final: true }, err: {} }
});
await fsm.transition("fsm_sync", "GO");

with lock($global.s_CommitBanco, "exclusive") {
  code {
    const payload = { id: $CodigoAtual, qtd: Number($TotalPendentes ?? 0), ts: Date.now() };
    $PayloadCommit = payload;
  }
  $Chk = schema.validate($PayloadCommit, { type: "object", required: ["id", "qtd"] });
  if (!$Chk.valido) {
    await fsm.transition("fsm_sync", "FAIL");
    return false;
  }
  parallel(mode = "allSettled", timeoutMs = 15000) {
    branch { await enviarDadosPrimarios(); }
    branch { await registrarAuditoria(); }
  }
}
await fsm.transition("fsm_sync", "DONE");
```

### Projeto 5 (Fluxo IA Externa) - Evolução Cirúrgica via Diff Nativo
```diff
@@ -1,4 +1,5 @@
 $Pronto = @Obj_BotaoEnviar.exists && !@Obj_Spinner.exists;
-if ($Pronto) {
-  await web.click(@Obj_BotaoEnviar);
+if ($Pronto && !web.isObscured(@Obj_BotaoEnviar)) {
+  await wait(150);
+  await web.pointerClick(@Obj_BotaoEnviar);
 }
```

---

## Adendo de Evolução Canônica da Linguagem Marca (`v26.1212.79-beta` - `ADR-042` a `ADR-046`)

### A. Padrão Canônico de Sigilos e Interpolação (Fim do Uso Padrão de `${...}`)
- **Sigilo Canônico Obrigatório no Padrão Oficial:** Toda referência a variável em código, parâmetros nomeados (`button = $_Bnt`, `items = $v_Lista`, `ifVar = $v_Flag`, `var = $Var_X`), laços (`for ($item of $lista)`), chaves de deduplicação (`Executar1xPor: $Var_X` / `$page.url`) e seletores parametrizados (`:eq($v_Idx)`, `[title*="$_Etiqueta" i]`) usa o **sigilo `$Var`** (nunca `${Var}` como padrão; `${...}` permanece aceito exclusivamente por compatibilidade retroativa).
- **Propriedades Nativas de Página:** `$page.url` (`page.url`) e `$page.title` (`page.title`) são resolvidas nativamente em expressões, condições e chaves `Executar1xPor` / `executarUmaVezPor` sem depender de variáveis internas legadas (`_Url_Atual`).
- **Imutabilidade Estrita de Vínculos DOM (`SEM_DOM_SOMENTE_LEITURA`):** Variáveis declaradas em `## Vinculos de Variaveis DOM` (`Var_*`) são estritamente **somente leitura** e validadas pelo Semântico (`semantico.js` / `pipeline-linguagem.js`). Estados graváveis de contexto usam o prefixo `v_*` (ou `$_*` em escopo local).
- **Avaliação de Expressões Puras em Argumentos:** Chamadas puras (`Concat(...)`, `coalesce(...)`, `str.*(...)`, `math.*(...)`, `date.*(...)`, `regex.*(...)`) são avaliadas automaticamente dentro de argumentos de comandos como `status(...)`, `dialog.message(...)`, `dialog.input(...)`, `dialog.select(...)` e `global.set(...)`.

### B. Novas Primitivas Genéricas Multi-Guia, Viewport e Tabelas Dinâmicas (`ADR-042` / `ADR-043`)
| Primitiva | Ação Compilada | Descrição & Comportamento Web (Zero Polling) |
| :--- | :--- | :--- |
| `tab.read(url, @Obj, regex = ..., waitMs = N)` | `TAB_READ` | Varre todos os nós (`querySelectorAll`/XPath snapshot + Shadow DOM + `allFrames`) na guia externa e aguarda até `waitMs` extrair correspondência real. |
| `tab.readAll(url, @Obj, regex = ..., waitMs = N)` | `TAB_READ_ALL` | Retorna Array com todos os textos únicos extraídos de `@Obj` em outra guia (`allFrames`). |
| `tab.action(url, target = @Obj, ..., actionTarget=@Obj2, ifVar = $v_Flag)` | `TAB_ACTION_MATCH` | Executa clique, preenchimento ou fechamento condicional em abas externas com suporte a cláusula `fallback`. |
| `tab.open(url, active=false, waitMs = 0)` | `TAB_OPEN` | Abre nova guia via API de abas do navegador com espera orientada ao evento `tabs.onUpdated`. |
| `tab.focus(url, title="...")` / `tab.switchPrevious()` | `TAB_FOCUS` | Foca guia por URL/título entre janelas ou alterna para a guia anterior (substitui atalhos OS). |
| `tab.waitFocus(timeoutMs)` | `TAB_WAIT_FOCUS` | Aguarda foco da guia via eventos `visibilitychange` + `focus` (zero CPU). |
| `tab.waitClose(url, timeoutMs)` | `TAB_WAIT_CLOSE` | Aguarda fechamento de guias correspondentes via evento `tabs.onRemoved` (zero polling). |
| `web.clickFirstVisible(@Obj)` / `web.readFirstVisible(@Obj, attr)` | `WEB_CLICK_FIRST_VISIBLE` / `WEB_READ_FIRST_VISIBLE` | Age ou lê o primeiro elemento realmente visível na viewport (`getBoundingClientRect`), substituindo OCR de tela. |
| `table.<id>.add(Col1=$v1, Col2=$v2)` | `TABLE_ADD` | Insere dinamicamente nova linha na tabela em memória do contexto. |

### C. Evoluções de Diálogos e Arquitetura Multi-Frame Cross-Origin (`ADR-043` a `ADR-045`)
- **`dialog.form` (`multiselect`):** aceita pares `Rotulo => Valor`, campo de filtro instantâneo (`>= 4` opções), botões `Todos`/`Nenhum` e serialização em string (`|`) ou Array.
- **`dialog.select` (`UX-60`):** filtro instantâneo com auto-foco, navegação por teclado (`↑`/`↓`/`Enter`/`Esc`) e duplo clique.
- **`dialog.message`:** aceita `buttons = "Yes|No"`, `"Retry|Cancel"`, `"OK|Cancel"` ou qualquer lista de botões separada por `|`.
- **Multi-Frame Cross-Origin (`ADR-044`):** subtelas `iframe` (com origem própria em `urlsBase`) executam `main()` e eventos exclusivamente no frame correspondente, herdam variáveis da guia-mãe e auto-hidratam automaticamente a cada navegação dinâmica do iframe via sessão persistida.

### D. Pseudolinguagem Oficial Marca (Inglês Canônico, Verificação Estática Pré-Execução e Intermediador Multi-Linguagem - `v26.1212.83-beta` / `ADR-050`)
- **Identidade Oficial em `.md`:** Todo pacote canônico utiliza `- linguagemPadrao: marca` e blocos cercados ```` ```marca ```` com palavras-chave, tipos e esperas em inglês canônico (`waitForElements`, `waitForPageLoad`, `waitForWindow`, `stabilizeMs`, `visibleOnly`), preservando aliases legados em PT-BR apenas para retrocompatibilidade.
- **Verificação Estática Pré-Execução (`semantico.js` + `pipeline-linguagem.js`):** captura erros de **tipo** (`SEM_TIPO_INCOMPATIVEL`, `SEM_OPERACAO_TIPO_INVALIDA`, `SEM_ARG_TIPO_INVALIDO`, `SEM_RETORNO_TIPO_INCOMPATIVEL`), **imutabilidade DOM** (`SEM_DOM_SOMENTE_LEITURA`), **sintaxe** (`LEX_*`, `SIN_*`) e **gramática** antes de rodar qualquer instrução no runtime.
- **Intermediador Reutilizável & Definições Carregáveis Multi-Linguagem (`compiler/intermediador-linguagem.js` + `compiler/definicao-linguagem-marca.json`):** desacopla o Editor do Studio do compilador/runtime e permite carregar definições externas de linguagens (`.json` ou `.md`), suportando nativamente importação e adaptação opcional de **15 sub-linguagens**: `marca`, `python`, `javascript`, `typescript`, `vbscript`, `c`, `cpp`, `pascal`, `pascal_oo`, `csharp`, `java`, `power_automate`, `css`, `md` e `json`.

### E. Suite Moderna de Sincronização Web (`sync.*` - Zero Polling, Multi-Frame/Multi-Guia e Iterações/Lotes - `v26.1212.84-beta` / `ADR-051`)
| Primitiva | Ação Compilada | Uso Típico (Web / SPA / Multi-Frame / Lotes) |
| :--- | :--- | :--- |
| `sync.domStable(@Obj?, quietMs = 250, timeoutMs = 10000)` | `SYNC_DOM_STABLE` | `MutationObserver` quiescence: aguarda contêiner DOM/SPA parar de mutar por `quietMs` (ideal para Angular/React/RichFaces). |
| `sync.netIdle(quietMs = 300, timeoutMs = 10000)` | `SYNC_NET_IDLE` | Contagem real de `fetch`/`XHR` em voo via sensor `MAIN` world (`observador-rede-rota-main.js`) + fallback `PerformanceObserver`. |
| `sync.netWait(urlPattern, timeoutMs = 15000)` / `net.wait` | `SYNC_NET_WAIT` | Aguarda resposta AJAX/`fetch` específica retornando `{ ok, url, status, body }`. |
| `sync.routeWait(urlPattern, timeoutMs = 15000)` / `route.wait` | `SYNC_ROUTE_WAIT` | Aguarda navegação SPA (`Navigation API` + `pushState`/`replaceState` + `popstate`/`hashchange` + `webNavigation.onHistoryStateUpdated`). |
| `sync.inViewport(@Obj, threshold = 0.1, timeoutMs = 10000)` / `dom.waitVisible` | `SYNC_IN_VIEWPORT` | `IntersectionObserver` nativo: aguarda elemento entrar visível na viewport (zero polling, ideal para *lazy-load*). |
| `sync.throttle(key, intervalMs = 500)` / `sync.debounce(key, waitMs = 300)` | `SYNC_RATE_LIMIT` | Controle de cadência anti-burst em iterações automatizadas, cliques rápidos e criações em massa. |
| `sync.signal(name, payload?)` / `sync.waitSignal(name, timeoutMs = 15000)` | `SYNC_SIGNAL` / `SYNC_WAIT_SIGNAL` | Sinalização nomeada instantânea entre iframes cross-origin e guias via Service Worker (zero polling). |
| `sync.barrier(name, parties = 2, timeoutMs = 15000)` | `SYNC_BARRIER` | Barreira de rendezvous: sincroniza `N` ramos paralelos, iframes ou abas até todos chegarem ao ponto comum. |
| `sync.latch(name, count)` / `sync.countDown(name)` / `sync.awaitLatch(name, timeoutMs)` | `SYNC_LATCH` | CountDownLatch: aguarda `K` tarefas/guias/criações em segundo plano concluírem antes de prosseguir. |
| `sync.queuePush(name, item)` / `sync.queuePop(name, timeoutMs)` / `sync.queueSize(name)` | `SYNC_QUEUE` | Canal FIFO assíncrono Produtor-Consumidor (estilo CSP) entre guias/frames para pipelines de leitura e criação em lote. |
| `sync.setState(key, value)` / `sync.waitState(key, expectedValue, timeoutMs)` | `SYNC_WAIT_STATE` | Espera reativa orientada a evento até que um estado compartilhado atinja o valor esperado. |

### F. Arquitetura Ideal no Browser (`ROOT-00 [Prioridade -99]` + `ROOT-23` - `v26.1212.88-beta` / `ADR-054` / `ADR-055`)
- **Prioridade `-99` (Políticas da Google / Chrome Web Store MV3):** zero `eval()`, zero `new Function()`, zero `sandbox` com `'unsafe-eval'`, zero `Blob` executável e zero código remoto.
- **4 Níveis Pragmáticos:** **Nível 1 (AST Normalizada)** unificando 16 dialetos (imperativos + Fórmulas Reativas `:=`); **Nível 2 (IR Tipada de Médio Nível Simplificada)** com verificação leve pré-execução, análise estática `isPureSync` e slots locais O(1) (`ir-ast-normalizada.js`), mantendo `analisador-cfg-ssa.js` opcional; **Nível 3 (LLVM/Wasm)** dispensado por não ter acesso direto ao DOM; **Nível 4 (Contratos Rígidos `WebIDL`/`WIT`)** em `contratos-wit-webidl.json` + `ponte-wit-webidl.js` sob *Capabilities* O(1).
- **Motor Único AST & Topologia Dual-Plane (`ADR-181` / Baseline Chromium 159+):** execução unificada em `runtime/interpretador-ast.js` (`modo1_interpretado`) dentro do Coordenador Offscreen (`runtime/automate-scheduler.js`) com `pausar()`, `retomar()`, `avancarEntrando()`, `avancarLinhaInteira()`, `sairDaFuncao()`, `voltarUmPasso()`, `repetirInstrucao()`, `hotSwapUnidade()`, breakpoints, estado reativo *Signals* (`signals-reativos.js`) e roteamento cross-origin/cross-tab via `hal-frame-router-sw.js` e `hal-tab-router-sw.js` *(o antigo Modo 2 Híbrido / `transpilador-ast-js.js` foi aposentado no Corte Tempo 1 da Parte `1.4`)*.
- **Controle de Exceções, `with timeout(ms)` e Classes OO (`ADR-058` / `ADR-059`):** suporte completo a `try / catch (e) / finally` (com objeto de erro estruturado `{ message, type, codigo, timestamp }` retrocompatível com string via `toString()`), `throw new Error(...)`, Python `raise` / `raise Exception(...)`, `with timeout(ms) { ... }` (`Promise.race` com limpeza de timer) e preservação de `this.` em classes JS/Python/Marca.
- **Isolamento Genérico de Guias Filhas (`onlyChildren = true` - `ADR-061`):** em `tab.read`, `tab.check` e `tab.action`, o parâmetro opcional `onlyChildren = true` restringe a inspeção e ação exclusivamente às guias filhas abertas pela guia-mãe da sessão (`openerTabId` ou registro interno da automação), impedindo qualquer confusão com guias abertas manualmente pelo usuário.
- **Interface Nativa Chrome Side Panel & Host Offscreen Unificado (`ADR-059` / `ADR-061`):** acompanhamento visual, variáveis, guias filhas e depuração passo a passo (`ENGINE_DEBUG_EVENT`) rodam no `chrome.sidePanel` nativo (`src/cfg/sidepanel.html`) com **Zero-CPU quando fechado**, e o Host Offscreen Unificado (`src/cfg/offscreen.html`) atende Pomodoro e Automate sob demanda sem conflito e sem `'unsafe-eval'`.

---

## Adendo de Consolidação Plena da Linguagem Marca (`v26.1212.131-beta` - `ADR-085` a `ADR-095` / `ROOT-21`, `ROOT-25`, `ROOT-26`, `ROOT-27`)

### G. Sigilos Canônicos Sem `{}` (`ROOT-27` - `ADR-087`)
- **Aceitação universal na entrada:** O lexer (`compiler/lexer.js`), o normalizador (`compiler/normalizador-sintaxe.js`), o parser Markdown (`automate-parser-md.js`) e o motor de interpolação (`automate-motor-fluxo.js`) aceitam **sempre** as notações com chaves (`${Var}`, `${$Var}`, `@{Obj}`, `#{Jan}`, `%{Evt}`) por retrocompatibilidade e flexibilidade de importação.
- **Padrão canônico de saída e persistência:** Toda a interface do Studio/Side Panel, todos os arquivos `.md` e toda serialização utilizam **exclusivamente a forma limpa sem `{}`** (`$Var`, `@Obj`, `#Jan`, `%Evt`), removendo as chaves automaticamente ao importar, normalizar e salvar (preservando `${...}` apenas dentro de *template literals* JavaScript com crase).
- **Caminhos pontuados em variáveis locais e parâmetros numéricos dinâmicos (`ADR-093` / `ADR-094`):** Leituras como `$_VerifAutos.extractedText` e `$_VerifAutos.ok` funcionam em `SET_VAR`, condições e interpolações; parâmetros de espera (`waitMs = $waitMs`, `timeoutMs = $C_TIMEOUT_AUTOS_MS`) preservam referências `$Var` tanto no parser quanto no *round-trip* e na execução.

### H. Constantes Imutáveis (`💎`), Variáveis Locais UUID e Variáveis de Ambiente (`ADR-085` / `ADR-086` / `ADR-088`)

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `const.set(nome, valor)` / `const NOME = valor;` | `CONST_SET` | `any` | Declara constante imutável no escopo `💎 Constantes`. Reatribuição lança `TypeError` (`AST_CONST_REASSIGN`) e `var.destroy()` retorna `false`. |
| `const.get(nome, padrao?)` / `const.has(nome)` / `const.all()` | - (AST/Stdlib) | `any` / `boolean` / `record` | Consulta constante imutável por nome, testa existência ou lista todas as constantes ativas. |
| `var.local(nome, valor)` | - (AST) | `any` | Cria variável local isolada por **UUID único de frame**; sub-funções chamadas enxergam e atualizam a local da chamadora, ramos `parallel` ficam isolados e o escopo é destruído automaticamente ao sair. |
| `var.destroy(nome)` / `unset(nome)` / `destroy(nome)` | `VAR_DESTROY` | `boolean` | Destrói explicitamente uma variável mutável da memória do runtime (constantes e chaves de sistema `env.*` são protegidas). |
| `var.exists(nome)` / `var.uuid(nome)` / `var.history(nome?)` / `var.heapSize()` | - (AST) | `boolean` / `string` / `record` / `number` | Verifica existência, obtém UUID interno do frame, consulta histórico de última mudança (`alteradoEm`, `alteradoEmFmt` no TZ do SO, `valorAnterior`, `qtdMudancas`) e mede o heap local. |
| `env.get(chave, padrao?)` / `env.set(chave, valor)` / `env.has(chave)` / `env.all()` | - (AST/Stdlib) | `any` / `boolean` / `record` | Acessa o grupo `🌿 Ambiente` auto-mapeado (`$env.timezone`, `$env.tzOffset`, `$env.isoLocal`, `$env.dateBr`, `$env.timeBr`, `$env.dateTimeBr`, `$env.url`, `$env.hostname`, `$env.pathname`, `$env.title`, `$env.extVersion`, `$env.contextId`, `$env.routineName`, `$env.mode`). Chaves de sistema são somente leitura; chaves customizadas aceitam `env.set()`. |

### I. Verificação Estendida de Estados de Guia/Janela (`#Win` / `tab.*` / `window.*`) e Subframes (`ADR-088` / `ADR-089`)

Todas as primitivas abaixo aceitam tanto um padrão de URL (`"detalhe"`) quanto uma subtela declarada (`#Win_Consulta-Processo`), além dos parâmetros opcionais `frame = "iframe#id"` (inspeciona subframes same-origin recursivamente e cross-origin via `allFrames: true`) e `onlyChildren = true` (restringe às guias filhas abertas pela automação). Também suportam a sintaxe pontuada `#Win.state()`, `#Win.waitLoaded()`, `#Win.isBlank()`, `#Win.hasObject(@Obj)`, `#Win.waitObject(@Obj, 6000)`, `#Win.verify(@Obj, expected = $v, frame = "...")` e `#Win.close()`.

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `tab.state(alvo, @Obj?, regex = "", frame = "", onlyChildren = true)` | `TAB_STATE` | `record` | Retorna snapshot imediato da guia/subframe: `{ ok, exists, opened, tabId, url, title, status, loaded, readyState, frameSeletor, frameMatched, frameUrl, isBlank, blankReason, hasDocument, hasObject, textLength, bodyHtmlLength, extractedText, expectedText, matched, mismatch, reason, totalAbas }`. |
| `tab.waitLoaded(alvo, timeoutMs = 12000, requireNonBlank=true, frame = "", onlyChildren = true)` | `TAB_WAIT_LOADED` | `boolean` | Aguarda `tab.status === 'complete'` + `document.readyState === 'complete'` e confirma que a guia/subframe não está em branco (`about:blank`, `chrome-error://`, erro HTTP 4xx/5xx ou `body` vazio). Alias: `tab.waitReady(...)`, `window.waitLoaded(...)`. |
| `tab.isBlank(alvo, frame = "", onlyChildren = true)` | `TAB_IS_BLANK` | `boolean` | Retorna `true` se a guia aberta estiver em branco ou em página de erro de rede/servidor. |
| `tab.hasObject(alvo, @Obj, frame = "", onlyChildren = true)` | `TAB_HAS_OBJECT` | `boolean` | Verifica se `@Objeto` existe no documento (topo, Shadow DOM ou subframes) da guia externa. |
| `tab.waitObject(alvo, @Obj, timeoutMs = 10000, frame = "", onlyChildren = true)` | `TAB_WAIT_OBJECT` | `boolean` | Aguarda até `@Objeto` existir e ficar disponível na guia/subframe externo. |
| `tab.verify(alvo, @Obj, expected = $v, regex = "", frame = "", waitMs = 8000, onlyChildren = true)` | `TAB_VERIFY` | `record` | Validação unificada de ponta a ponta: confirma guia aberta + carregada + subframe encontrado (`frameMatched`) + não em branco (`!isBlank`) + `@Objeto` presente (`hasObject`) + texto extraído igual ao esperado (`matched`), diferenciando `reason` (`ok`, `not_open`, `loading`, `frame_not_found`, `blank_page`, `object_missing`, `process_mismatch`, `text_not_matched`). |
| `tab.close(alvo, onlyChildren = true)` | `TAB_CLOSE` | `number` | Fecha de forma segura as guias correspondentes (nunca fecha a guia remetente) e retorna a quantidade fechada. |

### J. Primitivas Web Resilientes 100% Agnósticas (`web-resilient-engine.js` - `ROOT-21` / `ADR-091`)

Nenhuma primitiva ou seletor específico de portal existe nos motores. Os seletores de carregamento/overlay específicos de cada sistema são declarados no `.md` (ex.: constante `C_BUSY_SELECTORS`) e repassados via `busySelectors`.

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `web.waitReady(timeoutMs = 20000, busySelectors=$C_BUSY_SELECTORS)` | `WEB_WAIT_READY` | `boolean` | Aguarda filas de rede/AJAX (sensor `dataset.jgAjaxBusy`) e overlays visíveis (`[aria-busy="true"]` + `busySelectors`) estabilizarem em toda a árvore de iframes. |
| `web.locate(spec, frame = "", strictUnique=false, busySelectors=...)` | `WEB_LOCATE` | `record` | Localizador 7 níveis (atributos semânticos, sufixo de ID/Name, `<label>`/`<td>` vizinho, texto normalizado, CSS, XPath e Role) multi-iframe e Shadow DOM, descartando elementos ocultos e validando unicidade com `strictUnique=true`. |
| `web.smartClick(spec, frame = "", strictUnique=false, busySelectors=...)` | `WEB_SMART_CLICK` | `boolean` | Espera estabilidade (`waitReady`), localiza com 7 níveis, confere obstrução via `elementFromPoint`, despacha sequência `MouseEvent` completa, emite `DOM.actionTrace` e aguarda estabilização pós-clique. |
| `web.smartFill(spec, valor, frame = "", busySelectors=...)` | `WEB_SMART_FILL` | `boolean` | Preenche input/textarea via setter nativo do protótipo + eventos `input`/`change`/`blur` com espera AJAX pré e pós-ação. |
| `web.smartSelect(spec, opcao, frame = "", busySelectors=...)` | `WEB_SMART_SELECT` | `string` | Seleciona opção em `<select>` nativo ou dropdown customizado por texto normalizado (ignora acentos/caixa). |

### K. Biblioteca Padrão Expandida (`runtime/stdlib-crypto-ambiente.js` - `ADR-085` / `ADR-086` / `ADR-094`)

Todas as funções abaixo estão disponíveis no Motor Único AST (via Ponte WIT) e nas expressões declarativas do runtime:

* **Criptografia (`crypto.*`):** `crypto.md5(s)` (RFC 1321 síncrono UTF-8), `crypto.sha1(s)`, `crypto.sha256(s)`, `crypto.sha384(s)`, `crypto.sha512(s)`, `crypto.hmacSha256(chave, s)`, `crypto.aesEncrypt(texto, senha)` / `crypto.aesDecrypt(b64, senha)` (AES-GCM 256-bit + PBKDF2 100k iterações via Web Crypto API), `crypto.uuid()`, `crypto.randomHex(bytes)`, `crypto.randomInt(min, max)`, `crypto.base64Encode(s)` / `base64Decode(s)`, `crypto.hexEncode(s)` / `hexDecode(s)`.
* **Data, Hora, Tempo e Timezone Real do SO (`date.*` / `time.*`):** `date.now()`, `date.timestamp(v?)`, `date.timezone()`, `date.tzOffset(v?)`, `date.localIso(v?)`, `date.iso(v?)`, `date.br(v?)`, `date.timeBr(v?)`, `date.dateTimeBr(v?)`, `date.format(v, "DD/MM/YYYY HH:mm:ss")`, `date.parse(s)` (aceita `DD/MM/AAAA [HH:mm:ss]` e `AAAA-MM-DD` sempre no fuso local sem recuar 1 dia), `date.today()`, `date.year/month/day/weekday/hour/minute/second/weekOfYear`, `date.addMs/addSeconds/addMinutes/addHours/addDays/addWeeks/addMonths/addYears`, `date.subDays/subWeeks/subMonths/subYears`, `date.diff(a, b, unidade)`, `date.diffMs/diffSeconds/diffMinutes/diffHours/diffDays/diffWeeks/diffMonths/diffYears`, `date.compare(a, b)`, `date.offset(base, dias)`, `date.startOfDay`, `date.endOfDay`, `date.isBefore`, `date.isAfter`, `date.isSameDay`, `date.isWeekend`.
* **Máscaras e Extração em Texto (`mask.*`):** `mask.extractDates(s)`, `mask.extractTimes(s)`, `mask.extractCpf(s)`, `mask.extractCnpj(s)`, `mask.extractCpfCnpj(s)`, `mask.extractProcessoCnj(s)`, `mask.extractEmail(s)`, `mask.extractCep(s)`, `mask.extractCurrency(s)`, `mask.onlyDigits(s)`, `mask.onlyLetters(s)`, `mask.onlyAlphaNum(s)`, `mask.isValidCpf(s)`, `mask.isValidCnpj(s)`, `mask.formatCpf(s)`, `mask.formatCnpj(s)`, `mask.match(s, pat, flags?)`.
* **Booleanas e Tipos (`bool.*`):** `bool.from(v)`, `bool.not(a)`, `bool.and(...args)`, `bool.or(...args)`, `bool.xor(a, b)`, `bool.nand(...args)`, `bool.nor(...args)`, `bool.eq(a, b)`, `bool.neq(a, b)`, `bool.all(arr)`, `bool.any(arr)`, `bool.none(arr)`, `bool.isTrue`, `bool.isFalse`, `bool.isTruthy`, `bool.isFalsy`, `bool.isNullish`, `bool.isEmpty`, `bool.isNumber`, `bool.isString`, `bool.isArray`, `bool.isObject`, `bool.ifElse(cond, sim, nao)`.
* **Strings, Palavras e Regex (`str.*` / `regex.*`):** `str.trim`, `str.upper`, `str.lower`, `str.len`, `str.split`, `str.join`, `str.left`, `str.right`, `str.words`, `str.wordCount`, `str.lines`, `str.lineCount`, `str.charAt`, `str.indexOf`, `str.lastIndexOf`, `str.replace`, `str.replaceAll`, `str.includes`, `str.containsIgnoreCase`, `str.equalsIgnoreCase`, `str.startsWith`, `str.endsWith`, `str.slice`, `str.substring`, `str.repeat`, `str.reverse`, `str.capitalize`, `str.titleCase`, `str.camelCase`, `str.kebabCase`, `str.snakeCase`, `str.slug`, `str.collapseSpaces`, `str.removeAccents`, `str.normalize`, `str.onlyDigits`, `str.onlyLetters`, `str.onlyAlphaNum`, `str.truncate`, `str.between`, `str.countOccurrences`, `str.padStart`, `str.padEnd`, `str.isBlank`, `str.template(tpl, dados)`, `contains`, `startsWith`, `endsWith`, `trim`, `left`, `right`, `slice`, `replace`, `regex.test(pat, s, flags?)`, `regex.match`, `regex.matchAll`, `regex.parse(s, pat, grp?)`, `regex.replace`, `regex.escape`.
* **Matemática (`math.*`):** `math.add`, `math.sub`, `math.mul`, `math.div`, `math.mod`, `math.percent(parte, total)`, `math.percentOf(pct, valor)`, `math.abs`, `math.round(x, casas?)`, `math.floor`, `math.ceil`, `math.trunc`/`int`, `math.sign`, `math.min`, `math.max`, `math.sum`, `math.avg`, `math.median`, `math.pow`, `math.sqrt`, `math.cbrt`, `math.hypot`, `math.log`, `math.log10`, `math.log2`, `math.exp`, `math.sin`, `math.cos`, `math.tan`, `math.asin`, `math.acos`, `math.atan`, `math.atan2`, `math.degToRad`, `math.radToDeg`, `math.pi()`, `math.e()`, `math.random()`, `math.clamp(x, lo, hi)`, `math.isEven`, `math.isOdd`, `math.isFinite`, `math.isNaN`, `math.toFixed(x, casas?)`, `math.parseBr("R$ 1.250,50")`.
* **Listas, Eventos, Rede, Diálogos e Controle Estendidos:** `list.clear/reverse/shuffle/common/subtract`, `event.emit/wait/trigger`, `scope.cancel(padrao)`, `net.afterAction(url, @Obj, timeoutMs)`, `web.clickDownload`, `error.last()`, `dialog.select(titulo, msg, items = $lista, fixed = "...", buttons = "⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK", onClose="Configurar", button = $_Bnt)` e roteamento WIT dinâmico `table.<nome>.lookup(...)` / `table.<nome>.add(...)`.

### L. Fonte Única de Ajuda (`definicao-linguagem-marca.json`), Depurador e Central `💡 Erros` (`ADR-086` a `ADR-094`)
- **Fonte Única de Ajuda (`catalogoAjuda`):** `src/mod-automate/compiler/definicao-linguagem-marca.json` centraliza todas as assinaturas (`funcoesNativas`) e o catálogo categorizado (`catalogoAjuda`, 8 categorias com mini-resumo, detalhe expansível, exemplo e snippet), consumido sem redundância no Editor de Código do Studio (`📖 Ajuda & Sintaxe`) e no Painel Lateral (`#spDbgHelpDrawer`).
- **Depurador com Histórico Universal de Mudanças (`⏱↓`):** Todo valor modificado em variáveis ou propriedades de objetos grava `alteradoEm`, `alteradoEmFmt` (horário local real no TZ do SO), `valorAnterior` e `qtdMudancas`, permitindo ordenar **Variáveis no Passo** por última mudança (`⏱↓`), inspecionar `💎 Constantes` e `🌿 Ambiente` e avaliar expressões ao vivo no Console Watch/REPL (`Debugger.evaluate`).
- **Central Condicional `💡 Erros` com Auto-Fix em 1 Clique (`ADR-091` / `ADR-093`):** Exibida sob `Engenharia & Debug` na árvore do Studio apenas quando existirem problemas, agrupando erros e avisos com dica de correção, salto direto para a linha e botões `⚡ Corrigir` / `⚡ Corrigir Tudo (N)`.

### M. Padrão Canônico de Sigilos `<símbolo>_<UID>` (`ROOT-29`) e Invocação por UID (`ROOT-30`) - `v26.1212.139-beta` (`ADR-102` / `ADR-103`)

Todo símbolo identificador da Linguagem Marca segue o formato uniforme **`<símbolo>_<UID>`** (símbolo seguido de `_` seguido do nome comum/UID da entidade), eliminando todos os prefixos textuais redundantes (`Obj_`, `Win_`, `Var_`, `Evt_`, `Cmd_`, `v_`, `c_`, `g_`, `C_`):

| Entidade / Escopo | Sigilo Canônico | Exemplo Canônico (`<símbolo>_<UID>`) | Retrocompatibilidade Aceita na Entrada |
| :--- | :---: | :--- | :--- |
| **Variável de Contexto / Vínculo DOM** | `$_` | `$_AutosOk`, `$_Selecionado-Processo` | `$AutosOk`, `${AutosOk}` |
| **Variável Local de Rotina** | `$__` (`$_` + `_UID`) | `$__Proc_Abrir`, `$__BntDlg` | `$_Proc_Abrir`, `${_Proc_Abrir}` |
| **Constante Imutável (`💎`)** | `&_` | `&_REGEX_CNJ`, `&_TIMEOUT_AUTOS_MS` | `$C_REGEX_CNJ`, `&{REGEX_CNJ}` |
| **Variável Global Compartilhada (`🌐`)** | `$$_` | `$$_ProcessoAtivoGlobal` | `$$ProcessoAtivoGlobal`, `$g_ProcessoAtivoGlobal` |
| **Objeto DOM (`🧩`)** | `@_` | `@_BntAutos`, `@_Tarefa-Dados` | `@BntAutos`, `@{BntAutos}` |
| **Janela / Subtela / Subframe (`📍`)** | `#_` | `#_Painel-NgFrame`, `#_Consulta-Processo` | `#Painel-NgFrame`, `#{Painel-NgFrame}` |
| **Evento (`🔔`)** | `%_` | `%_Painel_Abertura`, `%_Painel_TrocaProcesso` | `%Painel_Abertura`, `%{Painel_Abertura}` |
| **Diálogo / Tela Declarativa (`💬`)** | `@@_` | `@@_cfg_inicial` | `@@cfg_inicial` |
| **Tabela / Matriz de Dados (`📊`)** | `##_` | `##_tabelaMenuMovimentos` | `##tabelaMenuMovimentos` |
| **Rotina / Comando (`⚡`)** | `()` | `main()`, `movimentarMenuEncaminhar()` | - |

* **Invocação e Exibição Estritamente por UID (`ROOT-30`):** Todas as chamadas e listagens de variáveis (`$_UID`), constantes (`&_UID`), globais (`$$_UID`), janelas (`#_UID`), objetos (`@_UID`), eventos (`%_UID`) e comandos (`main()`, `movimentarMenuEncaminhar()`) utilizam sempre o **UID** como identificador canônico; comentários e descrições atuam exclusivamente como facilitadores em tooltips (`title`) e documentação.
* **Alinhamento Adaptativo e Equalização Contínua (`ROOT-28` / `ROOT-30`):** Todas as listagens do Studio (Comandos, Eventos, Objetos, Constantes, Semáforos e Globais) utilizam tabelas HTML `table-layout: auto` com colunas auto-ajustáveis; qualquer alteração na automação dispara auditoria top-down e bottom-up de todos os níveis (ignorando `.md`/`.json`) com IPC bidirecional `0/0` (zero órfãos e zero handlers mortos).

### N. Operadores JS/C++ e Flexíveis, Escapes em Texto, Ternário de Comando e Encadeamento (`ROOT-31` / `ADR-110`) - `v26.1212.144-beta`
- **Operadores padrão JS/C++ e aliases flexíveis:** `a ? b : c` (ternário), `!=` / `!==` / `<>` (diferente), `!` / `not` / `nao` (negação), `&&` / `and`, `||` / `or`, `?.` (optional chaining), `??` (nullish coalescing), `?:` (operador Elvis), `~=` (contém).
- **Escapes completos em strings e templates:** `\n`, `\t`, `\r`, `\b`, `\f`, `\v`, `\0`, `\\`, `\"`, `\'`, `\xHH`, `\uXXXX`, `\u{...}`.
- **Ternário de comando:** `$_ativo ? :clicar() : :ignorar()`, `($_x > 10 ? >cmd1() : >cmd2())`, `$_ok ? \cmdA() : ^cmdB()`, `$_ok ? &cmdA() : &cmdB()` - compilados nativamente para `IF_CONDITION` (`entao`/`senao`).
- **Comandos encadeados e verbos PT/EN:** `@_botao.esperar(2500).clicar()`, `#_Tela.@_campo.preencher("OK").sendKeys("Enter")`, `clicar(@_botao)`, `preencher(@_campo, "x")`, `ler(@_campo)`, `marcar(@_chk)`.

---

## Adendo Oficial (v26.1214.12): Tipo `objeto`, `;` Opcional/Separador, Operadores Polimorficos & Biblioteca Pipe Base (26 Dominios)

1. **Tipo Universal `objeto` (`objeto` / `object`):** aceita qualquer valor (numero, texto, booleano, lista, matriz, registro, data ou funcao), preservando acesso a propriedades (`obj.valor`) e chamadas de metodos (`obj.funcao(x, v)`).
2. **Ponto e Virgula `;` Opcional e Separador:** na importacao de blocos, `;` e opcional ao final da linha e pode separar multiplas instrucoes na mesma linha (`a=b;`, `a=b; b=c; d=e;`, `a=b; b=c; d=e`), sendo ignorado dentro de strings, parenteses, chaves e colchetes.
3. **Operadores Polimorficos:**
   - **Texto:** `+`, `-` (remocao de substring), `&` (concatenacao), `*` (repeticao por inteiro), `+=`, `-=`, `&=`.
   - **Numeros:** `+=`, `-=`, `*=`, `/=`, `%=`, `**=`, `++` e `--` (pre e pos-fixados).
   - **Listas / Datas / Booleanos:** `+` e `-` em listas (concatenacao/remocao de itens) e datas (soma/subtracao de dias), alem de `&&=`, `||=`, `^=` e `??=`.
4. **Biblioteca Pipe da Linguagem Base:** 26 dominios (`contratoTipo`), 301 funcoes ativas (`pertenceLinguagemBase: true`, `disponivelNoStudio: true`) com gating dinamico de permissoes pelo `manifest.json`.
---

## Biblioteca Pipe Oficial da Linguagem Marca (26 Dominios / 301 Funcoes Implementadas)

> Todas as funcoes abaixo pertencem ao nucleo oficial da Linguagem Marca, estao 100% implementadas em `pipe-engine.js` / `pipe-engine-async.js`, integradas ao compilador/runtime e disponiveis no Studio conforme as permissoes do `manifest.json`. Para o catalogo completo de controle ("o que desejo vs. o que ja tenho"), consulte `21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md`.

### 1. Texto (`String`) (contratoTipo: `String`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``trim`` | ``trim`` | `string -> string` | *(nenhum)* | Remove espaços em branco, tabulações e quebras de linha do... |
| ``trim_left`` | ``trim_inicio`` | `string -> string` | *(nenhum)* | Remove espaços em branco apenas da extremidade esquerda |
| ``trim_right`` | ``trim_fim`` | `string -> string` | *(nenhum)* | Remove espaços em branco apenas da extremidade direita |
| ``compact`` | ``compactar`` | `string -> string` | *(nenhum)* | Remove espaços das pontas e reduz múltiplos espaços internos... |
| ``word(index)`` | ``palavra(indice)`` | `string -> string` | `index`: inteiro (base `1`) ou string `"last"` para a última palavra. | Extrai a enésima palavra do texto delimitada por espaços |
| ``words(start, end)`` | ``palavras(ini, fim)`` | `string -> string` | `start`: inteiro (base `1`); `end`: inteiro inclusivo. | Extrai um intervalo contínuo de palavras do texto |
| ``left(count)`` | ``inicio(qtd)`` | `string -> string` | `count`: inteiro `>= 0` indicando o número de caracteres. | Retorna os primeiros count caracteres a partir da esquerda |
| ``mid(start, count)`` | ``meio(ini, qtd)`` | `string -> string` | `start`: inteiro (base `1`); `count`: inteiro indicando a quantidade de caracteres. | Extrai count caracteres iniciando exatamente na posição start |
| ``right(count)`` | ``fim(qtd)`` | `string -> string` | `count`: inteiro `>= 0` indicando o número de caracteres. | Retorna os últimos count caracteres a partir da direita |
| ``slice(start, end)`` | ``fatia_texto(ini, fim)`` | `string -> string` | `start`: inteiro (base `0`, aceita negativos); `end`: inteiro opcional (exclusivo). | Extrai uma substring entre os índices especificados |
| ``before(delimiter)`` | ``antes(delimitador)`` | `string -> string` | `delimiter`: string de busca (case-sensitive). | Retorna todo o texto localizado antes da primeira ocorrência do... |
| ``after(delimiter)`` | ``depois(delimitador)`` | `string -> string` | `delimiter`: string de busca (case-sensitive). | Retorna todo o texto localizado após a primeira ocorrência do... |
| ``between(open, close)`` | ``entre(abre, fecha)`` | `string -> string` | `open`: string delimitadora inicial; `close`: string delimitadora final. | Extrai o conteúdo situado estritamente entre os dois delimitadores |
| ``split(sep, index)`` | ``split(sep, indice)`` | `string -> array` | `sep`: string separadora; `index`: inteiro opcional (base `1`). Se omitido, retorna `Array`. | Divide o texto pelo separador |
| ``replace(old, new)`` | ``sub(de, para)`` | `string -> string` | `old`: string ou regex a substituir; `new`: string substituta. | Substitui todas as ocorrências do trecho old por new |
| ``remove(target)`` | ``remover(trecho)`` | `string -> string` | `target`: string ou regex a excluir. | Remove todas as ocorrências do trecho especificado do texto |
| ``prepend(prefix)`` | ``prefixo(txt)`` | `string -> string` | `prefix`: string a ser inserida no início. | Concatena um texto fixo à esquerda da string atual |
| ``append(suffix)`` | ``apensar(txt)`` | `string -> string` | `suffix`: string a ser inserida no final. | Concatena um texto fixo à direita da string atual |
| ``pad_start(len, char)`` | ``pad_inicio(tam, char)`` | `string -> string` | `len`: inteiro alvo; `char`: caractere de preenchimento (padrão `" "`). | Preenche o início da string com char até atingir o comprimento len |
| ``pad_end(len, char)`` | ``pad_fim(tam, char)`` | `string -> string` | `len`: inteiro alvo; `char`: caractere de preenchimento (padrão `" "`). | Preenche o final da string com char até atingir o comprimento len |
| ``to_upper`` | ``upper`` | `string -> string` | *(nenhum)* | Converte todos os caracteres alfabéticos para maiúsculas |
| ``to_lower`` | ``lower`` | `string -> string` | *(nenhum)* | Converte todos os caracteres alfabéticos para minúsculas |
| ``title_case`` | ``capitalizar`` | `string -> string` | *(nenhum)* | Converte a primeira letra de cada palavra para maiúscula e as... |
| ``strip_accents`` | ``sem_acentos`` | `string -> string` | *(nenhum)* | Normaliza Unicode e remove todos os diacríticos, acentos e cedilhas |
| ``only_numbers`` | ``numeros`` | `string -> string` | *(nenhum)* | Remove qualquer caractere que não seja dígito decimal |
| ``only_letters`` | ``letras`` | `string -> string` | *(nenhum)* | Mantém estritamente letras , descartando números, espaços e... |
| ``length`` | ``tamanho`` | `string -> number` | *(nenhum)* | Retorna o número total de caracteres da string |
| ``regex_extract(pat, grp)`` | ``regex(padrao, grupo)`` | `string -> string` | `pat`: expressão regular; `grp`: inteiro opcional do grupo de captura (padrão `0`). | Extrai o primeiro trecho compatível com a expressão regular |
| ``regex_extract_all(pat)`` | ``regex_todos(padrao)`` | `string -> array` | `pat`: expressão regular. | Retorna uma lista com todas as ocorrências compatíveis no texto |
| ``lines`` | ``linhas`` | `string -> array` | *(nenhum)* | Divide um texto multilinha em uma lista de strings por linha |

### 2. Booleana (`Boolean`) (contratoTipo: `Boolean`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``eq(val)` / `=val`` | ``igual(val)` / `=val`` | `any -> boolean` | `val`: qualquer tipo primitivo (`string`, `number`, `boolean`). | Verifica igualdade estrita de valor com o operando informado |
| ``neq(val)` / `!=val`` | ``diferente(val)` / `!=val`` | `any -> boolean` | `val`: qualquer tipo primitivo. | Verifica se o valor atual é diferente do operando informado |
| ``gt(num)` / `>num`` | ``maior_que(num)` / `>num`` | `any -> boolean` | `num`: valor numérico. | Retorna true se o valor atual for estritamente maior que num |
| ``lt(num)` / `<num`` | ``menor_que(num)` / `<num`` | `any -> boolean` | `num`: valor numérico. | Retorna true se o valor atual for estritamente menor que num |
| ``ge(num)` / `>=num`` | ``maior_igual(num)` / `>=num`` | `any -> boolean` | `num`: valor numérico. | Retorna true se o valor atual for maior ou igual a num |
| ``le(num)` / `<=num`` | ``menor_igual(num)` / `<=num`` | `any -> boolean` | `num`: valor numérico. | Retorna true se o valor atual for menor ou igual a num |
| ``in_range(min, max)`` | ``entre_num(min, max)`` | `any -> boolean` | `min`: limite numérico inferior; `max`: limite numérico superior. | Verifica se o número está dentro do intervalo fechado [min, max] |
| ``contains(sub)`` | ``contem(trecho)`` | `any -> boolean` | `sub`: string de busca. | Retorna true se o texto contiver a substring especificada |
| ``not_contains(sub)`` | ``nao_contem(trecho)`` | `any -> boolean` | `sub`: string de busca. | Retorna true se o texto não contiver a substring especificada |
| ``starts_with(prefix)`` | ``comeca_com(prefixo)`` | `any -> boolean` | `prefix`: string inicial esperada. | Verifica se o texto começa exatamente com prefix |
| ``ends_with(suffix)`` | ``termina_com(sufixo)`` | `any -> boolean` | `suffix`: string final esperada. | Verifica se o texto termina exatamente com suffix |
| ``is_empty`` | ``vazio`` | `any -> boolean` | *(nenhum)* | Retorna true se o valor for null, undefined, string vazia ou... |
| ``is_not_empty`` | ``nao_vazio`` | `any -> boolean` | *(nenhum)* | Retorna true se o valor contiver dados válidos e não vazios |
| ``not`` | ``nao`` | `any -> boolean` | *(nenhum)* | Negação lógica: inverte true para false e false para true |
| ``and(other)`` | ``e(outro)`` | `any -> boolean` | `other`: expressão booleana ou variável (`$Var`). | Operador lógico de conjunção entre o fluxo atual e other |
| ``or(other)`` | ``ou(outro)`` | `any -> boolean` | `other`: expressão booleana ou variável (`$Var`). | Operador lógico de disjunção (OR) entre o fluxo atual e other |
| ``regex_match(pat)`` | ``regex_match(padrao)`` | `any -> boolean` | `pat`: expressão regular. | Verifica se o texto satisfaz o padrão da expressão regular |

### 3. Matemática (`Number`) (contratoTipo: `Number`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``add(n)` / `+n`` | ``somar(n)` / `+n`` | `number -> number` | `n`: valor numérico a somar. | Soma n ao valor numérico atual |
| ``sub(n)` / `-n`` | ``subtrair(n)` / `-n`` | `number -> number` | `n`: valor numérico a subtrair. | Subtrai n do valor numérico atual |
| ``mul(n)` / `*n`` | ``multiplicar(n)` / `*n`` | `number -> number` | `n`: fator multiplicador numérico. | Multiplica o valor atual por n |
| ``div(n)` / `/n`` | ``dividir(n)` / `/n`` | `number -> number` | `n`: divisor numérico diferente de zero. | Divide o valor atual por n |
| ``mod(n)` / `%n`` | ``resto(n)` / `%n`` | `number -> number` | `n`: divisor inteiro. | Retorna o resto da divisão inteira por n |
| ``inc`` | ``inc`` | `number -> number` | *(nenhum)* | Incrementa o valor numérico atual em +1 |
| ``dec`` | ``dec`` | `number -> number` | *(nenhum)* | Decrementa o valor numérico atual em -1 |
| ``abs`` | ``modulo`` | `number -> number` | *(nenhum)* | Retorna o valor absoluto |
| ``neg`` | ``neg`` | `number -> number` | *(nenhum)* | Inverte o sinal aritmético do número |
| ``round(decimals)`` | ``arredondar(casas)`` | `number -> number` | `decimals`: inteiro `>= 0` (padrão `0`). | Arredonda o número para decimals casas decimais |
| ``trunc`` | ``inteiro`` | `number -> number` | *(nenhum)* | Remove a parte fracionária, retornando apenas a parte inteira |
| ``ceil`` | ``teto`` | `number -> number` | *(nenhum)* | Arredonda o número para o próximo inteiro maior ou igual |
| ``floor`` | ``piso`` | `number -> number` | *(nenhum)* | Arredonda o número para o inteiro menor ou igual |
| ``min(limit)`` | ``min(limite)`` | `number -> number` | `limit`: teto numérico máximo. | Retorna o menor valor entre a entrada e limit |
| ``max(limit)`` | ``max(limite)`` | `number -> number` | `limit`: piso numérico mínimo. | Retorna o maior valor entre a entrada e limit |
| ``to_number`` | ``numero`` | `string -> number` | *(nenhum)* | Converte strings monetárias ou formatadas em float calculável |
| ``percent(p)`` | ``porcentagem(p)`` | `number -> number` | `p`: percentual numérico (ex.: `15` para 15%). | Calcula p% sobre o valor numérico atual |

### 4. Data, Hora e Data/Hora (`DateTime`) (contratoTipo: `DateTime`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``today`` | ``hoje`` | `void -> date` | *(nenhum)* | Retorna a data atual do sistema com horário zerado |
| ``now`` | ``agora`` | `void -> date` | *(nenhum)* | Retorna o timestamp completo do sistema |
| ``format_date_br`` | ``data_br`` | `date -> date` | *(nenhum)* | Formata um objeto de data ou string ISO para DD/MM/AAAA |
| ``format_time_br`` | ``hora_br`` | `date -> date` | *(nenhum)* | Extrai e formata o horário no padrão HH:mm |
| ``format_datetime_br`` | ``data_hora_br`` | `date -> date` | *(nenhum)* | Formata data e hora completas no padrão DD/MM/AAAA HH:mm |
| ``add_days(n)`` | ``+dias(n)`` | `date -> date` | `n`: inteiro positivo ou negativo. | Adiciona n dias corridos à data |
| ``sub_days(n)`` | ``-dias(n)`` | `date -> date` | `n`: inteiro positivo. | Subtrai n dias corridos da data atual |
| ``add_months(n)`` | ``+meses(n)`` | `date -> date` | `n`: inteiro positivo ou negativo. | Adiciona n meses à data, ajustando o fim do mês automaticamente |
| ``add_years(n)`` | ``+anos(n)`` | `date -> date` | `n`: inteiro positivo ou negativo. | Adiciona n anos à data informada |
| ``add_hours(n)`` | ``+horas(n)`` | `date -> date` | `n`: inteiro ou decimal. | Adiciona n horas ao objeto temporal |
| ``add_minutes(n)`` | ``+minutos(n)`` | `date -> date` | `n`: inteiro. | Adiciona n minutos ao objeto temporal |
| ``days_until(target)`` | ``dias_ate(alvo)`` | `date -> number` | `target`: data alvo (`string` BR/ISO ou objeto `Date`). | Calcula a diferença inteira em dias entre a data atual e target |
| ``hours_until(target)`` | ``horas_ate(alvo)`` | `date -> number` | `target`: timestamp alvo. | Calcula a diferença em horas entre o timestamp atual e target |
| ``minutes_until(target)`` | ``minutos_ate(alvo)`` | `date -> number` | `target`: timestamp alvo. | Calcula a diferença em minutos entre o timestamp atual e target |
| ``day`` | ``dia`` | `date -> number` | *(nenhum)* | Extrai o número do dia do mês |
| ``month`` | ``mes`` | `date -> number` | *(nenhum)* | Extrai o número do mês |
| ``year`` | ``ano`` | `date -> number` | *(nenhum)* | Extrai o ano com 4 dígitos |
| ``weekday`` | ``dia_semana`` | `date -> string` | *(nenhum)* | Retorna o nome do dia da semana por extenso em português |
| ``start_of_month`` | ``inicio_mes`` | `date -> date` | *(nenhum)* | Ajusta a data para o dia 01 do respectivo mês |
| ``end_of_month`` | ``fim_mes`` | `date -> date` | *(nenhum)* | Ajusta a data para o último dia válido do respectivo mês |

### 5. Listas / Coleções (`Array`) (contratoTipo: `Array`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``at(index)`` | ``item(indice)`` | `array -> any` | `index`: inteiro (base `0`, aceita negativos como `-1`). | Retorna o elemento na posição index |
| ``first`` | ``primeiro`` | `array -> any` | *(nenhum)* | Retorna o primeiro elemento da lista |
| ``last`` | ``ultimo`` | `array -> any` | *(nenhum)* | Retorna o último elemento da lista |
| ``slice_list(start, end)`` | ``fatia(ini, fim)`` | `array -> array` | `start`: inteiro (base `0`); `end`: inteiro opcional (exclusivo). | Retorna uma sublista contendo os itens entre start e end |
| ``join(sep)`` | ``juntar(sep)`` | `array -> string` | `sep`: string separadora (padrão `","`). | Concatena todos os itens da lista em uma única string separada... |
| ``unique`` | ``unicos`` | `array -> array` | *(nenhum)* | Remove elementos duplicados preservando a ordem original |
| ``sort(order)`` | ``ordenar(ordem)`` | `array -> array` | `order`: opcional `"asc"` (padrão) ou `"desc"`. | Ordena os elementos alfabeticamente ou numericamente |
| ``reverse`` | ``inverter`` | `array -> array` | *(nenhum)* | Inverte a ordem dos elementos da lista |
| ``filter_by(query)`` | ``filtrar(txt)`` | `array -> array` | `query`: string de filtro. | Mantém apenas os itens cujo conteúdo textual inclui query |
| ``count`` | ``contar`` | `array -> number` | *(nenhum)* | Retorna a quantidade total de elementos na lista |
| ``includes(item)`` | ``contem_item(item)`` | `array -> boolean` | `item`: valor exato a buscar. | Retorna true se o elemento exato existir na lista |
| ``index_of(item)`` | ``indice(item)`` | `array -> number` | `item`: valor exato a localizar. | Retorna o índice da primeira ocorrência ou -1 se não encontrado |

### 6. Objetos / JSON (`Dictionary`) (contratoTipo: `Dictionary`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``get(key)`` | ``prop(chave)`` | `object -> any` | `key`: string com o nome da chave (suporta notação ponto `"a.b"`). | Lê o valor associado à propriedade especificada no objeto |
| ``set(key, val)`` | ``definir(chave, val)`` | `object -> object` | `key`: string da chave; `val`: qualquer valor ou expressão. | Define ou atualiza uma propriedade no objeto e retorna o objeto... |
| ``delete_key(key)`` | ``remover_prop(chave)`` | `object -> object` | `key`: string com o nome da chave a remover. | Exclui a propriedade especificada do objeto |
| ``keys`` | ``chaves`` | `object -> array` | *(nenhum)* | Retorna uma lista contendo todas as chaves do objeto |
| ``values`` | ``valores`` | `object -> array` | *(nenhum)* | Retorna uma lista contendo todos os valores do objeto |
| ``parse_json`` | ``de_json`` | `string -> object` | *(nenhum)* | Converte uma string JSON válida em um objeto ou lista manipulável |
| ``to_json(pretty)`` | ``para_json(identar)`` | `object -> string` | `pretty`: booleano opcional (padrão `false`). | Serializa o objeto ou lista para texto JSON |
| ``merge(other_obj)`` | ``mesclar($Obj)`` | `object -> object` | `other_obj`: outro objeto ou variável contendo objeto. | Mescla as propriedades de other_obj sobre o objeto atual |

### 7. DOM / Página Web (`Element`) (contratoTipo: `Element`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``inner_text`` | ``texto_interno`` | `element -> string` | *(nenhum)* | Extrai o texto visível renderizado dentro do elemento |
| ``inner_html`` | ``html`` | `element -> string` | *(nenhum)* | Retorna a marcação HTML interna do elemento |
| ``input_value`` | ``valor_input`` | `element -> string` | *(nenhum)* | Lê o valor atual de campos input, select ou textarea |
| ``attr(name)`` | ``atributo(nome)`` | `element -> string` | `name`: string com o nome do atributo HTML (ex.: `"href"`, `"title"`). | Obtém o valor de qualquer atributo do elemento |
| ``dataset(key)`` | ``data_attr(chave)`` | `element -> string` | `key`: nome do atributo sem o prefixo `data-`. | Lê o valor de atributos data-* do elemento |
| ``is_visible`` | ``visivel`` | `element -> boolean` | *(nenhum)* | Retorna true se o elemento estiver visível no layout |
| ``is_enabled`` | ``habilitado`` | `element -> boolean` | *(nenhum)* | Retorna true se o controle não possuir o atributo disabled |
| ``exists`` | ``existe`` | `element -> boolean` | *(nenhum)* | Retorna true se o seletor localizou um elemento válido no DOM |
| ``parent`` | ``pai`` | `element -> element` | *(nenhum)* | Navega para o elemento pai imediato |
| ``child(index)`` | ``filho(indice)`` | `element -> element` | `index`: inteiro (base `0`). | Seleciona o enésimo elemento filho direto |
| ``next_sibling`` | ``proximo`` | `element -> element` | *(nenhum)* | Seleciona o próximo elemento irmão no DOM |

### 8. Utilitários / Controle e Codificação (`Utils`) (contratoTipo: `Utils`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``default(fallback)`` | ``padrao(valor)`` | `any -> any` | `fallback`: valor substituto caso a entrada seja nula ou vazia. | Retorna fallback se o valor em fluxo for null, undefined ou "" |
| ``coalesce(v1, v2...)`` | ``coalescer(v1, v2...)`` | `any -> any` | `v1, v2...`: lista variável de expressões ou variáveis. | Retorna o primeiro valor não nulo e não vazio encontrado na... |
| ``type_of`` | ``tipo`` | `any -> string` | *(nenhum)* | Retorna o tipo do dado atual |
| ``url_encode`` | ``url_encode`` | `any -> string` | *(nenhum)* | Codifica a string para transmissão segura em parâmetros de URL |
| ``url_decode`` | ``url_decode`` | `any -> string` | *(nenhum)* | Decodifica uma string escapada de URL de volta para texto legível |
| ``base64_encode`` | ``base64_encode`` | `any -> string` | *(nenhum)* | Codifica o texto em Base64 compatível com UTF-8 |
| ``base64_decode`` | ``base64_decode`` | `any -> string` | *(nenhum)* | Decodifica uma string Base64 para texto UTF-8 original |
| ``md5`` | ``hash_md5`` | `any -> string` | *(nenhum)* | Gera o hash MD5 hexadecimal de 32 caracteres do texto |
| ``log(label)`` | ``log(etiqueta)`` | `any -> any` | `label`: string identificadora opcional no console. | Imprime o valor atual no console de depuração e repassa o mesmo... |

### 9. Domínio Jurídico, Documentos e Máscaras BR (`Specialized`) (contratoTipo: `Specialized`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``extract_cpf`` | ``cpf`` | `string -> string` | *(nenhum)* | Localiza o primeiro CPF em um texto e o retorna formatado |
| ``extract_cnpj`` | ``cnpj`` | `string -> string` | *(nenhum)* | Localiza o primeiro CNPJ em um texto e o retorna no padrão 00 |
| ``extract_cnj`` | ``cnj`` | `string -> string` | *(nenhum)* | Localiza o primeiro número único de processo em um texto e... |
| ``extract_oab`` | ``oab`` | `string -> string` | *(nenhum)* | Localiza inscrição da OAB em textos livres e normaliza para UF... |
| ``extract_cep`` | ``cep`` | `string -> string` | *(nenhum)* | Localiza o primeiro CEP brasileiro no texto e devolve formatado |
| ``extract_phone`` | ``telefone`` | `string -> string` | *(nenhum)* | Localiza o primeiro telefone fixo ou celular com DDD no texto e... |
| ``extract_email`` | ``email`` | `string -> string` | *(nenhum)* | Localiza e extrai o primeiro endereço de e-mail válido dentro de... |
| ``mask_cpf`` | ``mascara_cpf`` | `string -> string` | *(nenhum)* | Higieniza os dígitos e aplica a máscara 000 |
| ``mask_cnpj`` | ``mascara_cnpj`` | `string -> string` | *(nenhum)* | Higieniza os dígitos e aplica a máscara 00 |
| ``mask_cnj`` | ``mascara_cnj`` | `string -> string` | *(nenhum)* | Higieniza os dígitos e aplica a máscara NNNNNNN-DD |
| ``mask_cep`` | ``mascara_cep`` | `string -> string` | *(nenhum)* | Higieniza os dígitos e aplica a máscara 00000-000 a uma... |
| ``is_valid_cpf`` | ``cpf_valido`` | `string -> boolean` | *(nenhum)* | Valida matematicamente os dois dígitos verificadores do CPF... |
| ``is_valid_cnpj`` | ``cnpj_valido`` | `string -> boolean` | *(nenhum)* | Valida matematicamente os dois dígitos verificadores do CNPJ... |
| ``is_valid_cnj`` | ``cnj_valido`` | `string -> boolean` | *(nenhum)* | Valida os dígitos verificadores do número de processo informado |
| ``format_currency_br`` | ``moeda_br`` | `number -> string` | *(nenhum)* | Formata um número ou string numérica para o padrão monetário... |
| ``add_business_days(n)`` | ``+dias_uteis(n)`` | `string -> date` | `n`: inteiro positivo ou negativo de dias úteis. | Soma n dias úteis à data, saltando sábados, domingos e feriados... |
| ``sub_business_days(n)`` | ``-dias_uteis(n)`` | `string -> date` | `n`: inteiro positivo de dias úteis. | Subtrai n dias úteis da data, retrocedendo sobre fins de semana... |
| ``next_business_day`` | ``proximo_dia_util`` | `string -> date` | *(nenhum)* | Se a data cair em sábado, domingo ou feriado, avança para o... |
| ``is_business_day`` | ``eh_dia_util`` | `string -> boolean` | *(nenhum)* | Retorna true se a data corresponder a um dia útil |

### 10. Texto Avançado e Análise Semântica (`String Advanced`) (contratoTipo: `String Advanced`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``strip_html`` | ``remover_html`` | `string -> string` | *(nenhum)* | Remove todas as tags HTML/XML e decodifica entidades ... |
| ``escape_html`` | ``escapar_html`` | `string -> string` | *(nenhum)* | Converte caracteres especiais em entidades HTML seguras |
| ``normalize_spaces`` | ``normalizar_espacos`` | `string -> string` | *(nenhum)* | Converte quebras de linha , tabulações e espaços não-quebráveis... |
| ``slugify`` | ``slug`` | `string -> string` | *(nenhum)* | Remove acentos, converte para minúsculas e substitui espaços e... |
| ``camel_case`` | ``camel_case`` | `string -> string` | *(nenhum)* | Converte o texto para o formato camelCase |
| ``snake_case`` | ``snake_case`` | `string -> string` | *(nenhum)* | Converte o texto para o formato snake_case minúsculo |
| ``pascal_case`` | ``pascal_case`` | `string -> string` | *(nenhum)* | Converte o texto para o formato PascalCase |
| ``repeat(count)`` | ``repetir(vezes)`` | `string -> string` | `count`: inteiro `>= 0` indicando o número de repetições. | Repete a string atual count vezes consecutivas |
| ``reverse_str`` | ``inverter_texto`` | `string -> string` | *(nenhum)* | Inverte a ordem de todos os caracteres da string |
| ``truncate(max_len, suffix)`` | ``truncar(tam, sufixo)`` | `string -> string` | `max_len`: inteiro máximo; `suffix`: string final opcional (padrão `"..."`). | Corta o texto no limite max_len e adiciona suffix se o texto... |
| ``mask_sensitive(keep_start, keep_end, char)`` | ``ocultar_dados(ini, fim, char)`` | `string -> string` | `keep_start`: dígitos visíveis no início; `keep_end`: dígitos visíveis no fim; `char`: caractere de máscara (padrão `"*"`). | Oculta caracteres intermediários para anonimização LGPD de CPF... |
| ``similarity(other_str)`` | ``similaridade(outro_txt)`` | `string -> number` | `other_str`: string a comparar. | Calcula o índice de similaridade via distância de Levenshtein... |
| ``word_count`` | ``contar_palavras`` | `string -> number` | *(nenhum)* | Retorna a quantidade exata de palavras existentes no texto |
| ``count_occurrences(sub)`` | ``contar_ocorrencias(trecho)`` | `string -> number` | `sub`: substring de busca. | Conta quantas vezes sub aparece dentro do texto atual |
| ``wrap(left_str, right_str)`` | ``envolver(esq, dir)`` | `string -> string` | `left_str`: prefixo; `right_str`: sufixo (se omitido, repete `left_str`). | Envolve o texto atual entre dois delimitadores |

### 11. Matemática Avançada e Estatística (`Math & Stats`) (contratoTipo: `Math & Stats`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``pow(exp)` / `^exp`` | ``potencia(exp)` / `^exp`` | `number -> number` | `exp`: expoente numérico. | Eleva o número atual à potência exp |
| ``sqrt`` | ``raiz_quadrada`` | `number -> number` | *(nenhum)* | Calcula a raiz quadrada do número atual |
| ``cbrt`` | ``raiz_cubica`` | `number -> number` | *(nenhum)* | Calcula a raiz cúbica do número atual |
| ``log10`` | ``log10`` | `number -> number` | *(nenhum)* | Calcula o logaritmo na base 10 do número atual |
| ``ln`` | ``log_natural`` | `number -> number` | *(nenhum)* | Calcula o logaritmo natural do número atual |
| ``clamp(min, max)`` | ``limitar(min, max)`` | `number -> number` | `min`: limite inferior; `max`: limite superior. | Restringe o valor numérico estritamente dentro do intervalo... |
| ``sign`` | ``sinal`` | `number -> number` | *(nenhum)* | Retorna 1 para números positivos, -1 para negativos e 0 para zero |
| ``random_int(min, max)`` | ``aleatorio_int(min, max)`` | `void -> number` | `min`: inteiro mínimo inclusivo; `max`: inteiro máximo inclusivo. | Gera um número inteiro pseudoaleatório entre min e max |
| ``sum`` | ``soma`` | `array -> number` | *(nenhum)* | Soma todos os valores numéricos de uma lista |
| ``avg`` | ``media`` | `array -> number` | *(nenhum)* | Calcula a média aritmética simples de uma lista numérica |
| ``median`` | ``mediana`` | `array -> number` | *(nenhum)* | Retorna o valor central de uma lista numérica ordenada |
| ``min_list`` | ``minimo_lista`` | `array -> number` | *(nenhum)* | Retorna o menor valor numérico encontrado em uma lista |
| ``max_list`` | ``maximo_lista`` | `array -> number` | *(nenhum)* | Retorna o maior valor numérico encontrado em uma lista |
| ``std_dev`` | ``desvio_padrao`` | `array -> number` | *(nenhum)* | Calcula o desvio padrão populacional de uma lista numérica |

### 12. Listas Avançadas e Operações Funcionais (`Array Functional`) (contratoTipo: `Array Functional`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``map_pipe(expr)`` | ``mapear(expr)`` | `array -> array` | `expr`: cadeia de funções pipe aplicada a cada item da lista. | Aplica uma transformação pipe a todos os elementos da lista e... |
| ``filter_pipe(pred)`` | ``filtrar_expr(pred)`` | `array -> array` | `pred`: expressão booleana avaliada para cada item. | Mantém apenas os itens da lista para os quais a expressão... |
| ``reject_pipe(pred)`` | ``rejeitar_expr(pred)`` | `array -> array` | `pred`: expressão booleana avaliada para cada item. | Remove os itens da lista para os quais a expressão booleana... |
| ``find_pipe(pred)`` | ``encontrar(pred)`` | `array -> any` | `pred`: expressão booleana avaliada para cada item. | Retorna o primeiro elemento da lista que satisfaz a condição pred |
| ``every_pipe(pred)`` | ``todos(pred)`` | `array -> boolean` | `pred`: expressão booleana avaliada para cada item. | Retorna true se **todos** os elementos da lista satisfizerem pred |
| ``some_pipe(pred)`` | ``algum(pred)`` | `array -> boolean` | `pred`: expressão booleana avaliada para cada item. | Retorna true se **pelo menos um** elemento da lista satisfizer pred |
| ``pluck(key)`` | ``extrair_campo(chave)`` | `array -> array` | `key`: nome da propriedade em uma lista de objetos. | Extrai o valor de key de cada objeto da lista, retornando uma... |
| ``group_by(key)`` | ``agrupar_por(chave)`` | `array -> object` | `key`: nome da propriedade de agrupamento. | Agrupa uma lista de objetos em um dicionário indexado pelos... |
| ``sort_by(key, order)`` | ``ordenar_por(chave, ordem)`` | `array -> array` | `key`: propriedade do objeto; `order`: `"asc"` (padrão) ou `"desc"`. | Ordena uma lista de objetos com base no valor de uma propriedade... |
| ``chunk(size)`` | ``dividir_lotes(tam)`` | `array -> array` | `size`: inteiro `>= 1` indicando o tamanho máximo de cada sublista. | Divide uma lista grande em lotes menores de tamanho size |
| ``flatten(depth)`` | ``achatar(nivel)`` | `array -> array` | `depth`: inteiro opcional de profundidade (padrão `1`). | Achata listas aninhadas em uma única lista linear |
| ``compact_list`` | ``limpar_nulos`` | `array -> array` | *(nenhum)* | Remove todos os valores null, undefined, false e "" de uma lista |
| ``intersect(other_list)`` | ``intersecao($Lista)`` | `array -> array` | `other_list`: outra lista ou variável contendo lista. | Retorna uma lista contendo apenas os elementos presentes em... |
| ``diff(other_list)`` | ``diferenca_lista($Lista)`` | `array -> array` | `other_list`: outra lista ou variável contendo lista. | Retorna os elementos da lista atual que **não** existem em... |
| ``zip(other_list)`` | ``parear($Lista)`` | `array -> array` | `other_list`: outra lista de mesmo comprimento. | Combina elemento a elemento duas listas em pares [itemA, itemB] |

### 13. Objetos Avançados e Tabular (`Objects & CSV/Table`) (contratoTipo: `Objects & CSV/Table`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``has_key(key)`` | ``tem_chave(chave)`` | `object -> boolean` | `key`: string com o nome da chave (suporta caminho `"a.b"`). | Retorna true se o objeto possuir a chave especificada |
| ``pick(k1, k2...)`` | ``selecionar_chaves(k1, k2...)`` | `object -> object` | `k1, k2...`: nomes das chaves desejadas. | Cria um novo objeto contendo **apenas** as chaves especificadas |
| ``omit(k1, k2...)`` | ``omitir_chaves(k1, k2...)`` | `object -> object` | `k1, k2...`: nomes das chaves a descartar. | Cria um novo objeto removendo todas as chaves listadas nos... |
| ``entries`` | ``entradas`` | `object -> array` | *(nenhum)* | Converte o objeto em uma lista de pares [chave, valor] |
| ``from_entries`` | ``de_entradas`` | `array -> object` | *(nenhum)* | Reconstrói um objeto a partir de uma lista de pares [chave, valor] |
| ``to_csv(sep)`` | ``para_csv(sep)`` | `array -> string` | `sep`: delimitador de coluna (padrão `";"` para compatibilidade com Excel PT-BR). | Converte uma lista de objetos em texto CSV com cabeçalho automático |
| ``from_csv(sep)`` | ``de_csv(sep)`` | `string -> array` | `sep`: delimitador de coluna (padrão `";"`). | Converte um texto CSV com cabeçalho na primeira linha em uma... |
| ``to_query_string`` | ``para_query_url`` | `object -> string` | *(nenhum)* | Serializa um objeto plano em parâmetros de query string URL... |
| ``from_query_string`` | ``de_query_url`` | `string -> object` | *(nenhum)* | Extrai parâmetros de uma URL ou query string e os converte em um... |

### 14. Data/Hora Avançada e Cronologia (`DateTime Advanced`) (contratoTipo: `DateTime Advanced`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``parse_date(format)`` | ``ler_data(formato)`` | `string -> date` | `format`: máscara de entrada (ex.: `"DD/MM/YYYY"`, `"YYYY-MM-DD"`, `"DD.MM.YY"`). | Interpreta uma string de data fora do padrão ISO e a converte em... |
| ``to_iso`` | ``para_iso`` | `date -> string` | *(nenhum)* | Converte o objeto de data/hora para o padrão internacional ISO 8601 |
| ``to_unix`` | ``para_unix`` | `date -> number` | *(nenhum)* | Retorna o timestamp Unix em segundos |
| ``from_unix`` | ``de_unix`` | `number -> date` | *(nenhum)* | Converte um timestamp Unix em objeto Date |
| ``is_before(other_date)`` | ``antes_de(outra_data)`` | `date -> boolean` | `other_date`: data de referência (`string` ou `Date`). | Retorna true se a data atual for cronologicamente anterior a... |
| ``is_after(other_date)`` | ``depois_de(outra_data)`` | `date -> boolean` | `other_date`: data de referência (`string` ou `Date`). | Retorna true se a data atual for cronologicamente posterior a... |
| ``is_same_day(other_date)`` | ``mesmo_dia(outra_data)`` | `date -> boolean` | `other_date`: data de referência. | Retorna true se ambas as datas corresponderem ao mesmo dia, mês... |
| ``is_weekend`` | ``eh_fim_de_semana`` | `date -> boolean` | *(nenhum)* | Retorna true se a data cair em sábado ou domingo |
| ``age_years`` | ``idade_anos`` | `date -> number` | *(nenhum)* | Calcula a idade completa em anos desde a data de nascimento... |
| ``date_full_br`` | ``data_extenso`` | `date -> string` | *(nenhum)* | Formata a data por extenso em português brasileiro |

### 15. DOM Avançado e Inspeção de Página (`DOM Advanced`) (contratoTipo: `DOM Advanced`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``query(selector)`` | ``buscar_um(seletor)`` | `string -> element` | `selector`: seletor CSS válido (ex.: `".classe"`, `"input[name='cpf']"`). | Busca o primeiro elemento descendente dentro do elemento atual |
| ``query_all(selector)`` | ``buscar_todos(seletor)`` | `string -> array` | `selector`: seletor CSS válido. | Retorna uma lista com todos os elementos descendentes compatíveis |
| ``closest(selector)`` | ``ancestral(seletor)`` | `element -> element` | `selector`: seletor CSS do ancestral desejado. | Sobe na árvore DOM até encontrar o ancestral mais próximo que... |
| ``prev_sibling`` | ``anterior`` | `element -> element` | *(nenhum)* | Seleciona o elemento irmão imediatamente anterior no DOM |
| ``siblings`` | ``irmaos`` | `element -> array` | *(nenhum)* | Retorna uma lista com todos os elementos irmãos do elemento atual |
| ``has_class(class_name)`` | ``tem_classe(classe)`` | `element -> boolean` | `class_name`: nome da classe CSS. | Retorna true se o elemento possuir a classe CSS informada |
| ``is_checked`` | ``marcado`` | `element -> boolean` | *(nenhum)* | Retorna true se um checkbox ou radio estiver marcado |
| ``selected_text`` | ``texto_selecionado`` | `element -> string` | *(nenhum)* | Extrai o texto visível da opção atualmente selecionada em um... |
| ``table_to_json`` | ``tabela_para_json`` | `element -> array` | *(nenhum)* | Converte um elemento <table> HTML diretamente em uma lista de... |
| ``rect`` | ``coordenadas`` | `element -> object` | *(nenhum)* | Retorna um objeto {x, y, width, height, top, left} com a posição... |
| ``computed_style(prop_name)`` | ``estilo_computado(propriedade)`` | `element -> string` | `prop_name`: nome da propriedade CSS (ex.: `"display"`, `"visibility"`, `"background-color"`). | Lê o valor CSS final aplicado pelo navegador via window |

### 16. Domínio Jurídico, Financeiro e Documentos BR - Parte 2 (`Specialized Extended`) (contratoTipo: `Specialized Extended`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``parse_cnj`` | ``decompor_cnj`` | `string -> object` | *(nenhum)* | Decompõe um número CNJ em um objeto estruturado com todos os... |
| ``cnj_court`` | ``tribunal_cnj`` | `string -> string` | *(nenhum)* | Identifica a sigla do tribunal a partir dos segmentos J |
| ``cnj_year`` | ``ano_cnj`` | `string -> string` | *(nenhum)* | Extrai o ano de ajuizamento diretamente do número CNJ |
| ``extract_currency`` | ``extrair_moeda`` | `string -> number` | *(nenhum)* | Localiza o primeiro valor monetário em reais em um texto livre e... |
| ``extract_all_currencies`` | ``extrair_todas_moedas`` | `string -> array` | *(nenhum)* | Extrai todos os valores monetários em reais de um texto como lista numérica |
| ``extract_percent`` | ``extrair_percentual`` | `string -> number` | *(nenhum)* | Localiza o primeiro percentual em um texto e retorna o número... |
| ``extract_dates`` | ``extrair_datas`` | `string -> array` | *(nenhum)* | Localiza todas as datas no padrão brasileiro dentro de um texto... |
| ``extract_cpfs`` | ``extrair_cpfs`` | `string -> array` | *(nenhum)* | Localiza **todos** os CPFs presentes em um texto longo e retorna... |
| ``extract_cnpjs`` | ``extrair_cnpjs`` | `string -> array` | *(nenhum)* | Localiza **todos** os CNPJs presentes em um texto longo e... |
| ``extract_cnjs`` | ``extrair_cnjs`` | `string -> array` | *(nenhum)* | Localiza **todos** os números de processos CNJ mencionados em um... |
| ``mask_phone`` | ``mascara_telefone`` | `string -> string` | *(nenhum)* | Higieniza os dígitos e formata números de 10 dígitos XXXX-XXXX... |
| ``mask_oab`` | ``mascara_oab`` | `string -> string` | *(nenhum)* | Padroniza uma inscrição da OAB para o formato oficial OAB/UF 00 |
| ``is_valid_email`` | ``email_valido`` | `string -> boolean` | *(nenhum)* | Verifica se a string possui sintaxe válida de endereço de e-mail |
| ``is_valid_cep`` | ``cep_valido`` | `string -> boolean` | *(nenhum)* | Verifica se o CEP possui exatamente 8 dígitos numéricos válidos |
| ``is_valid_pis`` | ``pis_valido`` | `string -> boolean` | *(nenhum)* | Valida matematicamente o dígito verificador de PIS/PASEP/NIT |
| ``is_valid_renavam`` | ``renavam_valido`` | `string -> boolean` | *(nenhum)* | Valida matematicamente o dígito verificador do código RENAVAM de... |
| ``is_valid_placa`` | ``placa_valida`` | `string -> boolean` | *(nenhum)* | Verifica se a placa veicular segue o padrão antigo ou Mercosul |
| ``procedural_deadline(days, mode)`` | ``prazo_processual(dias, modo)`` | `string -> date` | `days`: inteiro de prazo (ex.: `15`); `mode`: `"cpc"` (dias úteis, padrão) ou `"cpp"` (dias corridos com prorrogação). | Calcula a data final fatal do prazo processual partindo da data... |
| ``business_days_between(end_date)`` | ``dias_uteis_entre(data_fim)`` | `string -> number` | `end_date`: data final alvo. | Conta quantos dias úteis existem estritamente entre a data atual... |
| ``number_to_words_br`` | ``valor_extenso`` | `number -> string` | *(nenhum)* | Converte um valor numérico monetário para sua representação por... |

### 17. Criptografia, Geração de IDs e Segurança (`Security & IDs`) (contratoTipo: `Security & IDs`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``uuid`` | ``gerar_uuid`` | `void -> string` | *(nenhum)* | Gera um identificador único universal UUID v4 |
| ``nanoid(size)`` | ``gerar_id_curto(tam)`` | `void -> string` | `size`: inteiro opcional indicando o comprimento (padrão `12`). | Gera um identificador alfanumérico curto, seguro e amigável para... |
| ``sha256`` | ``hash_sha256`` | `any -> string` | *(nenhum)* | Calcula o resumo criptográfico SHA-256 hexadecimal de 64... |
| ``sha1`` | ``hash_sha1`` | `any -> string` | *(nenhum)* | Calcula o resumo criptográfico SHA-1 hexadecimal de 40... |
| ``hex_encode`` | ``para_hex`` | `any -> string` | *(nenhum)* | Converte uma string UTF-8 para sua representação hexadecimal |
| ``hex_decode`` | ``de_hex`` | `any -> string` | *(nenhum)* | Converte uma string hexadecimal de volta para texto UTF-8 legível |

### 18. Controle de Fluxo, Ramificação e Resiliência (`Control Flow & Error Handling`) (contratoTipo: `Control Flow & Error Handling`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``iif(cond, true_val, false_val)`` | ``se_entao(cond, val_verd, val_falso)`` | `any -> any` | `cond`: expressão booleana; `true_val`: retorno se verdadeiro; `false_val`: retorno se falso. | Operador ternário funcional em linha |
| ``switch_case(c1, v1, ..., fallback)`` | ``escolher(c1, v1, ..., padrao)`` | `any -> any` | `c1, v1...`: pares de valor/condição e resultado; `fallback`: valor padrão final. | Avalia múltiplos casos em sequência e retorna o resultado... |
| ``tap(pipe_expr)`` | ``espiar(expr_pipe)`` | `any -> any` | `pipe_expr`: cadeia de comandos executada como efeito colateral. | Executa uma ação paralela sobre o dado atual e **devolve o valor... |
| ``try_catch(pipe_expr, fallback)`` | ``tentar(expr_pipe, padrao)`` | `any -> any` | `pipe_expr`: expressão passível de erro; `fallback`: valor retornado em caso de falha. | Executa pipe_expr de forma protegida; se lançar erro ou retornar... |
| ``assert(cond, error_msg)`` | ``garantir(cond, msg_erro)`` | `any -> any` | `cond`: expressão booleana obrigatória; `error_msg`: mensagem de exceção. | Interrompe a execução com erro controlado se a condição não for... |
| ``retry(attempts, delay_ms, expr)`` | ``tentar_novamente(vezes, espera_ms, expr)`` | `any -> any` | `attempts`: inteiro de tentativas; `delay_ms`: intervalo em ms; `expr`: ação a executar. | Reexecuta uma expressão ou busca DOM até attempts vezes caso... |
| ``save_var(var_name)`` | ``salvar_var(nome_var)`` | `any -> any` | `var_name`: string com o nome da variável de escopo (sem `$`). | Armazena o valor atual do pipe na variável especificada e mantém... |
| ``load_var(var_name)`` | ``ler_var(nome_var)`` | `any -> any` | `var_name`: string com o nome da variável de escopo. | Injeta o conteúdo de uma variável dinâmica no fluxo atual do pipe |

### 19. Ações Ativas no DOM e Automação de Interface (`Browser Actions`) (contratoTipo: `Browser Actions`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``click`` | ``clicar`` | `element -> element` | *(nenhum)* | Dispara clique nativo no elemento atual e retorna o próprio... |
| ``double_click`` | ``duplo_clique`` | `element -> element` | *(nenhum)* | Dispara evento dblclick no elemento atual |
| ``type_text(text, delay_ms)`` | ``digitar(texto, atraso_ms)`` | `element -> element` | `text`: string a digitar; `delay_ms`: atraso opcional por tecla (padrão `0`). | Foca o campo, limpa o conteúdo anterior, insere text e dispara... |
| ``clear_input`` | ``limpar_campo`` | `element -> element` | *(nenhum)* | Limpa o valor de um campo de formulário e dispara o evento change |
| ``select_option(val_or_text)`` | ``selecionar_opcao(val_ou_txt)`` | `element -> element` | `val_or_text`: atributo `value` ou texto visível da `<option>`. | Seleciona uma opção em um menu <select> e dispara o evento change |
| ``set_checked(state)`` | ``marcar_check(estado)`` | `element -> element` | `state`: booleano (`true` para marcar, `false` para desmarcar). | Garante que um checkbox ou radio fique no estado desejado... |
| ``focus`` | ``focar`` | `element -> element` | *(nenhum)* | Move o foco do teclado para o elemento ) |
| ``scroll_into_view`` | ``rolar_ate`` | `element -> element` | *(nenhum)* | Rola a janela suavemente até que o elemento fique visível na... |
| ``press_key(key_name)`` | ``pressionar_tecla(tecla)`` | `element -> element` | `key_name`: nome da tecla (ex.: `"Enter"`, `"Tab"`, `"Escape"`). | Simula o pressionamento e liberação de uma tecla no elemento focado |
| ``wait_selector(timeout_ms)`` | ``aguardar_elemento(tempo_ms)`` | `string -> element` | `timeout_ms`: tempo limite em milissegundos (padrão `5000`). | Recebe uma string seletora CSS, aguarda o elemento aparecer no... |
| ``wait_hidden(timeout_ms)`` | ``aguardar_sumir(tempo_ms)`` | `string -> boolean` | `timeout_ms`: tempo limite em milissegundos (padrão `10000`). | Aguarda até que um elemento desapareça ou fique oculto |
| ``sleep(ms)`` | ``esperar(ms)`` | `element -> any` | `ms`: tempo de pausa assíncrona em milissegundos. | Pausa o fluxo cooperativamente por ms milissegundos e repassa o... |

### 27. Eventos, Observadores Reativos e Interceptação (`Events, DOM Observers & Network Hooks`) (contratoTipo: `Events, DOM Observers & Network Hooks`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``watch_dom(selector, expr, once)`` | ``observar_dom(seletor, expr, uma_vez)`` | `any -> any` | `selector`: seletor CSS monitorado; `expr`: pipeline executado quando aparecer/mudar; `once`: booleano (padrão `true`). | Instala um MutationObserver reativo que dispara expr assim que o... |
| ``wait_network(url_pattern, timeout_ms)`` | ``aguardar_rede(padrao_url, tempo_ms)`` | `any -> any` | `url_pattern`: trecho ou regex da URL da API; `timeout_ms`: limite em ms (padrão `10000`). | Intercepta requisições fetch/XHR da página e captura o corpo... |
| ``dispatch_event(event_name, bubbles)`` | ``disparar_evento(nome_evento, propagar)`` | `any -> element` | `event_name`: nome do evento DOM (ex.: `"change"`, `"blur"`, `"input"`); `bubbles`: booleano (padrão `true`). | Dispara um Event ou CustomEvent sintetizado no elemento atual... |
| ``debounce_pipe(ms, expr)`` | ``estabilizar(ms, expr)`` | `any -> any` | `ms`: janela de silêncio em milissegundos; `expr`: pipeline executado após estabilizar. | Atrasa a execução de expr até que parem de chegar novos eventos... |

### 28. Interação Humana, UI Rápida e Caixa de Ferramentas (`Human-in-the-Loop & UI Prompts`) (contratoTipo: `Human-in-the-Loop & UI Prompts`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``toast(message, type, duration_ms)`` | ``notificar(mensagem, tipo, duracao_ms)`` | `any -> any` | `message`: texto (usa valor do pipe se omitido); `type`: `"info"`, `"success"`, `"warn"`, `"error"`; `duration_ms`: padrão `3000`. | Exibe um aviso visual flutuante não-bloqueante no canto da... |
| ``prompt_input(label, default_val)`` | ``perguntar_texto(rotulo, padrao)`` | `any -> string` | `label`: pergunta exibida ao usuário; `default_val`: valor inicial sugerido (pode usar o valor do pipe). | Pausa o pipeline e abre um modal limpo para o usuário digitar ou... |
| ``confirm_step(message)`` | ``confirmar_passo(mensagem)`` | `any -> boolean` | `message`: texto de confirmação (ex.: `"Deseja assinar agora?"`). | Exibe diálogo de confirmação ; se o usuário cancelar, interrompe... |
| ``highlight(color, duration_ms)`` | ``destacar(cor, duracao_ms)`` | `any -> element` | `color`: cor CSS (padrão `"#ffeb3b"`); `duration_ms`: tempo de destaque (padrão `2000`). | Desenha uma borda/fundo de destaque visual sobre o elemento DOM... |

### 52. Finanças, Juros, Amortização e Correção Monetária (`Financial & Actuarial`) (contratoTipo: `Financial & Actuarial`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``compound_interest(rate_pct, periods)`` | ``juros_compostos(taxa_pct, periodos)`` | `number -> number` | `rate_pct`: taxa percentual por período (ex.: `1.5` para 1,5%); `periods`: quantidade de períodos. | Calcula o montante final sob regime de juros compostos ^n) sobre... |
| ``simple_interest(rate_pct, periods)`` | ``juros_simples(taxa_pct, periodos)`` | `number -> number` | `rate_pct`: taxa percentual por período; `periods`: quantidade de períodos. | Calcula o montante final sob regime de juros simples ) |
| ``pmt(rate_pct, periods)`` | ``parcela_price(taxa_pct, periodos)`` | `number -> number` | `rate_pct`: taxa percentual por período; `periods`: número total de parcelas. | Calcula o valor da prestação fixa para amortizar o saldo devedor... |
| ``present_value(rate_pct, periods)`` | ``valor_presente(taxa_pct, periodos)`` | `number -> number` | `rate_pct`: taxa de desconto por período; `periods`: períodos futuros. | Traz um montante futuro a valor presente ^n, padrão Excel VP/PV) |
| ``apply_index_series(rates_list)`` | ``corrigir_serie_indices(lista_taxas)`` | `number -> number` | `rates_list`: lista de percentuais mensais (ex.: índices IPCA/INPC/SELIC do período). | Aplica sucessivamente uma série histórica de percentuais sobre o... |
| ``pro_rata_days(annual_rate_pct, days)`` | ``juros_pro_rata(taxa_anual_pct, dias)`` | `number -> number` | `annual_rate_pct`: taxa anual em %; `days`: número de dias corridos. | Calcula o fator proporcional exponencial ^ ) aplicado ao capital... |

### 64. Texto Web, Markdown e Extração Estruturada (`Web Text & Markdown`) (contratoTipo: `Web Text & Markdown`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``html_to_markdown`` | ``html_para_markdown`` | `string -> string` | *(nenhum)* | Converte uma string HTML em Markdown limpo preservando links e... |
| ``markdown_to_html`` | ``markdown_para_html`` | `string -> string` | *(nenhum)* | Renderiza texto Markdown para HTML seguro pronto para injeção em... |
| ``extract_urls`` | ``extrair_urls`` | `string -> array` | *(nenhum)* | Localiza e extrai todas as URLs presentes em um texto livre ou... |
| ``extract_hashtags`` | ``extrair_tags`` | `string -> array` | *(nenhum)* | Extrai todos os marcadores #tag ou @mencoes de um texto |
| ``split_sentences`` | ``dividir_frases`` | `string -> array` | *(nenhum)* | Divide um parágrafo longo em uma lista de frases respeitando... |
| ``redact_pii`` | ``anonimizar_lgpd`` | `string -> string` | *(nenhum)* | Detecta e substitui automaticamente todos os CPFs, CNPJs... |
| ``highlight_terms(terms_list, tag)`` | ``destacar_termos(lista_termos, tag)`` | `string -> string` | `terms_list`: lista de palavras-chave; `tag`: tag HTML opcional (padrão `"mark"`). | Envolve todas as ocorrências dos termos buscados em tags HTML... |
| ``word_frequency(top_n)`` | ``frequencia_palavras(top_n)`` | `string -> object` | `top_n`: inteiro opcional (padrão `10`). | Conta a frequência das palavras relevantes e retorna um objeto... |

### 88. Extração Contextual de Texto e Limpeza Documental (`Context Text & Document Cleanup`) (contratoTipo: `Context Text & Document Cleanup`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``extract_around(term, before_chars, after_chars)`` | ``extrair_ao_redor(termo, antes, depois)`` | `string -> string` | `term`: palavra ou expressão-âncora; `before_chars`: caracteres anteriores (padrão `50`); `after_chars`: caracteres posteriores (padrão `100`). | Localiza a primeira ocorrência de term e recorta a janela de... |
| ``extract_between_all(open_delim, close_delim)`` | ``extrair_todos_entre(abre, fecha)`` | `string -> array` | `open_delim`: delimitador inicial; `close_delim`: delimitador final. | Localiza **todas** as ocorrências situadas entre open_delim e... |
| ``extract_line_with(term)`` | ``extrair_linha_com(termo)`` | `string -> string` | `term`: palavra ou trecho buscado. | Divide o texto em linhas e retorna a primeira linha inteira que... |
| ``extract_all_lines_with(term)`` | ``extrair_todas_linhas_com(termo)`` | `string -> array` | `term`: palavra ou trecho buscado. | Retorna uma lista com **todas** as linhas do texto que contêm term |
| ``extract_paragraph_with(term)`` | ``extrair_paragrafo_com(termo)`` | `string -> string` | `term`: palavra ou trecho buscado. | Divide o texto por quebras de parágrafo e retorna o parágrafo... |
| ``normalize_whitespace`` | ``normalizar_quebras`` | `string -> string` | *(nenhum)* | Remove espaços não-quebráveis , junta palavras partidas por... |
| ``strip_boilerplate`` | ``limpar_cabecalho_rodape`` | `string -> string` | *(nenhum)* | Remove assinaturas eletrônicas repetitivas de margem/rodapé que... |

### 89. Localização Inteligente no DOM e Geometria Visual (`Smart DOM & Visual Locators`) (contratoTipo: `Smart DOM & Visual Locators`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``find_by_label(label_text)`` | ``buscar_por_rotulo(texto_rotulo)`` | `string -> element` | `label_text`: texto visível do rótulo (busca exata ou parcial, ignorando `:` e espaços). | Localiza o <label>, <span> ou <td> correspondente ao rótulo e... |
| ``find_in_row(row_text, target_selector)`` | ``buscar_na_linha(texto_linha, seletor_alvo)`` | `string -> element` | `row_text`: texto identificador da linha (ex.: número do processo ou nome da parte); `target_selector`: seletor CSS do botão/link/célula dentro da linha. | Localiza a linha que contém row_text e retorna o elemento... |
| ``find_below(anchor_text, target_selector)`` | ``buscar_abaixo(texto_ancora, seletor_alvo)`` | `string -> element` | `anchor_text`: texto do título/cabeçalho acima; `target_selector`: seletor CSS do elemento desejado. | Calcula as coordenadas na tela e retorna o elemento compatível... |
| ``find_right_of(anchor_text, target_selector)`` | ``buscar_a_direita(texto_ancora, seletor_alvo)`` | `string -> element` | `anchor_text`: texto do campo/título à esquerda; `target_selector`: seletor CSS do elemento alvo. | Localiza o elemento compatível alinhado horizontalmente e... |
| ``query_visible(css_selector)`` | ``buscar_visivel(seletor_css)`` | `string -> element` | `css_selector`: seletor CSS que pode retornar vários elementos ocultos no DOM. | Filtra todos os resultados de querySelectorAll e retorna o... |
| ``scroll_until_found(selector_or_text, max_scrolls)`` | ``rolar_ate_encontrar(seletor_ou_texto, max_rolagens)`` | `string -> element` | `selector_or_text`: seletor CSS ou texto visível esperado; `max_scrolls`: limite de rolagens (padrão `15`). | Rola a página ou container gradualmente até que o seletor ou... |

### 30. Gramática de Açúcar Sintático e Flexibilidade de Escrita (`Syntax Sugar & Ergonomics`) (contratoTipo: `Syntax Sugar & Ergonomics`, 5 recursos)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``??`` | ``ou_se_nulo`` | `any -> any` | `$A ?? $B ?? "Padrão"` | Coalescência nula com curto-circuito (retorna o primeiro operando não nulo/undefined). |
| ``?.`` | ``acesso_seguro`` | `any -> any` | `$Obj?.parte?.cep` / `?.[idx]` / `?.(args)` | Navegação segura em propriedades, índices e chamadas opcionais sem lançar exceção. |
| ``-> $Var`` | ``-> $Var`` | `any -> any` | `expr \| fn -> $Var \| fn2` | Atribuição inline no meio de um pipeline preservando o valor na cadeia. |
| ``\|>`` / ``\|`` | ``\|>`` / ``\|`` | `any -> any` | Multilinha ou linha única | Encadeamento flexível multilinha (linhas iniciadas por `\|>`, `\|`, `->`, `??`, `?.` unidas automaticamente). |
| ``@param`` / ``$item`` | ``@item`` / ``$item`` | `any -> any` | Iteradores `map_pipe` / `filter_pipe` / `reduce_pipe` | Contexto implícito do elemento corrente (`$item`, `$_item`, `@item`, `@param`), índice (`$index`) e acumulador (`$acc`). |

### 90. Extração em Lote de Datas e Valores Monetários (`Batch Financial & Date Parsers`) (contratoTipo: `Batch Financial & Date Parsers`)

| en | pt | in -> out | Parametros | Descricao |
| :--- | :--- | :---: | :--- | :--- |
| ``extract_money_all`` | ``extrair_valores_moeda`` | `string -> array` | *(nenhum)* | Varre o texto em busca de todos os valores monetários em Real e... |
| ``extract_dates_all`` | ``extrair_datas`` | `string -> array` | *(nenhum)* | Localiza todas as datas no texto - tanto numéricas quanto por... |
| ``parse_written_date_br`` | ``data_extenso_para_br`` | `string -> date` | *(nenhum)* | Converte uma data escrita por extenso em português para o... |


---

## Existencia, Espera Inline, Loop Separado e Eventos Reativos (`@_Objeto` e `#_Guia`) - `v26.1214.15`

1. **No mesmo comando (espera embutida + fallback/default):**
   - `@_Campo.read(waitMs = 5000, visibleOnly=true, stabilizeMs=150, default = "")`
   - `@_Campo.attr("href", waitMs = 3000)`
   - `#_Guia.title(waitMs = 5000)`, `#_Guia.url(waitMs = 5000)`, `#_Guia.status(waitMs = 5000)`
   - `#_Guia.searchText("texto", frame = "iframe#id", waitMs = 5000)`
   - `#_Guia.readObject(@_Objeto, frame = "iframe#id", waitMs = 5000)`
2. **Em comandos separados / loop:**
   - `while (!@_Campo.exists()) { await wait(300); }` seguido de `$__v = @_Campo.read()`
   - `#_Guia.waitLoaded(10000)`, `#_Guia.waitObject(@_Objeto, 8000)`, `#_Guia.waitChanged(prop = "url", timeoutMs = 10000)`
3. **Orientado a eventos (reativo nao-bloqueante):**
   - `@_Campo.onAppear(var = $__v, prop = "Text", onMatch="tratarCampo", once=true)` / `@_Campo.watch(...)`
   - `#_Guia.watch(var = $__url, prop = "url", object=@_Objeto, searchText="texto", onMatch="tratarGuia", timeoutMs = 30000)`
---

## Associacao de `%_Eventos` e `$_Variaveis` + Estados Completos (`@_Objeto` e `#_Guia`) - `v26.1214.16`

1. **Inspecao completa de estado (`DOM_OBJECT_STATE`):**
   - `@_Obj.state(css=".ativo", xpath="//div", tema="dark", waitMs = 5000)` -> `{ exists, visible, loading, text, value, html, classes, cssMatched, xpathMatched, themeMatched }`
   - Atalhos booleanos diretos: `@_Obj.isLoading()`, `@_Obj.hasTheme("dark")`, `@_Obj.matchesCss(".ativo")`, `@_Obj.matchesXpath("//div")`
2. **Associacao direta a `%_Eventos` e `$_Variaveis`:**
   - `@_Obj.on(%_MeuEvento, condicao="exists", var = $_Destino, css=".ok", tema="dark")` / `@_Obj.bind($_Destino, event=%_MeuEvento)` / `@_Obj.onDisappear(%_Sumiu)`
   - `#_Guia.on(%_GuiaPronta, condicao="loaded", var = $_Url, prop = "url")` / `#_Guia.bind($_Url, event=%_GuiaPronta)`
---

## Matrizes Multidimensionais / Tuplas Extensíveis `[]` (`FEAT-163`) - `v26.1214.52`

1. **Indexação Multidimensional e Mista (`[]`) com Auto-Vivificação:**
   - Leitura e escrita com múltiplos índices separados por vírgula ou encadeados: `matriz[1, 2]`, `matriz["casa", 2, "igreja"]`, `matriz["nada"] = "teste"`, `matriz[1, 3] = -33`, `matriz[1, 3]["registro"] = $_variavel`, `matriz["registro"][1, 3, "div"] = $_variavel`, `matriz?.[1, 2]` e fatia por faixa `matriz[1..3]`.
   - Dimensões intermediárias inexistentes são criadas automaticamente (`[]` para índice inteiro não-negativo, `{}` para chave string; arrays que recebem chaves string são promovidos com preservação dos elementos numéricos).
2. **Biblioteca Completa (`matrix.*` / `matriz.*` e métodos diretos em matrizes):**
   - **Acesso & Estrutura:** `get`, `set`, `has`/`exists`, `delete`/`remove`, `clear`, `dims`/`shape`, `size`, `len`, `depth`, `keys`, `values`, `entries`, `slice`, `row`, `col`, `sub`, `clone`, `flatten`, `reshape`, `transpose`, `merge`/`concat`, `zip`, `append`/`push`, `pop`.
   - **Busca & Filtro:** `find`, `findAll`, `findCoords`, `indexOf`, `contains`, `lookup`, `match`, `filter`, `where`, `select`.
   - **Substituição & Transformação:** `replace`, `replaceAll`, `replaceAt`, `fill`, `map`/`transform`, `updateWhere`, `normalizeStrings`.
   - **Ordenação, Agregação & Interoperabilidade:** `sort`, `sortBy`, `unique`/`distinct`, `groupBy`, `pivot`, `count`, `countIf`, `sum`, `avg`, `min`, `max`, `join`, `toCsv`, `fromCsv`, `toJson`, `fromJson`, `toMarkdownTable`, `fromMarkdownTable` (e aliases Pipe `matrix_*` / `matriz_*`).

---

## Reatividade Declarativa (`signal` / `effect`) e Modularidade Local MV3-Safe (`import` / `export`) - `ADR-181` (`Onda 1`)

1. **Declaração de Sinais Reativos (`signal` -> nó AST `SinalDecl`):**
   - Sintaxe canônica: `signal $_Contador = 0;` ou com tipo explícito `signal $_Status: string = "Pronto";`.
   - Quando seguida de ponto (`signal.create(...)`), preserva chamada normal de objeto/API WIT sem ambiguidade.
2. **Efeitos Reativos (`effect` -> nó AST `EfeitoReativo`):**
   - Sintaxe canônica: `effect ($_Contador, $_Status) { status($_Status); }` ou sem lista explícita `effect { ... }`.
   - Reexecuta automaticamente via grafo *Signals* (`signals-reativos.js`) quando qualquer dependência monitorada sofre mutação.
3. **Importação e Exportação Modular Local (`import` / `from` / `export` -> `ImportacaoModulo`, `ExportacaoModulo`, `ExportacaoPadrao`):**
   - Sintaxe suportada: `import { helperA, helperB as hB } from "./util.marca";`, `import * as Mod from "./util.marca";`, `import "./init.marca";`, `export function minhaFn() { ... }`, `export { helperA };`, `export default minhaFn;`.
   - **Trava Absoluta `ROOT-00` (`SEC_IMPORT_REMOTO_PROIBIDO`):** é estritamente proibida qualquer origem remota (`http://`, `https://`, `//`, `data:`, `blob:`, `javascript:`) ou escape de diretório (`..`); módulos devem residir exclusivamente no pacote local.

---

## Primitivas Nativas `Chromium 159+` (Ondas 2 e 3 - `ADR-185`, `ADR-187`, `ADR-189` - `v26.1218.151-beta`)

1. **Modificação In-Place `0ms` (`runtime/ui-injector.js` + `browser-hal-driver.js`):**
   - `ui.mount(chave, alvo, spec, opcoes)` / `ui.unmount(chave)` (Shadow DOM fechado + `adoptedStyleSheets` + `MutationObserver` SPA).
   - `ui.enhanceEach(chave, seletor, spec, opcoes)` / `ui.unenhance(chave)` (`WeakSet` anti-duplicação).
   - `ui.popover(chave, ancora, spec, opcoes)` / `ui.closePopover(chave)` (`Popover API` + `CSS Anchor Positioning` + `Invoker Commands` `commandfor`/`command`).
   - `ui.moveBefore(alvo, novoPai, ref)` / `dom.moveBefore(alvo, novoPai, ref)` (`Element.prototype.moveBefore()`).
   - `ui.insertCss(css, opcoes)` / `ui.removeCss(css, opcoes)` (`chrome.scripting.insertCSS(origin: 'USER')`) e blocos ```` ```css ```` sob `## Estilos CSS`.
   - `dom.addClass`, `dom.removeClass`, `dom.toggleClass`, `dom.setStyle`, `dom.removeStyle`.
2. **Dados Locais, Preferências, Gatilhos & Utilitários `159+` (`runtime/storage-db-bridge.js`):**
   - `db.put`/`get`/`delete`/`list`/`query`/`clear` (IndexedDB + `CompressionStream` gzip) e `file.opfsWrite`/`opfsRead`/`opfsDelete`/`opfsList`/`download`.
   - `prefs.get`/`set`/`all`/`reset` (`## Preferencias` -> `ctx.prefs`) e tabelas `- persistente: true` hidratadas/salvas no `DisposableStack`.
   - `trigger.hotkey`/`unhotkey`, `trigger.menu`/`unmenu`, `trigger.schedule` (`<= 1024 B`).
   - `date.plainDate`/`plainAddDays`/`plainDiffDays` (`Temporal.PlainDate`), `math.sumPrecise`, `text.fuzzyMatch` (NFD Top-N) e `browser.publicSuffix`.
3. **Programação Assistida por IA (`compiler/gerador-spec-ia.js`):**
   - Fluxo `Spec -> .md -> Validação/Teste Online` (`gerarPromptIa`, `gerarMdDeSpec`, `validarEPrepararTesteOnline`, `executarFluxoSpecParaMd`).
4. **Calendário, Feriados & Dias Úteis (`lib-calendario-feriados.js` / `FEAT-168` / `DEC-17` - `v26.1218.154-beta`):**
   - `date.isBusinessDay(data, considerarFeriados?)`, `date.isHoliday(data)`, `date.holidayInfo(data)`, `date.nextBusinessDay(data, n?, considerarFeriados?)`, `date.businessDaysBetween(inicio, fim, considerarFeriados?)`, `calendar.parseIcs(textoIcs, opcoes?)` e `calendar.refreshIcs(categoriaId, urlHttps?, opcoes?)` (opt-in `https://` + cache local).
5. **Valor por Extenso PT-BR (`lib-valor-extenso.js` / `FEAT-170` - `v26.1218.155-beta`):**
   - `text.toWords(valor, opcoes?)`, `text.toCartorial(valor, opcoes?)` (`<lido> (<extenso>)`), `currency.toWords(valor, opcoes?)` e `number.toWords(valor, opcoes?)`.

---

## Paridade Completa de Assinaturas WIT Modernas `Chromium 159+` (`ADR-200` - `v26.1218.163-beta`)
Todas as `53` primitivas WIT entregues nas Ondas `2`/`3` e `FEAT-168`/`FEAT-170` estão registradas em `src/mod-automate/compiler/definicao-linguagem-marca.json` (`funcoesNativas`, `assinaturasStdLib` e `catalogoAjuda`):
- **UI In-Place `0ms` & Estilos DOM:** `ui.mount`, `ui.unmount`, `ui.enhanceEach`, `ui.unenhance`, `ui.popover`, `ui.closePopover`, `ui.moveBefore`, `ui.clearAll`, `ui.insertCss`, `ui.removeCss`, `dom.addClass`, `dom.removeClass`, `dom.toggleClass`, `dom.setStyle`, `dom.removeStyle`, `dom.moveBefore`.
- **Dados Locais, Preferências, OPFS & Gatilhos:** `db.put`, `db.get`, `db.delete`, `db.list`, `db.query`, `db.clear`, `prefs.get`, `prefs.set`, `prefs.all`, `prefs.reset`, `file.opfsWrite`, `file.opfsRead`, `file.opfsDelete`, `file.opfsList`, `file.download`, `trigger.hotkey`, `trigger.unhotkey`, `trigger.menu`, `trigger.unmenu`, `trigger.schedule`.
- **Temporal `159+`, Calendário de Feriados, Extenso PT-BR & Utilitários:** `date.plainDate`, `date.plainAddDays`, `date.plainDiffDays`, `date.isBusinessDay`, `date.isHoliday`, `date.holidayInfo`, `date.nextBusinessDay`, `date.businessDaysBetween`, `calendar.parseIcs`, `calendar.refreshIcs`, `text.toWords`, `text.toCartorial`, `currency.toWords`, `number.toWords`, `text.fuzzyMatch`, `math.sumPrecise`, `browser.publicSuffix`.

---

## Regra `ROOT-40`: Forma de Objeto Obrigatória (`objeto.metodo`), Parâmetros Múltiplos Adaptáveis & Exclusividade da Linguagem Marca (`ADR-201` - `v26.1218.164-beta`)
- **Forma de Objeto Obrigatória:** Todas as funções e procedimentos nativos da linguagem Marca devem ser invocados sob seu objeto pai: `text.*` (`text.concat`, `text.trim`, `text.upper`, `text.lower`, `text.len`, `text.slice`, `text.split`, `text.join`, `text.replace`, `text.contains`, `text.startsWith`, `text.endsWith`, `text.toWords`, `text.toCartorial`, `text.fuzzyMatch`), `math.*` (`math.add`, `math.sub`, `math.mul`, `math.div`, `math.sum`, `math.sumPrecise`, `math.avg`, `math.min`, `math.max`, `math.round`), `type.*` (`type.isBlank`, `type.isBlankOrError`, `type.isEmpty`, `type.toString`, `type.toNumber`, `type.toInt`, `type.toBoolean`), `logic.*` (`logic.coalesce`, `logic.all`, `logic.any`, `logic.between`), `flow.*` (`flow.wait`, `flow.status`, `flow.stop`, `flow.checkStop`), `web.*` (`web.waitForElements`, `web.waitForPageLoad`, etc.), `window.waitForOpen`, `dialog.msgbox`, `crypto.uuid`, `var.destroy`, além de `dom.*`, `ui.*`, `tab.*`, `date.*`, `calendar.*`, `currency.*`, `number.*`, `db.*`, `prefs.*`, `file.*`, `trigger.*`, `list.*`, `table.*`, `sync.*`, `browser.*`.
- **Parâmetros Múltiplos Adaptáveis:** Funções como `text.concat(a, b, ...)`, `math.add(a, b, ...)`, `math.sum(...)`, `type.isBlank(a, b, ...)`, `logic.coalesce(a, b, ...)` e `flow.status(a, b, ...)` aceitam múltiplos argumentos e listas de forma adaptável.
- **Marca Única + Tradutor Ativo na Importação:** Apenas **Marca** fica ativa na interface (Studio e Side Panel) e nos arquivos `.md` gerados (`- linguagemPadrao: marca`, ```` ```marca ````). Chamadas legadas sem objeto pai ou importações de outras linguagens/sintaxes são convertidas automaticamente para `objeto.metodo(...)` pelo tradutor ativo (`JusGovAutomateParserMd.normalizarChamadasParaFormaObjeto()`).

### 17.5 Expressões `${ ... }`, Máscaras de Uso Obrigatórias & Introspecção de Objetos, Pais e Filhos (`ADR-229`)

1. **Expressões `${ ... }` nos 3 contextos:**
   - **Template literal (crase):** `` `Total: ${ $__a + $__b } | ${ $__s |> text.trim |> text.upper }` ``
   - **String interpolada `$"..."` / `$'...'`:** aceita tanto `${ expr }` quanto `{ expr }` (ex.: `$"Proc ${ $_Proc }: ${ $__qtd * 2 }"`).
   - **Código direto (agrupamento expressivo):** `EXPR $__r = ${ $__a + $__b } * 10` (compilado nativamente como sub-expressão agrupada; sigilo legado de identificador único `${Var}` / `${$_Var}` permanece 100% retrocompatível).
2. **Máscaras de Uso Obrigatórias (Autocompletar Hierarquizado):** todo comando básico, operador, comentário, domínio nativo e função extra possui máscara com placeholders tabuláveis (`${1:...}`, `${2:...}`), habilitando navegação por `Tab` e listagem hierárquica por ponto (`.`) no Studio.

| Função de Introspecção (`obj.*` / `reflect.*`) | Máscara de Uso Obrigatória | Escopos Aceitos & Retorno |
| :--- | :--- | :--- |
| **`obj.attrs(alvo, escopo)`** | `obj.attrs(${1:$__alvo}, "${2:all}")` | `"self"` (próprios), `"parents"` (herdados/pais), `"children"` (filhos) ou `"all"` → `list` |
| **`obj.methods(alvo, escopo)`** | `obj.methods(${1:$__alvo}, "${2:all}")` | Lista funções, métodos, getters e setters próprios, dos pais ou dos filhos → `list` |
| **`obj.members(alvo, escopo)`** | `obj.members(${1:$__alvo}, "${2:all}")` | Retorna `{ alvo, tipo, classe, pai, attrs, methods, getters, setters, parents, children, mascaras }` → `record` |
| **`obj.parents(alvo)`** | `obj.parents(${1:$__alvo})` | Cadeia ordenada de pais/ancestrais (`EXTENDS`, protótipo, subtela pai, domínio pai) com `attrs`, `methods` e `mascaras` → `list` |
| **`obj.children(alvo, prof)`** | `obj.children(${1:$__alvo}, ${2:2})` | Filhos diretos/aninhados até `prof` com `attrs`, `methods` e `mascaras` → `list` |
| **`obj.inspect(alvo, escopo, prof)`** | `obj.inspect(${1:$__alvo}, "${2:all}", ${3:2})` | Inspeção hierárquica completa (também via Pipe `$__alvo |> obj.inspect`) → `record` |

---

## Especificação Completa de Operadores Estendidos/Negados, Métodos .has()/web.*, Seletores Compostos, Escopos Formais e Exportação IA (Marca v2.5)

### 1. Matriz Completa de Operadores de Comparação, Texto e Regex (Positivos e Negados)

Todos os operadores binários exigem espaço obrigatório antes e depois (`ROOT-39`). Operadores de texto são *case-insensitive* por padrão e podem ser usados tanto em expressões (`IF`, `GUARD`, `WHILE`, `EXPR`) quanto em ramos `CASE` de `MATCH / SWITCH`.

| Categoria | Positivo | Negado | Semântica | Exemplo em Marca |
| :--- | :--- | :--- | :--- | :--- |
| Igualdade / Diferença | `==`, `===` | `!=`, `!==`, `<>` | Igualdade solta/estrita e diferença | `$__status != "Erro"` |
| Ordem | `<`, `<=`, `>`, `>=` | `NOT (...)` | Ordem e comparação encadeada | `0 < $__nota <= 10` |
| Contém (substring) | `~`, `~=` | `!~`, `!~=`, `!*=` | Verifica se o texto contém o trecho | `$__titulo !~= "cancelado"` |
| Inicia com | `^`, `^~` | `!^`, `!^=` | Verifica prefixo textual | `$__codigo !^= "TMP-"` |
| Termina com | `$=` | `!$=` | Verifica sufixo textual | `$__arquivo !$= ".bak"` |
| Expressão Regular | `~/`, `=~` | `!~/` | Casa ou não casa regex | `$__cod !~/ "^ERR-"` |
| Pertinência | `IN` | `NOT IN` | Pertence ao conjunto/lista | `$__uf NOT IN ["AC", "RR"]` |
| Intervalo | `BETWEEN a AND b` | `NOT BETWEEN a AND b` | Avalia lado esquerdo uma única vez | `$__d NOT BETWEEN 1 AND 5` |
| Tipo / Estado | `IS` | `IS NOT` | Testa `number`, `string`, `list`, `record`, `null`, `blank`, `empty`, `int` | `$__x IS NOT blank` |

### 2. Métodos Diretos em Valores (`.has()` e Equivalentes)

Implementados de forma segura diretamente no Motor Único AST para `String`, `Array` e `Object` (sem mutar protótipos nativos JavaScript):

- **Presença / Contém:** `.has(x)`, `.notHas(x)`, `.contains(x)`, `.notContains(x)`
- **Prefixo / Sufixo:** `.startsWith(p)`, `.notStartsWith(p)`, `.endsWith(s)`, `.notEndsWith(s)`
- **Igualdade:** `.equals(y)`, `.notEquals(y)`, `.equalsIgnoreCase(y)`, `.notEqualsIgnoreCase(y)`
- **Regex:** `.matches(rx)`, `.notMatches(rx)`
- **Vazio / Chaves / Valores:** `.isEmpty()`, `.notEmpty()`, `.hasKey(k)`, `.notHasKey(k)`, `.hasValue(v)`, `.notHasValue(v)`

```marca
IF $__etiqueta.has("TMP") AND $__etiqueta.notEndsWith(".old") THEN
BEGIN
  IF $__lista.notHas("bloqueado") AND $__registro.hasKey("id") THEN
    STATUS "Registro apto"
END
```

### 3. Equivalentes Funcionais StdLib (`ROOT-40`) e Predicados Web/DOM (`web.*`)

| Domínio | Funções Positivas | Funções Negadas |
| :--- | :--- | :--- |
| `text.*` | `equals`, `equalsIgnoreCase`, `has`, `contains`, `startsWith`, `endsWith`, `matches` | `notEquals`, `notEqualsIgnoreCase`, `notHas`, `notContains`, `notStartsWith`, `notEndsWith`, `notMatches` |
| `regex.*` | `test`, `match`, `matchAll`, `parse`, `replace`, `escape` | `notTest`, `notMatch` |
| `list.*` | `has`, `contains`, `isEmpty` | `notHas`, `notContains`, `notEmpty` |
| `obj.*` | `has`, `hasKey`, `hasValue` | `notHas`, `notHasKey`, `notHasValue` |
| `logic.*` | `in`, `between` | `notIn`, `notBetween` |
| `web.*` | `has`, `contains`, `hasClass`, `hasId`, `hasAttr`, `hasText` | `notHas`, `notContains`, `notHasClass`, `notHasId`, `notHasAttr`, `notHasText` |

### 4. Gramática de Seletores Compostos e Consulta em Tabelas (`##_Tabela.lookup`)

- **Seletores Compostos:** suportam `=`, `!=`, `*=`, `!*=`, `^=`, `!^=`, `$=`, `!$=`, `~=`, `@=` (regex) e `!@=` (não regex) em `Text`, `OwnText`, `Title`, `class`, `id` e qualquer atributo HTML. Combinadores `>>` atravessam iframes e `>>>` atravessam Shadow DOM.
- **Consulta em Tabelas:** `##_Tab.lookup(coluna, valor, operator = "...", map = "colunaDestino")` aceita tanto nomes (`equals`, `notEquals`, `contains`, `notContains`, `startsWith`, `notStartsWith`, `endsWith`, `notEndsWith`, `regex`, `notRegex`) quanto símbolos (`==`, `!=`, `*=`, `!*=`, `^=`, `!^=`, `$=`, `!$=`, `@=`, `!@=`).

### 5. Declaração Formal de Escopos (`LOCAL`, `GLOBAL`, `SHARED`), Desalocação (`UNSET`) e `tabelaControle`

- **`LOCAL $__x = val`:** visível na função atual e nas sub-funções chamadas por ela; desalocada automaticamente ao sair da localidade.
- **`GLOBAL $_x = val`:** acessível em todo o contexto atual e proibida para outros contextos.
- **`SHARED $$_x = val`:** compartilhada entre contextos (acesso seguro via `G.GET` / `G.SET`).
- **`UNSET $__x`:** primeiro define o valor como `NULL`/vazio e em seguida remove a entrada da tabela de variáveis.
- **`tabelaControle`:** tabela unificada mantida na compilação e no runtime para rastreamento de variáveis, constantes, objetos, janelas, tabelas e rotinas.

### 6. Sub-Automações (Layers) e Rotinas Externas Paralelas (`- externa: true`)

- Uma **Sub-Automação (Layer)** isola subconjunto de janelas (`#_`), comandos, eventos e variáveis sobre a mesma base de objetos do contexto, com trava padrão de concorrência (`Concorrente: false`).
- Uma rotina marcada com **`- externa: true`** é exibida no minipopup do addon quando a janela atual é compatível e executa em paralelo com o contexto ativo compartilhando o estado vivo.

### 7. Contrato de Exportação da Especificação para IAs Externas (`GeradorSpecIa`)

- `exportarDefinicaoLinguagemIa({ modo: 'completo' | 'compacto' })`: gera a especificação canônica pronta para colar em qualquer IA externa.
- `exportarGuiaCompletoMarkdownIa(contexto, { modo, incluirCatalogo, incluirTemplateMd })`: gera guia Markdown autocontido com regras, catálogo completo, inventário do contexto ativo e modelo mínimo válido.
- `gerarPromptIa(contexto, { objetivo, modo, incluirDefinicao, incluirCatalogo })`: monta o prompt estruturado mantendo validação estática e round-trip na importação.