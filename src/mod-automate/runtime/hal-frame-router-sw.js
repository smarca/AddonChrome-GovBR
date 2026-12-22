/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/hal-frame-router-sw.js
- Hash: 446b7dbdd9750afecc77652d527db01d
- Sign: 6801709106111129109ccd3a9e74a819a1bcc58f034871826d7fe7a7084da5da
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/hal-frame-router-sw.js
 * - Classe Exportada: HalFrameRouterSw (self.JusGovHalFrameRouterSw) extends BaseModulo
 * - Responsabilidade: Roteador cross-origin isolado no Service Worker (Safe-Delete ROOT-22 / BETA-03)
 *   para HAL_EXEC_FRAME, HAL_DIALOG_EXEC, HAL_TAB_GET_ZOOM/SET_ZOOM/RELOAD e HAL_RECT_GLOBAL_CROSS_ORIGIN,
 *   tradução recursiva h@tab:frame:h_N, watchersPorChave em storage.session (nomes WIT e de driver),
 *   framesPorSubtela, filtro !subtela.excluirRotas, ausência multi-frame em notExists/waitGone e retry wait*.
 * - Referências: ARQ-142, ADR-181 (Onda 1 / Parte 1.2), ROOT-00, ROOT-22, BETA-03, ENG-00, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { if (root && typeof root.JusGovHalFrameRouterSw === 'function') return; root.JusGovHalFrameRouterSw = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    const BasePai = (root && typeof root.JusGovBaseModulo === 'function') ? root.JusGovBaseModulo : class BaseFallback { constructor(n) { this._nome = n || 'HalFrameRouterSw'; } inicializar() { return true; } destruir() { return true; } };
    const CHAVE_WATCHERS_SESSION = 'jusgovHalWatchersPorChaveV1';
    const RX_HANDLE_QUAL = /^h@(\d+):(\d+):(h_\d+)$/;
    const RX_HANDLE_LOCAL = /^h_\d+$/;
    const OPS_AUSENCIA = new Set(['web.notExists', 'web.waitGone', 'web.waitDisappear', 'dom.waitGone']);
    const ACOES_AUTOMATE_SW = new Set(['AUTOMATE_TAREFA_GLOBAL_REGISTRAR', 'AUTOMATE_TAREFA_GLOBAL_ATUALIZAR', 'AUTOMATE_TAREFA_GLOBAL_PARAR', 'AUTOMATE_TAREFA_GLOBAL_LISTAR', 'AUTOMATE_FOCAR_TAB_E_CONSOLE', 'AUTOMATE_BROADCAST_ABA', 'AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO', 'AUTOMATE_GLOBAL_STATUS', 'AUTOMATE_GLOBAL_EXCLUIR']);
    const NULL_HAL_ROUTER = Object.freeze({ tratarMensagemHal: async () => ({ ok: false, erro: 'hal_router_indisponivel' }), possuiHandlerAutomateSw: () => false, tratarMensagemAutomateSw: () => false, invalidarFrame: () => false, podarAba: () => false, liberarBloqueiosPorTabId: () => 0 });

    class HalFrameRouterSw extends BasePai {
        #deps; #watchers = Object.create(null); #watchersHidratados = false; #tarefasHidratadas = false;
        constructor(deps = {}) { super('HalFrameRouterSw'); this.#deps = deps || {}; this._tarefasGlobaisAtivas = new Map(); }
        static get NULL_OBJECT() { return NULL_HAL_ROUTER; }
        #api(nome) { const fn = this.#deps && this.#deps[nome]; return typeof fn === 'function' ? fn() : fn; }
        #depFn(nome) { const fn = this.#deps && this.#deps[nome]; return typeof fn === 'function' ? fn : null; }
        async #garantirWatchers() {
            if (this.#watchersHidratados) return;
            this.#watchersHidratados = true;
            try { if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) { const d = await chrome.storage.session.get(CHAVE_WATCHERS_SESSION); if (d && d[CHAVE_WATCHERS_SESSION] && typeof d[CHAVE_WATCHERS_SESSION] === 'object') Object.assign(this.#watchers, d[CHAVE_WATCHERS_SESSION]); } } catch (_) { }
        }
        #persistirWatchers() { try { if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) chrome.storage.session.set({ [CHAVE_WATCHERS_SESSION]: Object.assign({}, this.#watchers) }).catch(() => { }); } catch (_) { } }
        invalidarFrame(tabId, frameId) {
            const tId = Number(tabId || 0), fId = Number(frameId), sessoes = this.#api('obterSessoes');
            let altSes = false;
            if (sessoes && typeof sessoes.forEach === 'function') {
                sessoes.forEach((ses) => {
                    if (!ses || !ses.framesPorSubtela) return;
                    Object.keys(ses.framesPorSubtela).forEach((subId) => {
                        const reg = ses.framesPorSubtela[subId];
                        if (reg && Number(reg.tabId) === tId && (Number.isNaN(fId) || Number(reg.frameId) === fId)) { delete ses.framesPorSubtela[subId]; altSes = true; }
                    });
                });
            }
            if (altSes) { const p = this.#depFn('persistirSessoes'); if (p) p(); }
            let altW = false;
            Object.keys(this.#watchers).forEach((k) => { const w = this.#watchers[k]; if (w && Number(w.tabId) === tId && (Number.isNaN(fId) || Number(w.frameId) === fId)) { delete this.#watchers[k]; altW = true; } });
            if (altW) this.#persistirWatchers();
            return altSes || altW;
        }
        podarAba(tabId) { this.liberarBloqueiosPorTabId(tabId); return this.invalidarFrame(tabId, NaN); }
        possuiHandlerAutomateSw(acao) { return ACOES_AUTOMATE_SW.has(String(acao || '')); }
        async #garantirTarefasHidratadas() {
            if (this.#tarefasHidratadas) return;
            this.#tarefasHidratadas = true;
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
                    const st = await chrome.storage.session.get(['jusgovAutomateTarefasGlobais']).catch(() => ({}));
                    if (Array.isArray(st && st.jusgovAutomateTarefasGlobais)) {
                        st.jusgovAutomateTarefasGlobais.forEach((t) => { if (t && t.tarefaId && !this._tarefasGlobaisAtivas.has(t.tarefaId)) this._tarefasGlobaisAtivas.set(t.tarefaId, t); });
                    }
                }
            } catch (_) { }
        }
        _persistirTarefasGlobaisSessao() {
            try { if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) chrome.storage.session.set({ jusgovAutomateTarefasGlobais: Array.from(this._tarefasGlobaisAtivas.values()) }).catch(() => { }); } catch (_) { }
        }
        liberarBloqueiosPorTabId(tabId) {
            const idNum = Number(tabId || 0);
            if (!idNum) return 0;
            let removidas = 0;
            Array.from(this._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => { if (t && Number(t.tabOrigemId) === idNum) { this._tarefasGlobaisAtivas.delete(k); removidas++; } });
            if (removidas > 0) this._persistirTarefasGlobaisSessao();
            return removidas;
        }
        /* Parte 3.1 (ARQ-142 / ADR-189): Handlers SW migrados de automate-barra-status.js */
        tratarMensagemAutomateSw(request, sender, sendResponse) {
            if (!request || typeof request.acao !== 'string' || !ACOES_AUTOMATE_SW.has(request.acao)) return false;
            const acao = request.acao, enviarAba = this.#depFn('enviarAba');
            if (acao === 'AUTOMATE_TAREFA_GLOBAL_REGISTRAR' || acao === 'AUTOMATE_TAREFA_GLOBAL_ATUALIZAR') {
                (async () => {
                    await this.#garantirTarefasHidratadas();
                    const tabId = Number(request.tabId || (sender && sender.tab && sender.tab.id) || 0);
                    const openerId = Number((sender && sender.tab && sender.tab.openerTabId) || 0);
                    const ctxId = String(request.contextoId || 'padrao');
                    if (openerId > 0 && Array.from(this._tarefasGlobaisAtivas.values()).some((tEx) => tEx && Number(tEx.tabOrigemId) === openerId && tEx.contextoId === ctxId)) {
                        return { sucesso: true, ignoradoFilha: true, totalGlobais: this._tarefasGlobaisAtivas.size };
                    }
                    const chave = String(request.tarefaId || `${ctxId}:${tabId}`);
                    const prev = this._tarefasGlobaisAtivas.get(chave) || {};
                    const atual = Object.assign({ tarefaId: chave, contextoId: ctxId, contextoNome: String(request.contextoNome || ctxId), tabOrigemId: tabId, urlOrigem: String(request.urlOrigem || (sender && sender.tab && sender.tab.url) || ''), escopoExecucao: String(request.escopoExecucao || 'guia_mestre'), estado: 'executando', inicioTs: Date.now() }, prev, request.dados || {}, { estado: String(request.estado || prev.estado || 'executando'), atualizadoEm: Date.now() });
                    this._tarefasGlobaisAtivas.set(chave, atual);
                    this._persistirTarefasGlobaisSessao();
                    return { sucesso: true, tarefa: atual, totalGlobais: this._tarefasGlobaisAtivas.size };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: false }));
                return true;
            }
            if (acao === 'AUTOMATE_TAREFA_GLOBAL_PARAR') {
                (async () => {
                    await this.#garantirTarefasHidratadas();
                    const tabId = Number(request.tabId || (sender && sender.tab && sender.tab.id) || 0), ctxId = String(request.contextoId || '');
                    let removidas = 0;
                    Array.from(this._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => {
                        if (!t || (!ctxId && !tabId) || (ctxId && t.contextoId === ctxId) || (tabId && Number(t.tabOrigemId) === tabId)) { this._tarefasGlobaisAtivas.delete(k); removidas++; }
                    });
                    this._persistirTarefasGlobaisSessao();
                    return { sucesso: true, removidas, totalGlobais: this._tarefasGlobaisAtivas.size };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: false, removidas: 0 }));
                return true;
            }
            if (acao === 'AUTOMATE_TAREFA_GLOBAL_LISTAR') {
                (async () => {
                    await this.#garantirTarefasHidratadas();
                    const abas = (chrome.tabs && typeof chrome.tabs.query === 'function') ? await chrome.tabs.query({}).catch(() => []) : [];
                    const vivas = new Set((abas || []).filter((a) => a && a.id).map((a) => Number(a.id)));
                    let podadas = 0;
                    Array.from(this._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => { if (!t || (Number(t.tabOrigemId) > 0 && vivas.size > 0 && !vivas.has(Number(t.tabOrigemId)))) { this._tarefasGlobaisAtivas.delete(k); podadas++; } });
                    if (podadas > 0) this._persistirTarefasGlobaisSessao();
                    return { sucesso: true, ok: true, tarefas: Array.from(this._tarefasGlobaisAtivas.values()) };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: true, ok: true, tarefas: [] }));
                return true;
            }
            if (acao === 'AUTOMATE_FOCAR_TAB_E_CONSOLE') {
                const tid = Number(request.tabId || 0);
                if (!tid || !chrome.tabs) { sendResponse({ sucesso: false }); return false; }
                chrome.tabs.update(tid, { active: true }, (tUp) => {
                    if (tUp && tUp.windowId && chrome.windows) chrome.windows.update(tUp.windowId, { focused: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    sendResponse({ sucesso: !(chrome.runtime && chrome.runtime.lastError), tabId: tid });
                });
                return true;
            }
            if (acao === 'AUTOMATE_BROADCAST_ABA') {
                const tabId = Number(request.tabId || (sender && sender.tab && sender.tab.id) || 0);
                if (!tabId || !request.subAcao || typeof enviarAba !== 'function') { sendResponse({ sucesso: false }); return false; }
                enviarAba(tabId, Object.assign({ acao: String(request.subAcao) }, (request.payload && typeof request.payload === 'object') ? request.payload : {}), () => { if (chrome.runtime) void chrome.runtime.lastError; sendResponse({ sucesso: true }); });
                return true;
            }
            if (acao === 'AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO') {
                const tabOrig = Number((sender && sender.tab && sender.tab.id) || request.tabId || 0);
                const rotas = [].concat(Array.isArray(request.rotasFilhas) ? request.rotasFilhas : [], Array.isArray(request.urlsBase) ? request.urlsBase : []).filter(Boolean);
                (async () => {
                    const abas = (chrome.tabs && typeof chrome.tabs.query === 'function') ? await chrome.tabs.query({}).catch(() => []) : [];
                    const filhas = (abas || []).filter((a) => {
                        if (!a || !a.id || a.id === tabOrig) return false;
                        if (tabOrig > 0 && Number(a.openerTabId) === tabOrig) return true;
                        const u = String(a.url || '').toLowerCase();
                        return rotas.some((r) => u.includes(String(r).replace(/\*/g, '').toLowerCase()));
                    });
                    return { sucesso: true, qtd: filhas.length, resumos: filhas.map((a) => ({ tabId: a.id, titulo: a.title || '', url: a.url || '' })) };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: false, qtd: 0, resumos: [] }));
                return true;
            }
            if (acao === 'AUTOMATE_GLOBAL_STATUS') {
                (async () => {
                    const variaveis = {};
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                        const tudo = await chrome.storage.local.get(null).catch(() => ({}));
                        Object.keys(tudo || {}).forEach((k) => {
                            if (k.startsWith('jusgov_global_')) {
                                const nm = k.slice('jusgov_global_'.length);
                                variaveis['global:' + nm] = { nome: nm, valor: tudo[k], origem: 'storage_local' };
                            }
                        });
                    }
                    return { sucesso: true, ok: true, variaveis, globais: variaveis, total: Object.keys(variaveis).length };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: true, ok: true, variaveis: {}, globais: {}, total: 0 }));
                return true;
            }
            if (acao === 'AUTOMATE_GLOBAL_EXCLUIR') {
                (async () => {
                    const chRaw = String(request.chave || '').trim();
                    const nm = chRaw.replace(/^global:/i, '').replace(/^\$\$?_?/, '').trim();
                    if (!nm) return { sucesso: false, ok: false, chave: chRaw };
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                        await chrome.storage.local.remove(['jusgov_global_' + nm, 'jusgov_global_' + chRaw]).catch(() => { });
                    }
                    return { sucesso: true, ok: true, chave: chRaw };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ sucesso: false, ok: false }));
                return true;
            }
            return false;
        }
        #extrairHandle(args) {
            let alvo = null;
            const vis = (v) => {
                if (alvo || v === null || v === undefined) return;
                if (typeof v === 'string') { const m = v.match(RX_HANDLE_QUAL); if (m) alvo = { tabId: Number(m[1]), frameId: Number(m[2]) }; return; }
                if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) vis(v[i]); return; }
                if (typeof v === 'object') Object.keys(v).forEach((k) => vis(v[k]));
            };
            vis(args);
            return alvo;
        }
        #desqualificar(val, tAlvo, fAlvo) {
            if (typeof val === 'string') { const m = val.match(RX_HANDLE_QUAL); return (m && Number(m[1]) === tAlvo && Number(m[2]) === fAlvo) ? m[3] : val; }
            if (Array.isArray(val)) return val.map((x) => this.#desqualificar(x, tAlvo, fAlvo));
            if (val && typeof val === 'object') { const out = {}; Object.keys(val).forEach((k) => { out[k] = this.#desqualificar(val[k], tAlvo, fAlvo); }); return out; }
            return val;
        }
        #qualificar(val, tabId, frameId) {
            if (typeof val === 'string') return RX_HANDLE_LOCAL.test(val) ? `h@${tabId}:${frameId}:${val}` : val;
            if (Array.isArray(val)) return val.map((x) => this.#qualificar(x, tabId, frameId));
            if (val && typeof val === 'object') {
                const out = {};
                Object.keys(val).forEach((k) => { const v = val[k]; out[k] = ((k === 'handleId' || k === '_handleId') && typeof v === 'string' && RX_HANDLE_LOCAL.test(v)) ? `h@${tabId}:${frameId}:${v}` : this.#qualificar(v, tabId, frameId); });
                return out;
            }
            return val;
        }
        #urlCombinaSubtela(url, subtela) {
            if (!url || !subtela || typeof subtela !== 'object') return false;
            const testar = (u, p) => (BasePai && typeof BasePai.testarUrlNativo === 'function') ? BasePai.testarUrlNativo(u, p) : String(u).toLowerCase().includes(String(p || '').replace(/\*/g, '').toLowerCase());
            if ((Array.isArray(subtela.excluirRotas) ? subtela.excluirRotas : []).some((rx) => rx && testar(url, rx))) return false;
            const rotas = Array.isArray(subtela.rotas) ? subtela.rotas : [];
            return rotas.length === 0 || rotas.some((r) => r && testar(url, r));
        }
        async #resolverTab(msg, sender) {
            if (msg.tabId && Number(msg.tabId) > 0) return Number(msg.tabId);
            if (msg.tabAlvoId && Number(msg.tabAlvoId) > 0) return Number(msg.tabAlvoId);
            const sessoes = this.#api('obterSessoes');
            if (msg.sessaoId && sessoes && sessoes.has(msg.sessaoId)) { const ses = sessoes.get(msg.sessaoId), tSes = Number((ses && (ses.tabOrigemId || ses.tabMestreId)) || 0); if (tSes > 0) return tSes; }
            const padraoUrl = String(msg.padraoUrl || '').trim();
            if (padraoUrl && chrome.tabs && typeof chrome.tabs.query === 'function') {
                const abas = await chrome.tabs.query({}).catch(() => []);
                const ach = abas.find((a) => a && a.id && ((BasePai && typeof BasePai.testarUrlNativo === 'function' && BasePai.testarUrlNativo(String(a.url || ''), padraoUrl)) || String(a.url || '').toLowerCase().includes(padraoUrl.toLowerCase().replace(/\*/g, ''))));
                if (ach && ach.id) return ach.id;
            }
            if (sender && sender.tab && sender.tab.id) return sender.tab.id;
            if (chrome.tabs && typeof chrome.tabs.query === 'function') { const [ativa] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []); if (ativa && ativa.id) return ativa.id; }
            return 0;
        }
        async #enviarFrameComRetry(tabId, frameId, payloadLimpo) {
            const enviarAba = this.#depFn('enviarAba');
            const tentar = () => new Promise((resolve) => {
                if (typeof enviarAba !== 'function') { resolve({ ok: false, erro: 'transporte_indisponivel' }); return; }
                enviarAba(tabId, payloadLimpo, { frameId }, (resp) => {
                    const errMsg = (chrome.runtime && chrome.runtime.lastError) ? chrome.runtime.lastError.message : '';
                    resolve(errMsg ? { ok: false, erro: errMsg, semReceptor: /receiving end|could not establish/i.test(errMsg) } : (resp || { ok: false, erro: 'sem_resposta' }));
                });
            });
            let r = await tentar();
            if (!r.ok && (r.semReceptor || r.erro === 'dialogos_indisponivel' || r.erro === 'hal_local_indisponivel')) {
                const inj = this.#api('obterInjecao');
                if (inj && typeof inj.garantirModuloAutomateNaAba === 'function') { await inj.garantirModuloAutomateNaAba(tabId, chrome, [frameId]).catch(() => false); r = await tentar(); }
            }
            return r;
        }
        async #tratarExecFrame(msg, sender) {
            await this.#garantirWatchers();
            const op = String(msg.operacao || '').trim(), argsBrutos = Array.isArray(msg.args) ? msg.args : [], handleInfo = this.#extrairHandle(argsBrutos);
            if (op === 'web.navigate') {
                const tabNav = await this.#resolverTab(msg, sender), urlAlvo = String(argsBrutos[0] || '').trim();
                if (!tabNav || !urlAlvo) return { ok: false, erro: 'navigate_parametros_invalidos' };
                await chrome.tabs.update(tabNav, { url: urlAlvo });
                return { ok: true, resultado: true, tabId: tabNav, frameId: 0 };
            }
            if ((op === 'dom.didChange' || op === 'houveMudancaElementos' || op === 'dom.unwatchChanges' || op === 'descartarObservador') && argsBrutos[0]) {
                const wReg = this.#watchers[String(argsBrutos[0])];
                if (wReg) {
                    const rW = await this.#enviarFrameComRetry(wReg.tabId, wReg.frameId, { acao: 'HAL_LOCAL_EXEC', operacao: op, args: argsBrutos });
                    if (op === 'dom.unwatchChanges' || op === 'descartarObservador') { delete this.#watchers[String(argsBrutos[0])]; this.#persistirWatchers(); }
                    return rW && rW.ok ? Object.assign({}, rW, { tabId: wReg.tabId, frameId: wReg.frameId }) : rW;
                }
            }
            const tabId = (handleInfo && handleInfo.tabId) || await this.#resolverTab(msg, sender);
            if (!tabId) return { ok: false, erro: 'guia_alvo_nao_encontrada' };
            const ehAusencia = OPS_AUSENCIA.has(op);
            const ehCheckInstantaneo = /^(?:web|dom)\.(?:exists|notExists|isVisible|isEnabled|isObscured)$/i.test(op);
            const ehReadBindingComEspera = (op === 'dom.readBinding' && Number(msg.timeoutMs || argsBrutos[3] || 0) > 0);
            const ehInteracao = /^(?:web|dom)\.(?:click|pointerClick|smartClick|dblclick|rightClick|check|clickIfUnchecked|clickFirstVisible|clickMatching|clickText|fill|type|smartFill|setValue|select|selectOption|smartSelect|read|getText|readAll|getValue)$/i.test(op);
            const ehWait = /^(?:web|dom|sync)\.wait|waitFor|sync\.inViewport|sync\.domStable/i.test(op) || ehReadBindingComEspera;
            /* Auto-wait de guia: se a aba ainda esta carregando, aguarda tabs.onUpdated(complete) via evento antes de buscar frames/DOM */
            if (!ehCheckInstantaneo && !ehAusencia && chrome.tabs && typeof chrome.tabs.get === 'function') {
                const infoT = await chrome.tabs.get(tabId).catch(() => null);
                if (infoT && infoT.status === 'loading' && chrome.tabs.onUpdated && typeof chrome.tabs.onUpdated.addListener === 'function') {
                    await new Promise((resTab) => {
                        let fimT = false;
                        const doneT = () => { if (fimT) return; fimT = true; clearTimeout(tmT); try { chrome.tabs.onUpdated.removeListener(onUpT); } catch (_) { } resTab(); };
                        const onUpT = (tid, inf) => { if (tid === tabId && inf && inf.status === 'complete') doneT(); };
                        const tmT = setTimeout(doneT, Math.min(5000, Math.max(1200, Number(msg.timeoutMs || 4000))));
                        try { chrome.tabs.onUpdated.addListener(onUpT); } catch (_) { doneT(); }
                    });
                }
            }
            const consultarFrames = async () => {
                const frs = (chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function') ? await chrome.webNavigation.getAllFrames({ tabId }).catch(() => []) : [{ frameId: 0, url: '' }];
                return (Array.isArray(frs) && frs.length > 0) ? frs : [{ frameId: 0, url: '' }];
            };
            let listaFrames = await consultarFrames();
            /* Auto-wait de iframe: se a subtela alvo e um iframe que ainda nao apareceu, aguarda ate 3s via webNavigation.onCompleted */
            const subTipo = String((msg.subtela && (msg.subtela.tipo || msg.subtela.tipoContainer)) || '').toLowerCase();
            if (!ehCheckInstantaneo && !ehAusencia && msg.subtela && subTipo === 'iframe' && !listaFrames.some((f) => this.#urlCombinaSubtela(f.url, msg.subtela))) {
                const prazoIfr = Date.now() + Math.min(3500, Math.max(800, Number(msg.timeoutMs || 3000)));
                while (Date.now() < prazoIfr) {
                    await new Promise((resI) => {
                        let fimI = false;
                        const doneI = () => { if (fimI) return; fimI = true; clearTimeout(tmI); try { if (chrome.webNavigation && chrome.webNavigation.onCompleted) chrome.webNavigation.onCompleted.removeListener(onCompI); } catch (_) { } resI(); };
                        const onCompI = (det) => { if (det && det.tabId === tabId) doneI(); };
                        const tmI = setTimeout(doneI, 350);
                        try { if (chrome.webNavigation && chrome.webNavigation.onCompleted) chrome.webNavigation.onCompleted.addListener(onCompI); } catch (_) { }
                    });
                    listaFrames = await consultarFrames();
                    if (listaFrames.some((f) => this.#urlCombinaSubtela(f.url, msg.subtela))) break;
                }
            }
            const candidatos = [];
            const addCand = (fid) => { if (typeof fid === 'number' && fid >= 0 && !candidatos.includes(fid)) candidatos.push(fid); };
            if (handleInfo) addCand(handleInfo.frameId);
            if (typeof msg.frameId === 'number' && msg.frameId >= 0) addCand(msg.frameId);
            const sessoes = this.#api('obterSessoes'), ses = (msg.sessaoId && sessoes && sessoes.get(msg.sessaoId)) || null;
            const subId = String(msg.subtelaId || (msg.subtela && msg.subtela.id) || '').trim();
            if (ses && ses.framesPorSubtela && subId && ses.framesPorSubtela[subId]) { const c = ses.framesPorSubtela[subId]; if (Number(c.tabId) === tabId && listaFrames.some((f) => f.frameId === c.frameId)) addCand(c.frameId); }
            if (msg.subtela) listaFrames.forEach((f) => { if (this.#urlCombinaSubtela(f.url, msg.subtela)) addCand(f.frameId); });
            listaFrames.forEach((f) => addCand(f.frameId));
            const maxTent = ehWait ? 4 : (ehInteracao ? 2 : 1);
            const prazoFim = (ehWait || ehInteracao) ? (Date.now() + Math.max(1500, Number(msg.timeoutMs || argsBrutos[1] || (ehInteracao ? 3500 : 8000)))) : 0;
            let ultimoResp = { ok: false, erro: 'elemento_nao_encontrado_em_nenhum_frame' };
            for (let t = 0; t < maxTent; t++) {
                /* Estabilizacao Base (Onda 1): nos retries pos-navegacao de wait*, reconsulta frames novos da guia */
                if (t > 0 && chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function') {
                    const frNovos = await chrome.webNavigation.getAllFrames({ tabId }).catch(() => []);
                    if (Array.isArray(frNovos)) frNovos.forEach((f) => { if (f && typeof f.frameId === 'number') addCand(f.frameId); });
                }
                let ausenteEmTodos = true;
                const ultimaTentativa = (!ehWait) || (t === maxTent - 1) || (Date.now() >= prazoFim);
                for (let i = 0; i < candidatos.length; i++) {
                    const fid = candidatos[i];
                    const resp = await this.#enviarFrameComRetry(tabId, fid, { acao: 'HAL_LOCAL_EXEC', operacao: op, args: this.#desqualificar(argsBrutos, tabId, fid) });
                    if (ehAusencia) {
                        if (resp && resp.ok && resp.resultado === false) { ausenteEmTodos = false; ultimoResp = resp; break; }
                        ultimoResp = resp || ultimoResp; continue;
                    }
                    const aceitarFallbackUltimo = ultimaTentativa && (candidatos.length === 1 || i === candidatos.length - 1);
                    if (resp && resp.ok && (resp.encontrou !== false || aceitarFallbackUltimo)) {
                        if (ses && subId && resp.encontrou !== false) { if (!ses.framesPorSubtela) ses.framesPorSubtela = {}; ses.framesPorSubtela[subId] = { tabId, frameId: fid, ts: Date.now() }; const p = this.#depFn('persistirSessoes'); if (typeof p === 'function') p(); }
                        if ((op === 'dom.watchChanges' || op === 'observarMudancas') && argsBrutos[0]) { this.#watchers[String(argsBrutos[0])] = { tabId, frameId: fid, ts: Date.now() }; this.#persistirWatchers(); }
                        return { ok: true, tabId, frameId: fid, encontrou: resp.encontrou !== false, resultado: this.#qualificar(resp.resultado, tabId, fid) };
                    }
                    ultimoResp = resp || ultimoResp;
                }
                if (ehAusencia && ausenteEmTodos) return { ok: true, tabId, frameId: candidatos[0] || 0, encontrou: false, resultado: true };
                if (ultimaTentativa) break;
                await new Promise((r) => setTimeout(r, 300));
            }
            if (ehAusencia) return { ok: true, tabId, frameId: 0, encontrou: true, resultado: false };
            return Object.assign({ ok: false, tabId }, ultimoResp);
        }
        async #tratarRectGlobal(msg, tabIdHal, sender) {
            const rectBase = (msg.rectLocal && typeof msg.rectLocal === 'object') ? msg.rectLocal : null;
            if (!rectBase) return { ok: false, erro: 'rect_local_ausente' };
            const zoomGuia = await chrome.tabs.getZoom(tabIdHal).catch(() => 1);
            let offX = 0, offY = 0, passosFrame = 0;
            const frameOrigem = (typeof msg.frameId === 'number' && msg.frameId >= 0) ? msg.frameId : ((sender && typeof sender.frameId === 'number') ? sender.frameId : 0);
            if (frameOrigem > 0 && chrome.webNavigation && chrome.scripting) {
                const frames = await chrome.webNavigation.getAllFrames({ tabId: tabIdHal }).catch(() => []);
                const mapa = new Map((frames || []).map((f) => [f.frameId, f]));
                let atualFid = frameOrigem, guarda = 0;
                while (atualFid > 0 && guarda++ < 12) {
                    const info = mapa.get(atualFid);
                    if (!info || typeof info.parentFrameId !== 'number' || info.parentFrameId < 0) break;
                    const execRes = await chrome.scripting.executeScript({
                        target: { tabId: tabIdHal, frameIds: [info.parentFrameId] }, args: [String(info.url || '')],
                        func: (uAlvo) => {
                            try {
                                const ifrs = Array.from(document.querySelectorAll('iframe, frame'));
                                let alvo = ifrs.find((f) => uAlvo && (f.src === uAlvo || (f.getAttribute('src') && uAlvo.endsWith(f.getAttribute('src')))));
                                if (!alvo && ifrs.length === 1) alvo = ifrs[0];
                                if (!alvo || typeof alvo.getBoundingClientRect !== 'function') return null;
                                const r = alvo.getBoundingClientRect(), st = window.getComputedStyle(alvo);
                                return { x: r.left + (parseFloat(st.borderLeftWidth) || 0), y: r.top + (parseFloat(st.borderTopWidth) || 0) };
                            } catch (_) { return null; }
                        }
                    }).catch(() => null);
                    const delta = execRes && execRes[0] && execRes[0].result;
                    if (delta && Number.isFinite(delta.x) && Number.isFinite(delta.y)) { offX += delta.x; offY += delta.y; passosFrame++; }
                    atualFid = info.parentFrameId;
                }
            }
            const rd = (v) => Math.round(v * 100) / 100;
            return {
                ok: true, tabId: tabIdHal, zoom: Number(zoomGuia) || 1,
                rect: Object.assign({}, rectBase, {
                    left: rd(Number(rectBase.left || 0) + offX), top: rd(Number(rectBase.top || 0) + offY),
                    right: rd(Number(rectBase.right || 0) + offX), bottom: rd(Number(rectBase.bottom || 0) + offY),
                    centerX: rd(Number(rectBase.centerX || 0) + offX), centerY: rd(Number(rectBase.centerY || 0) + offY),
                    offsetFrameX: rd(Number(rectBase.offsetFrameX || 0) + offX), offsetFrameY: rd(Number(rectBase.offsetFrameY || 0) + offY),
                    profundidadeFrames: Number(rectBase.profundidadeFrames || 0) + passosFrame, bloqueadoCrossOrigin: false, zoom: Number(zoomGuia) || 1
                })
            };
        }
        /* ADR-209: Roteia AUTOMATE_INFRAME_CROSS_ORIGIN para subframes via webNavigation.getAllFrames */
        async #tratarInframeCrossOrigin(msg, tabId) {
            const frames = (chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function') ? await chrome.webNavigation.getAllFrames({ tabId }).catch(() => []) : [];
            const filtro = String(msg.filtroFrame || '').trim().toLowerCase();
            const subframes = (Array.isArray(frames) ? frames : []).filter((f) => f && f.frameId > 0);
            const ordenados = filtro ? subframes.filter((f) => String(f.url || '').toLowerCase().includes(filtro)).concat(subframes.filter((f) => !String(f.url || '').toLowerCase().includes(filtro))) : subframes;
            const payloadLoc = { acao: 'AUTOMATE_INFRAME_LOCAL_EXEC', seletorInterno: String(msg.seletorInterno || ''), acaoFrame: String(msg.acaoFrame || 'query'), valor: msg.valor !== undefined ? String(msg.valor) : '', atributo: String(msg.atributo || 'Text'), tipoEvento: String(msg.tipoEvento || 'input'), opcoes: (msg.opcoes && typeof msg.opcoes === 'object') ? msg.opcoes : {} };
            for (let i = 0; i < ordenados.length; i++) {
                const r = await this.#enviarFrameComRetry(tabId, ordenados[i].frameId, payloadLoc);
                if (r && r.ok) return Object.assign({ estrategia: 'P2_sw_cross_origin', crossOrigin: true, tabId, frameId: ordenados[i].frameId }, r);
            }
            return { ok: false, crossOrigin: true, estrategia: 'P2_sw_cross_origin', qtd: 0, valor: null };
        }
        async tratarMensagemHal(msg, sender) {
            const hidratar = this.#depFn('garantirHidratacao');
            if (typeof hidratar === 'function') { try { await hidratar(); } catch (_) { } }
            const acao = String((msg && msg.acao) || '');
            if (acao === 'HAL_EXEC_FRAME') return this.#tratarExecFrame(msg, sender);
            if (acao === 'HAL_DIALOG_EXEC') {
                const tabId = await this.#resolverTab(msg, sender);
                if (!tabId) return { ok: false, erro: 'guia_alvo_nao_encontrada' };
                return this.#enviarFrameComRetry(tabId, 0, { acao: 'HAL_DIALOG_EXEC', tipoDialogo: String(msg.tipoDialogo || ''), payload: msg.payload || {} });
            }
            const tabIdHal = await this.#resolverTab(msg, sender);
            if (!tabIdHal) return { ok: false, erro: 'guia_alvo_nao_encontrada' };
            if (acao === 'HAL_TAB_GET_ZOOM') return { ok: true, tabId: tabIdHal, zoom: Number(await chrome.tabs.getZoom(tabIdHal)) || 1 };
            if (acao === 'HAL_TAB_SET_ZOOM') { const b = Number(msg.zoom), f = b === 0 ? 0 : Math.max(0.25, Math.min(5, Number.isFinite(b) ? b : 1)); await chrome.tabs.setZoom(tabIdHal, f); return { ok: true, tabId: tabIdHal, zoom: Number(await chrome.tabs.getZoom(tabIdHal)) || 1 }; }
            if (acao === 'HAL_TAB_RELOAD') { await chrome.tabs.reload(tabIdHal, { bypassCache: Boolean(msg.bypassCache) }); return { ok: true, tabId: tabIdHal }; }
            if (acao === 'HAL_RECT_GLOBAL_CROSS_ORIGIN') return this.#tratarRectGlobal(msg, tabIdHal, sender);
            if (acao === 'AUTOMATE_INFRAME_CROSS_ORIGIN') return this.#tratarInframeCrossOrigin(msg, tabIdHal);
            /* Parte 2.1 (ARQ-142 / ADR-181): Injecao e remocao nativa de CSS (origin: 'USER') via lib-injecao.js */
            if (acao === 'HAL_CSS_INSERT' || acao === 'HAL_CSS_REMOVE') {
                const inj = this.#api('obterInjecao');
                const fnCss = inj && (acao === 'HAL_CSS_INSERT' ? inj.injetarCssUsuarioNativo : inj.removerCssUsuarioNativo);
                if (typeof fnCss !== 'function') return { ok: false, erro: 'injecao_css_indisponivel' };
                const cssAlvo = msg.css || msg.arquivos || '';
                const okCss = await fnCss.call(inj, tabIdHal, cssAlvo, { frameIds: Array.isArray(msg.frameIds) ? msg.frameIds : null, allFrames: msg.allFrames !== false }, chrome);
                return { ok: Boolean(okCss), resultado: Boolean(okCss), tabId: tabIdHal };
            }
            return { ok: false, erro: 'acao_hal_desconhecida', acao };
        }
    }
    return HalFrameRouterSw;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'hal_frame_router_sw';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/hal-frame-router-sw.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
