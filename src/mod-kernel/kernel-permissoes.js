/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-permissoes.js
- Hash: 0e1790d135265d463351735101e497d2
- Sign: e98baabcb4f1d7137aeef7383df72aa85d1ccdecae8485bfbefbb698df3f3c0c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-permissoes.js
 * - Classe Exportada: JusGovKernelPermissoes (self.JusGovKernelPermissoes) extends BaseModulo
 * - Responsabilidade: Camada fina sobre chrome.permissions.{getAll,contains,onAdded,onRemoved}
 *   nativos: cache síncrono passivo de permissões opcionais concedidas (evita IPCs repetidos)
 *   + rate-limiter leve anti-rajada entre módulos (circuit-breaker de ações sensíveis).
 * - Referências: ADR-252, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelPermissoes = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelPermissoes'; } inicializar() { return true; } destruir() { return true; } };

    const NULL_PERM = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        possuiPermissao: () => false,
        possuiOrigem: () => false,
        verificarPermissaoAsync: async () => false,
        solicitarPermissao: async () => false,
        revogarPermissao: async () => false,
        verificarLimiteAcao: () => ({ permitido: true, restantes: 99 }),
        podarJanelas: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, permissoes: [], bloqueiosRateLimit: 0 }),
        destruir: () => true
    });

    class JusGovKernelPermissoes extends Base {
        static get NULL_OBJECT() { return NULL_PERM; }

        constructor(opcoes = {}) {
            super('JusGovKernelPermissoes');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._permissoes = new Set();
            this._origens = new Set();
            this._janelasRate = new Map();
            this._listeners = null;
            this._stats = { consultasCache: 0, bloqueiosRateLimit: 0, eventosNativos: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_permissoes', this);
            }
        }

        _aplicarConjunto(conj, adicionar = true) {
            if (!conj || typeof conj !== 'object') return;
            (Array.isArray(conj.permissions) ? conj.permissions : []).forEach((p) => { if (adicionar) this._permissoes.add(String(p)); else this._permissoes.delete(String(p)); });
            (Array.isArray(conj.origins) ? conj.origins : []).forEach((o) => { if (adicionar) this._origens.add(String(o)); else this._origens.delete(String(o)); });
        }

        async inicializar() {
            this._destruido = false;
            const pApi = (typeof chrome !== 'undefined' && chrome.permissions) ? chrome.permissions : null;
            if (!this._listeners && pApi) {
                const onAdd = (c) => { if (!this._destruido) { this._stats.eventosNativos++; this._aplicarConjunto(c, true); } };
                const onRem = (c) => { if (!this._destruido) { this._stats.eventosNativos++; this._aplicarConjunto(c, false); } };
                if (pApi.onAdded) pApi.onAdded.addListener(onAdd);
                if (pApi.onRemoved) pApi.onRemoved.addListener(onRem);
                this._listeners = { onAdd, onRem };
            }
            if (pApi && typeof pApi.getAll === 'function') {
                await new Promise((resolve) => {
                    try {
                        pApi.getAll((todas) => {
                            if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                            if (!this._destruido) this._aplicarConjunto(todas, true);
                            resolve();
                        });
                    } catch (_) { resolve(); }
                });
            }
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_permissoes', () => this.podarJanelas());
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_permissoes', () => this._janelasRate.size);
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        possuiPermissao(nomePerm) {
            if (this._destruido) return false;
            this._stats.consultasCache++;
            return this._permissoes.has(String(nomePerm || '').trim());
        }

        possuiOrigem(origem) {
            if (this._destruido) return false;
            this._stats.consultasCache++;
            return this._origens.has(String(origem || '').trim());
        }

        async solicitarPermissao(permissoes = [], origens = []) {
            if (this._destruido) return false;
            const pApi = (typeof chrome !== 'undefined' && chrome.permissions && typeof chrome.permissions.request === 'function') ? chrome.permissions : null;
            if (!pApi) return false;
            const req = {};
            const ps = Array.isArray(permissoes) ? permissoes.filter(Boolean).map(String) : (permissoes ? [String(permissoes)] : []);
            const os = Array.isArray(origens) ? origens.filter(Boolean).map(String) : (origens ? [String(origens)] : []);
            if (ps.length > 0) req.permissions = ps;
            if (os.length > 0) req.origins = os;
            if (!req.permissions && !req.origins) return false;
            return await new Promise((resolve) => {
                try {
                    pApi.request(req, (concedida) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (concedida && !this._destruido) this._aplicarConjunto(req, true);
                        resolve(Boolean(concedida));
                    });
                } catch (_) { resolve(false); }
            });
        }

        async revogarPermissao(permissoes = [], origens = []) {
            if (this._destruido) return false;
            const pApi = (typeof chrome !== 'undefined' && chrome.permissions && typeof chrome.permissions.remove === 'function') ? chrome.permissions : null;
            if (!pApi) return false;
            const req = {};
            const ps = Array.isArray(permissoes) ? permissoes.filter(Boolean).map(String) : (permissoes ? [String(permissoes)] : []);
            const os = Array.isArray(origens) ? origens.filter(Boolean).map(String) : (origens ? [String(origens)] : []);
            if (ps.length > 0) req.permissions = ps;
            if (os.length > 0) req.origins = os;
            if (!req.permissions && !req.origins) return false;
            return await new Promise((resolve) => {
                try {
                    pApi.remove(req, (removida) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (removida && !this._destruido) this._aplicarConjunto(req, false);
                        resolve(Boolean(removida));
                    });
                } catch (_) { resolve(false); }
            });
        }

        async verificarPermissaoAsync(nomePerm) {
            if (this._destruido) return false;
            const p = String(nomePerm || '').trim();
            if (!p) return false;
            if (this._permissoes.has(p)) { this._stats.consultasCache++; return true; }
            const pApi = (typeof chrome !== 'undefined' && chrome.permissions && typeof chrome.permissions.contains === 'function') ? chrome.permissions : null;
            if (!pApi) return false;
            return await new Promise((resolve) => {
                try {
                    pApi.contains({ permissions: [p] }, (ok) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (ok && !this._destruido) this._permissoes.add(p);
                        resolve(Boolean(ok));
                    });
                } catch (_) { resolve(false); }
            });
        }

        /* Rate-limiter / circuit-breaker leve para impedir rajadas ou loops de ações entre módulos */
        verificarLimiteAcao(moduloId, acao, maxPorJanela = 30, janelaMs = 10000) {
            if (this._destruido) return { permitido: false, restantes: 0, motivo: 'permissoes_destruido' };
            const chave = `${String(moduloId || 'mod').toLowerCase()}:${String(acao || 'acao')}`;
            const agora = Date.now();
            const jan = Math.max(500, Number(janelaMs) || 10000);
            const max = Math.max(1, Number(maxPorJanela) || 30);
            /* M5: Armazena janelaMs por chave para podarJanelas respeitar janelas > 60s */
            let reg = this._janelasRate.get(chave);
            if (!reg || Array.isArray(reg)) {
                reg = { ts: Array.isArray(reg) ? reg : [], janelaMs: jan };
                this._janelasRate.set(chave, reg);
            } else {
                reg.janelaMs = Math.max(reg.janelaMs || 0, jan);
            }
            const arr = reg.ts;
            while (arr.length > 0 && (agora - arr[0]) > jan) arr.shift();
            if (arr.length >= max) {
                this._stats.bloqueiosRateLimit++;
                return { permitido: false, restantes: 0, tentarEmMs: Math.max(50, jan - (agora - arr[0])) };
            }
            arr.push(agora);
            if (this._janelasRate.size > 120) this.podarJanelas();
            while (this._janelasRate.size > 240) { const k0 = this._janelasRate.keys().next().value; if (k0 === undefined) break; this._janelasRate.delete(k0); }
            return { permitido: true, restantes: max - arr.length };
        }

        podarJanelas() {
            const agora = Date.now();
            let removidos = 0;
            this._janelasRate.forEach((reg, k) => {
                const arr = Array.isArray(reg) ? reg : (reg && reg.ts);
                const ttl = Math.max(60000, Number((reg && reg.janelaMs) || 60000));
                if (!arr || arr.length === 0 || (agora - arr[arr.length - 1]) > ttl) { this._janelasRate.delete(k); removidos++; }
            });
            return { ok: true, removidos };
        }

        obterMetricas() {
            return Object.assign({
                ok: !this._destruido,
                permissoes: Array.from(this._permissoes),
                origens: Array.from(this._origens),
                opcionaisAtivas: (() => {
                    let listaOpc = Array.isArray(this._opcoes.permissoesOpcionais) ? this._opcoes.permissoesOpcionais : [];
                    if (listaOpc.length === 0) {
                        try {
                            const mf = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? chrome.runtime.getManifest() : null;
                            if (mf && Array.isArray(mf.optional_permissions)) listaOpc = mf.optional_permissions;
                        } catch (_) { }
                    }
                    return listaOpc.filter((p) => this._permissoes.has(p));
                })(),
                janelasAtivas: this._janelasRate.size
            }, this._stats);
        }

        destruir() {
            const pApi = (typeof chrome !== 'undefined' && chrome.permissions) ? chrome.permissions : null;
            if (this._listeners && pApi) {
                try { if (pApi.onAdded) pApi.onAdded.removeListener(this._listeners.onAdd); } catch (_) { }
                try { if (pApi.onRemoved) pApi.onRemoved.removeListener(this._listeners.onRem); } catch (_) { }
            }
            this._listeners = null;
            this._destruido = true;
            this._permissoes.clear();
            this._origens.clear();
            this._janelasRate.clear();
            /* M1: Desregistra podador/medidor no Kernel Memoria ao encerrar singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_permissoes');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_permissoes');
            }
            if (root && root.JusGovInstanciaKernelPermissoes === this) root.JusGovInstanciaKernelPermissoes = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_permissoes', this);
            return true;
        }
    }

    return JusGovKernelPermissoes;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_permissoes';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-permissoes.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
