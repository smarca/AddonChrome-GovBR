/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/storage-db-bridge.js
- Hash: 66f0457d9797410155a09a8fb353587e
- Sign: efed1dda908c70865ea7314537f97760d6fd45570d2c26bf6cd2c67648f9ad98
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/storage-db-bridge.js
 * - Classe Exportada: StorageDbBridge (self.JusGovStorageDbBridge / self.JusGovInstanciaStorageDbBridge) extends BaseModulo
 * - Responsabilidade: Persistência local nativa no Offscreen/Extensão (IndexedDB + CompressionStream gzip
 *   + OPFS Origin Private File System), gestão de ## Preferencias (ctx.prefs) e ## Tabela: (- persistente: true),
 *   e utilitários nativos Chromium 159+ (Temporal.PlainDate, Math.sumPrecise, fuzzy_match NFD Top-N, browser.publicSuffix),
 *   mais auto-registro modular Safe-Delete de primitivas WIT (db.*, prefs.*, file.*, trigger.*, date.plain*, math.sumPrecise, text.fuzzyMatch).
 * - Referências: ARQ-142, ADR-181 (Onda 2 / Parte 2.2), ADR-187, ROOT-00, ROOT-22, ROOT-38, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando conexão IndexedDB e cache em re-injeções */
        if (root && typeof root.JusGovStorageDbBridge === 'function') return;
        const Cls = factory(root);
        root.JusGovStorageDbBridge = Cls;
        if (!root.JusGovInstanciaStorageDbBridge) {
            try { root.JusGovInstanciaStorageDbBridge = new Cls(); } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'StorageDbBridge'; } inicializar() { return true; } destruir() { return true; } };

    const NOME_DB = 'JusGovAutomateDbV1';
    const STORE_KV = 'kv';
    const LIMIAR_GZIP_BYTES = 4096;
    const SUFIXOS_MULTI_NIVEL = new Set([
        'com.br', 'gov.br', 'jus.br', 'org.br', 'net.br', 'edu.br', 'mil.br', 'leg.br', 'mp.br', 'def.br', 'tc.br', 'adv.br',
        'co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'com.au', 'gov.au', 'co.jp', 'com.ar', 'gov.ar', 'com.mx', 'gob.mx', 'com.pt', 'gov.pt'
    ]);

    const NULL_STORAGE_BRIDGE = Object.freeze({
        put: async () => false, get: async () => null, delete: async () => false,
        list: async () => [], query: async () => [], clear: async () => 0,
        opfsWrite: async () => false, opfsRead: async () => null, opfsDelete: async () => false, opfsList: async () => [],
        hidratarContextoPersistente: async () => false, registrarFuncoesWit: () => 0
    });

    const _normNfd = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

    /* Compressão/Descompressão gzip nativa via Web Streams (Chromium 159+) */
    async function _comprimirGzip(texto) {
        if (typeof CompressionStream !== 'function' || typeof TextEncoder !== 'function') return null;
        try {
            const bytes = new TextEncoder().encode(String(texto));
            const cs = new CompressionStream('gzip');
            const w = cs.writable.getWriter();
            w.write(bytes);
            w.close();
            const buf = await new Response(cs.readable).arrayBuffer();
            return new Uint8Array(buf);
        } catch (_) { return null; }
    }

    async function _descomprimirGzip(u8) {
        if (typeof DecompressionStream !== 'function' || typeof TextDecoder !== 'function') return null;
        try {
            const ds = new DecompressionStream('gzip');
            const w = ds.writable.getWriter();
            w.write(u8 instanceof Uint8Array ? u8 : new Uint8Array(u8));
            w.close();
            const buf = await new Response(ds.readable).arrayBuffer();
            return new TextDecoder().decode(buf);
        } catch (_) { return null; }
    }

    /* Sanitiza caminho relativo para OPFS impedindo directory traversal (ROOT-00) */
    function _sanitizarCaminhoOpfs(caminhoBruto) {
        const segs = String(caminhoBruto || '').replace(/\\/g, '/').split('/').map((s) => s.trim()).filter(Boolean);
        if (segs.length === 0) return [];
        if (segs.some((s) => s === '.' || s === '..' || /[<>:"|?*\x00-\x1f]/.test(s))) return [];
        return segs;
    }

    /* Classe StorageDbBridge: camada nativa IDB + CompressionStream + OPFS + prefs + tabelas persistentes + utilitários 159 */
    class StorageDbBridge extends BasePai {
        #dbProm = null;
        #memFallback = new Map();

        constructor() { super('StorageDbBridge'); }
        static get NULL_OBJECT() { return NULL_STORAGE_BRIDGE; }

        /* Abre IndexedDB sob demanda (lazy, zero overhead ocioso) */
        #abrirDb() {
            if (this.#dbProm) return this.#dbProm;
            if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') return Promise.resolve(null);
            this.#dbProm = new Promise((resolve) => {
                try {
                    const req = indexedDB.open(NOME_DB, 1);
                    req.onupgradeneeded = () => {
                        const db = req.result;
                        if (!db.objectStoreNames.contains(STORE_KV)) {
                            const st = db.createObjectStore(STORE_KV, { keyPath: 'id' });
                            st.createIndex('colecao', 'colecao', { unique: false });
                        }
                    };
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => { this.#dbProm = null; resolve(null); };
                } catch (_) { this.#dbProm = null; resolve(null); }
            });
            return this.#dbProm;
        }

        async #empacotarRegistro(col, chave, valor, opcoes = {}) {
            const c = String(col || 'padrao').trim(), k = String(chave || '').trim();
            const id = `${c}::${k}`;
            let jsonStr = '';
            try { jsonStr = JSON.stringify(valor) || ''; } catch (_) { jsonStr = ''; }
            const deveComprimir = Boolean((opcoes && opcoes.comprimir === true) || (jsonStr && jsonStr.length >= LIMIAR_GZIP_BYTES));
            if (deveComprimir && jsonStr) {
                const gz = await _comprimirGzip(jsonStr);
                if (gz && gz.byteLength < jsonStr.length) {
                    return { id, colecao: c, chave: k, comprimido: true, dados: gz, ts: Date.now() };
                }
            }
            let valSeguro = valor;
            try { valSeguro = structuredClone(valor); } catch (_) { valSeguro = jsonStr ? JSON.parse(jsonStr) : String(valor ?? ''); }
            return { id, colecao: c, chave: k, comprimido: false, valor: valSeguro, ts: Date.now() };
        }

        async #desempacotarRegistro(reg) {
            if (!reg || typeof reg !== 'object') return null;
            if (reg.comprimido && reg.dados) {
                const txt = await _descomprimirGzip(reg.dados);
                if (txt === null) return null;
                try { return JSON.parse(txt); } catch (_) { return txt; }
            }
            if (reg.valor === undefined) return null;
            try { return structuredClone(reg.valor); } catch (_) { return reg.valor; }
        }

        async put(colecao, chave, valor, opcoes = {}) {
            const c = String(colecao || 'padrao').trim(), k = String(chave || '').trim();
            if (!k) return false;
            const reg = await this.#empacotarRegistro(c, k, valor, opcoes);
            const db = await this.#abrirDb();
            if (!db) { this.#memFallback.set(reg.id, reg); return true; }
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(STORE_KV, 'readwrite');
                    tx.objectStore(STORE_KV).put(reg);
                    tx.oncomplete = () => { this.#memFallback.delete(reg.id); resolve(true); };
                    tx.onerror = () => { this.#memFallback.set(reg.id, reg); resolve(false); };
                } catch (_) { this.#memFallback.set(reg.id, reg); resolve(false); }
            });
        }

        async get(colecao, chave) {
            const id = `${String(colecao || 'padrao').trim()}::${String(chave || '').trim()}`;
            const db = await this.#abrirDb();
            if (!db) return await this.#desempacotarRegistro(this.#memFallback.get(id) || null);
            const reg = await new Promise((resolve) => {
                try {
                    const tx = db.transaction(STORE_KV, 'readonly');
                    const req = tx.objectStore(STORE_KV).get(id);
                    req.onsuccess = () => resolve(req.result || null);
                    req.onerror = () => resolve(null);
                } catch (_) { resolve(null); }
            });
            return await this.#desempacotarRegistro(reg);
        }

        async delete(colecao, chave) {
            const id = `${String(colecao || 'padrao').trim()}::${String(chave || '').trim()}`;
            this.#memFallback.delete(id);
            const db = await this.#abrirDb();
            if (!db) return true;
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(STORE_KV, 'readwrite');
                    tx.objectStore(STORE_KV).delete(id);
                    tx.oncomplete = () => resolve(true);
                    tx.onerror = () => resolve(false);
                } catch (_) { resolve(false); }
            });
        }

        async list(colecao, opcoes = {}) {
            const c = String(colecao || 'padrao').trim();
            const limite = Math.max(1, Number((opcoes && opcoes.limit) || 500));
            const db = await this.#abrirDb();
            let brutos = [];
            if (db) {
                brutos = await new Promise((resolve) => {
                    try {
                        const tx = db.transaction(STORE_KV, 'readonly');
                        const req = tx.objectStore(STORE_KV).index('colecao').getAll(c);
                        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
                        req.onerror = () => resolve([]);
                    } catch (_) { resolve([]); }
                });
            } else {
                this.#memFallback.forEach((r) => { if (r && r.colecao === c) brutos.push(r); });
            }
            const out = [];
            for (let i = 0; i < brutos.length && out.length < limite; i++) {
                const r = brutos[i];
                const val = await this.#desempacotarRegistro(r);
                out.push({ key: r.chave, value: val, ts: r.ts || 0 });
            }
            return out;
        }

        async query(colecao, filtro = {}) {
            const todos = await this.list(colecao, { limit: Number((filtro && filtro.limit) || 1000) });
            if (!filtro || typeof filtro !== 'object') return todos;
            const pref = filtro.prefix ? String(filtro.prefix).toLowerCase() : '';
            const campo = filtro.field ? String(filtro.field) : '';
            const contem = filtro.contains !== undefined ? _normNfd(filtro.contains) : '';
            const igual = filtro.equals;
            return todos.filter((it) => {
                if (pref && !String(it.key || '').toLowerCase().startsWith(pref)) return false;
                const alvo = campo && it.value && typeof it.value === 'object' ? it.value[campo] : it.value;
                if (igual !== undefined && alvo !== igual) return false;
                if (contem && !_normNfd(typeof alvo === 'object' ? JSON.stringify(alvo) : alvo).includes(contem)) return false;
                return true;
            });
        }

        async clear(colecao) {
            const c = String(colecao || 'padrao').trim();
            const itens = await this.list(c, { limit: 10000 });
            let n = 0;
            for (let i = 0; i < itens.length; i++) {
                if (await this.delete(c, itens[i].key)) n++;
            }
            return n;
        }

        /* OPFS (Origin Private File System) nativo Chromium 159+ */
        async #resolverDirOpfs(segsDir, criar = false) {
            if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.getDirectory !== 'function') return null;
            let dir = await navigator.storage.getDirectory();
            for (let i = 0; i < segsDir.length; i++) {
                dir = await dir.getDirectoryHandle(segsDir[i], { create: Boolean(criar) });
            }
            return dir;
        }

        async opfsWrite(caminho, conteudo) {
            const segs = _sanitizarCaminhoOpfs(caminho);
            if (segs.length === 0) return false;
            try {
                const dir = await this.#resolverDirOpfs(segs.slice(0, -1), true);
                if (!dir) return false;
                const fh = await dir.getFileHandle(segs[segs.length - 1], { create: true });
                const wr = await fh.createWritable();
                const dado = (conteudo instanceof Uint8Array || conteudo instanceof ArrayBuffer) ? conteudo : (typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
                await wr.write(dado);
                await wr.close();
                return true;
            } catch (_) { return false; }
        }

        async opfsRead(caminho) {
            const segs = _sanitizarCaminhoOpfs(caminho);
            if (segs.length === 0) return null;
            try {
                const dir = await this.#resolverDirOpfs(segs.slice(0, -1), false);
                if (!dir) return null;
                const fh = await dir.getFileHandle(segs[segs.length - 1]);
                const f = await fh.getFile();
                return await f.text();
            } catch (_) { return null; }
        }

        async opfsDelete(caminho) {
            const segs = _sanitizarCaminhoOpfs(caminho);
            if (segs.length === 0) return false;
            try {
                const dir = await this.#resolverDirOpfs(segs.slice(0, -1), false);
                if (!dir) return false;
                await dir.removeEntry(segs[segs.length - 1]);
                return true;
            } catch (_) { return false; }
        }

        async opfsList(subpasta = '') {
            try {
                const segs = subpasta ? _sanitizarCaminhoOpfs(subpasta) : [];
                if (subpasta && segs.length === 0) return [];
                const dir = await this.#resolverDirOpfs(segs, false);
                if (!dir || typeof dir.entries !== 'function') return [];
                const out = [];
                for await (const [nome, handle] of dir.entries()) {
                    out.push({ name: nome, kind: handle && handle.kind ? handle.kind : 'file' });
                }
                return out;
            } catch (_) { return []; }
        }

        /* Preferências declarativas (## Preferencias -> ctx.prefs) e tabelas persistentes (- persistente: true) */
        async obterPref(ctxId, chave, padrao = undefined) {
            const v = await this.get(`prefs_${ctxId || 'padrao'}`, chave);
            return v !== null && v !== undefined ? v : padrao;
        }
        async definirPref(ctxId, chave, valor) { return await this.put(`prefs_${ctxId || 'padrao'}`, chave, valor); }
        async listarPrefs(ctxId, defaults = {}) {
            const base = (defaults && typeof defaults === 'object') ? structuredClone(defaults) : {};
            const salvos = await this.list(`prefs_${ctxId || 'padrao'}`, { limit: 500 });
            salvos.forEach((it) => { if (it && it.key) base[it.key] = it.value; });
            return base;
        }
        async resetarPrefs(ctxId) { return await this.clear(`prefs_${ctxId || 'padrao'}`); }

        async hidratarContextoPersistente(ctx, stack = null) {
            if (!ctx || !ctx.id) return false;
            const ctxId = String(ctx.id);
            const prefsDecl = (ctx.preferenciasDeclaradas && typeof ctx.preferenciasDeclaradas === 'object') ? ctx.preferenciasDeclaradas : {};
            const defaultsPrefs = {};
            Object.keys(prefsDecl).forEach((k) => { const d = prefsDecl[k]; defaultsPrefs[k] = (d && typeof d === 'object' && 'valorPadrao' in d) ? d.valorPadrao : d; });
            ctx.prefs = await this.listarPrefs(ctxId, defaultsPrefs);

            const tabsPers = Array.isArray(ctx.tabelasPersistentes) ? ctx.tabelasPersistentes : [];
            if (tabsPers.length > 0) {
                if (!ctx.matrizes || typeof ctx.matrizes !== 'object') ctx.matrizes = {};
                for (let i = 0; i < tabsPers.length; i++) {
                    const nmTab = String(tabsPers[i] || '').trim();
                    if (!nmTab) continue;
                    const salvo = await this.get(`tabela_${ctxId}`, nmTab);
                    if (Array.isArray(salvo) && salvo.length > 0) {
                        ctx.matrizes[nmTab] = salvo;
                        ctx[nmTab] = salvo;
                    }
                }
                if (stack && typeof stack.defer === 'function') {
                    stack.defer(() => {
                        tabsPers.forEach((nmTab) => {
                            const linhas = (ctx.matrizes && Array.isArray(ctx.matrizes[nmTab])) ? ctx.matrizes[nmTab] : null;
                            if (linhas) this.put(`tabela_${ctxId}`, nmTab, linhas).catch(() => { });
                        });
                    });
                }
            }
            return true;
        }

        /* Utilitários Nativos Chromium 159+: Temporal.PlainDate, Math.sumPrecise, fuzzy_match NFD Top-N, browser.publicSuffix */
        static plainDate(entrada = '') {
            const s = String(entrada || '').trim();
            if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
                try {
                    const pd = s ? Temporal.PlainDate.from(s) : Temporal.Now.plainDateISO();
                    return pd.toString();
                } catch (_) { }
            }
            const dt = s ? new Date(s) : new Date();
            return Number.isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
        }

        static plainAddDays(isoData, dias = 0) {
            const n = Math.trunc(Number(dias) || 0);
            if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
                try { return Temporal.PlainDate.from(String(isoData || StorageDbBridge.plainDate())).add({ days: n }).toString(); } catch (_) { }
            }
            const base = StorageDbBridge.plainDate(isoData);
            if (!base) return '';
            const dt = new Date(base + 'T00:00:00Z');
            dt.setUTCDate(dt.getUTCDate() + n);
            return dt.toISOString().slice(0, 10);
        }

        static plainDiffDays(isoA, isoB) {
            if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
                try {
                    const a = Temporal.PlainDate.from(String(isoA)), b = Temporal.PlainDate.from(String(isoB));
                    return a.until(b, { largestUnit: 'days' }).days;
                } catch (_) { }
            }
            const ta = Date.parse(String(isoA) + 'T00:00:00Z'), tb = Date.parse(String(isoB) + 'T00:00:00Z');
            return (Number.isFinite(ta) && Number.isFinite(tb)) ? Math.round((tb - ta) / 86400000) : 0;
        }

        static sumPrecise(lista = []) {
            const nums = (Array.isArray(lista) ? lista : []).map(Number).filter(Number.isFinite);
            if (nums.length === 0) return 0;
            if (typeof Math.sumPrecise === 'function') return Math.sumPrecise(nums);
            return nums.reduce((a, b) => a + b, 0);
        }

        static fuzzyMatch(consulta, candidatos = [], opcoes = {}) {
            const q = _normNfd(consulta);
            const arr = Array.isArray(candidatos) ? candidatos : [];
            const limite = Math.max(1, Number((opcoes && opcoes.limit) || 5));
            const minScore = Number((opcoes && opcoes.minScore) ?? 0.35);
            const campo = (opcoes && opcoes.field) ? String(opcoes.field) : '';
            if (!q || arr.length === 0) return [];
            const pontuar = (alvoRaw) => {
                const t = _normNfd(alvoRaw);
                if (!t) return 0;
                if (t === q) return 1;
                if (t.startsWith(q)) return 0.92;
                if (t.includes(q)) return 0.8 + (q.length / Math.max(t.length, 1)) * 0.12;
                const tokensQ = q.split(/\s+/).filter(Boolean);
                let hits = 0;
                tokensQ.forEach((tk) => { if (t.includes(tk)) hits++; });
                if (tokensQ.length > 1 && hits > 0) return 0.45 + (hits / tokensQ.length) * 0.35;
                /* Similaridade por bigramas (Dice) O(n) */
                const bigs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); m.set(b, (m.get(b) || 0) + 1); } return m; };
                if (q.length < 2 || t.length < 2) return 0;
                const bq = bigs(q), bt = bigs(t);
                let inter = 0;
                bq.forEach((cnt, b) => { if (bt.has(b)) inter += Math.min(cnt, bt.get(b)); });
                return (2 * inter) / ((q.length - 1) + (t.length - 1));
            };
            const scored = [];
            for (let i = 0; i < arr.length; i++) {
                const item = arr[i];
                const txt = campo && item && typeof item === 'object' ? item[campo] : item;
                const score = Math.round(pontuar(txt) * 1000) / 1000;
                if (score >= minScore) scored.push({ item, text: String(txt ?? ''), score, index: i });
            }
            scored.sort((a, b) => b.score - a.score || a.index - b.index);
            return scored.slice(0, limite);
        }

        static publicSuffix(hostOuUrl) {
            const raw = String(hostOuUrl || '').trim();
            if (!raw) return { host: '', domain: '', suffix: '' };
            let host = raw;
            try { if (/^https?:\/\//i.test(raw)) host = new URL(raw).hostname; } catch (_) { }
            host = host.toLowerCase().replace(/:\d+$/, '').replace(/\.+$/, '');
            const parts = host.split('.').filter(Boolean);
            if (parts.length <= 1) return { host, domain: host, suffix: '' };
            const ult2 = parts.slice(-2).join('.');
            const suffix = SUFIXOS_MULTI_NIVEL.has(ult2) ? ult2 : parts[parts.length - 1];
            const nSuf = suffix.split('.').length;
            const domain = parts.length > nSuf ? parts.slice(-(nSuf + 1)).join('.') : host;
            return { host, domain, suffix };
        }

        /* Auto-registro modular na Ponte WIT (ROOT-22 Safe-Delete: 1 linha em ponte-wit-webidl.js) */
        registrarFuncoesWit(ponteWit, deps = {}) {
            if (!ponteWit || typeof ponteWit.registrarFuncaoWit !== 'function') return 0;
            const enviarSw = deps.enviarHalSw || (async () => ({ ok: false }));
            const invFrame = deps.invocarHalFrame || (async () => null);
            const obterSch = deps.obterScheduler || (() => null);
            const obterCtxId = () => {
                const c = ponteWit._ctxPonte && typeof ponteWit._ctxPonte.obterContextoAtivo === 'function' ? ponteWit._ctxPonte.obterContextoAtivo() : null;
                return (c && c.id) ? String(c.id) : 'padrao';
            };
            const obterMeta = () => (ponteWit._ctxPonte && typeof ponteWit._ctxPonte.obterMetaSessao === 'function') ? ponteWit._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 };

            let n = 0;
            const reg = (nm, itf, cap, fn, ret) => { ponteWit.registrarFuncaoWit(nm, itf, cap, fn, ret); n++; };

            reg('db.put', 'storage-bridge', 'storage', async ([c, k, v, op]) => await this.put(c, k, v, op), 'bool');
            reg('db.get', 'storage-bridge', 'storage', async ([c, k]) => await this.get(c, k), 'any');
            reg('db.delete', 'storage-bridge', 'storage', async ([c, k]) => await this.delete(c, k), 'bool');
            reg('db.list', 'storage-bridge', 'storage', async ([c, op]) => await this.list(c, op), 'list');
            reg('db.query', 'storage-bridge', 'storage', async ([c, flt]) => await this.query(c, flt), 'list');
            reg('db.clear', 'storage-bridge', 'storage', async ([c]) => await this.clear(c), 'u32');

            reg('prefs.get', 'storage-bridge', 'storage', async ([k, def]) => await this.obterPref(obterCtxId(), k, def), 'any');
            reg('prefs.set', 'storage-bridge', 'storage', async ([k, v]) => { const ok = await this.definirPref(obterCtxId(), k, v); const c = ponteWit._ctxPonte && ponteWit._ctxPonte.obterContextoAtivo(); if (ok && c) { if (!c.prefs) c.prefs = {}; c.prefs[k] = v; } return ok; }, 'bool');
            reg('prefs.all', 'storage-bridge', 'storage', async () => { const c = ponteWit._ctxPonte && ponteWit._ctxPonte.obterContextoAtivo(); return await this.listarPrefs(obterCtxId(), (c && c.prefs) || {}); }, 'record');
            reg('prefs.reset', 'storage-bridge', 'storage', async () => await this.resetarPrefs(obterCtxId()), 'u32');

            reg('file.opfsWrite', 'storage-bridge', 'storage', async ([p, d]) => await this.opfsWrite(p, d), 'bool');
            reg('file.opfsRead', 'storage-bridge', 'storage', async ([p]) => await this.opfsRead(p), 'string');
            reg('file.opfsDelete', 'storage-bridge', 'storage', async ([p]) => await this.opfsDelete(p), 'bool');
            reg('file.opfsList', 'storage-bridge', 'storage', async ([p]) => await this.opfsList(p), 'list');
            reg('file.download', 'storage-bridge', 'storage', async ([nomeOuUrl, conteudo, op]) => await enviarSw(Object.assign({ acao: 'HAL_FILE_DOWNLOAD', nomeOuUrl: String(nomeOuUrl || ''), conteudo }, (op && typeof op === 'object') ? op : {})), 'record');

            reg('trigger.hotkey', 'ui-bridge', 'dom', async ([combo, ev, op]) => Boolean(await invFrame('ui.registerHotkey', [String(combo || ''), String(ev || ''), op || {}], [])), 'bool');
            reg('trigger.unhotkey', 'ui-bridge', 'dom', async ([combo]) => Boolean(await invFrame('ui.unregisterHotkey', [String(combo || '')], [])), 'bool');
            reg('trigger.menu', 'ui-bridge', '', async ([id, titulo, ev, op]) => { const m = obterMeta(); const r = await enviarSw(Object.assign({ acao: 'HAL_MENU_REGISTER', id: String(id || ''), titulo: String(titulo || ''), evento: String(ev || ''), contextoId: obterCtxId(), sessaoId: m.sessaoId }, (op && typeof op === 'object') ? op : {})); return Boolean(r && r.ok); }, 'bool');
            reg('trigger.unmenu', 'ui-bridge', '', async ([id]) => { const r = await enviarSw({ acao: 'HAL_MENU_REMOVE', id: String(id || '') }); return Boolean(r && r.ok); }, 'bool');
            reg('trigger.schedule', 'sync-bridge', '', async ([nome, delayMin, periodMin, meta]) => { const sch = obterSch(); if (sch && typeof sch.agendarAlarme === 'function') return await sch.agendarAlarme(nome, { delayInMinutes: delayMin, periodInMinutes: periodMin, meta: meta || { contextoId: obterCtxId() } }); return await enviarSw({ acao: 'OFFSCREEN_SW_ALARME', nome: String(nome || ''), delayInMinutes: Number(delayMin || 1), periodInMinutes: periodMin ? Number(periodMin) : undefined, meta: meta || { contextoId: obterCtxId() } }); }, 'record');

            reg('date.plainDate', 'stdlib', '', ([s]) => StorageDbBridge.plainDate(s), 'string');
            reg('date.plainAddDays', 'stdlib', '', ([s, d]) => StorageDbBridge.plainAddDays(s, d), 'string');
            reg('date.plainDiffDays', 'stdlib', '', ([a, b]) => StorageDbBridge.plainDiffDays(a, b), 'i32');
            reg('math.sumPrecise', 'stdlib', '', ([arr]) => StorageDbBridge.sumPrecise(arr), 'f64');
            reg('text.fuzzyMatch', 'stdlib', '', ([q, arr, op]) => StorageDbBridge.fuzzyMatch(q, arr, op), 'list');
            reg('browser.publicSuffix', 'stdlib', '', ([u]) => StorageDbBridge.publicSuffix(u), 'record');
            const calF = (root && root.JusGovInstanciaCalendarioFeriados) || (root && typeof root.JusGovLibCalendarioFeriados === 'function' ? (root.JusGovInstanciaCalendarioFeriados = new root.JusGovLibCalendarioFeriados()) : null);
            if (calF && typeof calF.registrarFuncoesWit === 'function') n += calF.registrarFuncoesWit(ponteWit);
            const valExt = (root && root.JusGovInstanciaValorExtenso) || (root && typeof root.JusGovLibValorExtenso === 'function' ? (root.JusGovInstanciaValorExtenso = new root.JusGovLibValorExtenso()) : null);
            if (valExt && typeof valExt.registrarFuncoesWit === 'function') n += valExt.registrarFuncoesWit(ponteWit);
            return n;
        }
    }

    return StorageDbBridge;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'storage_db_bridge';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/storage-db-bridge.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
