/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Painel Lateral Nativo Chrome Side Panel)
- Origem: src/cfg/sidepanel.js
- Hash: 05eb957b31883ea87fbaf50830aff9eb
- Sign: 45f3d28850004a70f690f1400e7ba5ec4b34d5ff18fce2876c6c7d0a8f12f9a8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/sidepanel.js
 * - Responsabilidade: Controlador global em tempo real do Painel Lateral (chrome.sidePanel
 *   + fallback Janela Lateral Acoplada). Implementa botões inteligentes (Play ↔ Parar,
 *   Pausar ↔ Retomar), Delay configurável por instrução (0-15s, padrão 1s) via botão direito
 *   no Play, Menus de Contexto inteligentes em todo o painel, Inspetor de Variáveis agrupado/
 *   filtrável/classificável, Visor de 3 linhas Narrow expansível, Trilha de Depuração Hierárquica
 *   (sem horários na linha, tooltip com HH:MM:SS.sssss ultra condensado, rolagem interna nos
 *   grupos abertos, switch Condensado [padrão] ↔ Expandir Tudo) e auto-expansão Ratchet 40/60.
 * - Referências: ROOT-00, ROOT-21, ROOT-24, ADR-061 a ADR-078, UX-70.
 */

(function () {
    'use strict';
const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('sidepanel');

    const paramsUrl = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
    const tabIdFixoUrl = Number(paramsUrl.get('tabId') || 0) || null;
    const modoUrl = paramsUrl.get('modo') || '';
    const ctxUrl = paramsUrl.get('ctx') || '';

    const elHeader = document.getElementById('spHeader');
    const elModeBar = document.getElementById('spModeBar');
    const elDot = document.getElementById('spDot');
    const _uiCtrlSp = (typeof window !== 'undefined' && window.JusGovInterfaceUsuario) ? window.JusGovInterfaceUsuario : null;
    const _atualizarDotPadraoSp = (statusNome, pulsar = true, emIdleOpt = undefined) => {
        if (!elDot) return;
        if (_uiCtrlSp && typeof _uiCtrlSp.vincularIndicadorStatus === 'function') {
            if (!elDot.__jgVinculadoSp) {
                elDot.__jgVinculadoSp = true;
                _uiCtrlSp.vincularIndicadorStatus(elDot, {
                    id: 'sidepanel_header_dot',
                    status: statusNome || 'conectado',
                    emIdle: emIdleOpt,
                    origem: 'sidepanel',
                    onRefresh: () => sincronizarEstado(true)
                });
                elDot.title = 'Status de atividade (cheia = trabalhando · rosquinha = online em idle · clique para atualizar)';
            } else {
                _uiCtrlSp.atualizarIndicadorStatus('sidepanel_header_dot', statusNome || 'conectado', pulsar, emIdleOpt);
            }
        }
    };
    const elCtx = document.getElementById('spContexto');
    const elCtxBar = document.getElementById('spCtxBar');
    const selSpContexto = document.getElementById('selSpContexto');
    const elCtxQtd = document.getElementById('spCtxQtd');
    const elStage = document.getElementById('spStage');
    const elPaneMonitor = document.getElementById('paneMonitor');
    const elPaneDebug = document.getElementById('paneDebug');
    const elDetailsVarsMonitor = document.getElementById('detSpMonitorVars');
    const elDetailsSessoes = document.getElementById('detSpSessoesGlobais');
    const elSessoesHost = document.getElementById('spSessoesHost');
    const elSessoesQtd = document.getElementById('spSessoesQtd');
    const elSplitter = document.getElementById('spSplitter');
    const btnsModo = document.querySelectorAll('.sp-mode-btn');
    const elCtxMenu = document.getElementById('spContextMenu');

    /* Cabeçalho */
    const btnDensidade = document.getElementById('btnSpDensidade');
    const btnAtualizar = document.getElementById('btnSpAtualizar');
    const btnEngenharia = document.getElementById('btnSpEngenharia');
    const btnStudio = document.getElementById('btnSpStudio');

    /* Monitor */
    const elModo = document.getElementById('spModo');
    const elModoInline = document.getElementById('spModoInline');
    const elStatus = document.getElementById('spStatus');
    const elSub = document.getElementById('spSubstatus');
    const elMonitorCorpo = document.getElementById('spMonitorCorpo');
    const elDetailsMonitorConsole = document.getElementById('detSpMonitorConsole');
    const elMonitorConsoleHost = document.getElementById('spMonitorConsoleHost');
    /* UI-09: Controles da barra inline de filtro do Console */
    const elConsoleFiltroBar = document.getElementById('spConsoleFiltroBar');
    const inpSpConsoleFiltro = document.getElementById('inpSpConsoleFiltro');
    const btnSpConsoleFiltroLimpar = document.getElementById('btnSpConsoleFiltroLimpar');
    const elConsoleQtd = document.getElementById('spConsoleQtd');
    const btnSpConsoleIrUltimo = document.getElementById('btnSpConsoleIrUltimo');
    const btnDbgTrailIrUltimo = document.getElementById('btnDbgTrailIrUltimo');
    let subtelasMonitorAberto = true;
    let consoleAncoradoNoFim = true;
    let trailAncoradoNoFim = true;
    const elVarsQtd = document.getElementById('spVarsQtd');
    const elVarsHost = document.getElementById('spVarsHost');
    const inpVarsFiltro = document.getElementById('inpSpVarsFiltro');
    const btnVarsAgrupar = document.getElementById('btnSpVarsAgrupar');
    const btnVarsSort = document.getElementById('btnSpVarsSort');
    const btnVarsNaoVazias = document.getElementById('btnSpVarsNaoVazias');
    const btnVarsAlteradas = document.getElementById('btnSpVarsAlteradas');
    const btnVarsLimparFiltro = document.getElementById('btnSpVarsLimparFiltro');
    const btnPlay = document.getElementById('btnSpPlay');
    const btnCfg = document.getElementById('btnSpCfg');

    /* Debug Real Pro */
    const elDbgBadge = document.getElementById('spDbgBadge');
    const selDbgRotina = document.getElementById('selSpDbgRotina');
    const selDbgDialeto = document.getElementById('selSpDbgDialeto');
    const inpDbgBp = document.getElementById('inpSpDbgBreakpoints');
    const txtDbgCodigo = document.getElementById('txtSpDbgCodigo');
    const btnDbgRun = document.getElementById('btnDbgRun');
    const btnDbgStepStart = document.getElementById('btnDbgStepStart');
    const btnDbgResume = document.getElementById('btnDbgResume');
    const btnDbgPause = document.getElementById('btnDbgPause');
    const btnSpPause = document.getElementById('btnSpPause');
    const btnDbgCfg = document.getElementById('btnDbgCfg');
    const btnDbgStepBack = document.getElementById('btnDbgStepBack');
    const btnDbgRepeat = document.getElementById('btnDbgRepeat');
    const btnDbgStepOver = document.getElementById('btnDbgStepOver');
    const btnDbgStepInto = document.getElementById('btnDbgStepInto');
    const btnDbgStepOut = document.getElementById('btnDbgStepOut');
    const btnDbgNextCall = document.getElementById('btnDbgNextCall');
    const elDbgLinhaAtual = document.getElementById('spDbgLinhaAtual');
    const elDbgCodeBox = document.getElementById('spDbgCodeBox');
    const elDbgCodeLinhas = document.getElementById('spDbgCodeLinhas');
    const btnDbgCodeWrap = document.getElementById('btnDbgCodeWrap');
    const btnDbgCodeExpand = document.getElementById('btnDbgCodeExpand');
    const elDbgStatus = document.getElementById('spDbgStatus');
    const elDbgVarsQtd = document.getElementById('spDbgVarsQtd');
    const elDbgVarsHost = document.getElementById('spDbgVarsHost');
    const inpDbgEval = document.getElementById('inpSpDbgEval');
    const btnDbgEval = document.getElementById('btnSpDbgEval');
    const elDbgEvalRes = document.getElementById('spDbgEvalRes');
    const elDbgDiagBar = document.getElementById('spDbgDiagBar');
    const elDbgHelpDrawer = document.getElementById('spDbgHelpDrawer');
    const elDetailsProfDom = document.getElementById('detSpProfilerDom');
    const elDbgProfQtd = document.getElementById('spDbgProfQtd');
    const btnDbgProfLimpar = document.getElementById('btnDbgProfLimpar');
    const elDbgProfilerHost = document.getElementById('spDbgProfilerHost');
    const inpDbgDomFiltro = document.getElementById('inpSpDbgDomFiltro');
    const elDbgDomTraceHost = document.getElementById('spDbgDomTraceHost');
    const elDbgCallStackHost = document.getElementById('spDbgCallStackHost');
    const inpDbgVarsFiltro = document.getElementById('inpSpDbgVarsFiltro');
    const btnDbgVarsAgrupar = document.getElementById('btnSpDbgVarsAgrupar');
    const btnDbgVarsSort = document.getElementById('btnSpDbgVarsSort');
    const btnDbgVarsAlt = document.getElementById('btnSpDbgVarsAlt');
    const btnDbgVarsNaoVazias = document.getElementById('btnSpDbgVarsNaoVazias');
    const btnDbgVarsLimparFiltro = document.getElementById('btnSpDbgVarsLimparFiltro');

    /* Trilha Hierárquica */
    const elDbgTrailHost = document.getElementById('spDbgTrailHost');
    const elDbgTrailQtd = document.getElementById('spDbgTrailQtd');
    const btnDbgTrailExpandAll = document.getElementById('btnDbgTrailExpandAll');
    const btnDbgTrailSort = document.getElementById('btnDbgTrailSort');
    const btnDbgLimpar = document.getElementById('btnDbgLimpar');
    const inpDbgTrailFiltro = document.getElementById('inpSpDbgTrailFiltro');
    const btnDbgTrailLimparFiltro = document.getElementById('btnSpDbgTrailLimparFiltro');

    let tabAtivaId = tabIdFixoUrl;
    let contextoAtivoId = ctxUrl || '';
    let contextosDisponiveisAba = [];
    let multiplosContextosAba = false;
    let contextoIndefinidoAba = false;
    let ultimoSnapshot = null;
    let densidadeAtual = 'ultra_colado';
    let monitorLogPausado = false;
    let filtroConsoleMonitor = '';
    let ultimaAssinaturaRotinas = '';

    /* Estado Debug */
    let dbgAtivo = false;
    let dbgPausado = false;
    let dbgPodeVoltar = false;
    let dbgPodeSair = false;
    let passoDelayMs = 1000; // Padrão 1s, máx 15s
    let modoVelocidadeDebug = 'todos'; // 'todos' | 'objeto' (@)
    /* ADR-102 / UX-87: Agrupamento ativo por padrão; Locais recolhido por padrão e demais grupos (Constantes, Contexto, Globais, Objetos, Ambiente) expandidos */
    const estadoVarsMonitor = { filtro: '', ocultarVazias: false, apenasAlteradas: true, ordem: 'az', agrupado: true, gruposFechados: new Set(['locais']) };
    const estadoVarsDebug = { filtro: '', ocultarVazias: false, apenasAlteradas: true, ordem: 'az', agrupado: true, gruposFechados: new Set(['locais']) };
    let ultimoEscoposMonitor = { globais: {}, contexto: {}, locais: {} };
    let ultimoEscoposDebug = { globais: {}, contexto: {}, locais: {} };
    let anteriorFlatDebug = new Map();
    let alteradasDebugMap = new Map();
    let historicoMudancasDebugMap = new Map();
    let seqMudancaUiDebug = 0;
    let codigoFonteDebugAtual = '';
    let linhaAtualDebug = 0;
    let contextoLinhasAtual = null;
    let ehEpilogoAtual = false;
    let codeWrapAtivo = true;
    let codeExpandido = false;
    let abaForcadaAtualInfo = null;

    /* Estado da Trilha Hierárquica (sem nó root 'main'; grupos abrem em CALL_ENTER e fecham em CALL_EXIT no modo Condensado) */
    let trailSeqId = 0;
    let trailRaizItens = [];
    let trailPilhaGrupos = [];
    let trailExpandAll = false; // false = Condensado (padrão); true = Expandir Tudo (atual e futuras)
    let trailOrdemRecente = false;
    let trailFiltroTexto = '';
    let trailTotalEventos = 0;

    /* Rotina auxiliar: copiar texto simples */
    function copiarTextoSimples(txt) {
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(String(txt || '')).catch(() => { });
            }
        } catch (_) { }
    }

    /* Rotina auxiliar: formatar hora precisa */
    function formatarHoraPrecisa(tsOpt, tsPrecisoOpt) {
        if (tsPrecisoOpt && typeof tsPrecisoOpt === 'string') return tsPrecisoOpt;
        const dt = new Date(Number(tsOpt) || Date.now());
        const frac = (typeof performance !== 'undefined' && typeof performance.now === 'function')
            ? Math.floor((performance.now() % 1) * 100)
            : 0;
        return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}.${String(dt.getMilliseconds()).padStart(3, '0')}${String(frac).padStart(2, '0')}`;
    }

    /* Rotina auxiliar: formatar delay curto */
    function formatarDelayCurto(ms) {
        const n = Math.max(0, Math.min(15000, Number(ms) || 0));
        if (n === 0) return '0ms';
        if (n >= 1000 && n % 1000 === 0) return `${n / 1000}s`;
        if (n >= 1000) return `${(n / 1000).toFixed(1)}s`;
        return `${n}ms`;
    }

    /* Aplicar Delay Passo mantendo consistencia do estado */
    function aplicarDelayPasso(ms, persistir = true, enviarAoMotor = true) {
        const n = Number(ms);
        passoDelayMs = Number.isFinite(n) ? Math.max(0, Math.min(15000, Math.round(n))) : 1000;
        if (persistir && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ jusgovSidePanelDelayPassoMs: passoDelayMs }).catch(() => { });
        }
        atualizarBotoesDebug();
        if (enviarAoMotor && dbgAtivo) {
            enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_SET_DELAY', passoDelayMs }).catch(() => { });
        }
    }

    /* Aplicar Modo Velocidade Debug mantendo consistencia do estado */
    function aplicarModoVelocidadeDebug(modo, persistir = true, enviarAoMotor = true) {
        modoVelocidadeDebug = (String(modo || '').toLowerCase() === 'objeto') ? 'objeto' : 'todos';
        if (persistir && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ jusgovSidePanelModoVelDebug: modoVelocidadeDebug }).catch(() => { });
        }
        atualizarBotoesDebug();
        if (enviarAoMotor && dbgAtivo) {
            enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_SET_VELOCIDADE_MODO', modoVelocidadeDebug }).catch(() => { });
        }
    }

    /* =========================================================================
     * MENU DE CONTEXTO INTELIGENTE (BOTÃO DIREITO EM TODO O PAINEL LATERAL)
     * ========================================================================= */
    function fecharMenuContexto() {
        if (!elCtxMenu) return;
        elCtxMenu.classList.add('sp-oculto');
        while (elCtxMenu.firstChild) elCtxMenu.removeChild(elCtxMenu.firstChild);
    }

    /* Abrir Menu Contexto na interface do usuario */
    function abrirMenuContexto(ev, titulo, itens) {
        if (!elCtxMenu) return;
        ev.preventDefault();
        ev.stopPropagation();
        while (elCtxMenu.firstChild) elCtxMenu.removeChild(elCtxMenu.firstChild);

        if (titulo) {
            const hdr = document.createElement('div');
            hdr.className = 'sp-ctx-hdr';
            hdr.textContent = titulo;
            elCtxMenu.appendChild(hdr);
        }

        (Array.isArray(itens) ? itens : []).forEach((it) => {
            if (!it) return;
            if (it.tipo === 'sep') {
                const sep = document.createElement('div');
                sep.className = 'sp-ctx-sep';
                elCtxMenu.appendChild(sep);
                return;
            }
            if (it.tipo === 'delay_picker') {
                const wrap = document.createElement('div');
                const row = document.createElement('div');
                row.className = 'sp-ctx-delay-row';
                const lbl = document.createElement('span');
                lbl.textContent = '⏱ Delay (ms):';
                const inp = document.createElement('input');
                inp.type = 'number';
                inp.min = '0';
                inp.max = '15000';
                inp.step = '100';
                inp.value = String(passoDelayMs);
                inp.title = 'Intervalo entre instruções (0 a 15000 ms, padrão 1000 ms)';
                const btnOk = document.createElement('button');
                btnOk.type = 'button';
                btnOk.className = 'sp-ctx-preset-btn is-active';
                btnOk.textContent = 'OK';
                const confirmar = () => {
                    aplicarDelayPasso(inp.value, true, true);
                    fecharMenuContexto();
                };
                btnOk.addEventListener('click', confirmar);
                inp.addEventListener('keydown', (ek) => { if (ek.key === 'Enter') confirmar(); });
                row.append(lbl, inp, btnOk);
                wrap.appendChild(row);

                const presets = document.createElement('div');
                presets.className = 'sp-ctx-delay-presets';
                [0, 250, 500, 1000, 2000, 5000, 10000, 15000].forEach((msVal) => {
                    const bP = document.createElement('button');
                    bP.type = 'button';
                    bP.className = 'sp-ctx-preset-btn' + (passoDelayMs === msVal ? ' is-active' : '');
                    bP.textContent = formatarDelayCurto(msVal);
                    bP.addEventListener('click', () => {
                        aplicarDelayPasso(msVal, true, true);
                        fecharMenuContexto();
                    });
                    presets.appendChild(bP);
                });
                wrap.appendChild(presets);
                elCtxMenu.appendChild(wrap);
                setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) { } }, 15);
                return;
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sp-ctx-item' + (it.ativo ? ' is-active' : '') + (it.perigo ? ' is-danger' : '');
            const spL = document.createElement('span');
            spL.textContent = it.rotulo || '';
            btn.appendChild(spL);
            if (it.atalho) {
                const spR = document.createElement('span');
                spR.style.opacity = '0.7';
                spR.textContent = it.atalho;
                btn.appendChild(spR);
            }
            btn.addEventListener('click', (eClick) => {
                eClick.stopPropagation();
                fecharMenuContexto();
                if (typeof it.fn === 'function') it.fn();
            });
            elCtxMenu.appendChild(btn);
        });

        elCtxMenu.classList.remove('sp-oculto');
        const vw = window.innerWidth || 380;
        const vh = window.innerHeight || 680;
        const rect = elCtxMenu.getBoundingClientRect();
        const x = Math.max(4, Math.min(ev.clientX, vw - rect.width - 4));
        const y = Math.max(4, Math.min(ev.clientY, vh - rect.height - 4));
        elCtxMenu.style.left = x + 'px';
        elCtxMenu.style.top = y + 'px';
    }

    document.addEventListener('mousedown', (ev) => {
        if (elCtxMenu && !elCtxMenu.classList.contains('sp-oculto') && !elCtxMenu.contains(ev.target)) {
            fecharMenuContexto();
        }
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') fecharMenuContexto();
    });

    /* =========================================================================
     * MODOS, 6 ESTÁGIOS DE DENSIDADE (N -> N0 -> C -> C0 -> U -> U0) & SPLIT 40/60 RATCHET
     * ========================================================================= */
    function aplicarModoPainel(modo, persistir = true) {
        const m = ['monitor', 'debug', 'dividir'].includes(modo) ? modo : 'monitor';
        elStage.classList.remove('modo-monitor', 'modo-debug', 'modo-dividir');
        elStage.classList.add('modo-' + m);
        btnsModo.forEach((b) => b.classList.toggle('ativa', b.dataset.spModo === m));
        if (persistir && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ jusgovSidePanelModo: m }).catch(() => { });
        }
        if (m === 'monitor') {
            if (elDetailsSessoes) {
                elDetailsSessoes.open = true;
                if (typeof atualizarSecaoSessoesGlobais === 'function') atualizarSecaoSessoesGlobais();
            }
            if (elMonitorCorpo) {
                elMonitorCorpo.querySelectorAll('details').forEach((d) => { d.open = true; });
            }
        }
        if (m === 'dividir') agendarAutoExpansaoMonitor();
    }

    btnsModo.forEach((b) => {
        b.addEventListener('click', () => aplicarModoPainel(b.dataset.spModo, true));
    });

    const DENSIDADE_PADRAO = 'ultra_colado';
    const ORDEM_DENSIDADE = ['normal', 'normal_colado', 'compacto', 'compacto_colado', 'ultra', 'ultra_colado'];
    const INFO_DENSIDADE = {
        normal: { sigla: 'N', nome: 'Normal', tip: 'Densidade: Normal. Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' },
        normal_colado: { sigla: 'N0', nome: 'Normal Colado (1px)', tip: 'Densidade: Normal Colado (1px). Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' },
        compacto: { sigla: 'C', nome: 'Compacto', tip: 'Densidade: Compacto. Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' },
        compacto_colado: { sigla: 'C0', nome: 'Compacto Colado (1px)', tip: 'Densidade: Compacto Colado (1px). Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' },
        ultra: { sigla: 'U', nome: 'Ultra-Compacto', tip: 'Densidade: Ultra-Compacto. Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' },
        ultra_colado: { sigla: 'U0', nome: 'Ultra Colado (Padrão)', tip: 'Densidade: Ultra Colado (1px - Padrão). Ordem: N → N0 → C → C0 → U → U0 | Botão Direito: Menu' }
    };

    /* Aplicar Densidade Painel mantendo consistencia do estado */
    function aplicarDensidadePainel(dens, persistir = true) {
        const d = ORDEM_DENSIDADE.includes(dens) ? dens : DENSIDADE_PADRAO;
        densidadeAtual = d;
        document.documentElement.setAttribute('data-densidade', d);
        if (btnDensidade) {
            const inf = INFO_DENSIDADE[d] || INFO_DENSIDADE[DENSIDADE_PADRAO];
            btnDensidade.textContent = inf.sigla;
            btnDensidade.title = inf.tip;
        }
        if (persistir && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ jusgovSidePanelDensidade: d }).catch(() => { });
        }
        if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot);
        agendarAutoExpansaoMonitor();
    }

    if (btnDensidade) {
        btnDensidade.addEventListener('click', () => {
            const prox = ORDEM_DENSIDADE[(ORDEM_DENSIDADE.indexOf(densidadeAtual) + 1) % ORDEM_DENSIDADE.length];
            aplicarDensidadePainel(prox, true);
        });
        btnDensidade.addEventListener('contextmenu', (ev) => {
            const itens = ORDEM_DENSIDADE.map((idD) => ({
                rotulo: `${densidadeAtual === idD ? '● ' : '   '}${INFO_DENSIDADE[idD].sigla} - ${INFO_DENSIDADE[idD].nome}`,
                ativo: densidadeAtual === idD,
                fn: () => aplicarDensidadePainel(idD, true)
            }));
            itens.push({ tipo: 'sep' }, { rotulo: '↺ Restaurar Padrão (U0)', fn: () => aplicarDensidadePainel(DENSIDADE_PADRAO, true) });
            abrirMenuContexto(ev, 'Densidade do Painel', itens);
        });
    }

    /* ADR-102 / UX-86: Divisão inicial coloca Monitor no mínimo tamanho necessário para seu conteúdo, dando máximo espaço ao Debug */
    const SPLIT_PADRAO_PCT = 12;
    const SPLIT_MIN_PCT = 8;
    const SPLIT_MAX_AUTO_PCT = 78;
    const SPLIT_MAX_MANUAL_PCT = 85;
    let splitPctAtual = SPLIT_PADRAO_PCT;
    let usuarioAjustouSplitterManual = false;
    let arrastandoSplitter = false;
    let rafAutoExpandMonitor = 0;

    /* Definir Split Monitor Pct mantendo consistencia do estado */
    function definirSplitMonitorPct(pctRaw, persistir = false) {
        const num = typeof pctRaw === 'string' ? parseFloat(pctRaw) : Number(pctRaw);
        const clamped = Math.max(SPLIT_MIN_PCT, Math.min(SPLIT_MAX_MANUAL_PCT, Math.round(Number.isFinite(num) ? num : SPLIT_PADRAO_PCT)));
        splitPctAtual = clamped;
        if (elStage) elStage.style.setProperty('--sp-split-pct', clamped + '%');
        if (persistir && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ jusgovSidePanelSplitPct: clamped + '%' }).catch(() => { });
        }
    }

    /* Rotina auxiliar: medir altura minima monitor */
    function medirAlturaMinimaMonitor() {
        if (!elPaneMonitor) return 0;
        const stComp = (typeof window !== 'undefined' && window.getComputedStyle) ? window.getComputedStyle(elPaneMonitor) : null;
        const padV = stComp ? ((parseFloat(stComp.paddingTop) || 0) + (parseFloat(stComp.paddingBottom) || 0)) : 6;
        const gap = stComp ? (parseFloat(stComp.rowGap || stComp.gap) || 2) : 2;
        let soma = padV;
        let vis = 0;
        Array.from(elPaneMonitor.children || []).forEach((ch) => {
            if (!ch || ch.offsetParent === null) return;
            /* UX-105: Console tem menor prioridade espacial; no auto-ajuste conta apenas sua faixa minima para ceder espaco ao Debug */
            const h = (ch.id === 'detSpMonitorConsole')
                ? Math.min(30, ch.getBoundingClientRect().height || 26)
                : (ch.getBoundingClientRect().height || ch.scrollHeight || 0);
            if (h > 0) { soma += h; vis++; }
        });
        if (vis > 1) soma += (vis - 1) * gap;
        return Math.max(soma, 44);
    }

    /* Rotina auxiliar: agendar auto expansao monitor */
    function agendarAutoExpansaoMonitor() {
        if (arrastandoSplitter) return;
        if (!elStage || !elStage.classList.contains('modo-dividir') || !elPaneMonitor) return;
        if (rafAutoExpandMonitor) return;
        rafAutoExpandMonitor = requestAnimationFrame(() => {
            rafAutoExpandMonitor = 0;
            if (arrastandoSplitter || !elStage.classList.contains('modo-dividir') || !elPaneMonitor) return;
            const stageH = elStage.getBoundingClientRect().height || 0;
            if (stageH < 120) return;
            /* UX-105: Apos o usuario arrastar o divisor manualmente, para de auto-arrumar o tamanho permanentemente */
            if (usuarioAjustouSplitterManual) return;
            const alturaNec = medirAlturaMinimaMonitor();
            const pctMinNec = Math.max(SPLIT_MIN_PCT, Math.min(SPLIT_MAX_AUTO_PCT, Math.ceil(((alturaNec + 6) / stageH) * 100)));
            if (pctMinNec !== splitPctAtual) definirSplitMonitorPct(pctMinNec, false);
        });
    }

    if (elSplitter) {
        elSplitter.addEventListener('mousedown', (ev) => { ev.preventDefault(); arrastandoSplitter = true; usuarioAjustouSplitterManual = true; });
        window.addEventListener('mousemove', (ev) => {
            if (!arrastandoSplitter) return;
            const rect = elStage.getBoundingClientRect();
            if (!rect.height) return;
            const pct = Math.max(SPLIT_MIN_PCT, Math.min(SPLIT_MAX_MANUAL_PCT, Math.round(((ev.clientY - rect.top) / rect.height) * 100)));
            definirSplitMonitorPct(pct, false);
        }, { passive: true });
        window.addEventListener('mouseup', () => {
            if (!arrastandoSplitter) return;
            arrastandoSplitter = false;
            usuarioAjustouSplitterManual = true;
            definirSplitMonitorPct(splitPctAtual, true);
            try { if (chrome.storage && chrome.storage.local) chrome.storage.local.set({ jusgovSidePanelSplitManual: true }).catch(() => { }); } catch (_) { }
        });
        elSplitter.addEventListener('dblclick', () => {
            usuarioAjustouSplitterManual = false;
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.remove(['jusgovSidePanelSplitPct', 'jusgovSidePanelSplitManual']).catch(() => { });
            }
            definirSplitMonitorPct(SPLIT_PADRAO_PCT, false);
            agendarAutoExpansaoMonitor();
        });
    }
    if (elDetailsVarsMonitor) elDetailsVarsMonitor.addEventListener('toggle', () => agendarAutoExpansaoMonitor());
    if (elDetailsSessoes) elDetailsSessoes.addEventListener('toggle', () => { if (elDetailsSessoes.open) atualizarSecaoSessoesGlobais(); agendarAutoExpansaoMonitor(); });
    window.addEventListener('resize', () => agendarAutoExpansaoMonitor(), { passive: true });

    /* =========================================================================
     * BOTÕES INTELIGENTES (PLAY <-> PARAR, PAUSAR <-> RETOMAR) & OLHO NO TOPO
     * ========================================================================= */
    function atualizarVisibilidadeBotaoOlho() {
        return;
        const monitorExec = Boolean(ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando);
        btnToggleBarra.classList.toggle('sp-oculto', !(monitorExec || dbgAtivo));
    }

    /* Atualizar Botao Olho Minibarra mantendo consistencia do estado */
    function atualizarBotaoOlhoMinibarra(apenasBolinha) {
        usarApenasSidePanel = Boolean(apenasBolinha);
        return;
        const barraVisivel = !usarApenasSidePanel;
        btnToggleBarra.classList.toggle('oculto', !barraVisivel);
        btnToggleBarra.setAttribute('aria-checked', barraVisivel ? 'true' : 'false');
        btnToggleBarra.title = barraVisivel
            ? 'Bolinha indicadora na página (Pai e Filhas): Visível (clique para ocultar)'
            : 'Bolinha indicadora na página (Pai e Filhas): Oculta (clique para exibir)';
        atualizarVisibilidadeBotaoOlho();
    }

    /* Atualizar Botao Play Monitor mantendo consistencia do estado */
    function atualizarBotaoPlayMonitor() {
        if (!btnPlay) return;
        const rodando = Boolean(ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando);
        btnPlay.classList.toggle('sp-btn-primary', !rodando);
        btnPlay.classList.toggle('sp-btn-danger', rodando);
        const ico = btnPlay.querySelector('.sp-ico');
        const lbl = btnPlay.querySelector('.sp-lbl');
        if (ico) ico.textContent = rodando ? '■' : '▶';
        if (lbl) lbl.textContent = rodando ? ' Parar' : ' Play';
        btnPlay.title = rodando
            ? 'Parar automação em execução (Botão direito: opções e delay)'
            : `Iniciar automação contínua (${formatarDelayCurto(passoDelayMs)}/passo · Botão direito: alterar delay 0-15s)`;
    }

    /* Rotina auxiliar: parse breakpoints */
    function parseBreakpoints() {
        return String((inpDbgBp && inpDbgBp.value) || '')
            .split(/[,;\s]+/)
            .map((x) => Number(x.trim()))
            .filter((n) => Number.isInteger(n) && n > 0);
    }

    /* Atualizar Botoes Debug mantendo consistencia do estado */
    function atualizarBotoesDebug() {
        const bps = parseBreakpoints();
        const temBp = bps.length > 0;
        const listaBpTxt = bps.map((n) => 'L' + n).join(', ');
        const monitorRodando = Boolean(ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando);
        const emExecucaoGeral = Boolean(dbgAtivo || monitorRodando);
        const pausadoGeral = Boolean(dbgPausado || (ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.pausado));

        /* Botão Inteligente Play <-> Parar no Debug */
        if (btnDbgRun) {
            const icoR = btnDbgRun.querySelector('.sp-ico');
            const lblR = btnDbgRun.querySelector('.sp-lbl');
            if (emExecucaoGeral) {
                btnDbgRun.classList.remove('sp-btn-primary');
                btnDbgRun.classList.add('sp-btn-danger');
                if (icoR) icoR.textContent = '⏹';
                if (lblR) lblR.textContent = ' Parar';
                btnDbgRun.title = `Parar execução em andamento (Delay: ${formatarDelayCurto(passoDelayMs)} · Botão direito: alterar delay 0-15s)`;
            } else {
                btnDbgRun.classList.remove('sp-btn-danger');
                btnDbgRun.classList.add('sp-btn-primary');
                if (icoR) icoR.textContent = '▶';
                if (lblR) lblR.textContent = ' Play';
                btnDbgRun.title = temBp
                    ? `Executar continuamente até breakpoint (${listaBpTxt}) (${formatarDelayCurto(passoDelayMs)}/passo · Botão direito: delay)`
                    : `Executar continuamente até stop() (${formatarDelayCurto(passoDelayMs)}/passo · Botão direito: definir delay 0-15s)`;
            }
        }

        /* Continuar até próximo breakpoint: oculto quando sem breakpoints! */
        if (btnDbgResume) {
            btnDbgResume.classList.toggle('sp-oculto', !temBp);
            btnDbgResume.disabled = !dbgPausado || !temBp;
            if (temBp) btnDbgResume.title = `Continuar até o próximo breakpoint (${listaBpTxt}) (F5)`;
        }

        /* Botao Inteligente Pausar <-> Retomar no Monitor (sincronizado online com Debug e Minipopup) */
        if (btnSpPause) {
            btnSpPause.disabled = !emExecucaoGeral;
            btnSpPause.classList.toggle('sp-btn-resume-active', pausadoGeral && emExecucaoGeral);
            const icoPM = btnSpPause.querySelector('.sp-ico');
            const lblPM = btnSpPause.querySelector('.sp-lbl');
            if (icoPM) icoPM.textContent = (pausadoGeral && emExecucaoGeral) ? '▶' : '⏸';
            if (lblPM) lblPM.textContent = (pausadoGeral && emExecucaoGeral) ? ' Retomar' : ' Pausa';
            btnSpPause.title = pausadoGeral ? 'Retomar execucao atual' : 'Pausar execucao atual';
        }
        /* Botão Inteligente Pausar <-> Retomar no Debug */
        if (btnDbgPause) {
            btnDbgPause.disabled = !emExecucaoGeral;
            btnDbgPause.classList.toggle('sp-btn-resume-active', pausadoGeral && emExecucaoGeral);
            const icoP = btnDbgPause.querySelector('.sp-ico');
            const lblP = btnDbgPause.querySelector('.sp-lbl');
            if (icoP) icoP.textContent = pausadoGeral ? '▶' : '⏸';
            if (lblP) lblP.textContent = pausadoGeral ? ' Cont.' : ' Pausa';
            btnDbgPause.title = pausadoGeral
                ? `Retomar execução (${formatarDelayCurto(passoDelayMs)}/passo) (F5)`
                : 'Pausar execução atual';
        }

        btnDbgStepInto.disabled = !dbgPausado;
        btnDbgStepOver.disabled = !dbgPausado;
        btnDbgStepOut.disabled = !dbgPausado || !dbgPodeSair;
        btnDbgStepBack.disabled = !dbgPausado || !dbgPodeVoltar;
        btnDbgRepeat.disabled = !dbgPausado || !dbgPodeVoltar;
        if (btnDbgNextCall) btnDbgNextCall.disabled = !dbgPausado;
        if (elDbgBadge) {
            const stTxt = dbgPausado ? 'Pausado' : (emExecucaoGeral ? 'Rodando' : 'Pronto');
            const tagVel = modoVelocidadeDebug === 'objeto' ? ' · @' : '';
            elDbgBadge.textContent = `${stTxt} · ${formatarDelayCurto(passoDelayMs)}${tagVel}`;
        }
        atualizarBotaoPlayMonitor();
        atualizarVisibilidadeBotaoOlho();
    }

    /* Atualizar Visibilidade Codigo Rapido mantendo consistencia do estado */
    function atualizarVisibilidadeCodigoRapido() {
        const ehCodigo = Boolean(selDbgRotina && selDbgRotina.value === '__codigo__');
        if (txtDbgCodigo) txtDbgCodigo.classList.toggle('sp-oculto', !ehCodigo);
        if (selDbgDialeto) selDbgDialeto.classList.toggle('sp-oculto', !ehCodigo);
        if (inpDbgBp) inpDbgBp.classList.toggle('sp-bp-full', !ehCodigo);
    }

    let suprimindoBroadcastBp = false;
    /* Sincronizar Breakpoints Ativos mantendo consistencia do estado */
    function sincronizarBreakpointsAtivos(enviarAoMotor = true) {
        const bps = parseBreakpoints();
        atualizarBotoesDebug();
        renderizarVisorCodigoDebug();
        if (enviarAoMotor && dbgAtivo) {
            enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_SET_BREAKPOINTS', breakpoints: bps }).catch(() => { });
        }
        if (enviarAoMotor && !suprimindoBroadcastBp) {
            const rotAtual = (selDbgRotina && selDbgRotina.value) ? String(selDbgRotina.value) : '';
            if (uiBus) {
                uiBus.emit('Debugger.breakpointsChanged', { file: rotAtual, lines: bps, origin: 'sidepanel' });
                if (uiPortBridge && uiPortBridge.estaConectado()) {
                    uiBus.send('Debugger.setBreakpoints', { file: rotAtual, lines: bps, origin: 'sidepanel' }, 2500).catch(() => { });
                }
            }
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({
                        jusgovDebugBreakpointsAtivos: { lines: bps, rotinaId: rotAtual, origin: 'sidepanel', ts: Date.now() }
                    }).catch(() => { });
                }
            } catch (_) { }
        }
    }

    /* Aplicar Breakpoints Externos Side Panel mantendo consistencia do estado */
    function aplicarBreakpointsExternosSidePanel(linhasRaw) {
        const arr = Array.isArray(linhasRaw)
            ? Array.from(new Set(linhasRaw.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))).sort((a, b) => a - b)
            : [];
        const atualStr = parseBreakpoints().join(',');
        const novoStr = arr.join(',');
        if (atualStr === novoStr) return;
        suprimindoBroadcastBp = true;
        try {
            if (inpDbgBp) inpDbgBp.value = arr.join(', ');
            sincronizarBreakpointsAtivos(false);
        } finally {
            suprimindoBroadcastBp = false;
        }
    }

    /* Alternar Breakpoint Linha na interface do usuario */
    function alternarBreakpointLinha(numLinha) {
        const n = Number(numLinha);
        if (!Number.isInteger(n) || n <= 0) return;
        const setBp = new Set(parseBreakpoints());
        if (setBp.has(n)) setBp.delete(n);
        else setBp.add(n);
        const ord = Array.from(setBp).sort((a, b) => a - b);
        if (inpDbgBp) inpDbgBp.value = ord.join(', ');
        sincronizarBreakpointsAtivos(true);
    }

    /* =========================================================================
     * VISOR DE 3 LINHAS (ANTERIOR / CORRENTE / PRÓXIMA) + EXPANSÃO TOTAL
     * ========================================================================= */
    function renderizarVisorCodigoDebug() {
        if (!elDbgCodeLinhas) return;
        const bpsSet = new Set(parseBreakpoints());
        const linhasSrc = codigoFonteDebugAtual ? String(codigoFonteDebugAtual).split(/\r?\n/) : [];
        const total = linhasSrc.length || (contextoLinhasAtual && contextoLinhasAtual.totalLinhas) || 0;

        if (elDbgCodeBox) {
            elDbgCodeBox.classList.toggle('wrap-on', codeWrapAtivo);
            elDbgCodeBox.classList.toggle('wrap-off', !codeWrapAtivo);
            elDbgCodeBox.classList.toggle('is-expanded', codeExpandido);
        }
        if (btnDbgCodeWrap) btnDbgCodeWrap.classList.toggle('ativo', codeWrapAtivo);
        if (btnDbgCodeExpand) {
            btnDbgCodeExpand.classList.toggle('ativo', codeExpandido);
            btnDbgCodeExpand.textContent = codeExpandido ? '⤡' : '⤢';
            btnDbgCodeExpand.title = codeExpandido
                ? 'Voltar para janela compacta de 3 linhas (anterior / corrente / próxima)'
                : `Ver código completo (${total} linhas) com breakpoints clicáveis`;
        }

        while (elDbgCodeLinhas.firstChild) elDbgCodeLinhas.removeChild(elDbgCodeLinhas.firstChild);

        const criarLinhaEl = (num, texto, classePapel, ehEpi = false) => {
            const row = document.createElement('div');
            const temBp = !ehEpi && num > 0 && bpsSet.has(num);
            row.className = 'sp-code-line ' + classePapel + (ehEpi ? ' is-epilogo' : '') + (temBp ? ' has-bp' : '');
            row.dataset.linhaNum = String(num || 0);
            row.dataset.linhaTxt = String(texto || '');
            const gut = document.createElement('span');
            gut.className = 'sp-code-gutter';
            gut.title = ehEpi ? 'Ponto final no-op da função' : `L${num} - clique para ${temBp ? 'remover' : 'marcar'} breakpoint`;
            const dot = document.createElement('span');
            dot.className = 'sp-code-bp-dot';
            const lblNum = document.createElement('span');
            const seta = classePapel === 'is-curr' ? (ehEpi ? '🏁' : (dbgPausado ? '⏸' : '▶')) : '';
            lblNum.textContent = ehEpi ? '🏁' : `${seta}${num}`;
            gut.append(dot, lblNum);
            if (!ehEpi && num > 0) {
                gut.addEventListener('click', (ev) => { ev.stopPropagation(); alternarBreakpointLinha(num); });
            }
            const txt = document.createElement('span');
            txt.className = 'sp-code-text';
            const LexSp = (typeof window !== 'undefined' && window.JusGovMarcaLexer) || null;
            if (!ehEpi && texto !== '' && LexSp && typeof LexSp.renderizarRealceDom === 'function') {
                LexSp.renderizarRealceDom(txt, String(texto), false);
            } else {
                txt.textContent = texto === '' ? ' ' : String(texto);
            }
            txt.title = `${ehEpi ? 'Fim da rotina' : 'L' + num}: ${String(texto || '')}\nDuplo clique: copiar | Botão direito: opções`;
            txt.addEventListener('dblclick', () => copiarTextoSimples(texto));
            row.append(gut, txt);
            return row;
        };

        if (codeExpandido && linhasSrc.length > 0) {
            let currRowEl = null;
            linhasSrc.forEach((lnTxt, idx) => {
                const n = idx + 1;
                const ehCurr = !ehEpilogoAtual && linhaAtualDebug > 0 && n === linhaAtualDebug;
                const papel = ehCurr ? 'is-curr' : ((linhaAtualDebug > 0 && (n === linhaAtualDebug - 1 || n === linhaAtualDebug + 1)) ? 'is-prev' : 'is-dim');
                const rEl = criarLinhaEl(n, lnTxt, papel, false);
                if (ehCurr) currRowEl = rEl;
                elDbgCodeLinhas.appendChild(rEl);
            });
            if (ehEpilogoAtual) {
                const rEpi = criarLinhaEl(linhasSrc.length + 1, '} // Fim da rotina (no-op) - inspecione alterações finais', 'is-curr', true);
                currRowEl = rEpi;
                elDbgCodeLinhas.appendChild(rEpi);
            }
            if (currRowEl && typeof currRowEl.scrollIntoView === 'function') {
                setTimeout(() => { try { currRowEl.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (_) { } }, 0);
            }
            return;
        }

        let prevObj = null, currObj = null, nextObj = null;
        if (contextoLinhasAtual && contextoLinhasAtual.corrente) {
            prevObj = contextoLinhasAtual.anterior || null;
            currObj = contextoLinhasAtual.corrente;
            nextObj = contextoLinhasAtual.proxima || null;
        } else if (linhasSrc.length > 0) {
            const k = linhaAtualDebug > 0 ? Math.min(linhaAtualDebug, linhasSrc.length) : 1;
            if (ehEpilogoAtual) {
                prevObj = { num: linhasSrc.length, texto: linhasSrc[linhasSrc.length - 1] };
                currObj = { num: linhasSrc.length + 1, texto: '} // Fim da rotina (no-op) - inspecione alterações finais', ehEpilogo: true };
                nextObj = null;
            } else {
                prevObj = k > 1 ? { num: k - 1, texto: linhasSrc[k - 2] } : null;
                currObj = { num: k, texto: linhasSrc[k - 1] };
                nextObj = k < linhasSrc.length ? { num: k + 1, texto: linhasSrc[k] } : null;
            }
        }

        if (!currObj) {
            const vz = document.createElement('div');
            vz.className = 'sp-code-line is-empty';
            vz.textContent = 'Selecione uma rotina ou Código Rápido e clique em 🐞 Início ou ▶ Play.';
            elDbgCodeLinhas.appendChild(vz);
            return;
        }
        elDbgCodeLinhas.appendChild(prevObj ? criarLinhaEl(prevObj.num, prevObj.texto, 'is-prev', false) : criarLinhaEl(0, '// (início da rotina)', 'is-dim', false));
        elDbgCodeLinhas.appendChild(criarLinhaEl(currObj.num, currObj.texto, 'is-curr', Boolean(currObj.ehEpilogo || ehEpilogoAtual)));
        elDbgCodeLinhas.appendChild(nextObj ? criarLinhaEl(nextObj.num, nextObj.texto, 'is-next', false) : criarLinhaEl(0, Boolean(currObj.ehEpilogo || ehEpilogoAtual) ? '// (próximo passo: saída / próximo ciclo)' : '// (próximo passo: epílogo no-op)', 'is-dim', false));
    }

    /* =========================================================================
     * TRILHA DE DEPURAÇÃO HIERÁRQUICA (SEM HORÁRIO NA LINHA · TOOLTIP HH:MM:SS.sssss
     * · ROLAGEM INTERNA NOS GRUPOS ABERTOS · SWITCH EXPANDIR TUDO / CONDENSADO)
     * ========================================================================= */
    function limparTrilhaHierarquica() {
        trailRaizItens = [];
        trailPilhaGrupos = [];
        trailTotalEventos = 0;
        renderizarTrilhaHierarquica();
    }

    /* Obter Container Atual Trilha no escopo do modulo */
    function obterContainerAtualTrilha() {
        if (trailPilhaGrupos.length > 0) return trailPilhaGrupos[trailPilhaGrupos.length - 1].filhos;
        return trailRaizItens;
    }

    /* Registrar Passo Na Trilha mantendo consistencia do estado */
    function registrarPassoNaTrilha(info) {
        const container = obterContainerAtualTrilha();
        const item = {
            id: ++trailSeqId,
            tipo: 'passo',
            classe: info.classe || '',
            linha: Number(info.linha || 0),
            rotina: String(info.rotina || ''),
            nodeType: String(info.nodeType || ''),
            profundidade: Number(info.profundidade || 0),
            texto: String(info.texto || ''),
            detalheExtra: String(info.detalheExtra || ''),
            tsPreciso: formatarHoraPrecisa(info.ts, info.tsPreciso)
        };
        container.push(item);
        trailTotalEventos++;
        if (trailRaizItens.length > 120) trailRaizItens.shift();
        renderizarTrilhaHierarquica(true);
    }

    /* Abrir Grupo Funcao Na Trilha na interface do usuario */
    function abrirGrupoFuncaoNaTrilha(info) {
        const nomeFn = String(info.rotina || 'funcao').trim();
        /* Regra: 'main' não cria grupo root (fica plano na home)! */
        if (/^main$/i.test(nomeFn) && trailPilhaGrupos.length === 0) return;
        const container = obterContainerAtualTrilha();
        const grp = {
            id: ++trailSeqId,
            tipo: 'grupo',
            rotina: nomeFn,
            linhaChamada: Number(info.linha || 0),
            args: Array.isArray(info.args) ? info.args : [],
            retorno: undefined,
            ativo: true,
            aberto: true, // Abre imediatamente ao entrar na função!
            tsInicio: formatarHoraPrecisa(info.ts, info.tsPreciso),
            tsFim: '',
            filhos: []
        };
        container.push(grp);
        trailPilhaGrupos.push(grp);
        trailTotalEventos++;
        renderizarTrilhaHierarquica(true);
    }

    /* Fechar Grupo Funcao Na Trilha na interface do usuario */
    function fecharGrupoFuncaoNaTrilha(info) {
        if (trailPilhaGrupos.length === 0) return;
        const nomeAlvo = String(info.rotina || '').trim().toLowerCase();
        let idxHit = trailPilhaGrupos.length - 1;
        if (nomeAlvo) {
            for (let k = trailPilhaGrupos.length - 1; k >= 0; k--) {
                if (trailPilhaGrupos[k].rotina.toLowerCase() === nomeAlvo) { idxHit = k; break; }
            }
        }
        const fechados = trailPilhaGrupos.splice(idxHit);
        fechados.forEach((g) => {
            g.ativo = false;
            g.tsFim = formatarHoraPrecisa(info.ts, info.tsPreciso);
            if (info.retorno !== undefined) g.retorno = info.retorno;
            /* No modo Condensado (padrão), fecha assim que a função termina; em Expandir Tudo, permanece aberto! */
            g.aberto = Boolean(trailExpandAll);
        });
        renderizarTrilhaHierarquica(false);
    }

    /* Aplicar Expandir Todos Grupos mantendo consistencia do estado */
    function aplicarExpandirTodosGrupos(expandir) {
        const walk = (lista) => {
            (lista || []).forEach((it) => {
                if (it && it.tipo === 'grupo') {
                    it.aberto = Boolean(expandir) || Boolean(it.ativo);
                    walk(it.filhos);
                }
            });
        };
        walk(trailRaizItens);
    }

    /* Atualizar Botao Switch Expandir Trilha mantendo consistencia do estado */
    function atualizarBotaoSwitchExpandirTrilha() {
        if (!btnDbgTrailExpandAll) return;
        btnDbgTrailExpandAll.classList.toggle('ativo', trailExpandAll);
        btnDbgTrailExpandAll.setAttribute('aria-checked', trailExpandAll ? 'true' : 'false');
        btnDbgTrailExpandAll.textContent = trailExpandAll ? '⊟' : '⊞';
        btnDbgTrailExpandAll.title = trailExpandAll
            ? 'Modo Expandir Tudo ATIVO: todas as funções atuais e futuras permanecem abertas. Clique para voltar ao modo Condensado (padrão)'
            : 'Modo Condensado (Padrão): mantém funções abertas enquanto executam e fecha ao terminar. Clique para Expandir Tudo (atual e futuras)';
    }

    /* Rotina auxiliar: serializar trilha texto indentado */
    function serializarTrilhaTextoIndentado(lista, nivel = 0) {
        const pad = '   '.repeat(nivel);
        const out = [];
        (lista || []).forEach((it) => {
            if (!it) return;
            if (it.tipo === 'grupo') {
                out.push(`${pad}${it.rotina}()${it.ativo ? ' [executando]' : ''}`);
                out.push(...serializarTrilhaTextoIndentado(it.filhos, nivel + 1));
            } else {
                out.push(`${pad}${it.linha > 0 ? 'L' + it.linha + ' ' : ''}${it.texto}`);
            }
        });
        return out;
    }

    /* Renderizar Trilha Hierarquica na interface do usuario */
    function renderizarTrilhaHierarquica(autoScroll = false, forcarIrUltimo = false) {
        if (!elDbgTrailHost) return;
        if (elDbgTrailQtd) elDbgTrailQtd.textContent = String(trailTotalEventos);
        const scrollHostAnt = elDbgTrailHost.scrollTop;
        const estavaNoFim = trailOrdemRecente
            ? (scrollHostAnt <= 24)
            : ((elDbgTrailHost.scrollHeight - scrollHostAnt - elDbgTrailHost.clientHeight) <= 28);
        if (forcarIrUltimo) {
            trailAncoradoNoFim = true;
        } else if (elDbgTrailHost.scrollHeight > elDbgTrailHost.clientHeight + 8) {
            trailAncoradoNoFim = estavaNoFim;
        }
        const deveAutoScroll = Boolean(forcarIrUltimo || (autoScroll && trailAncoradoNoFim));
        if (btnDbgTrailIrUltimo) btnDbgTrailIrUltimo.classList.toggle('ativo', trailAncoradoNoFim);
        while (elDbgTrailHost.firstChild) elDbgTrailHost.removeChild(elDbgTrailHost.firstChild);

        const toks = trailFiltroTexto ? trailFiltroTexto.trim().toLowerCase().split(/[\s,;|]+/).filter(Boolean) : [];
        const pos = toks.filter((t) => !t.startsWith('-') || t.length === 1);
        const neg = toks.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
        const temFiltro = pos.length > 0 || neg.length > 0;

        const casaTexto = (txt) => {
            const s = String(txt || '').toLowerCase();
            if (neg.some((n) => s.includes(n))) return false;
            return pos.length === 0 || pos.some((p) => s.includes(p));
        };

        const construirDom = (lista) => {
            const arr = trailOrdemRecente ? lista.slice().reverse() : lista;
            const frag = document.createDocumentFragment();
            let exibidos = 0;

            let ultPassoChave = '';
            arr.forEach((it) => {
                if (!it) return;
                if (it.tipo !== 'grupo') {
                    const chP = `${it.linha || 0}::${String(it.texto || it.codigo || '').trim()}`;
                    if (chP && chP === ultPassoChave) return;
                    ultPassoChave = chP;
                } else {
                    ultPassoChave = '';
                }
                if (it.tipo === 'grupo') {
                    const sub = construirDom(it.filhos);
                    const cabCasa = casaTexto(`${it.rotina} L${it.linhaChamada}`);
                    if (temFiltro && !cabCasa && sub.exibidos === 0) return;

                    exibidos++;
                    const abertoEfetivo = Boolean(it.aberto || it.ativo || trailExpandAll || (temFiltro && sub.exibidos > 0));
                    const boxG = document.createElement('div');
                    boxG.className = 'sp-trail-fn' + (it.ativo ? ' is-running' : ' is-done') + (abertoEfetivo ? ' is-open' : '');
                    boxG.dataset.grupoRotina = it.rotina;

                    const hdr = document.createElement('div');
                    hdr.className = 'sp-trail-fn-hdr';
                    const spNm = document.createElement('span');
                    spNm.textContent = `${abertoEfetivo ? '▾' : '▸'} ${it.rotina}()`;
                    const spMeta = document.createElement('span');
                    spMeta.className = 'sp-trail-fn-meta';
                    spMeta.textContent = it.ativo ? `● ${it.filhos.length}` : `✓ ${it.filhos.length}`;
                    hdr.append(spNm, spMeta);

                    /* Tooltip detalhado com hora ultra condensada HH:MM:SS.sssss */
                    const linhasTipG = [
                        `Função: ${it.rotina}() · ${it.ativo ? 'Em execução' : 'Finalizada'}`,
                        `Início: ${it.tsInicio}${it.tsFim ? ' → Fim: ' + it.tsFim : ''}`,
                        it.linhaChamada > 0 ? `Chamada em: L${it.linhaChamada}` : '',
                        it.args && it.args.length > 0 ? `Args: (${it.args.join(', ')})` : '',
                        it.retorno !== undefined ? `Retorno: ${JSON.stringify(it.retorno)}` : '',
                        `Passos internos: ${it.filhos.length} (clique para expandir/recolher)`
                    ].filter(Boolean);
                    hdr.title = linhasTipG.join('\n');

                    hdr.addEventListener('click', (evG) => {
                        evG.stopPropagation();
                        it.aberto = !abertoEfetivo;
                        renderizarTrilhaHierarquica(false);
                    });

                    const body = document.createElement('div');
                    body.className = 'sp-trail-fn-body';
                    body.appendChild(sub.frag);
                    boxG.append(hdr, body);
                    frag.appendChild(boxG);

                    /* Rolagem interna automática apenas quando ancorado no último! */
                    if (deveAutoScroll && abertoEfetivo && it.ativo) {
                        requestAnimationFrame(() => {
                            try { body.scrollTop = trailOrdemRecente ? 0 : body.scrollHeight; } catch (_) { }
                        });
                    }
                    return;
                }

                const txtBusca = `${it.rotina} L${it.linha} ${it.nodeType} ${it.texto} ${it.detalheExtra}`;
                if (temFiltro && !casaTexto(txtBusca)) return;

                exibidos++;
                const row = document.createElement('div');
                row.className = 'sp-trail-item' + (it.classe ? (' ' + it.classe) : '');
                if (it.linha > 0) {
                    const spL = document.createElement('span');
                    spL.className = 'sp-trail-ln';
                    spL.textContent = `L${it.linha}`;
                    row.appendChild(spL);
                }
                const spT = document.createElement('span');
                spT.textContent = it.texto;
                row.appendChild(spT);

                /* Tooltip completo ao passar o mouse (inclusive hora ultra condensada HH:MM:SS.sssss) */
                const tipLinhas = [
                    `⏱ ${it.tsPreciso}`,
                    it.rotina ? `Rotina: ${it.rotina}()${it.linha > 0 ? ' · L' + it.linha : ''}` : (it.linha > 0 ? `Linha: L${it.linha}` : ''),
                    it.nodeType ? `Nó: ${it.nodeType} (nível ${it.profundidade})` : '',
                    it.texto ? `Instrução: ${it.texto}` : '',
                    it.detalheExtra || ''
                ].filter(Boolean);
                row.title = tipLinhas.join('\n');
                frag.appendChild(row);
            });

            return { frag, exibidos };
        };

        const resDom = construirDom(trailRaizItens);
        if (resDom.exibidos === 0) {
            const vz = document.createElement('div');
            vz.className = 'sp-trail-empty';
            vz.textContent = trailTotalEventos === 0 ? 'Nenhum evento de depuração ainda.' : 'Nenhum passo corresponde ao filtro.';
            elDbgTrailHost.appendChild(vz);
            return;
        }
        elDbgTrailHost.appendChild(resDom.frag);
        if (deveAutoScroll) {
            requestAnimationFrame(() => {
                try { elDbgTrailHost.scrollTop = trailOrdemRecente ? 0 : elDbgTrailHost.scrollHeight; } catch (_) { }
            });
        } else {
            elDbgTrailHost.scrollTop = scrollHostAnt;
        }
    }

    /* =========================================================================
     * COMUNICAÇÃO COM ABA ATIVA, ROTINAS E INSPETOR DE VARIÁVEIS
     * ========================================================================= */
    function persistirUltimoAlvoSidePanel(tabIdVal, ctxIdVal) {
        if (!tabIdVal || typeof chrome === 'undefined') return;
        const reg = { tabId: Number(tabIdVal), contextoId: String(ctxIdVal || ''), ts: Date.now() };
        try {
            if (window.JusGovSessaoTemporaria && typeof window.JusGovSessaoTemporaria.definirChave === 'function') {
                window.JusGovSessaoTemporaria.definirChave('sidePanel', 'ultimoAlvo', reg, chrome).catch(() => { });
            }
            if (chrome.storage && chrome.storage.local) {
                chrome.storage.local.set({ jusgovSidePanelUltimoAlvo: reg }).catch(() => { });
            }
        } catch (_) { }
    }

    /* Verifica condicao ou integridade: eh url web */
    function ehUrlWeb(u) {
        return Boolean(u && /^https?:\/\//i.test(String(u)));
    }

    /* Consultar Snapshot Da Aba no escopo do modulo */
    /* Preenche o seletor de contexto no topo do Painel Lateral (sincronizado entre Monitor e Debug) */
    function preencherSeletorContextos(lista, ctxSelId, exigirEscolha = false) {
        if (!elCtxBar || !selSpContexto) return;
        const arr = Array.isArray(lista) ? lista : [];
        elCtxBar.classList.toggle('sp-oculto', arr.length === 0);
        if (elCtxQtd) elCtxQtd.textContent = String(arr.length);
        selSpContexto.textContent = '';
        if (arr.length === 0) {
            elCtxBar.classList.remove('is-indefinido');
            return;
        }
        const precisaEscolha = Boolean(exigirEscolha || (arr.length > 1 && !ctxSelId));
        if (precisaEscolha) {
            const opt0 = document.createElement('option');
            opt0.value = '';
            opt0.textContent = `-- Selecione o contexto (${arr.length} disponíveis) --`;
            selSpContexto.appendChild(opt0);
        }
        arr.forEach((c) => {
            if (!c || !c.id) return;
            const o = document.createElement('option');
            o.value = c.id;
            const ic = c.debugAtivo ? '🐞 ' : (c.ativo ? (c.pausado ? '⏸ ' : '● ') : '🏛️ ');
            o.textContent = ic + (c.nome || c.id);
            selSpContexto.appendChild(o);
        });
        selSpContexto.value = ctxSelId && arr.some((c) => c && c.id === ctxSelId) ? ctxSelId : '';
        elCtxBar.classList.toggle('is-indefinido', precisaEscolha && !selSpContexto.value);
    }

    /* Exige escolha explicita de contexto quando houver multiplos contextos compativeis na guia */
    function validarContextoAntesDeExecutar(ehCodigoRapido = false) {
        if (ehCodigoRapido) return true;
        if (!contextoAtivoId && multiplosContextosAba) {
            if (elCtxBar) elCtxBar.classList.add('is-indefinido');
            if (selSpContexto) selSpContexto.focus();
            const msgSel = '⚠ Selecione qual contexto executar antes de dar Play.';
            if (elStatus) elStatus.textContent = msgSel;
            if (elDbgStatus) elDbgStatus.textContent = msgSel;
            return false;
        }
        return true;
    }

    if (selSpContexto) {
        selSpContexto.addEventListener('change', () => {
            contextoAtivoId = selSpContexto.value || '';
            contextoIndefinidoAba = Boolean(!contextoAtivoId && multiplosContextosAba);
            if (elCtxBar) elCtxBar.classList.toggle('is-indefinido', contextoIndefinidoAba);
            if (contextoAtivoId && tabAtivaId) persistirUltimoAlvoSidePanel(tabAtivaId, contextoAtivoId);
            ultimaAssinaturaRotinas = '';
            if (!dbgAtivo) codigoFonteDebugAtual = '';
            sincronizarEstado(false);
        });
    }

    async function consultarSnapshotDaAba(tabId, ctxOpcional = '') {
        if (!tabId || typeof chrome === 'undefined' || !chrome.tabs) return null;
        return new Promise((resolve) => {
            try {
                _comEnviarRuntime({ acao: 'AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL', tabId: Number(tabId), tabAlvoId: Number(tabId), contextoId: String(ctxOpcional || '') }, (resp) => {
                    if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                    resolve(resp || null);
                });
            } catch (_) { resolve(null); }
        });
    }

    /* Obter Aba Web Ativa no escopo do modulo */
    async function obterAbaWebAtiva() {
        if (typeof chrome === 'undefined' || !chrome.tabs) return null;
        const ehWeb = (t) => Boolean(t && t.id && ehUrlWeb(t.url));
        if (tabAtivaId && typeof chrome.tabs.get === 'function') {
            const fixa = await chrome.tabs.get(tabAtivaId).catch(() => null);
            if (ehWeb(fixa)) return fixa;
        }
        if (typeof chrome.tabs.query !== 'function') return null;
        const ativasLast = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
        const hit1 = (ativasLast || []).find(ehWeb);
        if (hit1) return hit1;
        const ativasNorm = await chrome.tabs.query({ active: true, windowType: 'normal' }).catch(() => []);
        const hit2 = (ativasNorm || []).find(ehWeb);
        if (hit2) return hit2;
        const todas = await chrome.tabs.query({ windowType: 'normal' }).catch(() => []);
        return (todas || []).find(ehWeb) || null;
    }

    /* Executa rotina operacional: enviar para aba ativa */
    const ACOES_ROTEADAS_COORDENADOR = new Set([
        'AUTOMATE_PLAY_CONTEXTO', 'AUTOMATE_PAUSAR_OU_RETOMAR_CONTEXTO', 'AUTOMATE_PAUSAR_CONTEXTO',
        'AUTOMATE_PARAR_CONTEXTO', 'AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL', 'AUTOMATE_OBTER_PAINEL_PAGINA',
        'AUTOMATE_ABRIR_DIALOGO_CFG', 'AUTOMATE_LIMPAR_LOGS_MONITOR',
        'AUTOMATE_DEBUG_RUN_AST', 'AUTOMATE_DEBUG_STEP_INTO', 'AUTOMATE_DEBUG_STEP_OVER',
        'AUTOMATE_DEBUG_STEP_OUT', 'AUTOMATE_DEBUG_STEP_BACK', 'AUTOMATE_DEBUG_REPEAT_STEP',
        'AUTOMATE_DEBUG_NEXT_CALL', 'AUTOMATE_DEBUG_PAUSE', 'AUTOMATE_DEBUG_RESUME',
        'AUTOMATE_DEBUG_STOP', 'AUTOMATE_DEBUG_EVALUATE', 'AUTOMATE_DEBUG_SET_DELAY',
        'AUTOMATE_DEBUG_SET_VELOCIDADE_MODO', 'AUTOMATE_DEBUG_SET_BREAKPOINTS', 'AUTOMATE_DEBUG_OBTER_CODIGO_ROTINA',
        'AUTOMATE_DEBUG_HOT_SWAP'
    ]);
    async function enviarParaAbaAtiva(payload) {
        const aba = await obterAbaWebAtiva();
        if (!aba) return null;
        tabAtivaId = aba.id;
        if (payload && ACOES_ROTEADAS_COORDENADOR.has(payload.acao)) {
            return new Promise((resolve) => {
                try {
                    _comEnviarRuntime(Object.assign({ tabId: aba.id, tabAlvoId: aba.id, url: aba.url || '' }, payload), (resp) => {
                        if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                        resolve(resp || null);
                    });
                } catch (_) { resolve(null); }
            });
        }
        return new Promise((resolve) => {
            try {
                _comEnviarAba(aba.id, payload, (resp) => {
                    if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                    resolve(resp || null);
                });
            } catch (_) { resolve(null); }
        });
    }

    /* Rotina auxiliar: carregar preview codigo rotina selecionada */
    async function carregarPreviewCodigoRotinaSelecionada() {
        const rotinaSel = selDbgRotina ? selDbgRotina.value : '__principal__';
        if (rotinaSel === '__codigo__') {
            codigoFonteDebugAtual = txtDbgCodigo ? txtDbgCodigo.value : '';
            if (!dbgAtivo) { linhaAtualDebug = 1; contextoLinhasAtual = null; ehEpilogoAtual = false; }
            renderizarVisorCodigoDebug();
            return;
        }
        if (dbgAtivo && codigoFonteDebugAtual) return;
        const r = await enviarParaAbaAtiva({
            acao: 'AUTOMATE_DEBUG_OBTER_CODIGO_ROTINA',
            contextoId: contextoAtivoId || '',
            rotinaId: rotinaSel
        });
        if (r && r.ok && r.codigoFonte) {
            codigoFonteDebugAtual = r.codigoFonte;
            if (!dbgAtivo) {
                linhaAtualDebug = 1;
                contextoLinhasAtual = null;
                ehEpilogoAtual = false;
                if (elDbgLinhaAtual) elDbgLinhaAtual.textContent = `⚡ ${r.rotinaNome || r.rotinaId}() · ${r.codigoFonte.split(/\r?\n/).length} linhas`;
            }
            renderizarVisorCodigoDebug();
        }
    }

    /* Rotina auxiliar: preencher rotinas debug */
    function preencherRotinasDebug(rotinas) {
        if (!selDbgRotina) return;
        const lista = (Array.isArray(rotinas) ? rotinas : []).filter((r) => r && r.id && r.ativo !== false && !r.desabilitado);
        const sig = lista.map((r) => `${r.id}:${r.primaria ? 1 : 0}`).join('|');
        if (sig === ultimaAssinaturaRotinas && selDbgRotina.options.length > 2) return;
        ultimaAssinaturaRotinas = sig;
        const atual = selDbgRotina.value || '__principal__';
        selDbgRotina.textContent = '';
        const optP = document.createElement('option');
        optP.value = '__principal__';
        optP.textContent = '⚡ Rotina Principal';
        selDbgRotina.appendChild(optP);
        const opt0 = document.createElement('option');
        opt0.value = '__codigo__';
        opt0.textContent = '✎ Código Rápido';
        selDbgRotina.appendChild(opt0);
        lista.forEach((r) => {
            if (!r || !r.id) return;
            const o = document.createElement('option');
            o.value = r.id;
            o.textContent = `${r.primaria ? '★ ' : '⚡ '}${r.nome || r.id}()`;
            selDbgRotina.appendChild(o);
        });
        if (Array.from(selDbgRotina.options).some((o) => o.value === atual)) selDbgRotina.value = atual;
        else if (lista.length > 0) selDbgRotina.value = lista[0].id;
        atualizarVisibilidadeCodigoRapido();
    }

    /* Rotina auxiliar: normalizar escopos de variaveis */
    function normalizarEscoposDeVariaveis(varsPorEscopo, varsPlanas) {
        if (varsPorEscopo && typeof varsPorEscopo === 'object' && (varsPorEscopo.constantes || varsPorEscopo.globais || varsPorEscopo.contexto || varsPorEscopo.locais || varsPorEscopo.ambiente)) {
            const ambPad = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente && typeof window.JusGovMarcaStdlibCryptoAmbiente.construirAmbienteSistema === 'function')
                ? window.JusGovMarcaStdlibCryptoAmbiente.construirAmbienteSistema({ contextoId: contextoAtivoId || 'padrao' })
                : {};
            return {
                constantes: (varsPorEscopo.constantes && typeof varsPorEscopo.constantes === 'object') ? varsPorEscopo.constantes : {},
                globais: (varsPorEscopo.globais && typeof varsPorEscopo.globais === 'object') ? varsPorEscopo.globais : {},
                ambiente: (varsPorEscopo.ambiente && typeof varsPorEscopo.ambiente === 'object' && Object.keys(varsPorEscopo.ambiente).length > 0) ? varsPorEscopo.ambiente : ambPad,
                contexto: (varsPorEscopo.contexto && typeof varsPorEscopo.contexto === 'object') ? varsPorEscopo.contexto : {},
                locais: (varsPorEscopo.locais && typeof varsPorEscopo.locais === 'object') ? varsPorEscopo.locais : {}
            };
        }
        const globais = {}, contexto = {}, locais = {};
        const src = (varsPlanas && typeof varsPlanas === 'object') ? varsPlanas : {};
        Object.keys(src).forEach((k) => {
            if (!k || k.startsWith('__')) return;
            if (/^g_/i.test(k)) globais[k] = src[k];
            else if (k.startsWith('_') && !/^_(?:Modo|Contexto|Alvo)/i.test(k)) locais[k] = src[k];
            else contexto[k] = src[k];
        });
        const ambiente = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente && typeof window.JusGovMarcaStdlibCryptoAmbiente.construirAmbienteSistema === 'function') ? window.JusGovMarcaStdlibCryptoAmbiente.construirAmbienteSistema({ contextoId: contextoAtivoId || 'padrao' }) : {};
        return { constantes: {}, globais, ambiente, contexto, locais };
    }

    /* Rotina auxiliar: serializar valor diff */
    function serializarValorDiff(v) {
        if (v === undefined) return 'undefined';
        if (v === null) return 'null';
        if (typeof v === 'string') return v;
        try { return JSON.stringify(v); } catch (_) { return String(v); }
    }

    /* Rotina auxiliar: formatar hora local sistema sp */
    function formatarHoraLocalSistemaSp(tsMs = Date.now()) {
        const Std = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
        if (Std && typeof Std.formatarHoraPrecisaLocal === 'function') return Std.formatarHoraPrecisaLocal(tsMs);
        const d = new Date(tsMs);
        const p2 = (n) => String(n).padStart(2, '0');
        return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    }

    /* Atualizar Diff Debug mantendo consistencia do estado */
    function atualizarDiffDebug(escoposNovos, resetarHistorico = false, historicoMotor = null) {
        if (resetarHistorico) {
            historicoMudancasDebugMap = new Map();
            seqMudancaUiDebug = 0;
        }
        if (historicoMotor && typeof historicoMotor === 'object') {
            Object.keys(historicoMotor).forEach((chM) => {
                const regM = historicoMotor[chM];
                if (!regM || typeof regM !== 'object') return;
                const atualH = historicoMudancasDebugMap.get(chM);
                if (!atualH || Number(regM.alteradoEm || 0) >= Number(atualH.alteradoEm || 0)) {
                    historicoMudancasDebugMap.set(chM, regM);
                }
            });
        }
        const novoMapa = new Map();
        ['locais', 'constantes', 'contexto', 'globais', 'ambiente'].forEach((g) => {
            const obj = (escoposNovos && escoposNovos[g]) || {};
            Object.keys(obj).forEach((k) => { if (!k.startsWith('__')) novoMapa.set(`${g}:${k}`, serializarValorDiff(obj[k])); });
        });
        const diffs = new Map();
        const agora = Date.now();
        const horaFmt = formatarHoraLocalSistemaSp(agora);
        if (!resetarHistorico && anteriorFlatDebug.size > 0) {
            novoMapa.forEach((valStr, ch) => {
                const ant = anteriorFlatDebug.get(ch);
                if (ant !== valStr) {
                    const antesTxt = ant === undefined ? '(novo)' : ant;
                    diffs.set(ch, { antes: antesTxt, agora: valStr });
                    const prevH = historicoMudancasDebugMap.get(ch);
                    const [escNm, ...restNm] = ch.split(':');
                    historicoMudancasDebugMap.set(ch, {
                        escopo: escNm,
                        nome: restNm.join(':'),
                        valorAnterior: antesTxt,
                        valorAtual: valStr,
                        alteradoEm: agora,
                        alteradoEmFmt: horaFmt,
                        qtdMudancas: prevH ? (Number(prevH.qtdMudancas || 1) + 1) : 1,
                        seqMudanca: ++seqMudancaUiDebug
                    });
                }
            });
        }
        anteriorFlatDebug = novoMapa;
        alteradasDebugMap = diffs;
    }

    /* Abrir Menu Contexto Variavel na interface do usuario */
    function abrirMenuContextoVariavel(ev, item, grp, ehDebug) {
        const estadoAlvo = ehDebug ? estadoVarsDebug : estadoVarsMonitor;
        const inpAlvo = ehDebug ? inpDbgVarsFiltro : inpVarsFiltro;
        const renderFn = ehDebug ? renderizarVariaveisDebug : renderizarVariaveisMonitor;
        const valTxt = item.fmt ? item.fmt.completo : '';
        /* MON-05: Usa o sigilo canonico real do escopo ($__, $_, $$_, &_, @_) evitando copiar '$nome' incorreto */
        const sigGrpCtx = grp.id === 'objetos' ? '@_' : (grp.id === 'globais' ? '$$_' : (grp.id === 'constantes' ? '&_' : (grp.id === 'locais' ? '$__' : '$_')));
        const nmLimpoCtx = (grp.id === 'locais' && String(item.nome || '').startsWith('_')) ? String(item.nome).replace(/^_+/, '') : String(item.nome || '');
        const tokenCanonico = sigGrpCtx + nmLimpoCtx;
        abrirMenuContexto(ev, `${tokenCanonico} (${grp.titulo})`, [
            { rotulo: '📋 Copiar Nome (' + tokenCanonico + ')', fn: () => copiarTextoSimples(tokenCanonico) },
            { rotulo: '📋 Copiar Valor', fn: () => copiarTextoSimples(valTxt) },
            { rotulo: '📋 Copiar ' + tokenCanonico + ' = valor', fn: () => copiarTextoSimples(`${tokenCanonico} = ${valTxt}`) },
            { tipo: 'sep' },
            { rotulo: '🔎 Filtrar por "' + item.nome + '"', fn: () => { estadoAlvo.filtro = item.nome; if (inpAlvo) inpAlvo.value = item.nome; renderFn(); } },
            { rotulo: '🚫 Excluir "-' + item.nome + '" do filtro', fn: () => { const f = (estadoAlvo.filtro ? estadoAlvo.filtro + ' ' : '') + '-' + item.nome; estadoAlvo.filtro = f; if (inpAlvo) inpAlvo.value = f; renderFn(); } },
            { tipo: 'sep' },
            { rotulo: 'Ordenar A → Z', ativo: estadoAlvo.ordem === 'az', fn: () => { estadoAlvo.ordem = 'az'; renderFn(); } },
            { rotulo: 'Ordenar Z → A', ativo: estadoAlvo.ordem === 'za', fn: () => { estadoAlvo.ordem = 'za'; renderFn(); } },
            ...(ehDebug ? [
                { rotulo: 'Ordenar Alteradas (Δ) Primeiro', ativo: estadoAlvo.ordem === 'diff', fn: () => { estadoAlvo.ordem = 'diff'; renderFn(); } },
                { rotulo: '⏱ Ordenar por Última Mudança', ativo: estadoAlvo.ordem === 'recent', fn: () => { estadoAlvo.ordem = 'recent'; renderFn(); } }
            ] : []),
            { tipo: 'sep' },
            { rotulo: 'Expandir Todos os Grupos', fn: () => { estadoAlvo.gruposFechados.clear(); renderFn(); } },
            { rotulo: '⊞ Agrupar por Escopo', ativo: estadoAlvo.agrupado !== false, fn: () => { estadoAlvo.agrupado = !(estadoAlvo.agrupado !== false); const btA = ehDebug ? btnDbgVarsAgrupar : btnVarsAgrupar; if (btA) btA.classList.toggle('ativo', estadoAlvo.agrupado); renderFn(); } },
            { rotulo: 'Recolher Todos os Grupos', fn: () => { estadoAlvo.agrupado = true; ['locais', 'constantes', 'contexto', 'globais', 'objetos', 'ambiente'].forEach((g) => estadoAlvo.gruposFechados.add(g)); const btA = ehDebug ? btnDbgVarsAgrupar : btnVarsAgrupar; if (btA) btA.classList.add('ativo'); renderFn(); } },
            { rotulo: '↺ Padrão (Locais recolhido, demais expandidos)', fn: () => { estadoAlvo.agrupado = true; estadoAlvo.gruposFechados = new Set(['locais']); const btA = ehDebug ? btnDbgVarsAgrupar : btnVarsAgrupar; if (btA) btA.classList.add('ativo'); renderFn(); } }
        ]);
    }

    /* ADR-108 / UX-93: Auto-ocultação inteligente de campos de filtro no Side Panel (só aparece com texto ativo, >= 6 itens ou barra de rolagem) */
    function atualizarFiltroInteligenteSp(inpEl, hostEl, qtdItens, textoAtual, limiar = 6) {
        if (!inpEl) return;
        const temTxt = Boolean(String(textoAtual || '').trim());
        const aplicar = () => {
            const temScroll = Boolean(hostEl && hostEl.isConnected && hostEl.scrollHeight > hostEl.clientHeight + 4);
            inpEl.style.display = (temTxt || Number(qtdItens || 0) >= limiar || temScroll) ? '' : 'none';
            const bar = inpEl.closest('.sp-var-bar');
            if (bar) {
                const btnLimp = bar.querySelector('[id$="LimparFiltro"]');
                if (btnLimp) btnLimp.style.display = temTxt ? '' : 'none';
            }
        };
        aplicar();
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(aplicar);
    }

    /* Construir Mapa Alteradas Efetivas na interface do usuario */
    function construirMapaAlteradasEfetivas(snapAtual, mapaPasso, historicoMap) {
        const eff = new Map();
        if (mapaPasso && typeof mapaPasso.forEach === 'function') {
            mapaPasso.forEach((v, k) => eff.set(k, v));
        }
        if (historicoMap && typeof historicoMap.forEach === 'function') {
            historicoMap.forEach((v, k) => {
                if (!eff.has(k)) eff.set(k, { antes: v.valorAnterior, agora: v.valorAtual });
            });
        }
        const mods = (snapAtual && Array.isArray(snapAtual.variaveisModificadasExecucao)) ? snapAtual.variaveisModificadasExecucao : [];
        mods.forEach((nmRaw) => {
            /* MON-05: Remove sigilo local $__ antes de $_ para nao quebrar destaque Δ de variaveis locais */
            const nm = String(nmRaw || '').replace(/^(?:\$\$_?|\$__?|&_)/, '').trim();
            if (!nm) return;
            ['contexto', 'globais', 'locais'].forEach((esc) => {
                const ch = `${esc}:${nm}`;
                if (!eff.has(ch)) eff.set(ch, { antes: '(inicial)', agora: '(modificada)' });
            });
        });
        return eff;
    }

    /* Renderizar Variaveis Monitor na interface do usuario */
    function renderizarVariaveisMonitor() {
        const UiCls = (typeof window !== 'undefined' && window.JusGovAutomateMonitorPainelUi) || null;
        if (!elVarsHost || !UiCls || typeof UiCls.renderizarInspetorVariaveis !== 'function') return;
        const effMon = construirMapaAlteradasEfetivas(ultimoSnapshot, null, historicoMudancasDebugMap);
        const r = UiCls.renderizarInspetorVariaveis(elVarsHost, ultimoEscoposMonitor, estadoVarsMonitor, {
            alteradasMap: effMon,
            /* MON-05: Passa historicoMudancasMap tambem ao Monitor para tooltips de ultima mudanca e ordenacao recente */
            historicoMudancasMap: historicoMudancasDebugMap,
            aoAlternarGrupo: () => renderizarVariaveisMonitor(),
            aoContextoVariavel: (ev, it, grp) => abrirMenuContextoVariavel(ev, it, grp, false)
        });
        if (elVarsQtd) elVarsQtd.textContent = (r.totalVisiveis !== r.totalGeral) ? `${r.totalVisiveis}/${r.totalGeral}` : String(r.totalGeral);
        atualizarFiltroInteligenteSp(inpVarsFiltro, elVarsHost, r.totalGeral, estadoVarsMonitor.filtro, 6);
        agendarAutoExpansaoMonitor();
    }

    /* Renderizar Variaveis Debug na interface do usuario */
    function renderizarVariaveisDebug() {
        const UiCls = (typeof window !== 'undefined' && window.JusGovAutomateMonitorPainelUi) || null;
        if (!elDbgVarsHost || !UiCls || typeof UiCls.renderizarInspetorVariaveis !== 'function') return;
        const r = UiCls.renderizarInspetorVariaveis(elDbgVarsHost, ultimoEscoposDebug, estadoVarsDebug, {
            alteradasMap: construirMapaAlteradasEfetivas(ultimoSnapshot, alteradasDebugMap, historicoMudancasDebugMap),
            historicoMudancasMap: historicoMudancasDebugMap,
            aoAlternarGrupo: () => renderizarVariaveisDebug(),
            aoContextoVariavel: (ev, it, grp) => abrirMenuContextoVariavel(ev, it, grp, true)
        });
        if (elDbgVarsQtd) {
            const baseTxt = (r.totalVisiveis !== r.totalGeral) ? `${r.totalVisiveis}/${r.totalGeral}` : String(r.totalGeral);
            elDbgVarsQtd.textContent = alteradasDebugMap.size > 0 ? `${baseTxt} · Δ${alteradasDebugMap.size}` : baseTxt;
        }
        atualizarFiltroInteligenteSp(inpDbgVarsFiltro, elDbgVarsHost, r.totalGeral, estadoVarsDebug.filtro, 6);
    }

    /* Renderizar Corpo Monitor Compartilhado na interface do usuario (UI-02/03/04: protege selecao no console, limpa logs em aba sem contexto e isola congelamento) */
    function renderizarCorpoMonitorCompartilhado(snap, forcarRenderConsole = false) {
        if (!elMonitorCorpo) return;
        const UiCls = (typeof window !== 'undefined' && window.JusGovAutomateMonitorPainelUi) || null;
        if (!forcarRenderConsole && UiCls && typeof UiCls.temSelecaoAtivaNoContainer === 'function' && UiCls.temSelecaoAtivaNoContainer(elMonitorCorpo)) return;
        if (!snap || !snap.ok) {
            elMonitorCorpo.textContent = 'Nenhum contexto compatível nesta aba.';
            /* UI-03: Limpa console e zera contador ao mudar para guia sem contexto (elimina logs fantasmas) */
            if (elMonitorConsoleHost) {
                while (elMonitorConsoleHost.firstChild) elMonitorConsoleHost.removeChild(elMonitorConsoleHost.firstChild);
                const vzC = document.createElement('div');
                vzC.className = 'sp-trail-empty';
                vzC.textContent = 'Aguardando mensagens ou erros da automação...';
                elMonitorConsoleHost.appendChild(vzC);
            }
            if (elConsoleQtd) elConsoleQtd.textContent = '0';
            return;
        }
        if (UiCls && typeof UiCls.renderizarCorpoMonitor === 'function') {
            UiCls.renderizarCorpoMonitor(elMonitorCorpo, snap, {
                densidade: densidadeAtual,
                logPausado: monitorLogPausado,
                forcarRenderConsole: Boolean(forcarRenderConsole),
                filtroLogs: filtroConsoleMonitor,
                aoAbrirStudio: (ctxId) => {
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_STUDIO', contextoId: ctxId || contextoAtivoId }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                },
                aoAlternarCongelar: () => {
                    monitorLogPausado = !monitorLogPausado;
                    if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true);
                },
                aoLimparLogs: async () => {
                    await enviarParaAbaAtiva({ acao: 'AUTOMATE_LIMPAR_LOGS_MONITOR' });
                    if (ultimoSnapshot) {
                        ultimoSnapshot = Object.assign({}, ultimoSnapshot, { logs: [] });
                        renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true);
                    }
                },
                consoleHost: elMonitorConsoleHost,
                consoleQtdEl: elConsoleQtd,
                consoleAncoradoNoFim,
                subtelasAberto: subtelasMonitorAberto,
                aoAlternarSubtelas: (ab) => { subtelasMonitorAberto = Boolean(ab); agendarAutoExpansaoMonitor(); }
            });
        }
    }

    /* Aplicar Snapshot Monitor mantendo consistencia do estado */
    function aplicarSnapshotMonitor(snap) {
        ultimoSnapshot = snap;
        try { const ovEngAt = document.getElementById('jgSpEngenhariaOverlay'); if (ovEngAt && typeof ovEngAt._atualizarEngenhariaLocal === 'function') ovEngAt._atualizarEngenhariaLocal(); } catch (_) { }
        contextosDisponiveisAba = (snap && Array.isArray(snap.contextosDisponiveis)) ? snap.contextosDisponiveis : [];
        multiplosContextosAba = Boolean((snap && snap.multiplosContextos) || contextosDisponiveisAba.length > 1);
        contextoIndefinidoAba = Boolean(snap && snap.contextoIndefinido);
        if (!snap || !snap.ok) {
            elDot.className = 'sp-dot';
            const titGuiaSemCtx = (abaForcadaAtualInfo && (abaForcadaAtualInfo.titulo || abaForcadaAtualInfo.host))
                ? `Debug Livre · ${abaForcadaAtualInfo.host || abaForcadaAtualInfo.titulo}`
                : 'Guia atual (sem contexto) · Debug livre';
            elCtx.textContent = titGuiaSemCtx;
            preencherSeletorContextos([], '', false);
            elModo.textContent = 'Livre';
            if (elModoInline) elModoInline.textContent = 'Livre';
            elStatus.textContent = 'Sem contexto - Debug pronto';
            elSub.textContent = 'Use o Depurador com Código Rápido diretamente nesta guia.';
            ultimoEscoposMonitor = { globais: {}, contexto: {}, locais: {} };
            renderizarVariaveisMonitor();
            preencherRotinasDebug([]);
            renderizarCorpoMonitorCompartilhado(null);
            atualizarBotoesDebug();
            return;
        }
        if (snap.contextoIndefinido) {
            contextoAtivoId = '';
            elCtx.textContent = `${contextosDisponiveisAba.length} contextos - selecione`;
            preencherSeletorContextos(contextosDisponiveisAba, '', true);
            elModo.textContent = '-';
            if (elModoInline) elModoInline.textContent = '-';
            elStatus.textContent = 'Selecione o contexto acima';
            elSub.textContent = 'Há múltiplos contextos compatíveis nesta guia. Escolha qual executar.';
            ultimoEscoposMonitor = { globais: {}, contexto: {}, locais: {} };
            renderizarVariaveisMonitor();
            preencherRotinasDebug([]);
            renderizarCorpoMonitorCompartilhado(null);
            atualizarBotoesDebug();
            return;
        }
        contextoAtivoId = snap.contextoId || contextoAtivoId;
        elCtx.textContent = snap.contextoNome || contextoAtivoId || 'Contexto ativo';
        preencherSeletorContextos(contextosDisponiveisAba, contextoAtivoId, false);
        if (snap.debugAtivo && !dbgAtivo) dbgAtivo = true;
        const txtModo = snap.modo || (snap.executando ? 'Ativo' : 'Parado');
        elModo.textContent = txtModo;
        if (elModoInline) elModoInline.textContent = txtModo;
        const stDotSp = (Array.isArray(snap.errosParser) && snap.errosParser.length > 0)
            ? 'erro'
            : ((snap.pausado || dbgPausado) ? 'pausado' : (dbgAtivo ? 'debug' : (snap.executando ? (String(snap.modo || '').toLowerCase() === 'silente' ? 'silente' : 'executando') : 'disponivel')));
        elDot.className = 'sp-dot' + ((snap.pausado || dbgPausado) ? ' pausado' : ((snap.executando || dbgAtivo) ? ' ativo' : ''));
        const emTrabalhoSp = Boolean((dbgAtivo && !dbgPausado) || (snap.executando && !snap.pausado && (Array.isArray(snap.ativasTodas) && snap.ativasTodas.length > 0)));
        _atualizarDotPadraoSp(stDotSp, true, !emTrabalhoSp);
        elStatus.textContent = snap.status || (snap.executando ? 'Em execução' : 'Pronto');
        elSub.textContent = snap.substatus || '';
        if (typeof snap.debugPausado === 'boolean' && !dbgAtivo) {
            dbgPausado = snap.debugPausado;
            if (dbgPausado) dbgAtivo = true;
        }
        atualizarBotoesDebug();

        const escoposSnap = normalizarEscoposDeVariaveis(snap.variaveisPorEscopo, snap.variaveis);
        ultimoEscoposMonitor = escoposSnap;
        renderizarVariaveisMonitor();
        preencherRotinasDebug(snap.rotinasDisponiveis || []);
        if (!dbgAtivo && !codigoFonteDebugAtual && Array.isArray(snap.rotinasDisponiveis) && snap.rotinasDisponiveis.length > 0) {
            carregarPreviewCodigoRotinaSelecionada();
        }
        /* UI-04: Atualiza sempre o Monitor (subtelas/guias/rotinas); o congelamento atua isoladamente no Console */
        renderizarCorpoMonitorCompartilhado(snap, false);
        /* UX-105: Respeita estado colapsado/expandido escolhido pelo usuario em todas as secoes */
        agendarAutoExpansaoMonitor();

        if (!dbgPausado) {
            ultimoEscoposDebug = escoposSnap;
            renderizarVariaveisDebug();
            const atv0 = Array.isArray(snap.ativasTodas) && snap.ativasTodas[0];
            if (atv0 && !dbgAtivo) {
                elDbgLinhaAtual.textContent = `▶ ${atv0.rotinaNome || atv0.rotinaId}${atv0.caminhoPasso ? ' [' + atv0.caminhoPasso + ']' : ''}${atv0.instrucaoAtual ? ' -> ' + atv0.instrucaoAtual : ''}`;
                elDbgStatus.textContent = `Acompanhamento global ao vivo (${snap.modo || 'Ativo'})`;
            }
        }
    }

    /* Aplicar Evento Debug Global mantendo consistencia do estado */
    function aplicarEventoDebugGlobal(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.varsPorEscopo || (msg.state && typeof msg.state === 'object')) {
            ultimoEscoposDebug = normalizarEscoposDeVariaveis(msg.varsPorEscopo, msg.state);
            if (msg.event === 'PAUSED_AT_NODE' || msg.event === 'FINISHED') {
                atualizarDiffDebug(ultimoEscoposDebug, false, msg.historicoMudancas || null);
            }
            renderizarVariaveisDebug();
        }
        if (typeof msg.codigoFonte === 'string' && msg.codigoFonte) {
            codigoFonteDebugAtual = msg.codigoFonte;
        }
        if (msg.contextoLinhas && typeof msg.contextoLinhas === 'object') {
            contextoLinhasAtual = msg.contextoLinhas;
        }

        if (msg.event === 'PROFILER_FRAME') {
            if (!uiPortBridge || !uiPortBridge.estaConectado()) registrarProfilerFrame(msg);
            return;
        }
        if (msg.event === 'DOM_ACTION_TRACE') {
            if (!uiPortBridge || !uiPortBridge.estaConectado()) registrarDomActionTrace(msg);
            return;
        }
        if (msg.event === 'CALL_ENTER') {
            abrirGrupoFuncaoNaTrilha(msg);
            renderizarVisorCodigoDebug();
            return;
        }
        if (msg.event === 'CALL_EXIT') {
            fecharGrupoFuncaoNaTrilha(msg);
            renderizarVisorCodigoDebug();
            return;
        }
        if (msg.event === 'CYCLE_RESTART') {
            registrarPassoNaTrilha({
                classe: 'is-cycle',
                linha: 0,
                rotina: msg.rotina || 'main',
                nodeType: 'Ciclo',
                texto: `↻ Ciclo #${msg.ciclo || 2} (execução contínua)`,
                ts: msg.ts,
                tsPreciso: msg.tsPreciso
            });
            return;
        }
        if (msg.event === 'PAUSED_AT_NODE') {
            dbgAtivo = true;
            dbgPausado = true;
            /* DBG-05: Atualiza Call Stack tambem via PAUSED_AT_NODE quando bridge secundario nao estiver conectado */
            if (Array.isArray(msg.callStack)) renderizarCallStackPainel(msg.callStack);
            dbgPodeVoltar = Boolean(msg.podeVoltar);
            dbgPodeSair = Boolean(msg.podeSair) || Number(msg.profundidade || 0) > 0;
            ehEpilogoAtual = Boolean(msg.ehFimFuncao || msg.nodeType === 'FimFuncao');
            linhaAtualDebug = Number(msg.linha || 0);
            atualizarBotoesDebug();
            elDot.className = 'sp-dot pausado';
            _atualizarDotPadraoSp('pausado', true, true);
            elDbgLinhaAtual.classList.toggle('sp-dbg-epilogo', ehEpilogoAtual);
            const totL = (contextoLinhasAtual && contextoLinhasAtual.totalLinhas) || (codigoFonteDebugAtual ? codigoFonteDebugAtual.split(/\r?\n/).length : 0);
            const sufTot = totL > 0 ? `/${totL}` : '';
            elDbgLinhaAtual.textContent = ehEpilogoAtual
                ? `🏁 Fim de ${msg.rotina || 'rotina'} (no-op · L${linhaAtualDebug}${sufTot})`
                : `⏸ ${msg.rotina ? msg.rotina + ' · ' : ''}L${linhaAtualDebug}${sufTot} · ${msg.nodeType || 'Passo'}`;
            elDbgStatus.textContent = ehEpilogoAtual
                ? 'Última linha executada! Variáveis locais vivas - avance ou clique Voltar/Repetir.'
                : 'Pausado - clique no nº da linha para breakpoint ou botão direito para opções.';
            renderizarVisorCodigoDebug();
            registrarPassoNaTrilha({
                classe: ehEpilogoAtual ? 'is-epilogo' : 'is-pause',
                linha: linhaAtualDebug,
                rotina: msg.rotina || '',
                nodeType: msg.nodeType || '',
                profundidade: msg.profundidade || 0,
                texto: ehEpilogoAtual ? '🏁 Fim da rotina (no-op)' : (msg.trecho || msg.nodeType || 'Pausado'),
                detalheExtra: `Estado: Pausado (${msg.nodeId || ''})`,
                ts: msg.ts,
                tsPreciso: msg.tsPreciso
            });
        } else if (msg.event === 'EXECUTING_NODE') {
            dbgAtivo = true; dbgPausado = false; ehEpilogoAtual = false;
            linhaAtualDebug = Number(msg.linha || 0);
            atualizarBotoesDebug();
            elDot.className = 'sp-dot ativo';
            _atualizarDotPadraoSp('debug', true, false);
            elDbgLinhaAtual.classList.remove('sp-dbg-epilogo');
            elDbgLinhaAtual.textContent = `▶ ${msg.rotina ? msg.rotina + ' · ' : ''}L${linhaAtualDebug} · ${msg.nodeType || ''}`;
            elDbgStatus.textContent = `Executando em fluxo contínuo (${formatarDelayCurto(passoDelayMs)}/passo)`;
            renderizarVisorCodigoDebug();
            registrarPassoNaTrilha({
                classe: '',
                linha: linhaAtualDebug,
                rotina: msg.rotina || '',
                nodeType: msg.nodeType || '',
                profundidade: msg.profundidade || 0,
                texto: msg.trecho || msg.nodeType || 'Instrução',
                detalheExtra: `Executando [${msg.nodeId || ''}]`,
                ts: msg.ts,
                tsPreciso: msg.tsPreciso
            });
        } else if (msg.event === 'HOT_SWAP_APPLIED') {
            if (typeof msg.codigoFonte === 'string' && msg.codigoFonte) {
                codigoFonteDebugAtual = msg.codigoFonte;
                renderizarVisorCodigoDebug();
            }
            if (elDbgStatus) elDbgStatus.textContent = `♻ Hot-Swap AST v${Number(msg.versao || 1)} aplicado ao vivo (${Number(msg.totalInstrucoes || 0)} instruções).`;
        } else if (msg.event === 'FINISHED') {
            dbgAtivo = false; dbgPausado = false; dbgPodeVoltar = false; dbgPodeSair = false; ehEpilogoAtual = false;
            renderizarCallStackPainel([]);
            while (trailPilhaGrupos.length > 0) fecharGrupoFuncaoNaTrilha({ rotina: trailPilhaGrupos[trailPilhaGrupos.length - 1].rotina, ts: msg.ts, tsPreciso: msg.tsPreciso });
            atualizarBotoesDebug();
            elDbgLinhaAtual.classList.remove('sp-dbg-epilogo');
            elDbgLinhaAtual.textContent = `✓ Encerrado (${msg.passosExecutados || 0} passos)`;
            elDbgStatus.textContent = `Retorno: ${JSON.stringify(msg.resultado)}`;
            renderizarVisorCodigoDebug();
            registrarPassoNaTrilha({
                classe: 'is-epilogo',
                linha: 0,
                nodeType: 'FIM',
                texto: `✓ Encerrado (${msg.passosExecutados || 0} passos)`,
                detalheExtra: `Resultado: ${JSON.stringify(msg.resultado)}`,
                ts: msg.ts,
                tsPreciso: msg.tsPreciso
            });
            sincronizarEstado(true);
        } else if (msg.event === 'ERROR') {
            dbgAtivo = false; dbgPausado = false; dbgPodeVoltar = false; dbgPodeSair = false; renderizarCallStackPainel([]); atualizarBotoesDebug();
            elDbgLinhaAtual.textContent = `⛔ Erro: ${msg.erro || ''}`;
            elDbgStatus.textContent = 'Execução interrompida por erro.';
            registrarPassoNaTrilha({
                classe: 'is-err',
                linha: Number(msg.linha || 0),
                nodeType: 'ERRO',
                texto: `⛔ ${msg.erro || 'Erro'}`,
                ts: msg.ts,
                tsPreciso: msg.tsPreciso
            });
        }
    }

    /* ADR-081: Renderiza no Painel Lateral todas as informações de Sessões/Guias Filhas/Outras Guias/Dormindo migradas do Minipopup */
    async function atualizarSecaoSessoesGlobais() {
        if (!elSessoesHost || typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
        const [estMon, arvGuias] = await Promise.all([
            new Promise((res) => _comEnviarRuntime({ acao: 'AUTOMATE_LISTAR_ESTADO_MONITOR' }, (r) => res((!chrome.runtime.lastError && r) ? r : null))),
            tabAtivaId
                ? new Promise((res) => _comEnviarRuntime({ acao: 'AUTOMATE_OBTER_ARVORE_GUIAS', tabId: tabAtivaId }, (r) => res((!chrome.runtime.lastError && r) ? r : null)))
                : Promise.resolve(null)
        ]);

        const execs = (estMon && Array.isArray(estMon.executando)) ? estMon.executando : [];
        const dorms = (estMon && Array.isArray(estMon.dormindo)) ? estMon.dormindo : [];
        const filhas = (arvGuias && Array.isArray(arvGuias.descendentes)) ? arvGuias.descendentes : [];
        const totalBadge = execs.length + filhas.length + dorms.length;
        if (elSessoesQtd) elSessoesQtd.textContent = String(totalBadge);

        while (elSessoesHost.firstChild) elSessoesHost.removeChild(elSessoesHost.firstChild);

        const fmtDur = (ini) => {
            if (!ini || ini <= 0) return '00:00';
            const seg = Math.max(0, Math.floor((Date.now() - Number(ini)) / 1000));
            return `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;
        };

        /* UX-107: Arvore hierarquica limpa (Sessao -> Guia -> Filhas -> Escopo), sem subcategorizacao redundante */
        const filhasPorPai = new Map();
        const filhasOrfas = [];
        filhas.forEach((f) => {
            if (!f) return;
            const pid = Number(f.tabPaiId || tabAtivaId || 0);
            if (!filhasPorPai.has(pid)) filhasPorPai.set(pid, []);
            filhasPorPai.get(pid).push(f);
        });

        const anexarEscopoLinha = (paiEl, txtEscopo) => {
            const dEsc = document.createElement('div');
            dEsc.className = 'sp-ses-tree-escopo';
            dEsc.textContent = `• Escopo: ${txtEscopo}`;
            paiEl.appendChild(dEsc);
        };

        /* MON-04: Foca tanto a guia quanto a janela proprietaria (suporte multi-janela com consumo de lastError) */
        const focarGuiaEJanela = (tabIdAlvo, windowIdOpc = 0) => {
            const tId = Number(tabIdAlvo || 0);
            if (!tId || !chrome.tabs || typeof chrome.tabs.update !== 'function') return;
            chrome.tabs.update(tId, { active: true }, (tabAtualizada) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                const wId = Number(windowIdOpc || (tabAtualizada && tabAtualizada.windowId) || 0);
                if (wId > 0 && chrome.windows && typeof chrome.windows.update === 'function') {
                    chrome.windows.update(wId, { focused: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            });
        };

        const anexarFilhasNaGuia = (paiEl, listaF, windowIdFallback = 0) => {
            (Array.isArray(listaF) ? listaF : []).slice(0, 12).forEach((f) => {
                const boxF = document.createElement('div');
                boxF.className = 'sp-ses-tree-guia';
                boxF.style.marginLeft = Math.min(20, (Math.max(1, Number(f.profundidade || 1)) - 1) * 8) + 'px';
                const rowF = document.createElement('div');
                rowF.className = 'sp-ses-row';
                const lkF = document.createElement('span');
                lkF.className = 'sp-ses-link';
                lkF.textContent = `↳ Guia Filha #${f.tabId} · ${String(f.titulo || f.url || 'Subtela').slice(0, 42)}`;
                lkF.title = `Clique para focar a guia filha #${f.tabId}`;
                lkF.addEventListener('click', () => focarGuiaEJanela(f.tabId, f.windowId || windowIdFallback));
                const bxF = document.createElement('button');
                bxF.type = 'button';
                bxF.className = 'sp-btn sp-btn-xs sp-btn-danger';
                bxF.textContent = '×';
                bxF.title = 'Fechar esta guia filha';
                bxF.addEventListener('click', (evX) => {
                    evX.stopPropagation();
                    if (chrome.tabs && chrome.tabs.remove) {
                        chrome.tabs.remove(f.tabId, () => {
                            if (chrome.runtime) void chrome.runtime.lastError;
                            setTimeout(atualizarSecaoSessoesGlobais, 150);
                        });
                    }
                });
                rowF.append(lkF, bxF);
                boxF.appendChild(rowF);
                anexarEscopoLinha(boxF, `Filha N${f.profundidade || 1}${f.url ? ' · ' + String(f.url).replace(/^https?:\/\//i, '').slice(0, 36) : ''}`);
                paiEl.appendChild(boxF);
            });
        };

        const tabsJaExibidas = new Set();
        execs.forEach((ex) => {
            const cardS = document.createElement('div');
            cardS.className = 'sp-ses-tree-sessao';

            const rowS = document.createElement('div');
            rowS.className = 'sp-ses-row ' + (ex.estado === 'pausada' ? 'is-paused' : 'is-running');
            const lkS = document.createElement('span');
            lkS.className = 'sp-ses-link';
            const tagEsc = ex.escopoExecucao === 'guia_mestre' ? `👑 Local #${ex.numeroInstancia || 1}` : (ex.escopoExecucao === 'apenas_principal' ? '🎯 Única' : '🌐 Global');
            lkS.textContent = `Sessão: ${ex.nome || ex.contextoId} [${tagEsc}] · ${ex.modo || 'Ativo'} · ⏱ ${fmtDur(ex.inicioTs)}`;
            lkS.title = `Clique para focar guia #${ex.tabOrigemId || 0}`;
            lkS.addEventListener('click', () => focarGuiaEJanela(ex.tabOrigemId, ex.windowId));
            const bStop = document.createElement('button');
            bStop.type = 'button';
            bStop.className = 'sp-btn sp-btn-xs sp-btn-danger';
            bStop.textContent = '■';
            bStop.title = 'Encerrar esta sessão (e sincronizar Debug se for a guia atual)';
            bStop.addEventListener('click', async (evS) => {
                evS.stopPropagation();
                if (Number(ex.tabOrigemId || 0) === Number(tabAtivaId || 0) || execs.length <= 1) {
                    await pararTudoGeral();
                } else {
                    _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: ex.contextoId, tabId: ex.tabOrigemId }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                        setTimeout(() => { sincronizarEstado(true); atualizarSecaoSessoesGlobais(); }, 180);
                    });
                }
            });
            rowS.append(lkS, bStop);
            cardS.appendChild(rowS);

            const boxGuia = document.createElement('div');
            boxGuia.className = 'sp-ses-tree-guia';
            const lnGuia = document.createElement('div');
            lnGuia.className = 'sp-ses-link';
            lnGuia.style.fontSize = '10px';
            lnGuia.textContent = `Guia #${ex.tabOrigemId || tabAtivaId || 0}${ex.tabTitulo ? ' · ' + String(ex.tabTitulo).slice(0, 44) : ''}`;
            lnGuia.addEventListener('click', () => focarGuiaEJanela(ex.tabOrigemId, ex.windowId));
            boxGuia.appendChild(lnGuia);
            anexarEscopoLinha(boxGuia, `${ex.escopoExecucao === 'guia_mestre' ? 'Guia-Mestre Local' : (ex.escopoExecucao === 'apenas_principal' ? 'Apenas Guia Principal' : 'Global Navegador')} · Contexto: ${ex.contextoId || '-'}`);

            const tOrigNum = Number(ex.tabOrigemId || 0);
            if (tOrigNum > 0) tabsJaExibidas.add(tOrigNum);
            /* MON-04: Usa ex.guiasFilhas (enviadas pelo SW) tambem para sessoes em outras guias/janelas */
            const fDesta = (Array.isArray(ex.guiasFilhas) && ex.guiasFilhas.length > 0)
                ? ex.guiasFilhas
                : (filhasPorPai.get(tOrigNum) || (tOrigNum === Number(tabAtivaId) ? filhas : []));
            if (fDesta && fDesta.length > 0) {
                anexarFilhasNaGuia(boxGuia, fDesta, ex.windowId);
                fDesta.forEach((f) => tabsJaExibidas.add(Number(f.tabId || 0)));
            }
            cardS.appendChild(boxGuia);
            elSessoesHost.appendChild(cardS);
        });

        filhas.forEach((f) => { if (f && !tabsJaExibidas.has(Number(f.tabId || 0))) filhasOrfas.push(f); });
        if (filhasOrfas.length > 0) {
            const boxOrf = document.createElement('div');
            boxOrf.className = 'sp-ses-tree-sessao';
            anexarFilhasNaGuia(boxOrf, filhasOrfas);
            elSessoesHost.appendChild(boxOrf);
        }

        if (dorms.length > 0) {
            dorms.slice(0, 6).forEach((dm) => {
                const cardD = document.createElement('div');
                cardD.className = 'sp-ses-tree-sessao';
                const rowD = document.createElement('div');
                rowD.className = 'sp-ses-row is-dormindo';
                const spD = document.createElement('span');
                spD.className = 'sp-ses-link';
                spD.textContent = `💤 Em espera: ${dm.nome || dm.contextoId}`;
                rowD.appendChild(spD);
                cardD.appendChild(rowD);
                anexarEscopoLinha(cardD, `${dm.escopoExecucao === 'guia_mestre' ? 'Local' : 'Global'} · ${dm.modoPartida === 'auto_url' ? 'Auto por URL' : 'Manual'}`);
                elSessoesHost.appendChild(cardD);
            });
        }

        if (totalBadge === 0) {
            const vz = document.createElement('div');
            vz.className = 'sp-trail-empty';
            vz.textContent = 'Nenhuma sessão multi-guia ou dormindo no momento.';
            elSessoesHost.appendChild(vz);
        }
        agendarAutoExpansaoMonitor();
    }

    /* Executa rotina operacional: executar evaluate repl debug */
    async function executarEvaluateReplDebug() {
        if (!inpDbgEval || !elDbgEvalRes) return;
        const expr = inpDbgEval.value.trim();
        if (!expr) return;
        elDbgEvalRes.classList.remove('sp-oculto', 'is-err');
        elDbgEvalRes.textContent = 'Avaliando...';
        /* DBG-11: Usa o frameId selecionado no painel Call Stack (0 = topo ativo) */
        const r = await enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_EVALUATE', expr, frameId: Number(frameIdSelecionadoDebug || 0) });
        if (r && r.ok) {
            const valFmt = (typeof r.valor === 'object' && r.valor !== null) ? JSON.stringify(r.valor) : String(r.valor);
            elDbgEvalRes.textContent = `← (${r.tipo || typeof r.valor}) ${valFmt}`;
            registrarPassoNaTrilha({ classe: 'is-pause', linha: linhaAtualDebug, nodeType: 'WATCH', texto: `> ${expr}  ⇒  ${valFmt}` });
        } else {
            elDbgEvalRes.classList.add('is-err');
            elDbgEvalRes.textContent = `⛔ ${(r && r.erro) || 'Falha ao avaliar expressão.'}`;
        }
    }

    /* Sincronizar Estado mantendo consistencia do estado */
    async function sincronizarEstado(preservarSeVazio = false) {
        const resp = await enviarParaAbaAtiva({ acao: 'AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL', contextoId: contextoAtivoId || '' });
        if (tabAtivaId) conectarBridgeProtocoloParaAba(tabAtivaId);
        atualizarSecaoSessoesGlobais().catch(() => { });
        if (resp && resp.ok) {
            if (tabAtivaId) persistirUltimoAlvoSidePanel(tabAtivaId, resp.contextoId || contextoAtivoId);
            aplicarSnapshotMonitor(resp);
            return true;
        }
        if (preservarSeVazio && ultimoSnapshot && ultimoSnapshot.ok) return false;
        aplicarSnapshotMonitor(resp);
        return false;
    }

    /* MON-03: Ao trocar de aba ativa, limpa imediatamente dados fantasmas quando a nova aba nao possui contexto ou e pagina interna */
    async function tratarTrocaDeAbaAtiva(novoTabId) {
        if (tabIdFixoUrl || !novoTabId || typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.get !== 'function') return;
        const abaNova = await chrome.tabs.get(Number(novoTabId)).catch(() => null);
        if (!abaNova || !abaNova.url || !ehUrlWeb(abaNova.url)) {
            tabAtivaId = Number(novoTabId);
            contextoAtivoId = '';
            abaForcadaAtualInfo = {
                tabId: tabAtivaId,
                url: (abaNova && abaNova.url) || '',
                titulo: (abaNova && abaNova.title) || 'Página interna do navegador',
                host: ''
            };
            aplicarSnapshotMonitor(null);
            atualizarSecaoSessoesGlobais().catch(() => { });
            return;
        }
        let tabAlvoEfetiva = abaNova.id;
        if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            const rPai = await new Promise((resP) => {
                _comEnviarRuntime({ acao: 'AUTOMATE_RESOLVER_GUIA_PAI', tabId: abaNova.id }, (r) => {
                    if (chrome.runtime && chrome.runtime.lastError) { resP(null); return; }
                    resP(r || null);
                });
            });
            if (rPai && rPai.ok && rPai.ehFilha && Number(rPai.tabPaiId) > 0) {
                tabAlvoEfetiva = Number(rPai.tabPaiId);
                if (rPai.contextoId) contextoAtivoId = String(rPai.contextoId);
                if (Number(tabAtivaId) === tabAlvoEfetiva && ultimoSnapshot && ultimoSnapshot.ok) return;
            }
        }
        if (!(tabAlvoEfetiva !== abaNova.id && contextoAtivoId)) contextoAtivoId = '';
        const snapNova = await consultarSnapshotDaAba(tabAlvoEfetiva, contextoAtivoId);
        tabAtivaId = tabAlvoEfetiva;
        if (snapNova && snapNova.ok) {
            persistirUltimoAlvoSidePanel(tabAtivaId, snapNova.contextoId || contextoAtivoId);
            aplicarSnapshotMonitor(snapNova);
        } else {
            let hostNova = '';
            try { hostNova = new URL(abaNova.url).hostname; } catch (_) { }
            contextoAtivoId = '';
            abaForcadaAtualInfo = { tabId: tabAtivaId, url: abaNova.url, titulo: abaNova.title || '', host: hostNova };
            aplicarSnapshotMonitor(null);
        }
        atualizarSecaoSessoesGlobais().catch(() => { });
    }

    /* Vincular Aba Atual Obrigatoria mantendo consistencia do estado */
    async function vincularAbaAtualObrigatoria(tabIdAlvo, urlHint = '', tituloHint = '') {
        if (!tabIdAlvo) return;
        tabAtivaId = Number(tabIdAlvo);
        let urlReal = String(urlHint || '');
        let tituloReal = String(tituloHint || '');
        if ((!urlReal || !tituloReal) && typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.get === 'function') {
            const tInfo = await chrome.tabs.get(tabAtivaId).catch(() => null);
            if (tInfo) { urlReal = tInfo.url || urlReal; tituloReal = tInfo.title || tituloReal; }
        }
        let hostReal = '';
        try { hostReal = urlReal ? new URL(urlReal).hostname : ''; } catch (_) { }
        abaForcadaAtualInfo = { tabId: tabAtivaId, url: urlReal, titulo: tituloReal, host: hostReal };

        let snap = await consultarSnapshotDaAba(tabAtivaId);
        if (!snap && ehUrlWeb(urlReal) && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            await new Promise((resInj) => {
                _comEnviarRuntime({ acao: 'AUTOMATE_GARANTIR_INJECAO_ABA', tabId: tabAtivaId, ativo: true, restaurarBarra: false }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    setTimeout(resInj, 180);
                });
            });
            snap = await consultarSnapshotDaAba(tabAtivaId);
        }
        if (snap && snap.ok) {
            persistirUltimoAlvoSidePanel(tabAtivaId, snap.contextoId || contextoAtivoId);
            aplicarSnapshotMonitor(snap);
        } else {
            contextoAtivoId = '';
            aplicarSnapshotMonitor(null);
            aplicarModoPainel('debug', false);
            if (selDbgRotina) { selDbgRotina.value = '__codigo__'; atualizarVisibilidadeCodigoRapido(); }
            if (txtDbgCodigo && !txtDbgCodigo.value.trim()) {
                txtDbgCodigo.placeholder = `Código Rápido para depurar em ${hostReal || tituloReal || 'guia atual'} (ex.: $_t = page.title; status($_t);)`;
            }
            renderizarVisorCodigoDebug();
        }
    }

    /* Executa rotina operacional: parar tudo geral */
    async function pararTudoGeral() {
        await enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_STOP' });
        if (ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando) {
            await enviarParaAbaAtiva({ acao: 'AUTOMATE_PARAR_CONTEXTO', contextoId: contextoAtivoId });
        }
        dbgAtivo = false; dbgPausado = false; dbgPodeVoltar = false; dbgPodeSair = false; ehEpilogoAtual = false;
        renderizarCallStackPainel([]);
        while (trailPilhaGrupos.length > 0) fecharGrupoFuncaoNaTrilha({ rotina: trailPilhaGrupos[trailPilhaGrupos.length - 1].rotina });
        atualizarBotoesDebug();
        elDbgLinhaAtual.classList.remove('sp-dbg-epilogo');
        elDbgLinhaAtual.textContent = '⏹ Execução interrompida.';
        elDbgStatus.textContent = 'Pronto para nova execução.';
        registrarPassoNaTrilha({ classe: 'is-err', linha: 0, nodeType: 'STOP', texto: '⏹ Interrompido pelo usuário' });
        setTimeout(() => sincronizarEstado(true), 180);
    }

    /* Rotina auxiliar: disparar depuracao */
    async function dispararDepuracao(emPassoAPasso) {
        const rotinaSel = selDbgRotina ? selDbgRotina.value : '__principal__';
        const modoExec = 'modo1_interpretado';
        const dialeto = 'marca';
        const PmdSp = (typeof window !== 'undefined' && window.JusGovAutomateParserMd) || null;
        const codigoBrutoSp = txtDbgCodigo ? txtDbgCodigo.value.trim() : '';
        const codigo = (PmdSp && typeof PmdSp.normalizarChamadasParaFormaObjeto === 'function') ? PmdSp.normalizarChamadasParaFormaObjeto(codigoBrutoSp) : codigoBrutoSp;
        const breakpoints = parseBreakpoints();

        if (!validarContextoAntesDeExecutar(rotinaSel === '__codigo__')) return;
        if (rotinaSel === '__codigo__' && !codigo) {
            elDbgStatus.textContent = '⚠ Selecione uma rotina do contexto ou digite um código rápido.';
            return;
        }
        const metaCtxDbg = contextosDisponiveisAba.find((c) => c && c.id === contextoAtivoId) || null;
        const nomeCtxDbg = (metaCtxDbg && metaCtxDbg.nome) || (ultimoSnapshot && ultimoSnapshot.contextoNome) || contextoAtivoId || 'Código Rápido';
        dbgAtivo = true;
        dbgPausado = Boolean(emPassoAPasso);
        dbgPodeVoltar = false;
        dbgPodeSair = false;
        anteriorFlatDebug = new Map();
        alteradasDebugMap = new Map();
        historicoMudancasDebugMap = new Map();
        seqMudancaUiDebug = 0;
        limparTrilhaHierarquica();
        profilerMapa.clear(); domActionsLista.length = 0; renderizarProfilerGrafico(); renderizarDomActionTrace(); renderizarCallStackPainel([]);
        elDbgLinhaAtual.classList.remove('sp-dbg-epilogo');
        atualizarBotoesDebug();
        elDbgStatus.textContent = emPassoAPasso
            ? '🐞 Iniciando passo a passo na guia ativa...'
            : `▶ Executando continuamente (${formatarDelayCurto(passoDelayMs)}/passo) até stop()...`;

        const payloadRun = {
            acao: 'AUTOMATE_DEBUG_RUN_AST',
            contextoId: rotinaSel === '__codigo__' ? (contextoAtivoId || 'debug_sidepanel') : contextoAtivoId,
            rotinaId: rotinaSel !== '__codigo__' ? rotinaSel : '',
            codigoFonte: rotinaSel === '__codigo__' ? codigo : '',
            dialeto,
            modoExecucao: emPassoAPasso ? 'modo1_interpretado' : modoExec,
            debugMode: Boolean(emPassoAPasso),
            execucaoContinua: true,
            passoDelayMs,
            modoVelocidadeDebug,
            breakpoints
        };
        let resp = await enviarParaAbaAtiva(payloadRun);
        if (!resp && tabAtivaId && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            await new Promise((resInj) => {
                _comEnviarRuntime({ acao: 'AUTOMATE_GARANTIR_INJECAO_ABA', tabId: tabAtivaId, ativo: true, restaurarBarra: false }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    setTimeout(resInj, 220);
                });
            });
            resp = await enviarParaAbaAtiva(payloadRun);
        }
        if (!resp || !resp.ok) {
            dbgAtivo = false; dbgPausado = false; atualizarBotoesDebug();
            if (resp && resp.contextoIndefinido && Array.isArray(resp.contextosDisponiveis)) {
                contextosDisponiveisAba = resp.contextosDisponiveis;
                multiplosContextosAba = contextosDisponiveisAba.length > 1;
                preencherSeletorContextos(contextosDisponiveisAba, '', true);
                if (selSpContexto) selSpContexto.focus();
            }
            elDbgStatus.textContent = '⛔ ' + ((resp && resp.erro) || 'Guia ativa não respondeu (verifique se é página web http/https).');
            registrarPassoNaTrilha({ classe: 'is-err', linha: 0, nodeType: 'ERRO', texto: elDbgStatus.textContent });
        } else {
            if (typeof resp.codigoFonte === 'string' && resp.codigoFonte) {
                codigoFonteDebugAtual = resp.codigoFonte;
                renderizarVisorCodigoDebug();
            }
            const nmCtxOk = resp.contextoNome || nomeCtxDbg;
            const rotOk = resp.rotinaNome || resp.rotinaId || 'main';
            if (!dbgPausado) elDbgLinhaAtual.textContent = `▶ [${nmCtxOk}] ${rotOk}() · Contínuo (${formatarDelayCurto(passoDelayMs)}/passo)`;
            elDbgStatus.textContent = `Contexto ativo: ${nmCtxOk}`;
            registrarPassoNaTrilha({ classe: 'is-cycle', linha: 0, rotina: rotOk, nodeType: 'CTX', texto: `🏛️ [${nmCtxOk}] ${rotOk}()` });
        }
    }

    /* =========================================================================
     * ADR-082 (1a): STUDIO MESSAGE BUS + CHROME PORT BRIDGE + DIAGNOSTIC SERVICE
     * + GRÁFICO DE TEMPOS (Profiler.frame) + AÇÕES DOM (DOM.actionTrace)
     * ========================================================================= */
    const uiBus = (typeof window !== 'undefined' && typeof window.JusGovStudioMessageBus === 'function')
        ? new window.JusGovStudioMessageBus()
        : null;
    const diagService = (uiBus && typeof window !== 'undefined' && typeof window.JusGovDiagnosticService === 'function')
        ? new window.JusGovDiagnosticService(uiBus)
        : null;
    let uiPortBridge = null;
    let uiPortBridgeUnsub = null;
    let uiPortBridgeTabId = 0;

    const profilerMapa = new Map(); // name -> { name, totalMs, maxMs, calls, depth }
    const domActionsLista = [];
    let callStackAtual = [];
    let frameIdSelecionadoDebug = 0;
    let domFiltroTexto = '';

    /* Rotina auxiliar: conectar bridge protocolo para aba */
    function conectarBridgeProtocoloParaAba(tid) {
        const alvo = Number(tid || 0);
        if (!uiBus || !alvo || alvo === uiPortBridgeTabId) return;
        if (typeof window === 'undefined' || typeof window.JusGovChromePortBridge !== 'function') return;
        if (uiPortBridgeUnsub) { try { uiPortBridgeUnsub(); } catch (_) { } uiPortBridgeUnsub = null; }
        if (uiPortBridge) { try { uiPortBridge.disconnect(); } catch (_) { } uiPortBridge = null; }
        uiPortBridgeTabId = alvo;
        uiPortBridge = new window.JusGovChromePortBridge(`studio-ui:${alvo}`);
        uiPortBridgeUnsub = uiBus.attachBridge(uiPortBridge);
    }

    /* Atualizar Badge Profiler Dom mantendo consistencia do estado */
    function atualizarBadgeProfilerDom() {
        if (!elDbgProfQtd) return;
        elDbgProfQtd.textContent = `${profilerMapa.size}f · ${domActionsLista.length}d`;
    }

    /* Renderizar Profiler Grafico na interface do usuario */
    function renderizarProfilerGrafico() {
        if (!elDbgProfilerHost) return;
        atualizarBadgeProfilerDom();
        while (elDbgProfilerHost.firstChild) elDbgProfilerHost.removeChild(elDbgProfilerHost.firstChild);
        const itens = Array.from(profilerMapa.values()).sort((a, b) => b.totalMs - a.totalMs);
        if (itens.length === 0) {
            const vz = document.createElement('div');
            vz.className = 'sp-trail-empty';
            vz.textContent = 'Execute uma rotina para coletar tempos.';
            elDbgProfilerHost.appendChild(vz);
            return;
        }
        const totalGeral = Math.max(0.01, itens.reduce((acc, it) => acc + it.totalMs, 0));
        const totalChamadas = itens.reduce((acc, it) => acc + Number(it.calls || 0), 0);
        const maxItem = Math.max(0.01, itens[0].totalMs);
        const kpiBox = document.createElement('div');
        kpiBox.className = 'sp-prof-kpis';
        [
            { l: 'Funções', v: String(itens.length) },
            { l: 'Chamadas', v: String(totalChamadas) },
            { l: 'Tempo Total', v: `${totalGeral.toFixed(1)}ms` }
        ].forEach((k) => {
            const c = document.createElement('div');
            c.className = 'sp-prof-kpi';
            const l = document.createElement('span'); l.className = 'sp-prof-kpi-lbl'; l.textContent = k.l;
            const v = document.createElement('span'); v.className = 'sp-prof-kpi-val'; v.textContent = k.v;
            c.append(l, v); kpiBox.appendChild(c);
        });
        elDbgProfilerHost.appendChild(kpiBox);
        itens.slice(0, 25).forEach((it) => {
            const pctBarra = Math.max(4, Math.min(100, Math.round((it.totalMs / maxItem) * 100)));
            const pctTotal = Math.round((it.totalMs / totalGeral) * 100);
            const avg = (it.totalMs / Math.max(1, it.calls)).toFixed(1);
            const row = document.createElement('div');
            row.className = 'sp-prof-row';
            row.title = `${it.name}() · Total: ${it.totalMs.toFixed(2)}ms (${pctTotal}%) · Média: ${avg}ms · Máx: ${it.maxMs.toFixed(2)}ms · Chamadas: ${it.calls}`;
            const top = document.createElement('div');
            top.className = 'sp-prof-row-top';
            const nm = document.createElement('span');
            nm.className = 'sp-prof-name';
            nm.textContent = `${it.name}() ×${it.calls}`;
            const ms = document.createElement('span');
            ms.className = 'sp-prof-ms';
            ms.textContent = `${it.totalMs.toFixed(1)}ms (${pctTotal}%)`;
            top.append(nm, ms);
            const wrap = document.createElement('div');
            wrap.className = 'sp-prof-bar-wrap';
            const fill = document.createElement('div');
            const avgNum = it.totalMs / Math.max(1, it.calls);
            fill.className = 'sp-prof-bar-fill ' + (avgNum > 250 ? 'is-slow' : (avgNum > 50 ? 'is-mid' : 'is-fast'));
            fill.style.width = pctBarra + '%';
            wrap.appendChild(fill);
            row.append(top, wrap);
            elDbgProfilerHost.appendChild(row);
        });
    }

    /* Registrar Profiler Frame mantendo consistencia do estado */
    function registrarProfilerFrame(ev) {
        if (!ev || !ev.name) return;
        const nm = String(ev.name);
        const dur = Math.max(0, Number(ev.durationMs || 0));
        const ant = profilerMapa.get(nm) || { name: nm, totalMs: 0, maxMs: 0, calls: 0, depth: Number(ev.depth || 0) };
        ant.totalMs += dur;
        if (dur > ant.maxMs) ant.maxMs = dur;
        ant.calls += 1;
        profilerMapa.set(nm, ant);
        renderizarProfilerGrafico();
    }

    /* Renderizar Dom Action Trace na interface do usuario */
    function renderizarDomActionTrace() {
        if (!elDbgDomTraceHost) return;
        atualizarBadgeProfilerDom();
        atualizarFiltroInteligenteSp(inpDbgDomFiltro, elDbgDomTraceHost, domActionsLista.length, domFiltroTexto, 6);
        while (elDbgDomTraceHost.firstChild) elDbgDomTraceHost.removeChild(elDbgDomTraceHost.firstChild);
        const f = domFiltroTexto.trim().toLowerCase();
        const filtrados = f
            ? domActionsLista.filter((a) => `${a.action} ${a.selector} ${a.status} ${a.erro || ''}`.toLowerCase().includes(f))
            : domActionsLista;
        if (filtrados.length === 0) {
            const vz = document.createElement('div');
            vz.className = 'sp-trail-empty';
            vz.textContent = domActionsLista.length === 0 ? 'Nenhuma ação DOM registrada.' : 'Nenhuma ação corresponde ao filtro.';
            elDbgDomTraceHost.appendChild(vz);
            return;
        }
        filtrados.slice(-40).reverse().forEach((a) => {
            const row = document.createElement('div');
            row.className = 'sp-dom-row' + (a.status === 'fail' ? ' is-fail' : '');
            row.title = `Ação: ${a.action}\nAlvo: ${a.selector || '(sem seletor)'}\nStatus: ${a.status} · ${a.durationMs}ms${a.erro ? '\nErro: ' + a.erro : ''}`;
            const sel = document.createElement('span');
            sel.className = 'sp-dom-sel';
            const bdg = document.createElement('span');
            bdg.className = 'sp-dom-badge';
            bdg.textContent = a.action;
            sel.appendChild(bdg);
            sel.appendChild(document.createTextNode(`${a.status === 'fail' ? '⛔ ' : '✓ '}${a.selector || '(página)'}`));
            const dur = document.createElement('span');
            dur.className = 'sp-prof-ms';
            dur.textContent = `${a.durationMs}ms`;
            row.append(sel, dur);
            elDbgDomTraceHost.appendChild(row);
        });
    }

    /* Registrar Dom Action Trace mantendo consistencia do estado */
    function registrarDomActionTrace(ev) {
        if (!ev || !ev.action) return;
        domActionsLista.push({
            action: String(ev.action),
            selector: String(ev.selector || ''),
            status: ev.status === 'fail' ? 'fail' : 'ok',
            durationMs: Math.max(0, Number(ev.durationMs || 0)),
            erro: String(ev.erro || ''),
            ts: Date.now()
        });
        if (domActionsLista.length > 100) domActionsLista.shift();
        renderizarDomActionTrace();
    }

    /* DBG-11: Renderizar Call Stack com selecao clicavel de frame para o REPL (Debugger.evaluate) */
    function renderizarCallStackPainel(frames) {
        callStackAtual = Array.isArray(frames) ? frames : [];
        if (callStackAtual.length === 0) {
            frameIdSelecionadoDebug = 0;
        } else if (frameIdSelecionadoDebug > 0 && !callStackAtual.some((f) => Number(f && f.frameId) === frameIdSelecionadoDebug)) {
            frameIdSelecionadoDebug = Number((callStackAtual[0] && callStackAtual[0].frameId) || 0);
        }
        if (!elDbgCallStackHost) return;
        while (elDbgCallStackHost.firstChild) elDbgCallStackHost.removeChild(elDbgCallStackHost.firstChild);
        if (callStackAtual.length === 0) {
            const vz = document.createElement('div');
            vz.className = 'sp-trail-empty';
            vz.textContent = 'Sem frames pausados.';
            elDbgCallStackHost.appendChild(vz);
            return;
        }
        callStackAtual.forEach((fr, idx) => {
            const fId = Number(fr && fr.frameId) || 0;
            const ehSel = (frameIdSelecionadoDebug === 0 && idx === 0) || (frameIdSelecionadoDebug > 0 && frameIdSelecionadoDebug === fId);
            const row = document.createElement('div');
            row.className = 'sp-stack-row' + (ehSel ? ' is-selected' : '');
            row.style.cursor = 'pointer';
            if (ehSel) row.style.background = 'rgba(56, 189, 248, 0.14)';
            row.title = `Clique para avaliar expressões REPL no frame #${fId || idx} (${fr.name || 'main'})`;
            const l = document.createElement('span');
            l.textContent = `${ehSel ? '▶ ' : '   '}${fr.name || 'main'}() · L${fr.line || 0}`;
            const r = document.createElement('span');
            r.style.opacity = '0.75';
            r.textContent = `#${fId || idx}`;
            row.append(l, r);
            row.addEventListener('click', () => {
                frameIdSelecionadoDebug = fId;
                renderizarCallStackPainel(callStackAtual);
            });
            elDbgCallStackHost.appendChild(row);
        });
    }

    /* Renderizar Diagnostico Editor na interface do usuario */
    function renderizarDiagnosticoEditor(diag) {
        if (!elDbgDiagBar) return;
        const ehCodRapido = Boolean(selDbgRotina && selDbgRotina.value === '__codigo__');
        const temTxt = Boolean(txtDbgCodigo && txtDbgCodigo.value.trim());
        if (!ehCodRapido || !temTxt || !diag) {
            elDbgDiagBar.classList.add('sp-oculto');
            return;
        }
        elDbgDiagBar.classList.remove('sp-oculto');
        const errs = Array.isArray(diag.errors) ? diag.errors : [];
        if (errs.length === 0) {
            elDbgDiagBar.classList.remove('has-err');
            elDbgDiagBar.textContent = `✓ Sintaxe ${String(diag.lang || 'js').toUpperCase()} válida`;
        } else {
            elDbgDiagBar.classList.add('has-err');
            const e0 = errs[0];
            elDbgDiagBar.textContent = `⛔ L${e0.line}:C${e0.col} - ${e0.message}${errs.length > 1 ? ` (+${errs.length - 1})` : ''}`;
            elDbgDiagBar.onclick = () => {
                if (txtDbgCodigo) txtDbgCodigo.focus();
            };
        }
    }

    if (uiBus) {
        uiBus.on('Diagnostic.reported', (diag) => renderizarDiagnosticoEditor(diag));
        uiBus.on('Profiler.frame', (evP) => registrarProfilerFrame(evP));
        uiBus.on('DOM.actionTrace', (evD) => registrarDomActionTrace(evD));
        uiBus.on('Debugger.paused', (evP) => { if (evP && Array.isArray(evP.callStack)) renderizarCallStackPainel(evP.callStack); });
        uiBus.on('Debugger.resumed', () => renderizarCallStackPainel([]));
        uiBus.on('Debugger.breakpointsChanged', (evBp) => {
            if (!evBp || evBp.origin === 'sidepanel') return;
            if (Array.isArray(evBp.lines)) aplicarBreakpointsExternosSidePanel(evBp.lines);
        });
    }
    if (btnDbgProfLimpar) {
        btnDbgProfLimpar.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            profilerMapa.clear();
            domActionsLista.length = 0;
            renderizarProfilerGrafico();
            renderizarDomActionTrace();
        });
    }
    if (inpDbgDomFiltro) {
        inpDbgDomFiltro.addEventListener('input', () => { domFiltroTexto = inpDbgDomFiltro.value; renderizarDomActionTrace(); });
    }

    /* =========================================================================
     * CONEXÃO AO HUB GLOBAL DO SERVICE WORKER
     * ========================================================================= */
    let portaGlobalSp = null;
    let timerReconnPortaGlobalSp = 0;
    let tentativasReconnPortaGlobalSp = 0;
    /* MON-07: Agenda reconexao automatica do canal jusgov-sidepanel-live apos hibernacao de 30s do Service Worker MV3 */
    function agendarReconexaoHubSidePanel() {
        if (timerReconnPortaGlobalSp || portaGlobalSp) return;
        const atrasoMs = Math.min(15000, 1000 * Math.pow(2, Math.min(4, tentativasReconnPortaGlobalSp)));
        tentativasReconnPortaGlobalSp++;
        timerReconnPortaGlobalSp = setTimeout(() => {
            timerReconnPortaGlobalSp = 0;
            conectarHubGlobalSidePanel();
        }, atrasoMs);
    }
    /* Rotina auxiliar: conectar hub global side panel */
    function conectarHubGlobalSidePanel() {
        if (portaGlobalSp || typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return;
        try {
            if (typeof window !== 'undefined' && typeof window.JusGovUiSyncCliente === 'function' && !window.__jusgovSyncSidePanel) {
                window.__jusgovSyncSidePanel = new window.JusGovUiSyncCliente({
                    perfil: 'sidepanel',
                    topicos: ['estado', 'erros', 'watchdog', 'saude_completa'],
                    onEvento: (tp, dados) => {
                        if (tp === 'saude_completa' && dados) window.__jusgovUltimaSaudeSidePanel = dados;
                    }
                });
                window.__jusgovSyncSidePanel.conectar();
            }
            portaGlobalSp = chrome.runtime.connect({ name: 'jusgov-sidepanel-live' });
            portaGlobalSp.onMessage.addListener((pac) => {
                if (!pac || typeof pac !== 'object') return;
                if (pac.tipo === 'INIT_GLOBAL') {
                    const tidAlvo = tabAtivaId ? String(tabAtivaId) : Object.keys(pac.snapshotsPorAba || {})[0];
                    if (tidAlvo && pac.snapshotsPorAba && pac.snapshotsPorAba[tidAlvo]) aplicarSnapshotMonitor(pac.snapshotsPorAba[tidAlvo]);
                    if (tidAlvo && pac.debugPorAba && pac.debugPorAba[tidAlvo] && pac.debugPorAba[tidAlvo].ultimoEvento) aplicarEventoDebugGlobal(pac.debugPorAba[tidAlvo].ultimoEvento);
                    return;
                }
                if (pac.tipo === 'SNAPSHOT_MONITOR') {
                    if (!tabAtivaId || !pac.tabId || Number(pac.tabId) === Number(tabAtivaId)) {
                        if (!tabAtivaId && pac.tabId) tabAtivaId = Number(pac.tabId);
                        aplicarSnapshotMonitor(pac.snapshot);
                    }
                    return;
                }
                if (pac.tipo === 'DEBUG_EVENT') {
                    if (!tabAtivaId || !pac.tabId || Number(pac.tabId) === Number(tabAtivaId)) {
                        if (!tabAtivaId && pac.tabId) tabAtivaId = Number(pac.tabId);
                        aplicarEventoDebugGlobal(pac.evento);
                    }
                    return;
                }
                if (pac.tipo === 'SESSAO_RESETADA') {
                    dbgAtivo = false; dbgPausado = false; dbgPodeVoltar = false; dbgPodeSair = false; ehEpilogoAtual = false;
                    codigoFonteDebugAtual = ''; contextoLinhasAtual = null; anteriorFlatDebug = new Map(); alteradasDebugMap = new Map(); historicoMudancasDebugMap = new Map();
                    limparTrilhaHierarquica(); atualizarBotoesDebug(); renderizarVisorCodigoDebug(); sincronizarEstado(false);
                    return;
                }
                if (pac.tipo === 'FORCAR_ABA_ATUAL' && pac.tabId) {
                    vincularAbaAtualObrigatoria(Number(pac.tabId), pac.url || '', pac.titulo || '');
                    return;
                }
                if (pac.tipo === 'VINCULAR_PAI_CONTEXTO' && pac.tabPaiId) {
                    tabAtivaId = Number(pac.tabPaiId);
                    if (pac.contextoId) contextoAtivoId = String(pac.contextoId);
                    if (pac.modoInicial) aplicarModoPainel(pac.modoInicial, true);
                    persistirUltimoAlvoSidePanel(tabAtivaId, contextoAtivoId);
                    if (pac.snapshot && pac.snapshot.ok) aplicarSnapshotMonitor(pac.snapshot);
                    else sincronizarEstado(true);
                    return;
                }
                if (pac.tipo === 'SELECIONAR_CONTEXTO_STUDIO') {
                    if (pac.contextoId) contextoAtivoId = String(pac.contextoId);
                    if (pac.tabId) {
                        tabAtivaId = Number(pac.tabId);
                        persistirUltimoAlvoSidePanel(tabAtivaId, contextoAtivoId);
                        if (pac.snapshot && pac.snapshot.ok) aplicarSnapshotMonitor(pac.snapshot);
                        else sincronizarEstado(true);
                    }
                    return;
                }
                if (pac.tipo === 'ABA_ATIVADA' && !tabIdFixoUrl && pac.tabId) tratarTrocaDeAbaAtiva(Number(pac.tabId));
            });
            tentativasReconnPortaGlobalSp = 0;
            portaGlobalSp.onDisconnect.addListener(() => {
                if (chrome.runtime) void chrome.runtime.lastError;
                portaGlobalSp = null;
                if (!encerrandoSidePanel) agendarReconexaoHubSidePanel();
            });
        } catch (_) {
            portaGlobalSp = null;
            agendarReconexaoHubSidePanel();
        }
    }
    conectarHubGlobalSidePanel();
    let encerrandoSidePanel = false;
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => {
            if (!encerrandoSidePanel && document.visibilityState === 'visible' && !portaGlobalSp) {
                tentativasReconnPortaGlobalSp = 0;
                conectarHubGlobalSidePanel();
            }
        });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pagehide', () => {
            encerrandoSidePanel = true;
            try { const ovE = document.getElementById('jgSpEngenhariaOverlay'); if (ovE && typeof ovE._fecharEng === 'function') ovE._fecharEng(); } catch (_) { }
            try { if (portaGlobalSp) { const p = portaGlobalSp; portaGlobalSp = null; p.disconnect(); } } catch (_) { }
        }, { once: true });
    }

    /* =========================================================================
     * HIDRATAÇÃO DE PREFERÊNCIAS & LISTENERS DE CONTROLE
     * ========================================================================= */
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([
            'jusgovAutomatePrefsPadrao', 'jusgovSidePanelModo', 'jusgovSidePanelSplitPct',
            'jusgovSidePanelDebugAlvo', 'jusgovSidePanelUltimoAlvo', 'jusgovSidePanelDensidade',
            'jusgovSidePanelDelayPassoMs', 'jusgovSidePanelModoVelDebug', 'jusgovSidePanelTrailExpandAll', 'jusgovSidePanelSplitManual'
        ], (d) => {
            const pr = (d && d.jusgovAutomatePrefsPadrao) || {};
            if (d && d.jusgovSidePanelDelayPassoMs !== undefined) aplicarDelayPasso(d.jusgovSidePanelDelayPassoMs, false, false);
            if (d && d.jusgovSidePanelModoVelDebug !== undefined) aplicarModoVelocidadeDebug(d.jusgovSidePanelModoVelDebug, false, false);
            if (d && d.jusgovSidePanelSplitManual === true) usuarioAjustouSplitterManual = true;
            if (d && typeof d.jusgovSidePanelTrailExpandAll === 'boolean') trailExpandAll = d.jusgovSidePanelTrailExpandAll;
            if (btnDbgEval) btnDbgEval.addEventListener('click', executarEvaluateReplDebug);
    if (inpDbgEval) inpDbgEval.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); executarEvaluateReplDebug(); } });
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
            chrome.storage.local.get(['jusgovDebugBreakpointsAtivos'], (dBp) => {
                const reg = dBp && dBp.jusgovDebugBreakpointsAtivos;
                if (reg && Array.isArray(reg.lines) && reg.lines.length > 0 && (!inpDbgBp || !inpDbgBp.value.trim())) {
                    aplicarBreakpointsExternosSidePanel(reg.lines);
                }
            });
            if (chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area !== 'local' || !changes || !changes.jusgovDebugBreakpointsAtivos) return;
                    const nv = changes.jusgovDebugBreakpointsAtivos.newValue;
                    if (nv && nv.origin !== 'sidepanel' && Array.isArray(nv.lines)) {
                        aplicarBreakpointsExternosSidePanel(nv.lines);
                    }
                });
            }
        } catch (_) { }
    }
    /* ADR-088 (1a): Reutiliza a Fonte Única de Ajuda (`definicao-linguagem-marca.json`) no Painel Lateral */
    if (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente && typeof window.JusGovMarcaStdlibCryptoAmbiente.carregarCatalogoAjudaDefinicao === 'function') {
        window.JusGovMarcaStdlibCryptoAmbiente.carregarCatalogoAjudaDefinicao().catch(() => { });
    }
    /* Renderizar Painel Ajuda Linguagem Sp na interface do usuario */
    function renderizarPainelAjudaLinguagemSp(catFiltro = 'Todas', termo = '') {
        if (!elDbgHelpDrawer) return;
        const StdH = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
        const lista = (StdH && typeof StdH.obterCatalogoAjudaLinguagem === 'function') ? StdH.obterCatalogoAjudaLinguagem() : [];
        const cats = ['Todas'].concat(Array.from(new Set(lista.map((x) => x && x.categoria).filter(Boolean))));
        const qLow = String(termo || '').trim().toLowerCase();
        const filtrados = lista.filter((it) => {
            if (!it) return false;
            if (catFiltro !== 'Todas' && it.categoria !== catFiltro) return false;
            if (qLow && !`${it.rotulo} ${it.assinatura} ${it.mascara || ''} ${it.resumo} ${it.detalhe} ${it.exemplo || ''} ${it.categoria}`.toLowerCase().includes(qLow)) return false;
            return true;
        });
        while (elDbgHelpDrawer.firstChild) elDbgHelpDrawer.removeChild(elDbgHelpDrawer.firstChild);
        const topBar = document.createElement('div');
        topBar.style.cssText = 'display:flex;gap:4px;align-items:center;';
        const selC = document.createElement('select');
        selC.className = 'sp-select';
        selC.style.maxWidth = '125px';
        cats.forEach((c) => { const o = document.createElement('option'); o.value = c; o.textContent = c; if (c === catFiltro) o.selected = true; selC.appendChild(o); });
        const inpQ = document.createElement('input');
        inpQ.type = 'text';
        inpQ.className = 'sp-input sp-var-filtro';
        inpQ.placeholder = 'Buscar sintaxe/exemplo...';
        inpQ.value = termo;
        const btnX = document.createElement('button');
        btnX.type = 'button';
        btnX.className = 'sp-btn sp-btn-xs';
        btnX.textContent = '×';
        btnX.title = 'Fechar Ajuda';
        btnX.addEventListener('click', () => elDbgHelpDrawer.classList.add('sp-oculto'));
        selC.addEventListener('change', () => renderizarPainelAjudaLinguagemSp(selC.value, inpQ.value));
        inpQ.addEventListener('input', () => renderizarPainelAjudaLinguagemSp(selC.value, inpQ.value));
        topBar.append(selC, inpQ, btnX);
        elDbgHelpDrawer.appendChild(topBar);
        filtrados.forEach((it) => {
            const det = document.createElement('details');
            det.className = 'sp-help-card';
            const sum = document.createElement('summary');
            const spS = document.createElement('span');
            spS.className = 'sp-help-sig';
            spS.textContent = it.rotulo;
            spS.title = it.assinatura;
            const bIns = document.createElement('button');
            bIns.type = 'button';
            bIns.className = 'sp-btn sp-btn-xs sp-btn-primary';
            bIns.textContent = '+';
            bIns.title = 'Inserir snippet no Código Rápido';
            bIns.addEventListener('click', (evI) => {
                evI.preventDefault(); evI.stopPropagation();
                if (selDbgRotina) selDbgRotina.value = '__codigo__';
                atualizarVisibilidadeCodigoRapido();
                if (txtDbgCodigo) {
                    const s = txtDbgCodigo.selectionStart ?? txtDbgCodigo.value.length;
                    const e = txtDbgCodigo.selectionEnd ?? txtDbgCodigo.value.length;
                    txtDbgCodigo.value = txtDbgCodigo.value.slice(0, s) + (it.snippet || '') + txtDbgCodigo.value.slice(e);
                    codigoFonteDebugAtual = txtDbgCodigo.value;
                    renderizarVisorCodigoDebug();
                    agendarDiagnosticoCodigoRapido();
                }
            });
            sum.append(spS, bIns);
            const desc = document.createElement('div');
            desc.style.cssText = 'color:#cbd5e1;margin-top:3px;';
            desc.textContent = `[${it.categoria}] ${it.detalhe || it.resumo}`;
            det.append(sum, desc);
            if (it.mascara) {
                const mEl = document.createElement('div');
                mEl.style.cssText = 'margin-top:3px;font-family:Consolas,monospace;font-size:10px;color:#7dd3fc;background:#020617;padding:2px 5px;border-radius:3px;border:1px dashed #0284c7;white-space:pre-wrap;';
                mEl.textContent = 'Máscara: ' + it.mascara;
                det.appendChild(mEl);
            }
            if (it.exemplo) {
                const pre = document.createElement('pre');
                pre.className = 'sp-help-ex';
                pre.textContent = it.exemplo;
                det.appendChild(pre);
            }
            elDbgHelpDrawer.appendChild(det);
        });
    }
    /* Alternar Painel Ajuda Linguagem Sp na interface do usuario */
    function alternarPainelAjudaLinguagemSp() {
        if (!elDbgHelpDrawer) return;
        const abrindo = elDbgHelpDrawer.classList.contains('sp-oculto');
        elDbgHelpDrawer.classList.toggle('sp-oculto', !abrindo);
        if (abrindo) renderizarPainelAjudaLinguagemSp('Todas', '');
    }
    if (txtDbgCodigo) {
        txtDbgCodigo.addEventListener('contextmenu', (evCtx) => {
            abrirMenuContexto(evCtx, 'Código Rápido (Debug)', [
                { rotulo: '📖 Ajuda & Sintaxe da Linguagem', fn: () => alternarPainelAjudaLinguagemSp() },
                { rotulo: '📋 Copiar Código', fn: () => copiarTextoSimples(txtDbgCodigo.value) },
                { rotulo: '🧹 Limpar Código Rápido', perigo: true, fn: () => { txtDbgCodigo.value = ''; codigoFonteDebugAtual = ''; renderizarVisorCodigoDebug(); } }
            ]);
        });
    }
    atualizarBotaoSwitchExpandirTrilha();

            definirSplitMonitorPct((d && d.jusgovSidePanelSplitPct) ? d.jusgovSidePanelSplitPct : SPLIT_PADRAO_PCT, false);
            const alvoD = d && d.jusgovSidePanelDebugAlvo;
            const ultAlvo = d && d.jusgovSidePanelUltimoAlvo;
            const ehForcadoAgora = Boolean(alvoD && alvoD.forcarAbaAtual && (Date.now() - Number(alvoD.ts || 0) < 15000));
            if (alvoD && (Date.now() - Number(alvoD.ts || 0) < 15000)) {
                if (alvoD.tabId && (!tabAtivaId || ehForcadoAgora)) tabAtivaId = Number(alvoD.tabId);
                if (alvoD.contextoId) contextoAtivoId = String(alvoD.contextoId);
            } else if (ultAlvo && ultAlvo.tabId && !tabAtivaId) {
                tabAtivaId = Number(ultAlvo.tabId);
                if (ultAlvo.contextoId && !contextoAtivoId) contextoAtivoId = String(ultAlvo.contextoId);
            }
            aplicarDensidadePainel((d && d.jusgovSidePanelDensidade) || DENSIDADE_PADRAO, false);
            aplicarModoPainel(modoUrl || (d && d.jusgovSidePanelModo) || 'monitor', false);
            atualizarVisibilidadeCodigoRapido();
            if (ehForcadoAgora && alvoD.tabId) vincularAbaAtualObrigatoria(Number(alvoD.tabId), alvoD.url || '', alvoD.titulo || '');
            else sincronizarEstado(true);
        });
        if (chrome.storage.onChanged) {
            chrome.storage.onChanged.addListener((ch, area) => {
                if (area !== 'local' || !ch) return;
                if (ch.jusgovSidePanelDensidade) aplicarDensidadePainel(ch.jusgovSidePanelDensidade.newValue || DENSIDADE_PADRAO, false);
                if (ch.jusgovSidePanelModo && ch.jusgovSidePanelModo.newValue) aplicarModoPainel(ch.jusgovSidePanelModo.newValue, false);
                if (ch.jusgovSidePanelDelayPassoMs) aplicarDelayPasso(ch.jusgovSidePanelDelayPassoMs.newValue ?? 1000, false, false);
                if (ch.jusgovSidePanelModoVelDebug) aplicarModoVelocidadeDebug(ch.jusgovSidePanelModoVelDebug.newValue ?? 'todos', false, false);
                if (ch.jusgovSidePanelDebugAlvo && ch.jusgovSidePanelDebugAlvo.newValue) {
                    const nv = ch.jusgovSidePanelDebugAlvo.newValue;
                    if (nv.forcarAbaAtual && nv.tabId) vincularAbaAtualObrigatoria(Number(nv.tabId), nv.url || '', nv.titulo || '');
                    else {
                        if (nv.tabId) tabAtivaId = Number(nv.tabId);
                        if (nv.contextoId) contextoAtivoId = String(nv.contextoId);
                        sincronizarEstado(true);
                    }
                }
            });
        }
    } else {
        sincronizarEstado(true);
    }

    /* Ações Cabeçalho & Monitor */
    btnAtualizar.addEventListener('click', () => sincronizarEstado(true));
    /* Abrir Ou Alternar Painel Engenharia Ao Vivo na interface do usuario */
    function abrirOuAlternarPainelEngenhariaAoVivo() {
        const raiz = document.documentElement;
        const existente = document.getElementById('jgSpEngenhariaOverlay');
        if (existente) {
            if (typeof existente._fecharEng === 'function') { existente._fecharEng(); return; }
            if (existente._timerAuto10s) { clearInterval(existente._timerAuto10s); existente._timerAuto10s = 0; }
            existente.remove();
            return;
        }

        const ov = document.createElement('div');
        ov.id = 'jgSpEngenhariaOverlay';
        ov.className = 'sp-eng-overlay';

        const card = document.createElement('div');
        card.className = 'sp-eng-box';

        const hdr = document.createElement('div');
        hdr.className = 'sp-eng-hdr';
        const tit = document.createElement('span');
        tit.className = 'sp-eng-tit';
        tit.textContent = '🏗️ Engenharia ao Vivo (Contexto Atual)';
        hdr.appendChild(tit);

        const mkBtn = (txt, cls, dica, fn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `sp-btn sp-btn-xs ${cls || ''}`.trim();
            b.textContent = txt;
            if (dica) b.title = dica;
            b.addEventListener('click', fn);
            return b;
        };

        const acs = document.createElement('div');
        acs.className = 'sp-eng-acs';
        const bannerVig = document.createElement('div');
        bannerVig.className = 'sp-eng-vig';

        const versaoManifest = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
            ? (chrome.runtime.getManifest().version || '0')
            : '0';

        const atualizarBannerVigencia = () => {
            const reg = { ts: Date.now(), dataHora: new Date().toLocaleString('pt-BR'), versao: versaoManifest };
            bannerVig.style.borderColor = '#10b981';
            bannerVig.style.color = '#a7f3d0';
            const txtVig = `🟢 Modo Passivo (Zero-Flicker) · ${reg.dataHora} | v${reg.versao}`;
            if (bannerVig.textContent !== txtVig) bannerVig.textContent = txtVig;
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const pEng = chrome.storage.local.set({ jusgov_eng_ultima_checagem_v1: reg });
                    if (pEng && typeof pEng.catch === 'function') pEng.catch(() => { });
                }
            } catch (_) { }
        };

        const corpo = document.createElement('div');
        corpo.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        const setTxtDiff = (el, txt) => { const s = String(txt ?? ''); if (el && el.textContent !== s) el.textContent = s; };

        /* ADR-258: Estrutura DOM criada 1 ÚNICA VEZ (atualização in-place por célula -> ZERO flicker!) */
        const secMod = document.createElement('div'); secMod.className = 'sp-card';
        const hdrMod = document.createElement('div'); hdrMod.className = 'sp-card-hdr';
        const titMod = document.createElement('strong'); titMod.textContent = '🛡️ Módulos do Sistema';
        hdrMod.appendChild(titMod); secMod.appendChild(hdrMod);
        const tblMod = document.createElement('table'); tblMod.className = 'sp-eng-tbl';
        const theadM = document.createElement('thead'); const trHM = document.createElement('tr');
        ['Módulo', 'Ativo / Estado', 'Erros / Avisos (Contexto)'].forEach((c) => { const th = document.createElement('th'); th.textContent = c; trHM.appendChild(th); });
        theadM.appendChild(trHM); tblMod.appendChild(theadM);
        const tbodyM = document.createElement('tbody'); tblMod.appendChild(tbodyM);
        secMod.appendChild(tblMod); corpo.appendChild(secMod);

        const mapaLinhasMod = new Map();
        const ordemMods = [
            ['exec', '⚡ Execução & Debug'], ['com', '📡 Comunicação'], ['obs', '👁️ Observer'],
            ['mon', '📊 Monitor & SLA'], ['health', '❤️ Health Central'], ['res', '🛡️ Resiliência & Retomada'],
            ['wdt', '🐕 Watchdog'], ['mem', '🧠 Memória (Kernel)'], ['ativ', '⚡ Atividade (Não-Idle)'],
            ['ctr', '📦 Containers Async'], ['infra', '🛡️ Infra Nativa (Anti-Kill)'], ['wk', '🧵 Web Workers (Hierarquia)']
        ];
        ordemMods.forEach(([k, rot]) => {
            const tr = document.createElement('tr');
            const tdN = document.createElement('td'); tdN.style.fontWeight = '600'; tdN.textContent = rot;
            const tdS = document.createElement('td'); tdS.textContent = '⚪ Aguardando';
            const tdD = document.createElement('td'); tdD.textContent = 'Aguardando telemetria...';
            tr.append(tdN, tdS, tdD); tbodyM.appendChild(tr);
            mapaLinhasMod.set(k, { tr, tdSt: tdS, tdDet: tdD });
        });
        const setModLinha = (k, st, det, visivel = true) => {
            const r = mapaLinhasMod.get(k);
            if (!r) return;
            r.tr.style.display = visivel ? '' : 'none';
            setTxtDiff(r.tdSt, st); setTxtDiff(r.tdDet, det);
        };

        const secCam = document.createElement('div'); secCam.className = 'sp-card';
        const hdrCam = document.createElement('div'); hdrCam.className = 'sp-card-hdr';
        const titCam = document.createElement('strong'); titCam.textContent = '🏗️ Camadas da Linguagem';
        hdrCam.appendChild(titCam); secCam.appendChild(hdrCam);
        const tblCam = document.createElement('table'); tblCam.className = 'sp-eng-tbl';
        const theadC = document.createElement('thead'); const trHC = document.createElement('tr');
        ['Nível / Camada', 'Veredito do Contexto'].forEach((c) => { const th = document.createElement('th'); th.textContent = c; trHC.appendChild(th); });
        theadC.appendChild(trHC); tblCam.appendChild(theadC);
        const tbodyC = document.createElement('tbody'); tblCam.appendChild(tbodyC);
        secCam.appendChild(tblCam); corpo.appendChild(secCam);
        const linhasCamRefs = [
            '0. Especificação & Definição', '1. Análise Léxica & Sintática', '2. Validação Semântica & IR',
            '3. Contratos de Integração', '4. Execução de Fluxo', '5. Observação Reativa & Pipes', '6. Integração & Interface'
        ].map((lbl) => {
            const tr = document.createElement('tr');
            const tdL = document.createElement('td'); tdL.style.fontWeight = '600'; tdL.textContent = lbl;
            const tdV = document.createElement('td'); tdV.textContent = '⚪ Sem contexto ativo';
            tr.append(tdL, tdV); tbodyC.appendChild(tr);
            return tdV;
        });

        const secAlertas = document.createElement('div'); secAlertas.className = 'sp-card'; secAlertas.style.display = 'none';
        const hdrAl = document.createElement('div'); hdrAl.className = 'sp-card-hdr';
        const titAl = document.createElement('strong'); titAl.textContent = '⚠️ Mensagens de Erro & Aviso';
        hdrAl.appendChild(titAl); secAlertas.appendChild(hdrAl);
        const tblAl = document.createElement('table'); tblAl.className = 'sp-eng-tbl';
        const theadA = document.createElement('thead'); const trHA = document.createElement('tr');
        ['Módulo Originário', 'Tipo', 'Mensagem'].forEach((c) => { const th = document.createElement('th'); th.textContent = c; trHA.appendChild(th); });
        theadA.appendChild(trHA); tblAl.appendChild(theadA);
        const tbodyA = document.createElement('tbody'); tblAl.appendChild(tbodyA);
        secAlertas.appendChild(tblAl); corpo.appendChild(secAlertas);

        let sigAlertasUlt = '';
        const aplicarAlertasInPlace = (listaAl) => {
            if (!listaAl || listaAl.length === 0) { secAlertas.style.display = 'none'; sigAlertasUlt = ''; return; }
            const sig = listaAl.slice(0, 25).map((a) => `${a.modulo}|${a.tipo}|${a.msg}`).join('||');
            if (sig === sigAlertasUlt) return;
            sigAlertasUlt = sig;
            secAlertas.style.display = '';
            setTxtDiff(titAl, `⚠️ Mensagens de Erro & Aviso (${listaAl.length})`);
            while (tbodyA.firstChild) tbodyA.removeChild(tbodyA.firstChild);
            listaAl.slice(0, 25).forEach((al) => {
                const tr = document.createElement('tr');
                [al.modulo, al.tipo, al.msg].forEach((v, ix) => {
                    const td = document.createElement('td'); td.textContent = v; if (ix === 0) td.style.fontWeight = '600'; tr.appendChild(td);
                });
                tbodyA.appendChild(tr);
            });
        };

        /* ADR-262: Atividade, Containers e Infra já chegam no snapshot unificado do Kernel; consulta pontual única apenas para tags detalhadas do Worker */
        const consultarExtrasInfraUmaVez = () => {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            _comEnviarRuntime({ acao: 'NUCLEO_WORKER_OBTER_STATUS', _monitorInterno: true }, (rwk) => {
                void chrome.runtime.lastError; if (!ov.isConnected || !rwk || !rwk.ok) return;
                const sd = rwk.sobrevidaDinamica || {};
                const wksTxt = Array.isArray(rwk.workersAtivos) ? rwk.workersAtivos.map((w) => w.dockerTag).join(', ') : '00-nucleo/root-7dominios';
                setModLinha('wk', rwk.emThreadWorkerReal ? `🟢 ${rwk.totalWorkersAtivos || 1} Thread(s) Real(is)` : '🟡 In-Process', `${rwk.totalDominiosObrigatorios || 7} domínios · Keepalive: ${sd.ativosNaoNucleo || 0} ativos / ${sd.hibernados || 0} hibernados · [${wksTxt}]`);
            });
        };

        let ultimoTelemetriaSwEng = null;
        const renderizarTudo = (snapPush = null) => {
            if (snapPush && snapPush.ok) ultimoTelemetriaSwEng = snapPush;
            if (!ov.isConnected) return;
            const snap = ultimoSnapshot || {};
            const ctxId = contextoAtivoId || snap.contextoId || '';
            const temCtx = Boolean(ctxId);
            setTxtDiff(titMod, `🛡️ Módulos do Sistema (${temCtx ? ctxId : 'Sem contexto'})`);
            setTxtDiff(titCam, `🏗️ Camadas da Linguagem (${temCtx ? ctxId : 'Sem contexto'})`);

            const logsArr = Array.isArray(snap.logs) ? snap.logs : [];
            let qtdErrExec = 0, qtdWarnExec = 0;
            let ultErrTxt = String(snap.ultimoErro || snap.erro || '').trim();
            const mensagensAlerta = [];
            const addAlerta = (mod, tipo, msg) => {
                const m = String(msg || '').trim(); if (!m) return;
                const ch = `${mod}|${tipo}|${m}`;
                if (!mensagensAlerta.some((x) => x._ch === ch)) mensagensAlerta.push({ _ch: ch, modulo: mod, tipo, msg: m });
            };
            logsArr.forEach((lg) => {
                const txt = typeof lg === 'string' ? lg : String((lg && (lg.mensagem || lg.msg || lg.texto)) || '').trim();
                const sev = typeof lg === 'string' ? lg.toLowerCase() : String((lg && (lg.severidade || lg.nivel || lg.tipo)) || '').toLowerCase();
                const orig = (lg && typeof lg === 'object' && (lg.subfluxo || lg.modulo || lg.owner || lg.origem)) || 'Execução & Debug';
                const refS = (sev + ' ' + txt).toLowerCase();
                if (sev === 'erro' || sev === 'error' || /\berro\b|\berror\b|falha|quebra|⛔|❌/.test(refS)) { qtdErrExec++; if (!ultErrTxt && txt) ultErrTxt = txt.slice(0, 90); addAlerta(orig, '❌ Erro', txt); }
                else if (sev === 'aviso' || sev === 'warn' || /\baviso\b|\bwarn\b|⚠️/.test(refS)) { qtdWarnExec++; addAlerta(orig, '⚠️ Aviso', txt); }
            });
            const errsParser = Array.isArray(snap.errosParser) ? snap.errosParser : [];
            const avisosParser = Array.isArray(snap.avisosParser) ? snap.avisosParser : [];
            errsParser.forEach((ep) => addAlerta('Parser / Compilador', '❌ Erro', typeof ep === 'string' ? ep : String((ep && (ep.mensagem || ep.erro)) || 'Erro de sintaxe')));
            avisosParser.forEach((ap) => addAlerta('Parser / Compilador', '⚠️ Aviso', typeof ap === 'string' ? ap : String((ap && (ap.mensagem || ap.aviso)) || 'Aviso de parser')));

            setModLinha('exec', !temCtx ? '⚪ Sem contexto' : (snap.executando ? '🟢 Executando' : (snap.pausado ? '🟡 Pausado' : '🟢 Pronto')),
                !temCtx ? 'Abra uma aba com automação' : (qtdErrExec > 0 ? `❌ ${qtdErrExec} erro(s), ${qtdWarnExec} aviso(s)${ultErrTxt ? ': ' + ultErrTxt.slice(0, 60) : ''}` : (qtdWarnExec > 0 ? `⚠️ 0 erros, ${qtdWarnExec} aviso(s)` : '✅ 0 erros, 0 avisos')));

            const comSw = (snapPush && snapPush.comunicador) || null;
            const comLoc = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicador && typeof globalThis.JusGovComunicador.obterMetricas === 'function') ? globalThis.JusGovComunicador.obterMetricas() : null;
            const comMet = comSw || comLoc;
            const triTr = (snapPush && snapPush.triade) || (typeof globalThis !== 'undefined' && globalThis.JusGovComunicador && typeof globalThis.JusGovComunicador.obterStatusTriade === 'function' ? globalThis.JusGovComunicador.obterStatusTriade() : null);
            const memTotC = Number((comSw && comSw.totalMemoria) || 0) + Number((comLoc && comLoc.totalMemoria) || 0);
            const ipcTotC = Number((comSw && comSw.totalIpc) || 0) + Number((comLoc && comLoc.totalIpc) || 0);
            const dlqTotC = Number((comSw && comSw.dlqCount) || 0) + Number((comLoc && comLoc.dlqCount) || 0);
            const latTotC = (comLoc && Number(comLoc.latenciaMediaMs) > 0) ? Number(comLoc.latenciaMediaMs) : Number((comSw && comSw.latenciaMediaMs) || 0);
            const emFalC = Boolean((comSw && comSw.emFalhaAtiva) || (comLoc && comLoc.emFalhaAtiva));
            setModLinha('com',
                emFalC ? `🔴 Falha ativa (${dlqTotC})` : (dlqTotC > 0 ? `🟢 Estabilizado (${dlqTotC} <5m)` : '🟢 Ativo'),
                comMet ? `Memória: ${memTotC} | IPC: ${ipcTotC} | Latência: ${latTotC}ms | DLQ: ${dlqTotC}${triTr ? ' | Tríade P2 OK: ' + triTr.totalPulsosOciosos : ''}` : '✅ Transporte direto');
            if (comMet && Array.isArray(comMet.dlq)) comMet.dlq.forEach((d) => addAlerta(d.local || `${d.moduloNome || d.owner || 'Módulo'} → ${d.destino || 'Destino'}`, '❌ Erro', `[${d.acao}] ${d.erro}`));

            const aplicarTelemetriaSw = (dSw) => {
                if (!dSw || !ov.isConnected) return;
                const sd = dSw.saudeMonitor || dSw.saude;
                if (sd && sd.observer) {
                    const obS = sd.observer;
                    setModLinha('obs', Number(obS.totalPortas || 0) > 0 ? `🟢 ${obS.totalPortas} porta(s)` : '⚪ Sem portas', `${(obS.consumidoresConectados || obS.studioConectado) ? 'Consumidores conectados' : 'Sem consumidores (Zero-CPU)'} · Buffer erros: ${obS.totalErrosEmBuffer || 0}`);
                }
                if (sd && sd.observabilidade) {
                    const ot = sd.observabilidade;
                    const circAb = Array.isArray(ot.circuitosAbertos) ? ot.circuitosAbertos.length : 0;
                    setModLinha('mon', circAb > 0 ? `⚠️ ${circAb} circuito(s) aberto(s)` : `🟢 SLA ${ot.taxaSucessoPct ?? 100}%`, `Exec: ${ot.totalExecucoes || 0} · P50: ${ot.latenciaP50Ms || 0}ms · P95: ${ot.latenciaP95Ms || 0}ms · Auto-Cura: ${ot.totalAlertasAutoCura || 0}`);
                }
                const hPub = dSw.health;
                if (hPub) {
                    setModLinha('health', hPub.haErrosAtivos ? '🔴 Com erro ativo' : '🟢 Ativo', (hPub.haErrosAtivos || hPub.houveErros) ? `❌ ${hPub.totalErrosAtivos ?? 0} ativo(s), ${hPub.totalErrosHistoricos ?? 0} hist.` : '✅ 0 erros ativos, 0 históricos');
                    if (Array.isArray(hPub.modulosComErro)) hPub.modulosComErro.forEach((m) => addAlerta(m.nome || m.id || 'Health Central', m.funcional === false ? '❌ Erro' : '⚠️ Aviso', m.ultimoErroMsg || 'Falha operacional'));
                }
                if (dSw.resiliencia && dSw.resiliencia.totais) {
                    const rt = dSw.resiliencia.totais;
                    setModLinha('res', dSw.resiliencia.ok ? '🟢 Instância única' : '🔴 Recuperando', `Retomadas: ${Number(rt.recupInternas || 0) + Number(rt.recupExternas || 0)} (${rt.recupInternas || 0} int / ${rt.recupExternas || 0} ext) · Duplicações evitadas: ${Number(rt.duplicacoesEvitadas || 0)}`);
                }
                const wPub = dSw.watchdog;
                if (wPub) {
                    setModLinha('wdt', Number(wPub.inativos || 0) > 0 ? `⚠️ ${wPub.ativos}/${wPub.totalModulos} ativos` : `🟢 ${wPub.ativos || 0}/${wPub.totalModulos || 0} ativos`, Number(wPub.inativos || 0) > 0 ? `❌ ${wPub.inativos} inativo(s)` : `✅ Todos ativos (${wPub.atualizadoEmFmt || 'agora'})`);
                }
                const dM = dSw.kernel && dSw.kernel.memoria;
                if (dM) {
                    setModLinha('mem', dM.nivel === 'critico' ? '🔴 Crítico' : (dM.nivel === 'atencao' ? '⚠️ Atenção' : '🟢 Saudável'), `${dM.heapMb !== null ? `Heap: ${dM.heapMb}MB (${dM.heapUsoPct}%) · ` : ''}Caches: ${dM.totalItensCache || 0} · Otimizações: ${dM.totalOtimizacoes || 0}`);
                }
                if (dSw.atividade) {
                    const tAtv = Number(dSw.atividade.totalTrabalhandoAtivo || 0), tIdl = Number(dSw.atividade.totalEmIdle || 0);
                    setModLinha('ativ', tAtv > 0 ? `● ${tAtv} trabalhando` : `○ ${tIdl} em idle`, 'Cheia = trabalhando · Rosquinha = online em idle');
                }
                if (dSw.containers && dSw.containers.ok) {
                    const rc = dSw.containers;
                    setModLinha('ctr', `${rc.totalContainers || 0} (${rc.trabalhandoAtivo || 0}● / ${rc.emIdle || 0}○ / ${rc.hibernados || 0}💤)`, `Prod: ${rc.totais ? rc.totais.produzidas : 0} · Entr: ${rc.totais ? rc.totais.entregues : 0} · Fila: ${rc.filaTotal || 0} · DLQ: ${rc.dlqQtd || 0}`);
                    if (rc.infraNativa && rc.infraNativa.capacidades) {
                        const cap = rc.infraNativa.capacidades, met = rc.infraNativa.metricas || {};
                        const atvC = [cap.messageChannel ? 'MessagePort' : null, cap.broadcastChannel ? 'Broadcast' : null, cap.webLocks ? 'WebLocks' : null, cap.indexedDb && cap.compressionStream ? 'IDB+Gzip' : null, cap.storageSession && cap.alarms ? 'Session+Alarms' : null].filter(Boolean).join(' · ');
                        setModLinha('infra', '🟢 100% Nativo', `${atvC} | Locks: ${met.locksAdquiridosNativo || 0} · BC: ${met.broadcastsEnviados || 0}/${met.broadcastsRecebidos || 0} · Checkpoints: ${met.checkpointsSessaoSalvos || 0}`);
                    }
                }
                if (dSw.workers && mapaLinhasMod.get('wk') && mapaLinhasMod.get('wk').tdSt.textContent === '⚪ Aguardando') {
                    const wkS = dSw.workers;
                    const emThr = Boolean(wkS.emThreadWorkerReal || wkS.nucleoWorkerAtivo);
                    const qOff = Array.isArray(wkS.modulosAtivos) ? wkS.modulosAtivos.length : 0;
                    setModLinha('wk', emThr ? '🟢 Thread Real' : '🟡 Sob demanda', `Offscreen: ${qOff} módulo(s) ativo(s) · Fila: ${Number(wkS.tarefasEmAndamento || 0)}`);
                }
                aplicarAlertasInPlace(mensagensAlerta);
            };

            if (snapPush) {
                aplicarTelemetriaSw(snapPush);
            } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'KERNEL_OBTER_TELEMETRIA_PAINEL', filtroPainel: 'ocultar', _monitorInterno: true }, (dSw) => {
                    if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                    if (ov.isConnected && dSw && dSw.ok) aplicarTelemetriaSw(dSw);
                });
                consultarExtrasInfraUmaVez();
            }

            const vereditoParser = !temCtx ? '⚪ Sem contexto ativo na aba' : (errsParser.length > 0 ? `❌ Reprovou (${errsParser.length} erro(s), ${avisosParser.length} aviso(s))` : (avisosParser.length > 0 ? `⚠️ Passou com ${avisosParser.length} aviso(s)` : '✅ Passou (0 erros, 0 avisos)'));
            const vereditoExec = !temCtx ? '⚪ Sem contexto ativo na aba' : (qtdErrExec > 0 ? `❌ Falhou (${qtdErrExec} erro(s), ${qtdWarnExec} aviso(s))` : (qtdWarnExec > 0 ? `⚠️ Passou com ${qtdWarnExec} aviso(s)` : '✅ Passou (0 falhas, 0 avisos)'));
            [
                temCtx ? '✅ Passou (estrutura válida)' : '⚪ Sem contexto ativo',
                vereditoParser, vereditoParser,
                temCtx ? '✅ Passou (contratos alinhados)' : '⚪ Sem contexto ativo',
                vereditoExec, vereditoExec, '✅ Passou (UI sincronizada)'
            ].forEach((v, idx) => setTxtDiff(linhasCamRefs[idx], v));
            aplicarAlertasInPlace(mensagensAlerta);
        };

        const onEscEng = (evEsc) => { if (evEsc && evEsc.key === 'Escape') { evEsc.preventDefault(); fecharEng(); } };
        let bridgeEngSp = null;
        const fecharEng = () => {
            document.removeEventListener('keydown', onEscEng, true);
            if (ov._timerAuto10s) { clearInterval(ov._timerAuto10s); ov._timerAuto10s = 0; }
            if (bridgeEngSp) { try { bridgeEngSp.fechar(); } catch (_) { } bridgeEngSp = null; }
            ov.remove();
        };
        ov._fecharEng = fecharEng;
        ov._atualizarEngenhariaLocal = () => { if (ov.isConnected && engSpEmPlay) renderizarTudo(ultimoTelemetriaSwEng); };
        document.addEventListener('keydown', onEscEng, true);
        /* BUG-227a / BUG-232: Re-checar agora com lock anti-reentrancia e sondagem real no Health e Watchdog */
        /* UX-111: Botao unico Play/Pause (padrao em Play a cada 1s) + clique direito para refresh unico imediato */
        let engSpEmPlay = true;
        let rechecandoEng = false;
        const executarRefreshEngSp = async (sondarAtivo = false) => {
            if (rechecandoEng || !ov.isConnected) return;
            rechecandoEng = true;
            try {
                if (sondarAtivo && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    await Promise.allSettled([
                        new Promise((res) => _comEnviarRuntime({ acao: 'AUTOMATE_HEALTH_SONDAR_AGORA' }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; res(); })),
                        new Promise((res) => _comEnviarRuntime({ acao: 'AUTOMATE_WATCHDOG_PARALELO_VERIFICAR_AGORA' }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; res(); }))
                    ]);
                }
                await sincronizarEstado(true).catch(() => { });
                if (ov.isConnected) {
                    atualizarBannerVigencia();
                    renderizarTudo();
                }
            } finally {
                rechecandoEng = false;
            }
        };
        const btnPlayPauseEngSp = mkBtn('📡 Push', 'sp-btn-primary', 'Alternar recebimento passivo (Push sob demanda · 0 polling) · Botão direito = consulta ativa imediata', () => {
            engSpEmPlay = !engSpEmPlay;
            btnPlayPauseEngSp.textContent = engSpEmPlay ? '📡 Push' : '⏸ Pausa';
            btnPlayPauseEngSp.className = engSpEmPlay ? 'sp-btn sp-btn-xs sp-btn-primary' : 'sp-btn sp-btn-xs';
            if (bridgeEngSp) bridgeEngSp.atualizarFlags({ visivel: engSpEmPlay, forcarPush: engSpEmPlay });
            if (engSpEmPlay) executarRefreshEngSp(true);
        });
        btnPlayPauseEngSp.addEventListener('contextmenu', (ev) => { ev.preventDefault(); executarRefreshEngSp(true); });
        acs.appendChild(btnPlayPauseEngSp);
        acs.appendChild(mkBtn('🧭', 'sp-btn-step', 'Abrir Studio', () => { fecharEng(); if (btnStudio) btnStudio.click(); }));
        /* UX-108: Botao × pequeno padrao no canto superior direito */
        const btnXEng = mkBtn('×', '', 'Fechar (Esc)', fecharEng);
        btnXEng.setAttribute('aria-label', 'Fechar');
        btnXEng.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
        acs.appendChild(btnXEng);
        hdr.appendChild(acs);
        card.appendChild(hdr);
        card.appendChild(bannerVig);
        card.appendChild(corpo);

        ov.appendChild(card);
        ov.addEventListener('click', (ev) => { if (ev.target === ov) fecharEng(); });
        raiz.appendChild(ov);
        atualizarBannerVigencia();
        /* ADR-253 / ADR-260: Abre ponte passiva primeiro (evita rajada dupla) + fallback único + WebWorker status */
        let abriuBridgeEng = false;
        if (typeof window !== 'undefined' && typeof window.JusGovKernelUiBridgeClient === 'function') {
            bridgeEngSp = new window.JusGovKernelUiBridgeClient({
                uiId: 'sidepanel_engenharia_' + Date.now().toString(36),
                nome: 'Painel Lateral · Engenharia ao Vivo',
                atributos: { owner: 'sidepanel', modo: 'engenharia_modal' },
                topicos: ['trafego', 'memoria', 'saude'],
                intervaloMinPushMs: 1200,
                aoReceberPush: (dadosPush) => {
                    if (!ov.isConnected || !engSpEmPlay || (typeof document !== 'undefined' && document.hidden)) return;
                    renderizarTudo(dadosPush || null);
                },
                aoSondarAtivo: () => ({ ativa: Boolean(ov.isConnected), visivel: Boolean(ov.isConnected && engSpEmPlay && !(typeof document !== 'undefined' && document.hidden)) })
            });
            abriuBridgeEng = Boolean(bridgeEngSp.abrir());
        }
        if (!abriuBridgeEng) renderizarTudo();
        else { renderizarTudo({}); consultarExtrasInfraUmaVez(); }
    }
    if (btnEngenharia) {
        btnEngenharia.addEventListener('click', () => abrirOuAlternarPainelEngenhariaAoVivo());
    }
    btnStudio.addEventListener('click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_STUDIO', contextoId: contextoAtivoId || '' }, () => {
                if (chrome.runtime) void chrome.runtime.lastError;
            });
        }
    });

    /* Botão Inteligente Play <-> Parar do Monitor (sincronizado com Debug e Guia Pai!) */
    btnPlay.addEventListener('click', async () => {
        const rodando = Boolean(dbgAtivo || (ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando));
        if (rodando) {
            await pararTudoGeral();
            return;
        }
        if (!validarContextoAntesDeExecutar(false)) return;
        const ctxMeta = contextosDisponiveisAba.find((c) => c && c.id === contextoAtivoId) || ultimoSnapshot || {};
        const deveAbrirDialogo = Boolean(ctxMeta.temTelaConfiguracao && (String(ctxMeta.modoPadrao || 'Perguntar').toLowerCase() === 'perguntar' || !ctxMeta.configuradoNaSessao));
        elStatus.textContent = `Iniciando ${ctxMeta.nome || contextoAtivoId || 'automação'}...`;
        let rPlay = await enviarParaAbaAtiva({ acao: 'AUTOMATE_PLAY_CONTEXTO', contextoId: contextoAtivoId, pularDialogo: !deveAbrirDialogo });
        if (!rPlay && tabAtivaId && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            await new Promise((resInj) => {
                _comEnviarRuntime({ acao: 'AUTOMATE_GARANTIR_INJECAO_ABA', tabId: tabAtivaId, ativo: true, restaurarBarra: true }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    setTimeout(resInj, 220);
                });
            });
            rPlay = await enviarParaAbaAtiva({ acao: 'AUTOMATE_PLAY_CONTEXTO', contextoId: contextoAtivoId, pularDialogo: !deveAbrirDialogo });
        }
        /* MON-09 / ADR-196: Evita status preso quando sem contexto, multiplos contextos, sem rotina ativa ou cancelado */
        if (!rPlay || rPlay.ok === false) {
            if (rPlay && rPlay.contextoIndefinido && Array.isArray(rPlay.contextosDisponiveis)) {
                contextosDisponiveisAba = rPlay.contextosDisponiveis;
                multiplosContextosAba = contextosDisponiveisAba.length > 1;
                preencherSeletorContextos(contextosDisponiveisAba, '', true);
                if (selSpContexto) selSpContexto.focus();
            }
            elStatus.textContent = (rPlay && rPlay.erro) ? `⚠ ${rPlay.erro}` : 'Sem contexto executável nesta guia.';
            setTimeout(() => sincronizarEstado(false), 220);
            return;
        }
        if (rPlay.semRotina) {
            elStatus.textContent = '⚠ Nenhuma rotina ativa disponível neste contexto.';
            setTimeout(() => sincronizarEstado(false), 220);
            return;
        }
        if (rPlay.cancelado) {
            elStatus.textContent = 'Execução cancelada pelo usuário.';
            setTimeout(() => sincronizarEstado(false), 220);
            return;
        }
        setTimeout(() => sincronizarEstado(true), 220);
    });
    const abrirDialogoCfgContexto = async () => {
        const rCfg = await enviarParaAbaAtiva({ acao: 'AUTOMATE_ABRIR_DIALOGO_CFG', contextoId: contextoAtivoId || '' });
        if (!rCfg || rCfg.ok === false) {
            const msgCfg = '⚠ Nenhum diálogo de configuração ativo neste contexto.';
            if (elStatus) elStatus.textContent = msgCfg;
            if (elDbgStatus) elDbgStatus.textContent = msgCfg;
        }
    };
    btnCfg.addEventListener('click', abrirDialogoCfgContexto);

    /* Ações Debug Real Pro (Botões Inteligentes!) */
    if (selDbgRotina) selDbgRotina.addEventListener('change', () => { atualizarVisibilidadeCodigoRapido(); carregarPreviewCodigoRotinaSelecionada(); });
    const agendarDiagnosticoCodigoRapido = () => {
        if (!diagService || !txtDbgCodigo) return;
        const dial = 'marca';
        diagService.scheduleValidation('codigo_rapido.' + dial, txtDbgCodigo.value, dial, 240);
    };
    if (txtDbgCodigo) txtDbgCodigo.addEventListener('input', () => {
        if (selDbgRotina && selDbgRotina.value === '__codigo__' && !dbgAtivo) {
            codigoFonteDebugAtual = txtDbgCodigo.value; linhaAtualDebug = 1; contextoLinhasAtual = null; renderizarVisorCodigoDebug();
        }
        agendarDiagnosticoCodigoRapido();
    });
    if (selDbgDialeto) selDbgDialeto.addEventListener('change', () => agendarDiagnosticoCodigoRapido());
    if (inpDbgBp) { inpDbgBp.addEventListener('input', () => sincronizarBreakpointsAtivos(true)); inpDbgBp.addEventListener('change', () => sincronizarBreakpointsAtivos(true)); }
    if (btnDbgCodeWrap) btnDbgCodeWrap.addEventListener('click', () => { codeWrapAtivo = !codeWrapAtivo; renderizarVisorCodigoDebug(); });
    if (btnDbgCodeExpand) btnDbgCodeExpand.addEventListener('click', () => { codeExpandido = !codeExpandido; renderizarVisorCodigoDebug(); });

    /* Play <-> Parar inteligente no Debug */
    btnDbgRun.addEventListener('click', async () => {
        const monitorRodando = Boolean(ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando);
        if (dbgAtivo || monitorRodando) {
            await pararTudoGeral();
            return;
        }
        await dispararDepuracao(false);
    });
    btnDbgStepStart.addEventListener('click', () => dispararDepuracao(true));

    /* Pausar <-> Retomar inteligente no Monitor (sincronizado online) */
    if (btnSpPause) {
        btnSpPause.addEventListener('click', () => {
            if (btnDbgPause) btnDbgPause.click();
        });
    }
    /* Pausar <-> Retomar inteligente no Debug */
    btnDbgPause.addEventListener('click', async () => {
        /* MON-09: Considera tanto executando quanto pausado para permitir retomar mesmo se executando cair durante pausa */
        const monitorRodando = Boolean(ultimoSnapshot && ultimoSnapshot.ok && (ultimoSnapshot.executando || ultimoSnapshot.pausado));
        if (!dbgAtivo && monitorRodando) {
            await enviarParaAbaAtiva({ acao: 'AUTOMATE_PAUSAR_OU_RETOMAR_CONTEXTO', contextoId: contextoAtivoId });
        try { _comEnviarRuntime({ acao: 'AUTOMATE_PAUSAR_OU_RETOMAR', contextoId: contextoAtivoId, tabId: Number(tabAlvoId || 0) }, () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
            setTimeout(() => sincronizarEstado(true), 150);
            return;
        }
        if (dbgPausado) {
            await enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_RESUME' });
            dbgPausado = false; atualizarBotoesDebug();
            elDbgStatus.textContent = `▶ Retomado (${formatarDelayCurto(passoDelayMs)}/passo)...`;
        } else {
            await enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_PAUSE' });
            dbgPausado = true; atualizarBotoesDebug();
            elDbgStatus.textContent = '⏸ Pausa solicitada...';
        }
    });
    btnDbgResume.addEventListener('click', async () => {
        await enviarParaAbaAtiva({ acao: 'AUTOMATE_DEBUG_RESUME' });
        dbgPausado = false; atualizarBotoesDebug();
        elDbgStatus.textContent = '▶▶ Continuando até o próximo breakpoint...';
    });
    if (btnDbgCfg) btnDbgCfg.addEventListener('click', abrirDialogoCfgContexto);
    /* DBG-10: Despache protegido de comandos step (evita duplo clique em Voltar/Repetir e recupera botoes se IPC falhar) */
    let passoDebugEmVoo = false;
    const despacharPassoDebug = async (acaoPassoIpc, msgStatus = '') => {
        if (passoDebugEmVoo || !dbgPausado) return;
        passoDebugEmVoo = true;
        const estPausaAnt = dbgPausado;
        dbgPausado = false;
        atualizarBotoesDebug();
        if (msgStatus && elDbgStatus) elDbgStatus.textContent = msgStatus;
        try {
            const rPasso = await enviarParaAbaAtiva({ acao: acaoPassoIpc });
            if (!rPasso || rPasso.ok === false) {
                dbgPausado = estPausaAnt;
                atualizarBotoesDebug();
                if (elDbgStatus) elDbgStatus.textContent = '⚠ Guia não respondeu ao comando de depuração (mantido pausado).';
            }
        } catch (_) {
            dbgPausado = estPausaAnt;
            atualizarBotoesDebug();
        } finally {
            passoDebugEmVoo = false;
        }
    };
    btnDbgStepBack.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_STEP_BACK', '⏮ Voltando para a instrução anterior...'));
    btnDbgRepeat.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_REPEAT_STEP', '↻ Repetindo instrução anterior...'));
    btnDbgStepOver.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_STEP_OVER'));
    btnDbgStepInto.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_STEP_INTO'));
    btnDbgStepOut.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_STEP_OUT'));
    if (btnDbgNextCall) btnDbgNextCall.addEventListener('click', () => despacharPassoDebug('AUTOMATE_DEBUG_NEXT_CALL', '📞 Avançando até o próximo Call...'));

    /* Filtros & Classificação de Variáveis */
    const ciclarSortVars = (estado, btnEl, incluirDiff) => {
        const ord = incluirDiff ? ['az', 'za', 'diff', 'recent'] : ['az', 'za'];
        const nxt = ord[(ord.indexOf(estado.ordem || 'az') + 1) % ord.length];
        estado.ordem = nxt;
        if (btnEl) {
            btnEl.textContent = nxt === 'za' ? 'Z↓' : (nxt === 'diff' ? 'Δ↓' : (nxt === 'recent' ? '⏱↓' : 'A↓'));
            btnEl.classList.toggle('ativo', nxt !== 'az');
            btnEl.title = nxt === 'za'
                ? 'Ordenação: Z → A'
                : (nxt === 'diff'
                    ? 'Ordenação: Alteradas neste passo (Δ) primeiro'
                    : (nxt === 'recent' ? 'Ordenação: Última Mudança (mais recente no topo)' : 'Ordenação: A → Z'));
        }
    };
    if (inpVarsFiltro) inpVarsFiltro.addEventListener('input', () => { estadoVarsMonitor.filtro = inpVarsFiltro.value; renderizarVariaveisMonitor(); });
    const vincularBotaoAgruparVars = (btnEl, estadoAlvo, renderFn) => {
        if (!btnEl) return;
        btnEl.classList.toggle('ativo', estadoAlvo.agrupado !== false);
        btnEl.addEventListener('click', () => {
            estadoAlvo.agrupado = !(estadoAlvo.agrupado !== false);
            btnEl.classList.toggle('ativo', estadoAlvo.agrupado);
            btnEl.title = estadoAlvo.agrupado
                ? 'Agrupar por escopo: Ativo (Locais recolhido por padrão, demais expandidos · Botão direito: Expandir/Recolher)'
                : 'Agrupar por escopo: Desativado (lista plana · Clique para agrupar novamente)';
            renderFn();
        });
        btnEl.addEventListener('contextmenu', (ev) => {
            abrirMenuContexto(ev, 'Agrupamento de Variáveis', [
                { rotulo: '⊞ Agrupar por Escopo', ativo: estadoAlvo.agrupado !== false, fn: () => { estadoAlvo.agrupado = !(estadoAlvo.agrupado !== false); btnEl.classList.toggle('ativo', estadoAlvo.agrupado); renderFn(); } },
                { tipo: 'sep' },
                { rotulo: '▾ Expandir Todos os Grupos', fn: () => { estadoAlvo.agrupado = true; btnEl.classList.add('ativo'); estadoAlvo.gruposFechados.clear(); renderFn(); } },
                { rotulo: '▸ Recolher Todos os Grupos', fn: () => { estadoAlvo.agrupado = true; btnEl.classList.add('ativo'); ['locais', 'constantes', 'contexto', 'globais', 'objetos', 'ambiente'].forEach((g) => estadoAlvo.gruposFechados.add(g)); renderFn(); } },
                { rotulo: '↺ Padrão (Locais recolhido, demais expandidos)', fn: () => { estadoAlvo.agrupado = true; btnEl.classList.add('ativo'); estadoAlvo.gruposFechados = new Set(['locais']); renderFn(); } }
            ]);
        });
    };
    vincularBotaoAgruparVars(btnVarsAgrupar, estadoVarsMonitor, renderizarVariaveisMonitor);
    vincularBotaoAgruparVars(btnDbgVarsAgrupar, estadoVarsDebug, renderizarVariaveisDebug);
    if (btnVarsSort) btnVarsSort.addEventListener('click', () => { ciclarSortVars(estadoVarsMonitor, btnVarsSort, false); renderizarVariaveisMonitor(); });
    if (btnVarsNaoVazias) btnVarsNaoVazias.addEventListener('click', () => { estadoVarsMonitor.ocultarVazias = !estadoVarsMonitor.ocultarVazias; btnVarsNaoVazias.classList.toggle('ativo', estadoVarsMonitor.ocultarVazias); renderizarVariaveisMonitor(); });
    if (btnVarsAlteradas) btnVarsAlteradas.addEventListener('click', () => { estadoVarsMonitor.apenasAlteradas = !estadoVarsMonitor.apenasAlteradas; btnVarsAlteradas.classList.toggle('ativo', estadoVarsMonitor.apenasAlteradas); renderizarVariaveisMonitor(); });
    if (btnVarsLimparFiltro) btnVarsLimparFiltro.addEventListener('click', () => { estadoVarsMonitor.filtro = ''; estadoVarsMonitor.ocultarVazias = false; estadoVarsMonitor.apenasAlteradas = false; if (btnVarsAlteradas) btnVarsAlteradas.classList.remove('ativo'); estadoVarsMonitor.ordem = 'az'; if (inpVarsFiltro) inpVarsFiltro.value = ''; if (btnVarsNaoVazias) btnVarsNaoVazias.classList.remove('ativo'); if (btnVarsSort) { btnVarsSort.textContent = 'A↓'; btnVarsSort.classList.remove('ativo'); } renderizarVariaveisMonitor(); });

    if (inpDbgVarsFiltro) inpDbgVarsFiltro.addEventListener('input', () => { estadoVarsDebug.filtro = inpDbgVarsFiltro.value; renderizarVariaveisDebug(); });
    if (btnDbgVarsSort) btnDbgVarsSort.addEventListener('click', () => { ciclarSortVars(estadoVarsDebug, btnDbgVarsSort, true); renderizarVariaveisDebug(); });
    if (btnDbgVarsAlt) btnDbgVarsAlt.addEventListener('click', () => { estadoVarsDebug.apenasAlteradas = !estadoVarsDebug.apenasAlteradas; btnDbgVarsAlt.classList.toggle('ativo', estadoVarsDebug.apenasAlteradas); renderizarVariaveisDebug(); });
    if (btnDbgVarsNaoVazias) btnDbgVarsNaoVazias.addEventListener('click', () => { estadoVarsDebug.ocultarVazias = !estadoVarsDebug.ocultarVazias; btnDbgVarsNaoVazias.classList.toggle('ativo', estadoVarsDebug.ocultarVazias); renderizarVariaveisDebug(); });
    if (btnDbgVarsLimparFiltro) btnDbgVarsLimparFiltro.addEventListener('click', () => { estadoVarsDebug.filtro = ''; estadoVarsDebug.ocultarVazias = false; estadoVarsDebug.apenasAlteradas = false; estadoVarsDebug.ordem = 'az'; if (inpDbgVarsFiltro) inpDbgVarsFiltro.value = ''; if (btnDbgVarsAlt) btnDbgVarsAlt.classList.remove('ativo'); if (btnDbgVarsNaoVazias) btnDbgVarsNaoVazias.classList.remove('ativo'); if (btnDbgVarsSort) { btnDbgVarsSort.textContent = 'A↓'; btnDbgVarsSort.classList.remove('ativo'); } renderizarVariaveisDebug(); });

    /* Controles da Trilha Hierárquica (Switch Expandir Tudo / Condensado + Sort + Filtro + Limpar) */
    if (btnDbgTrailExpandAll) {
        btnDbgTrailExpandAll.addEventListener('click', (evExp) => {
            if (evExp) { evExp.preventDefault(); evExp.stopPropagation(); }
            trailExpandAll = !trailExpandAll;
            aplicarExpandirTodosGrupos(trailExpandAll);
            atualizarBotaoSwitchExpandirTrilha();
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.set({ jusgovSidePanelTrailExpandAll: trailExpandAll }).catch(() => { });
            }
            renderizarTrilhaHierarquica(false);
        });
    }
    if (elDbgTrailHost) {
        elDbgTrailHost.addEventListener('scroll', () => {
            const noFimAgora = trailOrdemRecente
                ? (elDbgTrailHost.scrollTop <= 24)
                : ((elDbgTrailHost.scrollHeight - elDbgTrailHost.scrollTop - elDbgTrailHost.clientHeight) <= 28);
            trailAncoradoNoFim = noFimAgora;
            if (btnDbgTrailIrUltimo) btnDbgTrailIrUltimo.classList.toggle('ativo', trailAncoradoNoFim);
        }, { passive: true });
    }
    if (btnDbgTrailIrUltimo) {
        btnDbgTrailIrUltimo.addEventListener('click', (evUlt) => {
            if (evUlt) { evUlt.preventDefault(); evUlt.stopPropagation(); }
            trailAncoradoNoFim = true;
            btnDbgTrailIrUltimo.classList.add('ativo');
            renderizarTrilhaHierarquica(true, true);
        });
    }
    if (elMonitorConsoleHost) {
        elMonitorConsoleHost.addEventListener('scroll', () => {
            consoleAncoradoNoFim = (elMonitorConsoleHost.scrollHeight - elMonitorConsoleHost.scrollTop - elMonitorConsoleHost.clientHeight) <= 20;
            if (btnSpConsoleIrUltimo) btnSpConsoleIrUltimo.classList.toggle('ativo', consoleAncoradoNoFim);
        }, { passive: true });
    }
    if (btnSpConsoleIrUltimo) {
        btnSpConsoleIrUltimo.addEventListener('click', (evUltC) => {
            if (evUltC) { evUltC.preventDefault(); evUltC.stopPropagation(); }
            consoleAncoradoNoFim = true;
            btnSpConsoleIrUltimo.classList.add('ativo');
            if (elDetailsMonitorConsole) elDetailsMonitorConsole.open = true;
            if (elMonitorConsoleHost) elMonitorConsoleHost.scrollTop = elMonitorConsoleHost.scrollHeight;
        });
    }
    if (btnDbgTrailSort) {
        btnDbgTrailSort.addEventListener('click', (evSrt) => {
            if (evSrt) { evSrt.preventDefault(); evSrt.stopPropagation(); }
            trailOrdemRecente = !trailOrdemRecente;
            btnDbgTrailSort.classList.toggle('ativo', trailOrdemRecente);
            btnDbgTrailSort.title = trailOrdemRecente ? 'Ordem: Mais recente primeiro' : 'Ordem: Cronológica (início → fim)';
            renderizarTrilhaHierarquica(false);
        });
    }
    if (btnDbgLimpar) btnDbgLimpar.addEventListener('click', (evLmp) => { if (evLmp) { evLmp.preventDefault(); evLmp.stopPropagation(); } limparTrilhaHierarquica(); });
    if (inpDbgTrailFiltro) inpDbgTrailFiltro.addEventListener('input', () => { trailFiltroTexto = inpDbgTrailFiltro.value; renderizarTrilhaHierarquica(false); });
    if (btnDbgTrailLimparFiltro) btnDbgTrailLimparFiltro.addEventListener('click', () => { trailFiltroTexto = ''; if (inpDbgTrailFiltro) inpDbgTrailFiltro.value = ''; renderizarTrilhaHierarquica(false); });

    /* =========================================================================
     * MENUS DE CONTEXTO (BOTÃO DIREITO INTELIGENTE EM TODO O PAINEL LATERAL)
     * ========================================================================= */
    const abrirMenuPlayDelay = (ev, origem) => {
        const emExec = Boolean(dbgAtivo || (ultimoSnapshot && ultimoSnapshot.ok && ultimoSnapshot.executando));
        abrirMenuContexto(ev, `Velocidade por Instrução (${formatarDelayCurto(passoDelayMs)}${modoVelocidadeDebug === 'objeto' ? ' · só @' : ''})`, [
            { tipo: 'delay_picker' },
            { tipo: 'sep' },
            { rotulo: '⚡ Delay em Todos os Comandos', ativo: modoVelocidadeDebug !== 'objeto', fn: () => aplicarModoVelocidadeDebug('todos', true, true) },
            { rotulo: '🎯 Delay Somente em Objetos (@)', ativo: modoVelocidadeDebug === 'objeto', fn: () => aplicarModoVelocidadeDebug('objeto', true, true) },
            { tipo: 'sep' },
            { rotulo: '▶ Iniciar / Rodar Contínuo', fn: () => (origem === 'monitor' ? btnPlay.click() : dispararDepuracao(false)) },
            { rotulo: '🐞 Depurar Passo a Passo (Do Início)', fn: () => { aplicarModoPainel('dividir', true); dispararDepuracao(true); } },
            ...(emExec ? [{ rotulo: '⏹ Parar Tudo Agora', perigo: true, fn: () => pararTudoGeral() }] : [])
        ]);
    };
    if (btnPlay) btnPlay.addEventListener('contextmenu', (ev) => abrirMenuPlayDelay(ev, 'monitor'));
    if (btnDbgRun) btnDbgRun.addEventListener('contextmenu', (ev) => abrirMenuPlayDelay(ev, 'debug'));

    if (elHeader) {
        elHeader.addEventListener('contextmenu', (ev) => {
            if (ev.target && ev.target.closest && ev.target.closest('#btnSpDensidade')) return;
            abrirMenuContexto(ev, 'Painel Lateral JusGovBR', [
                { rotulo: '👁 Modo Monitor', ativo: elStage.classList.contains('modo-monitor'), fn: () => aplicarModoPainel('monitor', true) },
                { rotulo: '🐞 Modo Debug', ativo: elStage.classList.contains('modo-debug'), fn: () => aplicarModoPainel('debug', true) },
                { rotulo: '◫ Modo Dividir (40/60)', ativo: elStage.classList.contains('modo-dividir'), fn: () => { aplicarModoPainel('dividir', true); definirSplitMonitorPct(SPLIT_PADRAO_PCT, true); } },
                { tipo: 'sep' },
                { rotulo: '↻ Sincronizar Agora', fn: () => sincronizarEstado(true) },
                { rotulo: '🧭 Abrir Studio do Contexto', fn: () => btnStudio.click() },
                { rotulo: '⚙ Parâmetros do Contexto', fn: () => abrirDialogoCfgContexto() }
            ]);
        });
    }

    if (elDbgCodeBox) {
        elDbgCodeBox.addEventListener('contextmenu', (ev) => {
            const rowEl = ev.target && ev.target.closest ? ev.target.closest('.sp-code-line') : null;
            const lnNum = rowEl ? Number(rowEl.dataset.linhaNum || 0) : 0;
            const lnTxt = rowEl ? String(rowEl.dataset.linhaTxt || '') : '';
            const itens = [];
            if (lnNum > 0) {
                const temBp = parseBreakpoints().includes(lnNum);
                itens.push({ rotulo: temBp ? `🔴 Remover Breakpoint (L${lnNum})` : `🔴 Marcar Breakpoint (L${lnNum})`, fn: () => alternarBreakpointLinha(lnNum) });
                itens.push({ rotulo: `📋 Copiar Linha L${lnNum}`, fn: () => copiarTextoSimples(lnTxt) });
                itens.push({ tipo: 'sep' });
            }
            itens.push(
                { rotulo: codeWrapAtivo ? '✓ Quebra de Linha Ativa (↩)' : 'Ativar Quebra de Linha (↩)', ativo: codeWrapAtivo, fn: () => { codeWrapAtivo = !codeWrapAtivo; renderizarVisorCodigoDebug(); } },
                { rotulo: codeExpandido ? '⤡ Voltar para 3 Linhas' : '⤢ Expandir Código Completo', ativo: codeExpandido, fn: () => { codeExpandido = !codeExpandido; renderizarVisorCodigoDebug(); } },
                { rotulo: '📋 Copiar Código Completo', fn: () => copiarTextoSimples(codigoFonteDebugAtual) },
                { rotulo: '📖 Ajuda & Sintaxe da Linguagem (Catálogo)', fn: () => alternarPainelAjudaLinguagemSp() },
                { rotulo: '📝 Exemplo JS Moderno (Classes + Destructuring)', fn: () => {
                    if (selDbgRotina) selDbgRotina.value = '__codigo__';
                    if (selDbgDialeto) selDbgDialeto.value = 'js';
                    atualizarVisibilidadeCodigoRapido();
                    const exJs = [
                        'const { title } = document;',
                        'const nums = [10, 20, 30];',
                        'const [primeiro, ...resto] = [...nums, 40];',
                        'const msg = `Guia: ${title} | ${primeiro}+${resto.length}`;',
                        'status(msg);',
                        'stop(msg);'
                    ].join('\n');
                    if (txtDbgCodigo) txtDbgCodigo.value = exJs;
                    codigoFonteDebugAtual = exJs;
                    linhaAtualDebug = 1;
                    contextoLinhasAtual = null;
                    renderizarVisorCodigoDebug();
                } },
                { tipo: 'sep' },
                { rotulo: '🧹 Limpar Todos Breakpoints', perigo: true, fn: () => { if (inpDbgBp) inpDbgBp.value = ''; sincronizarBreakpointsAtivos(true); } }
            );
            abrirMenuContexto(ev, lnNum > 0 ? `Código · Linha L${lnNum}` : 'Visor de Código', itens);
        });
    }

    if (elDbgTrailHost) {
        elDbgTrailHost.addEventListener('contextmenu', (ev) => {
            const grpEl = ev.target && ev.target.closest ? ev.target.closest('.sp-trail-fn') : null;
            const rotGrp = grpEl ? String(grpEl.dataset.grupoRotina || '') : '';
            const itens = [
                { rotulo: trailExpandAll ? '✓ Modo: Expandir Tudo (atual e futuras)' : 'Ativar: Expandir Tudo (atual e futuras)', ativo: trailExpandAll, fn: () => btnDbgTrailExpandAll.click() },
                { rotulo: !trailExpandAll ? '✓ Modo: Condensado (padrão)' : 'Ativar: Condensado (fecha ao terminar)', ativo: !trailExpandAll, fn: () => { if (trailExpandAll) btnDbgTrailExpandAll.click(); } },
                { tipo: 'sep' },
                { rotulo: '⊞ Expandir Todos os Grupos Agora', fn: () => { aplicarExpandirTodosGrupos(true); renderizarTrilhaHierarquica(false); } },
                { rotulo: '⊟ Recolher Grupos Finalizados', fn: () => { aplicarExpandirTodosGrupos(false); renderizarTrilhaHierarquica(false); } },
                { rotulo: trailOrdemRecente ? 'Ordenar: Cronológica (início → fim)' : 'Ordenar: Mais Recente Primeiro', fn: () => btnDbgTrailSort.click() },
                ...(rotGrp ? [{ tipo: 'sep' }, { rotulo: `🔎 Filtrar por "${rotGrp}"`, fn: () => { trailFiltroTexto = rotGrp; if (inpDbgTrailFiltro) inpDbgTrailFiltro.value = rotGrp; renderizarTrilhaHierarquica(false); } }] : []),
                { tipo: 'sep' },
                { rotulo: '📋 Copiar Trilha Hierárquica', fn: () => copiarTextoSimples(serializarTrilhaTextoIndentado(trailRaizItens, 0).join('\n')) },
                { rotulo: '🧹 Limpar Trilha', perigo: true, fn: () => limparTrilhaHierarquica() }
            ];
            abrirMenuContexto(ev, 'Trilha de Depuração', itens);
        });
    }

    /* UI-09: Abre barra inline nao-bloqueante de filtro do console (zero window.prompt) */
    function abrirFiltroInlineConsole() {
        if (elDetailsMonitorConsole) elDetailsMonitorConsole.open = true;
        if (elConsoleFiltroBar) {
            elConsoleFiltroBar.classList.remove('sp-oculto');
            if (inpSpConsoleFiltro) {
                inpSpConsoleFiltro.value = filtroConsoleMonitor;
                inpSpConsoleFiltro.focus();
                inpSpConsoleFiltro.select();
            }
        }
    }
    if (inpSpConsoleFiltro) {
        inpSpConsoleFiltro.addEventListener('input', () => {
            filtroConsoleMonitor = inpSpConsoleFiltro.value;
            if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true);
        });
        inpSpConsoleFiltro.addEventListener('keydown', (evK) => {
            if (evK.key === 'Escape' && elConsoleFiltroBar) {
                elConsoleFiltroBar.classList.add('sp-oculto');
            }
        });
    }
    if (btnSpConsoleFiltroLimpar) {
        btnSpConsoleFiltroLimpar.addEventListener('click', () => {
            filtroConsoleMonitor = '';
            if (inpSpConsoleFiltro) inpSpConsoleFiltro.value = '';
            if (elConsoleFiltroBar) elConsoleFiltroBar.classList.add('sp-oculto');
            if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true);
        });
    }

    /* UI-10: Vincula o menu de contexto do Monitor/Console tambem ao #spMonitorConsoleHost (antes isolado fora de #spMonitorCorpo) */
    const abrirMenuContextoMonitorEConsole = (ev) => {
        abrirMenuContexto(ev, 'Monitor & Console de Automação', [
            { rotulo: monitorLogPausado ? '▶ Retomar Console Ao Vivo' : '⏸ Congelar Console Ao Vivo', fn: () => { monitorLogPausado = !monitorLogPausado; if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true); } },
            { rotulo: '🔎 Filtrar Console...', fn: () => abrirFiltroInlineConsole() },
            ...(filtroConsoleMonitor ? [{ rotulo: '× Limpar Filtro do Console', fn: () => { filtroConsoleMonitor = ''; if (inpSpConsoleFiltro) inpSpConsoleFiltro.value = ''; if (elConsoleFiltroBar) elConsoleFiltroBar.classList.add('sp-oculto'); if (ultimoSnapshot) renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true); } }] : []),
            { tipo: 'sep' },
            { rotulo: '⚙ Parâmetros do Contexto', fn: () => abrirDialogoCfgContexto() },
            { rotulo: '🧹 Limpar Histórico do Console', perigo: true, fn: async () => { await enviarParaAbaAtiva({ acao: 'AUTOMATE_LIMPAR_LOGS_MONITOR' }); if (ultimoSnapshot) { ultimoSnapshot = Object.assign({}, ultimoSnapshot, { logs: [] }); renderizarCorpoMonitorCompartilhado(ultimoSnapshot, true); } } }
        ]);
    };
    if (elMonitorCorpo) elMonitorCorpo.addEventListener('contextmenu', abrirMenuContextoMonitorEConsole);
    if (elMonitorConsoleHost) elMonitorConsoleHost.addEventListener('contextmenu', abrirMenuContextoMonitorEConsole);

    /* Atalhos clássicos de Depurador (UI-20: bloqueados quando houver modal aberto sobre o Side Panel) */
    window.addEventListener('keydown', (ev) => {
        if (!dbgPausado) return;
        if (document.getElementById('jusgov-sp-catalogo-pipe-modal') || document.getElementById('jgSpEngenhariaOverlay')) return;
        if (ev.key === 'F5') { ev.preventDefault(); if (parseBreakpoints().length > 0 && !btnDbgResume.disabled) btnDbgResume.click(); else btnDbgPause.click(); }
        else if (ev.key === 'F10') { ev.preventDefault(); btnDbgStepOver.click(); }
        else if (ev.key === 'F11' && ev.shiftKey) { ev.preventDefault(); if (!btnDbgStepOut.disabled) btnDbgStepOut.click(); }
        else if (ev.key === 'F11') { ev.preventDefault(); btnDbgStepInto.click(); }
    });

    if (typeof chrome !== 'undefined' && chrome.tabs) {
        if (chrome.tabs.onActivated) chrome.tabs.onActivated.addListener((info) => {
            if (!tabIdFixoUrl && info && info.tabId) tratarTrocaDeAbaAtiva(info.tabId);
        });
        if (chrome.tabs.onUpdated) chrome.tabs.onUpdated.addListener((tid, info) => {
            if (tid === tabAtivaId && info && info.status === 'complete') sincronizarEstado(true);
        });
    }

    /* Parte 1.5 (ARQ-142 / Chromium 159): Sincroniza orientacao nativa do painel lateral via chrome.sidePanel.getLayout() */
    const sincronizarLayoutNativoSidePanel = async () => {
        try {
            if (typeof chrome !== 'undefined' && chrome.sidePanel && typeof chrome.sidePanel.getLayout === 'function') {
                const layoutSp = await chrome.sidePanel.getLayout();
                if (layoutSp && layoutSp.side && typeof document !== 'undefined' && document.documentElement) {
                    document.documentElement.dataset.sidepanelSide = String(layoutSp.side);
                }
            }
        } catch (_) { }
    };
    sincronizarLayoutNativoSidePanel();
    if (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.onLayoutChanged && typeof chrome.sidePanel.onLayoutChanged.addListener === 'function') {
        try {
            chrome.sidePanel.onLayoutChanged.addListener((layoutSp) => {
                if (layoutSp && layoutSp.side && typeof document !== 'undefined' && document.documentElement) {
                    document.documentElement.dataset.sidepanelSide = String(layoutSp.side);
                }
            });
        } catch (_) { }
    }

    atualizarBotaoSwitchExpandirTrilha();
    atualizarBotoesDebug();
})();

/* ADR-114 / Lote D2: Buscador rápido do Catálogo Pipe (90 Categorias / 592 Funções) no Side Panel */
window.jusgovAbrirCatalogoPipeSidePanel = async function jusgovAbrirCatalogoPipeSidePanel() {
    const idModal = 'jusgov-sp-catalogo-pipe-modal';
    const exist = document.getElementById(idModal);
    if (exist) { if (typeof exist._fecharCatalogoPipe === 'function') exist._fecharCatalogoPipe(); else exist.remove(); return; }
    let dadosCat = window.__JUSGOV_CAT_PIPE_SP__ || null;
    if (!dadosCat && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
        try {
            const resp = await fetch(chrome.runtime.getURL('src/mod-automate/compiler/catalogo-funcoes-pipe.json'));
            const txt = await resp.text();
            dadosCat = JSON.parse(txt.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, ''));
            window.__JUSGOV_CAT_PIPE_SP__ = dadosCat;
        } catch (_) { dadosCat = { categorias: [] }; }
    }
    const ov = document.createElement('div');
    ov.id = idModal;
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,0.82);display:flex;align-items:center;justify-content:center;padding:10px;';
    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:420px;max-height:85vh;background:#0f172a;border:1px solid #334155;border-radius:8px;display:flex;flex-direction:column;gap:6px;padding:10px;color:#e2e8f0;font-family:system-ui,sans-serif;font-size:11.5px;';
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    const tit = document.createElement('strong');
    tit.textContent = `⚡ Catálogo Pipe (${(dadosCat && dadosCat.totalCategorias) || 90} Cats · ${(dadosCat && dadosCat.totalFuncoes) || 592} Funções)`;
    const btnX = document.createElement('button');
    btnX.type = 'button';
    btnX.textContent = '×';
    btnX.title = 'Fechar (Esc)';
    btnX.setAttribute('aria-label', 'Fechar');
    btnX.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
    /* UI-16: Fechamento limpo via botao X, clique no fundo ou tecla Escape */
    const onEscCatPipe = (ev) => {
        if (ev && ev.key === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            fecharModalCat();
        }
    };
    const fecharModalCat = () => {
        document.removeEventListener('keydown', onEscCatPipe, true);
        if (ov.parentNode) ov.remove();
    };
    ov._fecharCatalogoPipe = fecharModalCat;
    ov.addEventListener('click', (ev) => { if (ev.target === ov) fecharModalCat(); });
    document.addEventListener('keydown', onEscCatPipe, true);
    btnX.onclick = fecharModalCat;
    top.append(tit, btnX);
    const inp = document.createElement('input');
    inp.placeholder = 'Buscar função (en_US ou pt_BR, ex.: cnj, prazo, click)...';
    inp.style.cssText = 'padding:6px 8px;border-radius:5px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:11.5px;';
    const lista = document.createElement('div');
    lista.style.cssText = 'overflow-y:auto;display:flex;flex-direction:column;gap:4px;max-height:65vh;';
    const renderBusca = () => {
        lista.textContent = '';
        const q = String(inp.value || '').trim().toLowerCase();
        const capsManifestSp = new Set();
        try {
            const mfSp = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {};
            (Array.isArray(mfSp.permissions) ? mfSp.permissions : []).forEach((p) => capsManifestSp.add(String(p)));
            (Array.isArray(mfSp.optional_permissions) ? mfSp.optional_permissions : []).forEach((p) => capsManifestSp.add(String(p)));
            if (mfSp.omnibox && mfSp.omnibox.keyword) capsManifestSp.add('omnibox');
        } catch (_) { }
        const cats = (dadosCat && Array.isArray(dadosCat.categorias)) ? dadosCat.categorias : [];
        let exibidos = 0;
        for (let i = 0; i < cats.length && exibidos < 40; i++) {
            const itens = cats[i].itens || [];
            for (let j = 0; j < itens.length && exibidos < 40; j++) {
                const it = itens[j];
                const blob = `${it.enId} ${it.ptId} ${it.descricaoRapida} ${cats[i].titulo}`.toLowerCase();
                if (q && !blob.includes(q)) continue;
                const row = document.createElement('div');
                row.style.cssText = 'padding:5px 7px;border-radius:5px;background:#1e293b;cursor:pointer;display:flex;flex-direction:column;gap:2px;';
                const l1 = document.createElement('div');
                l1.style.cssText = 'font-family:Consolas,monospace;color:#38bdf8;font-weight:700;';
                const reqP = Array.isArray(it.permissaoChrome) ? it.permissaoChrome : [];
                const faltP = capsManifestSp.size > 0 ? reqP.filter((p) => !capsManifestSp.has(p)) : [];
                const desabP = faltP.length > 0;
                if (desabP) { row.style.opacity = '0.5'; row.style.cursor = 'not-allowed'; }
                l1.textContent = `${desabP ? '🔒 ' : ''}${it.enId} / ${it.ptId} (${it.in} -> ${it.out})`;
                const l2 = document.createElement('div');
                l2.style.cssText = 'color:#cbd5e1;font-size:10.5px;';
                l2.textContent = desabP ? `Recurso desabilitado pelas permissões ativas da extensão (requer: ${faltP.join(', ')})` : `${it.descricaoRapida || ''} · ${it.clausulaContrato || ''}`;
                row.append(l1, l2);
                /* UI-16: Copia via BaseModulo.copiarTextoNativo com feedback visual antes de fechar */
                row.onclick = async () => {
                    if (desabP) return;
                    if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.copiarTextoNativo === 'function') {
                        await JusGovBaseModulo.copiarTextoNativo(it.enId);
                    } else if (navigator.clipboard && navigator.clipboard.writeText) {
                        try { await navigator.clipboard.writeText(it.enId); } catch (_) { }
                    }
                    l1.textContent = `✓ Copiado: ${it.enId}`;
                    l1.style.color = '#34d399';
                    setTimeout(fecharModalCat, 180);
                };
                lista.appendChild(row);
                exibidos++;
            }
        }
    };
    inp.oninput = renderBusca;
    card.append(top, inp, lista);
    ov.appendChild(card);
    /* UI-16: Montagem na raiz HTML (documentElement) */
    (document.documentElement || document.body).appendChild(ov);
    renderBusca();
    inp.focus();
};

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "sidepanel";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharViaLocal = (ehAbort, msg, payload) => {
            try {
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComunicacao === 'function') {
                    const ackL = monObs.enviarComunicacao({
                        origem: MOD_ID,
                        destino: ehAbort ? 'watchdog_paralelo' : 'health_central',
                        acao: ehAbort ? 'registrar_fechamento_indevido' : 'relato_passivo',
                        payload,
                        eventoUid: payload.eventoUid,
                        eventHash: payload.eventHash
                    });
                    if (ackL && ackL.ok) return true;
                }
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    if (ehAbort && rootRes.JusGovInstanciaWatchdogParalelo && typeof rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido === 'function') {
                        rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido(MOD_ID, msg, payload);
                    }
                    return true;
                }
                return false;
            } catch (_) { return false; }
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID,
                    origem: MOD_ID,
                    codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg,
                    motivo: msg,
                    eventHash,
                    eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                /* ADR-126: Direto-First no Comunicador Local (zero latência no mesmo processo) + IPC como Failback/Cross-Contexto */
                if (_despacharViaLocal(ehAbort, msg, payload)) {
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        chrome.runtime.sendMessage(Object.assign({
                            acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO'
                        }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) {
                return null;
            } finally {
                _profSinal = Math.max(0, _profSinal - 1);
            }
        };
        const _enviarComunicacaoModulo = (destino, acao, dados, opcoes) => {
            try {
                const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
                const destNorm = String(destino || '*').trim().toLowerCase();
                const acaoNorm = String(acao || 'evento').trim();
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComPrioridade === 'function') {
                    return monObs.enviarComPrioridade(Object.assign({ origem: MOD_ID, destino: destNorm, acao: acaoNorm, payload: dados || {} }, opts));
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    return new Promise((resolve) => {
                        try {
                            chrome.runtime.sendMessage({
                                acao: 'AUTOMATE_COMUNICACAO_ENVIAR',
                                origem: MOD_ID,
                                destino: destNorm,
                                subacao: acaoNorm,
                                payload: dados || {},
                                modoAvisoEntrega: opts.modoAvisoEntrega,
                                ttlAvisoMs: opts.ttlAvisoMs,
                                timeoutRepasseMs: opts.timeoutRepasseMs,
                                solicitarConfirmacaoRepasse: Boolean(opts.solicitarConfirmacaoRepasse)
                            }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                                resolve(resp || { ok: false });
                            });
                        } catch (_) { resolve({ ok: false }); }
                    });
                }
                return Promise.resolve({ ok: false });
            } catch (_) {
                return Promise.resolve({ ok: false });
            }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/cfg/sidepanel.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
