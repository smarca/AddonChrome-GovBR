/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação Web (Pipe Engine Assíncrono - Browser, DOM Ativo, IDB, Crypto, File System & Bridge MV3)
- Origem: src/mod-automate/runtime/pipe-engine-async.js
- Hash: b6ec2a426adb26d3ae211f7608e957ff
- Sign: aaab39c7863eea48395a9155f462e507e79b61676f4a62e2a8f8edff8d87d171
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/pipe-engine-async.js
 * - Classe Exportada: JusGovMarcaPipeAsync (self.JusGovMarcaPipeAsync)
 * - Responsabilidade: Executor assíncrono completo de pipelines (`|`, `|>`, `-> $Var`, `??`, `?.`,
 *   aninhamento) cobrindo Categorias 18..44, 49..51, 53, 56, 57, 62, 69..86 e 89 (`scroll_until_found`),
 *   com ponte automática `PIPE_MV3_EXEC` para o Service Worker (100% CSP MV3-safe, zero eval).
 * - Referências: ROOT-00, ROOT-22 (NULL_OBJECT), ROOT-31, ADR-114, ADR-115.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const ClsPipeAsync = factory(root);
        root.JusGovMarcaPipeAsync = ClsPipeAsync;
        root.JusGovMarcaPipeEngineAsync = ClsPipeAsync;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const COMANDOS_MV3_BRIDGE = new Set([
        'tab_create', 'tab_close', 'tab_group', 'tab_capture_visible', 'tab_discard', 'tab_mute',
        'chrome_download', 'wait_download_complete', 'download_search',
        'net_block_urls', 'net_set_headers', 'net_clear_dynamic_rules',
        'trusted_click', 'trusted_type', 'cdp_print_pdf', 'cdp_emulate_device',
        'chrome_get_cookie', 'chrome_set_cookie', 'exec_main_world', 'ext_storage_sync_set', 'ext_storage_sync_get',
        'badge_set', 'sidepanel_open', 'context_menu_add', 'chrome_notify', 'page_action_rule',
        'alarm_create', 'alarm_clear', 'offscreen_exec',
        'nav_get_all_frames', 'exec_in_frame_id', 'wait_navigation_committed',
        'capture_mhtml_blob', 'save_page_snapshot',
        'session_restore_last', 'session_recent_closed',
        'history_search', 'bookmark_add', 'bookmark_search',
        'omnibox_set_suggestion', 'omnibox_on_command',
        'clear_site_data', 'clear_recent_cache',
        'keep_awake', 'window_popup', 'system_info',
        'native_send', 'native_exec',
        'cdp_network_capture', 'cdp_get_response_body',
        'run_in_tab', 'collect_all_tabs', 'screenshot_element', 'on_url_match', 'schedule_every'
    ]);

    const _mutexMap = new Map();
    const _rateLimitMap = new Map();
    const _circuitMap = new Map();
    const _debounceMap = new Map();
    const _cacheTempMap = new Map();
    const _mapaDestiladoRefs = new Map();
    let _ultimoHashAuditoria = '0'.repeat(64);
    let _obsSeq = 1;

    /* IndexedDB nativo leve para Categorias 42, 53 e 57 (Stores: dados, memoria, processados, auditoria, checkpoints) */
    const DB_NAME = 'JusGovBR_PipeEngine_DB';
    const DB_VERSION = 1;
    /* Abrir Idb na interface do usuario */
    function abrirIdb() {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB indisponível neste contexto.')); return; }
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = () => {
                const db = req.result;
                ['dados', 'memoria', 'processados', 'auditoria', 'checkpoints'].forEach((st) => {
                    if (!db.objectStoreNames.contains(st)) db.createObjectStore(st, { keyPath: '__pk' });
                });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error || new Error('Erro ao abrir IndexedDB.'));
        });
    }
    /* Rotina auxiliar: idb op */
    async function idbOp(storeName, mode, fn) {
        const db = await abrirIdb();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, mode);
            const st = tx.objectStore(storeName);
            const req = fn(st);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    /* Rotina auxiliar: idb get all */
    async function idbGetAll(storeName) {
        const db = await abrirIdb();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    }

    /* Rotina auxiliar: dormir */
    function dormir(ms) { return new Promise((r) => setTimeout(r, Math.max(0, Number(ms) || 0))); }
    /* ENG-00.1 / NAT-06: Fast-path C++ nativo via BaseModulo.elementoVisivelNativo (Element.prototype.checkVisibility) */
    function ehVisivelEl(el) {
        if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.elementoVisivelNativo === 'function') {
            return JusGovBaseModulo.elementoVisivelNativo(el);
        }
        if (!el || el.nodeType !== 1) return false;
        if (typeof el.checkVisibility === 'function') {
            try { if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; } catch (_) { }
        }
        const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
        const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 1, height: 1 };
        return r.width > 0 && r.height > 0;
    }

    /* Coletar Profundo no escopo do modulo */
    function coletarProfundo(sel, apenasPrimeiro) {
        if (typeof document === 'undefined' || !sel) return apenasPrimeiro ? null : [];
        const res = [];
        const visitar = (raiz) => {
            if (!raiz || typeof raiz.querySelectorAll !== 'function') return false;
            try {
                const hits = raiz.querySelectorAll(sel);
                for (let i = 0; i < hits.length; i++) {
                    res.push(hits[i]);
                    if (apenasPrimeiro) return true;
                }
            } catch (_) { }
            const todos = raiz.querySelectorAll('*');
            for (let i = 0; i < todos.length; i++) {
                const el = todos[i];
                if (el.shadowRoot && visitar(el.shadowRoot)) return true;
                if (el.tagName === 'IFRAME') {
                    try {
                        const docIf = el.contentDocument || (el.contentWindow && el.contentWindow.document);
                        if (docIf && visitar(docIf)) return true;
                    } catch (_) { }
                }
            }
            return false;
        };
        visitar(document);
        return apenasPrimeiro ? (res[0] || null) : res;
    }

    /* Rotina auxiliar: sha hex */
    async function shaHex(alg, txt) {
        const buf = await crypto.subtle.digest(alg, new TextEncoder().encode(String(txt ?? '')));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    /* Rotina auxiliar: hmac sha256 hex */
    async function hmacSha256Hex(chave, txt) {
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', enc.encode(String(chave ?? '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(txt ?? '')));
        return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    /* Rotina auxiliar: aes gcm cript */
    /* ADR-239: Conversores Base64 em chunks de 8KB O(N) + validação segura contra Base64 URL-safe/corrompido */
    function _bytesParaBase64(bytesOuAb) {
        const u8 = bytesOuAb instanceof Uint8Array ? bytesOuAb : new Uint8Array(bytesOuAb || 0);
        let bin = '';
        for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
        return btoa(bin);
    }
    function _base64ParaBytes(b64Bruto) {
        const limpo = String(b64Bruto || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
        if (!limpo) return new Uint8Array(0);
        const pad = limpo.length % 4 === 0 ? limpo : limpo + '='.repeat(4 - (limpo.length % 4));
        const bin = atob(pad);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }
    async function aesGcmCript(txt, senha) {
        const enc = new TextEncoder();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const baseKey = await crypto.subtle.importKey('raw', enc.encode(String(senha ?? '')), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
        const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(String(txt ?? ''))));
        const merged = new Uint8Array(salt.length + iv.length + cipher.length);
        merged.set(salt, 0); merged.set(iv, 16); merged.set(cipher, 28);
        return _bytesParaBase64(merged);
    }
    /* Rotina auxiliar: aes gcm decript */
    async function aesGcmDecript(b64, senha) {
        const bytes = _base64ParaBytes(b64);
        if (bytes.length < 29) throw new Error('Payload AES-GCM inválido ou truncado.');
        const salt = bytes.slice(0, 16), iv = bytes.slice(16, 28), cipher = bytes.slice(28);
        const enc = new TextEncoder();
        const baseKey = await crypto.subtle.importKey('raw', enc.encode(String(senha ?? '')), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
        return new TextDecoder().decode(plain);
    }
    /* ADR-239: Pipeline nativo pipeThrough evita deadlock de backpressure em payloads > 64KB e unhandled rejection */
    async function gzipB64(txt, comprimir) {
        if (comprimir) {
            const bytesIn = new TextEncoder().encode(String(txt ?? ''));
            const streamComp = new Response(bytesIn).body.pipeThrough(new CompressionStream('gzip'));
            const ab = await new Response(streamComp).arrayBuffer();
            return _bytesParaBase64(ab);
        }
        const bytes = _base64ParaBytes(txt);
        const streamDesc = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
        return await new Response(streamDesc).text();
    }

    /* Rola apenas dentro do proprio frame/container rolavel mais proximo, evitando deslocar iframes/casca externa do PJe */
    function _rolarContidoPipe(el, opts = {}) {
        if (!el || typeof el.scrollIntoView !== 'function') return;
        try {
            if (typeof el.getBoundingClientRect === 'function') {
                const r = el.getBoundingClientRect();
                const win = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                const vw = (win && win.innerWidth) || 0, vh = (win && win.innerHeight) || 0;
                if (vw > 0 && vh > 0 && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw) return;
            }
            el.scrollIntoView({ container: 'nearest', block: opts.block || 'nearest', inline: opts.inline || 'nearest', behavior: opts.behavior || 'instant' });
        } catch (_) {
            try { el.scrollIntoView({ block: opts.block || 'nearest', inline: opts.inline || 'nearest', behavior: opts.behavior || 'instant' }); } catch (_2) { }
        }
    }
    /* Rotina auxiliar: invocar bridge mv3 */
    async function invocarBridgeMv3(cmdEn, entrada, args) {
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
            throw new Error(`Comando MV3 "${cmdEn}" requer execução dentro da extensão Chrome.`);
        }
        let payloadIn = entrada;
        if (typeof HTMLElement !== 'undefined' && entrada instanceof HTMLElement) {
            _rolarContidoPipe(entrada, { block: 'nearest', behavior: 'instant' });
            const r = entrada.getBoundingClientRect();
            payloadIn = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), rect: { x: r.x, y: r.y, width: r.width, height: r.height } };
        }
        const resp = await new Promise((resolve, reject) => {
            const PipeSyncGate = (root && root.JusGovMarcaPipeEngine) || null;
            if (PipeSyncGate && typeof PipeSyncGate.operacaoPermitidaNoManifest === 'function') {
                const gA = PipeSyncGate.operacaoPermitidaNoManifest(cmdEn);
                if (!gA.permitida) {
                    reject(new Error(`Função "${cmdEn}" desabilitada dinamicamente pelo manifest.json (requer permissão: ${gA.faltantes.join(', ')}).`));
                    return;
                }
            }
            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'PIPE_MV3_EXEC', command: cmdEn, input: payloadIn, args: args || [] }, (r) => {
                if (chrome.runtime) void chrome.runtime.lastError;
                resolve(r || { ok: false, error: 'Sem resposta do Service Worker.' });
            });
        });
        if (!resp.ok) throw new Error(resp.error || `Falha em comando MV3: ${cmdEn}`);
        if (typeof HTMLElement !== 'undefined' && entrada instanceof HTMLElement && (cmdEn === 'trusted_click' || cmdEn === 'trusted_type')) return entrada;
        return resp.result;
    }

    /* Rotina auxiliar: dividir topo por delimitador */
    function dividirTopoPorDelimitador(expr, delim) {
        const out = []; let buf = ''; let prof = 0; let q = null; let esc = false;
        for (let i = 0; i < expr.length; i++) {
            const c = expr[i];
            if (q) { buf += c; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = null; continue; }
            if (c === '"' || c === "'" || c === '`') { q = c; buf += c; continue; }
            if (c === '(' || c === '[' || c === '{') { prof++; buf += c; continue; }
            if (c === ')' || c === ']' || c === '}') { prof = Math.max(0, prof - 1); buf += c; continue; }
            if (prof === 0 && expr.startsWith(delim, i)) {
                if (delim === '|' && (expr[i + 1] === '|' || (i > 0 && expr[i - 1] === '|'))) { buf += c; continue; }
                out.push(buf.trim()); buf = ''; i += delim.length - 1; continue;
            }
            buf += c;
        }
        if (buf.trim()) out.push(buf.trim());
        return out;
    }

    /* Classe JusGovMarcaPipeAsync: encapsula a logica e o estado de jus gov marca pipe async */
    class JusGovMarcaPipeAsync {
        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() {
            return Object.freeze({
                avaliarPipelineAsync: async (e, v) => v,
                executarAsync: async (v) => v,
                executarPassoAsync: async () => ({ tratado: false })
            });
        }

        /* BUG-186: Alias canônico consumido pelo Interpretador AST (Modo 1) e Transpilador (Modo 2) */
        static async executarAsync(valorEntrada, expressaoBruta, opcoes = {}) {
            return await JusGovMarcaPipeAsync.avaliarPipelineAsync(expressaoBruta, valorEntrada, opcoes);
        }

        /**
         * Avalia um pipeline completo assíncrono com suporte a:
         * comentários `//`, multilinha `|>`, `-> $_Var` / `-> $Var` inline, `??`, `?.`,
         * chamadas aninhadas `mask_cpf(only_numbers($Txt))` e todas as 90 categorias.
         */
        static async avaliarPipelineAsync(expressaoBruta, valorInicial = undefined, opcoes = {}) {
            if (typeof expressaoBruta !== 'string') return expressaoBruta;
            const exprNorm = expressaoBruta
                .split(/\r?\n/)
                .map((ln) => ln.replace(/(^|\s)\/\/.*$/, '').trim())
                .filter(Boolean)
                .join(' ')
                .replace(/\|>/g, '|')
                .trim();
            if (!exprNorm) return valorInicial;

            const variaveis = opcoes.variaveis || Object.create(null);
            const motorFluxo = opcoes.motorFluxo || null;
            const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;

            /* 1) Coalescência nula de topo: `exprA ?? exprB` */
            const ramosCoal = dividirTopoPorDelimitador(exprNorm, '??');
            if (ramosCoal.length > 1) {
                for (let i = 0; i < ramosCoal.length; i++) {
                    try {
                        const v = await JusGovMarcaPipeAsync.avaliarPipelineAsync(ramosCoal[i], valorInicial, opcoes);
                        if (v !== null && v !== undefined) return v;
                    } catch (_) { }
                }
                return null;
            }

            const resolverValorArg = async (rawTok, valCtx) => {
                const tk = String(rawTok || '').trim();
                if (tk === 'true') return true;
                if (tk === 'false') return false;
                if (tk === 'null') return null;
                if (tk === 'undefined') return undefined;
                if (/^-?\d+(?:\.\d+)?$/.test(tk)) return Number(tk);
                if ((tk.startsWith('"') && tk.endsWith('"')) || (tk.startsWith("'") && tk.endsWith("'"))) {
                    return tk.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\r/g, '\r').replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
                }
                if (/^(?:@item|@param|\$item|\$_item)$/i.test(tk)) return ('item' in variaveis) ? variaveis.item : valCtx;
                if (/^(?:\$index|\$_index)$/i.test(tk)) return ('index' in variaveis) ? variaveis.index : 0;
                if (tk.startsWith('$') || tk.startsWith('&_')) {
                    const segs = tk.replace(/^(?:\$\$_?|\$__?|\$_?|&_)/, '').replace(/\?\./g, '.').split('.').filter(Boolean);
                    let cur = variaveis[segs[0]];
                    if (cur === undefined && segs[0]) cur = variaveis['_' + segs[0]];
                    for (let k = 1; k < segs.length; k++) {
                        if (cur === null || cur === undefined) return undefined;
                        cur = cur[segs[k]];
                    }
                    return cur;
                }
                if ((tk.startsWith('[') && tk.endsWith(']')) || (tk.startsWith('{') && tk.endsWith('}'))) {
                    try { return JSON.parse(tk); } catch (_) { }
                }
                if (tk.includes('(') || tk.includes('|')) {
                    return await JusGovMarcaPipeAsync.avaliarPipelineAsync(tk, valCtx, opcoes);
                }
                return tk;
            };

            const estagios = dividirTopoPorDelimitador(exprNorm, '|');
            let valAtual = valorInicial;
            let elDomAtual = opcoes.elDom || null;

            for (let i = 0; i < estagios.length; i++) {
                let stageStr = estagios[i].trim();
                let varInline = null;
                const partesSeta = dividirTopoPorDelimitador(stageStr, '->');
                if (partesSeta.length === 2) {
                    stageStr = partesSeta[0].trim();
                    const alvoVar = partesSeta[1].trim();
                    if (/^(?:\$\$_?|\$__?|\$_?)/.test(alvoVar)) varInline = alvoVar.replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                }

                /* Verifica se 1º estágio é literal/variável/chamada aninhada de entrada */
                const mFn = stageStr.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\(([\s\S]*)\))?$/);
                const ehOpCurto = /^(?:>=|<=|!=|===|!==|<>|=|>|<|[+\-*/%])\s*.+/.test(stageStr);
                const fnEn = (mFn && PipeSync) ? PipeSync.normalizarNomeEn(mFn[1]) : (mFn ? mFn[1].toLowerCase() : '');
                const ehFuncConhecida = Boolean(ehOpCurto || (PipeSync && PipeSync.ehOperacaoSuportada(stageStr)) || COMANDOS_MV3_BRIDGE.has(fnEn));

                if (i === 0 && valAtual === undefined && !ehFuncConhecida) {
                    valAtual = await resolverValorArg(stageStr, undefined);
                    if (typeof Element !== 'undefined' && valAtual instanceof Element) elDomAtual = valAtual;
                    if (varInline) variaveis[varInline] = valAtual;
                    continue;
                }

                /* Chamada aninhada com argumento de entrada explícito no 1º estágio: ex. `only_numbers(extract_cnj($txt))` */
                if (i === 0 && valAtual === undefined && mFn && mFn[2] !== undefined) {
                    const argsPrim = PipeSync ? PipeSync.dividirArgsTopo(mFn[2]) : dividirTopoPorDelimitador(mFn[2], ',');
                    if (argsPrim.length === 1 && !['range', 'random_int', 'fake_cpf', 'fake_cnpj', 'fake_cnj', 'nanoid', 'mock_value', 'load_var', 'storage_get', 'pick_folder', 'alarm_create', 'define_macro', 'query', 'query_all', 'query_visible', 'shadow_pierce', 'find_by_label', 'xpath'].includes(fnEn)) {
                        valAtual = await resolverValorArg(argsPrim[0], undefined);
                        stageStr = mFn[1];
                    }
                }

                /* 1) Tenta execução assíncrona / DOM ativo / IDB / Crypto / File System / Bridge MV3 */
                const resAsync = await JusGovMarcaPipeAsync.executarPassoAsync(stageStr, { valAtual, elDomAtual, variaveis }, {
                    resolverArg: (tk) => resolverValorArg(tk, valAtual),
                    avaliarSub: (exprSub, vIn, extraVars) => JusGovMarcaPipeAsync.avaliarPipelineAsync(
                        exprSub, vIn, Object.assign({}, opcoes, { variaveis: Object.assign({}, variaveis, extraVars || {}), elDom: elDomAtual })
                    )
                });
                if (resAsync && resAsync.tratado) {
                    valAtual = resAsync.valor;
                    if (resAsync.elDom !== undefined) elDomAtual = resAsync.elDom;
                } else if (motorFluxo && typeof motorFluxo._aplicarAcoesStringVinculo === 'function') {
                    valAtual = motorFluxo._aplicarAcoesStringVinculo(valAtual, stageStr, '', variaveis, false, elDomAtual);
                } else if (PipeSync && typeof PipeSync.executarPassoExtendido === 'function') {
                    const txt = (typeof valAtual === 'object' && valAtual !== null) ? (() => { try { return JSON.stringify(valAtual); } catch (_) { return String(valAtual); } })() : String(valAtual ?? '');
                    const rSync = PipeSync.executarPassoExtendido(stageStr, { valAtual, txt, elDomAtual }, {
                        variaveisSnapshot: variaveis,
                        gravarVar: (k, v) => { variaveis[k] = v; }
                    });
                    if (rSync && rSync.tratado) {
                        valAtual = rSync.valor;
                        if (rSync.elDom !== undefined) elDomAtual = rSync.elDom;
                    } else if (typeof PipeSync._executarPassoBaseAutonomo === 'function') {
                        const rBase = PipeSync._executarPassoBaseAutonomo(stageStr, valAtual, { variaveisSnapshot: variaveis, gravarVar: (k, v) => { variaveis[k] = v; } });
                        if (rBase && rBase.tratado) valAtual = rBase.valor;
                        else throw new Error(`Operação desconhecida no Pipe Engine Async: "${stageStr}"`);
                    } else {
                        throw new Error(`Operação desconhecida no Pipe Engine Async: "${stageStr}"`);
                    }
                }
                if (varInline) variaveis[varInline] = valAtual;
            }
            return valAtual;
        }

        /* Executa rotina operacional: executar passo async */
        static async executarPassoAsync(passoBruto, estado, ctxH = {}) {
            const p = String(passoBruto || '').trim();
            const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
            const mFn = p.match(/^([+-]?[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)(?:\s*\(([\s\S]*)\))?$/);
            if (!mFn) return { tratado: false };
            const fnEn = PipeSync ? PipeSync.normalizarNomeEn(mFn[1]) : mFn[1].toLowerCase();
            const argsRaw = mFn[2] !== undefined ? (PipeSync ? PipeSync.dividirArgsTopo(mFn[2]) : dividirTopoPorDelimitador(mFn[2], ',')) : [];
            const resArg = async (i, defV = undefined) => (i < argsRaw.length ? await ctxH.resolverArg(argsRaw[i]) : defV);
            const resStr = async (i, defV = '') => { const v = await resArg(i, defV); return v === undefined || v === null ? defV : String(v); };
            const resNum = async (i, defV = 0) => { const v = await resArg(i, defV); const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : defV; };

            const val = estado.valAtual;
            const txt = (typeof val === 'object' && val !== null) ? (() => { try { return JSON.stringify(val); } catch (_) { return String(val); } })() : String(val ?? '');
            let el = (typeof Element !== 'undefined' && val instanceof Element) ? val : (estado.elDomAtual || null);
            const ok = (v, novoEl) => ({ tratado: true, valor: v, elDom: novoEl !== undefined ? novoEl : el });

            /* --- BRIDGE MV3 PRIVILEGIADO (CATEGORIAS 69..82, 84, 86, page_action_rule, multi-aba) --- */
            if (COMANDOS_MV3_BRIDGE.has(fnEn)) {
                const argsEval = [];
                for (let i = 0; i < argsRaw.length; i++) argsEval.push(await resArg(i));
                const rMv3 = await invocarBridgeMv3(fnEn, el || val, argsEval);
                return ok(rMv3);
            }

            /* --- CAT 18, 25, 26: ASYNC FLOW, RETRY, LOOPS, PARALLEL, RACE, TIMEOUT, MUTEX --- */
            if (fnEn === 'sleep') { await dormir(await resNum(0, 500)); return ok(val); }
            if (fnEn === 'human_sleep') {
                const mn = await resNum(0, 800), mx = await resNum(1, 2000);
                const g = (Math.random() + Math.random() + Math.random()) / 3;
                await dormir(Math.round(mn + g * Math.max(0, mx - mn)));
                return ok(val);
            }
            if (fnEn === 'retry') {
                const tent = Math.max(1, Math.trunc(await resNum(0, 3))), esp = Math.max(0, await resNum(1, 500)), ex = argsRaw[2] || '';
                let ultErr = null;
                for (let k = 0; k < tent; k++) {
                    try { const r = await ctxH.avaliarSub(ex, val); if (r !== null && r !== undefined && r !== '') return ok(r); }
                    catch (e) { ultErr = e; }
                    if (k < tent - 1) await dormir(esp);
                }
                if (ultErr) throw ultErr;
                return ok(null);
            }
            if (fnEn === 'repeat_until') {
                const condEx = argsRaw[0] || '', stepEx = argsRaw[1] || '', maxIt = Math.max(1, Math.trunc(await resNum(2, 50)));
                let cur = val;
                for (let k = 0; k < maxIt; k++) {
                    if (await ctxH.avaliarSub(condEx, cur)) return ok(true);
                    cur = await ctxH.avaliarSub(stepEx, cur);
                }
                return ok(false);
            }
            if (fnEn === 'parallel_map') {
                const arr = Array.isArray(val) ? val : [], ex = argsRaw[0] || '', conc = Math.max(1, Math.trunc(await resNum(1, 4)));
                const res = new Array(arr.length); let idx = 0;
                const worker = async () => { while (idx < arr.length) { const i = idx++; res[i] = await ctxH.avaliarSub(ex, arr[i], { item: arr[i], index: i }); } };
                await Promise.all(Array.from({ length: Math.min(conc, arr.length) }, worker));
                return ok(res);
            }
            if (fnEn === 'race_pipe') {
                const r = await Promise.race(argsRaw.map((ex) => ctxH.avaliarSub(ex, val)));
                return ok(r);
            }
            if (fnEn === 'with_timeout') {
                const ms = Math.max(1, await resNum(0, 3000)), ex = argsRaw[1] || '', fb = await resArg(2, null);
                let tm;
                try {
                    const r = await Promise.race([ctxH.avaliarSub(ex, val), new Promise((_, rej) => { tm = setTimeout(() => rej(new Error('TIMEOUT')), ms); })]);
                    clearTimeout(tm); return ok(r);
                } catch (_) { clearTimeout(tm); return ok(fb); }
            }
            if (fnEn === 'mutex_lock') {
                const nm = await resStr(0, 'default'), ex = argsRaw[1] || '';
                const ant = _mutexMap.get(nm) || Promise.resolve();
                let lib; const prox = new Promise((r) => { lib = r; });
                _mutexMap.set(nm, ant.then(() => prox));
                await ant;
                try { return ok(await ctxH.avaliarSub(ex, val)); } finally { lib(); }
            }

            /* --- CAT 19 & 33 & 34 & 35 & 89(scroll_until_found): AÇÕES ATIVAS NO DOM, MOUSE, TECLADO, UPLOAD & WAITS --- */
            if (fnEn === 'click' || fnEn === 'double_click' || fnEn === 'right_click' || fnEn === 'hover' || fnEn === 'focus' || fnEn === 'scroll_into_view' || fnEn === 'clear_input') {
                if (!el) throw new Error(`Elemento DOM nulo para "${fnEn}".`);
                if (fnEn === 'click') el.click();
                else if (fnEn === 'double_click') el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
                else if (fnEn === 'right_click') el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
                else if (fnEn === 'hover') ['pointerover', 'mouseover', 'mouseenter', 'mousemove'].forEach((ev) => el.dispatchEvent(new MouseEvent(ev, { bubbles: true })));
                else if (fnEn === 'focus') el.focus({ preventScroll: true });
                else if (fnEn === 'scroll_into_view') _rolarContidoPipe(el, { block: 'nearest', behavior: 'smooth' });
                else if (fnEn === 'clear_input') { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
                return ok(el, el);
            }
            if (fnEn === 'type_text' || fnEn === 'human_type') {
                if (!el) throw new Error(`Elemento DOM nulo para "${fnEn}".`);
                const texto = await resStr(0, '');
                const delay = fnEn === 'human_type' ? Math.max(15, Math.round(12000 / Math.max(10, await resNum(1, 65)))) : Math.max(0, await resNum(1, 0));
                el.focus({ preventScroll: true });
                if (delay <= 0) {
                    el.value = texto;
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                    el.value = '';
                    for (let i = 0; i < texto.length; i++) {
                        el.dispatchEvent(new KeyboardEvent('keydown', { key: texto[i], bubbles: true }));
                        el.value += texto[i];
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                        el.dispatchEvent(new KeyboardEvent('keyup', { key: texto[i], bubbles: true }));
                        await dormir(Math.round(delay * (0.6 + Math.random() * 0.8)));
                    }
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                }
                return ok(el, el);
            }
            if (fnEn === 'select_option') {
                if (!el || !el.options) throw new Error('Elemento <select> inválido.');
                const alvo = (await resStr(0, '')).toLowerCase();
                for (let i = 0; i < el.options.length; i++) {
                    if (String(el.options[i].value).toLowerCase() === alvo || String(el.options[i].text).trim().toLowerCase() === alvo) {
                        el.selectedIndex = i; el.dispatchEvent(new Event('change', { bubbles: true })); break;
                    }
                }
                return ok(el, el);
            }
            if (fnEn === 'set_checked') {
                if (!el) throw new Error('Elemento checkbox/radio nulo.');
                const st = Boolean(await resArg(0, true));
                if (Boolean(el.checked) !== st) { el.click(); el.checked = st; el.dispatchEvent(new Event('change', { bubbles: true })); }
                return ok(el, el);
            }
            if (fnEn === 'press_key' || fnEn === 'hotkey') {
                const combo = await resStr(0, 'Enter');
                const partes = combo.split('+').map((x) => x.trim());
                const tecla = partes[partes.length - 1] || 'Enter';
                const optsK = { key: tecla, bubbles: true, cancelable: true, ctrlKey: partes.some((p) => /^ctrl$/i.test(p)), altKey: partes.some((p) => /^alt$/i.test(p)), shiftKey: partes.some((p) => /^shift$/i.test(p)), metaKey: partes.some((p) => /^(meta|cmd)$/i.test(p)) };
                const alvoK = el || (typeof document !== 'undefined' ? (document.activeElement || document.body) : null);
                if (alvoK) { alvoK.dispatchEvent(new KeyboardEvent('keydown', optsK)); alvoK.dispatchEvent(new KeyboardEvent('keyup', optsK)); }
                return ok(fnEn === 'hotkey' ? true : el, el);
            }
            if (fnEn === 'drag_to') {
                const selDst = await resStr(0, '');
                const dst = (typeof document !== 'undefined' && selDst) ? document.querySelector(selDst) : null;
                if (el && dst) {
                    const dt = typeof DataTransfer !== 'undefined' ? new DataTransfer() : undefined;
                    el.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
                    dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
                    dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
                    el.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
                }
                return ok(el, el);
            }
            if (fnEn === 'paste_html') {
                if (!el) throw new Error('Editor destino nulo em paste_html.');
                const h = await resStr(0, '');
                el.focus({ preventScroll: true });
                if (el.isContentEditable) {
                    /* ADR-234 (ROOT-00 MV3): Sanitização DOM nativa via DOMParser + DocumentFragment (zero innerHTML) */
                    const docAlvo = el.ownerDocument || (typeof document !== 'undefined' ? document : null);
                    if (typeof DOMParser === 'function' && docAlvo) {
                        const parsedH = new DOMParser().parseFromString(String(h || ''), 'text/html');
                        const TAGS_PROIB = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'STYLE', 'META', 'BASE', 'FORM']);
                        const limparNo = (no) => {
                            if (!no) return null;
                            if (no.nodeType === 3) return docAlvo.createTextNode(no.nodeValue || '');
                            if (no.nodeType !== 1) return null;
                            const tag = String(no.tagName || '').toUpperCase();
                            if (TAGS_PROIB.has(tag)) return null;
                            const novo = docAlvo.createElement(tag.toLowerCase());
                            for (let ai = 0; ai < (no.attributes ? no.attributes.length : 0); ai++) {
                                const at = no.attributes[ai];
                                const nmA = String(at.name || '').toLowerCase(), valA = String(at.value || '').trim();
                                if (nmA.startsWith('on') || nmA === 'srcdoc') continue;
                                if ((nmA === 'href' || nmA === 'src' || nmA === 'xlink:href' || nmA === 'action') && /^(?:javascript|vbscript|data\s*:\s*text\/html)/i.test(valA)) continue;
                                try { novo.setAttribute(nmA, at.value); } catch (_) { }
                            }
                            for (let ci = 0; ci < no.childNodes.length; ci++) {
                                const fnC = limparNo(no.childNodes[ci]);
                                if (fnC) novo.appendChild(fnC);
                            }
                            return novo;
                        };
                        const frag = docAlvo.createDocumentFragment();
                        const corpoH = parsedH && parsedH.body;
                        if (corpoH) {
                            for (let bi = 0; bi < corpoH.childNodes.length; bi++) {
                                const nSafe = limparNo(corpoH.childNodes[bi]);
                                if (nSafe) frag.appendChild(nSafe);
                            }
                        }
                        if (typeof el.replaceChildren === 'function') el.replaceChildren(frag);
                        else { el.textContent = ''; el.appendChild(frag); }
                    } else {
                        el.textContent = String(h || '');
                    }
                } else {
                    el.value = h;
                }
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
                return ok(el, el);
            }
            if (fnEn === 'scroll_page') {
                const dir = (await resStr(0, 'down')).toLowerCase(), px = await resNum(1, 600);
                if (typeof window !== 'undefined') {
                    if (dir === 'bottom') window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
                    else if (dir === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
                    else window.scrollBy({ top: dir === 'up' ? -px : px, behavior: 'smooth' });
                }
                return ok(true);
            }
            if (fnEn === 'attach_file') {
                if (!el) throw new Error('Input file nulo em attach_file.');
                const nome = await resStr(0, 'arquivo.pdf'), dados = await resArg(1, ''), mime = await resStr(2, 'application/pdf');
                let blob;
                if (dados instanceof Blob) blob = dados;
                else {
                    const b64 = String(dados || '').includes(',') ? String(dados).split(',')[1] : String(dados || '');
                    blob = new Blob([_base64ParaBytes(b64)], { type: mime });
                }
                const dt = new DataTransfer();
                dt.items.add(new File([blob], nome, { type: mime }));
                el.files = dt.files;
                el.dispatchEvent(new Event('change', { bubbles: true }));
                return ok(el, el);
            }
            if (fnEn === 'fetch_blob_base64') {
                const r = await fetch(txt, { credentials: 'include' });
                return ok(_bytesParaBase64(await r.arrayBuffer()));
            }
            /* ADR-239: Extração segura (alvo, timeout) sem confundir argumento de busca com timeout quando txt está vazio */
            const resAlvoETo = async (defTo = 10000) => {
                const txtStr = (typeof val === 'string') ? val : '';
                const pipeComTo = Boolean(txtStr && argsRaw.length === 1);
                const alvoRes = pipeComTo ? txtStr : ((argsRaw.length >= 1 ? await resStr(0, '') : '') || txtStr);
                const toRes = argsRaw.length >= 2 ? await resNum(1, defTo) : (pipeComTo ? await resNum(0, defTo) : defTo);
                return { alvo: alvoRes, to: Math.max(0, toRes) };
            };

            /* ADR-239: Bloco _ehExt() promovido ANTES de wait_* (antes era código morto inalcançável no Offscreen!) */
            const _ehExt = () => (typeof location !== 'undefined' && String(location.protocol || '').toLowerCase() === 'chrome-extension:');
            const _witPipe = (fn, a = []) => (ctxH && ctxH.ponteWit && typeof ctxH.ponteWit.invocarWit === 'function') ? ctxH.ponteWit.invocarWit(fn, a, { signal: ctxH.signal }) : Promise.resolve(null);
            if (_ehExt() && ctxH && ctxH.ponteWit && typeof ctxH.ponteWit.invocarWit === 'function') {
                if (fnEn === 'current_url') return ok(String((await _witPipe('tab.url', [])) || ''));
                if (fnEn === 'page_title') return ok(String((await _witPipe('tab.title', [])) || ''));
                if (fnEn === 'navigate') return ok(Boolean(await _witPipe('web.navigate', [txt])));
                if (fnEn === 'reload_page') return ok(Boolean(await _witPipe('tab.reload', [])));
                if (fnEn === 'copy_clipboard') { await _witPipe('clipboard.set', [txt]); return ok(val); }
                if (fnEn === 'read_clipboard') return ok(String((await _witPipe('clipboard.get', [])) || ''));
                if (fnEn === 'wait_selector') { const { alvo: sW, to: tW } = await resAlvoETo(10000); return ok(Boolean(await _witPipe('web.wait', [sW, tW]))); }
                if (fnEn === 'wait_hidden') { const { alvo: sH, to: tH } = await resAlvoETo(10000); return ok(Boolean(await _witPipe('web.waitGone', [sH, tH]))); }
                if (fnEn === 'wait_text') { const { alvo: sT, to: tT } = await resAlvoETo(10000); return ok(Boolean(await _witPipe('web.waitContent', [sT, '', tT]))); }
                if (fnEn === 'wait_url_change') { const rU = await _witPipe('tab.waitChanged', ['', 'url', await resNum(0, 10000)]); return ok((rU && rU.url) || ''); }
                if (fnEn === 'wait_dom_stable') return ok(Boolean(await _witPipe('sync.domStable', [await resNum(0, 450), await resNum(1, 10000)])));
                if (fnEn === 'wait_network_idle') return ok(Boolean(await _witPipe('sync.netIdle', [await resNum(0, 450), await resNum(1, 10000)])));
                if (fnEn === 'deep_query' || fnEn === 'by_text' || fnEn === 'by_role' || fnEn === 'smart_locate' || fnEn === 'heal_selector') return ok(await _witPipe('web.locate', [await resStr(0, '') || txt]));
                if (fnEn === 'deep_query_all') return ok((await _witPipe('web.readAll', [await resStr(0, '') || txt])) || []);
                if (fnEn === 'get_cookie') return ok(await invocarBridgeMv3('chrome_get_cookie', await resStr(0, '') || txt, []));
                if (fnEn === 'set_cookie') return ok(await invocarBridgeMv3('chrome_set_cookie', await resStr(0, ''), [await resStr(1, ''), await resNum(2, 0)]));
            }

            if (fnEn === 'wait_selector' || fnEn === 'wait_hidden' || fnEn === 'wait_text' || fnEn === 'wait_url_change' || fnEn === 'wait_condition' || fnEn === 'wait_dom_stable' || fnEn === 'wait_network_idle') {
                if (fnEn === 'wait_selector') {
                    const { alvo: sel, to } = await resAlvoETo(10000);
                    const tFim = Date.now() + to;
                    while (Date.now() < tFim) { const a = coletarProfundo(sel, true); if (a) return ok(a, a); await dormir(150); }
                    throw new Error(`Timeout aguardando seletor: ${sel}`);
                }
                if (fnEn === 'wait_hidden') {
                    const { alvo: sel, to } = await resAlvoETo(10000);
                    const tFim = Date.now() + to;
                    while (Date.now() < tFim) { const a = coletarProfundo(sel, true); if (!a || !ehVisivelEl(a)) return ok(true); await dormir(150); }
                    return ok(false);
                }
                if (fnEn === 'wait_text') {
                    const { alvo, to } = await resAlvoETo(10000);
                    const tFim = Date.now() + to;
                    while (Date.now() < tFim) { const corpo = el ? (el.innerText || el.textContent) : (document.body ? (document.body.innerText || document.body.textContent) : ''); if (String(corpo || '').includes(alvo)) return ok(true); await dormir(150); }
                    return ok(false);
                }
                if (fnEn === 'wait_url_change') {
                    const to = await resNum(0, 10000), tFim = Date.now() + to;
                    const url0 = typeof location !== 'undefined' ? location.href : '';
                    while (Date.now() < tFim) { if (typeof location !== 'undefined' && location.href !== url0) return ok(location.href); await dormir(150); }
                    return ok(url0);
                }
                if (fnEn === 'wait_condition') {
                    const pred = argsRaw[0] || '', to = await resNum(1, 10000), tFim = Date.now() + to;
                    while (Date.now() < tFim) { if (await ctxH.avaliarSub(pred, val)) return ok(true); await dormir(200); }
                    return ok(false);
                }
                const quiet = await resNum(0, 450), to = await resNum(1, 10000), tFim = Date.now() + to;
                let ultMut = Date.now();
                let obs = null;
                if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
                    obs = new MutationObserver(() => { ultMut = Date.now(); });
                    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
                }
                try { while (Date.now() < tFim) { if (Date.now() - ultMut >= quiet) return ok(true); await dormir(100); } return ok(true); }
                finally { if (obs) obs.disconnect(); }
            }
            if (fnEn === 'scroll_until_found') {
                const { alvo, to: maxRRaw } = await resAlvoETo(15);
                const maxR = Math.max(1, Math.trunc(maxRRaw || 15));
                for (let k = 0; k < maxR; k++) {
                    const a = (alvo.startsWith('.') || alvo.startsWith('#') || alvo.includes('[')) ? coletarProfundo(alvo, true) : Array.from(document.querySelectorAll('*')).find((x) => ehVisivelEl(x) && x.children.length === 0 && String(x.textContent || '').includes(alvo));
                    if (a) { _rolarContidoPipe(a, { block: 'nearest', behavior: 'instant' }); return ok(a, a); }
                    if (typeof window !== 'undefined') window.scrollBy(0, 600);
                    await dormir(350);
                }
                return ok(null, null);
            }

            /* --- CAT 20, 21, 22, 36, 62: NAVEGADOR, REDE, STORAGE, DOWNLOAD, COOKIES, CSS & BROADCAST --- */
            if (fnEn === 'current_url') return ok(typeof location !== 'undefined' ? location.href : '');
            if (fnEn === 'page_title') return ok(typeof document !== 'undefined' ? document.title : '');
            if (fnEn === 'navigate') { if (typeof location !== 'undefined' && txt) location.href = txt; return ok(true); }
            if (fnEn === 'open_tab') { return ok(await invocarBridgeMv3('tab_create', txt, [await resArg(0, true)])); }
            if (fnEn === 'reload_page') { if (typeof location !== 'undefined') location.reload(); return ok(true); }
            if (fnEn === 'copy_clipboard') {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    await new Promise((r) => ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'COPIAR_CLIPBOARD_OFFSCREEN', texto: txt, html: '' }, () => { if (chrome.runtime) void chrome.runtime.lastError; r(); }));
                }
                return ok(val);
            }
            if (fnEn === 'read_clipboard') {
                if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) return ok(await navigator.clipboard.readText());
                return ok('');
            }
            if (fnEn === 'http_get' || fnEn === 'http_post' || fnEn === 'ping_url') {
                if (fnEn === 'ping_url') {
                    const t0 = Date.now();
                    const r = await fetch(txt, { method: 'HEAD' });
                    return ok({ ok: r.ok, status: r.status, latency_ms: Date.now() - t0 });
                }
                const url = fnEn === 'http_post' ? await resStr(0, '') : txt;
                const hdrs = await resArg(fnEn === 'http_post' ? 1 : 0, {}) || {};
                const r = await fetch(url, fnEn === 'http_post'
                    ? { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, hdrs), body: typeof val === 'string' ? val : JSON.stringify(val) }
                    : { method: 'GET', headers: hdrs });
                const ct = r.headers.get('content-type') || '';
                return ok(ct.includes('json') ? await r.json() : await r.text());
            }
            if (fnEn === 'storage_set' || fnEn === 'storage_get' || fnEn === 'storage_remove') {
                const k = await resStr(0, '') || txt;
                const escopo = (await resStr(fnEn === 'storage_get' ? 2 : 1, 'local')).toLowerCase();
                if (escopo === 'extension' && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    if (fnEn === 'storage_set') { await chrome.storage.local.set({ [k]: val }); return ok(val); }
                    if (fnEn === 'storage_get') { const d = await chrome.storage.local.get(k); return ok(d[k] !== undefined ? d[k] : await resArg(1, null)); }
                    await chrome.storage.local.remove(k); return ok(true);
                }
                const stObj = escopo === 'session' ? (typeof sessionStorage !== 'undefined' ? sessionStorage : null) : (typeof localStorage !== 'undefined' ? localStorage : null);
                if (!stObj) return ok(fnEn === 'storage_get' ? await resArg(1, null) : false);
                if (fnEn === 'storage_set') { stObj.setItem(k, JSON.stringify(val)); return ok(val); }
                if (fnEn === 'storage_get') { const r = stObj.getItem(k); if (r === null) return ok(await resArg(1, null)); try { return ok(JSON.parse(r)); } catch (_) { return ok(r); } }
                stObj.removeItem(k); return ok(true);
            }
            if (fnEn === 'cache_memo') {
                const k = await resStr(0, 'cache'), ttl = Math.max(1, await resNum(1, 300)) * 1000;
                const hit = _cacheTempMap.get(k);
                if (hit && hit.exp > Date.now() && (val === undefined || val === '')) return ok(hit.v);
                _cacheTempMap.set(k, { v: val, exp: Date.now() + ttl });
                return ok(val);
            }
            if (fnEn === 'download_file') {
                if (typeof document === 'undefined') return ok(false);
                const fn = await resStr(0, 'export.txt'), mime = await resStr(1, fn.endsWith('.json') ? 'application/json' : (fn.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'));
                const blob = val instanceof Blob ? val : new Blob([typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val ?? '')], { type: mime });
                const u = URL.createObjectURL(blob), a = document.createElement('a');
                /* R3-01: Monta link de download na raiz HTML */
                a.href = u; a.download = fn; (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(u), 2000);
                return ok(true);
            }
            if (fnEn === 'get_cookie') {
                if (typeof document === 'undefined') return ok('');
                const nm = await resStr(0, '') || txt;
                /* R3-01: Protege decodeURIComponent contra cookies com '%' literal (evita URIError) */
                const mapC = {};
                document.cookie.split(';').forEach((pC) => {
                    const ix = pC.indexOf('=');
                    if (ix > 0) {
                        const brutoC = pC.slice(ix + 1).trim();
                        let decC = brutoC;
                        try { decC = decodeURIComponent(brutoC); } catch (_) { decC = brutoC; }
                        mapC[pC.slice(0, ix).trim()] = decC;
                    }
                });
                return ok(nm ? (mapC[nm] || '') : mapC);
            }
            if (fnEn === 'set_cookie') {
                if (typeof document === 'undefined') return ok(false);
                const nm = await resStr(0, ''), v = await resStr(1, ''), dias = await resNum(2, 0);
                const exp = dias > 0 ? `; expires=${new Date(Date.now() + dias * 86400000).toUTCString()}` : '';
                document.cookie = `${nm}=${encodeURIComponent(v)}${exp}; path=/`;
                return ok(true);
            }
            if (fnEn === 'inject_css') {
                if (typeof document === 'undefined') return ok(false);
                const st = document.createElement('style'); st.textContent = await resStr(0, '') || txt; (document.head || document.documentElement).appendChild(st);
                return ok(true);
            }
            if (fnEn === 'broadcast_msg') {
                if (typeof BroadcastChannel !== 'undefined') {
                    let bc = null;
                    try {
                        bc = new BroadcastChannel(await resStr(0, 'jusgov_pipe'));
                        bc.postMessage(await resArg(1, val));
                    } catch (_) { return ok(false); } finally {
                        try { if (bc) bc.close(); } catch (_) { }
                    }
                }
                return ok(true);
            }

            /* --- CAT 27, 28, 32, 37, 39, 40: OBSERVADORES, UI HUMANA, SHADOW/FRAMES, SMART AGENTS & AUTO-CURA --- */
            if (fnEn === 'dispatch_event') {
                if (el) el.dispatchEvent(new Event(await resStr(0, 'change'), { bubbles: Boolean(await resArg(1, true)) }));
                return ok(el, el);
            }
            if (fnEn === 'watch_dom') {
                const sel = await resStr(0, ''), ex = argsRaw[1] || '', once = Boolean(await resArg(2, true));
                const idO = 'obs_' + (_obsSeq++);
                if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
                    const obs = new MutationObserver(() => {
                        const a = coletarProfundo(sel, true);
                        if (a) { if (once) obs.disconnect(); ctxH.avaliarSub(ex, a).catch(() => { }); }
                    });
                    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
                }
                return ok(idO);
            }
            if (fnEn === 'debounce_pipe') {
                const ms = Math.max(0, await resNum(0, 300)), ex = argsRaw[1] || '';
                const chD = ex;
                if (_debounceMap.has(chD)) clearTimeout(_debounceMap.get(chD));
                await new Promise((r) => { _debounceMap.set(chD, setTimeout(r, ms)); });
                return ok(await ctxH.avaliarSub(ex, val));
            }
            if (fnEn === 'toast') {
                const msg = await resStr(0, '') || txt, tipo = String(await resStr(1, 'info')).toLowerCase();
                const dur = Math.max(500, await resNum(2, (tipo === 'error' || tipo === 'erro') ? 8000 : 4500));
                const cores = { info: '#3b82f6', success: '#10b981', ok: '#10b981', warn: '#f59e0b', alerta: '#f59e0b', error: '#ef4444', erro: '#ef4444' };
                const ic = (tipo === 'error' || tipo === 'erro' || tipo === 'warn' || tipo === 'alerta') ? '⚠ ' : ((tipo === 'success' || tipo === 'ok') ? '✓ ' : '');
                const msgUx = /^[✓✅⚠ℹ]/.test(msg) ? msg : (ic + msg);
                const corBorda = cores[tipo] || cores.info;
                const UiTelaPipe = (typeof window !== 'undefined' && window.JusGovLibUiTela) || (root && root.JusGovLibUiTela) || null;
                if (typeof UiTelaPipe === 'function') {
                    await new UiTelaPipe({ idHostPadrao: 'jusgov-pipe-toast' }).exibirNaTela({ idHost: 'jusgov-pipe-toast', mensagem: msgUx, corBorda, duracaoMs: dur, posicao: 'topo_centro' }).catch(() => { });
                    return ok(val);
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'EXIBIR_MENSAGEM_NA_TELA', payload: { idHost: 'jusgov-pipe-toast', mensagem: msgUx, corBorda, duracaoMs: dur, posicao: 'topo_centro' } }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        return ok(val);
                    } catch (_) { }
                }
                const raizToastPipe = (typeof document !== 'undefined') ? (document.documentElement || document.body) : null;
                if (raizToastPipe) {
                    const dv = document.createElement('div');
                    dv.textContent = msgUx;
                    dv.style.cssText = `position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:8px 16px;border-radius:8px;color:#f8fafc;background:#1e293b;border:1.5px solid ${corBorda};font:700 12px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.36);cursor:pointer;`;
                    dv.addEventListener('click', () => dv.remove(), { once: true });
                    /* AUD-24: Injecao obrigatoria na raiz HTML */
                    raizToastPipe.appendChild(dv);
                    setTimeout(() => { if (dv.parentNode) dv.remove(); }, dur);
                }
                return ok(val);
            }
            if (fnEn === 'prompt_input') {
                const r = typeof window !== 'undefined' && typeof window.prompt === 'function' ? window.prompt(await resStr(0, 'Informe o valor:'), await resStr(1, txt)) : txt;
                return ok(r !== null ? r : '');
            }
            if (fnEn === 'confirm_step') {
                const r = typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(await resStr(0, 'Confirma continuar?')) : true;
                if (!r) throw new Error('Execução cancelada pelo usuário.');
                return ok(true);
            }
            if (fnEn === 'highlight') {
                const cor = await resStr(0, '#ffeb3b'), dur = Math.max(200, await resNum(1, 2000));
                if (el && el.style) {
                    const ant = el.style.outline;
                    el.style.outline = `3px solid ${cor}`;
                    setTimeout(() => { try { el.style.outline = ant; } catch (_) { } }, dur);
                }
                return ok(el, el);
            }
            if (fnEn === 'deep_query') { const a = coletarProfundo(await resStr(0, '') || txt, true); return ok(a, a); }
            if (fnEn === 'deep_query_all') return ok(coletarProfundo(await resStr(0, '') || txt, false));
            if (fnEn === 'shadow_root') return ok(el && el.shadowRoot ? el.shadowRoot : null, el && el.shadowRoot ? el.shadowRoot : null);
            if (fnEn === 'by_text' || fnEn === 'by_role') {
                if (typeof document === 'undefined') return ok(null, null);
                if (fnEn === 'by_text') {
                    const alvo = (await resStr(0, '') || txt).trim().toLowerCase(), exato = Boolean(await resArg(1, false));
                    const a = Array.from(document.querySelectorAll('a,button,span,div,label,td,li')).find((x) => ehVisivelEl(x) && (exato ? String(x.innerText || '').trim().toLowerCase() === alvo : String(x.innerText || '').trim().toLowerCase().includes(alvo))) || null;
                    return ok(a, a);
                }
                const papel = (await resStr(0, 'button')).toLowerCase(), nome = (await resStr(1, '')).toLowerCase();
                const selMap = { button: 'button,[role="button"],input[type="submit"],input[type="button"]', link: 'a,[role="link"]', textbox: 'input:not([type="checkbox"]):not([type="radio"]),textarea,[role="textbox"]', checkbox: 'input[type="checkbox"],[role="checkbox"]', tab: '[role="tab"]' };
                const a = Array.from(document.querySelectorAll(selMap[papel] || `[role="${papel}"]`)).find((x) => ehVisivelEl(x) && (!nome || String(x.innerText || x.getAttribute('aria-label') || x.value || '').toLowerCase().includes(nome))) || null;
                return ok(a, a);
            }
            if (fnEn === 'in_frame') {
                const selF = argsRaw.length >= 2 ? await resStr(0, '') : txt, ex = argsRaw.length >= 2 ? argsRaw[1] : argsRaw[0];
                const ifr = typeof document !== 'undefined' ? document.querySelector(selF) : null;
                const docIf = ifr && (ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document));
                if (!docIf) throw new Error('Iframe inacessível (Cross-Origin: use exec_in_frame_id).');
                return ok(await ctxH.avaliarSub(ex, docIf.body));
            }
            if (fnEn === 'smart_find_element') {
                const lbl = await resStr(0, '') || txt;
                return ok(await ctxH.avaliarSub(`find_by_label(${JSON.stringify(lbl)})`, lbl));
            }
            if (fnEn === 'auto_extract_form') {
                const raiz = el || (typeof document !== 'undefined' ? document : null);
                const outF = {};
                if (raiz) Array.from(raiz.querySelectorAll('input,select,textarea')).forEach((inp) => {
                    const k = inp.name || inp.id || inp.getAttribute('aria-label') || inp.placeholder;
                    if (k) outF[k] = inp.type === 'checkbox' ? Boolean(inp.checked) : inp.value;
                });
                return ok(outF);
            }
            if (fnEn === 'auto_fill_form') {
                const dados = (val && typeof val === 'object') ? val : (await resArg(0, {}) || {});
                for (const [k, v] of Object.entries(dados)) {
                    const inp = document.querySelector(`[name="${k}"],#${CSS.escape(k)}`) || (await ctxH.avaliarSub(`find_by_label(${JSON.stringify(k)})`, k));
                    if (inp && typeof inp === 'object' && 'value' in inp) { inp.value = String(v ?? ''); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
                }
                return ok(true);
            }
            if (fnEn === 'read_neighbor_value') {
                const lbl = await resStr(0, '') || txt, dir = (await resStr(1, 'auto')).toLowerCase();
                const rDir = dir === 'below' ? await ctxH.avaliarSub(`find_below(${JSON.stringify(lbl)}, "*")`, lbl) : await ctxH.avaliarSub(`find_right_of(${JSON.stringify(lbl)}, "*")`, lbl);
                return ok(rDir && rDir.innerText ? rDir.innerText.trim() : String(rDir || ''));
            }
            if (fnEn === 'smart_table_extract') {
                if (el && el.tagName === 'TABLE') return ok(await ctxH.avaliarSub('table_to_json', el));
                const raiz = el || (typeof document !== 'undefined' ? document.body : null);
                const rows = raiz ? Array.from(raiz.querySelectorAll('[role="row"],tr')) : [];
                return ok(rows.map((r) => Array.from(r.children).map((c) => String(c.innerText || '').trim())));
            }
            if (fnEn === 'auto_paginate') {
                const selProx = await resStr(0, ''), exItem = argsRaw[1] || '', maxPg = Math.max(1, Math.trunc(await resNum(2, 20)));
                const tudo = [];
                for (let pN = 0; pN < maxPg; pN++) {
                    const col = await ctxH.avaliarSub(exItem, val);
                    if (Array.isArray(col)) tudo.push(...col); else if (col !== undefined) tudo.push(col);
                    const btnP = coletarProfundo(selProx, true);
                    if (!btnP || btnP.disabled || !ehVisivelEl(btnP)) break;
                    btnP.click(); await dormir(800);
                }
                return ok(tudo);
            }
            if (fnEn === 'detect_captcha_or_block') {
                if (typeof document === 'undefined') return ok('ok');
                const h = document.body ? document.body.innerText.toLowerCase() : '';
                if (document.querySelector('iframe[src*="recaptcha"],iframe[src*="hcaptcha"]')) return ok('captcha');
                if (/sess[aã]o expirada|session expired|fa[çc]a login/i.test(h)) return ok('expired');
                if (/403 forbidden|503 service unavailable|acesso negado/i.test(h)) return ok('error');
                return ok('ok');
            }
            if (fnEn === 'smart_locate' || fnEn === 'heal_selector') {
                const cfg = (val && typeof val === 'object') ? val : { fallback_css: txt, text: await resStr(0, '') };
                if (cfg.fallback_css) { const d = coletarProfundo(cfg.fallback_css, true); if (d) return ok(d, d); }
                if (cfg.role && cfg.text) return ok(await ctxH.avaliarSub(`by_role(${JSON.stringify(cfg.role)}, ${JSON.stringify(cfg.text)})`, val));
                if (cfg.text) return ok(await ctxH.avaliarSub(`by_text(${JSON.stringify(cfg.text)})`, val));
                return ok(null, null);
            }
            if (fnEn === 'anchor_near') {
                const ancTxt = txt, selAlvo = await resStr(0, 'button'), maxPx = await resNum(1, 300);
                const anc = Array.from(document.querySelectorAll('*')).find((x) => ehVisivelEl(x) && x.children.length === 0 && String(x.textContent || '').includes(ancTxt));
                if (!anc) return ok(null, null);
                const rA = anc.getBoundingClientRect();
                let best = null, bestD = maxPx + 1;
                Array.from(document.querySelectorAll(selAlvo)).filter(ehVisivelEl).forEach((c) => {
                    const rC = c.getBoundingClientRect();
                    const d = Math.hypot((rC.left + rC.width / 2) - (rA.left + rA.width / 2), (rC.top + rC.height / 2) - (rA.top + rA.height / 2));
                    if (d < bestD) { bestD = d; best = c; }
                });
                return ok(best, best);
            }
            if (fnEn === 'find_clickable_with') {
                const kws = Array.isArray(val) ? val : [await resStr(0, '')];
                const lowK = kws.map((x) => String(x).toLowerCase());
                const a = Array.from(document.querySelectorAll('button,a,[role="button"],input[type="submit"]')).find((x) => ehVisivelEl(x) && lowK.some((k) => String(x.innerText || x.value || '').toLowerCase().includes(k))) || null;
                return ok(a, a);
            }
            if (fnEn === 'dismiss_overlays') {
                let fechados = 0;
                if (typeof document !== 'undefined') {
                    document.querySelectorAll('[aria-label*="fechar" i],[aria-label*="close" i],.modal .close,.cookie-accept,button.close').forEach((b) => { if (ehVisivelEl(b)) { b.click(); fechados++; } });
                }
                return ok(fechados);
            }
            if (fnEn === 'distill_page_map') {
                _mapaDestiladoRefs.clear();
                const soInt = Boolean(await resArg(0, true));
                const sel = soInt ? 'a,button,input,select,textarea,[role="button"],[role="tab"]' : 'h1,h2,h3,a,button,input,select,textarea,td,th';
                const itens = []; let seq = 1;
                if (typeof document !== 'undefined') {
                    Array.from(document.querySelectorAll(sel)).filter(ehVisivelEl).slice(0, 200).forEach((x) => {
                        const id = seq++; _mapaDestiladoRefs.set(id, x);
                        itens.push({ id, role: x.getAttribute('role') || x.tagName.toLowerCase(), label: String(x.innerText || x.getAttribute('aria-label') || x.placeholder || x.name || '').trim().slice(0, 80) });
                    });
                }
                return ok(itens);
            }
            if (fnEn === 'act_on_map_id') {
                const idM = await resNum(0, 0), acM = (await resStr(1, 'click')).toLowerCase(), vM = await resStr(2, '');
                const ref = _mapaDestiladoRefs.get(idM);
                if (!ref) throw new Error('ID não encontrado no mapa destilado: ' + idM);
                if (acM === 'click') ref.click();
                else if (acM === 'type') { ref.focus({ preventScroll: true }); ref.value = vM; ref.dispatchEvent(new Event('input', { bubbles: true })); ref.dispatchEvent(new Event('change', { bubbles: true })); }
                else if (acM === 'select') await ctxH.avaliarSub(`select_option(${JSON.stringify(vM)})`, ref);
                return ok(ref, ref);
            }
            if (fnEn === 'extract_main_article') {
                if (typeof document === 'undefined') return ok('');
                const cand = document.querySelector('main,article,[role="main"]') || document.body;
                return ok(cand ? String(cand.innerText || '').trim() : '');
            }
            if (fnEn === 'detect_page_intent') {
                if (typeof document === 'undefined') return ok('document_view');
                if (document.querySelector('input[type="password"]')) return ok('login');
                if (document.querySelectorAll('table tr').length > 5) return ok('results_table');
                if (document.querySelector('form input[type="search"],form input[name*="busca" i],form input[name*="pesquisa" i]')) return ok('search_form');
                return ok('document_view');
            }
            if (fnEn === 'read_region') {
                const x = await resNum(0, 0), y = await resNum(1, 0), w = await resNum(2, 1200), h = await resNum(3, 800);
                const txs = [];
                if (typeof document !== 'undefined') {
                    Array.from(document.querySelectorAll('*')).filter((n) => ehVisivelEl(n) && n.children.length === 0).forEach((n) => {
                        const r = n.getBoundingClientRect();
                        if (r.left >= x && r.top >= y && r.right <= x + w && r.bottom <= y + h && n.textContent.trim()) txs.push(n.textContent.trim());
                    });
                }
                return ok(txs.join(' '));
            }

            /* --- CAT 42, 43, 44, 53, 57: MEMÓRIA SEMÂNTICA, CADÊNCIA, INDEXEDDB, AUDITORIA & CHECKPOINTS --- */
            if (fnEn === 'rate_limit') {
                const mx = Math.max(1, await resNum(0, 2)), seg = Math.max(0.1, await resNum(1, 1)) * 1000;
                const ch = `${mx}:${seg}`;
                const arr = (_rateLimitMap.get(ch) || []).filter((t) => Date.now() - t < seg);
                if (arr.length >= mx) await dormir(seg - (Date.now() - arr[0]) + 10);
                arr.push(Date.now()); _rateLimitMap.set(ch, arr);
                return ok(val);
            }
            if (fnEn === 'circuit_breaker') {
                const nm = await resStr(0, 'cb'), maxF = Math.max(1, await resNum(1, 3)), cool = Math.max(1, await resNum(2, 60)) * 1000;
                const st = _circuitMap.get(nm) || { falhas: 0, abertoAte: 0 };
                if (st.abertoAte > Date.now()) throw new Error(`Circuit breaker "${nm}" aberto até ${new Date(st.abertoAte).toISOString()}`);
                _circuitMap.set(nm, st);
                return ok(val);
            }
            if (fnEn === 'db_put' || fnEn === 'db_get' || fnEn === 'db_query' || fnEn === 'db_delete' || fnEn === 'db_clear') {
                const tb = await resStr(0, 'padrao');
                if (fnEn === 'db_put') {
                    const kp = await resStr(1, 'id'), itens = Array.isArray(val) ? val : [val];
                    for (const it of itens) {
                        const pk = `${tb}::${(it && it[kp]) || Date.now() + Math.random()}`;
                        await idbOp('dados', 'readwrite', (st) => st.put(Object.assign({}, it, { __pk: pk, __tb: tb })));
                    }
                    return ok(true);
                }
                if (fnEn === 'db_get') {
                    const idV = await resStr(1, '') || txt;
                    const hit = await idbOp('dados', 'readonly', (st) => st.get(`${tb}::${idV}`));
                    return ok(hit || null);
                }
                if (fnEn === 'db_query') {
                    const todos = (await idbGetAll('dados')).filter((r) => r.__tb === tb);
                    const filt = argsRaw[1] || '';
                    if (!filt) return ok(todos);
                    const outQ = [];
                    for (const r of todos) if (await ctxH.avaliarSub(filt, r)) outQ.push(r);
                    return ok(outQ);
                }
                if (fnEn === 'db_delete') { const idV = await resStr(1, '') || txt; await idbOp('dados', 'readwrite', (st) => st.delete(`${tb}::${idV}`)); return ok(true); }
                const todosC = (await idbGetAll('dados')).filter((r) => r.__tb === tb);
                for (const r of todosC) await idbOp('dados', 'readwrite', (st) => st.delete(r.__pk));
                return ok(true);
            }
            if (fnEn === 'semantic_remember' || fnEn === 'semantic_recall' || fnEn === 'is_already_processed' || fnEn === 'mark_processed') {
                const col = await resStr(0, 'default');
                if (fnEn === 'semantic_remember') {
                    const meta = await resArg(1, '');
                    /* ENG-00.1 / NAT-03: Substitui Math.random() por UID criptografico nativo (crypto.randomUUID) */
                    const pkMem = (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.gerarUidNativo === 'function')
                        ? `${col}::${JusGovBaseModulo.gerarUidNativo('mem')}`
                        : `${col}::${(typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') ? crypto.randomUUID() : Date.now()}`;
                    await idbOp('memoria', 'readwrite', (st) => st.put({ __pk: pkMem, col, text: txt, meta, ts: Date.now() }));
                    return ok(true);
                }
                if (fnEn === 'semantic_recall') {
                    const topK = Math.max(1, Math.trunc(await resNum(1, 3)));
                    const wsQ = new Set((txt.toLowerCase().match(/[a-zà-ÿ0-9]{3,}/g) || []));
                    const todos = (await idbGetAll('memoria')).filter((m) => m.col === col);
                    const ranq = todos.map((m) => {
                        const wsM = new Set((String(m.text || '').toLowerCase().match(/[a-zà-ÿ0-9]{3,}/g) || []));
                        let inter = 0; wsQ.forEach((w) => { if (wsM.has(w)) inter++; });
                        const score = (wsQ.size + wsM.size) ? Number(((2 * inter) / (wsQ.size + wsM.size)).toFixed(4)) : 0;
                        return { text: m.text, meta: m.meta, score };
                    }).sort((a, b) => b.score - a.score).slice(0, topK);
                    return ok(ranq);
                }
                if (fnEn === 'is_already_processed') {
                    const hit = await idbOp('processados', 'readonly', (st) => st.get(`${col}::${txt}`));
                    return ok(Boolean(hit));
                }
                await idbOp('processados', 'readwrite', (st) => st.put({ __pk: `${col}::${txt}`, id: txt, col, ts: Date.now() }));
                return ok(val);
            }
            if (fnEn === 'audit_log' || fnEn === 'checkpoint_save' || fnEn === 'checkpoint_resume') {
                if (fnEn === 'audit_log') {
                    const acaoA = await resStr(0, 'EVENTO'), detA = await resArg(1, {});
                    const ts = new Date().toISOString();
                    const hash = await shaHex('SHA-256', `${_ultimoHashAuditoria}|${ts}|${acaoA}|${txt}`);
                    _ultimoHashAuditoria = hash;
                    await idbOp('auditoria', 'readwrite', (st) => st.put({ __pk: `${ts}_${hash.slice(0, 8)}`, ts, acao: acaoA, valor: val, detalhes: detA, url: typeof location !== 'undefined' ? location.href : '', hash }));
                    return ok(val);
                }
                if (fnEn === 'checkpoint_save') {
                    const fid = await resStr(0, 'fluxo'), etapa = await resStr(1, 'etapa');
                    await idbOp('checkpoints', 'readwrite', (st) => st.put({ __pk: fid, flowId: fid, step: etapa, data: val, vars: Object.assign({}, estado.variaveis || {}), ts: Date.now() }));
                    return ok(val);
                }
                const fidR = await resStr(0, '') || txt;
                const cp = await idbOp('checkpoints', 'readonly', (st) => st.get(fidR));
                return ok(cp || null);
            }

            /* --- CAT 17, 50, 51, 56: WEB CRYPTO (SHA256/SHA1/HMAC/AES-GCM), GZIP, ÁUDIO, TTS, CANVAS, GEO & FILE SYSTEM --- */
            if (fnEn === 'sha256') return ok(await shaHex('SHA-256', txt));
            if (fnEn === 'sha1') return ok(await shaHex('SHA-1', txt));
            if (fnEn === 'hmac_sha256') return ok(await hmacSha256Hex(await resStr(0, ''), txt));
            if (fnEn === 'aes_encrypt') return ok(await aesGcmCript(txt, await resStr(0, '')));
            if (fnEn === 'aes_decrypt') return ok(await aesGcmDecript(txt, await resStr(0, '')));
            if (fnEn === 'gzip_compress') return ok(await gzipB64(txt, true));
            if (fnEn === 'gzip_decompress') return ok(await gzipB64(txt, false));
            if (fnEn === 'speak_text') {
                if (typeof speechSynthesis !== 'undefined') {
                    const u = new SpeechSynthesisUtterance(txt); u.lang = await resStr(0, 'pt-BR'); u.rate = await resNum(1, 1.0);
                    speechSynthesis.speak(u);
                }
                return ok(true);
            }
            if (fnEn === 'play_beep') {
                const freq = await resNum(0, 880), dur = await resNum(1, 300);
                const ACtx = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
                if (ACtx) {
                    const ac = new ACtx(), osc = ac.createOscillator(), g = ac.createGain();
                    osc.frequency.value = freq; g.gain.value = 0.15; osc.connect(g); g.connect(ac.destination);
                    osc.start(); await dormir(dur); osc.stop(); await ac.close().catch(() => { });
                }
                return ok(true);
            }
            if (fnEn === 'image_to_base64') {
                if (!el || typeof document === 'undefined') return ok('');
                const cv = document.createElement('canvas');
                cv.width = el.naturalWidth || el.width || 300; cv.height = el.naturalHeight || el.height || 150;
                cv.getContext('2d').drawImage(el, 0, 0);
                return ok(cv.toDataURL(await resStr(0, 'image/png'), await resNum(1, 0.92)));
            }
            if (fnEn === 'geo_location') {
                if (typeof navigator === 'undefined' || !navigator.geolocation) return ok(null);
                return ok(await new Promise((res, rej) => navigator.geolocation.getCurrentPosition((pG) => res({ lat: pG.coords.latitude, lng: pG.coords.longitude, accuracy: pG.coords.accuracy }), rej, { timeout: 8000 })));
            }
            if (fnEn === 'pick_folder') {
                if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') throw new Error('File System Access API requer página de extensão (Studio/SidePanel) e gesto do usuário.');
                return ok(await window.showDirectoryPicker({ mode: await resStr(0, 'readwrite') }));
            }
            if (fnEn === 'list_folder_files') {
                const ext = (await resStr(0, '')).toLowerCase(), out = [];
                if (val && typeof val.values === 'function') {
                    for await (const entry of val.values()) {
                        if (entry.kind === 'file' && (!ext || entry.name.toLowerCase().endsWith(ext))) {
                            const f = await entry.getFile();
                            out.push({ name: entry.name, size: f.size, lastModified: f.lastModified, handle: entry });
                        }
                    }
                }
                return ok(out);
            }
            if (fnEn === 'read_local_file') {
                const f = await val.getFile(), tp = (await resStr(0, 'text')).toLowerCase();
                if (tp === 'json') return ok(JSON.parse(await f.text()));
                if (tp === 'arraybuffer') return ok(await f.arrayBuffer());
                if (tp === 'base64') return ok(_bytesParaBase64(await f.arrayBuffer()));
                return ok(await f.text());
            }
            if (fnEn === 'write_local_file') {
                const dirH = await resArg(0), nome = await resStr(1, 'arquivo.txt'), cont = argsRaw.length >= 3 ? await resArg(2) : val;
                const fh = await dirH.getFileHandle(nome, { create: true });
                const wr = await fh.createWritable();
                try {
                    await wr.write((typeof cont === 'object' && !(cont instanceof Blob)) ? JSON.stringify(cont, null, 2) : cont);
                    await wr.close();
                } catch (errWr) {
                    try { await wr.abort(); } catch (_) { }
                    throw errWr;
                }
                return ok(true);
            }


            /* --- CAT 27, 29, 49, 50 (COMPLEMENTOS FINAIS LOTE C): ws_send_and_wait, http_stream_lines, run_in_worker, wait_network, qr_encode, qr_decode, extract_pdf_text, notify_desktop --- */
            if (fnEn === 'ws_send_and_wait') {
                const urlWs = await resStr(0, ''), toMs = Math.max(500, await resNum(1, 5000));
                if (typeof WebSocket === 'undefined' || !urlWs) throw new Error('WebSocket ou URL indisponível.');
                return ok(await new Promise((resolve, reject) => {
                    let encerradoWs = false;
                    const ws = new WebSocket(urlWs);
                    const concluirWs = (okWs, dadoOuErr) => {
                        if (encerradoWs) return;
                        encerradoWs = true;
                        clearTimeout(tm);
                        try { ws.close(); } catch (_) { }
                        if (okWs) resolve(dadoOuErr); else reject(dadoOuErr);
                    };
                    const tm = setTimeout(() => concluirWs(false, new Error('Timeout WebSocket')), toMs);
                    ws.onopen = () => { try { ws.send(typeof val === 'string' ? val : JSON.stringify(val)); } catch (errS) { concluirWs(false, errS); } };
                    ws.onmessage = (ev) => concluirWs(true, ev.data);
                    ws.onerror = () => concluirWs(false, new Error('Falha na conexão WebSocket.'));
                    ws.onclose = () => concluirWs(false, new Error('WebSocket fechado antes de receber resposta.'));
                }));
            }
            if (fnEn === 'http_stream_lines') {
                const exChunk = argsRaw[0] || '';
                const r = await fetch(txt);
                if (!r.body || typeof r.body.getReader !== 'function') return ok([await r.text()]);
                const reader = r.body.getReader(), dec = new TextDecoder(), out = [];
                let buf = '';
                while (true) {
                    const { value, done } = await reader.read();
                    if (value) buf += dec.decode(value, { stream: !done });
                    const linhas = buf.split(/\r?\n/);
                    buf = done ? '' : (linhas.pop() || '');
                    for (const ln of linhas) {
                        if (!ln.trim()) continue;
                        out.push(exChunk ? await ctxH.avaliarSub(exChunk, ln, { item: ln }) : ln);
                    }
                    if (done) break;
                }
                return ok(out);
            }
            if (fnEn === 'run_in_worker') {
                const exW = argsRaw[0] || '';
                const rW = await invocarBridgeMv3('offscreen_exec', null, ['eval_pipe_isolated', { expr: exW, input: val, vars: estado.variaveis || {} }]);
                return ok(rW);
            }
            if (fnEn === 'wait_network') {
                const { alvo: pat, to: toRawNet } = await resAlvoETo(10000); const toMs = Math.max(500, toRawNet || 10000);
                const cap = await invocarBridgeMv3('cdp_network_capture', pat, [Math.min(toMs, 15000)]);
                if (Array.isArray(cap) && cap.length > 0 && cap[0].requestId) {
                    const corpo = await invocarBridgeMv3('cdp_get_response_body', cap[0].requestId, []);
                    try { return ok(JSON.parse(corpo)); } catch (_) { return ok(corpo); }
                }
                return ok(null);
            }
            if (fnEn === 'extract_pdf_text') {
                let b64Pdf = txt;
                if (/^https?:\/\//i.test(txt) || txt.startsWith('blob:')) {
                    const rP = await fetch(txt, { credentials: 'include' });
                    b64Pdf = _bytesParaBase64(await rP.arrayBuffer());
                }
                return ok(await invocarBridgeMv3('offscreen_exec', null, ['parse_pdf', { base64: b64Pdf }]));
            }
            if (fnEn === 'qr_decode') {
                if (typeof BarcodeDetector === 'undefined') throw new Error('BarcodeDetector nativo indisponível neste sistema.');
                const det = new BarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13'] });
                let fonte = el;
                if (!fonte && txt.startsWith('data:image/')) {
                    fonte = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = txt; });
                }
                const ach = fonte ? await det.detect(fonte) : [];
                return ok(ach[0] ? ach[0].rawValue : '');
            }
            if (fnEn === 'qr_encode') {
                /* Matriz visual determinística 25x25 em Canvas PNG (CSP MV3-safe, zero CDN) com finder patterns */
                const sz = Math.max(80, Math.min(800, Math.trunc(await resNum(0, 200))));
                if (typeof document === 'undefined') return ok('');
                const cv = document.createElement('canvas'); cv.width = sz; cv.height = sz;
                const ctxQ = cv.getContext('2d');
                ctxQ.fillStyle = '#ffffff'; ctxQ.fillRect(0, 0, sz, sz);
                const N = 25, cell = Math.floor(sz / (N + 2)), off = Math.floor((sz - N * cell) / 2);
                const bytes = Array.from(new TextEncoder().encode(txt));
                const drawFinder = (r0, c0) => {
                    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
                        const on = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
                        ctxQ.fillStyle = on ? '#000000' : '#ffffff';
                        ctxQ.fillRect(off + (c0 + c) * cell, off + (r0 + r) * cell, cell, cell);
                    }
                };
                drawFinder(0, 0); drawFinder(0, N - 7); drawFinder(N - 7, 0);
                let h = 2166136261;
                bytes.forEach((b) => { h = Math.imul(h ^ b, 16777619); });
                ctxQ.fillStyle = '#000000';
                for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
                    if ((r < 8 && c < 8) || (r < 8 && c >= N - 8) || (r >= N - 8 && c < 8)) continue;
                    const bit = ((bytes[(r * N + c) % Math.max(1, bytes.length)] ^ (h >>> ((r + c) % 24))) & 1) === 1;
                    if (bit) ctxQ.fillRect(off + c * cell, off + r * cell, cell, cell);
                }
                return ok(cv.toDataURL('image/png'));
            }
            if (fnEn === 'notify_desktop') {
                const tit = await resStr(0, 'JusGovBR');
                try { return ok(await invocarBridgeMv3('chrome_notify', txt, [tit, txt, await resStr(1, '')])); }
                catch (_) {
                    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { new Notification(tit, { body: txt }); return ok(true); }
                    return ok(false);
                }
            }

            return { tratado: false };
        }
    }

    return JusGovMarcaPipeAsync;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "pipe_engine_async";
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
            origem: "src/mod-automate/runtime/pipe-engine-async.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
