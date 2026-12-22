/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-storage-sync.js
- Hash: 738ba0929b465dc4a56cbaf1f9112e68
- Sign: 92d0247994612235f585203c059748df2f8ae3f6fb92dd1742c037620cda25d8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-storage-sync.js
 * - Classe Exportada: JusGovKernelStorageSync (self.JusGovKernelStorageSync) extends BaseModulo
 * - Responsabilidade: Camada fina 100% delegada a chrome.storage.{local,sync,session} e
 *   chrome.storage.onChanged nativos: cache de leitura O(1) invalidado passivamente,
 *   coalescência/debounce anti-cota para storage.sync (limite Chrome 120 ops/min e 8 KB/chave)
 *   e poda integrada a JusGovKernelMemoria (zero polling/setInterval).
 * - Referências: ADR-252, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelStorageSync = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelStorageSync'; } inicializar() { return true; } destruir() { return true; } };

    const AREAS_VALIDAS = Object.freeze(['local', 'sync', 'session']);
    const QUOTA_ITEM_SYNC_BYTES = 8192;
    const MAX_CACHE_POR_AREA = 120;

    const NULL_STORAGE = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        ler: async () => ({}),
        gravar: async () => ({ ok: false, motivo: 'storage_indisponivel' }),
        remover: async () => ({ ok: false, removidos: 0 }),
        descarregarPendentes: async () => ({ ok: false, gravados: 0 }),
        assinarMudancas: () => () => {},
        podarCache: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, hitsCache: 0, missesCache: 0, gravacoesCoalescidas: 0, itensCache: 0 }),
        destruir: () => true
    });

    class JusGovKernelStorageSync extends Base {
        static get NULL_OBJECT() { return NULL_STORAGE; }

        constructor(opcoes = {}) {
            super('JusGovKernelStorageSync');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._debounceSyncMs = Math.max(100, Math.min(5000, Number(this._opcoes.debounceSyncMs || 600)));
            this._cache = { local: new Map(), sync: new Map(), session: new Map() };
            this._pendentesSync = Object.create(null);
            this._timerFlushSync = 0;
            this._resolversFlushSync = [];
            this._ouvintes = new Map();
            this._onChangedRef = null;
            this._stats = { hitsCache: 0, missesCache: 0, gravacoesDiretas: 0, gravacoesCoalescidas: 0, bloqueiosQuota: 0, invalidacoesNativas: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_storage_sync', this);
            }
        }

        _obterAreaNativa(area) {
            const a = AREAS_VALIDAS.includes(area) ? area : 'local';
            const st = (typeof chrome !== 'undefined' && chrome.storage) ? chrome.storage : null;
            return (st && st[a]) ? { nome: a, api: st[a] } : { nome: a, api: null };
        }

        _guardarCache(areaNome, chave, valor) {
            const mp = this._cache[areaNome];
            if (!mp) return;
            if (mp.size >= MAX_CACHE_POR_AREA && !mp.has(chave)) {
                const k0 = mp.keys().next().value;
                if (k0 !== undefined) mp.delete(k0);
            }
            mp.set(chave, valor);
        }

        async inicializar() {
            this._destruido = false;
            if (!this._onChangedRef && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                this._onChangedRef = (changes, areaName) => {
                    if (this._destruido || !changes || !this._cache[areaName]) return;
                    this._stats.invalidacoesNativas++;
                    const mp = this._cache[areaName];
                    Object.keys(changes).forEach((k) => {
                        const ch = changes[k];
                        if (ch && Object.prototype.hasOwnProperty.call(ch, 'newValue')) this._guardarCache(areaName, k, ch.newValue);
                        else mp.delete(k);
                        const fnsEsp = this._ouvintes.get(`${areaName}:${k}`);
                        const fnsAll = this._ouvintes.get(`${areaName}:*`);
                        if (fnsEsp) fnsEsp.forEach((fn) => { try { fn(ch ? ch.newValue : undefined, ch ? ch.oldValue : undefined, k, areaName); } catch (_) { } });
                        if (fnsAll) fnsAll.forEach((fn) => { try { fn(ch ? ch.newValue : undefined, ch ? ch.oldValue : undefined, k, areaName); } catch (_) { } });
                    });
                };
                try { chrome.storage.onChanged.addListener(this._onChangedRef); } catch (_) { this._onChangedRef = null; }
            }
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_storage_sync', (opts) => this.podarCache(opts));
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_storage_sync', () => this.obterMetricas().itensCache);
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        async ler(area, chaves, opcoes = {}) {
            if (this._destruido) return {};
            const { nome, api } = this._obterAreaNativa(area);
            const ehObjDefaults = Boolean(chaves && typeof chaves === 'object' && !Array.isArray(chaves));
            const lista = ehObjDefaults ? Object.keys(chaves) : (Array.isArray(chaves) ? chaves.map(String) : (typeof chaves === 'string' ? [chaves] : []));
            const mp = this._cache[nome];
            const forcarRede = Boolean(opcoes && opcoes.ignorarCache);
            const resultado = ehObjDefaults ? Object.assign({}, chaves) : {};
            const faltantes = [];
            if (lista.length > 0 && !forcarRede) {
                lista.forEach((k) => {
                    if (mp.has(k)) { resultado[k] = mp.get(k); this._stats.hitsCache++; }
                    else faltantes.push(k);
                });
                if (faltantes.length === 0) return resultado;
            }
            if (!api || typeof api.get !== 'function') return resultado;
            this._stats.missesCache += (faltantes.length || lista.length || 1);
            const alvoGet = lista.length === 0 ? null : (forcarRede ? lista : faltantes);
            const bruto = await new Promise((resolve) => {
                try {
                    api.get(alvoGet, (res) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        resolve(res || {});
                    });
                } catch (_) { resolve({}); }
            });
            if (!this._destruido) {
                Object.keys(bruto).forEach((k) => {
                    this._guardarCache(nome, k, bruto[k]);
                    resultado[k] = bruto[k];
                });
            }
            return resultado;
        }

        _estimarBytesChave(chave, valor) {
            try {
                const s = String(chave) + JSON.stringify(valor === undefined ? null : valor);
                return typeof TextEncoder === 'function' ? new TextEncoder().encode(s).length : (s.length * 2);
            } catch (_) { return 0; }
        }

        async gravar(area, pares, opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'storage_destruido' };
            if (!pares || typeof pares !== 'object') return { ok: false, motivo: 'payload_invalido' };
            const { nome, api } = this._obterAreaNativa(area);
            const chaves = Object.keys(pares);
            if (chaves.length === 0) return { ok: true, gravados: 0 };

            /* Proteção de cota nativa do chrome.storage.sync (8 KB/item) */
            if (nome === 'sync') {
                for (let i = 0; i < chaves.length; i++) {
                    const k = chaves[i];
                    if (this._estimarBytesChave(k, pares[k]) > QUOTA_ITEM_SYNC_BYTES) {
                        this._stats.bloqueiosQuota++;
                        return { ok: false, motivo: 'excede_cota_item_sync_8kb', chave: k };
                    }
                }
            }
            const mp = this._cache[nome];
            const backupAnt = chaves.map((k) => [k, mp.has(k), mp.get(k)]);
            const restaurarCache = () => {
                backupAnt.forEach(([k, tinha, valAnt]) => { if (tinha) mp.set(k, valAnt); else mp.delete(k); });
            };
            chaves.forEach((k) => this._guardarCache(nome, k, pares[k]));

            /* Coalescência anti-cota para storage.sync (salvo imediato: true) */
            if (nome === 'sync' && !(opcoes && opcoes.imediato)) {
                Object.assign(this._pendentesSync, pares);
                this._stats.gravacoesCoalescidas++;
                return await new Promise((resolve) => {
                    this._resolversFlushSync.push(resolve);
                    if (this._timerFlushSync) clearTimeout(this._timerFlushSync);
                    this._timerFlushSync = setTimeout(() => {
                        this._timerFlushSync = 0;
                        this.descarregarPendentes().catch(() => { });
                    }, this._debounceSyncMs);
                });
            }

            /* A1: Gravação imediata em sync descarta chaves pendentes antigas para evitar sobrescrita tardia */
            let resolversAbsorvidos = [];
            if (nome === 'sync') {
                chaves.forEach((k) => { delete this._pendentesSync[k]; });
                if (Object.keys(this._pendentesSync).length === 0) {
                    if (this._timerFlushSync) { clearTimeout(this._timerFlushSync); this._timerFlushSync = 0; }
                    resolversAbsorvidos = this._resolversFlushSync.splice(0, this._resolversFlushSync.length);
                }
            }

            if (!api || typeof api.set !== 'function') {
                const resMem = { ok: true, emMemoria: true, gravados: chaves.length };
                resolversAbsorvidos.forEach((fn) => { try { fn(resMem); } catch (_) { } });
                return resMem;
            }
            this._stats.gravacoesDiretas++;
            const res = await new Promise((resolve) => {
                try {
                    api.set(pares, () => {
                        const err = (typeof chrome !== 'undefined' && chrome.runtime) ? chrome.runtime.lastError : null;
                        resolve(err ? { ok: false, erro: err.message } : { ok: true, gravados: chaves.length });
                    });
                } catch (e) { resolve({ ok: false, erro: String((e && e.message) || e) }); }
            });
            if (!this._destruido && !res.ok) restaurarCache();
            resolversAbsorvidos.forEach((fn) => { try { fn(res); } catch (_) { } });
            return res;
        }

        async descarregarPendentes() {
            if (this._destruido) return { ok: false, motivo: 'storage_destruido', gravados: 0 };
            if (this._timerFlushSync) { clearTimeout(this._timerFlushSync); this._timerFlushSync = 0; }
            const lote = this._pendentesSync;
            const chaves = Object.keys(lote);
            this._pendentesSync = Object.create(null);
            const resolvers = this._resolversFlushSync.splice(0, this._resolversFlushSync.length);
            let res = { ok: true, gravados: 0, coalescido: true };
            if (chaves.length > 0) {
                const { api } = this._obterAreaNativa('sync');
                if (api && typeof api.set === 'function') {
                    this._stats.gravacoesDiretas++;
                    res = await new Promise((resolve) => {
                        try {
                            api.set(lote, () => {
                                const err = (typeof chrome !== 'undefined' && chrome.runtime) ? chrome.runtime.lastError : null;
                                resolve(err ? { ok: false, erro: err.message } : { ok: true, gravados: chaves.length, coalescido: true });
                            });
                        } catch (e) { resolve({ ok: false, erro: String((e && e.message) || e) }); }
                    });
                    if (!this._destruido && !res.ok) chaves.forEach((k) => this._cache.sync.delete(k));
                } else {
                    res = { ok: true, emMemoria: true, gravados: chaves.length, coalescido: true };
                }
            }
            resolvers.forEach((fn) => { try { fn(res); } catch (_) { } });
            return res;
        }

        async remover(area, chaves) {
            if (this._destruido) return { ok: false, motivo: 'storage_destruido' };
            const { nome, api } = this._obterAreaNativa(area);
            const lista = Array.isArray(chaves) ? chaves.map(String) : (typeof chaves === 'string' ? [chaves] : []);
            if (lista.length === 0) return { ok: true, removidos: 0 };
            const mp = this._cache[nome];
            lista.forEach((k) => { mp.delete(k); if (nome === 'sync') delete this._pendentesSync[k]; });
            if (!api || typeof api.remove !== 'function') return { ok: true, emMemoria: true, removidos: lista.length };
            return await new Promise((resolve) => {
                try {
                    api.remove(lista, () => {
                        const err = (typeof chrome !== 'undefined' && chrome.runtime) ? chrome.runtime.lastError : null;
                        resolve(err ? { ok: false, erro: err.message } : { ok: true, removidos: lista.length });
                    });
                } catch (e) { resolve({ ok: false, erro: String((e && e.message) || e) }); }
            });
        }

        assinarMudancas(area, chave, fn) {
            if (this._destruido) return () => {};
            const a = AREAS_VALIDAS.includes(area) ? area : 'local';
            const k = `${a}:${String(chave || '*')}`;
            if (typeof fn !== 'function') return () => {};
            if (!this._ouvintes.has(k)) this._ouvintes.set(k, new Set());
            this._ouvintes.get(k).add(fn);
            return () => { const s = this._ouvintes.get(k); if (s) { s.delete(fn); if (s.size === 0) this._ouvintes.delete(k); } };
        }

        podarCache(opcoes = {}) {
            let removidos = 0;
            const lim = (opcoes && opcoes.agressivo) ? 0 : 40;
            AREAS_VALIDAS.forEach((a) => {
                const mp = this._cache[a];
                if (lim === 0) { removidos += mp.size; mp.clear(); }
                else { while (mp.size > lim) { const k0 = mp.keys().next().value; mp.delete(k0); removidos++; } }
            });
            return { ok: true, removidos };
        }

        obterMetricas() {
            const itensCache = this._cache.local.size + this._cache.sync.size + this._cache.session.size;
            return Object.assign({ ok: !this._destruido, itensCache, pendentesSync: Object.keys(this._pendentesSync).length }, this._stats);
        }

        destruir(opcoes = {}) {
            if (this._timerFlushSync) { clearTimeout(this._timerFlushSync); this._timerFlushSync = 0; }
            this._pendentesSync = Object.create(null);
            const pends = this._resolversFlushSync.splice(0, this._resolversFlushSync.length);
            pends.forEach((fn) => { try { fn({ ok: false, motivo: 'storage_destruido' }); } catch (_) { } });
            if (this._onChangedRef && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.removeListener === 'function') {
                try { chrome.storage.onChanged.removeListener(this._onChangedRef); } catch (_) { }
            }
            this._onChangedRef = null;
            this._destruido = true;
            this.podarCache({ agressivo: true });
            this._ouvintes.clear();
            /* M1: Remove registros de podador/medidor no Kernel Memoria ao encerrar o singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_storage_sync');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_storage_sync');
            }
            if (root && root.JusGovInstanciaKernelStorageSync === this) root.JusGovInstanciaKernelStorageSync = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_storage_sync', this);
            return true;
        }
    }

    return JusGovKernelStorageSync;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_storage_sync';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-storage-sync.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
