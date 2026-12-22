/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-contexto-abas.js
- Hash: 9f5b4b84058404b9e55bed18a79e6b6f
- Sign: 53e15d6c9074c105193ad71524501a25c8aaf3d192f5ff7ab56bcdce18d50bb9
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-contexto-abas.js
 * - Classe Exportada: JusGovKernelContextoAbas (self.JusGovKernelContextoAbas) extends BaseModulo
 * - Responsabilidade: Fonte única de verdade O(1) de abas abertas, aba ativa, domínio, título
 *   e sistema judicial detectado (PJe, eproc, Projudi, SAJ, SEEU, Creta, PDPJ, STF, STJ),
 *   alimentada passivamente pelos eventos nativos chrome.tabs.* (zero polling) e compartilhada
 *   por Comunicação, Navegador, Pomodoro, Cópia e Automação.
 * - Referências: ADR-252, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelContextoAbas = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelContextoAbas'; } inicializar() { return true; } destruir() { return true; } };

    /* Regras de domínio são registradas dinamicamente pelo hospedeiro via registrarClassificadorUrl() e registrarPaginaInterna() */

    const NULL_ABAS = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        registrarAba: () => false,
        obterAba: () => null,
        obterAbaAtiva: () => null,
        listarAbas: () => [],
        listarAbasPorSistema: () => [],
        detectarSistema: () => 'web',
        registrarClassificadorUrl: () => false,
        registrarPaginaInterna: () => false,
        reclassificarTodasAbas: () => 0,
        assinarMudancas: () => () => {},
        descreverAbaAmigavel: () => 'Aba do browser',
        podarFechadas: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, abasAbertas: 0, abasFechadasCache: 0, sistemasDetectados: 0 }),
        destruir: () => true
    });

    class JusGovKernelContextoAbas extends Base {
        static get NULL_OBJECT() { return NULL_ABAS; }

        constructor(opcoes = {}) {
            super('JusGovKernelContextoAbas');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._abas = new Map();
            this._abaAtivaId = 0;
            this._abaAtivaPorJanela = new Map();
            this._classificadores = [];
            this._paginasInternas = [];
            this._rotulosInternos = new Map();
            this._ouvintes = new Set();
            this._listeners = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_contexto_abas', this);
            }
        }

        registrarClassificadorUrl(idRaw, padraoOuFn) {
            if (this._destruido) return false;
            const id = String(idRaw || '').trim().toLowerCase();
            if (!id || !padraoOuFn) return false;
            /* Testa tanto a URL completa quanto o hostname para regexes ancoradas em subdominio (^|\.) */
            const fn = typeof padraoOuFn === 'function'
                ? padraoOuFn
                : ((u, host) => Boolean(padraoOuFn instanceof RegExp
                    ? (padraoOuFn.test(u) || (host && padraoOuFn.test(host)))
                    : (u.toLowerCase().includes(String(padraoOuFn).toLowerCase()) || (host && host.toLowerCase().includes(String(padraoOuFn).toLowerCase())))));
            const idx = this._classificadores.findIndex((c) => c.id === id);
            if (idx >= 0) this._classificadores[idx].fn = fn;
            else this._classificadores.push({ id, fn });
            return true;
        }

        registrarPaginaInterna(trechoUrl, idSistema, rotuloAmigavel) {
            if (this._destruido) return false;
            const tr = String(trechoUrl || '').trim().toLowerCase();
            const id = String(idSistema || '').trim().toLowerCase();
            if (!tr || !id) return false;
            const ex = this._paginasInternas.find((p) => p.trecho === tr);
            if (ex) ex.id = id;
            else this._paginasInternas.push({ trecho: tr, id });
            if (rotuloAmigavel) this._rotulosInternos.set(id, String(rotuloAmigavel));
            return true;
        }

        detectarSistema(urlStr) {
            const u = String(urlStr || '').trim();
            if (!u) return 'desconhecido';
            const low = u.toLowerCase();
            for (let i = 0; i < this._paginasInternas.length; i++) {
                if (low.includes(this._paginasInternas[i].trecho)) return this._paginasInternas[i].id;
            }
            if (low.startsWith('chrome-extension://') || low.startsWith('moz-extension://')) return 'addon_pagina';
            if (low.startsWith('chrome://') || low.startsWith('edge://') || low.startsWith('about:')) return 'browser_interno';
            const host = this._extrairHost(u);
            for (let i = 0; i < this._classificadores.length; i++) {
                try { if (this._classificadores[i].fn(u, host)) return this._classificadores[i].id; } catch (_) { }
            }
            return 'web';
        }

        _extrairHost(urlStr) {
            if (!urlStr) return '';
            try {
                const o = new URL(urlStr);
                return o.protocol === 'chrome:' ? (`chrome://${o.hostname}`) : (o.hostname || o.protocol.replace(/:$/, ''));
            } catch (_) { return String(urlStr).slice(0, 32); }
        }

        registrarAba(tabIdRaw, meta = {}) {
            if (this._destruido) return false;
            const tid = Number(tabIdRaw || (meta && (meta.id || meta.tabId)) || 0);
            if (!tid) return false;
            const ant = this._abas.get(tid) || {};
            const url = String((meta && meta.url) || ant.url || '').trim();
            const titulo = String((meta && (meta.titulo || meta.title)) || ant.titulo || '').trim();
            const fechada = Boolean(meta && meta.fechada === true);
            const ativa = meta && meta.active !== undefined ? Boolean(meta.active) : Boolean(ant.ativa && !fechada);
            const winId = Number((meta && meta.windowId) || ant.windowId || 0);
            if (ant.windowId && winId > 0 && Number(ant.windowId) !== winId && this._abaAtivaPorJanela.get(Number(ant.windowId)) === tid) {
                this._abaAtivaPorJanela.delete(Number(ant.windowId));
            }
            if (ativa && !fechada) {
                if (winId > 0) {
                    const prevWinTab = this._abaAtivaPorJanela.get(winId);
                    if (prevWinTab && prevWinTab !== tid) {
                        const prevAt = this._abas.get(prevWinTab);
                        if (prevAt) prevAt.ativa = false;
                    }
                    this._abaAtivaPorJanela.set(winId, tid);
                } else if (this._abaAtivaId && this._abaAtivaId !== tid) {
                    const prevAt = this._abas.get(this._abaAtivaId);
                    if (prevAt) prevAt.ativa = false;
                }
                this._abaAtivaId = tid;
            } else if (fechada) {
                if (winId > 0 && this._abaAtivaPorJanela.get(winId) === tid) this._abaAtivaPorJanela.delete(winId);
                else this._abaAtivaPorJanela.forEach((vTid, wK) => { if (vTid === tid) this._abaAtivaPorJanela.delete(wK); });
                if (this._abaAtivaId === tid) {
                    const prox = this._abaAtivaPorJanela.values().next().value;
                    this._abaAtivaId = Number(prox || 0);
                }
            }
            const reg = {
                tabId: tid,
                windowId: winId,
                url,
                host: url ? this._extrairHost(url) : (ant.host || ''),
                titulo,
                sistema: url ? this.detectarSistema(url) : (ant.sistema || 'desconhecido'),
                ativa,
                fechada,
                ts: Date.now()
            };
            this._abas.set(tid, reg);
            if (this._abas.size > 200) {
                this.podarFechadas({ maxIdadeMs: 60000 });
                while (this._abas.size > 240) {
                    const k0 = this._abas.keys().next().value;
                    if (k0 === undefined || k0 === tid) break;
                    this._abas.delete(k0);
                }
            }
            if (this._ouvintes.size > 0 && (ant.url !== reg.url || ant.ativa !== reg.ativa || ant.fechada !== reg.fechada || ant.sistema !== reg.sistema)) {
                this._ouvintes.forEach((fn) => { try { fn(reg, ant); } catch (_) { } });
            }
            return true;
        }

        descreverAbaAmigavel(tabOuId) {
            if (!tabOuId) return '';
            let reg = null;
            if (typeof tabOuId === 'number' || typeof tabOuId === 'string') {
                reg = this._abas.get(Number(tabOuId || 0)) || null;
            } else if (typeof tabOuId === 'object') {
                const tid = Number(tabOuId.id || tabOuId.tabId || 0);
                if (tid && (tabOuId.url || tabOuId.title || tabOuId.titulo)) this.registrarAba(tid, tabOuId);
                reg = (tid && this._abas.get(tid)) || {
                    url: String(tabOuId.url || ''),
                    host: this._extrairHost(tabOuId.url || ''),
                    titulo: String(tabOuId.title || tabOuId.titulo || ''),
                    sistema: this.detectarSistema(tabOuId.url || ''),
                    fechada: Boolean(tabOuId.fechada)
                };
            }
            if (!reg) return 'Aba do browser';
            if (this._rotulosInternos.has(reg.sistema)) return this._rotulosInternos.get(reg.sistema);
            if (reg.sistema === 'addon_pagina') return reg.titulo ? `Extensão (${reg.titulo.slice(0, 24)})` : 'Página da Extensão';
            const tit = reg.titulo ? (reg.titulo.length > 28 ? (reg.titulo.slice(0, 27) + '…') : reg.titulo) : '';
            const suf = reg.fechada ? ' [fechada]' : '';
            if (tit && reg.host) return `Aba "${tit}" (${reg.host})${suf}`;
            if (reg.host) return `Aba (${reg.host})${suf}`;
            if (tit) return `Aba "${tit}"${suf}`;
            return reg.fechada ? 'Aba fechada' : 'Aba do browser';
        }

        reclassificarTodasAbas() {
            if (this._destruido) return 0;
            let n = 0;
            this._abas.forEach((v) => {
                if (!v || !v.url) return;
                const novo = this.detectarSistema(v.url);
                if (novo !== v.sistema) { v.sistema = novo; n++; }
            });
            return n;
        }

        assinarMudancas(fn) {
            if (this._destruido || typeof fn !== 'function') return () => {};
            this._ouvintes.add(fn);
            return () => { this._ouvintes.delete(fn); };
        }

        listarAbasPorSistema(sistemaId) {
            const s = String(sistemaId || '').trim().toLowerCase();
            if (!s) return [];
            const out = [];
            this._abas.forEach((v) => { if (v && !v.fechada && v.sistema === s) out.push(v); });
            return out;
        }

        async inicializar() {
            this._destruido = false;
            const tabsApi = (typeof chrome !== 'undefined' && chrome.tabs) ? chrome.tabs : null;
            if (!this._listeners && tabsApi) {
                const onUpd = (tid, ch, tab) => { if (!this._destruido && tid && (tab || ch)) this.registrarAba(tid, Object.assign({}, tab || {}, { url: (ch && ch.url) || (tab && tab.url), title: (ch && ch.title) || (tab && tab.title) })); };
                const onAct = (info) => {
                    if (this._destruido || !info || !info.tabId) return;
                    const ant = this._abas.get(info.tabId);
                    if (ant) {
                        this.registrarAba(info.tabId, { windowId: info.windowId || ant.windowId, active: true });
                    } else if (typeof tabsApi.get === 'function') {
                        try { tabsApi.get(info.tabId, (tb) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (tb && !this._destruido) this.registrarAba(tb.id, Object.assign({}, tb, { active: true })); }); } catch (_) { }
                    } else {
                        this.registrarAba(info.tabId, { windowId: info.windowId || 0, active: true });
                    }
                };
                const onRem = (tid) => { if (!this._destruido && tid) this.registrarAba(tid, { fechada: true, active: false }); };
                const onRep = (addId, remId) => {
                    if (this._destruido) return;
                    if (remId) this.registrarAba(remId, { fechada: true, active: false });
                    if (addId && typeof tabsApi.get === 'function') {
                        try { tabsApi.get(addId, (tb) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (!this._destruido) this.registrarAba(addId, tb || {}); }); } catch (_) { this.registrarAba(addId, {}); }
                    } else if (addId) this.registrarAba(addId, {});
                };
                if (tabsApi.onUpdated) tabsApi.onUpdated.addListener(onUpd);
                if (tabsApi.onActivated) tabsApi.onActivated.addListener(onAct);
                if (tabsApi.onRemoved) tabsApi.onRemoved.addListener(onRem);
                if (tabsApi.onReplaced) tabsApi.onReplaced.addListener(onRep);
                this._listeners = { onUpd, onAct, onRem, onRep };
            }
            if (tabsApi && typeof tabsApi.query === 'function') {
                await new Promise((resolve) => {
                    try {
                        tabsApi.query({}, (abas) => {
                            if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                            if (!this._destruido) (Array.isArray(abas) ? abas : []).forEach((a) => { if (a && a.id) this.registrarAba(a.id, a); });
                            resolve();
                        });
                    } catch (_) { resolve(); }
                });
            }
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_contexto_abas', (opts) => this.podarFechadas(opts));
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_contexto_abas', () => this.obterMetricas().abasFechadasCache);
            }
            return true;
        }

        estaVivo() { return !this._destruido; }
        obterAba(tabId) { return this._abas.get(Number(tabId || 0)) || null; }
        obterAbaAtiva(windowId = 0) { const tid = Number(windowId || 0) > 0 ? Number(this._abaAtivaPorJanela.get(Number(windowId)) || 0) : this._abaAtivaId; return tid ? (this._abas.get(tid) || null) : null; }
        listarAbas(incluirFechadas = false) {
            const out = [];
            this._abas.forEach((v) => { if (incluirFechadas || !v.fechada) out.push(v); });
            return out;
        }

        podarFechadas(opcoes = {}) {
            const agora = Date.now();
            const maxId = (opcoes && opcoes.agressivo) ? 0 : Number((opcoes && opcoes.maxIdadeMs) || 300000);
            let removidos = 0;
            this._abas.forEach((v, k) => {
                if (v && v.fechada && (agora - (v.ts || 0)) >= maxId) { this._abas.delete(k); removidos++; }
            });
            return { ok: true, removidos };
        }

        obterMetricas() {
            let abertas = 0, fechadas = 0;
            const sist = new Set();
            this._abas.forEach((v) => {
                if (!v) return;
                if (v.fechada) fechadas++;
                else { abertas++; if (v.sistema && !v.sistema.startsWith('addon_') && v.sistema !== 'web' && v.sistema !== 'desconhecido' && v.sistema !== 'browser_interno') sist.add(v.sistema); }
            });
            return { ok: !this._destruido, abasAbertas: abertas, abasFechadasCache: fechadas, abaAtivaId: this._abaAtivaId, sistemasDetectados: sist.size, sistemas: Array.from(sist) };
        }

        destruir() {
            const tabsApi = (typeof chrome !== 'undefined' && chrome.tabs) ? chrome.tabs : null;
            if (this._listeners && tabsApi) {
                try { if (tabsApi.onUpdated) tabsApi.onUpdated.removeListener(this._listeners.onUpd); } catch (_) { }
                try { if (tabsApi.onActivated) tabsApi.onActivated.removeListener(this._listeners.onAct); } catch (_) { }
                try { if (tabsApi.onRemoved) tabsApi.onRemoved.removeListener(this._listeners.onRem); } catch (_) { }
                try { if (tabsApi.onReplaced) tabsApi.onReplaced.removeListener(this._listeners.onRep); } catch (_) { }
            }
            this._listeners = null;
            this._destruido = true;
            this._abaAtivaId = 0;
            this._abaAtivaPorJanela.clear();
            this._ouvintes.clear();
            this._abas.clear();
            this._classificadores.length = 0;
            this._paginasInternas.length = 0;
            this._rotulosInternos.clear();
            /* M1: Desregistra podador/medidor no Kernel Memoria ao encerrar singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_contexto_abas');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_contexto_abas');
            }
            if (root && root.JusGovInstanciaKernelContextoAbas === this) root.JusGovInstanciaKernelContextoAbas = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_contexto_abas', this);
            return true;
        }
    }

    return JusGovKernelContextoAbas;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_contexto_abas';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-contexto-abas.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
