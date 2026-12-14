<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/MODULO.md
- Hash: 257599a4b473d952415780acf35d039f
- Sign: 72fe8c227ebb1888a7ce0e88bde41f65fbb71c3f34cc7d0764ae5f70c5a41191
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-automate

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor declarativo de automacao por contextos (Linguagem Marca .marca/.md/.json), Studio IDE, eventos reativos e pacotes sequenciais.

## Inventario Real de Arquivos (14)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `automate-barra-pje.js` | 3001 | AutomateBarraPje (self.JusGovAutomateBarraPje) extends BaseModulo |
| `automate-contextos.js` | 438 | AutomateContextos (self.JusGovAutomateContextos) extends BaseModulo |
| `automate-dialogos.js` | 931 | Renderizar nativamente os dialogos declarativos interativos (`DialogoCFG` AdaptiveCard, |
| `automate-espera.js` | 689 | Executar algoritmos declarativos de espera de objetos (aguardar elemento aparecer, |
| `automate-fluxo-movimentos.js` | 68 | AutomateFluxoMovimentos (self.JusGovAutomateFluxoMovimentos) extends BaseModulo |
| `automate-fluxo-tarefas.js` | 67 | AutomateFluxoTarefas (self.JusGovAutomateFluxoTarefas) extends BaseModulo |
| `automate-motor-fluxo.js` | 3503 | Manter o estado de variaveis da automacao, interpretar passos declarativos JSON |
| `automate-parser-md.js` | 1860 | JusGovAutomateParserMd (self.JusGovAutomateParserMd / window.JusGovAutomateParserMd) extends BaseModulo |
| `automate-studio.html` | 132 | Studio Dedicado de Automação por Contextos (Aba Ampliada |
| `automate-studio.js` | 8613 | JusGovOptionsAutomate (window.JusGovOptionsAutomate) |
| `automate-studio-visual.js` | 1472 | JusGovOptionsAutomateVisual (window.JusGovOptionsAutomateVisual) |
| `mod-automate.js` | 2274 | Orquestrar o Modulo de Automacao PJe de forma 100% isolada e desacoplada, |
| `opcoes.html` | 58 | Fragmento de Opções do módulo Automação de Tarefas (Canal Beta) |
| `popup.html` | 60 | Fragmento do Minipopup do módulo Automação de Tarefas |
## Evolução Recente (`v26.1212.38` a `v26.1212.40`)
- **Isolamento de Guias Filhas & Multicontexto:** correção de `ehSubtelaFilhaPassiva` em `automate-contextos.js`, supressão de ministatus em janelas filhas em `automate-barra-pje.js`/`mod-automate.js`, unicidade Global com promoção de guia filha titular (`AUTOMATE_PROMOVER_TITULAR_GLOBAL`), numeração Local por guia-mãe e encerramento em cascata ao fechar a guia-mãe.
- **Monitoramento Ativas/Dormindo & Adoção Dinâmica:** publicação de `jusgovAutomateCatalogoMonitor`, receptor `AUTOMATE_NOTIFICAR_NAVEGACAO_CONTEXTO` e painel de monitor em `opcoes.html`.
- **Runtime Marca & Studio:** esperas por evento (`aguardarElementos`, `aguardarAberturaJanela`, `aguardarCarregamentoPagina`), escopos `global.`/`ctx.`/`local.`, controle `data: DD/MM/AAAA HH:MM:SS` com stop+cleanup+reload, botão `01 sub` expansível, validação de sintaxe com badge amarelo, abas internas protegidas contra perda de dados, 8 tipos canônicos em variáveis locais e catálogo interativo em PT-BR.

## Próximas Evoluções Arquiteturais (Detalhes em `docs/03_BACKLOG_TAREFAS_E_FEATURES.md` e `ADR-012`)
- Extração do **Monitoramento Global Sempre Ativo** com **Auto-Watchdog próprio** e leitura transferida ao Studio (zero sobrecarga de CPU no runtime).
- Evolução incremental do compilador/runtime para o pipeline formal em 4 camadas: Front-end (Lexer/Parser/AST/Semântica), Abstração/Interoperabilidade (Tipos/FFI/Linker), Cerne Rígido (IR/Bytecode/Otimizador/Gerador) e Runtime/VM (VM, Hot-path MV3-safe, StdLib, Memória/GC, Concorrência/Event Loop e Exceções/Debugging com `stack trace`).
## Princípios Modulares de Multiprocessamento e Controle (`ADR-013`)
- **Módulos independentes e assinantes seletivos (Observer):** `popup.js` consome somente o módulo de resumo/estado do Monitoramento; `automate-barra-pje.js` consome apenas o canal da guia-mãe titular; `opcoes.html`/`options.js` consomem o painel administrativo; `automate-studio.js` consome o mesmo módulo de monitoramento somado aos módulos exclusivos de compilação, IR, debug e edição (cancelando assinaturas ao fechar para zero custo de CPU).
- **Multiprocessamento, Mestre-Escravo e Watchdog:** Mestre central no Monitoramento/Service Worker coordenando Escravos/Workers isolados por aba/iframe/subtarefa (afinidade por `tabId`/`frameId`), memória compartilhada protegida por travas (`global.*`/sessões) separada da memória distribuída por mensagens (`ctx.*`/`local.*`), Fork-Join em fluxos paralelos e Watchdog independente baseado em `Liveness` + `Heartbeat/Kick` com recuperação automática.

## Novos Arquivos Implementados em `v26.1212.42`
- `automate-barramento-observer.js` — Barramento Observer seletivo por tópico/perfil (`popup`, `ministatus`, `opcoes`, `studio`), zero-polling e desconexão automática Zero-CPU.
- `automate-watchdog.js` — Watchdog independente de vivacidade (`Liveness` + `Heartbeat/Kick`) com recuperação automática e persistência em `chrome.storage.session`.
- `automate-monitor-global.js` — Núcleo Mestre sempre ativo centralizando sessões, diagnósticos, resultados AST e saúde geral.
- `compiler/lexer.js` — Camada 1.1: Análise Léxica (`JusGovMarcaLexer`) com extração de blocos ```` ```marca ```` e coordenadas linha/coluna.
- `compiler/ast.js` — Camada 1.2: Fábricas canônicas de AST imutável (`JusGovMarcaAst`), percorredor e sumarizador.
- `compiler/parser.js` — Camada 1.3: Parser formal por descida recursiva (`JusGovMarcaParser`) com recuperação panic-mode.
- `compiler/semantico.js` — Camada 1.4: Análise Semântica (`JusGovMarcaSemantico`) validando escopos, 8 tipos, bloqueio de `FX`, variáveis DOM somente-leitura, `obj.*`, esperas cegas e código inalcançável.

## Novos Arquivos Implementados em `v26.1212.43` (Camadas 2–4 e Observabilidade)
- `compiler/tipos.js` — Sistema de Tipos canônico com coerção e validação de contrato.
- `compiler/ffi-bindings.js` — Catálogo FFI tipado (StdLib, Browser, IPC e Módulos Irmãos) com medição de latência.
- `compiler/linker-loader.js` — Resolução topológica de dependências, detecção de ciclos e SHA-256 via Web Crypto API.
- `compiler/ir-ast-normalizada.js` — Emissor de Bytecode IR linear com pool de constantes e `sourceMap`.
- `compiler/otimizador.js` — Passes de Constant Folding, remoção de NOPs e fusão de esperas consecutivas.
- `compiler/ir-ast-normalizada.js` — Gerador AOT imutável + disassembly legível para o Studio.
- `runtime/observabilidade-otel.js` — Traces/Spans, SLA/P50/P95, Circuit Breaker, IndexedDB e exportação CSV.
- `runtime/self-healing-locators.js` — Auto-Cura determinística de seletores baseada em ARIA/`data-testid`/semântica.
- `runtime/interpretador-ast.js` — Modo 1 (Totalmente Interpretado) e Modo 2 (Híbrido *Tiered Execution* CWS-Safe) com pausa/step/breakpoints, slots O(1) e *Bailout*.

## Novos Arquivos e Integrações em `v26.1212.44` (`ARQ-29`)
- `runtime/ponte-wit-webidl.js` (`JusGovMarcaPonteWitWebIdl`) — Camada de Ponte rígida `WebIDL`/`WIT` (5 interfaces tipadas sob *Capabilities* O(1) + Cache AOT AST `IndexedDB` + Watchdog/SLA).
- Acoplamento do Self-Healing em `src/lib-seletor/lib-seletor.js`, injeção completa em `src/lib/lib-injecao.js` e seletores de feature flag (`optAutomateModoMotorVm` e `optAutomateAutoCuraAtiva`) em `opcoes.html`/`options.js`.

## Novos Arquivos e Migração em `v26.1212.45` (`ADR-015`)
- `compiler/normalizador-sintaxe.js` (`JusGovMarcaNormalizadorSintaxe`) — Importação multi-dialeto (Pascal, C++, VBScript, Marca, JavaScript OO) e formatador oficial JavaScript OO.
- `runtime/automatos-statechart.js` (`JusGovMarcaStatechart`) — Statecharts/FSM hierárquicos, FSM de protocolo de rede e validador JSON Schema.
- `runtime/paradigmas-reativo-funcional.js` (`JusGovMarcaParadigmas`) — Biblioteca Funcional pura/imutável (`fn.*`) e motor Reativo por Signals/Computed (`signal.*`).
- Migração completa de `pacotes/1.md` e `pacotes/Base.md` e saída padrão do Studio para **JavaScript OO** (` ```javascript `).

## Atualização Visual em `v26.1212.46` (`ARQ-33`)
- `automate-studio-visual.js` (`renderizarPainelStatechartsESignals`) + `automate-studio.js` (`statecharts_signals`): editor visual SVG de Statecharts/FSM com simulador ao vivo e preset de Protocolo de Rede, inspetor ao vivo de Signals (FRP) + feed de telemetria da porta Observer e validador interativo de JSON Schema com cópia em JavaScript OO.

## Novo Módulo e Expansão Web Moderna em `v26.1212.47` (`ADR-016` / `ARQ-34`)
- `runtime/web-dom-moderno.js` (`JusGovWebDomModerno`) — Travessia profunda de Shadow DOM (`>>>`/`::shadow`) e Iframes, CSS moderno (`:has()`/`:is()`/`:where()`/parciais), XPath em ShadowRoot, interação realista (`PointerEvent`/`InputEvent`/`CustomEvent` com `composed: true`), `DOMRect`/sobreposição, `dataset` e `WeakMap`/`WeakSet`.
- Integrado em `lib-seletor.js`, `lib-seletor-extratores.js`, `xpath-regras-inspetor.js`, `automate-espera.js`, `self-healing-locators.js`, `automate-parser-md.js`, `automate-motor-fluxo.js`, `ponte-wit-webidl.js` e `automate-studio.js`.

## Remodelagem Compacta do Studio em `v26.1212.48` (`ADR-017` / `ARQ-36`)
- Cabeçalho unificado (`_renderizarBarraTopoIde`) absorvendo o antigo banner do mapa visual e unificando o controle `● Online` para todos os módulos abaixo (5 badges duplicados removidos).
- Switches cíclicos (`Síntese/Analítico/Detalhado`, `Expandir/Colapsar`, `Horiz/Vert`, `Ativo/Off`, `Auto/Fixo`), hierarquia inicialmente colapsada (visão ampla), tabelas `table-layout: fixed` e integração ao motor `src/lib/lib-ui-autoaprendizado.js`.

## Novos Módulos e Melhorias em `v26.1212.49` (`ADR-018` / `ARQ-38`)
- `compiler/avaliador-jsts.js` — Avaliador seguro (zero `eval`) de JS/TS avançado e blocos `code { ... }`.
- `compiler/diff-patcher.js` — Aplicação nativa de Unified Diff (`@@`) e Diff sintético (`-/+`).
- `compiler/normalizador-sintaxe.js` — Tradutores para JS, TS, Python, C++, Java, C#, VBScript, Pascal e Marca; suporte a `do..while`, parâmetros opcionais/tipados e Merge Parcial padrão.
- `automate-studio.js` — Menu de contexto da instrução compactado (`Inserir instrução` + `↓ Abaixo` / `↑ Acima` à direita, sem inserir IF isolado, `Envolver` e ações utilitárias em linhas compactas na raiz HTML).

## Endurecimento da Base em `v26.1212.50` (`ADR-019` / `ARQ-39`)
- `runtime/nucleo-failback-ci.js` (`JusGovAutomateResiliencia`) — Resolução Case-Insensitive global e orquestrador de cadeias de failbacks prioritários (`P1 → Pn`) com métricas e reporte ao Monitor Global.
- Linguagem e motores 100% case-insensitive com chamadas flexíveis (`CALL func`, `CALL Func ()`, `Func` sem `()`), correção de bugs de escopo/parâmetros em `automate-motor-fluxo.js` e failbacks multi-nível em `host-wasm-ast.js`, `automate-motor-fluxo.js` e `lib-seletor.js`.

## Otimização Reativa e Genérica em `v26.1212.51` (`ADR-020` / `ARQ-40`)
- `runtime/observador-objetos-reativo.js` (`JusGovObservadorObjetosReativo`) — Observadores em 2 níveis (Global Raiz + Direcionado por Nó Encontrado) com auto-refresh de variáveis e zero polling.
- Console Ao Vivo selecionável sem `SET_STATUS`, 0 `setInterval` no runtime de eventos, expurgo total de referências específicas de sistemas no código-fonte e otimização de `pacotes/1.md`.

## Sigilos Canônicos, Waits ms e Expressões Condicionais/Funcionais em `v26.1212.52` (`ADR-021` / `ARQ-41`)
- Padrão visual e de geração no Studio e nos `.md`: `$Variavel`, `@Objeto`, `#Janela`, `%Evento` e `funcao()` sempre com `()` (suporte obrigatório também sem sigilos).
- Suporte completo a `wait(ms)` (literal ou expressão), `tab.exists`/`window.exists`/`@Obj.exists`/`#Win.exists` (`AUTOMATE_VERIFICAR_EXISTENCIA_GUIA`) e `avaliarExpressaoAssincrona` (`$A = funcaoX()`, `$A = $X = $Y`, `$A = Z() = H()`).

## Adaptação Visual de Sigilos e Ações Modernas no Studio (`v26.1212.53` / `ARQ-42`)
- `automate-studio.js`: 13 novas ações no catálogo visual, exibição canônica de `$Variavel`, `@Objeto`, `#Janela`, `%Evento` e `funcao()` no editor de linhas, datalists automáticos de sugestão e formulários dedicados no inspetor.

## Manual Definitivo + Refatoração de Árvore e Editor de Código do Studio (`v26.1212.54` / `ADR-022` / `ARQ-43`)
- `specs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md`: reescrito integralmente (5 Partes, 18 Capítulos, EBNF, Álgebra Simbólica e 5 Projetos Prontos).
- `automate-studio.js`: árvore hierárquica sem ambiguidades (Pai = Todos/subnível, Folha = Editar com bug de Evento corrigido), duplicação universal (`⧉`) em todos os tipos e Editor de Código Bidirecional (`JS/TS`, `JSON`, `Bytecode IR`, 8 linguagens, Diff e snippets no cursor).

## `this.` Opcional e Caminhos Hierárquicos `abc.x.y(args)` (`v26.1212.55` / `ADR-023` / `ARQ-44`)
- `compiler/normalizador-sintaxe.js`, `automate-parser-md.js`, `automate-motor-fluxo.js`, `automate-studio.js` e `pacotes/1.md`: `this.` omitido na geração padrão (100% opcional na entrada) e nova ação `CALL_PATH` com resolução `P1 → P5` para cadeias pontuadas de páginas, janelas, objetos, eventos e variáveis.

## Ponte Cross-Origin `ARQ-35` e Failback Universal (`v26.1212.56` / `ADR-024`)
- `AUTOMATE_INFRAME_CROSS_ORIGIN`, `consultarOuAgirEmIframeAsync`, `FALLBACK_CHAIN`, sufixo/parâmetro `fallback`/`failback`, `tab.read` e modernização de `pacotes/1.md`.

## Canal Beta, Álgebra de Strings e Revisão `1.md`/Opções (`v26.1212.57-beta` / `ADR-025`)
- Operador `-` em strings, `Concat`/`Concatenar` recursivo, `Evt_Painel_TrocaProcesso` ativo + failbacks em `1.md`, e resumo atemporal em `opcoes.html`.

## Modularização, Classes Separadas e Arquivos Externos (`v26.1212.61-beta` / `ADR-028`)
- Novos arquivos externos e classes: `runtime/signals-reativos.js`, `automate-studio-modais.js`, `automate-studio-catalogo.json`, `automate-studio.css` e `automate-dialogos.css`.

## Time-Travel Debugging e Linha do Tempo de Traces (`v26.1212.62-beta` / `ADR-029` / `ARQ-30`)
- Novos arquivos dedicados: `runtime/replay-debugger.js` e `automate-studio-timetravel.js`.

## Correção Estrutural `.md` e Modularização `1b` (`v26.1212.63-beta`..`v26.1212.64-beta` / `ADR-030` + `ADR-031`)
- Novos módulos isolados: `automate-studio-arvore.js` (`JusGovStudioArvore`) e `automate-studio-paineis.js` (`JusGovStudioPaineis`).

## Auditoria Profunda de Quebras de Parser (`v26.1212.65-beta` / `ADR-032` / `ARQ-52`)
- Novo módulo: `compiler/auditor-parser-profundo.js` (`JusGovMarcaAuditorParserProfundo`).

## Pipeline Unificado, Autômatos e Runtime Mestre-Escravo (`v26.1212.68-beta` / `ADR-035` / `ARQ-55`)
- Novos módulos: `compiler/pipeline-linguagem.js`, `runtime/coordenador-paralelo-mestre-escravo.js` e `automate-studio-pipeline.js`.

## Arquitetura Consolidada Sem Bytecode e Sem Wasm (`v26.1212.88-beta` / `ROOT-00 [Prioridade -99]` / `ROOT-22` / `ROOT-23` / `ADR-054` / `ADR-055`)
- **Prioridade `-99` (Políticas Google / CWS MV3):** zero `eval`, zero `new Function`, zero `sandbox` + `'unsafe-eval'`, zero `Blob` executável e zero código obsoleto.
- **Compilador & Contratos (`compiler/`):** `lexer.js`, `ast.js`, `parser.js`, `semantico.js`, `tipos.js`, `normalizador-sintaxe.js` (16 dialetos), `frontend-powerfx.js` (Power Fx `:=`), `definicao-linguagem-marca.json`, `intermediador-linguagem.js`, `ir-ast-normalizada.js` (Nível 1 AST + Nível 2 IR Tipada Simplificada + análise `isPureSync`), `otimizador.js` (AOT direto na AST), `transpilador-ast-js.js` (ES2022 `.mjs` + `compilarSubarvorePuraV8()` CWS-safe), `contratos-wit-webidl.json` (Nível 4), `analisador-cfg-ssa.js` (opcional *Safe-Delete*), `auditor-parser-profundo.js`, `pipeline-linguagem.js` (12 Auto-Testes).
- **Runtime & Sincronização (`runtime/`):** `interpretador-ast.js` (Modo 1 Totalmente Interpretado + Modo 2 Híbrido *Tiered Execution* com *Bailout*), `ponte-wit-webidl.js`, `signals-reativos.js` (Push-Pull *glitch-free* + `batch()` + *Event Sourcing*), `sincronizacao-web.js` (v2.0, suite `sync.*` + `netWait`/`routeWait`/`inViewport`), `observador-rede-rota-main.js` (sensor leve `world: 'MAIN'` para `fetch`/`XHR` + `Navigation API`/`pushState`), `orquestrador-isolates.js` (`hotSwapAst` + *Lifecycle Hooks* + *Gas*), `coordenador-paralelo-mestre-escravo.js`, `observador-objetos-reativo.js`, `web-dom-moderno.js`, `self-healing-locators.js`, `automatos-statechart.js`, `replay-debugger.js`, `observabilidade-otel.js`, `nucleo-failback-ci.js`, `paradigmas-reativo-funcional.js`.
- **Mapa Safe-Delete (`ROOT-22`):** `src/lib/lib-registro-modulos.js` (`JusGovRegistroModulos`). Documentação mestre em `docs/20_ARQUITETURA_COMPILADOR_VM_RUNTIME_WEB.md` (`TB-20`).

## Regra Permanente de Equalização de Níveis (`ROOT-28` / `ADR-101`)
- A qualquer alteração neste módulo ou nas suas interfaces (`sidepanel`, `popup`, `offscreen`, `background`), a IA de desenvolvimento deve obrigatoriamente auditar e reportar a matriz de discrepâncias entre todos os níveis (Lexer, Parser, AST, Semântico, Tipos, Otimizador, IR Normalizada, CFG/SSA/CallGraph, Transpilador Sync/Async/JS, Interpretador AST, Ponte WIT, Motor Declarativo, Offscreen, IPC, Barramento Observer e UI de exibição/controle), ignorando `.md`/`.json`, equalizando todos pelo nível mais alto e repetindo testes e correções até atingir zero discrepâncias.
- **IPC Bidirecional Zero-Mortos (`ROOT-28`), Sigilos Canônicos `<símbolo>_<UID>` (`ROOT-29`, constantes `&_`) & UID-First + Tabelas Auto-Ajustáveis (`ROOT-30`) (`ADR-102`):** Verificar sempre `0` IPCs órfãos e `0` handlers mortos; usar sigilos canônicos (`$_`, `$__`, `&_`, `$$_`, `@_`, `#_`, `%_`, `@@_`, `##_`, `()`) sem `Obj_`/`Win_`/`Var_`/`Evt_`; exibir sempre o **UID** (`main()`, `movimentarMenuEncaminhar()`) com comentário no tooltip e tabelas auto-ajustáveis.
