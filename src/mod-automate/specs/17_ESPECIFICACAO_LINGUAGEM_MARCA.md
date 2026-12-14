# MANUAL DEFINITIVO E ESPECIFICAÇÃO FORMAL EXAUSTIVA DA LINGUAGEM MARCA (v26.1212.144-beta)

> **Propósito desta obra:** Guia completo — estruturado progressivamente como um livro de *"Aprenda a Programar"* — que leva o leitor desde o primeiro comando simples (nível leigo) até automações concorrentes, Shadow DOM, Statecharts, Programação Reativa, AST Normalizada + Modo Híbrido V8 (zero bytecode — `ROOT-25`), tradução multi-linguagem e expressões simbólicas formais voltadas a especialistas, administradores de sistemas (SysAdmins/DBAs), agentes autônomos e IAs externas.
> **Compatibilidade:** 100% compatível com a arquitetura de 4 Níveis Pragmáticos (Zero Bytecode — `ROOT-25`), interpretador AST cooperativo (`interpretador-ast.js`, Modo 1 e Modo 2 Híbrido V8), motor declarativo (`automate-motor-fluxo.js`), Ponte WIT (`ponte-wit-webidl.js`), parser Literate RPA (`automate-parser-md.js`), Chrome MV3 (zero `eval`, zero `new Function`) e **100% agnóstico a sites** (nenhum domínio, seletor ou variável específica existe no código-fonte da extensão; tudo vive nos arquivos `.md`).

---

## SUMÁRIO NAVEGÁVEL

* **PARTE I — APRENDA A PROGRAMAR EM MARCA (NÍVEL INICIANTE / LEIGO)**
  * [Capítulo 1 — Filosofia, Arquitetura Genérica e Garantias do Runtime](#capítulo-1--filosofia-arquitetura-genérica-e-garantias-do-runtime)
  * [Capítulo 2 — Primeiro Script, Anatomia de um Contexto e Símbolos de Tipo (Sigilos)](#capítulo-2--primeiro-script-anatomia-de-um-contexto-e-símbolos-de-tipo-sigilos)
  * [Capítulo 3 — Variáveis, Tipos, Os 5 Escopos, Condições e Funções em Variáveis](#capítulo-3--variáveis-tipos-os-5-escopos-condições-e-funções-em-variáveis)
  * [Capítulo 4 — Decisões e Repetições (Controle de Fluxo Completo)](#capítulo-4--decisões-e-repetições-controle-de-fluxo-completo)
  * [Capítulo 5 — Funções, Procedimentos, Parâmetros Opcionais e Flexibilidade Sintática](#capítulo-5--funções-procedimentos-parâmetros-opcionais-e-flexibilidade-sintática)
* **PARTE II — AMBIENTE WEB MODERNO, SELETORES, JANELAS E OBSERVADORES (INTERMEDIÁRIO)**
  * [Capítulo 6 — Objetos DOM, CSS Moderno, XPath Reverso e Auto-Cura Semântica](#capítulo-6--objetos-dom-css-moderno-xpath-reverso-e-auto-cura-semântica)
  * [Capítulo 7 — Shadow DOM, Iframes, Eventos Realistas, DOMRect, Dataset e WeakMap/WeakSet](#capítulo-7--shadow-dom-iframes-eventos-realistas-domrect-dataset-e-weakmapweakset)
  * [Capítulo 8 — Esperas Inteligentes vs. Waits em Milissegundos](#capítulo-8--esperas-inteligentes-vs-waits-em-milissegundos)
  * [Capítulo 9 — Existência e Controle de Objetos, Janelas, Subtelas e Múltiplas Abas](#capítulo-9--existência-e-controle-de-objetos-janelas-subtelas-e-múltiplas-abas)
  * [Capítulo 10 — Observadores Reativos em 2 Níveis (Zero-Polling) e Sistema de Eventos](#capítulo-10--observadores-reativos-em-2-níveis-zero-polling-e-sistema-de-eventos)
* **PARTE III — BIBLIOTECA PADRÃO, JS/TS AVANÇADO, TRADUTORES E DIFF (AVANÇADO)**
  * [Capítulo 11 — Catálogo Exaustivo da Biblioteca Padrão (StdLib Marca)](#capítulo-11--catálogo-exaustivo-da-biblioteca-padrão-stdlib-marca)
  * [Capítulo 12 — JavaScript / TypeScript Avançado Nativo e Blocos `code { ... }`](#-capítulo-12--javascript--typescript-avançado-nativo-e-blocos-code---)
  * [Capítulo 13 — Tradutores de 8 Linguagens, Merge Parcial e Diff Nativo](#capítulo-13--tradutores-de-8-linguagens-merge-parcial-e-diff-nativo)
* **PARTE IV — ENGENHARIA ULTRA-AVANÇADA PARA ESPECIALISTAS, SYSADMINS E DBAs**
  * [Capítulo 14 — Os 6 Paradigmas Nativos (POO, Eventos, Funcional, Reativo/Signals, FSM e JSON Schema)](#capítulo-14--os-6-paradigmas-nativos-poo-eventos-funcional-reativosignals-fsm-e-json-schema)
  * [Capítulo 15 — Concorrência, Semáforos Distribuídos, Web Locks, Watchdog e Failbacks Prioritários](#capítulo-15--concorrência-semáforos-distribuídos-web-locks-watchdog-e-failbacks-prioritários)
  * [Capítulo 16 — Arquitetura Interna Consolidada (4 Níveis Pragmáticos, Modo 1 + Modo 2 Híbrido CWS-Safe, WIT, Offscreen & Side Panel)](#capítulo-16--arquitetura-interna-consolidada-4-níveis-pragmáticos-modo-1--modo-2-híbrido-cws-safe-wit-offscreen--side-panel)
* **PARTE V — ESPECIFICAÇÃO SIMBÓLICA FORMAL PARA AUTÔNOMOS E IAs + RECEITAS COMPLETAS**
  * [Capítulo 17 — Gramática Formal EBNF, Álgebra Simbólica de Tipos e Protocolo IA/Diff](#capítulo-17--gramática-formal-ebnf-álgebra-simbólica-de-tipos-e-protocolo-iadiff)
  * [Capítulo 18 — 5 Projetos Completos Prontos (Do Iniciante ao Engenheiro/SysAdmin)](#capítulo-18--5-projetos-completos-prontos-do-iniciante-ao-engenheirosysadmin)

---

# PARTE I — APRENDA A PROGRAMAR EM MARCA (NÍVEL INICIANTE / LEIGO)

> **Linguagem Base Oficial (`ROOT-23` / `ADR-061`):** **Marca** (fences `` ```marca ``) é a linguagem base única da plataforma. Todo fluxo criado no Studio é escrito e persistido em **Marca**; as demais 15 linguagens e dialetos (JavaScript, TypeScript, Python, Pascal, Pascal OO, C, C++, C#, Java, VBScript, Power Fx, Power Automate, CSS, Markdown, JSON) servem para **importação e tradução automática** para esta base canônica.

## Capítulo 1 — Filosofia, Arquitetura Genérica e Garantias do Runtime

A **Linguagem Marca** (também chamada de **JavaScript/TypeScript OO Estendido do JusGovBR**) foi desenhada para unir dois mundos que normalmente se excluem:

1. **Simplicidade para quem está começando:** qualquer pessoa consegue ler um fluxo e entender imediatamente o que é uma variável (`$Nome`), o que é um botão na tela (`@BotaoSalvar`), o que é uma janela (`#TelaCadastro`), o que é um evento (`%AoAbrir`) e o que é uma ação ou função (`salvarDados()`).
2. **Poder completo para engenheiros, SysAdmins, DBAs e IAs:** suporta recursos modernos de JavaScript e TypeScript, Shadow DOM, XPath reverso, Observadores Reativos sem polling, Statecharts (Máquinas de Estado), Signals reativos, Semáforos distribuídos com CAS/Fila JSON, validação por JSON Schema, AST Normalizada + Closures V8 CWS-Safe (zero bytecode), tradução automática de 15 linguagens/dialetos externos e aplicação nativa de patches Diff.

### 1.1 Garantias Inegociáveis da Plataforma

| Garantia | Como funciona na prática |
| :--- | :--- |
| **100% MV3-Safe (Zero `eval`)** | Nenhuma instrução executa `eval()` ou `new Function()`. Todo código JS/TS é tokenizado e interpretado pelo avaliador seguro (`compiler/avaliador-jsts.js`) ou executado pelo interpretador AST cooperativo (`runtime/interpretador-ast.js` — Modo 1 Interpretado / Modo 2 Híbrido V8, zero bytecode `ROOT-25`). |
| **100% Genérico (Zero Hardcoding)** | O motor não conhece nenhum site específico. Todos os domínios, seletores, variáveis, diálogos e rotinas são declarados em arquivos `.md` portáteis. |
| **100% Case-Insensitive** | `IF`, `if`, `If`, `$Total`, `$total`, `@Botao`, `@BOTAO`, `WEB.CLICK` e `web.click` significam exatamente a mesma coisa. |
| **Zero-Polling em Repouso** | O runtime reage via `MutationObserver` (2 níveis: global na raiz + direcionado por objeto encontrado) e eventos nativos do navegador, sem `setInterval` drenando CPU. |
| **Failbacks Múltiplos Prioritários (`P1 → P4`)** | Expressões, execução (VM → Declarativo → FFI), localização de elementos (Seletor → Shadow DOM/Iframe → Auto-Cura → XPath textual), cliques, preenchimentos, yields e locks possuem camadas automáticas de contingência em ordem de prioridade. |

---

## Capítulo 2 — Primeiro Script, Anatomia de um Contexto e Símbolos de Tipo (Sigilos)

### 2.1 Seu Primeiro Script em 5 Linhas (Nível Zero)

Imagine que você quer abrir uma página, esperar um botão aparecer, clicar nele, preencher um campo e avisar que terminou:

```marca
// Exemplo 2.1 — Primeiro fluxo simples e legível
$NomeCliente = "Maria Silva";
await aguardarElementos(@Obj_CampoNome, estabilizacaoMs=150);
await web.fill(@Obj_CampoNome, $NomeCliente);
await web.click(@Obj_BotaoSalvar);
status("Cadastro salvo para: " + $NomeCliente);
```

Perceba como, mesmo sem experiência prévia em programação, você identifica instantaneamente cada peça pelo **símbolo na frente do nome**:

### 2.2 Convenção Visual Oficial de Sigilos (Símbolos de Tipo)

O Studio sempre exibe e gera o código usando os **Sigilos Canônicos** abaixo para leitura imediata. Contudo, na digitação manual ou importação de arquivos externos, o compilador aceita **obrigatoriamente com ou sem símbolo**:

| Entidade | Sigilo Canônico (Padrão Gerado) | Formas Aceitas na Entrada | Cor no Studio | Exemplo Canônico |
| :--- | :--- | :--- | :--- | :--- |
| **Variável** | **`$Nome`** | `$Nome`, `Nome`, `this.Nome`, `$global.X`, `$local.Y` | Verde-lima | `$Contador = $Contador + 1;` |
| **Objeto DOM** | **`@Objeto`** | `@Objeto`, `obj.Objeto`, `Objeto`, `@Objeto[1]`, `@Objeto[last]` | Azul ciano | `await this.web.click(@Btn_Enviar);` |
| **Função / Rotina** | **`funcao()`** | `funcao()`, `this.funcao()`, `CALL func`, `CALL Func ()`, `func` | Lilás / Índigo | `$ok = await this.validarFormulario();` |
| **Janela / Subtela** | **`#Janela`** | `#Janela`, `"Janela"`, `window.exists("...")`, `#Janela.exists` | Turquesa | `if (#Win_Detalhe.exists) { ... }` |
| **Evento** | **`%Evento`** | `%Evento`, `"Evento"`, `event.trigger("...")` | Esmeralda | `this.event.trigger(%Evt_Concluido);` |

### 2.3 Anatomia Completa de um Arquivo de Contexto (`.md`)

Uma automação completa é um arquivo Markdown legível por humanos e IAs com seções padronizadas:

```markdown
# Contexto: MeuSistema - Automação do Portal Web
- urlsBase: https://portal.exemplo.gov.br/
- data: 12/12/2026 21:00:00

## Subtelas e Janelas
| ID | Nome | Tipo | Pai | Seletor Frame | Rotas | Títulos |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Win_Lista | Lista Principal | janela | | | /lista* | Painel* |
| Win_Detalhe | Detalhe Interno | iframe | Win_Lista | iframe#detalhe | /detalhe* | |

## Objetos DOM
| ID | Subtela | Tipo | Seletor | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| Obj_CampoBusca | Win_Lista | CSS | input[name="q"] | Campo de pesquisa |
| Obj_BtnPesquisar | Win_Lista | XPATH | //button[contains(normalize-space(), "Buscar")] | Botão buscar |

## Variáveis do Contexto
| Nome | Valor Padrão | Tipo |
| :--- | :--- | :--- |
| v_Termo | "" | string |
| v_Limite | 20 | number |

## Metodo Primario: main - Fluxo Principal
- subtela: Win_Lista
- gatilho: manual
- parametrosEntrada: $termo: string = "", $limite?: number = 20

```marca
$v_Termo = $termo || "Relatório";
await this.web.fill(@Obj_CampoBusca, $v_Termo);
await this.web.click(@Obj_BtnPesquisar);
```
```

---

## Capítulo 3 — Variáveis, Tipos, Os 5 Escopos, Condições e Funções em Variáveis

### 3.1 Tipos de Dados Nativos

| Tipo | Exemplos | Observações |
| :--- | :--- | :--- |
| `string` | `"Texto"`, `'Simples'`, `` `Total: ${$n}` `` | Suporta interpolação `${...}` e template literals JS |
| `number` | `42`, `3.14`, `-10`, `1_000` | Coerção BR inteligente em `toNumber("1.234,56") -> 1234.56` |
| `boolean` | `true`, `false` (`TRUE`, `FALSE`) | Resultado de condições, `@Obj.exists`, `tab.exists()` |
| `list` (Array) | `["A", "B", "C"]`, `[...$outra, "D"]` | Indexação `0`-based em JS/TS (`$lista[0]`) |
| `record` (Objeto) | `{ nome: "Ana", ativo: true }` | Acesso por ponto `$rec.nome` ou seguro `$rec?.nome` |
| `table` (Matriz 2D) | Declarada em `## Matriz:` no `.md` | Consultas declarativas com `table.<id>.lookup(...)` |
| `null` / `undefined` | `null`, `undefined` | Tratados com segurança via `??` e `isBlank($v)` |

### 3.2 Os 5 Escopos Hierárquicos (Ordem de Resolução)

Quando você lê `$X` (sem prefixo), o motor procura automaticamente na seguinte prioridade (sempre **case-insensitive**):

1. **Local da Rotina (`$local.X` ou `$_X`):** existe apenas durante a execução da rotina atual. Evita colisão em chamadas recursivas ou paralelas.
2. **Parâmetro de Entrada:** declarado em `parametrosEntrada`, acessível localmente na rotina.
3. **Vínculo DOM Reativo (`variaveisVinculadasDom`):** variável somente-leitura ligada a um `@Objeto` da página e atualizada automaticamente pelo Observador de 2 Níveis.
4. **Contexto (`$ctx.X` / `$this.X`):** compartilhado entre todas as rotinas daquele contexto/site.
5. **Global Multi-Guia (`$global.X`):** compartilhado entre múltiplas abas e contextos do navegador (com suporte a semáforos/locks).

```marca
// Exemplo 3.1 — Usando escopos explícitos e implícitos
$local.contador = 0;
$ctx.ultimoUsuario = "Silmar";
$global.FilaProcessamento = "livre";

// Leitura case-insensitive (todos os abaixo leem a mesma variável)
$a = $global.filaprocessamento;
$b = $GLOBAL.FilaProcessamento;
```

### 3.3 Variáveis com Condições e Associadas a Funções (Recurso Nativo!)

Você pode atribuir diretamente o resultado de uma **função** (síncrona ou assíncrona) ou de uma **condição lógica/comparação** a uma variável — inclusive usando sinal simples `=`, duplo `==` ou estrito `===` na comparação à direita!

```marca
// Exemplo 3.2 — Variável recebendo retorno de função
$A = funcaoX();
$Resultado = await calcularPrazo($DataInicial, 15);

// Exemplo 3.3 — Variável recebendo resultado booleano de condição (A = X = Y ou A = X === Y)
$IguaisSimples = $X = $Y;          // true se $X == $Y
$IguaisEstritos = $X === $Y;       // true se mesmo valor e tipo
$DentroFaixa = ($Idade >= 18) && ($Idade <= 65);

// Exemplo 3.4 — Variável comparando o retorno de DUAS funções (A = Z() = H())
$A = Z() = H();                    // Executa Z(), executa H(), compara e grava boolean em $A
$MesmoStatus = obterStatusAba1() === obterStatusAba2();

// Exemplo 3.5 — Variável combinando existência de objetos e guias
$ProntoParaAvancar = @Obj_BotaoEnviar.exists && !@Obj_Ampulheta.exists && tab.exists("detalhe");
```

### 3.4 Atribuições Compostas e Incrementos

```marca
$Total = 10;
$Total += 5;      // 15
$Total -= 3;      // 12
$Total++;         // 13
$Total--;         // 12
$Texto ??= "Valor Padrão";   // Só atribui se $Texto for null ou undefined
$Flag ||= true;              // Só atribui se $Flag for falsy
```

---

## Capítulo 4 — Decisões e Repetições (Controle de Fluxo Completo)

### 4.1 Condicional `if` / `else if` / `else`

```marca
// Exemplo 4.1 — Decisão simples com existência de objeto
if (@Obj_AlertaErro.exists) {
  $Msg = await web.text(@Obj_AlertaErro);
  status("Erro encontrado: " + $Msg);
  return false;
} else if (#Win_Confirmacao.exists) {
  await web.click(@Obj_BtnConfirmar);
} else {
  status("Prosseguindo fluxo normal...");
}

// Exemplo 4.2 — Condição direta com retorno de funções
if (Z() === H() && !$Cancelado) {
  await processarItem();
}
```

### 4.2 Seleção Múltipla `switch` / `case` (Com Operadores Inteligentes)

Além de igualdade exata, o `switch` da Linguagem Marca suporta correspondência parcial (`~` contém) e por prefixo (`^` começa com):

```marca
// Exemplo 4.3 — Switch com exato, contém (~), começa com (^) e default
switch ($StatusAtual) {
  case "CONCLUIDO":
    await arquivarItem();
    break;
  case ~"URGENTE":
    await priorizarItem();
    break;
  case ^"ERR_":
    await registrarFalha($StatusAtual);
    break;
  default:
    status("Status neutro: " + $StatusAtual);
}
```

### 4.3 Laços `while`, `do..while`, `for..of` e `for` Numérico

Todos os laços possuem **teto de segurança** (`max=N`) contra loops infinitos acidentais e suportam `break` e `continue`.

```marca
// Exemplo 4.4 — Laço while com limite de segurança
$Tentativa = 0;
while (!@Obj_Resultado.exists && $Tentativa < 5) max=20 {
  $Tentativa++;
  await web.click(@Obj_BtnAtualizar);
  await wait(500);
}

// Exemplo 4.5 — Laço do..while (garante ao menos 1 execução antes de testar)
$Pagina = 0;
do {
  $Pagina++;
  await extrairLinhasPagina($Pagina);
  if (@Obj_BtnProxima.exists) {
    await web.click(@Obj_BtnProxima);
    await aguardarCarregamentoPagina(estabilizacaoMs=200);
  }
} while (@Obj_BtnProxima.exists && $Pagina < 10) max=50;

// Exemplo 4.6 — Iteração sobre lista (for..of)
for ($Item of $ListaPendencias) {
  if (isBlank($Item)) {
    continue;
  }
  await tratarPendencia($Item);
}

// Exemplo 4.7 — Loop numérico de intervalo (for i = inicio..fim)
for ($i = 1..5) {
  status("Processando lote " + $i + " de 5");
  await executarLote($i);
}
```

### 4.4 Desabilitar Instrução sem Apagar (`off`) e Regiões Dobráveis

```marca
// Exemplo 4.8 — Prefixo 'off' ignora a instrução temporariamente preservando-a no fluxo
off await web.click(@Obj_BtnExcluir);

region "Etapa 1 - Validação Inicial" {
  checkStop();
  await validarAmbiente();
}
```

---

## Capítulo 5 — Funções, Procedimentos, Parâmetros Opcionais e Flexibilidade Sintática

### 5.1 Padrão Oficial vs. Flexibilidades Aceitas

* **Padrão exibido e gerado pelo Studio:** funções e procedimentos sempre aparecem com `()`, mesmo quando não possuem parâmetros (`await this.atualizarPainel();`).
* **Flexibilidade total na digitação e importação:** o compilador aceita indistintamente todas as variações abaixo (e em qualquer capitalização):

```marca
// Todas as 6 linhas abaixo executam exatamente a mesma rotina:
await this.limparCampos();   // Padrão oficial gerado pelo Studio
limparCampos();              // Chamada direta com ()
CALL limparCampos();         // Estilo legado com CALL e ()
CALL LimparCampos ();        // Com espaço antes de () e capitalização livre
CALL limparcampos            // Sem parênteses, case-insensitive
limparCampos                 // Nome isolado sem ()
```

### 5.2 Parâmetros Avançados, Opcionais, Tipados e Rest (`...`)

No cabeçalho de um método no `.md` (`- parametrosEntrada:`), você pode declarar tipos, valores padrão, parâmetros opcionais (`?`) e parâmetros rest (`...`):

```markdown
## Metodo Interno: filtrarRegistros - Filtrar Registros com Limite
- parametrosEntrada: $termo: string, $limite?: number = 50, $incluirInativos?: boolean = false, ...$tags: string[]
```

```marca
// Exemplo 5.1 — Chamando a rotina com argumentos posicionais e capturando retorno
$Qtd = await filtrarRegistros("Pendente", 25, true);
$QtdPadrao = await filtrarRegistros("Urgente"); // Usa $limite=50 e $incluirInativos=false
```

### 5.3 Chamadas entre Contextos Diferentes (`Contexto::Rotina`)

```marca
// Exemplo 5.2 — Chamada isolada ou remota em outro contexto
$DadosExternos = await PortalB::consultarProtocolo($NumeroProtocolo);
```

### 5.4 Regra do `this.` Opcional e Caminhos Hierárquicos Pontuados (`abc.x.y(args)`)

* **`this.` é 100% opcional (e omitido no padrão gerado):** se o código já está dentro de um Contexto, Janela ou Rotina, não é necessário escrever `this.` na frente de funções locais ou namespaces (`web.click(@Obj)`, `wait(300)`, `minhaFuncao()`). Caso você ou uma IA externa escreva `this.web.click(@Obj)` ou `this.minhaFuncao()`, o compilador continua aceitando normalmente.
* **Caminhos pontuados (`abc.x.y(args)`) endereçam entidades distintas** — páginas/contextos, janelas (`#`), objetos (`@`), variáveis/registros (`$`) e eventos (`%`):

```marca
// 1) Ação direta no próprio contexto (sem `this.`)
await web.click(@Obj_BotaoSalvar);
await wait(300);
$Ok = await validarFormulario();

// 2) Atalho pontuado direto em Objeto (@), Janela (#) e Evento (%)
await @Obj_CampoBusca.fill("Relatório");
await @Obj_BotaoSalvar.click();
await @Obj_BotaoSalvar.pointerClick();
$Texto = @Obj_Titulo.read("Text");
$Visivel = @Obj_BotaoSalvar.isVisible();
$JanAberta = await #Win_Detalhe.exists();
%Evt_Concluido.trigger();

// 3) Caminho hierárquico multi-nível: Página/Contexto . Janela . Objeto / Função / Variável
await PortalB.consultarProtocolo($Numero);
await PortalB.#Win_Lista.filtrar($Termo, 25);
await PortalB.#Win_Detalhe.@Obj_BotaoConfirmar.click();
$ValorOutroPortal = PortalB.$v_UltimoStatus;
$TextoOutroObj = PortalB.#Win_Detalhe.@Obj_Status.Text;

// 4) Navegação em variáveis/objetos JS multi-nível ($abc.x.y(args))
$Cidade = $Cliente.endereco.cidade;
$Maiusc = $Cliente.nome.toUpperCase();
```

> **Ordem de Resolução (`CALL_PATH` — Failbacks `P1 → P5`):** `P1` Variável/Registro JS (`$obj.sub.metodo()`) → `P2` Objeto DOM qualificado (`[Pag.][Win.]@Obj.acao()`) → `P3` Página/Contexto → `[Janela →]` Sub-rotina (`PortalB.#Win.rotina()`) → `P4` Janela/Subtela → Ação/Rotina (`#Win.exists()`, `#Win.rotina()`) → `P5` FFI / Avaliador JS/TS.

---

# PARTE II — AMBIENTE WEB MODERNO, SELETORES, JANELAS E OBSERVADORES (INTERMEDIÁRIO)

## Capítulo 6 — Objetos DOM, CSS Moderno, XPath Reverso e Auto-Cura Semântica

### 6.1 Quando Usar CSS Moderno vs. XPath Moderno

| Critério | Melhor Escolha | Exemplos Reais |
| :--- | :--- | :--- |
| Velocidade, legibilidade, ID/classe/atributo | **CSS Moderno** | `div.card:has(button.ativo)`, `button[id^="btn_"]`, `[id$="_salvar"]`, `[class*="modal"]`, `:is(.ok, .sucesso)`, `:where(section, article) h2` |
| Buscar por texto visível ou subir na árvore (`..`, `ancestor::`) | **XPath Moderno** | `//button[contains(normalize-space(), 'Marcar todos como lidos')]`, `//span[text()='Processo']/ancestor::tr//button` |
| Web Component encapsulado (`#shadow-root`) | **CSS com `>>>` / `::shadow`** | `meu-componente >>> button.confirmar`, `app-shell >>> nav-bar >>> a.sair` |
| Elemento dentro de `<iframe>` same-origin | **Cadeia `>>`** | `iframe#conteudo >> form#cadastro >> button[type="submit"]` |

### 6.2 Índices e Qualificação de Objetos

```marca
// Exemplo 6.1 — Acessando o 1º, 2º, enésimo ou último elemento correspondente ao seletor
await web.click(@Obj_ItemLista[1]);       // Primeiro item (1-based)
$TextoSegundo = await web.text(@Obj_ItemLista[2]);
await web.click(@Obj_ItemLista[last]);    // Último item
$QtdTotal = await web.count(@Obj_ItemLista);
```

### 6.3 Cadeia Automática de 4 Níveis de Localização (Auto-Cura)

Sempre que você referencia `@Objeto`, o `lib-seletor.js` percorre automaticamente esta cadeia de failbacks prioritários:
1. **`P1` — Seletores declarados por prioridade (1, 2, 3...):** testa cada seletor CSS/XPath cadastrado na ordem de prioridade.
2. **`P2` — Travessia profunda automática:** varre recursivamente todos os `#shadow-root` abertos e `<iframe>` same-origin sem exigir configuração manual.
3. **`P3` — Auto-Cura Semântica (`self-healing-locators.js`):** se o site mudou IDs/classes, pontua candidatos por `data-testid`, `aria-label`, `role`, `name`, texto e tag (inclusive dentro de Shadow DOM) e reporta a recuperação.
4. **`P4` — XPath textual normalizado:** se o objeto possui rótulo/texto esperado, busca elementos interativos contendo o texto normalizado.

---

## Capítulo 7 — Shadow DOM, Iframes, Eventos Realistas, DOMRect, Dataset e WeakMap/WeakSet

Todas as capacidades abaixo estão integradas no módulo `runtime/web-dom-moderno.js` e disponíveis tanto nos seletores quanto diretamente no código:

### 7.1 Shadow DOM (`#shadow-root`) e Iframes (`<iframe>`)

```marca
// Exemplo 7.1 — Travessia direta de Shadow DOM (via função ou seletor >>>)
$BotaoInterno = await web.shadow("meu-componente", "button.salvar");
$TodosItens = await web.shadowAll("lista-web-component", "li.ativo");

// Exemplo 7.2 — Consulta em Iframe same-origin com detecção segura de cross-origin
$ResFrame = await web.inFrame("iframe.editor", "textarea#corpo");
if ($ResFrame.crossOrigin) {
  status("Iframe protegido por política cross-origin.");
}
```

### 7.2 Interação Realista para React, Angular, Vue e Web Components

Alterar `input.value` diretamente falha em frameworks modernos porque eles escutam eventos sintéticos que propagam (`bubbles: true`) e atravessam Shadow DOM (`composed: true`). O motor aplica automaticamente:
* **`web.pointerClick(@Obj)`:** calcula o centro real via `DOMRect` e dispara `pointerover → pointerenter → mouseover → pointerdown → mousedown → pointerup → mouseup → click` com `{ bubbles: true, cancelable: true, composed: true }`.
* **`web.fill(@Obj, $texto)`:** usa o setter nativo do protótipo (`HTMLInputElement`/`HTMLTextAreaElement`/`HTMLSelectElement`) ou `contentEditable`, disparando `focus → beforeinput → input → change → keyup → blur` com `composed: true`.
* **`web.dispatch(@Obj, $tipo, $opcoes)`:** dispara qualquer `Event`, `CustomEvent`, `PointerEvent`, `MouseEvent`, `KeyboardEvent` ou `InputEvent`.

```marca
// Exemplo 7.3 — Clique realista e disparo de evento customizado atravessando Shadow DOM
await web.pointerClick(@Obj_CardAngular);
await web.dispatch(@Obj_CampoReact, "input", { bubbles: true, composed: true });
await web.dispatch(@Obj_Componente, "meu-evento-custom", { detail: { id: 42 }, composed: true });
```

### 7.3 `DOMRect`, Visibilidade, Sobreposição, `dataset` e `WeakMap`/`WeakSet` (Zero Memory Leak)

```marca
// Exemplo 7.4 — Checar geometria, visibilidade e se há modal cobrindo o botão
$Rect = web.rect(@Obj_BtnEnviar);     // { top, left, width, height, visivel, naViewport, sobreposto, elementoSobreposto }
if (web.isVisible(@Obj_BtnEnviar) && !web.isObscured(@Obj_BtnEnviar)) {
  await web.pointerClick(@Obj_BtnEnviar);
}

// Exemplo 7.5 — Ler e gravar atributos data-* via elemento.dataset (mapeamento camelCase automático)
$IdRegistro = web.dataset(@Obj_Linha, "processoId"); // Lê data-processo-id
$TodosData = web.dataset(@Obj_Linha);                // Retorna objeto com todos os data-*
web.setDataset(@Obj_Linha, "statusAutomacao", "processado");

// Exemplo 7.6 — Rastrear elementos já processados sem vazar memória (WeakMap / WeakSet)
if (!dom.isSeen(@Obj_Linha, "lote_diario")) {
  dom.metaSet(@Obj_Linha, "inicioTs", date.now());
  await processarLinha(@Obj_Linha);
  dom.markSeen(@Obj_Linha, "lote_diario");
}
```

---

## Capítulo 8 — Esperas Inteligentes vs. Waits em Milissegundos

A linguagem oferece **os dois modelos de forma complementar e obrigatória**:

### 8.1 Waits em Milissegundos (Obrigatórios — Literal ou Variável)

Úteis para cadenciamento humano, animações CSS ou intervalos explícitos entre requisições. Suportados em todos os motores (sem alertas espúrios), com failback automático via `setTimeout`:

```marca
// Exemplo 8.1 — Formas equivalentes de espera em milissegundos
await wait(300);            // Padrão oficial
await waitMs(500);          // Alias explícito
await aguardar(250);        // Alias PT-BR
await sleep(1000);          // Alias universal
wait 400                         // Forma curta sem parênteses

// Espera dinâmica usando variável ou expressão
$AtrasoMs = 350;
await wait($AtrasoMs);
```

### 8.2 Esperas Orientadas a Eventos (Zero Polling, Acordam no Milissegundo Exato)

```marca
// Exemplo 8.2 — Aguardar página estabilizar e múltiplos objetos ficarem visíveis
await aguardarCarregamentoPagina(estabilizacaoMs=200);
$Ok = await aguardarElementos(@Obj_TabelaResultados, estabilizacaoMs=150, apenasVisiveis=true);

// Aguardar aparecimento, sumiço (spinner/loader) ou mudança de texto
await web.wait(@Obj_ModalSucesso, 8000);
await web.waitGone(@Obj_SpinnerCarregando, 15000);
$NovoValor = await web.waitChange(@Obj_ContadorTotal, 10000);

// Aguardar abertura de nova guia/janela filha
$GuiaNova = await aguardarAberturaJanela("relatorio", timeoutMs=12000);

// Aguardar resposta de rede AJAX/fetch após uma ação
$RedeOk = await net.afterAction("/api/salvar", 10000);
```

---

## Capítulo 9 — Existência e Controle de Objetos, Janelas, Subtelas e Múltiplas Abas

### 9.1 Verificação de Existência / Inexistência

```marca
// Exemplo 9.1 — Objetos DOM (com ou sem sigilo @)
$TemBotao = @Obj_BotaoEnviar.exists;
$SemErro = !@Obj_MsgErro.exists;
$TemModal = web.exists(@Obj_Modal);
$ModalFechou = web.notExists(@Obj_Modal);

// Exemplo 9.2 — Janelas / Subtelas locais e Guias abertas em todo o navegador
$EstouNaLista = #Win_Lista.exists;
$GuiaRelatorioAberta = await tab.exists("relatorio-detalhado");
$JanelaDetalheExiste = await window.exists(#Win_Detalhe);

if ($GuiaRelatorioAberta && @Obj_BtnAtualizar.exists) {
  await web.click(@Obj_BtnAtualizar);
}
```

### 9.2 Inspeção e Ação em Outras Guias (`tab.check`, `tab.action`, `tab.on`)

```marca
// Exemplo 9.3 — Verificar se outra guia já exibe o registro desejado
$JaAberta = await tab.check(
  "detalhe-registro",
  @Obj_CabecalhoCodigo,
  regex="([0-9]{6}-[0-9]{2})",
  expected="${$CodigoAtual}",
  mode="equal",
  waitMs=5000
);

// Exemplo 9.4 — Agir e fechar guias antigas cujo código seja diferente do atual
await tab.action(
  "detalhe-registro",
  target="Obj_CabecalhoCodigo",
  regex="([0-9]{6}-[0-9]{2})",
  expected="${$CodigoAtual}",
  mode="notEqual",
  action="clickAndClose",
  actionTarget="Obj_BtnMarcarLido",
  ifVar="v_MarcarLidoAntesDeFechar"
);
```

---

## Capítulo 10 — Observadores Reativos em 2 Níveis (Zero-Polling) e Sistema de Eventos

### 10.1 Arquitetura de 2 Níveis (`runtime/observador-objetos-reativo.js`)

Em vez de ficar perguntando em loop *"o objeto apareceu? mudou?"* (gastando CPU), o motor opera em 2 níveis:
* **Nível 1 (Global Raiz):** um único `MutationObserver` por documento/iframe/ShadowRoot observa quando um `@Objeto` entra ou sai da árvore.
* **Nível 2 (Por Objeto Encontrado):** assim que o elemento é encontrado, anexa um `MutationObserver` cirúrgico + ouvintes `input`/`change` **somente naquele elemento**. Qualquer mudança nele atualiza imediatamente a `$Variavel` associada, atualiza o Signal FRP (se configurado) e chama `onRefresh()`.

```marca
// Exemplo 10.1 — Observar um objeto continuamente e manter $StatusPedido sincronizado automaticamente
$ObsId = dom.watchObject(
  @Obj_BadgeStatus,
  var="$StatusPedido",
  prop="Text",
  onRefresh="aoMudarStatusPedido"
);

// Exemplo 10.2 — Aguardar o objeto existir e já sincronizar a variável de uma só vez (sem wait cego!)
await dom.waitAndSync(@Obj_HrefDownload, "$UrlArquivo", "href", 8000);

// Exemplo 10.3 — Forçar refresh manual imediato e depois desconectar
dom.refreshBindings(@Obj_BadgeStatus);
dom.unwatchObject($ObsId);
```

### 10.2 Catálogo de Eventos Declarativos (Janela e Objeto)

* **Eventos de Janela (13):** `abertura`, `carregamento`, `dom_pronto`, `refresh`, `navegacao`, `pre_fechamento`, `fechamento`, `foco`, `perda_foco`, `visibilidade`, `redimensionar`, `mudanca_titulo`, `mudanca_conteudo`.
* **Eventos de Objeto (20):** `criacao`, `remocao`, `visivel`, `oculto`, `click`, `dblclick`, `contextmenu`, `input`, `change`, `focus`, `blur`, `keydown`, `keyup`, `mouseenter`, `mouseleave`, `submit`, `mudanca_texto`, `mudanca_atributo`, `mudanca_filhos`, `mudanca_valor`.

---

# PARTE III — BIBLIOTECA PADRÃO, JS/TS AVANÇADO, TRADUTORES E DIFF (AVANÇADO)

## Capítulo 11 — Catálogo Exaustivo da Biblioteca Padrão (StdLib Marca)

### 11.1 Álgebra de Strings (`+`, `-`, `Concat()`, `""` e `''`), `str.*` e Regex (`regex.*`)

Textos e caracteres podem ser delimitados indiferentemente por **aspas duplas (`"..."`)** ou **aspas simples (`'...'`)**, além de template strings (`` `...${$v}...` ``). A linguagem suporta nativamente concatenação (`+` e função `Concat` / `Concatenar` / `str.concat`) e **subtração/remoção de trechos (`-` e `str.remove` / `str.subtract`)**, aceitando variáveis, retornos de funções e chamadas recursivas em qualquer profundidade:

```marca
// 1) Concatenação com operador + e função Concat / Concatenar (aspas duplas ou simples, recursivo)
$Unido1 = "xxx" + 'xxxx';                                    // "xxxxxxx"
$Unido2 = Concat("abc", 'def');                              // "abcdef"
$Recursivo = Concat("Proc: ", $Numero, Concat(" [", obterStatus(), ']'));

// 2) Subtração direta de strings com operador - (remove todas as ocorrências; trechos ausentes são ignorados)
$Limpo = "123abcde456" - "abcde" - "6" - "xxx" + "rrr";      // "12345rrr"
$SemPrefixo = $TextoBruto - '[URGENTE] ' - '  ' + ' (OK)';
$SemTrechos = str.remove("A-B-C-B", "-B", "A-");             // "C"

// 3) Funções clássicas de manipulação de strings e Regex
$Aparado = str.trim("  Protocolo 123  ");                    // "Protocolo 123"
$Maiusc = str.upper($Aparado);                               // "PROTOCOLO 123"
$Partes = str.split("A;B;C", ";");                           // ["A", "B", "C"]
$Junto = str.join($Partes, " | ");                           // "A | B | C"
$Tem = str.contains($Aparado, "123");                        // true
$Num = regex.parse($Aparado, "(\\d+)", 1);                   // "123"
$SemEsp = regex.replace($Aparado, "\\s+", "_");              // "Protocolo_123"
```

### 11.2 Matemática (`math.*`), Datas (`date.*`) e Coerções Seguras

```marca
$Valor = toNumber("R$ 1.250,75");               // 1250.75
$Seguro = this.coalesce($CampoOpcional, "N/D");      // "N/D" se vazio/nulo
$Vazio = isBlank($Texto);                       // true se null, undefined ou espaços
$Hoje = date.today();                           // Data atual
$DtAlvo = date.parse("15/01/2027", "dd/MM/yyyy", "pt-BR");
$Dias = date.diff($Hoje, $DtAlvo, "days");
$MaxVal = math.max(10, 42, 7);                  // 42
```

### 11.3 Listas (`list.*`), Tabelas Declarativas (`table.*`), Matrizes (`matrix.*`) e JSON

```marca
// Listas
$Lista = list.create();
list.add($Lista, "Item A");
list.unique($Lista);

// Consulta em Tabela Declarativa do .md
$Achou = table.tabelaRegras.lookup("Chave", $Codigo, operator="contains", map="Acao=>v_Acao;Prazo=>v_Prazo");

// Matrizes Multidimensionais
$Matriz = matrix.create("CacheLote", "2D");
matrix.set($Matriz, "L1", "Status", "OK");
$St = matrix.get($Matriz, "L1", "Status");

// JSON
$Obj = json.parse('{"ok":true,"qtd":3}');
$TxtJson = json.stringify($Obj);
```

### 11.4 Diálogos Interativos (`dialog.*`), Clipboard e Status

```marca
$Confirmou = await dialog.message("Confirmação", "Deseja prosseguir?", buttons="OK|Cancel", timeout=30);
$Obs = await dialog.input("Observação", "Digite a nota:", default="Padrão");
$Escolha = await dialog.select("Ação", "Escolha o destino:", items="v_Opcoes", fixed="Cancelar");
$BtnForm = await dialog.form("dlg_parametros");

$AreaTransf = await clipboard.get();
await clipboard.set("Texto formatado");
status("Etapa concluída com sucesso");
```

---

## Capítulo 12 — JavaScript / TypeScript Avançado Nativo e Blocos `code { ... }`

O avaliador `compiler/avaliador-jsts.js` executa **sem `eval`** expressões modernas JS/TS diretamente em variáveis, condições `if`, laços `while`/`do..while` e dentro de blocos `code { ... }`:

```marca
// Exemplo 12.1 — Expressões avançadas JS/TS em qualquer linha do fluxo
$Cidade = $Usuario?.endereco?.cidade ?? "Não informada";
$Rotulo = $Total > 0 ? `Encontrados: ${$Total} itens` : "Lista vazia";
$NomesAtivos = $Registros.filter(r => r.ativo).map(r => r.nome.toUpperCase());

// Exemplo 12.2 — Bloco `code { ... }` com destructuring, spread, operadores compostos e tipos TypeScript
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

## Capítulo 13 — Tradutores de 16 Linguagens/Dialetos (Importação para a Base Marca), Merge Parcial e Diff Nativo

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

# PARTE IV — ENGENHARIA ULTRA-AVANÇADA PARA ESPECIALISTAS, SYSADMINS E DBAs

## Capítulo 14 — Os 6 Paradigmas Nativos (POO, Eventos, Funcional, Reativo/Signals, FSM e JSON Schema)

```marca
// 1) Statechart / Máquina de Estados Finita (FSM) — fluxo determinístico sem flags soltas
fsm.define("fsm_lote", {
  inicial: "ocioso",
  estados: {
    ocioso: { on: { INICIAR: "carregando" } },
    carregando: { on: { PRONTO: "processando", ERRO: "falha" } },
    processando: { on: { CONCLUIR: "concluido", ERRO: "falha" } },
    falha: { on: { RETENTAR: "carregando" } },
    concluido: { final: true }
  }
});
await fsm.transition("fsm_lote", "INICIAR");
$EstadoFsm = fsm.state("fsm_lote");

// 2) Programação Reativa com Signals (FRP)
signal.create("sig_itens_restantes", 10);
signal.set("sig_itens_restantes", 9);
$Restantes = signal.get("sig_itens_restantes");

// 3) Programação Funcional Imutável (transformações puras sem mutação)
$Filtrados = fn.filter($Registros, "ativo");
$Ordenados = fn.sortBy($Filtrados, "prioridade");
$Congelado = fn.freeze($Ordenados);

// 4) Validação por Contrato JSON Schema (garantia de integridade para DBAs/SysAdmins)
$Validacao = schema.validate($Payload, {
  type: "object",
  required: ["id", "status"],
  properties: { id: { type: "string", minLength: 3 }, status: { enum: ["ABERTO", "FECHADO"] } }
});
if (!$Validacao.valido) {
  throw "Contrato JSON inválido: " + json.stringify($Validacao.erros);
}
```

---

## Capítulo 15 — Concorrência, Semáforos Distribuídos, Web Locks, Watchdog e Failbacks Prioritários

### 15.1 Execução Paralela Estruturada (Fork-Join) e Proteção de Erro

```marca
// Exemplo 15.1 — Dois ramos executando simultaneamente com timeout individual
parallel(mode="allSettled", timeoutMs=20000) {
  branch {
    await carregarAbaDetalhes();
  }
  branch {
    await atualizarEtiquetas();
  }
}

// Exemplo 15.2 — Try / Catch com Retry exponencial
retry(max=3, backoffMs=400) {
  try "SalvarRegistro" onError="continue" {
    await web.pointerClick(@Obj_BtnSalvar);
    await net.afterAction("/api/commit", 8000);
  } catch ($v_Erro) {
    status("Tentativa recuperada: " + $v_Erro);
  }
}
```

### 15.2 Semáforos Multi-Guia, Web Locks e Fila JSON Atômica (Nível DBA/SysAdmin)

```marca
// Exemplo 15.3 — Exclusão mútua entre múltiplas guias do navegador (evita condição de corrida)
with lock($global.s_EscritaLote, "exclusive") {
  $Proximo = await global.set("g_FilaTarefas", "", op="fila_shift");
  if (!isBlank($Proximo)) {
    await processarRegistro($Proximo);
  }
}
```

### 15.3 Tabela de Cadeias de Failbacks Prioritários (`runtime/nucleo-failback-ci.js`)

| Domínio | P1 (Primário) | P2 (Contingência 1) | P3 (Contingência 2) | P4 (Última Linha) |
| :--- | :--- | :--- | :--- | :--- |
| **Expressões** | Avaliador JS/TS Avançado (CI) | Avaliador Declarativo (CI) | Lookup Direto CI em Escopos | Interpolação Segura |
| **Execução** | Interpretador AST / Híbrido V8 | Executor Declarativo | FFI / Bloco JS/TS (`default:`) | Diagnóstico + Watchdog |
| **Localização DOM** | Seletores por Prioridade | Shadow DOM + Iframes | Auto-Cura Semântica | XPath Textual Normalizado |
| **Clique / Input** | PointerEvent+MouseEvent (`composed`) | `el.click()` / Prototype Setter | `MouseEvent` / `Event` | Ancestral Interativo / `textContent` |
| **Yield / Lock** | `scheduler.yield()` / `navigator.locks` | `MessageChannel` / Semáforo RAM | `setTimeout(0)` / TTL 30s | — |

---

### 15.4 Cláusula Universal `fallback` / `failback` na Linguagem e Ponte Cross-Origin (`ARQ-35`)

Toda instrução, chamada ou atribuição da linguagem aceita contingência declarativa (case-insensitive, tanto `fallback` quanto `failback`):
* **Bloco encadeado prioritário:** `fallback { ... } or { ... } or { ... }` ou `try { ... } fallback { ... }`
* **Inline com valor literal ou `null`:** `$Valor = await web.read(@Obj) fallback null;` / `fallback "";` / `fallback 0;`
* **Inline com chamada de função ou cadeia:** `$Res = await acaoA() fallback funcaoReserva() fallback null;`
* **Inline com bloco de comandos:** `await web.pointerClick(@Obj) fallback { await wait(200); await @Obj.click(); }`
* **Parâmetro nomeado:** `tab.read("url", @Obj, regex="...", fallback="")` e `web.inFrame("iframe", "button", "click", fallback=false)` (com ponte MV3 cross-origin automática `P1 same-origin → P2 webNavigation.getAllFrames + executeScript(frameIds) → P3 allFrames: true → P4 tabs.sendMessage(frameId)`).

---

## Capítulo 16 — Arquitetura Interna Consolidada (4 Níveis Pragmáticos, Modo 1 + Modo 2 Híbrido CWS-Safe, WIT, Offscreen & Side Panel)
> **📌 Referência Mestre Consolidada (`TB-20`):** Todos os detalhes aprofundados de Compilador, CFG/SSA/DFG, AST Normalizada, Transpilador V8 CWS-Safe (Zero Bytecode — `ROOT-25`), Profiler/Inline Cache, Threads Web, Isolates/Hypervisor, Protocolos DAP/LSP/Inspector e portabilidade Chrome→Firefox foram migrados para [`docs/20_ARQUITETURA_COMPILADOR_VM_RUNTIME_WEB.md`](20_ARQUITETURA_COMPILADOR_VM_RUNTIME_WEB.md).


```
Código (.md / JS / TS / Py / C++ / Java / C# / VBS / Pascal / Diff)
   │
   ▼  [Camada 1 — Front-end]  diff-patcher → normalizador-sintaxe → lexer → parser → AST → semantico + tipos
   ▼  [Camada 2 — FFI]        ffi-bindings (contratos tipados CI para DOM, Tabs, FSM, Signals, Web Moderno)
   ▼  [Nível 1+2 — IR/AST]    ir-ast-normalizada (Tipos Leves + isPureSync + Slots O(1)) → otimizador AOT → transpilador-ast-js (Closures V8 CWS-Safe)
   ▼  [Nível 4 — Runtime]     interpretador-ast (Modo 1 Interpretado / Modo 2 Híbrido) ↔ ponte-wit-webidl (5 Interfaces) ↔ signals-reativos ↔ sincronizacao-web (MAIN→ISOLATED Token 128-bit) ↔ Offscreen Modular & Side Panel Nativo
   ▼  [Observabilidade]       observabilidade-otel (Trace/Span) + automate-monitor-global + Watchdog
```

---

# PARTE V — ESPECIFICAÇÃO SIMBÓLICA FORMAL PARA AUTÔNOMOS E IAs + RECEITAS COMPLETAS

## Capítulo 17 — Gramática Formal EBNF, Álgebra Simbólica de Tipos e Protocolo IA/Diff

### 17.1 Gramática Formal EBNF (Núcleo Estendido v26.1212.54)

```ebnf
Programa       ::= { Declaracao | Instrucao } ;
Instrucao      ::= [ "off" ] ( BlocoIf | BlocoSwitch | BlocoWhile | BlocoDoWhile
                             | BlocoFor | BlocoTry | BlocoParallel | BlocoWithLock
                             | BlocoCode | BlocoRegion | Retorno | Controle | Atribuicao | Chamada ) [ ";" ] ;

SigiloVar      ::= [ "$" ] [ ( "global" | "ctx" | "contexto" | "local" | "this" ) "." ] Ident ;
SigiloObj      ::= ( "@" | "obj." ) Ident [ "[" ( Inteiro | "last" | "first" ) "]" ] ;
SigiloJan      ::= "#" Ident ;
SigiloEvt      ::= "%" Ident ;

Atribuicao     ::= [ "const" | "let" | "var" ] SigiloVar ( "=" | ":=" | "+=" | "-=" | "*=" | "/=" | "??=" | "||=" | "&&=" ) Expressao ;
Chamada        ::= [ "await" ] [ "call" ] ( IdentQualificado "(" [ Args ] ")" | IdentQualificado ) ;
BlocoDoWhile   ::= "do" "{" { Instrucao } "}" "while" "(" Expressao ")" [ "max=" Inteiro ] ;
BlocoCode      ::= "code" "{" { CodigoJsTsSeguro } "}" ;

Expressao      ::= Ternario ;
Ternario       ::= Nullish [ "?" Expressao ":" Expressao ] ;
Nullish        ::= LogicoOr { "??" LogicoOr } ;
LogicoOr       ::= LogicoAnd { "||" LogicoAnd } ;
LogicoAnd      ::= Igualdade { "&&" Igualdade } ;
Igualdade      ::= Relacional { ( "===" | "!==" | "==" | "!=" | "=" ) Relacional } ;
```

### 17.2 Álgebra Simbólica de Referência Rápida para IAs e Agentes Autônomos

```text
Σ(Sigilos)     = { $:Variável, @:ObjetoDOM, #:Janela/Subtela, %:Evento, ():Função/Rotina }
Φ(Case)        = ∀ id ∈ Σ : resolve(id) ≡ resolve(lowercase(id))
Ω(Existência)  = { @Obj.exists, !@Obj.exists, #Jan.exists, tab.exists(u), window.exists(w) }
Ψ(Reatividade) = ObserverRaiz(Doc ∪ Iframes ∪ ShadowRoots) ∘ ObserverNoEncontrado(WeakMap) → Δ($Var, Signal)
Λ(Execução)    = P1(VM_IR) ▷ P2(Declarativo) ▷ P3(FFI/JsTs) ▷ P4(Watchdog_Diag)
Δ(Importação)  = MergeParcial(padrão) | Diff(Unified @@ ∨ Sintético -/+) | Sobrescrever(explícito)
```

### 17.3 Regras de Ouro para IAs Externas Gerarem Código 100% Compatível

1. Prefira **Merge Parcial** ou **Diff (`-/+` ou `@@`)** alterando apenas as rotinas/objetos necessários.
2. Emita blocos ` ```javascript ` com sigilos canônicos (`$Variavel`, `@Objeto`, `#Janela`, `%Evento`) e **sempre `()` em funções**.
3. Nunca utilize `eval`, `new Function` ou `setInterval`; prefira `aguardarElementos`, `dom.waitAndSync`, `dom.watchObject` ou `wait(ms)` quando a pausa temporal for realmente desejada.
4. Mantenha todas as URLs, seletores e variáveis no `.md` — nunca assuma comportamento hardcoded na extensão.

---

## Capítulo 18 — 5 Projetos Completos Prontos (Do Iniciante ao Engenheiro/SysAdmin)

### Projeto 1 (Iniciante) — Preenchimento de Formulário com Validação
```marca
await aguardarElementos(@Obj_CampoEmail, estabilizacaoMs=150, apenasVisiveis=true);
$EmailValido = regex.match($v_Email, "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
if (!$EmailValido) {
  await dialog.message("Validação", "E-mail inválido: " + $v_Email);
  return false;
}
await web.fill(@Obj_CampoEmail, $v_Email);
await wait(200);
await web.pointerClick(@Obj_BtnEnviar);
```

### Projeto 2 (Intermediário) — Raspagem em Shadow DOM + Tabela com XPath Reverso
```marca
$HostCard = await web.shadow("painel-resultados", "table.dados");
$Itens = await web.readAll(@Obj_CelulasCodigo, "Text");
$Unicos = fn.unique($Itens);
for ($Cod of $Unicos) {
  if (!dom.isSeen(@Obj_CelulasCodigo, $Cod)) {
    dom.markSeen(@Obj_CelulasCodigo, $Cod);
    status("Coletado: " + $Cod);
  }
}
```

### Projeto 3 (Intermediário/Avançado) — Monitoramento Reativo 2 Níveis com Auto-Refresh
```marca
// Observa aparecimento do painel e mantém $TotalPendentes atualizado em tempo real sem polling
$IdObs = dom.watchObject(@Obj_ContadorPendentes, var="$TotalPendentes", prop="Text", onRefresh="reagirMudancaFila");
await dom.waitAndSync(@Obj_TituloItem, "$ItemAtual", "Text", 10000);
$Mudou = ($ItemAtual !== $UltimoItemProcessado);
if ($Mudou) {
  $UltimoItemProcessado = $ItemAtual;
  await processarItemAtual();
}
```

### Projeto 4 (Especialista / SysAdmin / DBA) — Pipeline Concorrente + Web Lock + FSM + JSON Schema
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
  parallel(mode="allSettled", timeoutMs=15000) {
    branch { await enviarDadosPrimarios(); }
    branch { await registrarAuditoria(); }
  }
}
await fsm.transition("fsm_sync", "DONE");
```

### Projeto 5 (Fluxo IA Externa) — Evolução Cirúrgica via Diff Nativo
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

## Adendo de Evolução Canônica da Linguagem Marca (`v26.1212.79-beta` — `ADR-042` a `ADR-046`)

### A. Padrão Canônico de Sigilos e Interpolação (Fim do Uso Padrão de `${...}`)
- **Sigilo Canônico Obrigatório no Padrão Oficial:** Toda referência a variável em código, parâmetros nomeados (`button=$_Bnt`, `items=$v_Lista`, `ifVar=$v_Flag`, `var=$Var_X`), laços (`for ($item of $lista)`), chaves de deduplicação (`Executar1xPor: $Var_X` / `$page.url`) e seletores parametrizados (`:eq($v_Idx)`, `[title*="$_Etiqueta" i]`) usa o **sigilo `$Var`** (nunca `${Var}` como padrão; `${...}` permanece aceito exclusivamente por compatibilidade retroativa).
- **Propriedades Nativas de Página:** `$page.url` (`page.url`) e `$page.title` (`page.title`) são resolvidas nativamente em expressões, condições e chaves `Executar1xPor` / `executarUmaVezPor` sem depender de variáveis internas legadas (`_Url_Atual`).
- **Imutabilidade Estrita de Vínculos DOM (`SEM_DOM_SOMENTE_LEITURA`):** Variáveis declaradas em `## Vinculos de Variaveis DOM` (`Var_*`) são estritamente **somente leitura** e validadas pelo Semântico (`semantico.js` / `pipeline-linguagem.js`). Estados graváveis de contexto usam o prefixo `v_*` (ou `$_*` em escopo local).
- **Avaliação de Expressões Puras em Argumentos:** Chamadas puras (`Concat(...)`, `coalesce(...)`, `str.*(...)`, `math.*(...)`, `date.*(...)`, `regex.*(...)`) são avaliadas automaticamente dentro de argumentos de comandos como `status(...)`, `dialog.message(...)`, `dialog.input(...)`, `dialog.select(...)` e `global.set(...)`.

### B. Novas Primitivas Genéricas Multi-Guia, Viewport e Tabelas Dinâmicas (`ADR-042` / `ADR-043`)
| Primitiva | Ação Compilada | Descrição & Comportamento Web (Zero Polling) |
| :--- | :--- | :--- |
| `tab.read(url, @Obj, regex=..., waitMs=N)` | `TAB_READ` | Varre todos os nós (`querySelectorAll`/XPath snapshot + Shadow DOM + `allFrames`) na guia externa e aguarda até `waitMs` extrair correspondência real. |
| `tab.readAll(url, @Obj, regex=..., waitMs=N)` | `TAB_READ_ALL` | Retorna Array com todos os textos únicos extraídos de `@Obj` em outra guia (`allFrames`). |
| `tab.action(url, target=@Obj, ..., actionTarget=@Obj2, ifVar=$v_Flag)` | `TAB_ACTION_MATCH` | Executa clique, preenchimento ou fechamento condicional em abas externas com suporte a cláusula `fallback`. |
| `tab.open(url, active=false, waitMs=0)` | `TAB_OPEN` | Abre nova guia via API de abas do navegador com espera orientada ao evento `tabs.onUpdated`. |
| `tab.focus(url, title="...")` / `tab.switchPrevious()` | `TAB_FOCUS` | Foca guia por URL/título entre janelas ou alterna para a guia anterior (substitui atalhos OS). |
| `tab.waitFocus(timeoutMs)` | `TAB_WAIT_FOCUS` | Aguarda foco da guia via eventos `visibilitychange` + `focus` (zero CPU). |
| `tab.waitClose(url, timeoutMs)` | `TAB_WAIT_CLOSE` | Aguarda fechamento de guias correspondentes via evento `tabs.onRemoved` (zero polling). |
| `web.clickFirstVisible(@Obj)` / `web.readFirstVisible(@Obj, attr)` | `WEB_CLICK_FIRST_VISIBLE` / `WEB_READ_FIRST_VISIBLE` | Age ou lê o primeiro elemento realmente visível na viewport (`getBoundingClientRect`), substituindo OCR de tela. |
| `table.<id>.add(Col1=$v1, Col2=$v2)` | `TABLE_ADD` | Insere dinamicamente nova linha na tabela em memória do contexto. |

### C. Evoluções de Diálogos e Arquitetura Multi-Frame Cross-Origin (`ADR-043` a `ADR-045`)
- **`dialog.form` (`multiselect`):** aceita pares `Rotulo => Valor`, campo de filtro instantâneo (`>= 4` opções), botões `Todos`/`Nenhum` e serialização em string (`|`) ou Array.
- **`dialog.select` (`UX-60`):** filtro instantâneo com auto-foco, navegação por teclado (`↑`/`↓`/`Enter`/`Esc`) e duplo clique.
- **`dialog.message`:** aceita `buttons="Yes|No"`, `"Retry|Cancel"`, `"OK|Cancel"` ou qualquer lista de botões separada por `|`.
- **Multi-Frame Cross-Origin (`ADR-044`):** subtelas `iframe` (com origem própria em `urlsBase`) executam `main()` e eventos exclusivamente no frame correspondente, herdam variáveis da guia-mãe e auto-hidratam automaticamente a cada navegação dinâmica do iframe via sessão persistida.

### D. Pseudolinguagem Oficial Marca (Inglês Canônico, Verificação Estática Pré-Execução e Intermediador Multi-Linguagem — `v26.1212.83-beta` / `ADR-050`)
- **Identidade Oficial em `.md`:** Todo pacote canônico utiliza `- linguagemPadrao: marca` e blocos cercados ```` ```marca ```` com palavras-chave, tipos e esperas em inglês canônico (`waitForElements`, `waitForPageLoad`, `waitForWindow`, `stabilizeMs`, `visibleOnly`), preservando aliases legados em PT-BR apenas para retrocompatibilidade.
- **Verificação Estática Pré-Execução (`semantico.js` + `pipeline-linguagem.js`):** captura erros de **tipo** (`SEM_TIPO_INCOMPATIVEL`, `SEM_OPERACAO_TIPO_INVALIDA`, `SEM_ARG_TIPO_INVALIDO`, `SEM_RETORNO_TIPO_INCOMPATIVEL`), **imutabilidade DOM** (`SEM_DOM_SOMENTE_LEITURA`), **sintaxe** (`LEX_*`, `SIN_*`) e **gramática** antes de rodar qualquer instrução no runtime.
- **Intermediador Reutilizável & Definições Carregáveis Multi-Linguagem (`compiler/intermediador-linguagem.js` + `compiler/definicao-linguagem-marca.json`):** desacopla o Editor do Studio do compilador/runtime e permite carregar definições externas de linguagens (`.json` ou `.md`), suportando nativamente importação e adaptação opcional de **15 sub-linguagens**: `marca`, `python`, `javascript`, `typescript`, `vbscript`, `c`, `cpp`, `pascal`, `pascal_oo`, `csharp`, `java`, `power_automate`, `css`, `md` e `json`.

### E. Suite Moderna de Sincronização Web (`sync.*` — Zero Polling, Multi-Frame/Multi-Guia e Iterações/Lotes — `v26.1212.84-beta` / `ADR-051`)
| Primitiva | Ação Compilada | Uso Típico (Web / SPA / Multi-Frame / Lotes) |
| :--- | :--- | :--- |
| `sync.domStable(@Obj?, quietMs=250, timeoutMs=10000)` | `SYNC_DOM_STABLE` | `MutationObserver` quiescence: aguarda contêiner DOM/SPA parar de mutar por `quietMs` (ideal para Angular/React/RichFaces). |
| `sync.netIdle(quietMs=300, timeoutMs=10000)` | `SYNC_NET_IDLE` | Contagem real de `fetch`/`XHR` em voo via sensor `MAIN` world (`observador-rede-rota-main.js`) + fallback `PerformanceObserver`. |
| `sync.netWait(urlPattern, timeoutMs=15000)` / `net.wait` | `SYNC_NET_WAIT` | Aguarda resposta AJAX/`fetch` específica retornando `{ ok, url, status, body }`. |
| `sync.routeWait(urlPattern, timeoutMs=15000)` / `route.wait` | `SYNC_ROUTE_WAIT` | Aguarda navegação SPA (`Navigation API` + `pushState`/`replaceState` + `popstate`/`hashchange` + `webNavigation.onHistoryStateUpdated`). |
| `sync.inViewport(@Obj, threshold=0.1, timeoutMs=10000)` / `dom.waitVisible` | `SYNC_IN_VIEWPORT` | `IntersectionObserver` nativo: aguarda elemento entrar visível na viewport (zero polling, ideal para *lazy-load*). |
| `sync.throttle(key, intervalMs=500)` / `sync.debounce(key, waitMs=300)` | `SYNC_RATE_LIMIT` | Controle de cadência anti-burst em iterações automatizadas, cliques rápidos e criações em massa. |
| `sync.signal(name, payload?)` / `sync.waitSignal(name, timeoutMs=15000)` | `SYNC_SIGNAL` / `SYNC_WAIT_SIGNAL` | Sinalização nomeada instantânea entre iframes cross-origin e guias via Service Worker (zero polling). |
| `sync.barrier(name, parties=2, timeoutMs=15000)` | `SYNC_BARRIER` | Barreira de rendezvous: sincroniza `N` ramos paralelos, iframes ou abas até todos chegarem ao ponto comum. |
| `sync.latch(name, count)` / `sync.countDown(name)` / `sync.awaitLatch(name, timeoutMs)` | `SYNC_LATCH` | CountDownLatch: aguarda `K` tarefas/guias/criações em segundo plano concluírem antes de prosseguir. |
| `sync.queuePush(name, item)` / `sync.queuePop(name, timeoutMs)` / `sync.queueSize(name)` | `SYNC_QUEUE` | Canal FIFO assíncrono Produtor-Consumidor (estilo CSP) entre guias/frames para pipelines de leitura e criação em lote. |
| `sync.setState(key, value)` / `sync.waitState(key, expectedValue, timeoutMs)` | `SYNC_WAIT_STATE` | Espera reativa orientada a evento até que um estado compartilhado atinja o valor esperado. |

### F. Arquitetura Ideal no Browser (`ROOT-00 [Prioridade -99]` + `ROOT-23` — `v26.1212.88-beta` / `ADR-054` / `ADR-055`)
- **Prioridade `-99` (Políticas da Google / Chrome Web Store MV3):** zero `eval()`, zero `new Function()`, zero `sandbox` com `'unsafe-eval'`, zero `Blob` executável e zero código remoto.
- **4 Níveis Pragmáticos:** **Nível 1 (AST Normalizada)** unificando 16 dialetos (imperativos + Power Fx `:=`); **Nível 2 (IR Tipada de Médio Nível Simplificada)** com verificação leve pré-execução, análise estática `isPureSync` e slots locais O(1) (`ir-ast-normalizada.js`), mantendo `analisador-cfg-ssa.js` opcional; **Nível 3 (LLVM/Wasm)** dispensado por não ter acesso direto ao DOM; **Nível 4 (Contratos Rígidos `WebIDL`/`WIT`)** em `contratos-wit-webidl.json` + `ponte-wit-webidl.js` sob *Capabilities* O(1).
- **2 Modos Oficiais de Execução:** **Modo 1 — Totalmente Interpretado (`modo1_interpretado`)** em `runtime/interpretador-ast.js` com `pausar()`, `retomar()`, `avancarUmPasso()`, breakpoints e esperas DOM; **Modo 2 — Híbrido (*Tiered Execution* 100% CWS-Safe, `modo2_hibrido`)** promovendo automaticamente subárvores puras síncronas (`isPureSync`) para closures nativas V8 (`transpilador-ast-js.js#compilarSubarvorePuraV8`) compartilhando o mesmo estado reativo *Signals* (`signals-reativos.js`) e fazendo *Bailout* instantâneo em pausa ou breakpoint.
- **Controle de Exceções, `with timeout(ms)` e Classes OO (`ADR-058` / `ADR-059`):** suporte completo a `try / catch (e) / finally` (com objeto de erro estruturado `{ message, type, codigo, timestamp }` retrocompatível com string via `toString()`), `throw new Error(...)`, Python `raise` / `raise Exception(...)`, `with timeout(ms) { ... }` (`Promise.race` com limpeza de timer) e preservação de `this.` em classes JS/Python/Marca.
- **Isolamento Genérico de Guias Filhas (`onlyChildren=true` — `ADR-061`):** em `tab.read`, `tab.check` e `tab.action`, o parâmetro opcional `onlyChildren=true` restringe a inspeção e ação exclusivamente às guias filhas abertas pela guia-mãe da sessão (`openerTabId` ou registro interno da automação), impedindo qualquer confusão com guias abertas manualmente pelo usuário.
- **Interface Nativa Chrome Side Panel & Host Offscreen Unificado (`ADR-059` / `ADR-061`):** acompanhamento visual, variáveis, guias filhas e depuração passo a passo (`ENGINE_DEBUG_EVENT`) rodam no `chrome.sidePanel` nativo (`src/cfg/sidepanel.html`) com **Zero-CPU quando fechado**, e o Host Offscreen Unificado (`src/cfg/offscreen.html`) atende Pomodoro e Automate sob demanda sem conflito e sem `'unsafe-eval'`.

---

## Adendo de Consolidação Plena da Linguagem Marca (`v26.1212.131-beta` — `ADR-085` a `ADR-095` / `ROOT-21`, `ROOT-25`, `ROOT-26`, `ROOT-27`)

### G. Sigilos Canônicos Sem `{}` (`ROOT-27` — `ADR-087`)
- **Aceitação universal na entrada:** O lexer (`compiler/lexer.js`), o normalizador (`compiler/normalizador-sintaxe.js`), o parser Markdown (`automate-parser-md.js`) e o motor de interpolação (`automate-motor-fluxo.js`) aceitam **sempre** as notações com chaves (`${Var}`, `${$Var}`, `@{Obj}`, `#{Jan}`, `%{Evt}`) por retrocompatibilidade e flexibilidade de importação.
- **Padrão canônico de saída e persistência:** Toda a interface do Studio/Side Panel, todos os arquivos `.md` e toda serialização utilizam **exclusivamente a forma limpa sem `{}`** (`$Var`, `@Obj`, `#Jan`, `%Evt`), removendo as chaves automaticamente ao importar, normalizar e salvar (preservando `${...}` apenas dentro de *template literals* JavaScript com crase).
- **Caminhos pontuados em variáveis locais e parâmetros numéricos dinâmicos (`ADR-093` / `ADR-094`):** Leituras como `$_VerifAutos.extractedText` e `$_VerifAutos.ok` funcionam em `SET_VAR`, condições e interpolações; parâmetros de espera (`waitMs=$waitMs`, `timeoutMs=$C_TIMEOUT_AUTOS_MS`) preservam referências `$Var` tanto no parser quanto no *round-trip* e na execução.

### H. Constantes Imutáveis (`💎`), Variáveis Locais UUID e Variáveis de Ambiente (`ADR-085` / `ADR-086` / `ADR-088`)

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `const.set(nome, valor)` / `const NOME = valor;` | `CONST_SET` | `any` | Declara constante imutável no escopo `💎 Constantes`. Reatribuição lança `TypeError` (`AST_CONST_REASSIGN`) e `var.destroy()` retorna `false`. |
| `const.get(nome, padrao?)` / `const.has(nome)` / `const.all()` | — (AST/Stdlib) | `any` / `boolean` / `record` | Consulta constante imutável por nome, testa existência ou lista todas as constantes ativas. |
| `var.local(nome, valor)` | — (AST) | `any` | Cria variável local isolada por **UUID único de frame**; sub-funções chamadas enxergam e atualizam a local da chamadora, ramos `parallel` ficam isolados e o escopo é destruído automaticamente ao sair. |
| `var.destroy(nome)` / `unset(nome)` / `destroy(nome)` | `VAR_DESTROY` | `boolean` | Destrói explicitamente uma variável mutável da memória do runtime (constantes e chaves de sistema `env.*` são protegidas). |
| `var.exists(nome)` / `var.uuid(nome)` / `var.history(nome?)` / `var.heapSize()` | — (AST) | `boolean` / `string` / `record` / `number` | Verifica existência, obtém UUID interno do frame, consulta histórico de última mudança (`alteradoEm`, `alteradoEmFmt` no TZ do SO, `valorAnterior`, `qtdMudancas`) e mede o heap local. |
| `env.get(chave, padrao?)` / `env.set(chave, valor)` / `env.has(chave)` / `env.all()` | — (AST/Stdlib) | `any` / `boolean` / `record` | Acessa o grupo `🌿 Ambiente` auto-mapeado (`$env.timezone`, `$env.tzOffset`, `$env.isoLocal`, `$env.dateBr`, `$env.timeBr`, `$env.dateTimeBr`, `$env.url`, `$env.hostname`, `$env.pathname`, `$env.title`, `$env.extVersion`, `$env.contextId`, `$env.routineName`, `$env.mode`). Chaves de sistema são somente leitura; chaves customizadas aceitam `env.set()`. |

### I. Verificação Estendida de Estados de Guia/Janela (`#Win` / `tab.*` / `window.*`) e Subframes (`ADR-088` / `ADR-089`)

Todas as primitivas abaixo aceitam tanto um padrão de URL (`"detalhe"`) quanto uma subtela declarada (`#Win_Consulta-Processo`), além dos parâmetros opcionais `frame="iframe#id"` (inspeciona subframes same-origin recursivamente e cross-origin via `allFrames: true`) e `onlyChildren=true` (restringe às guias filhas abertas pela automação). Também suportam a sintaxe pontuada `#Win.state()`, `#Win.waitLoaded()`, `#Win.isBlank()`, `#Win.hasObject(@Obj)`, `#Win.waitObject(@Obj, 6000)`, `#Win.verify(@Obj, expected=$v, frame="...")` e `#Win.close()`.

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `tab.state(alvo, @Obj?, regex="", frame="", onlyChildren=true)` | `TAB_STATE` | `record` | Retorna snapshot imediato da guia/subframe: `{ ok, exists, opened, tabId, url, title, status, loaded, readyState, frameSeletor, frameMatched, frameUrl, isBlank, blankReason, hasDocument, hasObject, textLength, bodyHtmlLength, extractedText, expectedText, matched, mismatch, reason, totalAbas }`. |
| `tab.waitLoaded(alvo, timeoutMs=12000, requireNonBlank=true, frame="", onlyChildren=true)` | `TAB_WAIT_LOADED` | `boolean` | Aguarda `tab.status === 'complete'` + `document.readyState === 'complete'` e confirma que a guia/subframe não está em branco (`about:blank`, `chrome-error://`, erro HTTP 4xx/5xx ou `body` vazio). Alias: `tab.waitReady(...)`, `window.waitLoaded(...)`. |
| `tab.isBlank(alvo, frame="", onlyChildren=true)` | `TAB_IS_BLANK` | `boolean` | Retorna `true` se a guia aberta estiver em branco ou em página de erro de rede/servidor. |
| `tab.hasObject(alvo, @Obj, frame="", onlyChildren=true)` | `TAB_HAS_OBJECT` | `boolean` | Verifica se `@Objeto` existe no documento (topo, Shadow DOM ou subframes) da guia externa. |
| `tab.waitObject(alvo, @Obj, timeoutMs=10000, frame="", onlyChildren=true)` | `TAB_WAIT_OBJECT` | `boolean` | Aguarda até `@Objeto` existir e ficar disponível na guia/subframe externo. |
| `tab.verify(alvo, @Obj, expected=$v, regex="", frame="", waitMs=8000, onlyChildren=true)` | `TAB_VERIFY` | `record` | Validação unificada de ponta a ponta: confirma guia aberta + carregada + subframe encontrado (`frameMatched`) + não em branco (`!isBlank`) + `@Objeto` presente (`hasObject`) + texto extraído igual ao esperado (`matched`), diferenciando `reason` (`ok`, `not_open`, `loading`, `frame_not_found`, `blank_page`, `object_missing`, `process_mismatch`, `text_not_matched`). |
| `tab.close(alvo, onlyChildren=true)` | `TAB_CLOSE` | `number` | Fecha de forma segura as guias correspondentes (nunca fecha a guia remetente) e retorna a quantidade fechada. |

### J. Primitivas Web Resilientes 100% Agnósticas (`web-resilient-engine.js` — `ROOT-21` / `ADR-091`)

Nenhuma primitiva ou seletor específico de portal existe nos motores. Os seletores de carregamento/overlay específicos de cada sistema são declarados no `.md` (ex.: constante `C_BUSY_SELECTORS`) e repassados via `busySelectors`.

| Primitiva | Ação Declarativa | Retorno | Finalidade |
| :--- | :--- | :--- | :--- |
| `web.waitReady(timeoutMs=20000, busySelectors=$C_BUSY_SELECTORS)` | `WEB_WAIT_READY` | `boolean` | Aguarda filas de rede/AJAX (sensor `dataset.jgAjaxBusy`) e overlays visíveis (`[aria-busy="true"]` + `busySelectors`) estabilizarem em toda a árvore de iframes. |
| `web.locate(spec, frame="", strictUnique=false, busySelectors=...)` | `WEB_LOCATE` | `record` | Localizador 7 níveis (atributos semânticos, sufixo de ID/Name, `<label>`/`<td>` vizinho, texto normalizado, CSS, XPath e Role) multi-iframe e Shadow DOM, descartando elementos ocultos e validando unicidade com `strictUnique=true`. |
| `web.smartClick(spec, frame="", strictUnique=false, busySelectors=...)` | `WEB_SMART_CLICK` | `boolean` | Espera estabilidade (`waitReady`), localiza com 7 níveis, confere obstrução via `elementFromPoint`, despacha sequência `MouseEvent` completa, emite `DOM.actionTrace` e aguarda estabilização pós-clique. |
| `web.smartFill(spec, valor, frame="", busySelectors=...)` | `WEB_SMART_FILL` | `boolean` | Preenche input/textarea via setter nativo do protótipo + eventos `input`/`change`/`blur` com espera AJAX pré e pós-ação. |
| `web.smartSelect(spec, opcao, frame="", busySelectors=...)` | `WEB_SMART_SELECT` | `string` | Seleciona opção em `<select>` nativo ou dropdown customizado por texto normalizado (ignora acentos/caixa). |

### K. Biblioteca Padrão Expandida (`runtime/stdlib-crypto-ambiente.js` — `ADR-085` / `ADR-086` / `ADR-094`)

Todas as funções abaixo estão disponíveis tanto no interpretador AST/Modo Híbrido (via Ponte WIT) quanto nas expressões declarativas do motor de fluxo (`_executarFuncaoFx`):

* **Criptografia (`crypto.*`):** `crypto.md5(s)` (RFC 1321 síncrono UTF-8), `crypto.sha1(s)`, `crypto.sha256(s)`, `crypto.sha384(s)`, `crypto.sha512(s)`, `crypto.hmacSha256(chave, s)`, `crypto.aesEncrypt(texto, senha)` / `crypto.aesDecrypt(b64, senha)` (AES-GCM 256-bit + PBKDF2 100k iterações via Web Crypto API), `crypto.uuid()`, `crypto.randomHex(bytes)`, `crypto.randomInt(min, max)`, `crypto.base64Encode(s)` / `base64Decode(s)`, `crypto.hexEncode(s)` / `hexDecode(s)`.
* **Data, Hora, Tempo e Timezone Real do SO (`date.*` / `time.*`):** `date.now()`, `date.timestamp(v?)`, `date.timezone()`, `date.tzOffset(v?)`, `date.localIso(v?)`, `date.iso(v?)`, `date.br(v?)`, `date.timeBr(v?)`, `date.dateTimeBr(v?)`, `date.format(v, "DD/MM/YYYY HH:mm:ss")`, `date.parse(s)` (aceita `DD/MM/AAAA [HH:mm:ss]` e `AAAA-MM-DD` sempre no fuso local sem recuar 1 dia), `date.today()`, `date.year/month/day/weekday/hour/minute/second/weekOfYear`, `date.addMs/addSeconds/addMinutes/addHours/addDays/addWeeks/addMonths/addYears`, `date.subDays/subWeeks/subMonths/subYears`, `date.diff(a, b, unidade)`, `date.diffMs/diffSeconds/diffMinutes/diffHours/diffDays/diffWeeks/diffMonths/diffYears`, `date.compare(a, b)`, `date.offset(base, dias)`, `date.startOfDay`, `date.endOfDay`, `date.isBefore`, `date.isAfter`, `date.isSameDay`, `date.isWeekend`.
* **Máscaras e Extração em Texto (`mask.*`):** `mask.extractDates(s)`, `mask.extractTimes(s)`, `mask.extractCpf(s)`, `mask.extractCnpj(s)`, `mask.extractCpfCnpj(s)`, `mask.extractProcessoCnj(s)`, `mask.extractEmail(s)`, `mask.extractCep(s)`, `mask.extractCurrency(s)`, `mask.onlyDigits(s)`, `mask.onlyLetters(s)`, `mask.onlyAlphaNum(s)`, `mask.isValidCpf(s)`, `mask.isValidCnpj(s)`, `mask.formatCpf(s)`, `mask.formatCnpj(s)`, `mask.match(s, pat, flags?)`.
* **Booleanas e Tipos (`bool.*`):** `bool.from(v)`, `bool.not(a)`, `bool.and(...args)`, `bool.or(...args)`, `bool.xor(a, b)`, `bool.nand(...args)`, `bool.nor(...args)`, `bool.eq(a, b)`, `bool.neq(a, b)`, `bool.all(arr)`, `bool.any(arr)`, `bool.none(arr)`, `bool.isTrue`, `bool.isFalse`, `bool.isTruthy`, `bool.isFalsy`, `bool.isNullish`, `bool.isEmpty`, `bool.isNumber`, `bool.isString`, `bool.isArray`, `bool.isObject`, `bool.ifElse(cond, sim, nao)`.
* **Strings, Palavras e Regex (`str.*` / `regex.*`):** `str.trim`, `str.upper`, `str.lower`, `str.len`, `str.split`, `str.join`, `str.left`, `str.right`, `str.words`, `str.wordCount`, `str.lines`, `str.lineCount`, `str.charAt`, `str.indexOf`, `str.lastIndexOf`, `str.replace`, `str.replaceAll`, `str.includes`, `str.containsIgnoreCase`, `str.equalsIgnoreCase`, `str.startsWith`, `str.endsWith`, `str.slice`, `str.substring`, `str.repeat`, `str.reverse`, `str.capitalize`, `str.titleCase`, `str.camelCase`, `str.kebabCase`, `str.snakeCase`, `str.slug`, `str.collapseSpaces`, `str.removeAccents`, `str.normalize`, `str.onlyDigits`, `str.onlyLetters`, `str.onlyAlphaNum`, `str.truncate`, `str.between`, `str.countOccurrences`, `str.padStart`, `str.padEnd`, `str.isBlank`, `str.template(tpl, dados)`, `contains`, `startsWith`, `endsWith`, `trim`, `left`, `right`, `slice`, `replace`, `regex.test(pat, s, flags?)`, `regex.match`, `regex.matchAll`, `regex.parse(s, pat, grp?)`, `regex.replace`, `regex.escape`.
* **Matemática (`math.*`):** `math.add`, `math.sub`, `math.mul`, `math.div`, `math.mod`, `math.percent(parte, total)`, `math.percentOf(pct, valor)`, `math.abs`, `math.round(x, casas?)`, `math.floor`, `math.ceil`, `math.trunc`/`int`, `math.sign`, `math.min`, `math.max`, `math.sum`, `math.avg`, `math.median`, `math.pow`, `math.sqrt`, `math.cbrt`, `math.hypot`, `math.log`, `math.log10`, `math.log2`, `math.exp`, `math.sin`, `math.cos`, `math.tan`, `math.asin`, `math.acos`, `math.atan`, `math.atan2`, `math.degToRad`, `math.radToDeg`, `math.pi()`, `math.e()`, `math.random()`, `math.clamp(x, lo, hi)`, `math.isEven`, `math.isOdd`, `math.isFinite`, `math.isNaN`, `math.toFixed(x, casas?)`, `math.parseBr("R$ 1.250,50")`.
* **Listas, Eventos, Rede, Diálogos e Controle Estendidos:** `list.clear/reverse/shuffle/common/subtract`, `event.emit/wait/trigger`, `scope.cancel(padrao)`, `net.afterAction(url, @Obj, timeoutMs)`, `web.clickDownload`, `error.last()`, `dialog.select(titulo, msg, items=$lista, fixed="...", buttons="⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK", onClose="Configurar", button=$_Bnt)` e roteamento WIT dinâmico `table.<nome>.lookup(...)` / `table.<nome>.add(...)`.

### L. Fonte Única de Ajuda (`definicao-linguagem-marca.json`), Depurador e Central `💡 Erros` (`ADR-086` a `ADR-094`)
- **Fonte Única de Ajuda (`catalogoAjuda`):** `src/mod-automate/compiler/definicao-linguagem-marca.json` centraliza todas as assinaturas (`funcoesNativas`) e o catálogo categorizado (`catalogoAjuda`, 8 categorias com mini-resumo, detalhe expansível, exemplo e snippet), consumido sem redundância no Editor de Código do Studio (`📖 Ajuda & Sintaxe`) e no Painel Lateral (`#spDbgHelpDrawer`).
- **Depurador com Histórico Universal de Mudanças (`⏱↓`):** Todo valor modificado em variáveis ou propriedades de objetos grava `alteradoEm`, `alteradoEmFmt` (horário local real no TZ do SO), `valorAnterior` e `qtdMudancas`, permitindo ordenar **Variáveis no Passo** por última mudança (`⏱↓`), inspecionar `💎 Constantes` e `🌿 Ambiente` e avaliar expressões ao vivo no Console Watch/REPL (`Debugger.evaluate`).
- **Central Condicional `💡 Erros` com Auto-Fix em 1 Clique (`ADR-091` / `ADR-093`):** Exibida sob `Engenharia & Debug` na árvore do Studio apenas quando existirem problemas, agrupando erros e avisos com dica de correção, salto direto para a linha e botões `⚡ Corrigir` / `⚡ Corrigir Tudo (N)`.

### M. Padrão Canônico de Sigilos `<símbolo>_<UID>` (`ROOT-29`) e Invocação por UID (`ROOT-30`) — `v26.1212.139-beta` (`ADR-102` / `ADR-103`)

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
| **Rotina / Comando (`⚡`)** | `()` | `main()`, `movimentarMenuEncaminhar()` | — |

* **Invocação e Exibição Estritamente por UID (`ROOT-30`):** Todas as chamadas e listagens de variáveis (`$_UID`), constantes (`&_UID`), globais (`$$_UID`), janelas (`#_UID`), objetos (`@_UID`), eventos (`%_UID`) e comandos (`main()`, `movimentarMenuEncaminhar()`) utilizam sempre o **UID** como identificador canônico; comentários e descrições atuam exclusivamente como facilitadores em tooltips (`title`) e documentação.
* **Alinhamento Adaptativo e Equalização Contínua (`ROOT-28` / `ROOT-30`):** Todas as listagens do Studio (Comandos, Eventos, Objetos, Constantes, Semáforos e Globais) utilizam tabelas HTML `table-layout: auto` com colunas auto-ajustáveis; qualquer alteração na automação dispara auditoria top-down e bottom-up de todos os níveis (ignorando `.md`/`.json`) com IPC bidirecional `0/0` (zero órfãos e zero handlers mortos).

### N. Operadores JS/C++ e Flexíveis, Escapes em Texto, Ternário de Comando e Encadeamento (`ROOT-31` / `ADR-110`) — `v26.1212.144-beta`
- **Operadores padrão JS/C++ e aliases flexíveis:** `a ? b : c` (ternário), `!=` / `!==` / `<>` (diferente), `!` / `not` / `nao` (negação), `&&` / `and`, `||` / `or`, `?.` (optional chaining), `??` (nullish coalescing), `?:` (operador Elvis), `~=` (contém).
- **Escapes completos em strings e templates:** `\n`, `\t`, `\r`, `\b`, `\f`, `\v`, `\0`, `\\`, `\"`, `\'`, `\xHH`, `\uXXXX`, `\u{...}`.
- **Ternário de comando:** `$_ativo ? :clicar() : :ignorar()`, `($_x > 10 ? >cmd1() : >cmd2())`, `$_ok ? \cmdA() : ^cmdB()`, `$_ok ? &cmdA() : &cmdB()` — compilados nativamente para `IF_CONDITION` (`entao`/`senao`).
- **Comandos encadeados e verbos PT/EN:** `@_botao.esperar(2500).clicar()`, `#_Tela.@_campo.preencher("OK").sendKeys("Enter")`, `clicar(@_botao)`, `preencher(@_campo, "x")`, `ler(@_campo)`, `marcar(@_chk)`.
