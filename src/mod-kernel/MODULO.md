<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Core
- Origem: src/mod-kernel/MODULO.md
- Hash: 63e075ce65a5c6d3f5b14d2690b8933b
- Sign: 9f8cb1c2a3bbad38f7d99dd06354d396ab9adb7050065b7289ed26d9a9e86527
- ============================================================================ -->

<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Core
- Origem: src/mod-kernel/MODULO.md
- ============================================================================ -->

# MÓDULO: Núcleo do Sistema, Resiliência, Comunicação & Memória (`src/mod-kernel/`)

- **Autor:** smarca@gmail.com | **ADR:** `ADR-250`..`ADR-275` | **Status:** Ativo, Independente e `LACRADO_SOMENTE_LEITURA`
- **Responsabilidade:** Prover infraestrutura compartilhada de resiliência (Supervisor Unificado SW/Offscreen, Tríade Health + Watchdog + Comunicação), barramento Pub/Sub, Monitoramento, Gestão de Memória (`kernel-memoria.js`), Storage Sync, Contexto de Abas, Scheduler, Permissões, Diagnóstico, Ponte UI Passiva, Clones CAS, Runtime Manager, Boot Prioritário e interfaces reutilizáveis para toda a extensão.

## Inventário Real de Arquivos (`20` arquivos: `18` JS `<= 557 L` + `2` HTML)
- `mod-kernel.js` (`JusGovModuloKernel`) - Controlador raiz e ponte cross-contexto universal.
- `kernel-boot.js` (`JusGovKernelBoot`) - Único ponto de entrada prioritário (`Prioridade 0`) no Service Worker com `obterStatusBoot()`.
- `kernel-supervisor.js` (`JusGovKernelSupervisor` / `JusGovAutomateSupervisor`) - Supervisor unificado passivo no Service Worker e Offscreen (protocolo `JUSGOV_OBSERVER::`, incidentes, aborts, circuitos, processos, SLA/P50/P95 e roteamento com ACK).
- `kernel-supervisor-fachadas.js` (`JusGovHealthCentral`, `JusGovWatchdogParalelo`, `JusGovAutomateWatchdog`, `JusGovAutomateBarramentoObserver`, `JusGovAutomateMonitorGlobal` e aliases `JusGovKernel*`) - Fachadas públicas passivas com isolamento de clones (`registrarSingleton: false`), substituindo definitivamente os 5 arquivos legados removidos sob `ROOT-41`.
- `kernel-memoria.js` (`JusGovKernelMemoria`) - Monitoramento de heap/buffers e poda segura de caches.
- `kernel-storage-sync.js` (`JusGovKernelStorageSync`) - Camada fina sobre `chrome.storage` + `onChanged` (cache O(1), guarda 8 KB, coalescência e proteção contra sobrescrita em gravação imediata).
- `kernel-contexto-abas.js` (`JusGovKernelContextoAbas`) - Registro vivo O(1) sobre `chrome.tabs` nativo com classificação por URL e hostname.
- `kernel-scheduler.js` (`JusGovKernelScheduler`) - Orquestrador event-driven sobre `chrome.alarms` nativo (coalescência + backoff exponencial).
- `kernel-permissoes.js` (`JusGovKernelPermissoes`) - Cache passivo de `chrome.permissions` + rate-limiter com `janelaMs` individual por chave.
- `kernel-diagnostico.js` (`JusGovKernelDiagnostico`) - Agregação sob demanda (0 RAM em repouso), anonimização segura e exportação `.json`.
- `kernel-ui-bridge.js` (`JusGovKernelUiBridgeHost` + `JusGovKernelUiBridgeClient`) - Ponte UI genérica 100% passiva on-demand com cache isolado por `uiId` e Web Crypto UUID.
- `kernel-resiliencia-clone.js` (`JusGovKernelResilienciaClone`) - Execução paralela não-travante em clones efêmeros (`structuredClone()`, `AbortController`, CAS anti-ABA protegido durante poda e rollback automático).
- `kernel-event-bus.js` (`JusGovKernelEventBus`) - Barramento Pub/Sub O(1) com wildcards (`prefixo:*`, `*`), `assinarUmaVez()`, replay e anti-reentrância `<= 4`.
- `kernel-runtime-manager.js` (`JusGovKernelRuntimeManager`) - Orquestrador universal de módulos/runtimes (singletons e paralelos com poda prévia de instâncias mortas, cleanup em falha de inicialização e cancelamento in-flight).
- `kernel-inspetor-vars-ui.js` (`JusGovKernelInspetorVarsUi`) - Renderizador dedicado do Inspetor de Variáveis (modos plano e agrupado) com sigilos canônicos `ROOT-29` (`@_`, `$$_`, `&_`, `$__`, `$_`).
- `kernel-monitor-painel-ui.js` (`JusGovKernelMonitorPainelUi` / `JusGovAutomateMonitorPainelUi`) - Renderizador compartilhado do corpo do Monitor de Automação.
- `kernel-painel-trafego-ui.js` (`JusGovKernelPainelTrafegoUi`) - Submódulo reutilizável de Tráfego Online (5 filtros) e Falhas & Avisos com rótulos amigáveis (`ROOT-33`).
- `kernel-painel-triade-ui.js` (`JusGovKernelPainelTriadeUi`) - Interface reutilizável completa (`renderizarPainel`) 100% passiva via Ponte UI (`ROOT-33`).
- `opcoes.html` - Fragmento HTML plug-and-play da última aba (`5. Núcleo`) em `options.html`.
- `popup.html` - Fragmento HTML sob demanda para o drawer de Módulos do Sistema no Minipopup.

## Status de Lacre (`ADR-254` / `ADR-275`)
- **Estado:** `LACRADO_SOMENTE_LEITURA` (`v26.1221.243-beta` - `20` arquivos (`18` JS `<= 557 L` + `2` HTML) - `131/131` testes de Kernel aprovados contra código real de produção SW (`184` testes declarados) - `5` arquivos legados removidos (`-4.223 L` `ROOT-41`) - `0` `setInterval` - `0` sinks MV3 - `0` IPCs mortos). Consumir exclusivamente via contratos caixa-preta.

## Documentação Caixa-Preta Completa
- Consulte [`docs/23_MANUAL_CAIXA_PRETA_MOD_KERNEL.md`](../../docs/23_MANUAL_CAIXA_PRETA_MOD_KERNEL.md) para contratos detalhados, exemplos prontos e protocolo de associação dinâmica.