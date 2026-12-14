/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/sincronizacao-web.js
- Hash: 3b84e9305fc73a7e5368560998832a7b
- Sign: 54b9ec95a8b5253f3e792ca9e84766bd599dc21d48309bab5738c1020a7ee771
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/sincronizacao-web.js
 * - Classe Exportada: JusGovAutomateSincronizacao (self.JusGovAutomateSincronizacao / self.JusGovMarcaSincronizacao) extends BaseModulo
 * - Responsabilidade: Barramento Unificado de Observação & Sincronização Web (v2.0, zero polling, 100% CWS-Safe):
 *   (1) Ponte passiva com o sensor MAIN world (`observador-rede-rota-main.js` via postMessage) para
 *       contagem exata de fetch/XHR em voo (`sync.netIdle`), captura de respostas HTTP (`sync.netWait`/`net.wait`)
 *       e navegação SPA (`sync.routeWait`/`route.wait` — Navigation API + pushState/replaceState);
 *   (2) Estabilidade DOM (`sync.domStable` via MutationObserver) e visibilidade em tela (`sync.inViewport` via IntersectionObserver);
 *   (3) Controle de cadência (`sync.throttle`/`debounce`), sinalização cross-frame (`sync.signal`/`waitSignal`),
 *       barreiras (`sync.barrier`), CountDownLatch (`sync.latch`), filas CSP (`sync.queue*`) e `sync.waitState`.
 * - Referências: ROOT-00 (Prioridade -99), ROOT-22 (Safe-Delete / NULL_OBJECT), ADR-051, ADR-056, ARQ-87, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const Cls = factory(root);
        root.JusGovAutomateSincronizacao = Cls;
        root.JusGovMarcaSincronizacao = Cls;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const MARCA_CANAL_MAIN = '__JUSGOV_OBS_MAIN_V1__';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseModuloFallback {
            constructor(nome) { this._nome = nome || 'SincronizacaoWeb'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    function casarPadraoUrl(urlAlvo, padrao) {
        const p = String(padrao || '').trim();
        if (!p || p === '*') return true;
        const u = String(urlAlvo || '');
        if (p.startsWith('/') && p.lastIndexOf('/') > 0) {
            const i = p.lastIndexOf('/');
            try { return new RegExp(p.slice(1, i), p.slice(i + 1) || 'i').test(u); } catch (_) { }
        }
        if (p.includes('*')) {
            try {
                const esc = p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                return new RegExp(esc, 'i').test(u);
            } catch (_) { }
        }
        return u.toLowerCase().includes(p.toLowerCase());
    }

    class JusGovAutomateSincronizacao extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({
                on: () => (() => { }),
                emit: () => { },
                aguardarDomEstavel: async () => true,
                aguardarVisivelViewport: async () => true,
                aguardarRedeOciosa: async () => true,
                aguardarRedeUrl: async () => ({ ok: false, url: '', status: 0, body: '' }),
                aguardarRota: async () => ({ ok: false, url: '' }),
                validarSegurancaMensagem: () => false,
                aplicarThrottle: async () => true,
                aplicarDebounce: async () => true,
                emitirSinal: async () => true,
                aguardarSinal: async () => '',
                aguardarBarreira: async () => true,
                operarLatch: async () => true,
                operarFila: async () => null,
                aguardarEstado: async () => true
            });
        }

        constructor(opcoes = {}) {
            super('JusGovAutomateSincronizacao');
            this.seletores = (opcoes && opcoes.seletores) || null;
            this.ponteAbas = (opcoes && typeof opcoes.ponteAbas === 'function') ? opcoes.ponteAbas : null;
            this.espera = (opcoes && opcoes.espera) || null;
            this._ouvintesEventos = new Map();
            this._sensorMainAtivo = false;
            this._pendentesRedeMain = 0;
            this._historicoRede = [];
            this._ultimaRota = (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
            this._ultimoThrottlePorChave = new Map();
            this._timersDebounce = new Map();
            this._sinaisLocais = new Map();
            this._ouvintesSinaisLocais = new Map();
            this._filasLocais = new Map();
            this._barreirasLocais = new Map();
            this._latchesLocais = new Map();
            this._estadosLocais = new Map();
            this._tokenSessao = this._estabelecerTokenSessaoIsolado();
            this._conectarPonteSensorMain();
        }

        _estabelecerTokenSessaoIsolado() {
            const ATTR_NONCE = 'data-jg-obs-nonce';
            if (typeof window !== 'undefined' && typeof window.__JUSGOV_ISOLATED_OBS_TOKEN__ === 'string' && window.__JUSGOV_ISOLATED_OBS_TOKEN__.length >= 16) {
                return window.__JUSGOV_ISOLATED_OBS_TOKEN__;
            }
            let tok = '';
            const raizDoc = (typeof document !== 'undefined') ? document.documentElement : null;
            if (raizDoc && typeof raizDoc.getAttribute === 'function') {
                try {
                    const ex = raizDoc.getAttribute(ATTR_NONCE);
                    if (ex && ex.length >= 16) {
                        raizDoc.removeAttribute(ATTR_NONCE);
                        tok = ex;
                    }
                } catch (_) { }
            }
            if (!tok) {
                try {
                    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
                        const b = new Uint8Array(16);
                        crypto.getRandomValues(b);
                        for (let i = 0; i < b.length; i++) tok += b[i].toString(16).padStart(2, '0');
                    }
                } catch (_) { }
                if (!tok) tok = 'jg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
                if (raizDoc && typeof raizDoc.setAttribute === 'function') {
                    try {
                        raizDoc.setAttribute(ATTR_NONCE, tok);
                        setTimeout(() => { try { if (raizDoc.getAttribute(ATTR_NONCE) === tok) raizDoc.removeAttribute(ATTR_NONCE); } catch (_) { } }, 4000);
                    } catch (_) { }
                }
            }
            if (typeof window !== 'undefined') window.__JUSGOV_ISOLATED_OBS_TOKEN__ = tok;
            return tok;
        }

        obterTokenSessao() {
            return this._tokenSessao;
        }

        validarSegurancaMensagem(ev) {
            if (!ev || (typeof window !== 'undefined' && ev.source !== window)) return false;
            const msg = ev.data;
            if (!msg || typeof msg !== 'object') return false;
            if (msg.canal !== MARCA_CANAL_MAIN || msg.origem !== 'MAIN_WORLD') return false;
            if (!this._tokenSessao || msg.token !== this._tokenSessao) return false;
            return true;
        }

        /* Pub/Sub interno para acoplamento ao Motor Híbrido e Signals */
        on(evento, cb) {
            if (!evento || typeof cb !== 'function') return () => { };
            if (!this._ouvintesEventos.has(evento)) this._ouvintesEventos.set(evento, new Set());
            this._ouvintesEventos.get(evento).add(cb);
            return () => { try { this._ouvintesEventos.get(evento).delete(cb); } catch (_) { } };
        }

        emit(evento, payload) {
            const set = this._ouvintesEventos.get(evento);
            if (!set || set.size === 0) return;
            set.forEach((cb) => { try { cb(payload); } catch (_) { } });
        }

        _conectarPonteSensorMain() {
            if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
            this._onMsgMain = (ev) => {
                if (!this.validarSegurancaMensagem(ev)) return;
                const msg = ev.data;
                this._sensorMainAtivo = true;
                const d = msg.dados || {};
                if (msg.tipo === 'net:start') {
                    this._pendentesRedeMain = Number(d.pending ?? (this._pendentesRedeMain + 1));
                    this.emit('net:start', d);
                } else if (msg.tipo === 'net:response') {
                    const reg = { url: String(d.url || ''), status: Number(d.status || 0), body: String(d.body || ''), kind: d.kind || 'fetch', ts: msg.ts || Date.now() };
                    this._historicoRede.push(reg);
                    if (this._historicoRede.length > 40) this._historicoRede.shift();
                    this.emit('net:response', reg);
                } else if (msg.tipo === 'net:end') {
                    this._pendentesRedeMain = Math.max(0, Number(d.pending ?? (this._pendentesRedeMain - 1)));
                    this.emit('net:end', d);
                    if (this._pendentesRedeMain === 0) this.emit('net:idle', { pending: 0 });
                } else if (msg.tipo === 'net:idle') {
                    this._pendentesRedeMain = 0;
                    this.emit('net:idle', d);
                } else if (msg.tipo === 'route:change') {
                    this._ultimaRota = String(d.url || '');
                    this.emit('route:change', d);
                }
            };
            window.addEventListener('message', this._onMsgMain);
            const onFallbackRota = (orig) => {
                const u = String((window.location && window.location.href) || '');
                if (u && u !== this._ultimaRota) {
                    const ant = this._ultimaRota;
                    this._ultimaRota = u;
                    this.emit('route:change', { url: u, previousUrl: ant, origem: orig });
                }
            };
            window.addEventListener('popstate', () => onFallbackRota('popstate'), { passive: true });
            window.addEventListener('hashchange', () => onFallbackRota('hashchange'), { passive: true });
        }

        _abortado() {
            return Boolean(this.espera && this.espera.abortarAtivo);
        }

        /* 1. sync.domStable(@Obj?, quietMs=250, timeoutMs=10000) */
        async aguardarDomEstavel(objetoAlvo = '', quietMs = 250, timeoutMs = 10000, variaveisLocais = {}) {
            const qMs = Math.max(30, Number(quietMs) || 250);
            const tMs = Math.max(qMs + 50, Number(timeoutMs) || 10000);
            if (typeof MutationObserver !== 'function' || typeof document === 'undefined') {
                await new Promise((r) => setTimeout(r, Math.min(qMs, 500)));
                return true;
            }
            let alvo = null;
            if (objetoAlvo && this.seletores && typeof this.seletores.localizarElemento === 'function') {
                alvo = this.seletores.localizarElemento(objetoAlvo, variaveisLocais);
            }
            if (!alvo) alvo = document.body || document.documentElement;
            if (!alvo) return true;

            return new Promise((resolve) => {
                let concluido = false, timerQuieto = null, timerMax = null;
                const finalizar = (ok) => {
                    if (concluido) return;
                    concluido = true;
                    try { obs.disconnect(); } catch (_) { }
                    clearTimeout(timerQuieto); clearTimeout(timerMax);
                    resolve(Boolean(ok));
                };
                const obs = new MutationObserver(() => {
                    if (concluido) return;
                    if (this._abortado()) { finalizar(false); return; }
                    clearTimeout(timerQuieto);
                    timerQuieto = setTimeout(() => finalizar(true), qMs);
                });
                try { obs.observe(alvo, { childList: true, subtree: true, attributes: true, characterData: true }); } catch (_) { finalizar(true); return; }
                timerQuieto = setTimeout(() => finalizar(true), qMs);
                timerMax = setTimeout(() => finalizar(true), tMs);
            });
        }

        /* 1b. sync.inViewport(@Obj, threshold=0.1, timeoutMs=10000) — IntersectionObserver nativo (lazy-load zero polling) */
        async aguardarVisivelViewport(objetoAlvo = '', threshold = 0.1, timeoutMs = 10000, variaveisLocais = {}) {
            const tMs = Math.max(100, Number(timeoutMs) || 10000);
            const limiar = Math.max(0, Math.min(1, Number(threshold) || 0.1));
            if (typeof document === 'undefined' || !objetoAlvo) return false;

            const resolverEl = () => {
                if (this.seletores && typeof this.seletores.localizarElemento === 'function') {
                    return this.seletores.localizarElemento(objetoAlvo, variaveisLocais);
                }
                try { return document.querySelector(String(objetoAlvo)); } catch (_) { return null; }
            };

            let el = resolverEl();
            if (!el && typeof MutationObserver === 'function') {
                el = await new Promise((resolve) => {
                    let fim = false;
                    const done = (v) => { if (fim) return; fim = true; try { mo.disconnect(); } catch (_) { } clearTimeout(tm); resolve(v); };
                    const mo = new MutationObserver(() => { const f = resolverEl(); if (f) done(f); });
                    try { mo.observe(document.body || document.documentElement, { childList: true, subtree: true }); } catch (_) { done(null); return; }
                    const tm = setTimeout(() => done(resolverEl()), Math.min(tMs, 5000));
                });
            }
            if (!el) return false;
            if (typeof IntersectionObserver !== 'function') return Boolean(el.offsetParent !== null);

            return new Promise((resolve) => {
                let fim = false;
                const done = (ok) => { if (fim) return; fim = true; try { io.disconnect(); } catch (_) { } clearTimeout(tm); resolve(Boolean(ok)); };
                const io = new IntersectionObserver((entries) => {
                    if (entries && entries.some((e) => e.isIntersecting && e.intersectionRatio >= limiar)) done(true);
                }, { threshold: limiar });
                try { io.observe(el); } catch (_) { done(true); return; }
                const tm = setTimeout(() => done(false), tMs);
            });
        }

        /* 2. sync.netIdle(quietMs=300, timeoutMs=10000) — Combina contagem REAL de fetch/XHR (MAIN world) + PerformanceObserver */
        async aguardarRedeOciosa(quietMs = 300, timeoutMs = 10000) {
            const qMs = Math.max(50, Number(quietMs) || 300);
            const tMs = Math.max(qMs + 100, Number(timeoutMs) || 10000);
            return new Promise((resolve) => {
                let concluido = false, timerQuieto = null, timerMax = null, perfObs = null;
                const offStart = this.on('net:start', () => { clearTimeout(timerQuieto); timerQuieto = null; });
                const offEnd = this.on('net:end', () => agendarSeOcioso());
                const offIdle = this.on('net:idle', () => agendarSeOcioso());

                const finalizar = (ok) => {
                    if (concluido) return;
                    concluido = true;
                    try { if (perfObs) perfObs.disconnect(); } catch (_) { }
                    offStart(); offEnd(); offIdle();
                    clearTimeout(timerQuieto); clearTimeout(timerMax);
                    resolve(Boolean(ok));
                };

                const agendarSeOcioso = () => {
                    if (concluido) return;
                    if (this._abortado()) { finalizar(false); return; }
                    clearTimeout(timerQuieto);
                    if (this._pendentesRedeMain <= 0) {
                        timerQuieto = setTimeout(() => {
                            if (this._pendentesRedeMain <= 0) finalizar(true);
                        }, qMs);
                    }
                };

                if (typeof PerformanceObserver === 'function') {
                    try {
                        perfObs = new PerformanceObserver((list) => {
                            if (concluido) return;
                            const ents = list.getEntries ? list.getEntries() : [];
                            if (ents.some((e) => !e.initiatorType || /^(?:fetch|xmlhttprequest|other|script)$/i.test(String(e.initiatorType)))) {
                                agendarSeOcioso();
                            }
                        });
                        perfObs.observe({ entryTypes: ['resource'] });
                    } catch (_) { }
                }

                agendarSeOcioso();
                timerMax = setTimeout(() => finalizar(true), tMs);
            });
        }

        /* 2b. sync.netWait(urlPattern, timeoutMs=15000) / net.wait — Espera resposta AJAX/fetch específica com status e payload */
        async aguardarRedeUrl(urlPattern = '*', timeoutMs = 15000, aceitarRecenteMs = 0) {
            const tMs = Math.max(100, Number(timeoutMs) || 15000);
            const recMs = Math.max(0, Number(aceitarRecenteMs) || 0);
            if (recMs > 0) {
                const agora = Date.now();
                const hit = this._historicoRede.slice().reverse().find((r) => (agora - r.ts) <= recMs && casarPadraoUrl(r.url, urlPattern));
                if (hit) return Object.assign({ ok: true }, hit);
            }

            return new Promise((resolve) => {
                let fim = false, perfObs = null;
                const done = (res) => {
                    if (fim) return;
                    fim = true;
                    offResp();
                    try { if (perfObs) perfObs.disconnect(); } catch (_) { }
                    clearTimeout(tm);
                    resolve(res);
                };
                const offResp = this.on('net:response', (reg) => {
                    if (casarPadraoUrl(reg.url, urlPattern)) done(Object.assign({ ok: true }, reg));
                });
                /* Fallback PerformanceObserver caso o sensor MAIN world tenha sido deletado (ROOT-22) */
                if (!this._sensorMainAtivo && typeof PerformanceObserver === 'function') {
                    try {
                        perfObs = new PerformanceObserver((list) => {
                            const ents = list.getEntries ? list.getEntries() : [];
                            const achou = ents.find((e) => casarPadraoUrl(e.name, urlPattern));
                            if (achou) done({ ok: true, url: String(achou.name || ''), status: 200, body: '', kind: achou.initiatorType || 'resource' });
                        });
                        perfObs.observe({ entryTypes: ['resource'] });
                    } catch (_) { }
                }
                const tm = setTimeout(() => done({ ok: false, url: '', status: 0, body: '' }), tMs);
            });
        }

        /* 2c. sync.routeWait(urlPattern, timeoutMs=15000) / route.wait — Aguarda navegação SPA (pushState/Navigation API/popstate/hashchange) */
        async aguardarRota(urlPattern = '*', timeoutMs = 15000) {
            const tMs = Math.max(100, Number(timeoutMs) || 15000);
            const atual = (typeof location !== 'undefined' && location.href) ? String(location.href) : this._ultimaRota;
            if (urlPattern && urlPattern !== '*' && casarPadraoUrl(atual, urlPattern)) {
                return { ok: true, url: atual, jaEstava: true };
            }
            return new Promise((resolve) => {
                let fim = false;
                const done = (res) => { if (fim) return; fim = true; off(); clearTimeout(tm); resolve(res); };
                const off = this.on('route:change', (ev) => {
                    if (casarPadraoUrl(ev.url, urlPattern)) done({ ok: true, url: ev.url, previousUrl: ev.previousUrl || '', origem: ev.origem || 'spa' });
                });
                const tm = setTimeout(() => done({ ok: false, url: this._ultimaRota }), tMs);
            });
        }

        /* 3. sync.throttle / sync.debounce */
        async aplicarThrottle(chave = 'default', intervalMs = 500) {
            const k = String(chave || 'default');
            const minInt = Math.max(0, Number(intervalMs) || 0);
            const falta = ((this._ultimoThrottlePorChave.get(k) || 0) + minInt) - Date.now();
            if (falta > 0) await new Promise((r) => setTimeout(r, falta));
            this._ultimoThrottlePorChave.set(k, Date.now());
            return true;
        }

        async aplicarDebounce(chave = 'default', waitMs = 300) {
            const k = String(chave || 'default');
            const wMs = Math.max(10, Number(waitMs) || 300);
            const ant = this._timersDebounce.get(k);
            if (ant) { clearTimeout(ant.timer); ant.resolve(false); this._timersDebounce.delete(k); }
            return new Promise((resolve) => {
                const timer = setTimeout(() => { this._timersDebounce.delete(k); resolve(!this._abortado()); }, wMs);
                this._timersDebounce.set(k, { timer, resolve });
            });
        }

        async _chamarSwCoord(operacao, payload = {}) {
            if (this.ponteAbas) {
                try {
                    const r = await this.ponteAbas('AUTOMATE_SYNC_COORD', Object.assign({ operacao }, payload));
                    if (r && r.sucesso !== undefined) return r;
                } catch (_) { }
            }
            return null;
        }

        /* 4..9. signal, barrier, latch, queue CSP, waitState */
        async emitirSinal(nome, payload = '') {
            const nm = String(nome || '').trim();
            if (!nm) return false;
            const reg = { payload, ts: Date.now() };
            this._sinaisLocais.set(nm, reg);
            const ouv = this._ouvintesSinaisLocais.get(nm);
            if (Array.isArray(ouv) && ouv.length > 0) {
                this._ouvintesSinaisLocais.delete(nm);
                ouv.forEach((fn) => { try { fn({ ok: true, payload, ts: reg.ts }); } catch (_) { } });
            }
            const rSw = await this._chamarSwCoord('signal', { nome: nm, payload });
            return rSw ? Boolean(rSw.sucesso) : true;
        }

        async aguardarSinal(nome, timeoutMs = 15000, aceitarRecenteMs = 3000) {
            const nm = String(nome || '').trim();
            const tMs = Math.max(100, Number(timeoutMs) || 15000);
            if (!nm) return '';
            const rSw = await this._chamarSwCoord('waitSignal', { nome: nm, timeoutMs: tMs, aceitarRecenteMs });
            if (rSw) return rSw.ok ? (rSw.payload !== undefined ? rSw.payload : true) : '';
            const rec = this._sinaisLocais.get(nm);
            if (rec && (Date.now() - rec.ts) <= aceitarRecenteMs) return rec.payload;
            return new Promise((resolve) => {
                let fim = false;
                const done = (val) => { if (fim) return; fim = true; clearTimeout(tm); resolve(val); };
                if (!this._ouvintesSinaisLocais.has(nm)) this._ouvintesSinaisLocais.set(nm, []);
                this._ouvintesSinaisLocais.get(nm).push((ev) => done(ev.payload));
                const tm = setTimeout(() => done(''), tMs);
            });
        }

        async aguardarBarreira(nome, parties = 2, timeoutMs = 15000) {
            const nm = String(nome || '').trim();
            const nPart = Math.max(1, Number(parties) || 2);
            const tMs = Math.max(100, Number(timeoutMs) || 15000);
            if (!nm) return false;
            const rSw = await this._chamarSwCoord('barrier', { nome: nm, parties: nPart, timeoutMs: tMs });
            if (rSw) return Boolean(rSw.liberado);
            let bar = this._barreirasLocais.get(nm);
            if (!bar) { bar = { waiters: [], alvo: nPart }; this._barreirasLocais.set(nm, bar); }
            if (bar.waiters.length + 1 >= bar.alvo) {
                const ws = bar.waiters.slice(); this._barreirasLocais.delete(nm);
                ws.forEach((fn) => fn(true)); return true;
            }
            return new Promise((resolve) => {
                let fim = false;
                const done = (ok) => { if (fim) return; fim = true; clearTimeout(tm); resolve(ok); };
                bar.waiters.push(done);
                const tm = setTimeout(() => done(false), tMs);
            });
        }

        async operarLatch(subOp, nome, valor = 1, timeoutMs = 15000) {
            const nm = String(nome || '').trim();
            if (!nm) return false;
            const rSw = await this._chamarSwCoord('latch_' + subOp, { nome: nm, count: Number(valor) || 1, timeoutMs: Number(timeoutMs) || 15000 });
            if (rSw) return Boolean(rSw.ok !== false && rSw.sucesso !== false);
            if (subOp === 'init') { this._latchesLocais.set(nm, { count: Math.max(0, Number(valor) || 1), waiters: [] }); return true; }
            let lt = this._latchesLocais.get(nm);
            if (!lt) { lt = { count: 0, waiters: [] }; this._latchesLocais.set(nm, lt); }
            if (subOp === 'countdown') {
                lt.count = Math.max(0, lt.count - 1);
                if (lt.count === 0 && lt.waiters.length > 0) { const ws = lt.waiters.slice(); lt.waiters = []; ws.forEach((fn) => fn(true)); }
                return lt.count === 0;
            }
            if (lt.count <= 0) return true;
            return new Promise((resolve) => {
                let fim = false;
                const done = (ok) => { if (fim) return; fim = true; clearTimeout(tm); resolve(ok); };
                lt.waiters.push(done);
                const tm = setTimeout(() => done(false), Math.max(100, Number(timeoutMs) || 15000));
            });
        }

        async operarFila(subOp, nome, item = null, timeoutMs = 15000) {
            const nm = String(nome || '').trim();
            if (!nm) return subOp === 'size' ? 0 : null;
            const rSw = await this._chamarSwCoord('queue_' + subOp, { nome: nm, item, timeoutMs: Number(timeoutMs) || 15000 });
            if (rSw) return subOp === 'size' || subOp === 'push' ? Number(rSw.tamanho || 0) : (rSw.ok ? rSw.item : '');
            let fq = this._filasLocais.get(nm);
            if (!fq) { fq = { itens: [], waiters: [] }; this._filasLocais.set(nm, fq); }
            if (subOp === 'size') return fq.itens.length;
            if (subOp === 'push') { if (fq.waiters.length > 0) fq.waiters.shift()(item); else fq.itens.push(item); return fq.itens.length; }
            if (fq.itens.length > 0) return fq.itens.shift();
            return new Promise((resolve) => {
                let fim = false;
                const done = (v) => { if (fim) return; fim = true; clearTimeout(tm); resolve(v); };
                fq.waiters.push(done);
                const tm = setTimeout(() => { const ix = fq.waiters.indexOf(done); if (ix >= 0) fq.waiters.splice(ix, 1); done(''); }, Math.max(100, Number(timeoutMs) || 15000));
            });
        }

        async aguardarEstado(subOp, chave, valor = '', timeoutMs = 15000) {
            const k = String(chave || '').trim();
            if (!k) return false;
            const rSw = await this._chamarSwCoord('state_' + subOp, { chave: k, valor, timeoutMs: Number(timeoutMs) || 15000 });
            if (rSw) return Boolean(rSw.ok);
            let st = this._estadosLocais.get(k);
            if (!st) { st = { valor: '', waiters: [] }; this._estadosLocais.set(k, st); }
            if (subOp === 'set') {
                st.valor = valor;
                const rest = [];
                st.waiters.forEach((w) => {
                    const bateu = w.esperado === '' ? (String(valor ?? '').trim() !== '') : (String(valor ?? '') === String(w.esperado));
                    if (bateu) w.resolve(true); else rest.push(w);
                });
                st.waiters = rest;
                return true;
            }
            const jaBate = valor === '' ? (String(st.valor ?? '').trim() !== '') : (String(st.valor ?? '') === String(valor));
            if (jaBate) return true;
            return new Promise((resolve) => {
                let fim = false;
                const entry = { esperado: valor, resolve: (ok) => { if (fim) return; fim = true; clearTimeout(tm); resolve(ok); } };
                st.waiters.push(entry);
                const tm = setTimeout(() => entry.resolve(false), Math.max(100, Number(timeoutMs) || 15000));
            });
        }
    }

    return JusGovAutomateSincronizacao;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "sincronizacao_web";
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
            origem: "src/mod-automate/runtime/sincronizacao-web.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
