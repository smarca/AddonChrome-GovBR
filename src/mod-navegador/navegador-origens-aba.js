/* ==========================================================================
 * ARQUIVO: src/mod-navegador/navegador-origens-aba.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: NAVEGADOR - Rastreador Sob Demanda de Sub-Origens da Aba (Estilo IPvFoo)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-origens-aba.js
 * - Classe Exportada: JusGovNavegadorOrigensAba (self.JusGovNavegadorOrigensAba / window.JusGovNavegadorOrigensAba)
 * - Métodos Públicos: coletarOrigensDaAba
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

    class JusGovNavegadorOrigensAba extends Base {
        constructor() {
            super('NavegadorOrigensAba');
        }

        async coletarOrigensDaAba(tabId, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const idNum = Number(tabId);
            if (!Number.isFinite(idNum) || idNum <= 0 || !chromeApi || !chromeApi.tabs) {
                return { ok: false, tabId: idNum, mainOrigin: '', origens: [] };
            }
            const mapa = new Map();
            const registrar = (urlStr, fonte, ehPrincipal = false) => {
                try {
                    const u = new URL(String(urlStr || ''));
                    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
                    const key = u.origin.toLowerCase();
                    const reg = mapa.get(key) || { origin: u.origin, hostname: u.hostname, ehPrincipal: false, fontes: new Set(), count: 0 };
                    if (ehPrincipal) reg.ehPrincipal = true;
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

            const origens = Array.from(mapa.values())
                .map((r) => ({ origin: r.origin, hostname: r.hostname, ehPrincipal: r.ehPrincipal, fontes: Array.from(r.fontes), count: r.count }))
                .sort((a, b) => (b.ehPrincipal ? 1 : 0) - (a.ehPrincipal ? 1 : 0) || (b.count - a.count));

            return { ok: true, tabId: idNum, mainOrigin, origens };
        }

        static get NULL_OBJECT() {
            return Object.freeze({ coletarOrigensDaAba: async () => ({ ok: false, tabId: 0, mainOrigin: '', origens: [] }) });
        }
    }

    return JusGovNavegadorOrigensAba;
}));