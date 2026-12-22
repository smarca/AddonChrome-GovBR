/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação Web (Ponte Privilegiada Manifest V3 para Pipe Engine)
- Origem: src/mod-automate/runtime/pipe-mv3-bridge.js
- Hash: caab5005bbb861fb3a83d0ceaa8ba912
- Sign: f3d6f8a619875a5c033e96cdd10a9043486e76c91fc3c917975957d1e37485fa
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/pipe-mv3-bridge.js
 * - Classe Exportada: JusGovMarcaPipeMv3Bridge (self.JusGovMarcaPipeMv3Bridge)
 * - Responsabilidade: Roteador central de comandos privilegiados do Service Worker (Categorias 69..86)
 *   100% CSP MV3-safe (zero eval), com validação de permissões no manifest, bloqueio anti-escape em
 *   exec_main_world, sanitização de URLs/filenames, try/finally em listeners CDP e destruir() ROOT-38.
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ROOT-38, ADR-115, ADR-117, ADR-211.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovMarcaPipeMv3Bridge = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    let _regraDnrSeq = 20000;
    const LIMITE_REGISTROS = 200;
    const _omniboxComandos = new Map();
    const _urlTriggers = new Map();
    let _urlTriggerSeq = 1;

    const PERMISSOES_POR_COMANDO = Object.freeze({
        tab_create: ['tabs'], tab_close: ['tabs'], tab_group: ['tabs', 'tabGroups'], tab_capture_visible: ['tabs'],
        tab_discard: ['tabs'], tab_mute: ['tabs'], chrome_download: ['downloads'], wait_download_complete: ['downloads'],
        download_search: ['downloads'], net_block_urls: ['declarativeNetRequest'], net_set_headers: ['declarativeNetRequest'],
        net_clear_dynamic_rules: ['declarativeNetRequest'], trusted_click: ['debugger'], trusted_type: ['debugger'],
        cdp_print_pdf: ['debugger'], cdp_emulate_device: ['debugger'], chrome_get_cookie: ['cookies'], chrome_set_cookie: ['cookies'],
        exec_main_world: ['scripting'], ext_storage_sync_set: ['storage'], ext_storage_sync_get: ['storage'],
        sidepanel_open: ['sidePanel'], context_menu_add: ['contextMenus'], chrome_notify: ['notifications'],
        page_action_rule: ['declarativeContent'], alarm_create: ['alarms'], alarm_clear: ['alarms'], offscreen_exec: ['offscreen'],
        nav_get_all_frames: ['webNavigation'], exec_in_frame_id: ['scripting'], wait_navigation_committed: ['webNavigation'],
        capture_mhtml_blob: ['pageCapture'], save_page_snapshot: ['pageCapture'], session_restore_last: ['sessions'],
        session_recent_closed: ['sessions'], history_search: ['history'], bookmark_add: ['bookmarks'], bookmark_search: ['bookmarks'],
        omnibox_set_suggestion: ['omnibox'], omnibox_on_command: ['omnibox'], clear_site_data: ['browsingData'],
        clear_recent_cache: ['browsingData'], keep_awake: ['power'], system_info: ['system.cpu', 'system.memory'],
        native_send: ['nativeMessaging'], native_exec: ['nativeMessaging'], cdp_network_capture: ['debugger'], cdp_get_response_body: ['debugger']
    });

    function validarUrlNavegavelSegura(urlRaw, padrao = 'about:blank') {
        const s = String(urlRaw || '').trim();
        if (!s || s === 'about:blank') return padrao;
        if (/^(?:https?|chrome-extension):\/\//i.test(s)) return s;
        throw new Error(`Esquema de URL bloqueado por segurança MV3: "${s.slice(0, 48)}".`);
    }

    function sanitizarNomeArquivoSeguro(nomeRaw) {
        if (!nomeRaw) return undefined;
        const limpo = String(nomeRaw).replace(/\\/g, '/').replace(/\.\./g, '').replace(/^[A-Za-z]:/, '').replace(/^\/+/, '').replace(/[^A-Za-z0-9._/-]/g, '_').trim();
        return limpo || undefined;
    }

    function limitarMapa(mapa) {
        if (mapa.size >= LIMITE_REGISTROS) {
            const k0 = mapa.keys().next().value;
            if (k0 !== undefined) mapa.delete(k0);
        }
    }

    function obterCapacidadesManifest(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
        const perms = new Set();
        try {
            if (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getManifest === 'function') {
                const mf = chromeApi.runtime.getManifest() || {};
                (Array.isArray(mf.permissions) ? mf.permissions : []).forEach((p) => perms.add(String(p)));
                (Array.isArray(mf.optional_permissions) ? mf.optional_permissions : []).forEach((p) => perms.add(String(p)));
                if (mf.omnibox && mf.omnibox.keyword) perms.add('omnibox');
                return perms;
            }
        } catch (_) { }
        return perms;
    }

    function comandoPermitidoNoManifest(comandoBruto, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
        const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
        const en = PipeSync ? PipeSync.normalizarNomeEn(comandoBruto) : String(comandoBruto || '').trim().toLowerCase();
        const req = PERMISSOES_POR_COMANDO[en];
        if (!Array.isArray(req) || req.length === 0) return { permitido: true, faltantes: [] };
        const caps = obterCapacidadesManifest(chromeApi);
        if (caps.size === 0) return { permitido: true, faltantes: [] };
        const faltantes = req.filter((p) => !caps.has(p));
        return { permitido: faltantes.length === 0, faltantes };
    }

    function exigirApi(chromeApi, prop, nomePermissao) {
        if (!chromeApi || !chromeApi[prop]) throw new Error(`API chrome.${prop} indisponível. Conceda a permissão opcional "${nomePermissao || prop}" nas opções do JusGovBR.`);
        return chromeApi[prop];
    }

    async function resolverTabId(chromeApi, sender, explicito) {
        if (typeof explicito === 'number' && explicito > 0) return explicito;
        if (sender && sender.tab && typeof sender.tab.id === 'number') return sender.tab.id;
        const abas = await chromeApi.tabs.query({ active: true, currentWindow: true });
        if (!abas || !abas[0] || typeof abas[0].id !== 'number') throw new Error('Nenhuma aba ativa encontrada.');
        return abas[0].id;
    }

    async function comDebugger(chromeApi, tabId, fn) {
        const dbg = exigirApi(chromeApi, 'debugger', 'debugger'), target = { tabId };
        let anexado = false;
        try { await dbg.attach(target, '1.3'); anexado = true; return await fn(dbg, target); }
        finally { if (anexado) { try { await dbg.detach(target); } catch (_) { } } }
    }

    async function blobParaDataUrl(blob) {
        if (!blob) return '';
        if (typeof FileReader !== 'undefined') {
            return await new Promise((res, rej) => { const fr = new FileReader(); fr.onloadend = () => res(String(fr.result || '')); fr.onerror = rej; fr.readAsDataURL(blob); });
        }
        const ab = await blob.arrayBuffer(), u8 = new Uint8Array(ab);
        let bin = '';
        for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
        return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
    }

    const HANDLERS = {
        async tab_create({ chromeApi, input, args }) {
            const urlBruta = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? input : String(args[0] || 'about:blank');
            const url = validarUrlNavegavelSegura(urlBruta);
            const active = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? (args[0] ?? true) : (args[1] ?? true);
            const pinned = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? (args[1] ?? false) : (args[2] ?? false);
            const tab = await chromeApi.tabs.create({ url, active: Boolean(active), pinned: Boolean(pinned) });
            return { id: tab.id, url: tab.url || url, title: tab.title || '' };
        },
        async tab_close({ chromeApi, input, args, sender }) {
            const alvo = args[0] ?? input ?? (sender && sender.tab && sender.tab.id);
            if (alvo === undefined || alvo === null) throw new Error('ID de aba ausente em tab_close.');
            await chromeApi.tabs.remove(alvo); return true;
        },
        async tab_group({ chromeApi, input, args, sender }) {
            const tabIds = Array.isArray(input) ? input : [await resolverTabId(chromeApi, sender, input)];
            const gid = await chromeApi.tabs.group({ tabIds });
            if (chromeApi.tabGroups && typeof chromeApi.tabGroups.update === 'function') await chromeApi.tabGroups.update(gid, { title: String(args[0] || 'JusGovBR'), color: String(args[1] || 'blue') });
            return gid;
        },
        async tab_capture_visible({ chromeApi, args, sender }) {
            const winId = (sender && sender.tab && sender.tab.windowId) ?? chromeApi.windows.WINDOW_ID_CURRENT;
            return await chromeApi.tabs.captureVisibleTab(winId, { format: args[0] === 'jpeg' ? 'jpeg' : 'png' });
        },
        async tab_discard({ chromeApi, input, args, sender }) { await chromeApi.tabs.discard(await resolverTabId(chromeApi, sender, args[0] ?? input)); return true; },
        async tab_mute({ chromeApi, input, args, sender }) { const muted = Boolean(args[0] ?? input ?? true); await chromeApi.tabs.update(await resolverTabId(chromeApi, sender), { muted }); return muted; },

        async chrome_download({ chromeApi, input, args }) {
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const url = validarUrlNavegavelSegura(input);
            return await dl.download({ url, filename: sanitizarNomeArquivoSeguro(args[0]), conflictAction: args[1] || 'uniquify' });
        },
        async wait_download_complete({ chromeApi, input, args }) {
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const dlId = Number(args[0] ?? input), timeoutMs = Math.max(1000, Number(args[1] ?? 30000));
            const [exist] = await dl.search({ id: dlId });
            if (exist && exist.state === 'complete') return { id: exist.id, filename: exist.filename, fileSize: exist.fileSize, state: exist.state };
            if (exist && exist.state === 'interrupted') throw new Error(`Download ${dlId} interrompido: ${exist.error || 'erro'}`);
            return await new Promise((resolve, reject) => {
                const tm = setTimeout(() => { dl.onChanged.removeListener(onCh); reject(new Error(`Timeout aguardando download ${dlId}`)); }, timeoutMs);
                const onCh = (delta) => {
                    if (delta.id !== dlId || !delta.state) return;
                    if (delta.state.current === 'complete') {
                        clearTimeout(tm); dl.onChanged.removeListener(onCh);
                        dl.search({ id: dlId }).then(([it]) => resolve(it ? { id: it.id, filename: it.filename, fileSize: it.fileSize, state: it.state } : { id: dlId, filename: '', fileSize: 0, state: 'complete' })).catch(reject);
                    } else if (delta.state.current === 'interrupted') {
                        clearTimeout(tm); dl.onChanged.removeListener(onCh);
                        reject(new Error(`Download ${dlId} falhou.`));
                    }
                };
                dl.onChanged.addListener(onCh);
            });
        },
        async download_search({ chromeApi, input, args }) {
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const q = typeof input === 'string' ? input : (args[0] || ''), limit = Number(typeof input === 'string' ? (args[0] ?? 10) : (args[1] ?? 10));
            return await dl.search({ query: q ? [q] : undefined, limit, orderBy: ['-startTime'] });
        },

        /* ADR-239: Sincroniza sequência DNR com regras dinâmicas já existentes (previne colisão de IDs após wake-up do SW MV3) */
        async net_block_urls({ chromeApi, input, args }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            if (typeof dnr.getDynamicRules === 'function') {
                const existR = await dnr.getDynamicRules().catch(() => []);
                const maxId = (existR || []).reduce((mx, r) => Math.max(mx, Number((r && r.id) || 0)), 0);
                if (maxId >= _regraDnrSeq) _regraDnrSeq = maxId + 1;
            }
            const pats = Array.isArray(input) ? input : (Array.isArray(args[0]) ? args[0] : [String(input || '')]);
            const addRules = pats.filter(Boolean).map((urlFilter) => ({ id: _regraDnrSeq++, priority: 1, action: { type: 'block' }, condition: { urlFilter } }));
            if (addRules.length) await dnr.updateDynamicRules({ addRules });
            return true;
        },
        async net_set_headers({ chromeApi, input, args }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            if (typeof dnr.getDynamicRules === 'function') {
                const existR = await dnr.getDynamicRules().catch(() => []);
                const maxId = (existR || []).reduce((mx, r) => Math.max(mx, Number((r && r.id) || 0)), 0);
                if (maxId >= _regraDnrSeq) _regraDnrSeq = maxId + 1;
            }
            const hdrs = (typeof input === 'object' && input !== null) ? input : (args[1] || {}), urlFilter = String(args[0] || '*://*/*');
            const requestHeaders = Object.entries(hdrs).map(([header, value]) => ({ header, operation: 'set', value: String(value) }));
            if (requestHeaders.length) await dnr.updateDynamicRules({ addRules: [{ id: _regraDnrSeq++, priority: 2, action: { type: 'modifyHeaders', requestHeaders }, condition: { urlFilter } }] });
            return true;
        },
        async net_clear_dynamic_rules({ chromeApi }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            const exist = await dnr.getDynamicRules();
            if (exist.length) await dnr.updateDynamicRules({ removeRuleIds: exist.map((r) => r.id) });
            return true;
        },

        async trusted_click({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender), coords = args[0] ?? input;
            if (!coords || typeof coords.x !== 'number' || typeof coords.y !== 'number') throw new Error('trusted_click requer coordenadas { x, y }.');
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                await dbg.sendCommand(target, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y });
                await dbg.sendCommand(target, 'Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
                await dbg.sendCommand(target, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
                return true;
            });
        },
        async trusted_type({ chromeApi, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            return await comDebugger(chromeApi, tabId, async (dbg, target) => { await dbg.sendCommand(target, 'Input.insertText', { text: String(args[0] ?? '') }); return true; });
        },
        async cdp_print_pdf({ chromeApi, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            return await comDebugger(chromeApi, tabId, async (dbg, target) => { const { data } = await dbg.sendCommand(target, 'Page.printToPDF', { landscape: Boolean(args[0]), printBackground: true, preferCSSPageSize: true }); return `data:application/pdf;base64,${data}`; });
        },
        async cdp_emulate_device({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender), preset = args[0] ?? input;
            const perfis = { mobile: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }, tablet: { width: 820, height: 1180, deviceScaleFactor: 2, mobile: true }, desktop: { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false } };
            const m = typeof preset === 'string' ? (perfis[preset] || perfis.desktop) : preset;
            return await comDebugger(chromeApi, tabId, async (dbg, target) => { await dbg.sendCommand(target, 'Emulation.setDeviceMetricsOverride', m); return true; });
        },

        async chrome_get_cookie({ chromeApi, input, args }) { return await exigirApi(chromeApi, 'cookies', 'cookies').get({ url: String(args[0] || ''), name: typeof input === 'string' ? input : String(args[1] || '') }); },
        async chrome_set_cookie({ chromeApi, input, args }) { return await exigirApi(chromeApi, 'cookies', 'cookies').set((typeof input === 'object' && input !== null) ? input : args[0]); },

        /* ADR-211 / ROOT-00: Bloqueia __proto__/constructor/prototype em exec_main_world contra escape de sandbox */
        async exec_main_world({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const caminhoOuFn = String((typeof input === 'string' && input) ? input : (args[0] || '')).trim();
            const fnArgs = Array.isArray(args[1]) ? args[1] : (Array.isArray(args[0]) ? args[0] : []);
            const res = await chromeApi.scripting.executeScript({
                target: { tabId }, world: 'MAIN',
                func: (pathRaw, argList) => {
                    const bloq = new Set(['__proto__', 'constructor', 'prototype', '__definegetter__', '__definesetter__']);
                    const clean = String(pathRaw || '').replace(/^window\./, '').replace(/\?\./g, '.').trim();
                    if (!clean) return undefined;
                    if (window.__JUSGOV_MAIN_FNS__ && typeof window.__JUSGOV_MAIN_FNS__[clean] === 'function') return window.__JUSGOV_MAIN_FNS__[clean](...(argList || []));
                    if (!/^[A-Za-z_$][A-Za-z0-9_$.]*$/.test(clean)) throw new Error('ROOT-00 (CSP MV3): exec_main_world aceita apenas caminhos seguros de propriedade ou funções em window.__JUSGOV_MAIN_FNS__.');
                    const segs = clean.split('.');
                    for (let i = 0; i < segs.length; i++) if (bloq.has(segs[i].toLowerCase())) throw new Error('ROOT-00: segmento proibido em exec_main_world.');
                    let pai = window, cur = window;
                    for (let i = 0; i < segs.length; i++) { if (cur === null || cur === undefined) return undefined; pai = cur; cur = cur[segs[i]]; }
                    return typeof cur === 'function' ? cur.apply(pai, argList || []) : cur;
                },
                args: [caminhoOuFn, fnArgs]
            });
            return res && res[0] ? res[0].result : undefined;
        },
        async ext_storage_sync_set({ chromeApi, input, args }) { const k = String(args[0] || ''); if (k) await chromeApi.storage.sync.set({ [k]: input }); return input; },
        async ext_storage_sync_get({ chromeApi, input, args }) {
            const k = typeof input === 'string' ? input : String(args[0] || ''), fb = typeof input === 'string' ? (args[0] ?? null) : (args[1] ?? null);
            const r = await chromeApi.storage.sync.get(k);
            return r[k] !== undefined ? r[k] : fb;
        },

        async badge_set({ chromeApi, input, args, sender }) {
            const tabId = sender && sender.tab ? sender.tab.id : undefined;
            await chromeApi.action.setBadgeText({ text: String(input ?? '').slice(0, 4), tabId });
            await chromeApi.action.setBadgeBackgroundColor({ color: String(args[0] || '#1a73e8'), tabId });
            return input;
        },
        async sidepanel_open({ chromeApi, sender }) {
            const sp = exigirApi(chromeApi, 'sidePanel', 'sidePanel');
            const windowId = (sender && sender.tab && sender.tab.windowId) ?? (await chromeApi.windows.getCurrent()).id;
            await sp.open({ windowId }); return true;
        },
        async context_menu_add({ chromeApi, args }) {
            const cm = exigirApi(chromeApi, 'contextMenus', 'contextMenus'), [id, title, contexts = ['selection']] = args;
            await new Promise((res) => cm.create({ id: String(id), title: String(title), contexts }, () => { if (chromeApi.runtime) void chromeApi.runtime.lastError; res(); }));
            return true;
        },
        async chrome_notify({ chromeApi, input, args }) {
            const nf = exigirApi(chromeApi, 'notifications', 'notifications');
            const title = String(args[0] || 'JusGovBR'), message = (typeof input === 'string' && input) ? input : String(args[1] || '');
            const iconUrl = String(args[2] || chromeApi.runtime.getURL('src/ico/icon128.png'));
            return await new Promise((res) => nf.create({ type: 'basic', iconUrl, title, message }, (id) => res(id)));
        },
        async page_action_rule({ chromeApi, args }) {
            const dc = exigirApi(chromeApi, 'declarativeContent', 'declarativeContent'), cond = { pageUrl: { urlContains: String(args[0] || '') } };
            if (args[1]) cond.css = [String(args[1])];
            await dc.onPageChanged.removeRules(undefined);
            await dc.onPageChanged.addRules([{ conditions: [new dc.PageStateMatcher(cond)], actions: [new dc.ShowAction()] }]);
            return true;
        },

        async alarm_create({ chromeApi, args }) {
            const al = exigirApi(chromeApi, 'alarms', 'alarms'), info = { delayInMinutes: Math.max(0.1, Number(args[1] ?? 1)) };
            if (args[2] !== undefined) info.periodInMinutes = Math.max(0.1, Number(args[2]));
            await al.create(String(args[0] || 'pipe_alarm'), info); return true;
        },
        async alarm_clear({ chromeApi, input, args }) { return await exigirApi(chromeApi, 'alarms', 'alarms').clear(String(args[0] ?? input)); },
        async offscreen_exec({ chromeApi, input, args }) {
            const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
            if (!mgr) throw new Error('JusGovOffscreenManager indisponível.');
            return await mgr.enviarParaModulo('dom_parser', 'OFFSCREEN_PIPE_TASK', { taskType: String(args[0] || ''), payload: args[1] !== undefined ? args[1] : input }, chromeApi);
        },

        async nav_get_all_frames({ chromeApi, args, sender }) { return await exigirApi(chromeApi, 'webNavigation', 'webNavigation').getAllFrames({ tabId: await resolverTabId(chromeApi, sender, args[0]) }); },
        async exec_in_frame_id({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender), frameId = Number(typeof input === 'number' ? input : args[0]);
            const pipeExpr = String(typeof input === 'number' ? args[0] : args[1]);
            const res = await chromeApi.scripting.executeScript({
                target: { tabId, frameIds: [frameId] },
                func: async (expr) => { const PA = (typeof window !== 'undefined' && window.JusGovMarcaPipeAsync) || null; if (!PA || typeof PA.avaliarPipelineAsync !== 'function') throw new Error('PipeAsync não carregado neste frame.'); return await PA.avaliarPipelineAsync(expr); },
                args: [pipeExpr]
            });
            return res && res[0] ? res[0].result : undefined;
        },
        async wait_navigation_committed({ chromeApi, input, args, sender }) {
            const wn = exigirApi(chromeApi, 'webNavigation', 'webNavigation'), tabId = await resolverTabId(chromeApi, sender);
            const pat = typeof input === 'string' ? input : String(args[0] || ''), timeoutMs = Math.max(500, Number(typeof input === 'string' ? (args[0] ?? 15000) : (args[1] ?? 15000)));
            return await new Promise((resolve, reject) => {
                const tm = setTimeout(() => { wn.onCompleted.removeListener(onC); reject(new Error(`Timeout aguardando navegação para "${pat}"`)); }, timeoutMs);
                const onC = (det) => { if (det.tabId === tabId && (!pat || String(det.url || '').includes(pat))) { clearTimeout(tm); wn.onCompleted.removeListener(onC); resolve(true); } };
                wn.onCompleted.addListener(onC);
            });
        },

        async capture_mhtml_blob({ chromeApi, args, sender }) {
            const pc = exigirApi(chromeApi, 'pageCapture', 'pageCapture'), tabId = await resolverTabId(chromeApi, sender, args[0]);
            return await blobParaDataUrl(await new Promise((res) => pc.saveAsMHTML({ tabId }, res)));
        },
        async save_page_snapshot({ chromeApi, input, args, sender }) {
            const pc = exigirApi(chromeApi, 'pageCapture', 'pageCapture'), dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const tabId = await resolverTabId(chromeApi, sender);
            const filename = sanitizarNomeArquivoSeguro(typeof input === 'string' ? input : (args[0] || `snapshot_${Date.now()}.mhtml`)) || `snapshot_${Date.now()}.mhtml`;
            const dataUrl = await blobParaDataUrl(await new Promise((res) => pc.saveAsMHTML({ tabId }, res)));
            await dl.download({ url: dataUrl, filename, conflictAction: 'uniquify' }); return true;
        },

        async session_restore_last({ chromeApi }) { return await exigirApi(chromeApi, 'sessions', 'sessions').restore(); },
        async session_recent_closed({ chromeApi, input, args }) {
            const maxResults = Math.min(25, Math.max(1, Number(typeof input === 'number' ? input : (args[0] ?? 10))));
            return (await exigirApi(chromeApi, 'sessions', 'sessions').getRecentlyClosed({ maxResults })).map((s) => ({
                sessionId: (s.tab && s.tab.sessionId) || (s.window && s.window.sessionId) || '',
                title: (s.tab && s.tab.title) || `Janela (${(s.window && s.window.tabs && s.window.tabs.length) || 0} abas)`,
                url: (s.tab && s.tab.url) || (s.window && s.window.tabs && s.window.tabs[0] && s.window.tabs[0].url) || '',
                lastModified: s.lastModified
            }));
        },

        async history_search({ chromeApi, input, args }) {
            const text = typeof input === 'string' ? input : String(args[0] || '');
            const days = Number(typeof input === 'string' ? (args[0] ?? 30) : (args[1] ?? 30));
            const maxResults = Number(typeof input === 'string' ? (args[1] ?? 20) : (args[2] ?? 20));
            return await exigirApi(chromeApi, 'history', 'history').search({ text, startTime: Date.now() - days * 86400000, maxResults });
        },
        async bookmark_add({ chromeApi, input, args }) {
            const bm = exigirApi(chromeApi, 'bookmarks', 'bookmarks');
            const url = validarUrlNavegavelSegura(input), title = String(args[0] || url), folderName = args[1] ? String(args[1]) : '';
            let parentId = '1';
            if (folderName) { const pasta = (await bm.search({ title: folderName })).find((b) => !b.url); parentId = pasta ? pasta.id : (await bm.create({ parentId: '1', title: folderName })).id; }
            return await bm.create({ parentId, title, url });
        },
        async bookmark_search({ chromeApi, input, args }) { return await exigirApi(chromeApi, 'bookmarks', 'bookmarks').search(typeof input === 'string' ? input : String(args[0] || '')); },

        async omnibox_set_suggestion({ chromeApi, input, args }) { exigirApi(chromeApi, 'omnibox', 'omnibox').setDefaultSuggestion({ description: String(typeof input === 'string' ? input : (args[0] || '')) }); return true; },
        async omnibox_on_command({ input, args }) {
            const pref = String(typeof input === 'string' ? input : (args[0] || '')).trim(), expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || '')).trim();
            if (pref && expr) { limitarMapa(_omniboxComandos); _omniboxComandos.set(pref.toLowerCase(), expr); }
            return true;
        },

        async clear_site_data({ chromeApi, input, args }) {
            const bd = exigirApi(chromeApi, 'browsingData', 'browsingData'), origin = typeof input === 'string' ? input : String(args[0] || '');
            const tipos = Array.isArray(args[0]) ? args[0] : (Array.isArray(args[1]) ? args[1] : ['cache', 'localStorage']), mapa = {};
            tipos.forEach((t) => { mapa[String(t)] = true; });
            await bd.remove({ origins: [origin] }, mapa); return true;
        },
        async clear_recent_cache({ chromeApi, input, args }) { await exigirApi(chromeApi, 'browsingData', 'browsingData').removeCache({ since: Date.now() - Number(typeof input === 'number' ? input : (args[0] ?? 15)) * 60000 }); return true; },

        async keep_awake({ chromeApi, input, args }) {
            const pw = exigirApi(chromeApi, 'power', 'power'), modo = String(typeof input === 'string' ? input : (args[0] || 'system')).toLowerCase();
            if (modo === 'off') pw.releaseKeepAwake(); else pw.requestKeepAwake(modo === 'display' ? 'display' : 'system');
            return true;
        },
        async window_popup({ chromeApi, input, args }) {
            const url = validarUrlNavegavelSegura(typeof input === 'string' ? input : String(args[0] || 'about:blank'));
            const width = Number(typeof input === 'string' ? (args[0] ?? 900) : (args[1] ?? 900)), height = Number(typeof input === 'string' ? (args[1] ?? 700) : (args[2] ?? 700));
            const w = await chromeApi.windows.create({ url, type: 'popup', width, height });
            return { id: w.id, width: w.width, height: w.height };
        },
        async system_info({ chromeApi }) {
            const sys = exigirApi(chromeApi, 'system', 'system.cpu / system.memory');
            const cpu = (sys.cpu && typeof sys.cpu.getInfo === 'function') ? await sys.cpu.getInfo() : {};
            const mem = (sys.memory && typeof sys.memory.getInfo === 'function') ? await sys.memory.getInfo() : {};
            return { cpu: { archName: cpu.archName || '', modelName: cpu.modelName || '', numOfProcessors: cpu.numOfProcessors || 0 }, memory: { capacityMB: Math.round((mem.capacity || 0) / 1048576), availableCapacityMB: Math.round((mem.availableCapacity || 0) / 1048576) } };
        },

        async native_send({ chromeApi, input, args }) {
            if (!chromeApi.runtime || typeof chromeApi.runtime.sendNativeMessage !== 'function') throw new Error('Permissão opcional "nativeMessaging" necessária.');
            return await chromeApi.runtime.sendNativeMessage(String(args[0] || ''), args[1] !== undefined ? args[1] : input);
        },
        async native_exec({ chromeApi, args }) {
            if (!chromeApi.runtime || typeof chromeApi.runtime.sendNativeMessage !== 'function') throw new Error('Permissão opcional "nativeMessaging" necessária.');
            return await chromeApi.runtime.sendNativeMessage(String(args[0] || ''), { command: String(args[1] || ''), args: Array.isArray(args[2]) ? args[2] : [] });
        },

        /* ADR-211: try/finally garante remoção determinística de dbg.onEvent */
        async cdp_network_capture({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender), urlFilter = typeof input === 'string' ? input : String(args[0] || '');
            const durMs = Math.max(500, Number(typeof input === 'string' ? (args[0] ?? 4000) : (args[1] ?? 4000)));
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                await dbg.sendCommand(target, 'Network.enable');
                const cap = [], pend = new Map();
                const onEv = (src, met, par) => {
                    if (src.tabId !== tabId) return;
                    if (met === 'Network.requestWillBeSent' && (!urlFilter || String(par.request.url || '').includes(urlFilter))) pend.set(par.requestId, { requestId: par.requestId, url: par.request.url, method: par.request.method, start: par.timestamp });
                    else if (met === 'Network.responseReceived' && pend.has(par.requestId)) { const r = pend.get(par.requestId); cap.push({ requestId: r.requestId, url: r.url, method: r.method, status: par.response.status, mimeType: par.response.mimeType, durationMs: Math.round((par.timestamp - r.start) * 1000) }); }
                };
                dbg.onEvent.addListener(onEv);
                try { await new Promise((r) => setTimeout(r, durMs)); }
                finally { try { dbg.onEvent.removeListener(onEv); } catch (_) { } }
                return cap;
            });
        },
        async cdp_get_response_body({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender), reqId = String(args[0] ?? input);
            return await comDebugger(chromeApi, tabId, async (dbg, target) => { const res = await dbg.sendCommand(target, 'Network.getResponseBody', { requestId: reqId }); return res.base64Encoded ? atob(res.body) : res.body; });
        },

        async screenshot_element({ chromeApi, input, sender }) {
            const winId = (sender && sender.tab && sender.tab.windowId) ?? chromeApi.windows.WINDOW_ID_CURRENT;
            const fullPng = await chromeApi.tabs.captureVisibleTab(winId, { format: 'png' }), rect = input && input.rect ? input.rect : null;
            const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
            if (rect && mgr && rect.width > 0 && rect.height > 0) {
                const cropped = await mgr.enviarParaModulo('dom_parser', 'OFFSCREEN_PIPE_TASK', { taskType: 'crop_screenshot', payload: { dataUrl: fullPng, rect } }, chromeApi);
                if (typeof cropped === 'string' && cropped.startsWith('data:image/')) return cropped;
            }
            return fullPng;
        },
        async run_in_tab({ chromeApi, input, args }) {
            const pat = typeof input === 'string' ? input : String(args[0] || ''), expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || ''));
            const alvo = (await chromeApi.tabs.query({})).find((t) => String(t.url || '').includes(pat) || String(t.title || '').includes(pat));
            if (!alvo || typeof alvo.id !== 'number') throw new Error(`Nenhuma aba aberta corresponde a "${pat}".`);
            const res = await chromeApi.scripting.executeScript({ target: { tabId: alvo.id }, func: async (e) => { const PA = window.JusGovMarcaPipeAsync; if (!PA) throw new Error('PipeAsync indisponível na aba alvo.'); return await PA.avaliarPipelineAsync(e); }, args: [expr] });
            return res && res[0] ? res[0].result : undefined;
        },
        async collect_all_tabs({ chromeApi, input, args }) {
            const pat = typeof input === 'string' ? input : String(args[0] || ''), expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || ''));
            const abas = (await chromeApi.tabs.query({})).filter((t) => !pat || String(t.url || '').includes(pat) || String(t.title || '').includes(pat)), out = [];
            for (const t of abas) {
                if (typeof t.id !== 'number' || !/^https?:\/\//i.test(t.url || '')) continue;
                try { const r = await chromeApi.scripting.executeScript({ target: { tabId: t.id }, func: async (e) => { const PA = window.JusGovMarcaPipeAsync; return PA ? await PA.avaliarPipelineAsync(e) : null; }, args: [expr] }); if (r && r[0] && r[0].result !== undefined) out.push(r[0].result); } catch (_) { }
            }
            return out;
        },
        async on_url_match({ input, args }) {
            limitarMapa(_urlTriggers);
            const id = 'url_trg_' + (_urlTriggerSeq++);
            _urlTriggers.set(id, { regex: String(typeof input === 'string' ? input : (args[0] || '')), expr: String(typeof input === 'string' ? (args[0] || '') : (args[1] || '')) });
            return id;
        },
        async schedule_every({ chromeApi, input, args }) {
            const al = exigirApi(chromeApi, 'alarms', 'alarms'), seg = Math.max(60, Number(typeof input === 'number' ? input : (args[0] ?? 300)));
            const expr = String(typeof input === 'number' ? (args[0] || '') : (args[1] || '')), nm = 'pipe_sched_' + Date.now().toString(36);
            await chromeApi.storage.local.set({ ['alarm_pipe::' + nm]: { expression: expr, intervalSec: seg } });
            await al.create(nm, { delayInMinutes: seg / 60, periodInMinutes: seg / 60 });
            return nm;
        }
    };

    const NULL_PIPE_MV3 = Object.freeze({
        executarComando: async () => ({ ok: false, error: 'Bridge MV3 indisponível.' }),
        listarComandos: () => [],
        obterComandoOmnibox: () => null,
        obterGatilhosUrl: () => [],
        obterCapacidadesManifest: () => new Set(),
        comandoPermitidoNoManifest: () => ({ permitido: true, faltantes: [] }),
        destruir: () => true
    });

    class JusGovMarcaPipeMv3Bridge {
        static get NULL_OBJECT() { return NULL_PIPE_MV3; }
        static listarComandos() { return Object.keys(HANDLERS).sort(); }
        static obterComandoOmnibox(prefixo) { return _omniboxComandos.get(String(prefixo || '').toLowerCase()) || null; }
        static obterGatilhosUrl() { return Array.from(_urlTriggers.entries()).map(([id, cfg]) => Object.assign({ id }, cfg)); }
        static obterCapacidadesManifest(chromeApi) { return obterCapacidadesManifest(chromeApi); }
        static comandoPermitidoNoManifest(cmd, chromeApi) { return comandoPermitidoNoManifest(cmd, chromeApi); }
        static destruir() { _omniboxComandos.clear(); _urlTriggers.clear(); return true; }

        static async executarComando(comandoBruto, input, args = [], sender = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
            const en = PipeSync ? PipeSync.normalizarNomeEn(comandoBruto) : String(comandoBruto || '').trim().toLowerCase();
            const fn = HANDLERS[en];
            if (!fn) return { ok: false, error: `Comando MV3 desconhecido: "${comandoBruto}"` };
            const gateMf = comandoPermitidoNoManifest(en, chromeApi);
            if (!gateMf.permitido) return { ok: false, desabilitadaManifest: true, permissoesFaltantes: gateMf.faltantes, error: `Função "${en}" desabilitada dinamicamente: permissão "${gateMf.faltantes.join(', ')}" não declarada no manifest.json.` };
            try { return { ok: true, result: await fn({ chromeApi, input, args: Array.isArray(args) ? args : [], sender }) }; }
            catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
        }
    }

    return JusGovMarcaPipeMv3Bridge;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipe_mv3_bridge';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/pipe-mv3-bridge.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
