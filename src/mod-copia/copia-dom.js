/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-dom.js
- Hash: d543793db3f0197e1f2045d505921ffd
- Sign: 653293e0d3b814645cddb981c3bb58fecd249c71edf2b13911c296b95a222938
- ============================================================================ */

/*
 * MÓDULO: MOD-COPIA - Registro de Eventos DOM e Ciclo de Vida (AbortController)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-dom.js
 * - Classe Exportada: CopiaDomListeners (window.JusGovCopiaDomListeners)
 * - Herança: extends BaseDomListeners (src/lib/lib-base-modulo.js)
 * - Null Object: JusGovCopiaDomListeners.NULL_OBJECT
 * - Métodos Públicos: registrarListenersDOM(), destruirCicloVidaFrame()
 * - Regras / Seções: ENG-00 (Prioridade -1: <módulo>-dom.js), BUG-01 (Teardown), ARQ-10 (Seção 6.262)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) RESPONSABILIDADE ÚNICA (ENG-00):
 *    Isola 100% dos registros `addEventListener`, `AbortController`, `pagehide`/`pageshow`
 *    e desmontagem determinística de listeners DOM de `copia-selecionar.js`.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovCopiaDomListeners = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const gGlobal = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : {});
    const BasePai = (typeof gGlobal.JusGovBaseDomListeners === 'function')
        ? gGlobal.JusGovBaseDomListeners
        : class {
            criarNovoCicloAbort() { return (new AbortController()).signal; }
            abortarCicloAtual() { }
            protegerContexto(fn) { return fn; }
            destruir() { return true; }
        };

    const NULL_DOM = Object.freeze({
        registrarListenersDOM: () => null,
        destruirCicloVidaFrame: () => true
    });

    /* Classe principal do módulo: CopiaDomListeners */
    class CopiaDomListeners extends BasePai {
        #deps = {};

        constructor(deps = {}) {
            super('CopiaDomListeners');
            this.#deps = deps && typeof deps === 'object' ? deps : {};
        }

        static get NULL_OBJECT() {
            return NULL_DOM;
        }

        /* Método: destruir Ciclo Vida Frame */
        destruirCicloVidaFrame() {
            if (typeof this.#deps.aoAntesDeDestruir === 'function') {
                try { this.#deps.aoAntesDeDestruir(); } catch (_) { }
            }
            this.abortarCicloAtual();
            if (typeof window !== 'undefined' && window.__JUSGOV_ABORT_CONTROLLER__) {
                try { window.__JUSGOV_ABORT_CONTROLLER__.abort(); } catch (_) { }
                window.__JUSGOV_ABORT_CONTROLLER__ = null;
            }
            try {
                if (typeof document !== 'undefined') {
                    /* SC-06: Remove tambem containers de Flash, Marcadores, Avisos e folhas de estilo orfas no teardown */
                    document.querySelectorAll('#jusgov-modal-mapeamento-regra, .jusgov-dialog-input-rapido, #jusgov-hospedeiro-top-layer, #jusgov-inspetor-tempo-real, [data-jusgov-inspetor="true"], #jusgov-flash-contour-container, #jusgov-pasted-markers-container, #jusgov-validacao-flutuante, #jusgov-ui-tela-top-layer, #jusgov-style-selecao-amarela').forEach((el) => el.remove());
                }
            } catch (_) { }
            if (typeof window !== 'undefined') {
                window.__JUSGOV_MOTOR_SELECAO_ATIVO__ = false;
            }
            return true;
        }

        /* Método: registrar Listeners DOM */
        registrarListenersDOM() {
            if (typeof window !== 'undefined' && window.__JUSGOV_ABORT_CONTROLLER__) {
                try { window.__JUSGOV_ABORT_CONTROLLER__.abort(); } catch (_) { }
            }
            const signal = this.criarNovoCicloAbort();
            if (typeof window !== 'undefined') {
                window.__JUSGOV_MOTOR_SELECAO_ATIVO__ = true;
                window.__JUSGOV_ABORT_CONTROLLER__ = { abort: () => this.abortarCicloAtual(), signal };
            }
            if (typeof document !== 'undefined' && document.documentElement) {
                document.documentElement.__JUSGOV_DOC_LISTENERS_ATIVOS__ = true;
            }

            signal.addEventListener('abort', () => {
                if (typeof this.#deps.aoAbortarSignal === 'function') {
                    try { this.#deps.aoAbortarSignal(); } catch (_) { }
                }
            }, { once: true });

            window.addEventListener('pagehide', (e) => {
                if (!e || !e.persisted) {
                    this.destruirCicloVidaFrame();
                }
            }, { capture: true, signal });

            window.addEventListener('pageshow', (e) => {
                if (e && e.persisted && typeof this.#deps.aoRestaurarBfCache === 'function') {
                    this.#deps.aoRestaurarBfCache();
                }
            }, { capture: true, signal, passive: true });

            if (typeof this.#deps.aoInicializarObservadores === 'function') {
                this.#deps.aoInicializarObservadores(signal);
            }

            const p = (fn) => (typeof fn === 'function')
                ? this.protegerContexto(fn, () => this.destruirCicloVidaFrame())
                : (() => { });

            const d = this.#deps;
            if (typeof d.tratarBotoesLaterais4e5 === 'function') {
                const fnLat = p(d.tratarBotoesLaterais4e5);
                window.addEventListener('pointerdown', fnLat, { capture: true, signal });
                window.addEventListener('mousedown', fnLat, { capture: true, signal });
                window.addEventListener('pointerup', fnLat, { capture: true, signal });
                window.addEventListener('mouseup', fnLat, { capture: true, signal });
                window.addEventListener('auxclick', fnLat, { capture: true, signal });
                window.addEventListener('keydown', fnLat, { capture: true, signal });
                window.addEventListener('keyup', fnLat, { capture: true, signal });
            }

            document.addEventListener('mousedown', p(d.aoPressionarBotaoMouse), { capture: true, signal });
            document.addEventListener('mousemove', p(d.aoMoverMouse), { capture: true, passive: true, signal });
            document.addEventListener('mouseup', p(d.aoSoltarBotaoMouse), { capture: true, signal });
            document.addEventListener('focusin', p(d.lidarFocoInteligente), { capture: true, signal });
            document.addEventListener('auxclick', p(d.aoClicarAuxiliarMouse), { capture: true, signal });
            document.addEventListener('click', p(d.aoClicar), { capture: true, signal });
            document.addEventListener('dblclick', p(d.aoDuploCliqueInput), { capture: true, signal });
            document.addEventListener('change', p(d.aoAlterarSelectComAlt), { capture: true, signal });
            document.addEventListener('contextmenu', p(d.aoAbrirMenuContexto), { capture: true, signal });
            window.addEventListener('keydown', p(d.aoPressionarTecla), { capture: true, signal });
            window.addEventListener('help', p(d.aoHelpF1), { capture: true, signal });
            window.addEventListener('keyup', p(d.aoSoltarTecla), { capture: true, passive: true, signal });

            document.addEventListener('mouseleave', p((evLeave) => {
                if ((evLeave && evLeave.ctrlKey && evLeave.altKey && evLeave.shiftKey) || window.__JUSGOV_MODO_BARALHO__) return;
                if (typeof window !== 'undefined' && window.self !== window.top) return;
                const saiuViewport = !evLeave || evLeave.isTrusted === false ||
                    evLeave.clientX <= 0 || evLeave.clientY <= 0 ||
                    evLeave.clientX >= window.innerWidth || evLeave.clientY >= window.innerHeight;
                if (!saiuViewport) return;
                if (typeof d.ocultarInspetorEmTodosFrames === 'function') d.ocultarInspetorEmTodosFrames();
            }), { signal });
            document.addEventListener('visibilitychange', p(() => {
                if (document.hidden && typeof d.ocultarInspetorEmTodosFrames === 'function') {
                    d.ocultarInspetorEmTodosFrames();
                } else if (!document.hidden && typeof d.restaurarSelecaoCampoEditavel === 'function') {
                    d.restaurarSelecaoCampoEditavel();
                }
            }), { signal });
            window.addEventListener('message', p(d.aoMensagemCrossFrame), { signal });

            window.addEventListener('beforecopy', p(d.aoBeforeCopy), { capture: true, signal });
            window.addEventListener('copy', p(d.aoCopy), { capture: true, signal });
            window.addEventListener('jusgov:copia-nativa-interceptada', p(d.aoCopiaNativaMain), { capture: true, signal });
            window.addEventListener('selectstart', p(d.aoSelectStart), { capture: true, signal });
            document.addEventListener('paste', p(d.aoPastePassivo), { capture: true, signal, passive: true });
            document.addEventListener('selectionchange', p(d.aoSelectionChange), { capture: true, signal });
            window.addEventListener('load', p(d.aoLoadSubframe), { capture: true, passive: true, signal });
            document.addEventListener('mouseup', p(d.aoMouseUpRedeSeguranca), { capture: true, passive: true, signal });
            window.addEventListener('blur', p(d.aoWindowBlur), { passive: true, signal });
            window.addEventListener('focus', p(d.restaurarSelecaoCampoEditavel), { passive: true, signal });
            /* SC-06: Escuta scroll apenas uma vez em document (capture ja cobre viewport e sub-containers rolaveis) */
            document.addEventListener('scroll', p(d.aoScrollGlobal), { capture: true, passive: true, signal });
            window.addEventListener('resize', p(d.aoScrollGlobal), { passive: true, signal });

            return signal;
        }
    }

    Object.freeze(CopiaDomListeners.prototype);
    return Object.freeze(CopiaDomListeners);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_dom";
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
            origem: "src/mod-copia/copia-dom.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
