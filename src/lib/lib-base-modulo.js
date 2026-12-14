/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-base-modulo.js
- Hash: 087d23144375390acd8d283cbd8b0575
- Sign: 69486328a56fe99a43ef9545c1a5a435eb7c5e2068c29dc687945151e8fec0b3
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Classes-Base POO Reutilizáveis (Herança & Polimorfismo)
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-base-modulo.js
 * - Classes Exportadas:
 *     BaseModulo (self.JusGovBaseModulo / window.JusGovBaseModulo),
 *     BaseSyncCfg (self.JusGovBaseSyncCfg / window.JusGovBaseSyncCfg),
 *     BaseDomListeners (self.JusGovBaseDomListeners / window.JusGovBaseDomListeners)
 * - Métodos Polimórficos: inicializar(), aplicarConfig(cfg), registrarEventos(signal), destruir()
 * - Regras / Seções: ENG-00 (Prioridade -1: 15 Pilares POO - Herança extends, Polimorfismo,
 *   Encapsulamento, Abstração, Reusabilidade), ARQ-10 (Seção 6.262)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) HERANÇA REAL (`extends`) E POLIMORFISMO:
 *    Fornece 3 classes-base abstratas reutilizáveis por todos os módulos do projeto:
 *    - `BaseModulo`: ciclo de vida padronizado (`inicializar`, `aplicarConfig`, `destruir`),
 *      verificação segura de contexto vivo da extensão e encapsulamento de estado `#ativo`.
 *    - `BaseSyncCfg extends BaseModulo`: gerencia `chrome.storage.onChanged` e
 *      `chrome.runtime.onMessage` com teardown determinístico (`removerOuvintes()`),
 *      eliminando duplicação de boilerplate de sincronização entre módulos.
 *    - `BaseDomListeners extends BaseModulo`: gerencia `AbortController`, guarda
 *      `protegerContexto(fn)` e desmontagem atômica via `destruir()`.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        const exp = fabrica();
        raiz.JusGovBaseModulo = exp.BaseModulo;
        raiz.JusGovBaseSyncCfg = exp.BaseSyncCfg;
        raiz.JusGovBaseDomListeners = exp.BaseDomListeners;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Classe principal do módulo: BaseModulo */
    class BaseModulo {
        #nome = 'BaseModulo';
        #inicializado = false;
        #ativo = true;

        constructor(nome = 'BaseModulo') {
            this.#nome = String(nome || 'BaseModulo');
        }

        get nomeModulo() {
            return this.#nome;
        }

        get inicializado() {
            return this.#inicializado;
        }

        get ativo() {
            return this.#ativo;
        }

        set ativo(v) {
            this.#ativo = Boolean(v);
        }

        /* Método: marcar Inicializado */
        marcarInicializado(valor = true) {
            this.#inicializado = Boolean(valor);
        }

        /* Método: verificar Contexto Extensao Vivo */
        verificarContextoExtensaoVivo() {
            try {
                if (typeof chrome === 'undefined' || !chrome.runtime) return true;
                return Boolean(chrome.runtime.id);
            } catch (_) {
                return false;
            }
        }

        /* Método: inicializar */
        inicializar() {
            this.#inicializado = true;
            return true;
        }

        /* Método: aplicar Config */
        aplicarConfig(_cfg) {
            return true;
        }

        /* Método: destruir */
        destruir() {
            this.#inicializado = false;
            return true;
        }
    }

    /* Classe principal do módulo: BaseSyncCfg */
    class BaseSyncCfg extends BaseModulo {
        #ouvinteStorage = null;
        #ouvinteMensagem = null;
        #ouvintesRegistrados = false;

        constructor(nome = 'BaseSyncCfg') {
            super(nome);
        }

        get ouvintesRegistrados() {
            return this.#ouvintesRegistrados;
        }

        /* Método: registrar Ouvintes Ipc */
        registrarOuvintesIpc(aoMudarStorageFn, aoReceberMensagemFn) {
            this.removerOuvintes();
            if (typeof chrome === 'undefined') return false;
            try {
                if (typeof aoMudarStorageFn === 'function' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                    this.#ouvinteStorage = (changes, area) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return;
                        }
                        try { aoMudarStorageFn(changes, area); } catch (_) { }
                    };
                    chrome.storage.onChanged.addListener(this.#ouvinteStorage);
                }
                if (typeof aoReceberMensagemFn === 'function' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
                    this.#ouvinteMensagem = (msg, sender, sendResponse) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return false;
                        }
                        try { return aoReceberMensagemFn(msg, sender, sendResponse); } catch (_) { return false; }
                    };
                    chrome.runtime.onMessage.addListener(this.#ouvinteMensagem);
                }
                this.#ouvintesRegistrados = true;
                return true;
            } catch (_) {
                return false;
            }
        }

        /* Método: remover Ouvintes */
        removerOuvintes() {
            if (!this.#ouvintesRegistrados) return false;
            this.#ouvintesRegistrados = false;
            try {
                if (this.#ouvinteStorage && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.removeListener === 'function') {
                    chrome.storage.onChanged.removeListener(this.#ouvinteStorage);
                }
            } catch (_) { }
            try {
                if (this.#ouvinteMensagem && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.removeListener === 'function') {
                    chrome.runtime.onMessage.removeListener(this.#ouvinteMensagem);
                }
            } catch (_) { }
            this.#ouvinteStorage = null;
            this.#ouvinteMensagem = null;
            return true;
        }

        /* Método: destruir */
        destruir() {
            this.removerOuvintes();
            return super.destruir();
        }
    }

    /* Classe principal do módulo: BaseDomListeners */
    class BaseDomListeners extends BaseModulo {
        #abortController = null;

        constructor(nome = 'BaseDomListeners') {
            super(nome);
        }

        get signal() {
            return this.#abortController ? this.#abortController.signal : null;
        }

        /* Método: criar Novo Ciclo Abort */
        criarNovoCicloAbort() {
            this.abortarCicloAtual();
            this.#abortController = new AbortController();
            return this.#abortController.signal;
        }

        abortarCicloAtual() {
            if (this.#abortController) {
                try { this.#abortController.abort(); } catch (_) { }
                this.#abortController = null;
            }
        }

        protegerContexto(fn, aoInvalidar = null) {
            return (...args) => {
                if (!this.verificarContextoExtensaoVivo()) {
                    if (typeof aoInvalidar === 'function') {
                        try { aoInvalidar(); } catch (_) { }
                    }
                    return;
                }
                return fn(...args);
            };
        }

        registrarEventos(_signal) {
            return true;
        }

        destruir() {
            this.abortarCicloAtual();
            return super.destruir();
        }
    }

    return Object.freeze({
        BaseModulo: Object.freeze(BaseModulo),
        BaseSyncCfg: Object.freeze(BaseSyncCfg),
        BaseDomListeners: Object.freeze(BaseDomListeners)
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_base_modulo";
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
            origem: "src/lib/lib-base-modulo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
