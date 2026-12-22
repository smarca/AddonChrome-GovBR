/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-origens-aba.js
- Hash: 20de6cbb8e5d848c575057aa78a40c96
- Sign: 26bf3c6a81e0f4547da7e49504d431dac0b2274c1f747302bd3770070582a4ab
- ============================================================================ */

/*
 * MÓDULO: NAVEGADOR - Rastreador Sob Demanda de Sub-Origens da Aba (Sob Demanda)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-origens-aba.js
 * - Classe Exportada: JusGovNavegadorOrigensAba (self.JusGovNavegadorOrigensAba / window.JusGovNavegadorOrigensAba)
 * - Métodos Públicos: coletarOrigensDaAba, ativarCapturaRedeSePermitido, limparAba
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / FEAT-145)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovNavegadorOrigensAba = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const Base = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'NavegadorOrigensAba'; } };

    const _redePorAba = new Map();
    let _webRequestRegistrado = false;

    /* Rotina auxiliar: registrar Evento Rede */
    function registrarEventoRede(tabId, urlStr, ipStr, redirecionado, reiniciarAba = false) {
        const idNum = Number(tabId);
        if (!Number.isFinite(idNum) || idNum <= 0) return;
        try {
            const u = new URL(String(urlStr || ''));
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
            if (reiniciarAba) _redePorAba.delete(idNum);
            let mapaAba = _redePorAba.get(idNum);
            if (!mapaAba) {
                mapaAba = new Map();
                _redePorAba.set(idNum, mapaAba);
            }
            const key = u.origin.toLowerCase();
            if (!mapaAba.has(key) && mapaAba.size >= 120) return;
            const reg = mapaAba.get(key) || { origin: u.origin, hostname: u.hostname, ip: '', redirecionado: false, count: 0 };
            if (ipStr) reg.ip = String(ipStr);
            if (redirecionado) reg.redirecionado = true;
            reg.count++;
            mapaAba.set(key, reg);
        } catch (_) { }
    }

    /* Classe principal do módulo: JusGovNavegadorOrigensAba */
    class JusGovNavegadorOrigensAba extends Base {
        constructor() {
            super('NavegadorOrigensAba');
        }

        async ativarCapturaRedeSePermitido(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (_webRequestRegistrado) return true;
            if (!chromeApi || !chromeApi.permissions || typeof chromeApi.permissions.contains !== 'function') return false;
            try {
                const permitido = await new Promise((resolve) => {
                    try {
                        chromeApi.permissions.contains({ permissions: ['webRequest'] }, (ok) => {
                            if (chromeApi.runtime && chromeApi.runtime.lastError) { resolve(false); return; }
                            resolve(Boolean(ok));
                        });
                    } catch (_) { resolve(false); }
                });
                if (!permitido || !chromeApi.webRequest) return false;
                if (!_webRequestRegistrado) {
                    const filtro = { urls: ['<all_urls>'] };
                    if (chromeApi.webRequest.onResponseStarted) {
                        chromeApi.webRequest.onResponseStarted.addListener((det) => {
                            if (!det) return;
                            const rein = (det.frameId === 0 && det.type === 'main_frame');
                            registrarEventoRede(det.tabId, det.url, det.ip || '', false, rein);
                        }, filtro);
                    }
                    if (chromeApi.webRequest.onBeforeRedirect) {
                        chromeApi.webRequest.onBeforeRedirect.addListener((det) => {
                            if (!det) return;
                            registrarEventoRede(det.tabId, det.url, det.ip || '', true, false);
                            if (det.redirectUrl) registrarEventoRede(det.tabId, det.redirectUrl, '', true, false);
                        }, filtro);
                    }
                    _webRequestRegistrado = true;
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        /* Método: limpar Aba */
        limparAba(tabId) {
            const idNum = Number(tabId);
            if (Number.isFinite(idNum) && idNum > 0) {
                _redePorAba.delete(idNum);
            }
        }

        async coletarOrigensDaAba(tabId, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const idNum = Number(tabId);
            if (!Number.isFinite(idNum) || idNum <= 0 || !chromeApi || !chromeApi.tabs) {
                return { ok: false, tabId: idNum, mainOrigin: '', origens: [], capturaRedeAtiva: _webRequestRegistrado };
            }
            await this.ativarCapturaRedeSePermitido(chromeApi);
            const mapa = new Map();
            const registrar = (urlStr, fonte, ehPrincipal = false, ipStr = '', redirecionado = false) => {
                try {
                    const u = new URL(String(urlStr || ''));
                    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
                    const key = u.origin.toLowerCase();
                    const reg = mapa.get(key) || { origin: u.origin, hostname: u.hostname, ehPrincipal: false, fontes: new Set(), count: 0, ip: '', redirecionado: false };
                    if (ehPrincipal) reg.ehPrincipal = true;
                    if (ipStr && !reg.ip) reg.ip = String(ipStr);
                    if (redirecionado) reg.redirecionado = true;
                    reg.fontes.add(fonte);
                    reg.count++;
                    mapa.set(key, reg);
                } catch (_) { }
            };

            let mainOrigin = '';
            try {
                const aba = await chromeApi.tabs.get(idNum);
                if (aba && aba.url) {
                    const uMain = new URL(aba.url);
                    mainOrigin = uMain.origin;
                    registrar(aba.url, 'main_frame', true);
                }
            } catch (_) { }

            try {
                if (chromeApi.webNavigation && typeof chromeApi.webNavigation.getAllFrames === 'function') {
                    const frames = await chromeApi.webNavigation.getAllFrames({ tabId: idNum });
                    (Array.isArray(frames) ? frames : []).forEach((fr) => {
                        if (fr && fr.url) registrar(fr.url, fr.frameId === 0 ? 'main_frame' : 'sub_frame', fr.frameId === 0);
                    });
                }
            } catch (_) { }

            try {
                if (chromeApi.scripting && typeof chromeApi.scripting.executeScript === 'function') {
                    const resFrames = await chromeApi.scripting.executeScript({
                        target: { tabId: idNum, allFrames: true },
                        func: () => {
                            const urls = [];
                            try {
                                const navs = performance.getEntriesByType('navigation') || [];
                                navs.forEach((e) => { if (e && e.name) urls.push(e.name); });
                                const recs = performance.getEntriesByType('resource') || [];
                                recs.forEach((e) => { if (e && e.name) urls.push(e.name); });
                            } catch (_) { }
                            return urls;
                        }
                    });
                    (Array.isArray(resFrames) ? resFrames : []).forEach((fr) => {
                        (Array.isArray(fr && fr.result) ? fr.result : []).forEach((uStr) => registrar(uStr, 'resource', false));
                    });
                }
            } catch (_) { }

            const mapaRede = _redePorAba.get(idNum);
            if (mapaRede && mapaRede.size > 0) {
                mapaRede.forEach((r) => {
                    registrar(r.origin, r.redirecionado ? 'redirect' : 'network', false, r.ip, r.redirecionado);
                });
            }

            const origens = Array.from(mapa.values())
                .map((r) => ({ origin: r.origin, hostname: r.hostname, ehPrincipal: r.ehPrincipal, fontes: Array.from(r.fontes), count: r.count, ip: r.ip, redirecionado: r.redirecionado }))
                .sort((a, b) => (b.ehPrincipal ? 1 : 0) - (a.ehPrincipal ? 1 : 0) || (b.count - a.count));

            return { ok: true, tabId: idNum, mainOrigin, origens, capturaRedeAtiva: _webRequestRegistrado };
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                coletarOrigensDaAba: async () => ({ ok: false, tabId: 0, mainOrigin: '', origens: [], capturaRedeAtiva: false }),
                ativarCapturaRedeSePermitido: async () => false,
                limparAba: () => { }
            });
        }
    }

    return JusGovNavegadorOrigensAba;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_origens_aba";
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
            origem: "src/mod-navegador/navegador-origens-aba.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
