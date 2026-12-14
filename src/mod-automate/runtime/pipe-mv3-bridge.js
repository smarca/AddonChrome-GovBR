/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação Web (Ponte Privilegiada Manifest V3 para Pipe Engine)
- Origem: src/mod-automate/runtime/pipe-mv3-bridge.js
- Hash: 4383df3d6c539ff9ef2a034815459c44
- Sign: daae5949f4f967ef1526d3e17b709fb0e42f8ae4a3df05200c2d92c2abff8770
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/pipe-mv3-bridge.js
 * - Classe Exportada: JusGovMarcaPipeMv3Bridge (self.JusGovMarcaPipeMv3Bridge)
 * - Responsabilidade: Roteador central de comandos privilegiados do Service Worker (Categorias 69..86,
 *   multi-aba, downloads, DNR, CDP, cookies, Offscreen, webNavigation, pageCapture, sessions, bookmarks,
 *   history, omnibox, browsingData, power, system e nativeMessaging) — 100% CSP MV3-safe (zero eval).
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ADR-115.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovMarcaPipeMv3Bridge = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    let _regraDnrSeq = 20000;
    const _omniboxComandos = new Map();
    const _urlTriggers = new Map();
    let _urlTriggerSeq = 1;

    /* ADR-117: Mapa dinâmico de permissões por comando MV3 (desabilita automaticamente o que não consta no manifest.json) */
    const PERMISSOES_POR_COMANDO = Object.freeze({"tab_create": ["tabs"], "tab_close": ["tabs"], "tab_group": ["tabs", "tabGroups"], "tab_capture_visible": ["tabs"], "tab_discard": ["tabs"], "tab_mute": ["tabs"], "chrome_download": ["downloads"], "wait_download_complete": ["downloads"], "download_search": ["downloads"], "net_block_urls": ["declarativeNetRequest"], "net_set_headers": ["declarativeNetRequest"], "net_clear_dynamic_rules": ["declarativeNetRequest"], "trusted_click": ["debugger"], "trusted_type": ["debugger"], "cdp_print_pdf": ["debugger"], "cdp_emulate_device": ["debugger"], "chrome_get_cookie": ["cookies"], "chrome_set_cookie": ["cookies"], "exec_main_world": ["scripting"], "ext_storage_sync_set": ["storage"], "ext_storage_sync_get": ["storage"], "sidepanel_open": ["sidePanel"], "context_menu_add": ["contextMenus"], "chrome_notify": ["notifications"], "page_action_rule": ["declarativeContent"], "alarm_create": ["alarms"], "alarm_clear": ["alarms"], "offscreen_exec": ["offscreen"], "nav_get_all_frames": ["webNavigation"], "exec_in_frame_id": ["scripting"], "wait_navigation_committed": ["webNavigation"], "capture_mhtml_blob": ["pageCapture"], "save_page_snapshot": ["pageCapture"], "session_restore_last": ["sessions"], "session_recent_closed": ["sessions"], "history_search": ["history"], "bookmark_add": ["bookmarks"], "bookmark_search": ["bookmarks"], "omnibox_set_suggestion": ["omnibox"], "omnibox_on_command": ["omnibox"], "clear_site_data": ["browsingData"], "clear_recent_cache": ["browsingData"], "keep_awake": ["power"], "system_info": ["system.cpu", "system.memory"], "native_send": ["nativeMessaging"], "native_exec": ["nativeMessaging"], "cdp_network_capture": ["debugger"], "cdp_get_response_body": ["debugger"]});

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
        if (!chromeApi || !chromeApi[prop]) {
            throw new Error(`API chrome.${prop} indisponível. Conceda a permissão opcional "${nomePermissao || prop}" nas opções do JusGovBR.`);
        }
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
        const dbg = exigirApi(chromeApi, 'debugger', 'debugger');
        const target = { tabId };
        let anexado = false;
        try {
            await dbg.attach(target, '1.3');
            anexado = true;
            return await fn(dbg, target);
        } finally {
            if (anexado) {
                try { await dbg.detach(target); } catch (_) { }
            }
        }
    }

    async function blobParaDataUrl(blob) {
        if (!blob) return '';
        if (typeof FileReader !== 'undefined') {
            return await new Promise((res, rej) => {
                const fr = new FileReader();
                fr.onloadend = () => res(String(fr.result || ''));
                fr.onerror = rej;
                fr.readAsDataURL(blob);
            });
        }
        const ab = await blob.arrayBuffer();
        let bin = '';
        new Uint8Array(ab).forEach((b) => { bin += String.fromCharCode(b); });
        return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
    }

    const HANDLERS = {
        /* --- 69. Abas e Grupos --- */
        async tab_create({ chromeApi, input, args }) {
            const url = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? input : String(args[0] || 'about:blank');
            const active = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? (args[0] ?? true) : (args[1] ?? true);
            const pinned = (typeof input === 'string' && /^https?:\/\//i.test(input)) ? (args[1] ?? false) : (args[2] ?? false);
            const tab = await chromeApi.tabs.create({ url, active: Boolean(active), pinned: Boolean(pinned) });
            return { id: tab.id, url: tab.url || url, title: tab.title || '' };
        },
        async tab_close({ chromeApi, input, args, sender }) {
            const alvo = args[0] ?? input ?? (sender && sender.tab && sender.tab.id);
            if (alvo === undefined || alvo === null) throw new Error('ID de aba ausente em tab_close.');
            await chromeApi.tabs.remove(alvo);
            return true;
        },
        async tab_group({ chromeApi, input, args, sender }) {
            const tabIds = Array.isArray(input) ? input : [await resolverTabId(chromeApi, sender, input)];
            const title = String(args[0] || 'JusGovBR');
            const color = String(args[1] || 'blue');
            const gid = await chromeApi.tabs.group({ tabIds });
            if (chromeApi.tabGroups && typeof chromeApi.tabGroups.update === 'function') {
                await chromeApi.tabGroups.update(gid, { title, color });
            }
            return gid;
        },
        async tab_capture_visible({ chromeApi, args, sender }) {
            const format = args[0] === 'jpeg' ? 'jpeg' : 'png';
            const winId = (sender && sender.tab && sender.tab.windowId) ?? chromeApi.windows.WINDOW_ID_CURRENT;
            return await chromeApi.tabs.captureVisibleTab(winId, { format });
        },
        async tab_discard({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender, args[0] ?? input);
            await chromeApi.tabs.discard(tabId);
            return true;
        },
        async tab_mute({ chromeApi, input, args, sender }) {
            const muted = Boolean(args[0] ?? input ?? true);
            const tabId = await resolverTabId(chromeApi, sender);
            await chromeApi.tabs.update(tabId, { muted });
            return muted;
        },

        /* --- 70. Downloads Gerenciados --- */
        async chrome_download({ chromeApi, input, args }) {
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            return await dl.download({ url: String(input || ''), filename: args[0] || undefined, conflictAction: args[1] || 'uniquify' });
        },
        async wait_download_complete({ chromeApi, input, args }) {
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const dlId = Number(args[0] ?? input);
            const timeoutMs = Math.max(1000, Number(args[1] ?? 30000));
            const [exist] = await dl.search({ id: dlId });
            if (exist && exist.state === 'complete') return { id: exist.id, filename: exist.filename, fileSize: exist.fileSize, state: exist.state };
            if (exist && exist.state === 'interrupted') throw new Error(`Download ${dlId} interrompido: ${exist.error || 'erro'}`);
            return await new Promise((resolve, reject) => {
                const tm = setTimeout(() => { dl.onChanged.removeListener(onCh); reject(new Error(`Timeout aguardando download ${dlId}`)); }, timeoutMs);
                const onCh = (delta) => {
                    if (delta.id !== dlId || !delta.state) return;
                    if (delta.state.current === 'complete') {
                        clearTimeout(tm); dl.onChanged.removeListener(onCh);
                        dl.search({ id: dlId }).then(([it]) => resolve({ id: it.id, filename: it.filename, fileSize: it.fileSize, state: it.state }));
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
            const q = typeof input === 'string' ? input : (args[0] || '');
            const limit = Number(typeof input === 'string' ? (args[0] ?? 10) : (args[1] ?? 10));
            return await dl.search({ query: q ? [q] : undefined, limit, orderBy: ['-startTime'] });
        },

        /* --- 71. Rede e DeclarativeNetRequest --- */
        async net_block_urls({ chromeApi, input, args }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            const pats = Array.isArray(input) ? input : (Array.isArray(args[0]) ? args[0] : [String(input || '')]);
            const addRules = pats.filter(Boolean).map((urlFilter) => ({ id: _regraDnrSeq++, priority: 1, action: { type: 'block' }, condition: { urlFilter } }));
            if (addRules.length) await dnr.updateDynamicRules({ addRules });
            return true;
        },
        async net_set_headers({ chromeApi, input, args }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            const hdrs = (typeof input === 'object' && input !== null) ? input : (args[1] || {});
            const urlFilter = String(args[0] || '*://*/*');
            const requestHeaders = Object.entries(hdrs).map(([header, value]) => ({ header, operation: 'set', value: String(value) }));
            await dnr.updateDynamicRules({ addRules: [{ id: _regraDnrSeq++, priority: 2, action: { type: 'modifyHeaders', requestHeaders }, condition: { urlFilter } }] });
            return true;
        },
        async net_clear_dynamic_rules({ chromeApi }) {
            const dnr = exigirApi(chromeApi, 'declarativeNetRequest', 'declarativeNetRequest');
            const exist = await dnr.getDynamicRules();
            if (exist.length) await dnr.updateDynamicRules({ removeRuleIds: exist.map((r) => r.id) });
            return true;
        },

        /* --- 72. Chrome DevTools Protocol (CDP) --- */
        async trusted_click({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const coords = args[0] ?? input;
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
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                await dbg.sendCommand(target, 'Input.insertText', { text: String(args[0] ?? '') });
                return true;
            });
        },
        async cdp_print_pdf({ chromeApi, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                const { data } = await dbg.sendCommand(target, 'Page.printToPDF', { landscape: Boolean(args[0]), printBackground: true, preferCSSPageSize: true });
                return `data:application/pdf;base64,${data}`;
            });
        },
        async cdp_emulate_device({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const preset = args[0] ?? input;
            const perfis = { mobile: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }, tablet: { width: 820, height: 1180, deviceScaleFactor: 2, mobile: true }, desktop: { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false } };
            const m = typeof preset === 'string' ? (perfis[preset] || perfis.desktop) : preset;
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                await dbg.sendCommand(target, 'Emulation.setDeviceMetricsOverride', m);
                return true;
            });
        },

        /* --- 73. Cookies, Contexto MAIN (CSP-Safe ZERO new Function!) e Sync Storage --- */
        async chrome_get_cookie({ chromeApi, input, args }) {
            const ck = exigirApi(chromeApi, 'cookies', 'cookies');
            const name = typeof input === 'string' ? input : String(args[1] || '');
            const url = String(args[0] || '');
            return await ck.get({ url, name });
        },
        async chrome_set_cookie({ chromeApi, input, args }) {
            const ck = exigirApi(chromeApi, 'cookies', 'cookies');
            return await ck.set((typeof input === 'object' && input !== null) ? input : args[0]);
        },
        async exec_main_world({ chromeApi, input, args, sender }) {
            /* ROOT-00 / ADR-115: Leitura segura de propriedade window.* ou invocação de função pré-registrada em world:"MAIN" — ZERO eval / ZERO new Function */
            const tabId = await resolverTabId(chromeApi, sender);
            const caminhoOuFn = String((typeof input === 'string' && input) ? input : (args[0] || '')).trim();
            const fnArgs = Array.isArray(args[1]) ? args[1] : (Array.isArray(args[0]) ? args[0] : []);
            const res = await chromeApi.scripting.executeScript({
                target: { tabId },
                world: 'MAIN',
                func: (pathRaw, argList) => {
                    const clean = String(pathRaw || '').replace(/^window\./, '').replace(/\?\./g, '.').trim();
                    if (!clean) return undefined;
                    if (window.__JUSGOV_MAIN_FNS__ && typeof window.__JUSGOV_MAIN_FNS__[clean] === 'function') {
                        return window.__JUSGOV_MAIN_FNS__[clean](...(argList || []));
                    }
                    if (!/^[A-Za-z_$][A-Za-z0-9_$.]*$/.test(clean)) {
                        throw new Error('ROOT-00 (CSP MV3): exec_main_world aceita apenas caminhos seguros de propriedade (ex: "RichFaces.ui") ou funções pré-registradas em window.__JUSGOV_MAIN_FNS__.');
                    }
                    const segs = clean.split('.');
                    let pai = window, cur = window;
                    for (let i = 0; i < segs.length; i++) {
                        if (cur === null || cur === undefined) return undefined;
                        pai = cur; cur = cur[segs[i]];
                    }
                    if (typeof cur === 'function') return cur.apply(pai, argList || []);
                    return cur;
                },
                args: [caminhoOuFn, fnArgs]
            });
            return res && res[0] ? res[0].result : undefined;
        },
        async ext_storage_sync_set({ chromeApi, input, args }) {
            const k = String(args[0] || ''); if (!k) return input;
            await chromeApi.storage.sync.set({ [k]: input });
            return input;
        },
        async ext_storage_sync_get({ chromeApi, input, args }) {
            const k = typeof input === 'string' ? input : String(args[0] || '');
            const fb = typeof input === 'string' ? (args[0] ?? null) : (args[1] ?? null);
            const r = await chromeApi.storage.sync.get(k);
            return r[k] !== undefined ? r[k] : fb;
        },

        /* --- 74. Interface Nativa da Extensão --- */
        async badge_set({ chromeApi, input, args, sender }) {
            const text = String(input ?? '').slice(0, 4);
            const color = String(args[0] || '#1a73e8');
            const tabId = sender && sender.tab ? sender.tab.id : undefined;
            await chromeApi.action.setBadgeText({ text, tabId });
            await chromeApi.action.setBadgeBackgroundColor({ color, tabId });
            return input;
        },
        async sidepanel_open({ chromeApi, sender }) {
            const sp = exigirApi(chromeApi, 'sidePanel', 'sidePanel');
            const windowId = (sender && sender.tab && sender.tab.windowId) ?? (await chromeApi.windows.getCurrent()).id;
            await sp.open({ windowId });
            return true;
        },
        async context_menu_add({ chromeApi, args }) {
            const cm = exigirApi(chromeApi, 'contextMenus', 'contextMenus');
            const [id, title, contexts = ['selection']] = args;
            await new Promise((res) => cm.create({ id: String(id), title: String(title), contexts }, () => { if (chromeApi.runtime) void chromeApi.runtime.lastError; res(); }));
            return true;
        },
        async chrome_notify({ chromeApi, input, args }) {
            const nf = exigirApi(chromeApi, 'notifications', 'notifications');
            const title = String(args[0] || 'JusGovBR');
            const message = (typeof input === 'string' && input) ? input : String(args[1] || '');
            const iconUrl = String(args[2] || chromeApi.runtime.getURL('src/ico/icon128.png'));
            return await new Promise((res) => nf.create({ type: 'basic', iconUrl, title, message }, (id) => res(id)));
        },
        async page_action_rule({ chromeApi, args }) {
            const dc = exigirApi(chromeApi, 'declarativeContent', 'declarativeContent');
            const cond = { pageUrl: { urlContains: String(args[0] || '') } };
            if (args[1]) cond.css = [String(args[1])];
            await dc.onPageChanged.removeRules(undefined);
            await dc.onPageChanged.addRules([{ conditions: [new dc.PageStateMatcher(cond)], actions: [new dc.ShowAction()] }]);
            return true;
        },

        /* --- 75. Alarmes e Offscreen --- */
        async alarm_create({ chromeApi, args }) {
            const al = exigirApi(chromeApi, 'alarms', 'alarms');
            const info = { delayInMinutes: Math.max(0.1, Number(args[1] ?? 1)) };
            if (args[2] !== undefined) info.periodInMinutes = Math.max(0.1, Number(args[2]));
            await al.create(String(args[0] || 'pipe_alarm'), info);
            return true;
        },
        async alarm_clear({ chromeApi, input, args }) {
            const al = exigirApi(chromeApi, 'alarms', 'alarms');
            return await al.clear(String(args[0] ?? input));
        },
        async offscreen_exec({ chromeApi, input, args }) {
            const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
            if (!mgr) throw new Error('JusGovOffscreenManager indisponível.');
            const taskType = String(args[0] || '');
            const payload = args[1] !== undefined ? args[1] : input;
            return await mgr.enviarParaModulo('dom_parser', 'OFFSCREEN_PIPE_TASK', { taskType, payload }, chromeApi);
        },

        /* --- 76. WebNavigation & Frames --- */
        async nav_get_all_frames({ chromeApi, args, sender }) {
            const wn = exigirApi(chromeApi, 'webNavigation', 'webNavigation');
            const tabId = await resolverTabId(chromeApi, sender, args[0]);
            return await wn.getAllFrames({ tabId });
        },
        async exec_in_frame_id({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const frameId = Number(typeof input === 'number' ? input : args[0]);
            const pipeExpr = String(typeof input === 'number' ? args[0] : args[1]);
            const res = await chromeApi.scripting.executeScript({
                target: { tabId, frameIds: [frameId] },
                func: async (expr) => {
                    const PA = (typeof window !== 'undefined' && window.JusGovMarcaPipeAsync) || null;
                    if (!PA || typeof PA.avaliarPipelineAsync !== 'function') throw new Error('PipeAsync não carregado neste frame.');
                    return await PA.avaliarPipelineAsync(expr);
                },
                args: [pipeExpr]
            });
            return res && res[0] ? res[0].result : undefined;
        },
        async wait_navigation_committed({ chromeApi, input, args, sender }) {
            const wn = exigirApi(chromeApi, 'webNavigation', 'webNavigation');
            const tabId = await resolverTabId(chromeApi, sender);
            const pat = typeof input === 'string' ? input : String(args[0] || '');
            const timeoutMs = Math.max(500, Number(typeof input === 'string' ? (args[0] ?? 15000) : (args[1] ?? 15000)));
            return await new Promise((resolve, reject) => {
                const tm = setTimeout(() => { wn.onCompleted.removeListener(onC); reject(new Error(`Timeout aguardando navegação para "${pat}"`)); }, timeoutMs);
                const onC = (det) => {
                    if (det.tabId !== tabId) return;
                    if (!pat || String(det.url || '').includes(pat)) { clearTimeout(tm); wn.onCompleted.removeListener(onC); resolve(true); }
                };
                wn.onCompleted.addListener(onC);
            });
        },

        /* --- 77. PageCapture (MHTML) --- */
        async capture_mhtml_blob({ chromeApi, args, sender }) {
            const pc = exigirApi(chromeApi, 'pageCapture', 'pageCapture');
            const tabId = await resolverTabId(chromeApi, sender, args[0]);
            const blob = await new Promise((res) => pc.saveAsMHTML({ tabId }, res));
            return await blobParaDataUrl(blob);
        },
        async save_page_snapshot({ chromeApi, input, args, sender }) {
            const pc = exigirApi(chromeApi, 'pageCapture', 'pageCapture');
            const dl = exigirApi(chromeApi, 'downloads', 'downloads');
            const tabId = await resolverTabId(chromeApi, sender);
            const filename = String(typeof input === 'string' ? input : (args[0] || `snapshot_${Date.now()}.mhtml`));
            const blob = await new Promise((res) => pc.saveAsMHTML({ tabId }, res));
            const dataUrl = await blobParaDataUrl(blob);
            await dl.download({ url: dataUrl, filename, conflictAction: 'uniquify' });
            return true;
        },

        /* --- 78. Sessions --- */
        async session_restore_last({ chromeApi }) { return await exigirApi(chromeApi, 'sessions', 'sessions').restore(); },
        async session_recent_closed({ chromeApi, input, args }) {
            const ss = exigirApi(chromeApi, 'sessions', 'sessions');
            const maxResults = Math.min(25, Math.max(1, Number(typeof input === 'number' ? input : (args[0] ?? 10))));
            const list = await ss.getRecentlyClosed({ maxResults });
            return list.map((s) => ({
                sessionId: (s.tab && s.tab.sessionId) || (s.window && s.window.sessionId) || '',
                title: (s.tab && s.tab.title) || `Janela (${(s.window && s.window.tabs && s.window.tabs.length) || 0} abas)`,
                url: (s.tab && s.tab.url) || (s.window && s.window.tabs && s.window.tabs[0] && s.window.tabs[0].url) || '',
                lastModified: s.lastModified
            }));
        },

        /* --- 79. Bookmarks & History --- */
        async history_search({ chromeApi, input, args }) {
            const hi = exigirApi(chromeApi, 'history', 'history');
            const text = typeof input === 'string' ? input : String(args[0] || '');
            const days = Number(typeof input === 'string' ? (args[0] ?? 30) : (args[1] ?? 30));
            const maxResults = Number(typeof input === 'string' ? (args[1] ?? 20) : (args[2] ?? 20));
            return await hi.search({ text, startTime: Date.now() - days * 86400000, maxResults });
        },
        async bookmark_add({ chromeApi, input, args }) {
            const bm = exigirApi(chromeApi, 'bookmarks', 'bookmarks');
            const url = String(input || ''), title = String(args[0] || url), folderName = args[1] ? String(args[1]) : '';
            let parentId = '1';
            if (folderName) {
                const found = await bm.search({ title: folderName });
                const pasta = found.find((b) => !b.url);
                parentId = pasta ? pasta.id : (await bm.create({ parentId: '1', title: folderName })).id;
            }
            return await bm.create({ parentId, title, url });
        },
        async bookmark_search({ chromeApi, input, args }) {
            return await exigirApi(chromeApi, 'bookmarks', 'bookmarks').search(typeof input === 'string' ? input : String(args[0] || ''));
        },

        /* --- 80. Omnibox --- */
        async omnibox_set_suggestion({ chromeApi, input, args }) {
            const om = exigirApi(chromeApi, 'omnibox', 'omnibox');
            om.setDefaultSuggestion({ description: String(typeof input === 'string' ? input : (args[0] || '')) });
            return true;
        },
        async omnibox_on_command({ input, args }) {
            const pref = String(typeof input === 'string' ? input : (args[0] || '')).trim();
            const expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || '')).trim();
            if (pref && expr) _omniboxComandos.set(pref.toLowerCase(), expr);
            return true;
        },

        /* --- 81. BrowsingData --- */
        async clear_site_data({ chromeApi, input, args }) {
            const bd = exigirApi(chromeApi, 'browsingData', 'browsingData');
            const origin = typeof input === 'string' ? input : String(args[0] || '');
            const tipos = Array.isArray(args[0]) ? args[0] : (Array.isArray(args[1]) ? args[1] : ['cache', 'localStorage']);
            const mapa = {}; tipos.forEach((t) => { mapa[String(t)] = true; });
            await bd.remove({ origins: [origin] }, mapa);
            return true;
        },
        async clear_recent_cache({ chromeApi, input, args }) {
            const bd = exigirApi(chromeApi, 'browsingData', 'browsingData');
            const mins = Number(typeof input === 'number' ? input : (args[0] ?? 15));
            await bd.removeCache({ since: Date.now() - mins * 60000 });
            return true;
        },

        /* --- 82. Power, Windows & System --- */
        async keep_awake({ chromeApi, input, args }) {
            const pw = exigirApi(chromeApi, 'power', 'power');
            const modo = String(typeof input === 'string' ? input : (args[0] || 'system')).toLowerCase();
            if (modo === 'off') pw.releaseKeepAwake(); else pw.requestKeepAwake(modo === 'display' ? 'display' : 'system');
            return true;
        },
        async window_popup({ chromeApi, input, args }) {
            const url = typeof input === 'string' ? input : String(args[0] || 'about:blank');
            const width = Number(typeof input === 'string' ? (args[0] ?? 900) : (args[1] ?? 900));
            const height = Number(typeof input === 'string' ? (args[1] ?? 700) : (args[2] ?? 700));
            const w = await chromeApi.windows.create({ url, type: 'popup', width, height });
            return { id: w.id, width: w.width, height: w.height };
        },
        async system_info({ chromeApi }) {
            const sys = exigirApi(chromeApi, 'system', 'system.cpu / system.memory');
            const cpu = (sys.cpu && typeof sys.cpu.getInfo === 'function') ? await sys.cpu.getInfo() : {};
            const mem = (sys.memory && typeof sys.memory.getInfo === 'function') ? await sys.memory.getInfo() : {};
            return {
                cpu: { archName: cpu.archName || '', modelName: cpu.modelName || '', numOfProcessors: cpu.numOfProcessors || 0 },
                memory: { capacityMB: Math.round((mem.capacity || 0) / 1048576), availableCapacityMB: Math.round((mem.availableCapacity || 0) / 1048576) }
            };
        },

        /* --- 84. Native Messaging --- */
        async native_send({ chromeApi, input, args }) {
            if (!chromeApi.runtime || typeof chromeApi.runtime.sendNativeMessage !== 'function') throw new Error('Permissão opcional "nativeMessaging" necessária.');
            return await chromeApi.runtime.sendNativeMessage(String(args[0] || ''), args[1] !== undefined ? args[1] : input);
        },
        async native_exec({ chromeApi, args }) {
            if (!chromeApi.runtime || typeof chromeApi.runtime.sendNativeMessage !== 'function') throw new Error('Permissão opcional "nativeMessaging" necessária.');
            return await chromeApi.runtime.sendNativeMessage(String(args[0] || ''), { command: String(args[1] || ''), args: Array.isArray(args[2]) ? args[2] : [] });
        },

        /* --- 86. CDP Network Capture --- */
        async cdp_network_capture({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const urlFilter = typeof input === 'string' ? input : String(args[0] || '');
            const durMs = Math.max(500, Number(typeof input === 'string' ? (args[0] ?? 4000) : (args[1] ?? 4000)));
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                await dbg.sendCommand(target, 'Network.enable');
                const cap = [], pend = new Map();
                const onEv = (src, met, par) => {
                    if (src.tabId !== tabId) return;
                    if (met === 'Network.requestWillBeSent' && (!urlFilter || String(par.request.url || '').includes(urlFilter))) {
                        pend.set(par.requestId, { requestId: par.requestId, url: par.request.url, method: par.request.method, start: par.timestamp });
                    } else if (met === 'Network.responseReceived' && pend.has(par.requestId)) {
                        const r = pend.get(par.requestId);
                        cap.push({ requestId: r.requestId, url: r.url, method: r.method, status: par.response.status, mimeType: par.response.mimeType, durationMs: Math.round((par.timestamp - r.start) * 1000) });
                    }
                };
                dbg.onEvent.addListener(onEv);
                await new Promise((r) => setTimeout(r, durMs));
                dbg.onEvent.removeListener(onEv);
                return cap;
            });
        },
        async cdp_get_response_body({ chromeApi, input, args, sender }) {
            const tabId = await resolverTabId(chromeApi, sender);
            const reqId = String(args[0] ?? input);
            return await comDebugger(chromeApi, tabId, async (dbg, target) => {
                const res = await dbg.sendCommand(target, 'Network.getResponseBody', { requestId: reqId });
                return res.base64Encoded ? atob(res.body) : res.body;
            });
        },

        /* --- 34 & 44: Screenshot recortado de elemento + Orquestração Multi-Aba + Gatilhos --- */
        async screenshot_element({ chromeApi, input, sender }) {
            const winId = (sender && sender.tab && sender.tab.windowId) ?? chromeApi.windows.WINDOW_ID_CURRENT;
            const fullPng = await chromeApi.tabs.captureVisibleTab(winId, { format: 'png' });
            const rect = input && input.rect ? input.rect : null;
            const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
            if (rect && mgr && rect.width > 0 && rect.height > 0) {
                const cropped = await mgr.enviarParaModulo('dom_parser', 'OFFSCREEN_PIPE_TASK', { taskType: 'crop_screenshot', payload: { dataUrl: fullPng, rect } }, chromeApi);
                if (typeof cropped === 'string' && cropped.startsWith('data:image/')) return cropped;
            }
            return fullPng;
        },
        async run_in_tab({ chromeApi, input, args }) {
            const pat = typeof input === 'string' ? input : String(args[0] || '');
            const expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || ''));
            const abas = await chromeApi.tabs.query({});
            const alvo = abas.find((t) => String(t.url || '').includes(pat) || String(t.title || '').includes(pat));
            if (!alvo || typeof alvo.id !== 'number') throw new Error(`Nenhuma aba aberta corresponde a "${pat}".`);
            const res = await chromeApi.scripting.executeScript({
                target: { tabId: alvo.id },
                func: async (e) => {
                    const PA = (typeof window !== 'undefined' && window.JusGovMarcaPipeAsync) || null;
                    if (!PA) throw new Error('PipeAsync indisponível na aba alvo.');
                    return await PA.avaliarPipelineAsync(e);
                },
                args: [expr]
            });
            return res && res[0] ? res[0].result : undefined;
        },
        async collect_all_tabs({ chromeApi, input, args }) {
            const pat = typeof input === 'string' ? input : String(args[0] || '');
            const expr = String(typeof input === 'string' ? (args[0] || '') : (args[1] || ''));
            const abas = (await chromeApi.tabs.query({})).filter((t) => !pat || String(t.url || '').includes(pat) || String(t.title || '').includes(pat));
            const out = [];
            for (const t of abas) {
                if (typeof t.id !== 'number' || !/^https?:\/\//i.test(t.url || '')) continue;
                try {
                    const r = await chromeApi.scripting.executeScript({
                        target: { tabId: t.id },
                        func: async (e) => { const PA = window.JusGovMarcaPipeAsync; return PA ? await PA.avaliarPipelineAsync(e) : null; },
                        args: [expr]
                    });
                    if (r && r[0] && r[0].result !== undefined) out.push(r[0].result);
                } catch (_) { }
            }
            return out;
        },
        async on_url_match({ input, args }) {
            const id = 'url_trg_' + (_urlTriggerSeq++);
            _urlTriggers.set(id, { regex: String(typeof input === 'string' ? input : (args[0] || '')), expr: String(typeof input === 'string' ? (args[0] || '') : (args[1] || '')) });
            return id;
        },
        async schedule_every({ chromeApi, input, args }) {
            const al = exigirApi(chromeApi, 'alarms', 'alarms');
            const seg = Math.max(60, Number(typeof input === 'number' ? input : (args[0] ?? 300)));
            const expr = String(typeof input === 'number' ? (args[0] || '') : (args[1] || ''));
            const nm = 'pipe_sched_' + Date.now().toString(36);
            await chromeApi.storage.local.set({ ['alarm_pipe::' + nm]: { expression: expr, intervalSec: seg } });
            await al.create(nm, { delayInMinutes: seg / 60, periodInMinutes: seg / 60 });
            return nm;
        }
    };

    class JusGovMarcaPipeMv3Bridge {
        static get NULL_OBJECT() {
            return Object.freeze({
                executarComando: async () => ({ ok: false, error: 'Bridge MV3 indisponível.' }),
                listarComandos: () => [],
                obterComandoOmnibox: () => null,
                obterGatilhosUrl: () => [],
                obterCapacidadesManifest: () => new Set(),
                comandoPermitidoNoManifest: () => ({ permitido: true, faltantes: [] })
            });
        }

        static listarComandos() { return Object.keys(HANDLERS).sort(); }
        static obterComandoOmnibox(prefixo) { return _omniboxComandos.get(String(prefixo || '').toLowerCase()) || null; }
        static obterGatilhosUrl() { return Array.from(_urlTriggers.entries()).map(([id, cfg]) => Object.assign({ id }, cfg)); }
        static obterCapacidadesManifest(chromeApi) { return obterCapacidadesManifest(chromeApi); }
        static comandoPermitidoNoManifest(cmd, chromeApi) { return comandoPermitidoNoManifest(cmd, chromeApi); }

        static async executarComando(comandoBruto, input, args = [], sender = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const PipeSync = (root && root.JusGovMarcaPipeEngine) || null;
            const en = PipeSync ? PipeSync.normalizarNomeEn(comandoBruto) : String(comandoBruto || '').trim().toLowerCase();
            const fn = HANDLERS[en];
            if (!fn) return { ok: false, error: `Comando MV3 desconhecido: "${comandoBruto}"` };
            const gateMf = comandoPermitidoNoManifest(en, chromeApi);
            if (!gateMf.permitido) {
                return {
                    ok: false,
                    desabilitadaManifest: true,
                    permissoesFaltantes: gateMf.faltantes,
                    error: `Função "${en}" desabilitada dinamicamente: permissão "${gateMf.faltantes.join(', ')}" não declarada no manifest.json.`
                };
            }
            try {
                const result = await fn({ chromeApi, input, args: Array.isArray(args) ? args : [], sender });
                return { ok: true, result };
            } catch (err) {
                return { ok: false, error: String((err && err.message) || err) };
            }
        }
    }

    return JusGovMarcaPipeMv3Bridge;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "pipe_mv3_bridge";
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
            origem: "src/mod-automate/runtime/pipe-mv3-bridge.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
