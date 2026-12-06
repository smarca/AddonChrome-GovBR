/* ==========================================================================
 * ARQUIVO: src/mod-navegador/navegador-origens-aba.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: NAVEGADOR - Rastreador Sob Demanda de Sub-Origens da Aba (Sob Demanda)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-origens-aba.js
 * - Classe Exportada: JusGovNavegadorOrigensAba (self.JusGovNavegadorOrigensAba / window.JusGovNavegadorOrigensAba)
 * - Métodos Públicos: coletarOrigensDaAba, ativarCapturaRedeSePermitido, limparAba
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / FEAT-145)
 * ========================================================================== */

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
