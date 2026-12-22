<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/MODULO.md
- Hash: f0079d754c6196fb30830c110ee419e2
- Sign: 700e24ef706d6b7f08d4633574dc7a5e3da496bd2190cf620b80a05991911ef0
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-automate

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor declarativo de automacao por contextos (Linguagem Marca .marca/.md/.json), Studio IDE, eventos reativos e pacotes sequenciais.

## Inventario Real de Arquivos (76)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `ajuda.html` | 105 | Automacao Universal (Marca) |
| `automate-barra-status.js` | 4080 | Automação de Tarefas (Beta) |

| `automate-contextos.js` | 759 | AutomateContextos (self.JusGovAutomateContextos) extends BaseModulo |
| `automate-dialogos.css` | 96 | Folha de estilos externa dos diálogos declarativos nativos (Shadow DOM) |
| `automate-dialogos.js` | 752 | Renderizar nativamente os dialogos declarativos interativos (`DialogoCFG`, |
| `automate-espera.js` | 992 | Executar algoritmos declarativos de espera de objetos (aguardar elemento aparecer, |
| `automate-fluxo-movimentos.js` | 176 | JusGovAutomateFluxoMovimentos (UMD/IIFE) |
| `automate-fluxo-tarefas.js` | 184 | AutomateFluxoTarefas (self.JusGovAutomateFluxoTarefas) extends BaseModulo |
| `../mod-kernel/kernel-supervisor.js` | 660 | JusGovKernelSupervisor / JusGovAutomateSupervisor (Supervisor Unificado SW/Offscreen) |
| `../mod-kernel/kernel-inspetor-vars-ui.js` | 336 | JusGovKernelInspetorVarsUi (UMD/IIFE) |
| `../mod-kernel/kernel-monitor-painel-ui.js` | 475 | JusGovAutomateMonitorPainelUi (UMD/IIFE) |
| `automate-motor-fluxo.js` | 6957 | Manter o estado de variaveis da automacao, interpretar passos declarativos JSON |
| `automate-parser-md.js` | 3881 | Compilar pacotes Literate RPA em Markdown Estruturado (.md) com pseudolinguagem legivel |
| `automate-studio-arvore.js` | 1236 | JusGovStudioArvore (window.JusGovStudioArvore) |
| `automate-studio-catalogo.json` | 1687 | Automação de Tarefas (Beta) |
| `automate-studio-intellisense.js` | 1914 | JusGovAutomateStudioIntellisense (window.JusGovAutomateStudioIntellisense) |
| `automate-studio-modais.js` | 693 | JusGovStudioModais (window.JusGovStudioModais) |
| `automate-studio-paineis.js` | 1590 | JusGovStudioPaineis (window.JusGovStudioPaineis) |
| `automate-studio-pipeline.js` | 1595 | JusGovStudioPipeline (window.JusGovStudioPipeline) |
| `automate-studio-timetravel.js` | 669 | JusGovStudioTimeTravel (window.JusGovStudioTimeTravel) |
| `automate-studio-visual.js` | 2031 | JusGovOptionsAutomateVisual (window.JusGovOptionsAutomateVisual) |
| `automate-studio.css` | 422 | Folha de estilos externa dedicada do Studio de Automação por Contextos |
| `automate-studio.html` | 109 | Studio Dedicado de Automação por Contextos (Aba Ampliada |
| `automate-studio.js` | 15554 | Studio Integrado de Automacao v4 - combina Arvore |

| `mod-automate.js` | 3669 | Orquestrar o Modulo de Automacao PJe de forma 100% isolada e desacoplada, |
| `opcoes.html` | 119 | Fragmento de Opções do módulo Automação de Tarefas (Canal Beta) |
| `popup.html` | 52 | Fragmento do Minipopup do módulo Automação de Tarefas |
| `compiler/adaptador-estree.js` | 671 | JusGovMarcaAdaptadorEstree (self.JusGovMarcaAdaptadorEstree) |
| `compiler/analisador-cfg-ssa.js` | 604 | JusGovMarcaAnalisadorCfgSsa (UMD/IIFE) |
| `compiler/ast-visual-adapter.js` | 404 | JusGovAstVisualAdapter (self.JusGovAstVisualAdapter) extends BaseModulo - Adaptador AST <-> Fluxograma (ADR-181) |
| `compiler/ast.js` | 371 | Camada 1 do Compilador Marca - Fábricas canônicas de nós |
| `compiler/auditor-parser-profundo.js` | 927 | JusGovMarcaAuditorParserProfundo (self.JusGovMarcaAuditorParserProfundo) |
| `compiler/avaliador-jsts.js` | 960 | JusGovJsTsAvaliador (UMD/IIFE) |
| `compiler/catalogo-funcoes-pipe.json` | 18482 | Automação Web (Catálogo SSOT Bilíngue de Funções Pipe - 90 Categorias) |
| `compiler/contratos-wit-webidl.json` | 1780 | Automação de Tarefas (Beta) |
| `compiler/catalogo-ssot.json` | 7794 | Automação de Tarefas (Beta) |
| `compiler/diff-patcher.js` | 274 | JusGovMarcaDiffPatcher (UMD/IIFE) |
| `compiler/ffi-bindings.js` | 453 | JusGovMarcaFfiBindings (UMD/IIFE) |
| `compiler/intermediador-linguagem.js` | 447 | JusGovMarcaIntermediadorLinguagem (self.JusGovMarcaIntermediadorLinguagem / self.JusGovAutomateLanguageBridge) |
| `compiler/ir-ast-normalizada.js` | 540 | JusGovMarcaIrAstNormalizada (self.JusGovMarcaIrAstNormalizada) |
| `compiler/lexer.js` | 644 | JusGovMarcaLexer (UMD/IIFE) |
| `compiler/linker-loader.js` | 296 | JusGovMarcaLinkerLoader (UMD/IIFE) |
| `compiler/normalizador-sintaxe.js` | 642 | JusGovMarcaNormalizadorSintaxe (UMD/IIFE) |
| `compiler/otimizador.js` | 879 | JusGovMarcaOtimizador (UMD/IIFE) |
| `compiler/parser-js-estree.js` | 1046 | JusGovMarcaParserJsEstree (self.JusGovMarcaParserJsEstree) |
| `compiler/parser-pascal-canonico.js` | 638 | JusGovMarcaParserPascal (self.JusGovMarcaParserPascal) |
| `compiler/parser.js` | 1072 | JusGovMarcaParser (UMD/IIFE) |
| `compiler/pipeline-linguagem.js` | 2974 | JusGovMarcaPipeline (self.JusGovMarcaPipeline + self.JusGovAutomatePipelineApi) |
| `compiler/semantico.js` | 874 | JusGovMarcaSemantico (UMD/IIFE) |
| `compiler/tipos.js` | 320 | JusGovMarcaTipos (UMD/IIFE) |
| `compiler/transpilador-ast-js.js` | 1208 | JusGovMarcaTranspiladorJs (self.JusGovMarcaTranspiladorJs) |
| `runtime/automatos-statechart.js` | 380 | JusGovMarcaStatechart (UMD/IIFE) |
| `runtime/browser-hal-driver.js` | 978 | BrowserHalDriver (self.JusGovBrowserHalDriver) - Camada HAL Clean-Room MV3 (ADR-172) |
| `runtime/barramento-protocolo.js` | 624 | Protocolo Unificado (`CMD` / `RES` / `EVENT`), Barramento Central |
| `runtime/coordenador-paralelo-mestre-escravo.js` | 600 | JusGovCoordenadorMestreEscravo (self.JusGovCoordenadorMestreEscravo) |
| `runtime/interpretador-ast.js` | 3344 | JusGovMarcaInterpretadorAst (self.JusGovMarcaInterpretadorAst) |
| `runtime/nucleo-failback-ci.js` | 352 | JusGovAutomateResiliencia (UMD/IIFE) |
| `runtime/observabilidade-otel.js` | 413 | JusGovAutomateObservabilidade (UMD/IIFE) |
| `runtime/observador-objetos-reativo.js` | 582 | JusGovObservadorObjetosReativo (UMD/IIFE) |
| `runtime/observador-rede-rota-main.js` | 376 | Sensor leve, passivo e ESTRITAMENTE UNIDIRECIONAL (MAIN -> ISOLATED) |
| `runtime/orquestrador-isolates.js` | 533 | JusGovMarcaOrquestradorIsolates (self.JusGovMarcaOrquestradorIsolates + self.JusGovAutomateHypervisor) |
| `runtime/paradigmas-reativo-funcional.js` | 264 | JusGovMarcaParadigmas (UMD/IIFE) |
| `runtime/pipe-engine-async.js` | 1355 | JusGovMarcaPipeAsync (self.JusGovMarcaPipeAsync) |
| `runtime/pipe-engine.js` | 2299 | JusGovMarcaPipeEngine (self.JusGovMarcaPipeEngine) |
| `runtime/pipe-mv3-bridge.js` | 763 | JusGovMarcaPipeMv3Bridge (self.JusGovMarcaPipeMv3Bridge) |
| `runtime/ponte-wit-webidl.js` | 808 | JusGovMarcaPonteWitWebIdl (self.JusGovMarcaPonteWitWebIdl) |
| `runtime/replay-debugger.js` | 684 | JusGovAutomateReplayDebugger (self.JusGovAutomateReplayDebugger) |
| `runtime/self-healing-locators.js` | 298 | JusGovAutomateSelfHealing (UMD/IIFE) |
| `runtime/signals-reativos.js` | 370 | GerenciadorSignalsReativos (self.JusGovMarcaSignalsReativos) |
| `runtime/sincronizacao-web.js` | 708 | JusGovAutomateSincronizacao (self.JusGovAutomateSincronizacao / self.JusGovMarcaSincronizacao) extends BaseMod |
| `runtime/stdlib-crypto-ambiente.js` | 1382 | JusGovMarcaStdlibCryptoAmbiente (self.JusGovMarcaStdlibCryptoAmbiente) |
| `runtime/web-dom-moderno.js` | 786 | JusGovWebDomModerno (UMD/IIFE) |
| `runtime/web-resilient-engine.js` | 619 | Motor genérico e agnóstico de domínio (`ROOT-21`) para resiliência e unicidade Web: |
## Evolução Recente (`v26.1212.38` a `v26.1212.40`)
- **Isolamento de Guias Filhas & Multicontexto:** correção de `ehSubtelaFilhaPassiva` em `automate-contextos.js`, supressão de ministatus em janelas filhas em `automate-barra-status.js`/`mod-automate.js`, unicidade Global com promoção de guia filha titular (`AUTOMATE_PROMOVER_TITULAR_GLOBAL`), numeração Local por guia-mãe e encerramento em cascata ao fechar a guia-mãe.
- **Monitoramento Ativas/Dormindo & Adoção Dinâmica:** publicação de `jusgovAutomateCatalogoMonitor`, receptor `AUTOMATE_NOTIFICAR_NAVEGACAO_CONTEXTO` e painel de monitor em `opcoes.html`.
- **Runtime Marca & Studio:** esperas por evento (`aguardarElementos`, `aguardarAberturaJanela`, `aguardarCarregamentoPagina`), escopos `global.`/`ctx.`/`local.`, controle `data: DD/MM/AAAA HH:MM:SS` com stop+cleanup+reload, botão `01 sub` expansível, validação de sintaxe com badge amarelo, abas internas protegidas contra perda de dados, 8 tipos canônicos em variáveis locais e catálogo interativo em PT-BR.

## Próximas Evoluções Arquiteturais (Detalhes em `docs/03_BACKLOG_TAREFAS_E_FEATURES.md` e `ADR-012`)
- Extração do **Monitoramento Global Sempre Ativo** com **Auto-Watchdog próprio** e leitura transferida ao Studio (zero sobrecarga de CPU no runtime).
- Evolução incremental do compilador/runtime para o pipeline formal em 4 camadas: Front-end (Lexer/Parser/AST/Semântica), Abstração/Interoperabilidade (Tipos/FFI/Linker), Cerne Rígido (IR/Bytecode/Otimizador/Gerador) e Runtime/VM (VM, Hot-path MV3-safe, StdLib, Memória/GC, Concorrência/Event Loop e Exceções/Debugging com `stack trace`).
## Princípios Modulares de Multiprocessamento e Controle (`ADR-013`)
- **Módulos independentes e assinantes seletivos (Observer):** `popup.js` consome somente o módulo de resumo/estado do Monitoramento; `automate-barra-status.js` consome apenas o canal da guia-mãe titular; `opcoes.html`/`options.js` consomem o painel administrativo; `automate-studio.js` consome o mesmo módulo de monitoramento somado aos módulos exclusivos de compilação, IR, debug e edição (cancelando assinaturas ao fechar para zero custo de CPU).
- **Multiprocessamento, Mestre-Escravo e Watchdog:** Mestre central no Monitoramento/Service Worker coordenando Escravos/Workers isolados por aba/iframe/subtarefa (afinidade por `tabId`/`frameId`), memória compartilhada protegida por travas (`global.*`/sessões) separada da memória distribuída por mensagens (`ctx.*`/`local.*`), Fork-Join em fluxos paralelos e Watchdog independente baseado em `Liveness` + `Heartbeat/Kick` com recuperação automática.

## Novos Arquivos Implementados em `v26.1212.42`
- `../mod-kernel/kernel-supervisor.js` - Supervisor Unificado (substituiu os 5 legados Observer/Watchdog/WatchdogParalelo/HealthCentral/MonitorGlobal sob ROOT-41).
- `compiler/lexer.js` - Camada 1.1: Análise Léxica (`JusGovMarcaLexer`) com extração de blocos ```` ```marca ```` e coordenadas linha/coluna.
- `compiler/ast.js` - Camada 1.2: Fábricas canônicas de AST imutável (`JusGovMarcaAst`), percorredor e sumarizador.
- `compiler/parser.js` - Camada 1.3: Parser formal por descida recursiva (`JusGovMarcaParser`) com recuperação panic-mode.
- `compiler/semantico.js` - Camada 1.4: Análise Semântica (`JusGovMarcaSemantico`) validando escopos, 8 tipos, bloqueio de `FX`, variáveis DOM somente-leitura, `obj.*`, esperas cegas e código inalcançável.

## Novos Arquivos Implementados em `v26.1212.43` (Camadas 2-4 e Observabilidade)
- `compiler/tipos.js` - Sistema de Tipos canônico com coerção e validação de contrato.
- `compiler/ffi-bindings.js` - Catálogo FFI tipado (StdLib, Browser, IPC e Módulos Irmãos) com medição de latência.
- `compiler/linker-loader.js` - Resolução topológica de dependências, detecção de ciclos e SHA-256 via Web Crypto API.
- `compiler/ir-ast-normalizada.js` - Emissor de Bytecode IR linear com pool de constantes e `sourceMap`.
- `compiler/otimizador.js` - Passes de Constant Folding, remoção de NOPs e fusão de esperas consecutivas.
- `compiler/ir-ast-normalizada.js` - Gerador AOT imutável + disassembly legível para o Studio.
- `runtime/observabilidade-otel.js` - Traces/Spans, SLA/P50/P95, Circuit Breaker, IndexedDB e exportação CSV.
- `runtime/self-healing-locators.js` - Auto-Cura determinística de seletores baseada em ARIA/`data-testid`/semântica.
- `runtime/interpretador-ast.js` - Modo 1 (Totalmente Interpretado) e Modo 2 (Híbrido *Tiered Execution* CWS-Safe) com pausa/step/breakpoints, slots O(1) e *Bailout*.

## Novos Arquivos e Integrações em `v26.1212.44` (`ARQ-29`)
- `runtime/ponte-wit-webidl.js` (`JusGovMarcaPonteWitWebIdl`) - Camada de Ponte rígida `WebIDL`/`WIT` (5 interfaces tipadas sob *Capabilities* O(1) + Cache AOT AST `IndexedDB` + Watchdog/SLA).
- Acoplamento do Self-Healing em `src/lib-seletor/lib-seletor.js`, injeção completa em `src/lib/lib-injecao.js` e seletores de feature flag (`optAutomateModoMotorVm` e `optAutomateAutoCuraAtiva`) em `opcoes.html`/`options.js`.

## Novos Arquivos e Migração em `v26.1212.45` (`ADR-015`)
- `compiler/normalizador-sintaxe.js` (`JusGovMarcaNormalizadorSintaxe`) - Importação multi-dialeto (Pascal, C++, VBScript, Marca, JavaScript OO) e formatador oficial JavaScript OO.
- `runtime/automatos-statechart.js` (`JusGovMarcaStatechart`) - Statecharts/FSM hierárquicos, FSM de protocolo de rede e validador JSON Schema.
- `runtime/paradigmas-reativo-funcional.js` (`JusGovMarcaParadigmas`) - Biblioteca Funcional pura/imutável (`fn.*`) e motor Reativo por Signals/Computed (`signal.*`).
- Migração completa de `pacotes/1.md` e `pacotes/Base.md` e saída padrão do Studio para **JavaScript OO** (` ```javascript `).

## Atualização Visual em `v26.1212.46` (`ARQ-33`)
- `automate-studio-visual.js` (`renderizarPainelStatechartsESignals`) + `automate-studio.js` (`statecharts_signals`): editor visual SVG de Statecharts/FSM com simulador ao vivo e preset de Protocolo de Rede, inspetor ao vivo de Signals (FRP) + feed de telemetria da porta Observer e validador interativo de JSON Schema com cópia em JavaScript OO.

## Novo Módulo e Expansão Web Moderna em `v26.1212.47` (`ADR-016` / `ARQ-34`)
- `runtime/web-dom-moderno.js` (`JusGovWebDomModerno`) - Travessia profunda de Shadow DOM (`>>>`/`::shadow`) e Iframes, CSS moderno (`:has()`/`:is()`/`:where()`/parciais), XPath em ShadowRoot, interação realista (`PointerEvent`/`InputEvent`/`CustomEvent` com `composed: true`), `DOMRect`/sobreposição, `dataset` e `WeakMap`/`WeakSet`.
- Integrado em `lib-seletor.js`, `lib-seletor-extratores.js`, `xpath-regras-inspetor.js`, `automate-espera.js`, `self-healing-locators.js`, `automate-parser-md.js`, `automate-motor-fluxo.js`, `ponte-wit-webidl.js` e `automate-studio.js`.

## Remodelagem Compacta do Studio em `v26.1212.48` (`ADR-017` / `ARQ-36`)
- Cabeçalho unificado (`_renderizarBarraTopoIde`) absorvendo o antigo banner do mapa visual e unificando o controle `● Online` para todos os módulos abaixo (5 badges duplicados removidos).
- Switches cíclicos (`Síntese/Analítico/Detalhado`, `Expandir/Colapsar`, `Horiz/Vert`, `Ativo/Off`, `Auto/Fixo`), hierarquia inicialmente colapsada (visão ampla), tabelas `table-layout: fixed` e integração ao motor `src/lib/lib-ui-autoaprendizado.js`.

## Novos Módulos e Melhorias em `v26.1212.49` (`ADR-018` / `ARQ-38`)
- `compiler/avaliador-jsts.js` - Avaliador seguro (zero `eval`) de JS/TS avançado e blocos `code { ... }`.
- `compiler/diff-patcher.js` - Aplicação nativa de Unified Diff (`@@`) e Diff sintético (`-/+`).
- `compiler/normalizador-sintaxe.js` - Tradutores para JS, TS, Python, C++, Java, C#, VBScript, Pascal e Marca; suporte a `do..while`, parâmetros opcionais/tipados e Merge Parcial padrão.
- `automate-studio.js` - Menu de contexto da instrução compactado (`Inserir instrução` + `↓ Abaixo` / `↑ Acima` à direita, sem inserir IF isolado, `Envolver` e ações utilitárias em linhas compactas na raiz HTML).

## Endurecimento da Base em `v26.1212.50` (`ADR-019` / `ARQ-39`)
- `runtime/nucleo-failback-ci.js` (`JusGovAutomateResiliencia`) - Resolução Case-Insensitive global e orquestrador de cadeias de failbacks prioritários (`P1 → Pn`) com métricas e reporte ao Monitor Global.
- Linguagem e motores 100% case-insensitive com chamadas flexíveis (`CALL func`, `CALL Func ()`, `Func` sem `()`), correção de bugs de escopo/parâmetros em `automate-motor-fluxo.js` e failbacks multi-nível em `host-wasm-ast.js`, `automate-motor-fluxo.js` e `lib-seletor.js`.

## Otimização Reativa e Genérica em `v26.1212.51` (`ADR-020` / `ARQ-40`)
- `runtime/observador-objetos-reativo.js` (`JusGovObservadorObjetosReativo`) - Observadores em 2 níveis (Global Raiz + Direcionado por Nó Encontrado) com auto-refresh de variáveis e zero polling.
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

## Arquitetura Consolidada Sem Bytecode e Sem Wasm (`v26.1218.146-beta` - Onda 1 Lacrada / `ROOT-00 [Prioridade -99]` / `ROOT-22` / `ROOT-23` / `ADR-181` / `ADR-182`)
- **Prioridade `-99` (Políticas Google / CWS MV3 - Chromium 159+):** zero `eval`, zero `new Function`, zero `sandbox` + `'unsafe-eval'`, zero `Blob` executável, zero código remoto (`SEC_IMPORT_REMOTO_PROIBIDO`) e zero código obsoleto (`message_serialization: "structured_clone"`).
- **Compilador & Contratos (`compiler/`):** `lexer.js`, `ast.js`, `ast-visual-adapter.js`, `parser.js` (`signal`/`effect`/`import`/`export`), `semantico.js`, `tipos.js`, `normalizador-sintaxe.js`, `catalogo-ssot.json` (`67` palavras-chave, `30` itens `catalogoAjuda`), `intermediador-linguagem.js`, `ir-ast-normalizada.js`, `otimizador.js`, `contratos-wit-webidl.json` (Nível 4), `analisador-cfg-ssa.js` (opcional *Safe-Delete*), `auditor-parser-profundo.js` e `pipeline-linguagem.js`.
- **Runtime Dual-Plane & Motor Único AST (`runtime/`):** `automate-scheduler.js` (`640 L`, Coordenador Offscreen + `sync.*`), `interpretador-ast.js` (**Motor Único AST** `modo1_interpretado` + `hotSwapUnidade()` + `executarComandoDebug()`), `replay-debugger.js` (`registrarHotSwap()`), `ponte-wit-contexto.js` (`353 L`) + `ponte-wit-webidl.js` (`649 L`, `0` `delegarPasso`), `hal-frame-router-sw.js` (`281 L`), `hal-tab-router-sw.js` (`281 L`), `browser-hal-driver.js`, `browser-hal-acoes.js` (`333 L`), `signals-reativos.js`, `observador-rede-rota-main.js` (`world: 'MAIN'`), `observador-objetos-reativo.js`, `automatos-statechart.js`, `pipe-engine.js`, `pipe-engine-async.js`, `pipe-mv3-bridge.js`, `stdlib-crypto-ambiente.js`, `barramento-protocolo.js`, `self-healing-locators.js`, `web-dom-moderno.js`, `observabilidade-otel.js`, `nucleo-failback-ci.js` e `paradigmas-reativo-funcional.js` *(Corte Tempo 1 concluído na Parte `1.4`; Corte Tempo 2 `-19` arquivos previsto na Parte `2.3`)*.
- **Mapa Safe-Delete (`ROOT-22`):** `src/lib/lib-registro-modulos.js` (`JusGovRegistroModulos`). Documentação mestre em `docs/20_ARQUITETURA_COMPILADOR_VM_RUNTIME_WEB.md` (`TB-20`).

## Regra Permanente de Equalização de Níveis (`ROOT-28` / `ADR-101` / `ADR-181`)
- A qualquer alteração neste módulo ou nas suas interfaces (`sidepanel`, `popup`, `offscreen`, `background`), a IA de desenvolvimento deve obrigatoriamente auditar e reportar a matriz de discrepâncias entre todos os níveis (Lexer, Parser, AST / `ast-visual-adapter`, Semântico, Tipos, Otimizador, IR Normalizada, Motor Único AST, Ponte WIT, Coordenador Offscreen, Roteadores HAL SW, Agente Local, IPC, Barramento Observer e UI de exibição/controle), equalizando todos pelo nível mais alto e repetindo testes e correções até atingir zero discrepâncias.
- **IPC Bidirecional Zero-Mortos (`ROOT-28`), Sigilos Canônicos `<símbolo>_<UID>` (`ROOT-29`, constantes `&_`) & UID-First + Tabelas Auto-Ajustáveis (`ROOT-30`) (`ADR-102`):** Verificar sempre `0` IPCs órfãos e `0` handlers mortos; usar sigilos canônicos (`$_`, `$__`, `&_`, `$$_`, `@_`, `#_`, `%_`, `@@_`, `##_`, `()`) sem `Obj_`/`Win_`/`Var_`/`Evt_`; exibir sempre o **UID** (`main()`, `movimentarMenuEncaminhar()`) com comentário no tooltip e tabelas auto-ajustáveis.

### Novos Módulos Runtime (ARQ-142 / ADR-181 - Parte 1.2 / v26.1214.120-beta)
- `src/mod-automate/runtime/browser-hal-acoes.js` (`JusGovBrowserHalAcoes` / `JusGovInstanciaBrowserHalAcoes`, `<= 500` L): ações realistas (`37/37` `web.*` + `waitForElements`/`waitForPageLoad`, `ENG-11` `execCommand`, `sync.domStable(alvo|silencioMs)`, `sync.inViewport`, `dom.waitVisible`, `dom.meta*`/`markSeen`/`isSeen`) com esperas nativas sem polling.
- `src/mod-automate/runtime/hal-frame-router-sw.js` (`JusGovHalFrameRouterSw`, `<= 350` L): roteador cross-origin isolado no Service Worker (Safe-Delete `ROOT-22`) para `HAL_EXEC_FRAME`, `HAL_DIALOG_EXEC`, `HAL_TAB_*` e `HAL_RECT_GLOBAL_CROSS_ORIGIN`, tradução recursiva `h@tab:frame:h_N`, ausência multi-frame em `notExists`/`waitGone` e `watchersPorChave` em `storage.session`.
- `src/mod-automate/runtime/ponte-wit-contexto.js` (`JusGovPonteWitContexto`, `<= 350` L): contexto ativo (`repositorioObjetos`, `matrizes`, `telasDialogo`, `variaveisVinculadasDom`, `subtelas`), interpolação `$_`/`$__`, tabelas `table.*`/`##_*` com `{ operator, map }` e `namedArgs` + `definirVariavelAtiva()`, diálogos canônicos de `1.md` (preservando `buttons` string `Rotulo:Valor|...` em `select`) e regra anti-`chrome-extension:`.
### Novos Módulos Runtime (ARQ-142 / ADR-181 - Parte 1.3a / v26.1217.123-beta)
- src/mod-automate/runtime/automate-scheduler.js (JusGovAutomateScheduler): coordenador único de execução AST no Offscreen, Scheduler (sequencial, ignorar, cancelar_anterior, paralelo), AbortController + DisposableStack, fire-and-ack, lease de sobrevida, resolverSubrotina, moduleLoader local (ROOT-00), ponte storage/alarms (<= 1024B) e 13 primitivas sync.*.
- src/mod-automate/runtime/hal-tab-router-sw.js (JusGovHalTabRouterSw): roteador exclusivo de abas/janelas no Service Worker para HAL_TAB_EXEC (38/38 operações `tab.*`/`window.*`/`waitForWindow`).
- Parte `1.5` + Estabilização Base + Lacre Rígido Onda 1 (`v26.1218.146-beta` / `ADR-182`): `hotSwapUnidade()` ativo no loop `Bloco` + `executarComandoDebug()` em `interpretador-ast.js`, `registrarHotSwap()` em `replay-debugger.js`, `aoEventoDebug` + diálogo/constantes/variáveis em `automate-scheduler.js`, fallback Dual-Plane da barra em `mod-automate.js`/`automate-barra-status.js`, `dom.inspectObject` via `HAL_EXEC_FRAME`, `chrome.sidePanel.getLayout()` e round-trip `codigoFonteMarca -> AST -> Visual`.
- Parte `2.1` Lacrada (`v26.1218.148-beta` / `ADR-185`): criado `src/mod-automate/runtime/ui-injector.js` (`491 L`, `JusGovUiInjector`, `ui.mount` SPA, `ui.enhanceEach` `WeakSet`, `ui.popover` CSS Anchor/Popover/Invoker Commands, `moveBefore`), `HAL_CSS_INSERT`/`HAL_CSS_REMOVE` (`origin: 'USER'`), `dom.*` classes/estilos/moveBefore, blocos `css` no `.md` com herança e Agente Local `6 -> 7`.
- Parte `2.2` Core (`v26.1218.149-beta` / `ADR-187`): criado `src/mod-automate/runtime/storage-db-bridge.js` (`520 L`, `db.*` IDB+gzip, `file.opfs*`, `prefs.*`, tabelas `- persistente: true`, `Temporal.PlainDate`, `Math.sumPrecise`, `fuzzyMatch`, `publicSuffix`), `HAL_FILE_DOWNLOAD`/`HAL_MENU_*`/`JUSGOV_SCHED_*` em `background.js` e `ui.registerHotkey` em `mod-automate.js`.
- Parte `2.3` Etapa 1 (`v26.1218.150-beta` / `ADR-188`): criado `src/mod-automate/../mod-kernel/kernel-supervisor.js` (`335 L`, passivo + fachadas `ENG-14`), limpeza de `caminhosScripts` no SW (`9 -> 1`) e `offscreen.js` (`7 -> 1`) e migração de `mapaVarsFuncaoAst` para o próprio parser/avaliador AST.
- Parte `3.1` Lacrada (`v26.1218.151-beta` / `ADR-189`): criado `src/mod-automate/compiler/gerador-spec-ia.js` (`333 L`), migrados handlers SW para `hal-frame-router-sw.js` (`422 L`), removido `automate-barra-status.js` do SW e enxugado para `1521 L` (`-2.582 L`).
