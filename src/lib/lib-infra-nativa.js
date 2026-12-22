/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core (Infraestrutura Nativa Anti-Kill)
- Origem: src/lib/lib-infra-nativa.js
- Hash: da8300b7f9a1fd42094ae4f13a0846d3
- Sign: c6e2ee6e5f59d3c19d3eba2067c4c180f0aa81905625d047e5d90417e206d24f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-infra-nativa.js
 * - Classe/API Exportada: JusGovInfraNativa (self.JusGovInfraNativa / window.JusGovInfraNativa)
 * - Responsabilidade: Centralizar primitivas 100% nativas e estaveis do Chromium/W3C/MV3
 *   para transporte entre modulos e blindagem anti-kill do Chrome:
 *     1. Transporte nativo: MessageChannel/MessagePort + BroadcastChannel + Transferable zero-copy;
 *     2. Travas distribuidas anti-deadlock: Web Locks API (navigator.locks) com liberacao
 *        automatica pelo browser em caso de crash/kill (fallback cooperativo em headless);
 *     3. Sobrevivencia ao kill de 30s do Service Worker: chrome.storage.session + chrome.alarms;
 *     4. Alivio de memoria (anti-OOM): CompressionStream/DecompressionStream (gzip) + IndexedDB.
 *   Preserva a camada fina propria apenas para validacao HMAC-SHA256, Circuit Breaker e telemetria.
 * - Regras / Secoes: ARQ-135, ADR-131, ADR-136, ADR-137, ADR-138, ADR-139, ADR-140, ROOT-00, ENG-14.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        if (raiz && raiz.JusGovInfraNativa) return;
        const api = fabrica(raiz);
        raiz.JusGovInfraNativa = api;
        raiz.JusGovRepositorioIdbTelemetria = api.RepositorioIdbTelemetria;
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const NOME_DB_IDB = 'JusGovBR_InfraAntiKill_DB';
    const VERSAO_DB_IDB = 1;
    const STORE_TELEMETRIA = 'registros';
    const MAX_REGISTROS_IDB = 400;
    const PREFIXO_LOCK = 'jusgov_lock:';

    const _filasLockFallback = new Map();
    const _metricasInfra = {
        locksAdquiridosNativo: 0,
        locksAdquiridosFallback: 0,
        locksTimeoutOuFalha: 0,
        broadcastsEnviados: 0,
        broadcastsRecebidos: 0,
        broadcastsRejeitadosHmac: 0,
        portasCriadas: 0,
        transferiveisExtraidos: 0,
        compressGzipOk: 0,
        idbGravacoes: 0,
        checkpointsSessaoSalvos: 0,
        checkpointsSessaoRestaurados: 0,
        alarmesAgendados: 0,
        uidsNativosGerados: 0,
        timeoutsSegurosExecutados: 0
    };

    /* 0. PRIMITIVAS NATIVAS DE UID E TIMEOUT SEM VAZAMENTO (ENG-00.1 / ROOT-34) */
    /* Baseline Chromium 159+: crypto.randomUUID nativo direto */
    function gerarUidSeguro(prefixo = 'uid') {
        const pref = String(prefixo || 'uid').trim().replace(/[^a-zA-Z0-9_-]+/g, '') || 'uid';
        _metricasInfra.uidsNativosGerados++;
        return `${pref}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }

    /* Executa rotina operacional: executar com timeout seguro */
    function executarComTimeoutSeguro(fnOuProm, ms = 5000, rotulo = 'timeout') {
        const tempoMs = Math.max(50, Number(ms) || 5000);
        const msgRotulo = String(rotulo || 'timeout');
        _metricasInfra.timeoutsSegurosExecutados++;
        let timerId = 0;
        const promAlvo = Promise.resolve().then(() => (typeof fnOuProm === 'function' ? fnOuProm() : fnOuProm));
        const promTimeout = new Promise((_, rej) => {
            timerId = setTimeout(() => {
                timerId = 0;
                rej(new Error(msgRotulo));
            }, tempoMs);
        });
        return Promise.race([promAlvo, promTimeout]).finally(() => {
            if (timerId) {
                clearTimeout(timerId);
                timerId = 0;
            }
        });
    }

    /* Obter Capacidades Nativas no escopo do modulo */
    function obterCapacidadesNativas() {
        const hasChrome = typeof chrome !== 'undefined' && Boolean(chrome);
        return {
            messageChannel: typeof MessageChannel === 'function',
            broadcastChannel: typeof BroadcastChannel === 'function',
            webLocks: typeof navigator !== 'undefined' && Boolean(navigator.locks && typeof navigator.locks.request === 'function'),
            compressionStream: typeof CompressionStream === 'function' && typeof DecompressionStream === 'function',
            indexedDb: typeof indexedDB !== 'undefined' && Boolean(indexedDB && typeof indexedDB.open === 'function'),
            storageSession: hasChrome && Boolean(chrome.storage && chrome.storage.session),
            alarms: hasChrome && Boolean(chrome.alarms && typeof chrome.alarms.create === 'function'),
            schedulerYield: typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function',
            structuredClone: typeof structuredClone === 'function',
            abortSignalTimeout: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        };
    }

    /* 1. TRANSPORTE NATIVO: Extracao automatica de Transferable (ArrayBuffer / MessagePort) para zero-copy */
    function extrairTransferiveis(valor, limiteProf = 5) {
        const lista = [];
        const vistos = new Set();
        const visitar = (v, prof) => {
            if (!v || typeof v !== 'object' || prof > limiteProf || vistos.has(v)) return;
            vistos.add(v);
            if (typeof ArrayBuffer !== 'undefined' && v instanceof ArrayBuffer) {
                lista.push(v);
                return;
            }
            if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(v)) {
                if (v.buffer && v.buffer instanceof ArrayBuffer && !vistos.has(v.buffer)) {
                    /* Apenas transfere se a view cobrir o buffer inteiro para evitar corrupcao de slices compartilhados */
                    if (v.byteOffset === 0 && v.byteLength === v.buffer.byteLength) {
                        vistos.add(v.buffer);
                        lista.push(v.buffer);
                    }
                }
                return;
            }
            if (typeof MessagePort !== 'undefined' && v instanceof MessagePort) {
                lista.push(v);
                return;
            }
            if (Array.isArray(v)) {
                for (let i = 0; i < v.length; i++) visitar(v[i], prof + 1);
                return;
            }
            const chaves = Object.keys(v);
            for (let i = 0; i < chaves.length; i++) {
                visitar(v[chaves[i]], prof + 1);
            }
        };
        try { visitar(valor, 0); } catch (_) { }
        _metricasInfra.transferiveisExtraidos += lista.length;
        return lista;
    }

    /* 1B. TRANSPORTE NATIVO: MessageChannel / MessagePort ponto-a-ponto */
    function criarParPortasNativas() {
        if (typeof MessageChannel !== 'function') return null;
        try {
            const mc = new MessageChannel();
            _metricasInfra.portasCriadas++;
            return { port1: mc.port1, port2: mc.port2 };
        } catch (_) {
            return null;
        }
    }

    /* 1C. TRANSPORTE NATIVO: BroadcastChannel intra-extensao com camada fina HMAC-SHA256 */
    function criarCanalBroadcast(nomeCanal, aoReceberFn = null, opcoes = {}) {
        const nome = String(nomeCanal || 'jusgov_canal_padrao').trim();
        const exigirHmac = opcoes.exigirHmac !== false;
        const escopoHmac = `bc:${nome}`;
        const com = raiz && raiz.JusGovComunicador;
        const origemId = String(opcoes.origemId || gerarUidSeguro('ctx'));

        let bc = null;
        if (typeof BroadcastChannel === 'function') {
            try {
                bc = new BroadcastChannel(nome);
                if (typeof aoReceberFn === 'function') {
                    bc.onmessage = (ev) => {
                        const env = ev && ev.data;
                        if (!env || typeof env !== 'object') return;
                        if (env.origemId === origemId) return; /* ignora eco proprio */
                        if (exigirHmac && com && typeof com.verificarAssinatura === 'function') {
                            const baseStr = `${env.origemId || ''}|${env.topico || ''}|${env.ts || 0}`;
                            if (!env.secSig || !com.verificarAssinatura(baseStr, env.secSig, escopoHmac)) {
                                _metricasInfra.broadcastsRejeitadosHmac++;
                                return;
                            }
                        }
                        _metricasInfra.broadcastsRecebidos++;
                        try { aoReceberFn(env.payload, env); } catch (_) { }
                    };
                }
            } catch (_) { bc = null; }
        }

        return {
            nome,
            ativo: Boolean(bc),
            origemId,
            publicar(topico, payload = {}) {
                if (!bc) return false;
                const ts = Date.now();
                const top = String(topico || 'evento');
                const env = { origemId, topico: top, payload, ts };
                if (com && typeof com.assinarDados === 'function') {
                    try { env.secSig = com.assinarDados(`${origemId}|${top}|${ts}`, escopoHmac); } catch (_) { }
                }
                try {
                    bc.postMessage(env);
                    _metricasInfra.broadcastsEnviados++;
                    return true;
                } catch (_) {
                    return false;
                }
            },
            fechar() {
                if (bc) {
                    try { bc.close(); } catch (_) { }
                    bc = null;
                }
                return true;
            }
        };
    }

    /* 2. TRAVAS DISTRIBUIDAS ANTI-DEADLOCK: Web Locks API (navigator.locks) com liberacao automatica em kill/crash */
    async function executarComTravaDistribuida(nomeRecurso, fnAsync, opcoes = {}) {
        const chave = PREFIXO_LOCK + String(nomeRecurso || 'global').trim().toLowerCase().replace(/[^a-z0-9_:-]+/g, '_');
        const modo = (opcoes.mode === 'shared') ? 'shared' : 'exclusive';
        const timeoutMs = Math.max(100, Number(opcoes.timeoutMs || 8000));
        const ifAvailable = Boolean(opcoes.ifAvailable);

        const origemSuportaLocks = (typeof location === 'undefined') || (location.protocol !== 'file:' && location.origin !== 'null');
        if (origemSuportaLocks && typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
            const optsLock = { mode: modo };
            if (ifAvailable) {
                optsLock.ifAvailable = true;
            } else if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
                try { optsLock.signal = AbortSignal.timeout(timeoutMs); } catch (_) { }
            }
            try {
                return await navigator.locks.request(chave, optsLock, async (lock) => {
                    if (!lock) return { ok: false, ocupado: true, recurso: chave };
                    _metricasInfra.locksAdquiridosNativo++;
                    return await fnAsync(lock);
                });
            } catch (errLock) {
                /* AUD-07: Em iframes sandboxed/origens opacas (SecurityError/NotSupportedError), degrada ao fallback cooperativo */
                const nmErrLock = String((errLock && errLock.name) || '');
                if (nmErrLock !== 'SecurityError' && nmErrLock !== 'NotSupportedError') {
                    _metricasInfra.locksTimeoutOuFalha++;
                    throw errLock;
                }
            }
        }

        /* Fallback cooperativo deterministico em memoria (apenas ambientes sem navigator.locks, ex.: file:// headless) */
        const anterior = _filasLockFallback.get(chave) || Promise.resolve();
        if (ifAvailable && _filasLockFallback.has(chave)) {
            return { ok: false, ocupado: true, recurso: chave };
        }
        let liberar = null;
        const atual = new Promise((res) => { liberar = res; });
        const encadeada = anterior.catch(() => { }).then(() => atual);
        _filasLockFallback.set(chave, encadeada);
        try {
            await anterior.catch(() => { });
            _metricasInfra.locksAdquiridosFallback++;
            return await fnAsync({ name: chave, mode: modo, fallback: true });
        } finally {
            if (typeof liberar === 'function') liberar();
            if (_filasLockFallback.get(chave) === encadeada) _filasLockFallback.delete(chave);
        }
    }

    /* 3. SOBREVIVENCIA AO KILL DE 30s DO SERVICE WORKER: chrome.storage.session + chrome.alarms */
    async function salvarCheckpointSessao(chave, estado, chromeApi = null) {
        const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
        if (!api || !api.storage || !api.storage.session || typeof api.storage.session.set !== 'function') return false;
        try {
            const k = String(chave || 'jusgovCheckpointSessao');
            await api.storage.session.set({ [k]: { ts: Date.now(), dados: estado } });
            _metricasInfra.checkpointsSessaoSalvos++;
            return true;
        } catch (_) {
            return false;
        }
    }

    /* Rotina auxiliar: restaurar checkpoint sessao */
    async function restaurarCheckpointSessao(chave, chromeApi = null) {
        const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
        if (!api || !api.storage || !api.storage.session || typeof api.storage.session.get !== 'function') return null;
        try {
            const k = String(chave || 'jusgovCheckpointSessao');
            const res = await api.storage.session.get([k]);
            if (res && res[k]) {
                _metricasInfra.checkpointsSessaoRestaurados++;
                return res[k];
            }
            return null;
        } catch (_) {
            return null;
        }
    }

    /* Rotina auxiliar: agendar despertar seguro */
    async function agendarDespertarSeguro(nomeAlarme, atrasoMinutos = 1, chromeApi = null) {
        const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
        if (!api || !api.alarms || typeof api.alarms.create !== 'function') return false;
        try {
            const minSeguro = Math.max(0.5, Number(atrasoMinutos) || 1);
            await api.alarms.create(String(nomeAlarme || 'JUSGOV_DESPERTAR_SEGURO'), { delayInMinutes: minSeguro });
            _metricasInfra.alarmesAgendados++;
            return true;
        } catch (_) {
            return false;
        }
    }

    /* 4. ALIVIO DE MEMORIA ANTI-OOM: CompressionStream (gzip nativo C++) + IndexedDB */
    async function compactarGzip(dados) {
        const jsonStr = typeof dados === 'string' ? dados : JSON.stringify(dados ?? null);
        const bytesUtf8 = new TextEncoder().encode(jsonStr);
        if (typeof CompressionStream === 'function' && typeof Response === 'function') {
            try {
                const cs = new CompressionStream('gzip');
                const writer = cs.writable.getWriter();
                writer.write(bytesUtf8).catch(() => { });
                writer.close().catch(() => { });
                const ab = await new Response(cs.readable).arrayBuffer();
                _metricasInfra.compressGzipOk++;
                return { formato: 'gzip', bytes: new Uint8Array(ab), tamanhoOriginal: bytesUtf8.byteLength, tamanhoCompactado: ab.byteLength };
            } catch (_) { }
        }
        return { formato: 'utf8', bytes: bytesUtf8, tamanhoOriginal: bytesUtf8.byteLength, tamanhoCompactado: bytesUtf8.byteLength };
    }

    /* Rotina auxiliar: descompactar gzip */
    async function descompactarGzip(pacote) {
        if (!pacote || !pacote.bytes) return null;
        const u8 = pacote.bytes instanceof Uint8Array ? pacote.bytes : new Uint8Array(pacote.bytes);
        if (pacote.formato === 'gzip' && typeof DecompressionStream === 'function' && typeof Response === 'function') {
            try {
                const ds = new DecompressionStream('gzip');
                const writer = ds.writable.getWriter();
                writer.write(u8).catch(() => { });
                writer.close().catch(() => { });
                const txt = await new Response(ds.readable).text();
                try { return JSON.parse(txt); } catch (_) { return txt; }
            } catch (_) { }
        }
        const txtFallback = new TextDecoder().decode(u8);
        try { return JSON.parse(txtFallback); } catch (_) { return txtFallback; }
    }

    /* Classe RepositorioIdbTelemetria: encapsula a logica e o estado de repositorio idb telemetria */
    class RepositorioIdbTelemetria {
        constructor(opcoes = {}) {
            this._nomeDb = String(opcoes.nomeDb || NOME_DB_IDB);
            this._maxRegistros = Math.max(50, Number(opcoes.maxRegistros || MAX_REGISTROS_IDB));
            this._dbPromise = null;
            this._fallbackMem = [];
        }

        /* Abrir Db na interface do usuario */
        _abrirDb() {
            if (this._dbPromise) return this._dbPromise;
            if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
                return Promise.resolve(null);
            }
            this._dbPromise = new Promise((resolve) => {
                try {
                    const req = indexedDB.open(this._nomeDb, VERSAO_DB_IDB);
                    req.onupgradeneeded = (ev) => {
                        const db = ev.target && ev.target.result;
                        if (db && !db.objectStoreNames.contains(STORE_TELEMETRIA)) {
                            const store = db.createObjectStore(STORE_TELEMETRIA, { keyPath: 'id', autoIncrement: true });
                            store.createIndex('ts', 'ts', { unique: false });
                            store.createIndex('categoria', 'categoria', { unique: false });
                        }
                    };
                    req.onsuccess = () => resolve(req.result || null);
                    req.onerror = () => { this._dbPromise = null; resolve(null); };
                } catch (_) {
                    this._dbPromise = null;
                    resolve(null);
                }
            });
            return this._dbPromise;
        }

        /* Gravar mantendo consistencia do estado */
        async gravar(categoria, payload, compactar = true) {
            const cat = String(categoria || 'geral').slice(0, 48);
            const ts = Date.now();
            const corpo = compactar ? await compactarGzip(payload) : { formato: 'raw', dados: payload };
            const reg = { categoria: cat, ts, formato: corpo.formato, dados: corpo.bytes || corpo.dados, tamanhoOriginal: corpo.tamanhoOriginal || 0, tamanhoCompactado: corpo.tamanhoCompactado || 0 };
            const db = await this._abrirDb();
            if (!db) {
                this._fallbackMem.push(reg);
                if (this._fallbackMem.length > 60) this._fallbackMem.shift();
                return { ok: true, via: 'fallback_mem', ts };
            }
            return await new Promise((resolve) => {
                try {
                    const tx = db.transaction(STORE_TELEMETRIA, 'readwrite');
                    const store = tx.objectStore(STORE_TELEMETRIA);
                    store.add(reg);
                    /* Poda automatica para impedir crescimento infinito em disco */
                    const countReq = store.count();
                    countReq.onsuccess = () => {
                        const exc = Number(countReq.result || 0) - this._maxRegistros;
                        if (exc > 0) {
                            let removidos = 0;
                            const curReq = store.openCursor();
                            curReq.onsuccess = (eC) => {
                                const cur = eC.target && eC.target.result;
                                if (cur && removidos < exc) {
                                    cur.delete();
                                    removidos++;
                                    cur.continue();
                                }
                            };
                        }
                    };
                    tx.oncomplete = () => {
                        _metricasInfra.idbGravacoes++;
                        resolve({ ok: true, via: 'indexeddb', ts });
                    };
                    tx.onerror = () => resolve({ ok: false, via: 'indexeddb' });
                } catch (_) {
                    resolve({ ok: false, via: 'indexeddb' });
                }
            });
        }

        /* Listar Recentes no escopo do modulo */
        async listarRecentes(limite = 20) {
            const lim = Math.max(1, Math.min(100, Number(limite) || 20));
            const db = await this._abrirDb();
            if (!db) return this._fallbackMem.slice(-lim);
            return await new Promise((resolve) => {
                const out = [];
                try {
                    const tx = db.transaction(STORE_TELEMETRIA, 'readonly');
                    const store = tx.objectStore(STORE_TELEMETRIA);
                    const curReq = store.openCursor(null, 'prev');
                    curReq.onsuccess = (ev) => {
                        const cur = ev.target && ev.target.result;
                        if (cur && out.length < lim) {
                            out.push(cur.value);
                            cur.continue();
                        } else {
                            resolve(out);
                        }
                    };
                    curReq.onerror = () => resolve(out);
                } catch (_) {
                    resolve(out);
                }
            });
        }
    }

    /* Obter Resumo Infra Nativa no escopo do modulo */
    function obterResumoInfraNativa() {
        return {
            capacidades: obterCapacidadesNativas(),
            metricas: Object.assign({}, _metricasInfra)
        };
    }

    return Object.freeze({
        obterCapacidadesNativas,
        obterResumoInfraNativa,
        gerarUidSeguro,
        executarComTimeoutSeguro,
        extrairTransferiveis,
        criarParPortasNativas,
        criarCanalBroadcast,
        executarComTravaDistribuida,
        salvarCheckpointSessao,
        restaurarCheckpointSessao,
        agendarDespertarSeguro,
        compactarGzip,
        descompactarGzip,
        RepositorioIdbTelemetria
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_infra_nativa";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || 'BUG_INTERNO_MODULO'),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg, motivo: msg, eventHash, eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib/lib-infra-nativa.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
