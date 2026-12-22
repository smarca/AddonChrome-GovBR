/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-acoes-abas.js
- Hash: 63826f1f48d6752a8d58c1ff98738fc4
- Sign: b8435731ddcb5e14695d660812e6b20f0b2fad0e4b83b0c5397391cfa5bd81ec
- ============================================================================ */

/*
 * MÓDULO: Navegador - Abertura, Ativação e Download de Links em Abas
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-acoes-abas.js
 * - Classe Exportada: NavegadorAcoesAbas (self.JusGovNavegadorAcoesAbas) extends BaseModulo
 * - Métodos Públicos: obterWindowIdAlvo, verificarOuAtivarAba, abrirNovaAba, baixarLink, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovNavegadorAcoesAbas = fabrica(raiz);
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

    /* Classe principal do módulo: NavegadorAcoesAbas */
    class NavegadorAcoesAbas extends Base {
        constructor() {
            super('NavegadorAcoesAbas');
        }

        /* Método: instalar Em */
        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(NavegadorAcoesAbas.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(NavegadorAcoesAbas.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        async obterWindowIdAlvo(sender = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (sender && sender.tab && sender.tab.windowId) return sender.tab.windowId;
            if (api && api.windows && typeof api.windows.getLastFocused === 'function') {
                try {
                    const ativa = await api.windows.getLastFocused({ windowTypes: ['normal'] });
                    return ativa ? ativa.id : null;
                } catch (_) { }
            }
            return null;
        }

        async verificarOuAtivarAba(urlAlvo, sender = null, config = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            const cfg = config || this._p_configuracoes || {};
            if (!api || !api.tabs || !urlAlvo || cfg.reutilizarAbasAbertas !== true) {
                return { reutilizada: false };
            }
            try {
                const antiDup = this._p_antiDuplicacao;
                const normalizador = (antiDup && typeof antiDup.normalizarUrlParaComparacao === 'function')
                    ? (u) => antiDup.normalizarUrlParaComparacao(u)
                    : (u) => String(u || '').trim().toLowerCase();
                const mapaAbas = (antiDup && typeof antiDup.obterMapaAbasUrls === 'function')
                    ? antiDup.obterMapaAbasUrls()
                    : new Map();
                const urlAlvoNorm = normalizador(urlAlvo);
                if (!urlAlvoNorm) return { reutilizada: false };

                const abas = await api.tabs.query({});
                const monitorarOrig = Boolean(cfg.monitorarUrlOriginalAbertura);
                const monitorarAtual = (cfg.monitorarUrlAtualPagina !== false);
                const protegerModificadas = (cfg.protegerGuiasModificadas !== false);
                /* NAV-03: Ordena candidatas pela mais antiga e respeita protegerGuiasModificadas */
                const abasOrdenadas = [...(Array.isArray(abas) ? abas : [])].sort((a, b) => {
                    const regA = mapaAbas.get(a.id);
                    const regB = mapaAbas.get(b.id);
                    const tsA = (regA && typeof regA.criadaEm === 'number') ? regA.criadaEm : (a.id || 0);
                    const tsB = (regB && typeof regB.criadaEm === 'number') ? regB.criadaEm : (b.id || 0);
                    return (tsA !== tsB) ? (tsA - tsB) : ((a.id || 0) - (b.id || 0));
                });
                const abaExistente = abasOrdenadas.find(t => {
                    if (!t || (sender && sender.tab && t.id === sender.tab.id)) return false;
                    const reg = mapaAbas.get(t.id);
                    const uAtual = normalizador(t.url || t.pendingUrl || '');
                    const uRegAtual = (reg && reg.urlAtual) ? normalizador(reg.urlAtual) : '';
                    const uEstab = (reg && reg.urlEstabilizada) ? normalizador(reg.urlEstabilizada) : '';
                    const uOrig = (reg && reg.urlOriginal) ? normalizador(reg.urlOriginal) : '';
                    const navegadaOuMod = Boolean(reg && (reg.paginaModificada || (uOrig && uOrig !== 'about:blank' && uOrig !== uAtual)));
                    if (protegerModificadas && navegadaOuMod && urlAlvoNorm !== uAtual) return false;
                    if (monitorarAtual && (urlAlvoNorm === uAtual || (uRegAtual && urlAlvoNorm === uRegAtual && uAtual === uRegAtual) || (uEstab && urlAlvoNorm === uEstab && uAtual === uEstab))) return true;
                    if (monitorarOrig && reg && !(protegerModificadas && navegadaOuMod)) {
                        return Boolean(uOrig && urlAlvoNorm === uOrig);
                    }
                    return false;
                });
                if (abaExistente) {
                    /* NAV-03: Usa reutilizarAbasFocoPrimeiroPlano (preferencia especifica de reutilizacao de abas) */
                    const emPrimeiroPlano = (cfg.reutilizarAbasFocoPrimeiroPlano !== undefined)
                        ? (cfg.reutilizarAbasFocoPrimeiroPlano !== false)
                        : ((cfg.abaEmPrimeiroPlano !== undefined) ? Boolean(cfg.abaEmPrimeiroPlano) : (cfg.abaEmSegundoPlano === false));
                    if (emPrimeiroPlano) {
                        await api.tabs.update(abaExistente.id, { active: true });
                        if (abaExistente.windowId && !(sender && sender.url && sender.url.includes('options.html')) && api.windows) {
                            await api.windows.update(abaExistente.windowId, { focused: true });
                        }
                    }
                    return { reutilizada: true, tabId: abaExistente.id };
                }
            } catch (_) { }
            return { reutilizada: false };
        }

        async abrirNovaAba(urlBruta, sender = null, config = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.tabs || !urlBruta) return false;
            try {
                const urlAlvo = (sender && sender.tab && sender.tab.url) ? new URL(urlBruta, sender.tab.url).href : String(urlBruta);
                /* NAV-03: Bloqueia esquemas inseguros (javascript:, vbscript:, data:text/html) antes de abrir guia */
                if (/^\s*(?:javascript|vbscript):|^\s*data:text\/html/i.test(urlAlvo)) return false;
                const cfg = config || this._p_configuracoes || {};
                const emPrimeiroPlano = (cfg.abaEmPrimeiroPlano !== undefined)
                    ? Boolean(cfg.abaEmPrimeiroPlano)
                    : (cfg.abaEmSegundoPlano === false);
                const optsCreate = { url: urlAlvo, active: emPrimeiroPlano };
                if (sender && sender.tab && typeof sender.tab.id === 'number') {
                    optsCreate.openerTabId = sender.tab.id;
                }
                await api.tabs.create(optsCreate);
                return true;
            } catch (_) {
                return false;
            }
        }

        async baixarLink(urlBruta, sender = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !urlBruta) return false;
            try {
                const urlAlvo = (sender && sender.tab && sender.tab.url) ? new URL(urlBruta, sender.tab.url).href : String(urlBruta);
                if (/^\s*(?:javascript|vbscript):|^\s*data:text\/html/i.test(urlAlvo)) return false;
                if (api.downloads && typeof api.downloads.download === 'function') {
                    try {
                        await api.downloads.download({ url: urlAlvo });
                        return true;
                    } catch (_) { }
                }
                if (api.tabs && typeof api.tabs.create === 'function') {
                    await api.tabs.create({ url: urlAlvo, active: false });
                    return true;
                }
            } catch (_) { }
            return false;
        }
    }

    Object.freeze(NavegadorAcoesAbas.prototype);
    return Object.freeze(NavegadorAcoesAbas);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_acoes_abas";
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
            origem: "src/mod-navegador/navegador-acoes-abas.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
