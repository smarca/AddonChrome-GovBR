/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/ponte-wit-webidl.js
- Hash: 2b7d20d8fc4cec624b20f59f746d5323
- Sign: 65961d7fd308c1f3ca302da7a5caec0da1199df8cc8a39301950e12d55592c6c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/ponte-wit-webidl.js
 * - Classe Exportada: JusGovMarcaPonteWitWebIdl (self.JusGovMarcaPonteWitWebIdl)
 * - Responsabilidade: Pilar 2 Obrigatório (ROOT-23) — Camada de Ponte Rígida WebIDL / WIT
 *   expondo as APIs do navegador (chrome.tabs, document.querySelector, addEventListener,
 *   MutationObserver, storage, sync.*) como funções tipadas importáveis pelo Núcleo Host
 *   (Wasm / AST Interpreter) sob Capability-Based Security O(1), com Cache AOT de AST Normalizada
 *   em IndexedDB e bailout seguro.
 * - Referências: ADR-052, ADR-053, ARQ-83, ARQ-84, ROOT-21, ROOT-22, ROOT-23, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const Cls = factory(root);
        root.JusGovMarcaPonteWitWebIdl = Cls;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const CONTRATOS_WIT_FALLBACK = Object.freeze({
        formato: 'MARCA_WIT_WEBIDL_DEV',
        package: 'jusgov:marca-web@0.0.0-dev',
        interfaces: {
            'dom-bridge': { capability: 'dom', webApis: ['document.querySelector', 'addEventListener', 'MutationObserver'] },
            'tabs-bridge': { capability: 'abas', webApis: ['chrome.tabs', 'chrome.scripting'] },
            'sync-bridge': { capability: 'dom', webApis: ['MutationObserver', 'PerformanceObserver', 'ServiceWorkerCoord'] },
            'storage-bridge': { capability: 'storage', webApis: ['chrome.storage', 'navigator.locks', 'IndexedDB'] },
            'ui-bridge': { capability: 'dom', webApis: ['ShadowRootDialog', 'navigator.clipboard'] }
        }
    });

    const ACOES_ELEGIVEIS_HOST_AST = new Set([
        'SET_VAR', 'EVAL_EXPRESSION', 'VAR_INC', 'VAR_DEC', 'SET_STATUS', 'WAIT_MS',
        'IF_CONDITION', 'SWITCH', 'LOOP_WHILE', 'LOOP_DO_WHILE', 'LOOP_FOREACH', 'LOOP_RANGE',
        'TRY_CATCH', 'ERROR_BLOCK', 'RETRY_BLOCK', 'PARALLEL', 'FALLBACK_CHAIN',
        'SEMAPHORE_ACQUIRE', 'SEMAPHORE_RELEASE', 'CALL_SUBFLOW', 'IF_STOP_REQUESTED',
        'CLICK', 'CLICK_IF_UNCHECKED', 'POPULATE_TEXT', 'GET_ELEMENT_DETAIL', 'WEB_READ_ALL',
        'WEB_CLICK_FIRST_VISIBLE', 'WEB_READ_FIRST_VISIBLE', 'WEB_CLICK_MATCHING', 'CLICK_LINK',
        'UI_ENSURE_OPEN', 'UI_ENSURE_CLOSED', 'IF_WEB_CONTAINS', 'HOVER_ELEMENT', 'SEND_KEYS', 'NAVIGATE_URL',
        'WAIT_ELEMENT', 'WAIT_NOT_ELEMENT', 'DOM_WAIT_CHANGE',
        'AGUARDAR_ELEMENTOS', 'AGUARDAR_ABERTURA_JANELA', 'AGUARDAR_CARREGAMENTO_PAGINA',
        'CLIPBOARD_SET', 'CLIPBOARD_GET', 'CLIPBOARD_CLEAR', 'GLOBAL_SET', 'GLOBAL_GET',
        'REGEX_PARSE', 'REGEX_REPLACE', 'DIALOG_MESSAGE', 'DIALOG_INPUT', 'DIALOG_SELECT_LIST', 'DIALOG_FORM',
        'TAB_EXISTS', 'TAB_READ', 'TAB_READ_ALL', 'TAB_CHECK_MATCH', 'TAB_ACTION_MATCH',
        'TAB_OPEN', 'TAB_FOCUS', 'TAB_WAIT_FOCUS', 'TAB_WAIT_CLOSE', 'WINDOW_EXISTS',
        'SYNC_DOM_STABLE', 'SYNC_IN_VIEWPORT', 'SYNC_NET_IDLE', 'SYNC_NET_WAIT', 'SYNC_ROUTE_WAIT', 'SYNC_RATE_LIMIT', 'SYNC_SIGNAL', 'SYNC_WAIT_SIGNAL',
        'SYNC_BARRIER', 'SYNC_LATCH', 'SYNC_QUEUE', 'SYNC_WAIT_STATE',
        'FSM_DEFINE', 'FSM_TRANSITION', 'FSM_STATE', 'SIGNAL_SET', 'SIGNAL_GET', 'FN_TRANSFORM', 'SCHEMA_VALIDATE',
        'WEB_SHADOW', 'WEB_IN_FRAME', 'WEB_POINTER_CLICK', 'WEB_DISPATCH', 'WEB_RECT', 'WEB_DATASET', 'DOM_WEAK_META',
        'DOM_WATCH_OBJECT', 'DOM_WAIT_AND_SYNC', 'DOM_REFRESH_BINDINGS', 'DOM_UNWATCH_OBJECT',
        'RETURN', 'BREAK', 'CONTINUE', 'THROW_ERROR', 'STOP_FLOW', 'COMMENT', 'REGION'
    ]);

    const IDB_AST_NOME = 'JusGovMarcaAstCache';
    const IDB_AST_STORE = 'unidades_ast_v1';
    let _promIdbAst = null;

    function abrirIdbAst() {
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        if (_promIdbAst) return _promIdbAst;
        _promIdbAst = new Promise((resolve) => {
            try {
                const req = indexedDB.open(IDB_AST_NOME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(IDB_AST_STORE)) db.createObjectStore(IDB_AST_STORE, { keyPath: 'chave' });
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (_) { resolve(null); }
        });
        return _promIdbAst;
    }

    async function lerCacheAst(chave) {
        const db = await abrirIdbAst();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(IDB_AST_STORE, 'readonly');
                const rq = tx.objectStore(IDB_AST_STORE).get(chave);
                rq.onsuccess = () => resolve(rq.result || null);
                rq.onerror = () => resolve(null);
            } catch (_) { resolve(null); }
        });
    }

    async function gravarCacheAst(chave, unidadeAst) {
        const db = await abrirIdbAst();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(IDB_AST_STORE, 'readwrite');
                tx.objectStore(IDB_AST_STORE).put({ chave, unidade: unidadeAst, ts: Date.now() });
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_) { resolve(false); }
        });
    }

    class JusGovMarcaPonteWitWebIdl {
        static get NULL_OBJECT() {
            return Object.freeze({
                obterContratosWit: () => CONTRATOS_WIT_FALLBACK,
                possui: () => false,
                invocarWit: async () => null,
                ehComandoElegivelParaVm: () => false,
                tentarExecutarNaVm: async () => ({ usouVm: false })
            });
        }

        constructor(motorFluxo = null) {
            this._motor = motorFluxo || null;
            const ParserCls = (root && root.JusGovMarcaParser) || null;
            const IrAstCls = (root && root.JusGovMarcaIrAstNormalizada) || null;
            const FfiCls = (root && root.JusGovMarcaFfiBindings) || null;
            const InterpCls = (root && root.JusGovMarcaInterpretadorAst) || null;
            const TranspCls = (root && root.JusGovMarcaTranspiladorJs) || null;

            this._parser = typeof ParserCls === 'function' ? new ParserCls() : null;
            this._irAst = typeof IrAstCls === 'function' ? new IrAstCls() : null;
            this._ffi = typeof FfiCls === 'function' ? new FfiCls() : null;
            this._contratos = JSON.parse(JSON.stringify(CONTRATOS_WIT_FALLBACK));
            this._indiceFuncoesWit = new Map();
            this._cacheUnidades = new Map();
            this._modoMotor = 'modo2_hibrido';
            this._autoCuraAtiva = true;

            this._registrarInterfacesWit();
            this._interpretador = typeof InterpCls === 'function' ? new InterpCls({ ponteWit: this, ffi: this._ffi }) : null;
            this._transpiladorV8 = typeof TranspCls === 'function' ? new TranspCls({ ponteWit: this }) : null;
            this._host = this._interpretador;
            this.carregarPreferenciasExecucao();
            this.carregarContratosWitExternos().catch(() => { });
        }

        async carregarContratosWitExternos() {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                const resp = await new Promise((resolve) => {
                    chrome.runtime.sendMessage({ acao: 'OBTER_ARQUIVO_JSON_ESTATICO', arquivo: 'contratos-wit-webidl.json' }, (r) => {
                        resolve((chrome.runtime && chrome.runtime.lastError) ? null : r);
                    });
                });
                if (resp && resp.ok && resp.dados && resp.dados.interfaces) this._contratos = resp.dados;
            }
            return this._contratos;
        }

        obterContratosWit() {
            return {
                formato: this._contratos.formato || 'MARCA_WIT_WEBIDL_DEV',
                package: this._contratos.package || 'jusgov:marca-web@0.0.0-dev',
                interfaces: this._contratos.interfaces || {},
                totalFuncoesImportaveis: this._indiceFuncoesWit.size,
                funcoesRegistradas: Array.from(this._indiceFuncoesWit.keys())
            };
        }

        registrarFuncaoWit(nome, iface, capability, fnExec, tipoRetorno = 'any') {
            const nm = String(nome || '').trim();
            if (!nm || typeof fnExec !== 'function') return false;
            this._indiceFuncoesWit.set(nm.toLowerCase(), { nome: nm, iface, capability, tipoRetorno, executar: fnExec });
            if (this._ffi && typeof this._ffi.registrar === 'function') {
                this._ffi.registrar(nm, { dominio: capability || 'dom', tipoRetorno, descricao: `WIT ${iface}::${nm}`, executar: fnExec });
            }
            return true;
        }

        possui(nome) {
            const kl = String(nome || '').trim().toLowerCase();
            if (/^table\.[a-z0-9_.-]+\.(?:lookup|add)$/i.test(kl)) return true;
            return this._indiceFuncoesWit.has(kl) || Boolean(this._ffi && this._ffi.possui(nome));
        }

        obterCapabilityFuncao(nome) {
            const meta = this._indiceFuncoesWit.get(String(nome || '').trim().toLowerCase());
            return meta ? meta.capability : '';
        }

        async invocarWit(nome, args = [], contexto = {}) {
            const kl = String(nome || '').trim().toLowerCase();
            /* ADR-094: Roteamento dinâmico WIT para `table.<nome>.lookup(...)` e `table.<nome>.add(...)` no Modo AST/Debug */
            const mTblWit = String(nome || '').trim().match(/^table\.([A-Za-z0-9_-]+)\.(lookup|add)$/i);
            if (mTblWit && this._motor && typeof this._motor.executarPassoDeclarativo === 'function') {
                const nmTabela = mTblWit[1];
                const opTbl = mTblWit[2].toLowerCase();
                const aL = Array.isArray(args) ? args : [];
                if (opTbl === 'lookup') {
                    return await this._motor.executarPassoDeclarativo({
                        acao: 'TABLE_LOOKUP', tabela: nmTabela,
                        colunaBusca: String(aL[0] || ''), valorBusca: String(aL[1] ?? ''),
                        operador: String(aL[2] || 'igual'), mapearColunas: String(aL[3] || '')
                    }, {});
                }
                const regAdd = (aL[0] && typeof aL[0] === 'object') ? aL[0] : {};
                return await this._motor.executarPassoDeclarativo({ acao: 'TABLE_ADD', tabela: nmTabela, registro: regAdd }, {});
            }
            const meta = this._indiceFuncoesWit.get(kl);
            const caps = contexto && contexto.capabilities;
            const busTrace = (contexto && contexto.bus) || this._bus || null;
            const ehDomTrace = Boolean(meta && (meta.iface === 'dom-bridge' || meta.iface === 'tabs-bridge' || meta.iface === 'sync-bridge'));
            const t0 = ehDomTrace ? Date.now() : 0;
            const seletorArg = (Array.isArray(args) && args.length > 0 && typeof args[0] === 'string') ? args[0].slice(0, 120) : '';
            if (caps && meta && meta.capability && caps[meta.capability] === false) {
                if (ehDomTrace && busTrace && typeof busTrace.emit === 'function') {
                    busTrace.emit('DOM.actionTrace', { action: String(nome), selector: seletorArg, status: 'fail', durationMs: 0, erro: 'WIT_CAPABILITY_NEGADA' });
                }
                throw Object.assign(new Error(`WIT Capability "${meta.capability}" negada para "${nome}" neste Isolate.`), { codigo: 'WIT_CAPABILITY_NEGADA' });
            }
            try {
                let resW = null;
                if (meta && typeof meta.executar === 'function') resW = await meta.executar(Array.isArray(args) ? args : [], contexto);
                else if (this._ffi && this._ffi.possui(nome)) resW = await this._ffi.invocar(nome, Array.isArray(args) ? args : [], contexto);
                if (ehDomTrace && busTrace && typeof busTrace.emit === 'function') {
                    busTrace.emit('DOM.actionTrace', {
                        action: String(nome),
                        selector: seletorArg,
                        status: resW === false ? 'fail' : 'ok',
                        durationMs: Math.max(0, Date.now() - t0)
                    });
                }
                return resW;
            } catch (errW) {
                if (ehDomTrace && busTrace && typeof busTrace.emit === 'function') {
                    busTrace.emit('DOM.actionTrace', {
                        action: String(nome),
                        selector: seletorArg,
                        status: 'fail',
                        durationMs: Math.max(0, Date.now() - t0),
                        erro: String((errW && errW.message) || errW)
                    });
                }
                throw errW;
            }
        }

        _registrarInterfacesWit() {
            const limparObj = (s) => String(s || '').trim().replace(/^@_?|^obj\./i, '');
            const delegarPasso = async (passo) => {
                if (!this._motor || typeof this._motor.executarPassoDeclarativo !== 'function') return null;
                return await this._motor.executarPassoDeclarativo(passo, {});
            };

            this.registrarFuncaoWit('web.exists', 'dom-bridge', 'dom', ([o]) => Boolean(this._motor && this._motor.seletores && this._motor.seletores.contemElemento(limparObj(o))), 'bool');
            this.registrarFuncaoWit('web.notExists', 'dom-bridge', 'dom', ([o]) => !(this._motor && this._motor.seletores && this._motor.seletores.contemElemento(limparObj(o))), 'bool');
            this.registrarFuncaoWit('web.click', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'CLICK', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('web.pointerClick', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'WEB_POINTER_CLICK', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('web.clickFirstVisible', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'WEB_CLICK_FIRST_VISIBLE', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('web.readFirstVisible', 'dom-bridge', 'dom', async ([o, a]) => await delegarPasso({ acao: 'WEB_READ_FIRST_VISIBLE', objeto: limparObj(o), atributo: a || 'Text' }), 'string');
            this.registrarFuncaoWit('web.fill', 'dom-bridge', 'dom', async ([o, t]) => await delegarPasso({ acao: 'POPULATE_TEXT', objeto: limparObj(o), texto: String(t ?? '') }), 'bool');
            this.registrarFuncaoWit('web.read', 'dom-bridge', 'dom', async ([o, a, waitMs, vis, est]) => await delegarPasso({ acao: 'GET_ELEMENT_DETAIL', objeto: limparObj(o), atributo: a || 'Text', aguardarMs: Number(waitMs) || 0, apenasVisiveis: Boolean(vis), estabilizacaoMs: Number(est) || 0 }), 'string');
            this.registrarFuncaoWit('web.readAll', 'dom-bridge', 'dom', async ([o, a]) => await delegarPasso({ acao: 'WEB_READ_ALL', objeto: limparObj(o), atributo: a || 'Text' }), 'list');
            this.registrarFuncaoWit('web.check', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'CLICK_IF_UNCHECKED', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('web.contains', 'dom-bridge', 'dom', async ([t, o]) => await delegarPasso({ acao: 'IF_WEB_CONTAINS', texto: String(t || ''), objeto: o ? limparObj(o) : '' }), 'bool');
            this.registrarFuncaoWit('web.inFrame', 'dom-bridge', 'dom', async ([fr, sel, ac]) => await delegarPasso({ acao: 'WEB_IN_FRAME', iframe: String(fr || ''), seletor: String(sel || ''), acaoFrame: String(ac || 'query') }), 'record');
            this.registrarFuncaoWit('web.wait', 'dom-bridge', 'dom', async ([o, to]) => await delegarPasso({ acao: 'WAIT_ELEMENT', objeto: limparObj(o), timeoutMs: Number(to) || 10000 }), 'bool');
            this.registrarFuncaoWit('web.waitGone', 'dom-bridge', 'dom', async ([o, to]) => await delegarPasso({ acao: 'WAIT_NOT_ELEMENT', objeto: limparObj(o), timeoutMs: Number(to) || 12000 }), 'bool');
            this.registrarFuncaoWit('waitForElements', 'dom-bridge', 'dom', async ([a, est, vis]) => await delegarPasso({ acao: 'AGUARDAR_ELEMENTOS', alvo: limparObj(a), estabilizacaoMs: Number(est) || 250, apenasVisiveis: Boolean(vis) }), 'bool');
            this.registrarFuncaoWit('waitForPageLoad', 'dom-bridge', 'dom', async ([est]) => await delegarPasso({ acao: 'AGUARDAR_CARREGAMENTO_PAGINA', estabilizacaoMs: Number(est) || 200 }), 'bool');
            this.registrarFuncaoWit('dom.watchObject', 'dom-bridge', 'dom', async ([o, v, p]) => await delegarPasso({ acao: 'DOM_WATCH_OBJECT', objeto: limparObj(o), variavel: String(v || ''), propriedade: p || 'Text' }), 'string');
            this.registrarFuncaoWit('dom.waitAndSync', 'dom-bridge', 'dom', async ([o, v, p, to]) => await delegarPasso({ acao: 'DOM_WAIT_AND_SYNC', objeto: limparObj(o), variavel: String(v || ''), propriedade: p || 'Text', timeoutMs: Number(to) || 15000 }), 'string');
            this.registrarFuncaoWit('dom.refreshBindings', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'DOM_REFRESH_BINDINGS', objeto: o ? limparObj(o) : '' }), 'u32');
            this.registrarFuncaoWit('dom.state', 'dom-bridge', 'dom', async ([o, css, xp, tm, w]) => await delegarPasso({ acao: 'DOM_OBJECT_STATE', objeto: limparObj(o), css: String(css || ''), xpath: String(xp || ''), tema: String(tm || ''), aguardarMs: Number(w) || 0 }), 'record');
            this.registrarFuncaoWit('dom.bind', 'dom-bridge', 'dom', async ([o, v, ev, cond, p]) => await delegarPasso({ acao: 'DOM_WATCH_OBJECT', objeto: limparObj(o), variavel: String(v || ''), evento: String(ev || ''), condicao: String(cond || 'exists'), propriedade: String(p || 'Text') }), 'string');
            this.registrarFuncaoWit('dom.on', 'dom-bridge', 'dom', async ([o, ev, cond, v]) => await delegarPasso({ acao: 'DOM_WATCH_OBJECT', objeto: limparObj(o), evento: String(ev || ''), condicao: String(cond || 'exists'), variavel: String(v || '') }), 'string');

            this.registrarFuncaoWit('tab.exists', 'tabs-bridge', 'abas', async ([u]) => await delegarPasso({ acao: 'TAB_EXISTS', padraoUrl: String(u || '') }), 'bool');
            this.registrarFuncaoWit('tab.state', 'tabs-bridge', 'abas', async ([u, o, rx, fr, fc]) => await delegarPasso({ acao: 'TAB_STATE', padraoUrl: String(u || ''), objetoVerificar: o ? limparObj(o) : '', regexExtrair: String(rx || ''), frameSeletor: String(fr || ''), apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('window.state', 'tabs-bridge', 'abas', async ([u, o, rx, fc]) => await delegarPasso({ acao: 'TAB_STATE', padraoUrl: String(u || ''), objetoVerificar: o ? limparObj(o) : '', regexExtrair: String(rx || ''), apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('tab.waitLoaded', 'tabs-bridge', 'abas', async ([u, to, nb, fc]) => await delegarPasso({ acao: 'TAB_WAIT_LOADED', padraoUrl: String(u || ''), timeoutMs: Number(to) || 12000, exigirNaoBranco: nb !== false, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.waitReady', 'tabs-bridge', 'abas', async ([u, to, nb, fc]) => await delegarPasso({ acao: 'TAB_WAIT_LOADED', padraoUrl: String(u || ''), timeoutMs: Number(to) || 12000, exigirNaoBranco: nb !== false, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('window.waitLoaded', 'tabs-bridge', 'abas', async ([u, to, nb, fc]) => await delegarPasso({ acao: 'TAB_WAIT_LOADED', padraoUrl: String(u || ''), timeoutMs: Number(to) || 12000, exigirNaoBranco: nb !== false, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.isBlank', 'tabs-bridge', 'abas', async ([u, fc]) => await delegarPasso({ acao: 'TAB_IS_BLANK', padraoUrl: String(u || ''), apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('window.isBlank', 'tabs-bridge', 'abas', async ([u, fc]) => await delegarPasso({ acao: 'TAB_IS_BLANK', padraoUrl: String(u || ''), apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.hasObject', 'tabs-bridge', 'abas', async ([u, o, fc]) => await delegarPasso({ acao: 'TAB_HAS_OBJECT', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('window.hasObject', 'tabs-bridge', 'abas', async ([u, o, fc]) => await delegarPasso({ acao: 'TAB_HAS_OBJECT', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.waitObject', 'tabs-bridge', 'abas', async ([u, o, to, fc]) => await delegarPasso({ acao: 'TAB_WAIT_OBJECT', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), timeoutMs: Number(to) || 10000, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('window.waitObject', 'tabs-bridge', 'abas', async ([u, o, to, fc]) => await delegarPasso({ acao: 'TAB_WAIT_OBJECT', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), timeoutMs: Number(to) || 10000, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.verify', 'tabs-bridge', 'abas', async ([u, o, esp, rx, w, fr, fc]) => await delegarPasso({ acao: 'TAB_VERIFY', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), textoEsperado: String(esp || ''), regexExtrair: String(rx || ''), aguardarCargaMs: Number(w) || 8000, frameSeletor: String(fr || ''), apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('window.verify', 'tabs-bridge', 'abas', async ([u, o, esp, rx, w, fr, fc]) => await delegarPasso({ acao: 'TAB_VERIFY', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), textoEsperado: String(esp || ''), regexExtrair: String(rx || ''), aguardarCargaMs: Number(w) || 8000, frameSeletor: String(fr || ''), apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('tab.close', 'tabs-bridge', 'abas', async ([u, fc]) => await delegarPasso({ acao: 'TAB_CLOSE', padraoUrl: String(u || ''), apenasFilhas: fc !== false }), 'u32');
            this.registrarFuncaoWit('window.close', 'tabs-bridge', 'abas', async ([u, fc]) => await delegarPasso({ acao: 'TAB_CLOSE', padraoUrl: String(u || ''), apenasFilhas: fc !== false }), 'u32');
            this.registrarFuncaoWit('tab.read', 'tabs-bridge', 'abas', async ([u, o, rx, w]) => await delegarPasso({ acao: 'TAB_READ', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), regexExtrair: String(rx || ''), aguardarCargaMs: Number(w) || 0 }), 'string');
            this.registrarFuncaoWit('tab.readAll', 'tabs-bridge', 'abas', async ([u, o, rx, w]) => await delegarPasso({ acao: 'TAB_READ_ALL', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), regexExtrair: String(rx || ''), aguardarCargaMs: Number(w) || 0 }), 'list');
            this.registrarFuncaoWit('tab.open', 'tabs-bridge', 'abas', async ([u, a, w]) => await delegarPasso({ acao: 'TAB_OPEN', url: String(u || ''), ativa: Boolean(a), aguardarCargaMs: Number(w) || 0 }), 'u32');
            this.registrarFuncaoWit('tab.focus', 'tabs-bridge', 'abas', async ([u]) => await delegarPasso({ acao: 'TAB_FOCUS', padraoUrl: String(u || ''), modo: 'url' }), 'bool');
            this.registrarFuncaoWit('tab.switchPrevious', 'tabs-bridge', 'abas', async () => await delegarPasso({ acao: 'TAB_FOCUS', modo: 'anterior' }), 'bool');
            this.registrarFuncaoWit('tab.title', 'tabs-bridge', 'abas', async ([u, w, fc]) => await delegarPasso({ acao: 'TAB_PROP', prop: 'title', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string');
            this.registrarFuncaoWit('tab.url', 'tabs-bridge', 'abas', async ([u, w, fc]) => await delegarPasso({ acao: 'TAB_PROP', prop: 'url', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string');
            this.registrarFuncaoWit('tab.status', 'tabs-bridge', 'abas', async ([u, w, fc]) => await delegarPasso({ acao: 'TAB_PROP', prop: 'status', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string');
            this.registrarFuncaoWit('tab.searchText', 'tabs-bridge', 'abas', async ([u, txt, rx, fr, w, fc]) => await delegarPasso({ acao: 'TAB_SEARCH_TEXT', padraoUrl: String(u || ''), textoProcurar: String(txt || ''), regexExtrair: String(rx || ''), frameSeletor: String(fr || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('tab.prop', 'tabs-bridge', 'abas', async ([u, prop, w, fc]) => await delegarPasso({ acao: 'TAB_PROP', padraoUrl: String(u || ''), prop: String(prop || 'url'), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string');
            this.registrarFuncaoWit('tab.readObject', 'tabs-bridge', 'abas', async ([u, obj, attr, w, fc]) => await delegarPasso({ acao: 'TAB_READ', padraoUrl: String(u || ''), objetoVerificar: limparObj(obj), atributo: String(attr || 'Text'), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string');
            this.registrarFuncaoWit('tab.waitChanged', 'tabs-bridge', 'abas', async ([u, prop, to, fc]) => await delegarPasso({ acao: 'TAB_WAIT_CHANGED', padraoUrl: String(u || ''), prop: String(prop || 'any'), timeoutMs: Number(to) || 10000, apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('tab.watch', 'tabs-bridge', 'abas', async ([u, v, prop, obj, txt, to, fc]) => await delegarPasso({ acao: 'TAB_WATCH', padraoUrl: String(u || ''), variavel: String(v || ''), prop: String(prop || 'url'), objetoVerificar: obj ? limparObj(obj) : '', textoProcurar: String(txt || ''), timeoutMs: Number(to) || 30000, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.bind', 'tabs-bridge', 'abas', async ([u, v, ev, cond, prop, to]) => await delegarPasso({ acao: 'TAB_WATCH', padraoUrl: String(u || ''), variavel: String(v || ''), evento: String(ev || ''), condicao: String(cond || 'loaded'), prop: String(prop || 'url'), timeoutMs: Number(to) || 30000 }), 'bool');
            this.registrarFuncaoWit('tab.on', 'tabs-bridge', 'abas', async ([u, ev, cond, v, to]) => await delegarPasso({ acao: 'TAB_WATCH', padraoUrl: String(u || ''), evento: String(ev || ''), condicao: String(cond || 'loaded'), variavel: String(v || ''), timeoutMs: Number(to) || 30000 }), 'bool');
            this.registrarFuncaoWit('tab.waitFocus', 'tabs-bridge', 'abas', async ([to]) => await delegarPasso({ acao: 'TAB_WAIT_FOCUS', timeoutMs: Number(to) || 60000 }), 'bool');
            this.registrarFuncaoWit('tab.waitClose', 'tabs-bridge', 'abas', async ([u, to]) => await delegarPasso({ acao: 'TAB_WAIT_CLOSE', padraoUrl: String(u || ''), timeoutMs: Number(to) || 30000 }), 'bool');
            this.registrarFuncaoWit('waitForWindow', 'tabs-bridge', 'abas', async ([f, to]) => await delegarPasso({ acao: 'AGUARDAR_ABERTURA_JANELA', filtro: String(f || ''), timeoutMs: Number(to) || 15000 }), 'bool');

            [
                ['sync.domStable', 'SYNC_DOM_STABLE', ([o, q, t]) => ({ objeto: limparObj(o), quietMs: Number(q) || 250, timeoutMs: Number(t) || 10000 })],
                ['sync.netIdle', 'SYNC_NET_IDLE', ([q, t]) => ({ quietMs: Number(q) || 300, timeoutMs: Number(t) || 10000 })],
                ['sync.netWait', 'SYNC_NET_WAIT', ([u, t]) => ({ padraoUrl: String(u || '*'), timeoutMs: Number(t) || 15000 })],
                ['net.wait', 'SYNC_NET_WAIT', ([u, t]) => ({ padraoUrl: String(u || '*'), timeoutMs: Number(t) || 15000 })],
                ['sync.routeWait', 'SYNC_ROUTE_WAIT', ([u, t]) => ({ padraoUrl: String(u || '*'), timeoutMs: Number(t) || 15000 })],
                ['route.wait', 'SYNC_ROUTE_WAIT', ([u, t]) => ({ padraoUrl: String(u || '*'), timeoutMs: Number(t) || 15000 })],
                ['sync.inViewport', 'SYNC_IN_VIEWPORT', ([o, th, t]) => ({ objeto: limparObj(o), threshold: Number(th) || 0.1, timeoutMs: Number(t) || 10000 })],
                ['dom.waitVisible', 'SYNC_IN_VIEWPORT', ([o, th, t]) => ({ objeto: limparObj(o), threshold: Number(th) || 0.1, timeoutMs: Number(t) || 10000 })],
                ['sync.throttle', 'SYNC_RATE_LIMIT', ([k, ms]) => ({ modo: 'throttle', chave: String(k || 'default'), ms: Number(ms) || 300 })],
                ['sync.debounce', 'SYNC_RATE_LIMIT', ([k, ms]) => ({ modo: 'debounce', chave: String(k || 'default'), ms: Number(ms) || 300 })],
                ['sync.signal', 'SYNC_SIGNAL', ([n, p]) => ({ nome: String(n || ''), payload: p ?? '' })],
                ['sync.waitSignal', 'SYNC_WAIT_SIGNAL', ([n, t]) => ({ nome: String(n || ''), timeoutMs: Number(t) || 15000 })],
                ['sync.barrier', 'SYNC_BARRIER', ([n, pt, t]) => ({ nome: String(n || ''), parties: Number(pt) || 2, timeoutMs: Number(t) || 15000 })],
                ['sync.latch', 'SYNC_LATCH', ([n, c]) => ({ subOp: 'init', nome: String(n || ''), count: Number(c) || 1 })],
                ['sync.countDown', 'SYNC_LATCH', ([n]) => ({ subOp: 'countdown', nome: String(n || '') })],
                ['sync.awaitLatch', 'SYNC_LATCH', ([n, t]) => ({ subOp: 'await', nome: String(n || ''), timeoutMs: Number(t) || 15000 })],
                ['sync.queuePush', 'SYNC_QUEUE', ([n, it]) => ({ subOp: 'push', nome: String(n || ''), item: it })],
                ['sync.queuePop', 'SYNC_QUEUE', ([n, t]) => ({ subOp: 'pop', nome: String(n || ''), timeoutMs: Number(t) || 15000 })],
                ['sync.queueSize', 'SYNC_QUEUE', ([n]) => ({ subOp: 'size', nome: String(n || '') })],
                ['sync.setState', 'SYNC_WAIT_STATE', ([k, v]) => ({ subOp: 'set', chave: String(k || ''), valor: v })],
                ['sync.waitState', 'SYNC_WAIT_STATE', ([k, v, t]) => ({ subOp: 'wait', chave: String(k || ''), valor: v, timeoutMs: Number(t) || 15000 })]
            ].forEach(([fnNm, ac, mk]) => {
                this.registrarFuncaoWit(fnNm, 'sync-bridge', 'dom', async (args) => await delegarPasso(Object.assign({ acao: ac }, mk(args || []))), 'any');
            });

            this.registrarFuncaoWit('global.get', 'storage-bridge', 'storage', async ([v]) => await delegarPasso({ acao: 'GLOBAL_GET', variavel: String(v || '') }), 'any');
            this.registrarFuncaoWit('global.set', 'storage-bridge', 'storage', async ([v, val]) => await delegarPasso({ acao: 'GLOBAL_SET', variavel: String(v || ''), valor: val }), 'bool');
            this.registrarFuncaoWit('status', 'ui-bridge', 'dom', async ([t]) => await delegarPasso({ acao: 'SET_STATUS', status: String(t || '') }), 'void');
            this.registrarFuncaoWit('wait', 'ui-bridge', 'dom', async ([ms]) => { await new Promise((r) => setTimeout(r, Math.max(0, Number(ms) || 0))); return true; }, 'void');
            this.registrarFuncaoWit('checkStop', 'ui-bridge', 'dom', async () => await delegarPasso({ acao: 'IF_STOP_REQUESTED' }), 'bool');
            this.registrarFuncaoWit('isBlank', 'stdlib', '', ([v]) => v === null || v === undefined || String(v).trim() === '', 'bool');
            this.registrarFuncaoWit('Concat', 'stdlib', '', (args) => (args || []).map((x) => (x === null || x === undefined ? '' : String(x))).join(''), 'string');
            this.registrarFuncaoWit('coalesce', 'stdlib', '', (args) => (args || []).find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '', 'any');
            this.registrarFuncaoWit('str.trim', 'stdlib', '', ([s]) => String(s ?? '').trim(), 'string');
            this.registrarFuncaoWit('str.upper', 'stdlib', '', ([s]) => String(s ?? '').toUpperCase(), 'string');
            this.registrarFuncaoWit('str.lower', 'stdlib', '', ([s]) => String(s ?? '').toLowerCase(), 'string');
            this.registrarFuncaoWit('str.len', 'stdlib', '', ([s]) => String(s ?? '').length, 'u32');
            this.registrarFuncaoWit('str.split', 'stdlib', '', ([s, sep]) => String(s ?? '').split(String(sep ?? ',')), 'list');
            this.registrarFuncaoWit('toNumber', 'stdlib', '', ([v]) => Number(String(v ?? 0).replace(',', '.')) || 0, 'f64');
            this.registrarFuncaoWit('toString', 'stdlib', '', ([v]) => String(v ?? ''), 'string');

            /* ADR-085 / ARQ-115: Biblioteca Padrão Marca (Crypto + Math + Str + Date + JSON + URL + Array + Obj) */
            const StdCls = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
            if (StdCls && typeof StdCls.obterMapaFuncoesStdlib === 'function') {
                StdCls.obterMapaFuncoesStdlib().forEach((fnStd, nmStd) => {
                    if (!this._indiceFuncoesWit.has(nmStd)) {
                        this.registrarFuncaoWit(nmStd, nmStd.startsWith('crypto.') ? 'crypto-stdlib' : 'stdlib', '', fnStd, 'any');
                    }
                });
            }

            /* ADR-091 / ROOT-21: Primitivas Web Resilientes 100% Genéricas (`web.smartClick`, `web.smartFill`, `web.smartSelect`, `web.locate`, `web.waitReady`) */
            const obterWebResilientActions = (ctxExec) => {
                const ClsAct = (root && root.JusGovWebResilientActions) || null;
                if (typeof ClsAct !== 'function') throw new Error('JusGovWebResilientActions indisponível.');
                if (!this._webResilientActions) this._webResilientActions = new ClsAct({ observer: this._motor && this._motor._sincronizacao, bus: (ctxExec && ctxExec.bus) || this._bus || null });
                return this._webResilientActions;
            };
            this.registrarFuncaoWit('web.locate', 'dom-bridge', 'dom', async ([spec, opts], ctxE) => await obterWebResilientActions(ctxE).locate(spec, Object.assign({}, opts || {}, { signal: ctxE && ctxE.signal })), 'record');
            this.registrarFuncaoWit('web.smartClick', 'dom-bridge', 'dom', async ([spec, opts], ctxE) => await obterWebResilientActions(ctxE).smartClick(spec, Object.assign({}, opts || {}, { signal: ctxE && ctxE.signal, bus: ctxE && ctxE.bus })), 'bool');
            this.registrarFuncaoWit('web.smartFill', 'dom-bridge', 'dom', async ([spec, val, opts], ctxE) => await obterWebResilientActions(ctxE).smartFill(spec, val, Object.assign({}, opts || {}, { signal: ctxE && ctxE.signal, bus: ctxE && ctxE.bus })), 'bool');
            this.registrarFuncaoWit('web.smartSelect', 'dom-bridge', 'dom', async ([spec, optTxt, opts], ctxE) => await obterWebResilientActions(ctxE).smartSelect(spec, optTxt, Object.assign({}, opts || {}, { signal: ctxE && ctxE.signal })), 'string');
            this.registrarFuncaoWit('web.waitReady', 'sync-bridge', 'dom', async ([opts], ctxE) => await obterWebResilientActions(ctxE).waitReady(Object.assign({}, opts || {}, { signal: ctxE && ctxE.signal })), 'bool');

            /* ADR-094 / ARQ-123: Paridade 100% da Ponte WIT com todas as ações declarativas do Motor de Fluxo (100% executável no Modo AST/Debug) */
            this.registrarFuncaoWit('dialog.form', 'ui-bridge', 'dom', async ([telaId]) => await delegarPasso({ acao: 'DIALOG_FORM', telaId: String(telaId || '') }), 'string');
            this.registrarFuncaoWit('dialog.message', 'ui-bridge', 'dom', async ([tit, msg, bts, to]) => await delegarPasso({ acao: 'DIALOG_MESSAGE', titulo: String(tit || ''), mensagem: String(msg || ''), botoes: String(bts || 'OK'), timeoutSeg: Number(to) || 30 }), 'string');
            this.registrarFuncaoWit('dialog.input', 'ui-bridge', 'dom', async ([tit, msg, def]) => await delegarPasso({ acao: 'DIALOG_INPUT', titulo: String(tit || ''), mensagem: String(msg || ''), valorPadrao: String(def ?? '') }), 'string');
            this.registrarFuncaoWit('dialog.select', 'ui-bridge', 'dom', async ([tit, msg, its, fix, bts, onC]) => await delegarPasso({ acao: 'DIALOG_SELECT_LIST', titulo: String(tit || ''), mensagem: String(msg || ''), opcoes: Array.isArray(its) ? its : undefined, itensVar: typeof its === 'string' ? its : '', opcoesFixas: String(fix || ''), botoes: String(bts || ''), acaoFechar: String(onC || '') }), 'string');
            this.registrarFuncaoWit('dialog.date', 'ui-bridge', 'dom', async ([tit, msg, def]) => await delegarPasso({ acao: 'DIALOG_DATE', titulo: String(tit || 'Data'), mensagem: String(msg || ''), valorPadrao: String(def ?? '') }), 'string');
            this.registrarFuncaoWit('msgbox', 'ui-bridge', 'dom', async ([msg, tit]) => await delegarPasso({ acao: 'MSGBOX', mensagem: String(msg || ''), titulo: String(tit || 'Aviso') }), 'string');

            this.registrarFuncaoWit('tab.check', 'tabs-bridge', 'abas', async ([u, o, rx, esp, md, w, fc]) => await delegarPasso({ acao: 'TAB_CHECK_MATCH', padraoUrl: String(u || ''), objetoVerificar: limparObj(o), regexExtrair: String(rx || ''), textoEsperado: String(esp || ''), modoMatch: String(md || 'igual'), aguardarCargaMs: Number(w) || 0, apenasFilhas: fc !== false }), 'bool');
            this.registrarFuncaoWit('tab.action', 'tabs-bridge', 'abas', async ([u, o, rx, esp, md, ac, oA, ifV, txt, fc]) => await delegarPasso({ acao: 'TAB_ACTION_MATCH', padraoUrl: String(u || ''), objetoVerificar: o ? limparObj(o) : '', regexExtrair: String(rx || ''), textoEsperado: String(esp || ''), modoMatch: String(md || 'diferente'), acaoNaAba: String(ac || 'clicar_e_fechar'), objetoAcao: oA ? limparObj(oA) : '', executarAcao: ifV !== false, textoPreencher: String(txt || ''), apenasFilhas: fc !== false }), 'record');
            this.registrarFuncaoWit('window.exists', 'tabs-bridge', 'abas', async ([a]) => await delegarPasso({ acao: 'WINDOW_EXISTS', alvo: String(a || '').replace(/^#_?/, '') }), 'bool');
            this.registrarFuncaoWit('subscreen.exists', 'tabs-bridge', 'abas', async ([a]) => await delegarPasso({ acao: 'WINDOW_EXISTS', alvo: String(a || '').replace(/^#_?/, '') }), 'bool');
            this.registrarFuncaoWit('subscreen.read', 'dom-bridge', 'dom', async ([id]) => await delegarPasso({ acao: 'READ_SUBTELA_STATES', subtelaId: String(id || '') }), 'record');
            this.registrarFuncaoWit('subtela.read', 'dom-bridge', 'dom', async ([id]) => await delegarPasso({ acao: 'READ_SUBTELA_STATES', subtelaId: String(id || '') }), 'record');

            this.registrarFuncaoWit('web.clickMatching', 'dom-bridge', 'dom', async ([o, rx, attr, exc, dly, lim]) => await delegarPasso({ acao: 'WEB_CLICK_MATCHING', objeto: limparObj(o), regex: String(rx || ''), atributo: String(attr || 'title'), excluirRegex: String(exc || ''), delayMs: Number(dly) || 120, limite: lim !== undefined ? Number(lim) : undefined }), 'u32');
            this.registrarFuncaoWit('web.clickText', 'dom-bridge', 'dom', async ([o, txt, md]) => await delegarPasso({ acao: 'CLICK_LINK', objetoMenu: limparObj(o), texto: String(txt || ''), modo: String(md || 'cascata') }), 'bool');
            this.registrarFuncaoWit('web.ensureOpen', 'dom-bridge', 'dom', async ([o, ind, to]) => await delegarPasso({ acao: 'UI_ENSURE_OPEN', objeto: limparObj(o), indicador: limparObj(ind), timeoutMs: Number(to) || 5000 }), 'bool');
            this.registrarFuncaoWit('web.ensureClosed', 'dom-bridge', 'dom', async ([o, ind, to]) => await delegarPasso({ acao: 'UI_ENSURE_CLOSED', objeto: limparObj(o), indicador: limparObj(ind), timeoutMs: Number(to) || 5000 }), 'bool');
            this.registrarFuncaoWit('web.waitChange', 'dom-bridge', 'dom', async ([o, to, attr]) => await delegarPasso({ acao: 'DOM_WAIT_CHANGE', objeto: limparObj(o), timeoutMs: Number(to) || 10000, atributo: String(attr || 'Own Text') }), 'string');
            this.registrarFuncaoWit('web.waitContent', 'dom-bridge', 'dom', async ([txt, o, to]) => await delegarPasso({ acao: 'WAIT_WEB_CONTENT', texto: String(txt || ''), objeto: o ? limparObj(o) : '', timeoutMs: Number(to) || 10000 }), 'bool');
            this.registrarFuncaoWit('web.hover', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'HOVER_ELEMENT', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('web.sendKeys', 'dom-bridge', 'dom', async ([k, o]) => await delegarPasso({ acao: 'SEND_KEYS', tecla: String(k || 'Enter'), objeto: o ? limparObj(o) : '' }), 'bool');
            this.registrarFuncaoWit('web.navigate', 'dom-bridge', 'dom', async ([u]) => await delegarPasso({ acao: 'NAVIGATE_URL', url: String(u || '') }), 'bool');
            this.registrarFuncaoWit('web.shadow', 'dom-bridge', 'dom', async ([h, s]) => await delegarPasso({ acao: 'WEB_SHADOW', host: String(h || ''), seletor: String(s || ''), todos: false }), 'any');
            this.registrarFuncaoWit('web.shadowAll', 'dom-bridge', 'dom', async ([h, s]) => await delegarPasso({ acao: 'WEB_SHADOW', host: String(h || ''), seletor: String(s || ''), todos: true }), 'list');
            this.registrarFuncaoWit('web.dispatch', 'dom-bridge', 'dom', async ([o, ev, op]) => await delegarPasso({ acao: 'WEB_DISPATCH', objeto: limparObj(o), tipoEvento: String(ev || 'input'), opcoes: op || {} }), 'bool');
            this.registrarFuncaoWit('web.rect', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'WEB_RECT', objeto: limparObj(o), modo: 'rect' }), 'record');
            this.registrarFuncaoWit('web.isVisible', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'WEB_RECT', objeto: limparObj(o), modo: 'visivel' }), 'bool');
            this.registrarFuncaoWit('web.isObscured', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'WEB_RECT', objeto: limparObj(o), modo: 'sobreposto' }), 'bool');
            this.registrarFuncaoWit('web.dataset', 'dom-bridge', 'dom', async ([o, k]) => await delegarPasso({ acao: 'WEB_DATASET', objeto: limparObj(o), chave: String(k || ''), escrita: false }), 'any');
            this.registrarFuncaoWit('web.setDataset', 'dom-bridge', 'dom', async ([o, k, v]) => await delegarPasso({ acao: 'WEB_DATASET', objeto: limparObj(o), chave: String(k || ''), valor: v, escrita: true }), 'bool');
            this.registrarFuncaoWit('web.clickDownload', 'dom-bridge', 'dom', async ([o, t]) => await delegarPasso({ acao: 'CLICK_DOWNLOAD', objeto: o ? limparObj(o) : '', texto: String(t || '') }), 'bool');

            this.registrarFuncaoWit('dom.unwatchObject', 'dom-bridge', 'dom', async ([id]) => await delegarPasso({ acao: 'DOM_UNWATCH_OBJECT', obsId: String(id || ''), todos: false }), 'bool');
            this.registrarFuncaoWit('dom.unwatchAll', 'dom-bridge', 'dom', async () => await delegarPasso({ acao: 'DOM_UNWATCH_OBJECT', todos: true }), 'u32');
            this.registrarFuncaoWit('dom.metaSet', 'dom-bridge', 'dom', async ([o, k, v]) => await delegarPasso({ acao: 'DOM_WEAK_META', operacao: 'metaset', objeto: limparObj(o), chave: String(k || ''), valor: v }), 'bool');
            this.registrarFuncaoWit('dom.metaGet', 'dom-bridge', 'dom', async ([o, k]) => await delegarPasso({ acao: 'DOM_WEAK_META', operacao: 'metaget', objeto: limparObj(o), chave: String(k || '') }), 'any');
            this.registrarFuncaoWit('dom.markSeen', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'DOM_WEAK_META', operacao: 'markseen', objeto: limparObj(o) }), 'bool');
            this.registrarFuncaoWit('dom.isSeen', 'dom-bridge', 'dom', async ([o]) => await delegarPasso({ acao: 'DOM_WEAK_META', operacao: 'isseen', objeto: limparObj(o) }), 'bool');

            this.registrarFuncaoWit('clipboard.get', 'ui-bridge', 'clipboard', async () => await delegarPasso({ acao: 'CLIPBOARD_GET' }), 'string');
            this.registrarFuncaoWit('clipboard.set', 'ui-bridge', 'clipboard', async ([t]) => await delegarPasso({ acao: 'CLIPBOARD_SET', texto: String(t ?? '') }), 'bool');
            this.registrarFuncaoWit('clipboard.clear', 'ui-bridge', 'clipboard', async () => await delegarPasso({ acao: 'CLIPBOARD_CLEAR' }), 'bool');
            this.registrarFuncaoWit('lock.acquire', 'storage-bridge', 'storage', async ([v, k, to]) => await delegarPasso({ acao: 'SEMAPHORE_ACQUIRE', variavel: String(v || ''), chaveAcesso: String(k || ''), timeoutMs: Number(to) || 15000 }), 'bool');
            this.registrarFuncaoWit('lock.release', 'storage-bridge', 'storage', async ([v]) => await delegarPasso({ acao: 'SEMAPHORE_RELEASE', variavel: String(v || '') }), 'bool');
            this.registrarFuncaoWit('lock.delegate', 'storage-bridge', 'storage', async ([v, d]) => await delegarPasso({ acao: 'SEMAPHORE_DELEGATE', variavel: String(v || ''), destinatario: String(d || '') }), 'string');
            this.registrarFuncaoWit('lock.revoke', 'storage-bridge', 'storage', async ([v, tk]) => await delegarPasso({ acao: 'SEMAPHORE_REVOKE', variavel: String(v || ''), tokenDelegado: String(tk || '') }), 'bool');

            this.registrarFuncaoWit('fsm.define', 'sync-bridge', '', async ([id, d]) => await delegarPasso({ acao: 'FSM_DEFINE', maquinaId: String(id || 'padrao'), definicao: d }), 'record');
            this.registrarFuncaoWit('fsm.transition', 'sync-bridge', '', async ([id, ev]) => await delegarPasso({ acao: 'FSM_TRANSITION', maquinaId: String(id || 'padrao'), evento: String(ev || '') }), 'string');
            this.registrarFuncaoWit('fsm.state', 'sync-bridge', '', async ([id]) => await delegarPasso({ acao: 'FSM_STATE', maquinaId: String(id || 'padrao') }), 'string');
            this.registrarFuncaoWit('signal.create', 'sync-bridge', '', async ([n, v]) => await delegarPasso({ acao: 'SIGNAL_SET', nome: String(n || ''), valor: v, apenasCriar: true }), 'any');
            this.registrarFuncaoWit('signal.set', 'sync-bridge', '', async ([n, v]) => await delegarPasso({ acao: 'SIGNAL_SET', nome: String(n || ''), valor: v, apenasCriar: false }), 'any');
            this.registrarFuncaoWit('signal.get', 'sync-bridge', '', async ([n]) => await delegarPasso({ acao: 'SIGNAL_GET', nome: String(n || '') }), 'any');
            this.registrarFuncaoWit('schema.validate', 'stdlib', '', async ([d, e]) => await delegarPasso({ acao: 'SCHEMA_VALIDATE', dados: d, esquema: e }), 'record');
            ['filter', 'map', 'reduce', 'unique', 'sortBy'].forEach((opFn) => {
                this.registrarFuncaoWit('fn.' + opFn, 'stdlib', '', async ([ent, crit]) => await delegarPasso({ acao: 'FN_TRANSFORM', operacao: opFn.toLowerCase(), entrada: ent, criterio: crit }), 'any');
            });
            this.registrarFuncaoWit('event.trigger', 'sync-bridge', '', async ([ev]) => await delegarPasso({ acao: 'CALL_EVENT', evento: String(ev || '') }), 'any');
            this.registrarFuncaoWit('event.emit', 'sync-bridge', '', async ([ev, pay]) => await delegarPasso({ acao: 'EVENT_EMIT', evento: String(ev || ''), payload: pay || {} }), 'bool');
            this.registrarFuncaoWit('event.wait', 'sync-bridge', '', async ([ev, to]) => await delegarPasso({ acao: 'EVENT_WAIT', evento: String(ev || ''), timeoutMs: Number(to) || 15000 }), 'record');
            this.registrarFuncaoWit('scope.cancel', 'sync-bridge', '', async ([p]) => await delegarPasso({ acao: 'SCOPE_CANCEL', padrao: String(p || '*') }), 'u32');
            this.registrarFuncaoWit('net.afterAction', 'sync-bridge', 'dom', async ([u, o, to]) => await delegarPasso({ acao: 'NET_AFTER_ACTION', urlMatch: String(u || '*'), objeto: o ? limparObj(o) : '', timeoutMs: Number(to) || 5000 }), 'bool');
            this.registrarFuncaoWit('error.last', 'stdlib', '', async () => await delegarPasso({ acao: 'GET_LAST_ERROR' }), 'record');
            this.registrarFuncaoWit('list.create', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_CREATE', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.add', 'stdlib', '', async ([v, it]) => await delegarPasso({ acao: 'LIST_ADD', variavel: String(v || ''), item: it }), 'list');
            this.registrarFuncaoWit('list.remove', 'stdlib', '', async ([v, it]) => await delegarPasso({ acao: 'LIST_REMOVE', variavel: String(v || ''), item: it }), 'list');
            this.registrarFuncaoWit('list.sort', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_SORT', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.unique', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_UNIQUE', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.filter', 'stdlib', '', async ([v, t]) => await delegarPasso({ acao: 'LIST_FILTER', variavel: String(v || ''), termo: String(t || '') }), 'list');
            this.registrarFuncaoWit('list.merge', 'stdlib', '', async ([a, b]) => await delegarPasso({ acao: 'LIST_MERGE', listaA: String(a || ''), listaB: String(b || '') }), 'list');
            this.registrarFuncaoWit('list.clear', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_CLEAR', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.reverse', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_REVERSE', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.shuffle', 'stdlib', '', async ([v]) => await delegarPasso({ acao: 'LIST_SHUFFLE', variavel: String(v || '') }), 'list');
            this.registrarFuncaoWit('list.common', 'stdlib', '', async ([a, b]) => await delegarPasso({ acao: 'LIST_COMMON', listaA: String(a || ''), listaB: String(b || '') }), 'list');
            this.registrarFuncaoWit('list.subtract', 'stdlib', '', async ([a, b]) => await delegarPasso({ acao: 'LIST_SUBTRACT', listaA: String(a || ''), listaB: String(b || '') }), 'list');
        }

        carregarPreferenciasExecucao() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(['jusgovAutomatePrefsPadrao'], (d) => {
                        const pr = (d && d.jusgovAutomatePrefsPadrao) || {};
                        if (pr.modoMotorVm) this._modoMotor = pr.modoMotorVm;
                        if (typeof pr.autoCuraAtiva === 'boolean') this._autoCuraAtiva = pr.autoCuraAtiva;
                        if (this._motor && this._motor.seletores && typeof this._motor.seletores.definirAutoCuraAtiva === 'function') {
                            this._motor.seletores.definirAutoCuraAtiva(this._autoCuraAtiva);
                        }
                    });
                }
            } catch (_) { }
        }

        definirPreferencias(prefs = {}) {
            if (prefs.modoMotorVm) this._modoMotor = prefs.modoMotorVm;
            if (typeof prefs.autoCuraAtiva === 'boolean') this._autoCuraAtiva = prefs.autoCuraAtiva;
        }

        obterModoMotor() { return this._modoMotor; }

        ehComandoElegivelParaVm(cmd) {
            if (!cmd || this._modoMotor === 'declarativo' || !this._host || !this._parser || !this._irAst) return false;
            const passos = Array.isArray(cmd.passos) ? cmd.passos : [];
            if (passos.length === 0) return false;
            return passos.every((p) => p && ACOES_ELEGIVEIS_HOST_AST.has(String(p.acao || '').toUpperCase()));
        }

        async tentarExecutarNaVm(cmd, contextoId = 'padrao') {
            if (!this.ehComandoElegivelParaVm(cmd)) return { usouVm: false };
            try {
                const parserMd = this._motor && this._motor._parserMd;
                const fnSer = parserMd && (typeof parserMd.serializarPassosParaMarca === 'function'
                    ? parserMd.serializarPassosParaMarca.bind(parserMd)
                    : (typeof parserMd.serializarPassosParaJg === 'function' ? parserMd.serializarPassosParaJg.bind(parserMd) : null));
                if (!fnSer) return { usouVm: false };

                const codigoMarca = fnSer(cmd.passos, 0, cmd).join('\n');
                let hCh = 2166136261;
                for (let hi = 0; hi < codigoMarca.length; hi++) { hCh ^= codigoMarca.charCodeAt(hi); hCh = Math.imul(hCh, 16777619); }
                const chaveCache = `ir_ast::${contextoId}::${cmd.id || cmd.nome || 'cmd'}::${(hCh >>> 0).toString(16)}`;
                let unidade = this._cacheUnidades.get(chaveCache);
                let origemCache = 'memoria';

                if (!unidade) {
                    const hitIdb = await lerCacheAst(chaveCache).catch(() => null);
                    if (hitIdb && hitIdb.unidade && hitIdb.unidade.raiz) { unidade = hitIdb.unidade; origemCache = 'indexeddb_ast'; }
                }
                if (!unidade) {
                    origemCache = 'compilado_ast';
                    const parsed = this._parser.analisarCodigo(codigoMarca, { arquivo: (cmd.id || 'cmd') + '.marca' });
                    if (!parsed || (parsed.erros && parsed.erros.length > 0)) return { usouVm: false, bailout: true };
                    unidade = this._irAst.construirUnidadeNormalizada(parsed.ast, { arquivo: (cmd.id || 'cmd') + '.marca' });
                    if (!unidade.verificacao || !unidade.verificacao.ok) return { usouVm: false, bailout: true };
                    gravarCacheAst(chaveCache, unidade).catch(() => { });
                }
                if (this._cacheUnidades.size > 100) this._cacheUnidades.clear();
                this._cacheUnidades.set(chaveCache, unidade);

                const modoExecAtivo = (this._modoMotor === 'modo1_interpretado' || this._modoMotor === 'modo1_interpretador_ast') ? 'modo1_interpretado' : 'modo2_hibrido';
                const resHost = await this._interpretador.executarUnidade(unidade, {
                    modoExecucao: modoExecAtivo,
                    contextoId,
                    variaveisContexto: this._motor ? this._motor.variaveis : {},
                    invocarSubfluxo: async (nmSub, argsSub) => {
                        if (this._motor && typeof this._motor.executarSubfluxoPorNome === 'function') {
                            return await this._motor.executarSubfluxoPorNome(nmSub, { __argsPosicionais: argsSub });
                        }
                        return null;
                    }
                });
                return Object.assign({ usouVm: true, formato: 'MARCA_IR_NIVEL2_DEV', origemCache }, resHost);
            } catch (_) {
                return { usouVm: false, bailout: true };
            }
        }

        enviarHeartbeatWatchdog(contextoId, etapa = '') {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_WATCHDOG_HEARTBEAT', contextoId: String(contextoId || 'padrao'), etapa: String(etapa || '') }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        reportarResultadoAoMonitor(payload = {}) {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_MONITOR_REPORTAR_EXECUCAO', payload }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }
    }

    return JusGovMarcaPonteWitWebIdl;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "ponte_wit_webidl";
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
            origem: "src/mod-automate/runtime/ponte-wit-webidl.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
