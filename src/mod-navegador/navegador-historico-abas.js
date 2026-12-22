/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-historico-abas.js
- Hash: f687011722533aff61f9c2b8e39d3803
- Sign: 3af2587e6330842650b35323209eb5da9ff45f1bba05cf910f46373fb44803fe
- ============================================================================ */

/*
 * MÓDULO: Navegador - Histórico MRU de Abas Ativas e Navegação Circular
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-historico-abas.js
 * - Classe Exportada: NavegadorHistoricoAbas (self.JusGovNavegadorHistoricoAbas) extends BaseModulo
 * - Métodos Públicos: _carregarHistoricoSession, _salvarHistoricoSession, inicializarHistoricoAbasAtivas, registrarAbaAtivadaHistorico, removerAbaHistorico, alternarParaUltimaAbaAtiva, navegarAbaCircular, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovNavegadorHistoricoAbas = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    /* Classe principal do módulo: NavegadorHistoricoAbas */
    class NavegadorHistoricoAbas extends Base {
        constructor() {
            super('NavegadorHistoricoAbas');
        }

        /* Método: instalar Em */
        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(NavegadorHistoricoAbas.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(NavegadorHistoricoAbas.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        async _carregarHistoricoSession(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!this._histAbas) {
                this._histAbas = { currentTabId: null, previousTabId: null, porJanela: {} };
            }
            if (this._histCarregado || !chromeApi || !chromeApi.storage || !chromeApi.storage.session) {
                return this._histAbas;
            }
            try {
                const res = await chromeApi.storage.session.get('jusgovHistoricoAbasAtivas');
                if (res && res.jusgovHistoricoAbasAtivas && typeof res.jusgovHistoricoAbasAtivas === 'object') {
                    const dados = res.jusgovHistoricoAbasAtivas;
                    this._histAbas.currentTabId = dados.currentTabId || null;
                    this._histAbas.previousTabId = dados.previousTabId || null;
                    this._histAbas.porJanela = (dados.porJanela && typeof dados.porJanela === 'object') ? { ...dados.porJanela } : {};
                }
                this._histCarregado = true;
            } catch (_) { }
            return this._histAbas;
        }

        _salvarHistoricoSession(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!this._histAbas || !chromeApi || !chromeApi.storage || !chromeApi.storage.session) return;
            try {
                chromeApi.storage.session.set({ jusgovHistoricoAbasAtivas: this._histAbas }).catch(() => { });
            } catch (_) { }
        }

        async inicializarHistoricoAbasAtivas(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const hist = await this._carregarHistoricoSession(chromeApi);
            if (chromeApi && chromeApi.tabs && typeof chromeApi.tabs.query === 'function') {
                try {
                    const abas = await chromeApi.tabs.query({ active: true, lastFocusedWindow: true });
                    if (Array.isArray(abas) && abas.length > 0 && abas[0].id) {
                        const aba = abas[0];
                        if (!hist.currentTabId) hist.currentTabId = aba.id;
                        const winKey = aba.windowId ? String(aba.windowId) : null;
                        if (winKey) {
                            if (!hist.porJanela[winKey]) {
                                hist.porJanela[winKey] = { currentTabId: aba.id, previousTabId: null };
                            } else if (!hist.porJanela[winKey].currentTabId) {
                                hist.porJanela[winKey].currentTabId = aba.id;
                            }
                        }
                        this._salvarHistoricoSession(chromeApi);
                    }
                } catch (_) { }
            }
        }

        async registrarAbaAtivadaHistorico(activeInfo, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!activeInfo || !activeInfo.tabId) return;
            const hist = await this._carregarHistoricoSession(chromeApi);
            const winKey = activeInfo.windowId ? String(activeInfo.windowId) : null;
            if (winKey) {
                if (!hist.porJanela[winKey]) {
                    hist.porJanela[winKey] = { currentTabId: null, previousTabId: null };
                }
                const winHist = hist.porJanela[winKey];
                if (winHist.currentTabId && winHist.currentTabId !== activeInfo.tabId) {
                    winHist.previousTabId = winHist.currentTabId;
                }
                winHist.currentTabId = activeInfo.tabId;
            }
            if (hist.currentTabId && hist.currentTabId !== activeInfo.tabId) {
                hist.previousTabId = hist.currentTabId;
            }
            hist.currentTabId = activeInfo.tabId;
            this._salvarHistoricoSession(chromeApi);
        }

        async removerAbaHistorico(tabId, removeInfo = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!tabId) return;
            const hist = await this._carregarHistoricoSession(chromeApi);
            if (hist.currentTabId === tabId) hist.currentTabId = null;
            if (hist.previousTabId === tabId) hist.previousTabId = null;
            const winKey = removeInfo && removeInfo.windowId ? String(removeInfo.windowId) : null;
            /* NAV-04: Remove chave de janela fechada e limpa referencias orfas em todas as janelas */
            if (winKey && removeInfo && removeInfo.isWindowClosing && hist.porJanela[winKey]) {
                delete hist.porJanela[winKey];
            }
            for (const wk of Object.keys(hist.porJanela || {})) {
                const slot = hist.porJanela[wk];
                if (!slot) { delete hist.porJanela[wk]; continue; }
                if (slot.currentTabId === tabId) slot.currentTabId = null;
                if (slot.previousTabId === tabId) slot.previousTabId = null;
                if (!slot.currentTabId && !slot.previousTabId) delete hist.porJanela[wk];
            }
            this._salvarHistoricoSession(chromeApi);
        }

        async alternarParaUltimaAbaAtiva(windowIdOpcional = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.tabs) return false;
            const hist = await this._carregarHistoricoSession(api);
            let alvoTabId = null;
            const winKey = windowIdOpcional ? String(windowIdOpcional) : null;
            if (winKey && hist.porJanela[winKey] && hist.porJanela[winKey].previousTabId) {
                alvoTabId = hist.porJanela[winKey].previousTabId;
            }
            if (!alvoTabId) alvoTabId = hist.previousTabId;
            if (!alvoTabId) return false;
            try {
                const tab = await api.tabs.get(alvoTabId);
                if (!tab) throw new Error('Tab ausente');
                await api.tabs.update(alvoTabId, { active: true });
                if (tab.windowId && api.windows && typeof api.windows.update === 'function') {
                    await api.windows.update(tab.windowId, { focused: true }).catch(() => { });
                }
                return true;
            } catch (_) {
                if (hist.previousTabId === alvoTabId) hist.previousTabId = null;
                if (winKey && hist.porJanela[winKey] && hist.porJanela[winKey].previousTabId === alvoTabId) {
                    hist.porJanela[winKey].previousTabId = null;
                }
                this._salvarHistoricoSession(api);
                return false;
            }
        }

        async navegarAbaCircular(direcao, sender = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.tabs || (direcao !== 'anterior' && direcao !== 'proxima')) return false;
            const windowId = (sender && sender.tab && sender.tab.windowId) ? sender.tab.windowId : undefined;
            const queryInfo = (windowId !== undefined) ? { windowId } : { lastFocusedWindow: true };
            try {
                const abas = await api.tabs.query(queryInfo);
                if (!abas || abas.length <= 1) return false;
                abas.sort((a, b) => a.index - b.index);
                let idxAtiva = abas.findIndex(t => t.active);
                if (idxAtiva === -1 && sender && sender.tab && sender.tab.id) {
                    idxAtiva = abas.findIndex(t => t.id === sender.tab.id);
                }
                if (idxAtiva === -1) idxAtiva = 0;
                const novoIdx = (direcao === 'anterior')
                    ? (idxAtiva - 1 + abas.length) % abas.length
                    : (idxAtiva + 1) % abas.length;
                const abaDestino = abas[novoIdx];
                if (abaDestino && abaDestino.id) {
                    await api.tabs.update(abaDestino.id, { active: true });
                    return true;
                }
            } catch (_) { }
            return false;
        }
    }

    Object.freeze(NavegadorHistoricoAbas.prototype);
    return Object.freeze(NavegadorHistoricoAbas);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_historico_abas";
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
            origem: "src/mod-navegador/navegador-historico-abas.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
