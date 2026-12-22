/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/ponte-wit-webidl.js
- Hash: ccbd9334536dfd47e245b166576c7c2f
- Sign: c0e010d5792f5cfcb9cad684c1da0344f579c9768fa2b1bab18194ca0fa27eab
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/ponte-wit-webidl.js
 * - Classe Exportada: JusGovMarcaPonteWitWebIdl (self.JusGovMarcaPonteWitWebIdl)
 * - Responsabilidade: Pilar 2 Obrigatório (ROOT-23) - Camada de Ponte Rígida WebIDL / WIT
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
        'RETURN', 'BREAK', 'CONTINUE', 'THROW_ERROR', 'STOP_FLOW', 'COMMENT', 'REGION',
        'CHAMADA_AST', 'GROUP', 'IMPORT_MODULO', 'EXPORT_MODULO', 'EXPR_AST', 'NO_AST'
    ]);
    const IDB_AST_NOME = 'JusGovMarcaAstCache';
    const IDB_AST_STORE = 'unidades_ast_v1';
    let _promIdbAst = null;
    /* Rotina auxiliar: abrir idb ast */
    function abrirIdbAst() {
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        if (_promIdbAst) return _promIdbAst;
        _promIdbAst = new Promise((res) => { try { const rq = indexedDB.open(IDB_AST_NOME, 1); rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(IDB_AST_STORE)) rq.result.createObjectStore(IDB_AST_STORE, { keyPath: 'chave' }); }; rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); } catch (_) { res(null); } });
        return _promIdbAst;
    }
    async function lerCacheAst(chave) { const db = await abrirIdbAst(); if (!db) return null; return new Promise((res) => { try { const rq = db.transaction(IDB_AST_STORE, 'readonly').objectStore(IDB_AST_STORE).get(chave); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); } catch (_) { res(null); } }); }
    async function gravarCacheAst(chave, unidadeAst) { const db = await abrirIdbAst(); if (!db) return false; return new Promise((res) => { try { const tx = db.transaction(IDB_AST_STORE, 'readwrite'); tx.objectStore(IDB_AST_STORE).put({ chave, unidade: unidadeAst, ts: Date.now() }); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (_) { res(false); } }); }
    /* Classe JusGovMarcaPonteWitWebIdl: encapsula a logica e o estado de jus gov marca ponte wit web idl */
    class JusGovMarcaPonteWitWebIdl {
        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() {
            return Object.freeze({
                obterContratosWit: () => CONTRATOS_WIT_FALLBACK,
                possui: () => false,
                invocarWit: async () => null,
                ehComandoElegivelParaVm: () => false,
                tentarExecutarNaVm: async () => ({ usouVm: false })
            });
        }
        constructor(motorOuOpts = null) {
            const ehOpts = motorOuOpts && typeof motorOuOpts === 'object' && ('contextoPonte' in motorOuOpts || 'scheduler' in motorOuOpts || 'motorFluxo' in motorOuOpts);
            this._motor = ehOpts ? (motorOuOpts.motorFluxo || null) : (motorOuOpts || null);
            this._scheduler = ehOpts ? (motorOuOpts.scheduler || null) : null;
            this._globaisMem = new Map();
            const ClsCtxP = (root && typeof root.JusGovPonteWitContexto === 'function') ? root.JusGovPonteWitContexto : null;
            this._ctxPonte = (ehOpts && motorOuOpts.contextoPonte) ? motorOuOpts.contextoPonte : (ClsCtxP ? new ClsCtxP() : null);
            const ParserCls = (root && root.JusGovMarcaParser) || null;
            const IrAstCls = (root && root.JusGovMarcaIrAstNormalizada) || null;
            const FfiCls = (root && root.JusGovMarcaFfiBindings) || null;
            const InterpCls = (root && root.JusGovMarcaInterpretadorAst) || null;
            this._parser = typeof ParserCls === 'function' ? new ParserCls() : null;
            this._irAst = typeof IrAstCls === 'function' ? new IrAstCls() : null;
            this._ffi = typeof FfiCls === 'function' ? new FfiCls() : null;
            this._contratos = structuredClone(CONTRATOS_WIT_FALLBACK);
            this._indiceFuncoesWit = new Map();
            this._cacheUnidades = new Map();
            this._modoMotor = 'modo1_interpretado';
            this._autoCuraAtiva = true;
            this._registrarInterfacesWit();
            this._interpretador = typeof InterpCls === 'function' ? new InterpCls({ ponteWit: this, ffi: this._ffi }) : null;
            this._host = this._interpretador;
            this.carregarPreferenciasExecucao();
            this.carregarContratosWitExternos().catch(() => { });
        }
        /* Rotina auxiliar: carregar contratos wit externos */
        async carregarContratosWitExternos() {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                const resp = await new Promise((resolve) => {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'OBTER_JSON_ESTATICO', arquivo: 'catalogo-ssot.json' }, (r) => {
                        resolve((chrome.runtime && chrome.runtime.lastError) ? null : r);
                    });
                });
                const witDados = (resp && resp.ok && resp.dados) ? (resp.dados.wit || resp.dados) : null;
                if (witDados && witDados.interfaces) this._contratos = witDados;
            }
            return this._contratos;
        }
        /* Obter Contratos Wit no escopo do modulo */
        obterContratosWit() {
            return {
                formato: this._contratos.formato || 'MARCA_WIT_WEBIDL_DEV',
                package: this._contratos.package || 'jusgov:marca-web@0.0.0-dev',
                interfaces: this._contratos.interfaces || {},
                totalFuncoesImportaveis: this._indiceFuncoesWit.size,
                funcoesRegistradas: Array.from(this._indiceFuncoesWit.keys())
            };
        }
        /* Registrar Funcao Wit mantendo consistencia do estado */
        registrarFuncaoWit(nome, iface, capability, fnExec, tipoRetorno = 'any') {
            const nm = String(nome || '').trim();
            if (!nm || typeof fnExec !== 'function') return false;
            this._indiceFuncoesWit.set(nm.toLowerCase(), { nome: nm, iface, capability, tipoRetorno, executar: fnExec });
            if (this._ffi && typeof this._ffi.registrar === 'function') {
                this._ffi.registrar(nm, { dominio: capability || 'dom', tipoRetorno, descricao: `WIT ${iface}::${nm}`, executar: fnExec });
            }
            return true;
        }
        /* Verifica condicao ou integridade: possui */
        definirContextoAtivo(ctx, opcoes = {}) { return this._ctxPonte ? this._ctxPonte.definirContextoAtivo(ctx, opcoes) : false; }
        definirVariavelAtiva(nome, valor) { return this._ctxPonte ? this._ctxPonte.definirVariavelAtiva(nome, valor) : false; }
        /* Identifica se a variavel esta vinculada a um objeto DOM ativo no contexto */
        ehVariavelVinculadaDom(nome) { return Boolean(this._ctxPonte && typeof this._ctxPonte.obterVinculoDom === 'function' && this._ctxPonte.obterVinculoDom(nome)); }
        /* Resolve variavel vinculada a DOM respeitando politica da variavel (aguardar, aguardar_ultimo, ultimo_valido, vazio) */
        async resolverVariavelDom(nome, opcoes = {}) {
            if (!this._ctxPonte || typeof this._ctxPonte.obterVinculoDom !== 'function') return undefined;
            const bnd = this._ctxPonte.obterVinculoDom(nome);
            if (!bnd) return undefined;
            if (!this._varsDomEmResolucao) this._varsDomEmResolucao = new Set();
            const varNome = String(bnd.variavel || '').trim();
            const varLow = varNome.toLowerCase();
            if (this._varsDomEmResolucao.has(varLow)) return this._ctxPonte.lerVariavelAtiva(varNome);
            const sig = opcoes && opcoes.signal;
            if (sig && sig.aborted) return this._ctxPonte.lerVariavelAtiva(varNome) ?? '';
            const cache = this._ctxPonte.obterCacheVinculoDom(varNome);
            const modo = String(bnd.modoEspera || (bnd.aoFalhar === 'manter_anterior' ? 'ultimo_valido' : 'aguardar')).toLowerCase();
            const ttlMs = (modo === 'vazio' || modo === 'ultimo_valido') ? 120 : 180;
            if (cache.ts > 0 && (Date.now() - cache.ts) <= ttlMs) {
                if (cache.disponivel) return cache.ultimoValorLido;
                return (modo === 'ultimo_valido' || modo === 'aguardar_ultimo') ? cache.ultimoValorValido : '';
            }
            const esperar = (modo === 'aguardar' || modo === 'aguardar_ultimo');
            const timeoutMs = esperar ? Math.max(300, Number(bnd.timeoutEsperaMs ?? 5000)) : 0;
            this._varsDomEmResolucao.add(varLow);
            const leitorLoc = (opcoes && typeof opcoes.lerVariavelLocal === 'function') ? opcoes.lerVariavelLocal : null;
            if (leitorLoc && typeof this._ctxPonte.empilharLeitorLocal === 'function') this._ctxPonte.empilharLeitorLocal(leitorLoc);
            try {
                const resAlvo = this._ctxPonte.resolverAlvoComInterpolacao(bnd.objeto);
                const sub = resAlvo && resAlvo.subtela;
                const ehJanelaFilha = Boolean(sub && String(sub.tipo || sub.tipoContainer || '').toLowerCase() === 'janela' && sub.paiSubtelaId);
                let disponivel = false, valLido = '';
                if (ehJanelaFilha) {
                    const rTab = await this.invocarWit('tab.verify', ['#' + '_' + sub.id, '@' + '_' + bnd.objeto], {
                        namedArgs: { regex: bnd.regex || '', waitMs: timeoutMs, onlyChildren: true }
                    });
                    disponivel = Boolean(rTab && rTab.exists && rTab.hasObject && !rTab.isBlank);
                    valLido = disponivel ? String(rTab.extractedText || '') : '';
                } else {
                    const meta = this._ctxPonte.obterMetaSessao();
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function' && (meta.tabAlvoId > 0 || meta.sessaoId)) {
                        const fnEnv = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                        const resp = await new Promise((res) => fnEnv('automate', {
                            acao: 'HAL_EXEC_FRAME', operacao: 'dom.readBinding',
                            args: [resAlvo.alvo, bnd.propriedade || 'Text', bnd.regex || '', timeoutMs],
                            subtela: sub || null, subtelaId: resAlvo.subtelaId || '', timeoutMs,
                            sessaoId: meta.sessaoId, tabAlvoId: meta.tabAlvoId
                        }, (r) => res((chrome.runtime && chrome.runtime.lastError) ? null : r)));
                        const dadosR = resp && resp.ok && resp.resultado && typeof resp.resultado === 'object' ? resp.resultado : null;
                        disponivel = Boolean(dadosR && dadosR.disponivel);
                        valLido = disponivel ? String(dadosR.valor ?? '') : '';
                    } else {
                        const vMem = this._ctxPonte.lerVariavelAtiva(varNome);
                        disponivel = vMem !== undefined && vMem !== null && String(vMem) !== '';
                        valLido = disponivel ? String(vMem) : '';
                    }
                }
                const regC = this._ctxPonte.registrarLeituraVinculoDom(varNome, disponivel, valLido);
                const valFinal = disponivel ? regC.ultimoValorLido : ((modo === 'ultimo_valido' || modo === 'aguardar_ultimo') ? regC.ultimoValorValido : '');
                this._ctxPonte.definirVariavelAtiva(varNome, valFinal);
                return valFinal;
            } catch (_) {
                const cFb = this._ctxPonte.obterCacheVinculoDom(varNome);
                return (modo === 'ultimo_valido' || modo === 'aguardar_ultimo') ? cFb.ultimoValorValido : '';
            } finally {
                if (leitorLoc && typeof this._ctxPonte.desempilharLeitorLocal === 'function') this._ctxPonte.desempilharLeitorLocal(leitorLoc);
                this._varsDomEmResolucao.delete(varLow);
            }
        }
        possui(nome) {
            const kl = String(nome || '').trim().toLowerCase();
            if (/^(?:table\.|##_)[a-z0-9_.-]+\.(?:lookup|add)$/i.test(kl)) return true;
            return this._indiceFuncoesWit.has(kl) || Boolean(this._ffi && this._ffi.possui(nome));
        }
        /* Obter Capability Funcao no escopo do modulo */
        obterCapabilityFuncao(nome) {
            const meta = this._indiceFuncoesWit.get(String(nome || '').trim().toLowerCase());
            return meta ? meta.capability : '';
        }
        /* Rotina auxiliar: invocar wit */
        async invocarWit(nome, args = [], contexto = {}) {
            const kl = String(nome || '').trim().toLowerCase();
            const mTblWit = String(nome || '').trim().match(/^(?:table\.|##_)([A-Za-z0-9_.-]+)\.(lookup|add)$/i);
            if (mTblWit && this._ctxPonte) {
                return this._ctxPonte.executarTabela(mTblWit[1], mTblWit[2], Array.isArray(args) ? args : [], contexto);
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
            const leitorLoc = (contexto && typeof contexto.lerVariavelLocal === 'function') ? contexto.lerVariavelLocal : null;
            if (leitorLoc && this._ctxPonte && typeof this._ctxPonte.empilharLeitorLocal === 'function') this._ctxPonte.empilharLeitorLocal(leitorLoc);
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
            } finally {
                if (leitorLoc && this._ctxPonte && typeof this._ctxPonte.desempilharLeitorLocal === 'function') this._ctxPonte.desempilharLeitorLocal(leitorLoc);
            }
        }
        /* Registrar Interfaces Wit mantendo consistencia do estado */
        _registrarInterfacesWit() {
            const limparObj = (s) => String(s || '').trim().replace(/^@_?|^obj\./i, '');
            const obterScheduler = () => {
                if (this._scheduler) return this._scheduler;
                if (root && typeof root.JusGovAutomateScheduler === 'function') { this._scheduler = new root.JusGovAutomateScheduler(); return this._scheduler; }
                return null;
            };
            const invocarHalTab = async (operacao, paramsBruto = {}, fallback = false) => {
                const params = Object.assign({}, paramsBruto || {});
                if (this._ctxPonte) {
                    if (typeof params.padraoUrl === 'string' && /^#_/.test(params.padraoUrl.trim())) { const subT = this._ctxPonte.consultarSubtela('read', params.padraoUrl); if (subT && subT.ok && Array.isArray(subT.rotas) && subT.rotas.length > 0) { params.rotas = subT.rotas; params.padraoUrl = ''; } }
                    if (params.objetoVerificar) { const rOv = this._ctxPonte.resolverAlvoComInterpolacao(params.objetoVerificar); params.objetoVerificar = rOv.alvo; if (!params.subtela && rOv.subtela) params.subtela = rOv.subtela; }
                    if (params.objetoAcao) { const rOa = this._ctxPonte.resolverAlvoComInterpolacao(params.objetoAcao); params.objetoAcao = rOa.alvo; if (!params.subtela && rOa.subtela) params.subtela = rOa.subtela; }
                }
                const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 };
                const r = await enviarHalSw({ acao: 'HAL_TAB_EXEC', operacao, params, sessaoId: meta.sessaoId, tabAlvoId: meta.tabAlvoId });
                /* Sincroniza genericamente variaveis vinculadas a objetos da subtela/janela alvo (100% independente de pacotes .md) */
                if (this._ctxPonte) {
                    const ctxAt = this._ctxPonte.obterContextoAtivo();
                    const vincsSub = Array.isArray(ctxAt && ctxAt.variaveisVinculadasDom) ? ctxAt.variaveisVinculadasDom.filter((b) => b && !b.desabilitado && b.objeto) : [];
                    const subIdAlvo = String((params.subtela && params.subtela.id) || (paramsBruto && typeof paramsBruto.padraoUrl === 'string' && paramsBruto.padraoUrl.trim().startsWith('#_') ? paramsBruto.padraoUrl.trim().slice(2) : '') || '').trim().toLowerCase();
                    const objVerId = String((paramsBruto && paramsBruto.objetoVerificar) || '').replace(/^@_?/, '').trim().toLowerCase();
                    if (vincsSub.length > 0 && (subIdAlvo || objVerId)) {
                        const ehFechamento = (operacao === 'tab.close' || (operacao === 'tab.action' && String(params.acaoNaAba || '').toLowerCase().includes('close') && String(params.modoMatch || params.mode || '').toLowerCase() === 'always'));
                        const ehVerificacao = (operacao === 'tab.verify' || operacao === 'window.verify');
                        if (ehFechamento || ehVerificacao) {
                            const resV = (ehVerificacao && r && r.ok && r.resultado && typeof r.resultado === 'object') ? r.resultado : null;
                            vincsSub.forEach((b) => {
                                const bObj = String(b.objeto || '').replace(/^@_?/, '').trim().toLowerCase();
                                const rvB = (() => { try { return this._ctxPonte.resolverAlvoComInterpolacao(b.objeto); } catch (_) { return null; } })();
                                const bSub = String((rvB && rvB.subtelaId) || (rvB && rvB.subtela && rvB.subtela.id) || '').trim().toLowerCase();
                                const casaSub = Boolean(subIdAlvo && bSub === subIdAlvo);
                                const casaObj = Boolean(objVerId && bObj === objVerId);
                                if (!casaSub && !casaObj) return;
                                if (ehFechamento) {
                                    this._ctxPonte.definirVariavelAtiva(b.variavel, '');
                                } else if (ehVerificacao && (!objVerId || casaObj)) {
                                    this._ctxPonte.definirVariavelAtiva(b.variavel, (resV && resV.exists && resV.hasObject && resV.extractedText) ? String(resV.extractedText) : '');
                                }
                            });
                        }
                    }
                    if (r && r.ok && r.tabId && r.tabId !== meta.tabAlvoId && (operacao === 'tab.verify' || operacao === 'window.verify') && r.resultado && r.resultado.loaded) {
                        if (vincsSub.length > 0) {
                            const vincsRes = vincsSub.map((b) => { try { const rv = this._ctxPonte.resolverAlvoComInterpolacao(b.objeto); return Object.assign({}, b, { objeto: rv.alvo, subtela: rv.subtela || null, subtelaId: rv.subtelaId || '' }); } catch (_) { return b; } });
                            enviarHalSw({ acao: 'HAL_OBSERVAR_VINCULOS', tabAlvoId: r.tabId, contextoId: meta.contextoId, sessaoId: meta.sessaoId, vinculos: vincsRes }).catch(() => { });
                        }
                    }
                }
                return (r && r.ok) ? r.resultado : fallback;
            };
            const enviarHalSw = (payloadHal) => new Promise((resolve) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') { resolve({ ok: false, erro: 'runtime_indisponivel' }); return; }
                const fnEnv = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                fnEnv('automate', payloadHal, (r) => { resolve((chrome.runtime && chrome.runtime.lastError) ? { ok: false, erro: chrome.runtime.lastError.message } : (r || { ok: false })); });
            });
            const obterHalAcoesLocal = () => {
                if (root && root.JusGovInstanciaBrowserHalAcoes) return root.JusGovInstanciaBrowserHalAcoes;
                if (root && typeof root.JusGovBrowserHalAcoes === 'function') { root.JusGovInstanciaBrowserHalAcoes = new root.JusGovBrowserHalAcoes(); return root.JusGovInstanciaBrowserHalAcoes; }
                return null;
            };
            const invocarHalFrame = async (operacao, argsBrutos = [], indicesAlvo = [0], retornarEnvelope = false) => {
                const a = Array.isArray(argsBrutos) ? argsBrutos.slice() : [];
                const idxs = Array.isArray(indicesAlvo) ? indicesAlvo : (indicesAlvo >= 0 ? [indicesAlvo] : []);
                let subtela = null, subtelaId = '', algumHandleQual = false;
                if (this._ctxPonte) {
                    for (let k = 0; k < idxs.length; k++) {
                        const idx = idxs[k];
                        if (idx >= 0 && a[idx] !== undefined && a[idx] !== null && a[idx] !== '') {
                            const resA = this._ctxPonte.resolverAlvoComInterpolacao(a[idx]);
                            a[idx] = resA.alvo;
                            if (!subtela && resA.subtela) { subtela = resA.subtela; subtelaId = resA.subtelaId; }
                            if (typeof resA.alvo === 'string' && /^h@\d+:\d+:h_\d+$/.test(resA.alvo)) algumHandleQual = true;
                        }
                    }
                }
                const remoto = (operacao === 'web.navigate') || algumHandleQual || (this._ctxPonte ? this._ctxPonte.deveRotearRemoto(idxs.length > 0 ? a[idxs[0]] : null) : false);
                if (!remoto) {
                    if (operacao.startsWith('ui.')) {
                        const uiInj = (root && root.JusGovInstanciaUiInjector) || (root && typeof root.JusGovUiInjector === 'function' ? (root.JusGovInstanciaUiInjector = new root.JusGovUiInjector()) : null);
                        if (uiInj && typeof uiInj.executarAcaoUi === 'function') { const rU = await uiInj.executarAcaoUi(operacao, a); return retornarEnvelope ? { ok: true, resultado: rU, frameId: 0, tabId: 0 } : rU; }
                    }
                    const halDrv = (root && root.JusGovInstanciaBrowserHal) || (root && typeof root.JusGovBrowserHalDriver === 'function' ? (root.JusGovInstanciaBrowserHal = new root.JusGovBrowserHalDriver()) : null);
                    if (halDrv && typeof halDrv[operacao] === 'function') { const rL = await halDrv[operacao].apply(halDrv, a); return retornarEnvelope ? { ok: true, resultado: rL, frameId: 0, tabId: 0 } : rL; }
                    const halAc = obterHalAcoesLocal();
                    if (halAc && typeof halAc.executarAcao === 'function') { const rAc = await halAc.executarAcao(operacao, a); return retornarEnvelope ? { ok: true, resultado: rAc, frameId: 0, tabId: 0 } : rAc; }
                }
                const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 };
                const resp = await enviarHalSw({ acao: 'HAL_EXEC_FRAME', operacao, args: a, subtela, subtelaId, sessaoId: meta.sessaoId, tabAlvoId: meta.tabAlvoId });
                if (retornarEnvelope) return resp || { ok: false };
                return (resp && resp.ok) ? resp.resultado : null;
            };
            const invocarDialogoTopo = async (tipoDialogo, argsDlg = [], ctxE = {}) => {
                const payDlg = this._ctxPonte ? this._ctxPonte.montarPayloadDialogo(tipoDialogo, argsDlg, ctxE) : {};
                const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 };
                const resp = await enviarHalSw({ acao: 'HAL_DIALOG_EXEC', tipoDialogo, payload: payDlg, sessaoId: meta.sessaoId, tabAlvoId: meta.tabAlvoId });
                const bruto = (resp && resp.ok) ? resp.resultado : null;
                return this._ctxPonte ? this._ctxPonte.aplicarRetornoDialogo(tipoDialogo, bruto, ctxE) : bruto;
            };
            this.registrarFuncaoWit('web.exists', 'dom-bridge', 'dom', async (args) => { const alvos = (args || []).flat(); if (alvos.length <= 1) return Boolean(await invocarHalFrame('web.exists', [alvos[0]])); for (const o of alvos) { if (!(await invocarHalFrame('web.exists', [o]))) return false; } return true; }, 'bool');
            this.registrarFuncaoWit('web.notExists', 'dom-bridge', 'dom', async (args) => { const alvos = (args || []).flat(); if (alvos.length <= 1) return Boolean(await invocarHalFrame('web.notExists', [alvos[0]])); for (const o of alvos) { if (!(await invocarHalFrame('web.notExists', [o]))) return false; } return true; }, 'bool');
            this.registrarFuncaoWit('web.click', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('web.click', [o, op])), 'bool');
            this.registrarFuncaoWit('web.pointerClick', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('web.pointerClick', [o, op])), 'bool');
            this.registrarFuncaoWit('web.clickFirstVisible', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('web.clickFirstVisible', [o, op])), 'bool');
            this.registrarFuncaoWit('web.readFirstVisible', 'dom-bridge', 'dom', async ([o, a]) => String((await invocarHalFrame('web.readFirstVisible', [o, a || 'Text'])) ?? ''), 'string');
            this.registrarFuncaoWit('web.fill', 'dom-bridge', 'dom', async ([o, t, op]) => Boolean(await invocarHalFrame('web.fill', [o, t, op])), 'bool');
            this.registrarFuncaoWit('web.type', 'dom-bridge', 'dom', async ([o, t, op]) => Boolean(await invocarHalFrame('web.type', [o, t, op])), 'bool');
            this.registrarFuncaoWit('web.read', 'dom-bridge', 'dom', async ([o, a, waitMs, vis, est], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return String((await invocarHalFrame('web.read', [o, nm.attr || a || 'Text', nm.waitMs ?? waitMs ?? 0, nm.visibleOnly ?? vis ?? false, nm.stabilizeMs ?? est ?? 0])) ?? ''); }, 'string');
            this.registrarFuncaoWit('web.readAll', 'dom-bridge', 'dom', async ([o, a], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return (await invocarHalFrame('web.readAll', [o, nm.attr || a || 'Text'])) || []; }, 'list');
            this.registrarFuncaoWit('web.check', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('web.check', [o])), 'bool');
            this.registrarFuncaoWit('web.clickIfUnchecked', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('web.clickIfUnchecked', [o])), 'bool');
            this.registrarFuncaoWit('web.contains', 'dom-bridge', 'dom', async ([t, o], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const alvo = nm.target !== undefined ? nm.target : o; return Boolean(await invocarHalFrame('web.contains', [String(t ?? ''), alvo || ''], alvo ? [1] : [])); }, 'bool');
            this.registrarFuncaoWit('web.notContains', 'dom-bridge', 'dom', async ([t, o], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const alvo = nm.target !== undefined ? nm.target : o; return Boolean(await invocarHalFrame('web.notContains', [String(t ?? ''), alvo || ''], alvo ? [1] : [])); }, 'bool');
            this.registrarFuncaoWit('web.hasClass', 'dom-bridge', 'dom', async ([o, cls, md]) => Boolean(await invocarHalFrame('web.hasClass', [o, String(cls ?? ''), String(md || 'contains')])), 'bool');
            this.registrarFuncaoWit('web.notHasClass', 'dom-bridge', 'dom', async ([o, cls, md]) => Boolean(await invocarHalFrame('web.notHasClass', [o, String(cls ?? ''), String(md || 'contains')])), 'bool');
            this.registrarFuncaoWit('web.hasAttr', 'dom-bridge', 'dom', async ([o, attr, val, op]) => Boolean(await invocarHalFrame('web.hasAttr', [o, String(attr ?? ''), val, String(op || '=')])), 'bool');
            this.registrarFuncaoWit('web.notHasAttr', 'dom-bridge', 'dom', async ([o, attr, val, op]) => Boolean(await invocarHalFrame('web.notHasAttr', [o, String(attr ?? ''), val, String(op || '=')])), 'bool');
            this.registrarFuncaoWit('web.has', 'dom-bridge', 'dom', async ([t, o], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const alvo = nm.target !== undefined ? nm.target : o; return Boolean(await invocarHalFrame('web.has', [String(t ?? ''), alvo || ''], alvo ? [1] : [])); }, 'bool');
            this.registrarFuncaoWit('web.notHas', 'dom-bridge', 'dom', async ([t, o], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const alvo = nm.target !== undefined ? nm.target : o; return Boolean(await invocarHalFrame('web.notHas', [String(t ?? ''), alvo || ''], alvo ? [1] : [])); }, 'bool');
            this.registrarFuncaoWit('web.hasId', 'dom-bridge', 'dom', async ([o, idV, md]) => Boolean(await invocarHalFrame('web.hasId', [o, String(idV ?? ''), String(md || 'equals')])), 'bool');
            this.registrarFuncaoWit('web.notHasId', 'dom-bridge', 'dom', async ([o, idV, md]) => Boolean(await invocarHalFrame('web.notHasId', [o, String(idV ?? ''), String(md || 'equals')])), 'bool');
            this.registrarFuncaoWit('web.hasText', 'dom-bridge', 'dom', async ([o, txtV, md]) => Boolean(await invocarHalFrame('web.hasText', [o, String(txtV ?? ''), String(md || 'contains')])), 'bool');
            this.registrarFuncaoWit('web.notHasText', 'dom-bridge', 'dom', async ([o, txtV, md]) => Boolean(await invocarHalFrame('web.notHasText', [o, String(txtV ?? ''), String(md || 'contains')])), 'bool');
            this.registrarFuncaoWit('web.inFrame', 'dom-bridge', 'dom', async ([fr, sel, ac, val]) => (await invocarHalFrame('web.inFrame', [fr, sel, ac || 'query', val], [0])) || { ok: false, qtd: 0 }, 'record');
            this.registrarFuncaoWit('web.wait', 'dom-bridge', 'dom', async ([o, to, op], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('web.wait', [o, Number(nm.timeoutMs ?? to) || 10000, Object.assign({ visivel: Boolean(nm.visibleOnly) }, op || {})])); }, 'bool');
            this.registrarFuncaoWit('web.waitGone', 'dom-bridge', 'dom', async ([o, to, op], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('web.waitGone', [o, Number(nm.timeoutMs ?? to) || 12000, op || {}])); }, 'bool');
            const _fnWaitEl = async ([a, est, vis, to], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('waitForElements', [a, Number(nm.stabilizeMs ?? est) || 250, Boolean(nm.visibleOnly ?? vis), Number(nm.timeoutMs ?? to) || 8000])); };
            const _fnWaitPg = async ([est, to], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('waitForPageLoad', [Number(nm.stabilizeMs ?? est) || 200, Number(nm.timeoutMs ?? to) || 8000], [])); };
            ['web.waitForElements', 'waitForElements'].forEach((n) => this.registrarFuncaoWit(n, 'dom-bridge', 'dom', _fnWaitEl, 'bool'));
            ['web.waitForPageLoad', 'waitForPageLoad'].forEach((n) => this.registrarFuncaoWit(n, 'dom-bridge', 'dom', _fnWaitPg, 'bool'));
            this.registrarFuncaoWit('dom.watchObject', 'dom-bridge', 'dom', async ([o, v, p, rx, onR], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}, nmI = (ctxE && ctxE.namedArgIdentNames) || {}; const varId = String(nmI.var || (ctxE && ctxE.argIdentNames && ctxE.argIdentNames[1]) || nm.var || v || '').replace(/^\$__?/, ''); return String((await invocarHalFrame('dom.watchObject', [o, varId, nm.prop || p || 'Text', nm.regex || rx || '', nm.onRefresh || onR || ''])) || ''); }, 'string');
            this.registrarFuncaoWit('dom.waitAndSync', 'dom-bridge', 'dom', async ([o, v, p, to], ctxE) => {
                let val = String((await invocarHalFrame('dom.waitAndSync', [o, String(v || ''), p || 'Text', Number(to) || 15000])) ?? '');
                const varId = String((ctxE && ctxE.argIdentNames && ctxE.argIdentNames[1]) || v || '').trim().replace(/^\$__?/, '');
                /* Aplica automaticamente a regex do vinculo DOM declarado em Base.md (evita sujar $_Selecionado-Processo com texto extra) */
                if (varId && this._ctxPonte) {
                    const ctxAtW = this._ctxPonte.obterContextoAtivo();
                    const bndW = Array.isArray(ctxAtW && ctxAtW.variaveisVinculadasDom) ? ctxAtW.variaveisVinculadasDom.find((b) => b && !b.desabilitado && String(b.variavel || '').toLowerCase() === varId.toLowerCase()) : null;
                    if (bndW && bndW.regex && val) {
                        try { const mW = val.match(new RegExp(bndW.regex, 'i')); val = mW ? String(mW[1] !== undefined ? mW[1] : mW[0]) : ''; } catch (_) { }
                    }
                    this._ctxPonte.definirVariavelAtiva(varId, val);
                }
                return val;
            }, 'string');
            this.registrarFuncaoWit('dom.refreshBindings', 'dom-bridge', 'dom', async ([o]) => {
                const resRb = await invocarHalFrame('dom.refreshBindings', [o || '']);
                if (resRb && typeof resRb === 'object') {
                    if (resRb.valores && typeof resRb.valores === 'object' && this._ctxPonte) {
                        Object.keys(resRb.valores).forEach((kV) => this._ctxPonte.definirVariavelAtiva(kV, resRb.valores[kV]));
                    }
                    return Number(resRb.qtd || 0);
                }
                return Number(resRb || 0);
            }, 'u32');
            this.registrarFuncaoWit('dom.state', 'dom-bridge', 'dom', async ([o, css, xp, tm, w]) => (await invocarHalFrame('dom.state', [o, String(css || ''), String(xp || ''), String(tm || ''), Number(w) || 0])) || { exists: false }, 'record');
            this.registrarFuncaoWit('dom.bind', 'dom-bridge', 'dom', async ([o, v, ev, cond, p]) => String((await invocarHalFrame('dom.bind', [o, String(v || ''), String(ev || ''), String(cond || 'exists'), String(p || 'Text')])) || ''), 'string');
            this.registrarFuncaoWit('dom.on', 'dom-bridge', 'dom', async ([o, ev, cond, v]) => String((await invocarHalFrame('dom.on', [o, String(ev || ''), String(cond || 'exists'), String(v || '')])) || ''), 'string');
            [
                ['tab.exists', ([u]) => ({ padraoUrl: String(u || '') }), 'bool', false],
                ['window.exists', ([a]) => ({ padraoUrl: String(a || '').replace(/^#_?/, '') }), 'bool', false],
                ['tab.state', ([u, o, rx, fr, fc]) => ({ padraoUrl: String(u || ''), objetoVerificar: o ? limparObj(o) : '', regexExtrair: String(rx || ''), frameSeletor: String(fr || ''), apenasFilhas: fc !== false }), 'record', { ok: false, exists: false }],
                ['window.state', ([u, o, rx, fc]) => ({ padraoUrl: String(u || ''), objetoVerificar: o ? limparObj(o) : '', regexExtrair: String(rx || ''), apenasFilhas: fc !== false }), 'record', { ok: false, exists: false }],
                ['tab.waitLoaded', ([u, to, nb, fc], nm) => ({ padraoUrl: String(u || ''), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 12000, exigirNaoBranco: (nm.requireNonBlank ?? nb) !== false, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['tab.waitReady', ([u, to, nb, fc], nm) => ({ padraoUrl: String(u || ''), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 12000, exigirNaoBranco: (nm.requireNonBlank ?? nb) !== false, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['window.waitLoaded', ([u, to, nb, fc], nm) => ({ padraoUrl: String(u || ''), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 12000, exigirNaoBranco: (nm.requireNonBlank ?? nb) !== false, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['tab.isBlank', ([u, fc], nm) => ({ padraoUrl: String(u || ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['window.isBlank', ([u, fc], nm) => ({ padraoUrl: String(u || ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['tab.hasObject', ([u, o, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['window.hasObject', ([u, o, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['tab.waitObject', ([u, o, to, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 10000, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['window.waitObject', ([u, o, to, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 10000, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false],
                ['tab.verify', ([u, o, esp, rx, w, fr, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), textoEsperado: String(nm.expected ?? esp ?? ''), regexExtrair: String(nm.regex ?? rx ?? ''), aguardarCargaMs: Number(nm.waitMs ?? nm.timeoutMs ?? w ?? 8000), frameSeletor: String(nm.frame ?? fr ?? ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'record', { ok: false }],
                ['window.verify', ([u, o, esp, rx, w, fr, fc], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), textoEsperado: String(nm.expected ?? esp ?? ''), regexExtrair: String(nm.regex ?? rx ?? ''), aguardarCargaMs: Number(nm.waitMs ?? nm.timeoutMs ?? w ?? 8000), frameSeletor: String(nm.frame ?? fr ?? ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'record', { ok: false }],
                ['tab.close', ([u, fc], nm) => ({ padraoUrl: String(u || ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'u32', 0],
                ['window.close', ([u, fc], nm) => ({ padraoUrl: String(u || ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'u32', 0],
                ['tab.read', ([u, o, rx, w], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), regexExtrair: String(nm.regex ?? rx ?? ''), aguardarCargaMs: Number(nm.waitMs ?? nm.timeoutMs ?? w ?? 0), apenasFilhas: nm.onlyChildren !== false }), 'string', ''],
                ['tab.readAll', ([u, o, rx, w], nm) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(nm.target ?? o), regexExtrair: String(nm.regex ?? rx ?? ''), aguardarCargaMs: Number(nm.waitMs ?? nm.timeoutMs ?? w ?? 0), apenasFilhas: nm.onlyChildren !== false }), 'list', []],
                ['tab.open', ([u, a, w]) => ({ url: String(u || ''), ativa: Boolean(a), aguardarCargaMs: Number(w) || 0 }), 'u32', 0],
                ['tab.focus', ([u]) => ({ padraoUrl: String(u || ''), modo: 'url' }), 'bool', false],
                ['tab.switchPrevious', () => ({ modo: 'anterior' }), 'bool', false],
                ['tab.title', ([u, w, fc]) => ({ prop: 'title', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string', ''],
                ['tab.url', ([u, w, fc]) => ({ prop: 'url', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string', ''],
                ['tab.status', ([u, w, fc]) => ({ prop: 'status', padraoUrl: String(u || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string', ''],
                ['tab.searchText', ([u, txt, rx, fr, w, fc]) => ({ padraoUrl: String(u || ''), textoProcurar: String(txt || ''), regexExtrair: String(rx || ''), frameSeletor: String(fr || ''), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'record', { ok: false }],
                ['tab.prop', ([u, prop, w, fc]) => ({ padraoUrl: String(u || ''), prop: String(prop || 'url'), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string', ''],
                ['tab.readObject', ([u, obj, attr, w, fc]) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(obj), atributo: String(attr || 'Text'), aguardarMs: Number(w) || 0, apenasFilhas: fc !== false }), 'string', ''],
                ['tab.waitChanged', ([u, prop, to, fc]) => ({ padraoUrl: String(u || ''), prop: String(prop || 'any'), timeoutMs: Number(to) || 10000, apenasFilhas: fc !== false }), 'record', { ok: false, changed: false }],
                ['tab.watch', ([u, v, prop, obj, txt, to, fc]) => ({ padraoUrl: String(u || ''), variavel: String(v || ''), prop: String(prop || 'url'), objetoVerificar: obj ? limparObj(obj) : '', textoProcurar: String(txt || ''), timeoutMs: Number(to) || 30000, apenasFilhas: fc !== false }), 'bool', false],
                ['tab.bind', ([u, v, ev, cond, prop, to]) => ({ padraoUrl: String(u || ''), variavel: String(v || ''), evento: String(ev || ''), condicao: String(cond || 'loaded'), prop: String(prop || 'url'), timeoutMs: Number(to) || 30000 }), 'bool', false],
                ['tab.on', ([u, ev, cond, v, to]) => ({ padraoUrl: String(u || ''), evento: String(ev || ''), condicao: String(cond || 'loaded'), variavel: String(v || ''), timeoutMs: Number(to) || 30000 }), 'bool', false],
                ['tab.waitFocus', ([to]) => ({ timeoutMs: Number(to) || 60000 }), 'bool', false],
                ['tab.waitOpen', ([u, to, fc], nm) => ({ padraoUrl: String(u || ''), timeoutMs: Number(nm.timeoutMs ?? nm.waitMs ?? to) || 5000, apenasFilhas: (nm.onlyChildren ?? fc) !== false }), 'bool', false, 'waitForWindow'],
                ['tab.waitClose', ([u, to]) => ({ padraoUrl: String(u || ''), timeoutMs: Number(to) || 30000 }), 'bool', false],
                ['window.waitForOpen', ([f, to]) => ({ filtro: String(f || ''), timeoutMs: Number(to) || 15000 }), 'bool', false, 'waitForWindow'],
                ['waitForWindow', ([f, to]) => ({ filtro: String(f || ''), timeoutMs: Number(to) || 15000 }), 'bool', false],
                ['tab.check', ([u, o, rx, esp, md, w, fc]) => ({ padraoUrl: String(u || ''), objetoVerificar: limparObj(o), regexExtrair: String(rx || ''), textoEsperado: String(esp || ''), modoMatch: String(md || 'igual'), aguardarCargaMs: Number(w) || 0, apenasFilhas: fc !== false }), 'bool', false],
                ['tab.action', ([u, o, rx, esp, md, ac, oA, ifV, txt, fc], nm) => { const tg = nm.target !== undefined ? nm.target : o, oa = nm.actionTarget !== undefined ? nm.actionTarget : oA; return { padraoUrl: String(u || ''), objetoVerificar: tg ? limparObj(tg) : '', regexExtrair: String(nm.regex ?? rx ?? ''), textoEsperado: String(nm.expected ?? esp ?? ''), modoMatch: String(nm.mode ?? nm.modo ?? md ?? 'notEqual'), acaoNaAba: String(nm.action ?? ac ?? 'clickAndClose'), objetoAcao: oa ? limparObj(oa) : '', executarAcao: (nm.ifVar !== undefined ? Boolean(nm.ifVar) : (ifV !== false)), textoPreencher: String(nm.text ?? txt ?? ''), apenasFilhas: (nm.onlyChildren ?? fc) !== false }; }, 'record', { ok: false }]
            ].forEach(([opTab, mkTab, retTab, fbTab, halOp]) => this.registrarFuncaoWit(opTab, 'tabs-bridge', 'abas', async (args, ctxE) => await invocarHalTab(halOp || opTab, mkTab(args || [], (ctxE && ctxE.namedArgs) || {}), fbTab), retTab));
            this.registrarFuncaoWit('sync.netIdle', 'sync-bridge', 'dom', async (a) => Boolean(await invocarHalFrame('aguardarRedeOciosa', [Number((a && a[0]) || 250), Number((a && a[1]) || 10000)], [])), 'bool');
            ['sync.netWait', 'net.wait'].forEach((op) => this.registrarFuncaoWit(op, 'sync-bridge', 'dom', async (a) => (await invocarHalFrame('aguardarRespostaRede', [String((a && a[0]) || ''), Number((a && a[1]) || 10000)], [])) || { ok: false }, 'record'));
            ['sync.routeWait', 'route.wait'].forEach((op) => this.registrarFuncaoWit(op, 'sync-bridge', 'dom', async (a) => (await invocarHalFrame('aguardarMudancaRota', [String((a && a[0]) || ''), Number((a && a[1]) || 10000)], [])) || { ok: false }, 'record'));
            this.registrarFuncaoWit('net.afterAction', 'sync-bridge', 'dom', async (a) => (await invocarHalFrame('aguardarRedeAposAcao', [String((a && a[0]) || ''), Number((a && a[1]) || 10000)], [])) || { ok: false }, 'record');
            [
                ['sync.throttle', (s, a, sig) => s.aplicarThrottle(a[0], a[1], sig)],
                ['sync.debounce', (s, a, sig) => s.aplicarDebounce(a[0], a[1], sig)],
                ['sync.signal', (s, a) => s.emitirSinal(a[0], a[1])],
                ['sync.waitSignal', (s, a, sig) => s.aguardarSinal(a[0], a[1], a[2], sig)],
                ['sync.barrier', (s, a, sig) => s.aguardarBarreira(a[0], a[1], a[2], sig)],
                ['sync.latch', (s, a, sig) => s.operarLatch('init', a[0], a[1], 15000, sig)],
                ['sync.countDown', (s, a, sig) => s.operarLatch('countdown', a[0], 1, 15000, sig)],
                ['sync.awaitLatch', (s, a, sig) => s.operarLatch('await', a[0], 1, a[1], sig)],
                ['sync.queuePush', (s, a, sig) => s.operarFila('push', a[0], a[1], 15000, sig)],
                ['sync.queuePop', (s, a, sig) => s.operarFila('pop', a[0], null, a[1], sig)],
                ['sync.queueSize', (s, a, sig) => s.operarFila('size', a[0], null, 15000, sig)],
                ['sync.setState', (s, a, sig) => s.aguardarEstado('set', a[0], a[1], 15000, sig)],
                ['sync.waitState', (s, a, sig) => s.aguardarEstado('wait', a[0], a[1], a[2], sig)]
            ].forEach(([fnNm, fnExec]) => {
                this.registrarFuncaoWit(fnNm, 'sync-bridge', 'dom', async (args, ctxE) => {
                    const sch = obterScheduler();
                    if (sch) return await fnExec(sch, args || [], ctxE && ctxE.signal);
                    const r = await enviarHalSw({ acao: 'OFFSCREEN_AUTOMATE_SYNC_EXEC', operacao: fnNm, args: args || [] });
                    return (r && r.ok) ? r.resultado : false;
                }, 'any');
            });
            const _chaveGlobal = (v, ctxE) => { const id0 = (ctxE && ctxE.argIdentNames && ctxE.argIdentNames[0]) || ''; return 'jusgov_global_' + String(id0 || v || '').replace(/^(?:\$\$_?|\$_?|&_)/, ''); };
            this.registrarFuncaoWit('global.get', 'storage-bridge', 'storage', async ([v], ctxE) => { const k = _chaveGlobal(v, ctxE); if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) { const d = await chrome.storage.local.get(k); return d[k] !== undefined ? d[k] : this._globaisMem.get(k); } const r = await enviarHalSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'get', area: 'local', chaves: [k] }); return (r && r.ok && r.dados && r.dados[k] !== undefined) ? r.dados[k] : this._globaisMem.get(k); }, 'any');
            this.registrarFuncaoWit('global.set', 'storage-bridge', 'storage', async ([v, val], ctxE) => { const k = _chaveGlobal(v, ctxE), nm = (ctxE && ctxE.namedArgs) || {}; if (nm.op === 'ifDifferent' && this._globaisMem.get(k) === val) return true; this._globaisMem.set(k, val); if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) { await chrome.storage.local.set({ [k]: val }); return true; } const r = await enviarHalSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'set', area: 'local', dados: { [k]: val } }); return Boolean(r && r.ok); }, 'bool');
            const _nums = (a) => (a || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((v) => Number(String(v ?? 0).replace(',', '.')) || 0);
            const _regObj = (nomes, itf, cap, fn, ret) => nomes.forEach((n) => this.registrarFuncaoWit(n, itf, cap, fn, ret));
            _regObj(['flow.status', 'status'], 'ui-bridge', 'dom', async (args) => { const txt = (args || []).map((x) => String(x ?? '')).join(' '); if (this._ctxPonte) this._ctxPonte.definirStatus(txt); }, 'void');
            _regObj(['flow.wait', 'wait'], 'ui-bridge', 'dom', async (args) => { const totMs = _nums(args).reduce((x, y) => x + Math.max(0, y), 0); await new Promise((r) => setTimeout(r, totMs)); return true; }, 'bool');
            _regObj(['flow.checkStop', 'checkStop'], 'ui-bridge', 'dom', async (_a, ctxE) => Boolean(ctxE && ctxE.signal && ctxE.signal.aborted), 'bool');
            _regObj(['flow.stop', 'stop'], 'ui-bridge', 'dom', (args) => { const txt = (args || []).filter((x) => x !== undefined && x !== null && String(x) !== '').map(String).join(' '); const err = new Error(txt || 'Parada controlada via flow.stop()'); err.paradaControlada = true; throw err; }, 'void');
            _regObj(['text.concat', 'str.concat', 'Concat'], 'stdlib', '', (args) => (args || []).flatMap((x) => Array.isArray(x) ? x : [x]).map((x) => (x === null || x === undefined ? '' : String(x))).join(''), 'string');
            _regObj(['text.contains', 'str.contains', 'contains'], 'stdlib', '', ([alvo, ...buscas]) => Array.isArray(alvo) ? buscas.some((b) => alvo.includes(b)) : buscas.some((b) => String(alvo ?? '').includes(String(b ?? ''))), 'bool');
            _regObj(['text.startsWith', 'str.startsWith'], 'stdlib', '', ([alvo, ...ps]) => ps.some((p) => String(alvo ?? '').startsWith(String(p ?? ''))), 'bool');
            _regObj(['text.endsWith', 'str.endsWith'], 'stdlib', '', ([alvo, ...ss]) => ss.some((s) => String(alvo ?? '').endsWith(String(s ?? ''))), 'bool');
            _regObj(['text.equals', 'str.equals'], 'stdlib', '', ([alvo, ...vs]) => vs.some((v) => String(alvo ?? '') === String(v ?? '')), 'bool');
            _regObj(['text.notEquals', 'str.notEquals'], 'stdlib', '', ([alvo, ...vs]) => vs.every((v) => String(alvo ?? '') !== String(v ?? '')), 'bool');
            _regObj(['text.notContains', 'str.notContains', 'notContains'], 'stdlib', '', ([alvo, ...buscas]) => Array.isArray(alvo) ? buscas.every((b) => !alvo.includes(b)) : buscas.every((b) => !String(alvo ?? '').includes(String(b ?? ''))), 'bool');
            _regObj(['text.notStartsWith', 'str.notStartsWith'], 'stdlib', '', ([alvo, ...ps]) => ps.every((p) => !String(alvo ?? '').startsWith(String(p ?? ''))), 'bool');
            _regObj(['text.notEndsWith', 'str.notEndsWith'], 'stdlib', '', ([alvo, ...ss]) => ss.every((s) => !String(alvo ?? '').endsWith(String(s ?? ''))), 'bool');
            _regObj(['text.has', 'str.has'], 'stdlib', '', ([alvo, ...buscas]) => Array.isArray(alvo) ? buscas.some((b) => alvo.includes(b)) : buscas.some((b) => String(alvo ?? '').toLowerCase().includes(String(b ?? '').toLowerCase())), 'bool');
            _regObj(['text.notHas', 'str.notHas'], 'stdlib', '', ([alvo, ...buscas]) => Array.isArray(alvo) ? buscas.every((b) => !alvo.includes(b)) : buscas.every((b) => !String(alvo ?? '').toLowerCase().includes(String(b ?? '').toLowerCase())), 'bool');
            _regObj(['text.equalsIgnoreCase', 'str.equalsIgnoreCase'], 'stdlib', '', ([alvo, ...vs]) => vs.some((v) => String(alvo ?? '').toLowerCase() === String(v ?? '').toLowerCase()), 'bool');
            _regObj(['text.notEqualsIgnoreCase', 'str.notEqualsIgnoreCase'], 'stdlib', '', ([alvo, ...vs]) => vs.every((v) => String(alvo ?? '').toLowerCase() !== String(v ?? '').toLowerCase()), 'bool');
            _regObj(['text.matches', 'str.matches', 'regex.match'], 'stdlib', '', ([alvo, p, fl]) => { try { return new RegExp(String(p ?? ''), String(fl || 'i')).test(String(alvo ?? '')); } catch (_) { return false; } }, 'bool');
            _regObj(['text.notMatches', 'str.notMatches', 'regex.notMatch'], 'stdlib', '', ([alvo, p, fl]) => { try { return !new RegExp(String(p ?? ''), String(fl || 'i')).test(String(alvo ?? '')); } catch (_) { return true; } }, 'bool');
            _regObj(['list.has', 'list.contains'], 'stdlib', '', ([arr, ...it]) => Array.isArray(arr) && it.some((x) => arr.includes(x)), 'bool');
            _regObj(['list.notHas', 'list.notContains'], 'stdlib', '', ([arr, ...it]) => !Array.isArray(arr) || it.every((x) => !arr.includes(x)), 'bool');
            _regObj(['list.isEmpty'], 'stdlib', '', ([arr]) => !Array.isArray(arr) || arr.length === 0, 'bool');
            _regObj(['list.notEmpty'], 'stdlib', '', ([arr]) => Array.isArray(arr) && arr.length > 0, 'bool');
            _regObj(['obj.has', 'obj.hasKey'], 'stdlib', '', ([o, ...ks]) => Boolean(o && typeof o === 'object') && ks.some((k) => Object.prototype.hasOwnProperty.call(o, String(k))), 'bool');
            _regObj(['obj.notHas', 'obj.notHasKey'], 'stdlib', '', ([o, ...ks]) => !(o && typeof o === 'object') || ks.every((k) => !Object.prototype.hasOwnProperty.call(o, String(k))), 'bool');
            _regObj(['obj.hasValue'], 'stdlib', '', ([o, ...vs]) => Boolean(o && typeof o === 'object') && vs.some((v) => Object.values(o).includes(v)), 'bool');
            _regObj(['obj.notHasValue'], 'stdlib', '', ([o, ...vs]) => !(o && typeof o === 'object') || vs.every((v) => !Object.values(o).includes(v)), 'bool');
            _regObj(['logic.notBetween'], 'stdlib', '', ([x, mn, mx]) => !(Number(x) >= Number(mn) && Number(x) <= Number(mx)), 'bool');
            _regObj(['logic.notIn'], 'stdlib', '', ([v, ...it]) => !it.flatMap((x) => Array.isArray(x) ? x : [x]).some((x) => String(x) === String(v ?? '')), 'bool');
            _regObj(['text.slice', 'str.slice', 'list.slice', 'slice'], 'stdlib', '', ([alvo, ini, fim]) => Array.isArray(alvo) ? alvo.slice(ini, fim) : String(alvo ?? '').slice(ini, fim), 'any');
            const _ap1N = (args, fn) => (args && args.length > 1) ? args.map(fn) : fn(args ? args[0] : undefined); [['trim', (a) => _ap1N(a, (s) => String(s ?? '').trim()), 'any'], ['upper', (a) => _ap1N(a, (s) => String(s ?? '').toUpperCase()), 'any'], ['lower', (a) => _ap1N(a, (s) => String(s ?? '').toLowerCase()), 'any'], ['len', (a) => _ap1N(a, (s) => (Array.isArray(s) ? s.length : String(s ?? '').length)), 'any'], ['split', ([s, sep]) => String(s ?? '').split(String(sep ?? ',')), 'list'], ['join', ([a0, ...r]) => Array.isArray(a0) ? a0.join(String(r[0] ?? ',')) : r.flatMap((x) => Array.isArray(x) ? x : [x]).join(String(a0 ?? ',')), 'string'], ['replace', ([s, ...pares]) => { let t = String(s ?? ''); for (let k = 0; k < pares.length; k += 2) t = t.split(String(pares[k] ?? '')).join(String(pares[k + 1] ?? '')); return t; }, 'string'], ['left', ([s, n]) => String(s ?? '').slice(0, Math.max(0, Number(n) || 0)), 'string'], ['right', ([s, n]) => { const t = String(s ?? ''), k = Math.max(0, Number(n) || 0); return k === 0 ? '' : t.slice(-k); }, 'string'], ['substr', ([s, i, l]) => String(s ?? '').substr(Number(i) || 0, l !== undefined ? Number(l) : undefined), 'string'], ['indexOf', ([s, q]) => String(s ?? '').indexOf(String(q ?? '')), 'i32']].forEach(([m, f, rt]) => _regObj(['text.' + m, 'str.' + m], 'stdlib', '', f, rt));
            _regObj(['type.isBlank', 'type.isBlankOrError', 'text.isBlank', 'isBlank'], 'stdlib', '', (args) => (args && args.length > 0) ? args.every((v) => v === null || v === undefined || v instanceof Error || String(v).trim() === '') : true, 'bool');
            _regObj(['type.isEmpty', 'text.isEmpty'], 'stdlib', '', (args) => (args && args.length > 0) ? args.every((v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) : true, 'bool');
            _regObj(['type.toNumber', 'toNumber'], 'stdlib', '', (a) => _ap1N(a, (v) => Number(String(v ?? 0).replace(',', '.')) || 0), 'any'); _regObj(['type.toInt'], 'stdlib', '', (a) => (a.length === 2 && Number(a[1]) >= 2 && Number(a[1]) <= 36) ? (parseInt(String(a[0] ?? 0), Number(a[1])) || 0) : _ap1N(a, (v) => parseInt(String(v ?? 0), 10) || 0), 'any'); _regObj(['type.toBoolean'], 'stdlib', '', (a) => _ap1N(a, (v) => (typeof v === 'boolean' ? v : /^(?:true|1|sim|yes|on)$/i.test(String(v ?? '').trim()))), 'any'); _regObj(['type.toString', 'toString'], 'stdlib', '', (a) => _ap1N(a, (v) => String(v ?? '')), 'any');
            _regObj(['logic.coalesce', 'coalesce'], 'stdlib', '', (a) => (a || []).find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '', 'any'); _regObj(['logic.all'], 'stdlib', '', (a) => (a || []).every(Boolean), 'bool'); _regObj(['logic.any'], 'stdlib', '', (a) => (a || []).some(Boolean), 'bool'); _regObj(['logic.between'], 'stdlib', '', ([x, mn, mx]) => Number(x) >= Number(mn) && Number(x) <= Number(mx), 'bool'); _regObj(['logic.in'], 'stdlib', '', ([v, ...it]) => it.flatMap((x) => Array.isArray(x) ? x : [x]).some((x) => String(x) === String(v ?? '')), 'bool'); _regObj(['crypto.uuid'], 'crypto-stdlib', '', () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()), 'string');
            _regObj(['math.add', 'math.sum'], 'stdlib', '', (a) => _nums(a).reduce((x, y) => x + y, 0), 'f64'); _regObj(['math.sub'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? ns.slice(1).reduce((x, y) => x - y, ns[0]) : 0; }, 'f64'); _regObj(['math.mul'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? ns.reduce((x, y) => x * y, 1) : 0; }, 'f64');
            _regObj(['math.div'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? ns.slice(1).reduce((x, y) => (y === 0 ? 0 : x / y), ns[0]) : 0; }, 'f64'); _regObj(['math.avg'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? ns.reduce((x, y) => x + y, 0) / ns.length : 0; }, 'f64'); _regObj(['math.min'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? Math.min(...ns) : 0; }, 'f64'); _regObj(['math.max'], 'stdlib', '', (a) => { const ns = _nums(a); return ns.length ? Math.max(...ns) : 0; }, 'f64');
            /* ADR-085 / ARQ-115: Biblioteca Padrão Marca (Crypto + Math + Str + Date + JSON + URL + Array + Obj) */
            const StdCls = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
            if (StdCls && typeof StdCls.obterMapaFuncoesStdlib === 'function') { StdCls.obterMapaFuncoesStdlib().forEach((fnStd, nmStd) => { if (!this._indiceFuncoesWit.has(nmStd)) this.registrarFuncaoWit(nmStd, nmStd.startsWith('crypto.') ? 'crypto-stdlib' : 'stdlib', '', fnStd, 'any'); }); }
            const _rxFb = (nm, fn) => { if (!this._indiceFuncoesWit.has(nm)) this.registrarFuncaoWit(nm, 'stdlib', '', fn, 'any'); };
            _rxFb('regex.parse', ([t, p, g]) => { try { const m = String(t ?? '').match(new RegExp(String(p || ''), 'i')); return m ? String(m[Number(g) || 0] ?? '') : ''; } catch (_) { return ''; } }); _rxFb('regex.test', ([p, t]) => { try { return new RegExp(String(p || ''), 'i').test(String(t ?? '')); } catch (_) { return false; } }); _rxFb('regex.notTest', ([p, t]) => { try { return !new RegExp(String(p || ''), 'i').test(String(t ?? '')); } catch (_) { return true; } }); _rxFb('regex.replace', ([t, p, r]) => { try { return String(t ?? '').replace(new RegExp(String(p || ''), 'gi'), String(r ?? '')); } catch (_) { return String(t ?? ''); } });
            _rxFb('date.today', () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; }); _rxFb('date.parse', ([s]) => { const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime() : Date.parse(String(s || '')); }); _rxFb('date.diff', ([a, b]) => Math.round((Number(b) - Number(a)) / 86400000)); _rxFb('date.compare', ([a, b]) => (Number(a) < Number(b) ? -1 : (Number(a) > Number(b) ? 1 : 0)));
            this.registrarFuncaoWit('web.locate', 'dom-bridge', 'dom', async ([spec, opts]) => await invocarHalFrame('web.locate', [spec, opts]), 'record');
            this.registrarFuncaoWit('web.smartClick', 'dom-bridge', 'dom', async ([spec, opts]) => Boolean(await invocarHalFrame('web.smartClick', [spec, opts])), 'bool');
            this.registrarFuncaoWit('web.smartFill', 'dom-bridge', 'dom', async ([spec, val, opts]) => Boolean(await invocarHalFrame('web.smartFill', [spec, val, opts])), 'bool');
            this.registrarFuncaoWit('web.smartSelect', 'dom-bridge', 'dom', async ([spec, optTxt, opts]) => Boolean(await invocarHalFrame('web.smartSelect', [spec, optTxt, opts])), 'bool');
            this.registrarFuncaoWit('web.waitReady', 'sync-bridge', 'dom', async ([a0, a1], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}, ehObj = a0 && typeof a0 === 'object'; return Boolean(await invocarHalFrame('web.waitReady', [ehObj ? a0.silencioMs : (nm.silencioMs ?? 200), Number(nm.timeoutMs ?? (ehObj ? a0.timeoutMs : a0)) || 10000, String(nm.busySelectors ?? (ehObj ? a0.busySelectors : a1) ?? '')], [])); }, 'bool');
            this.registrarFuncaoWit('dialog.form', 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('form', args, ctxE), 'string');
            this.registrarFuncaoWit('dialog.message', 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('message', args, ctxE), 'string');
            this.registrarFuncaoWit('dialog.input', 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('input', args, ctxE), 'string');
            this.registrarFuncaoWit('dialog.select', 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('select', args, ctxE), 'string');
            this.registrarFuncaoWit('dialog.date', 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('date', args, ctxE), 'string');
            _regObj(['dialog.msgbox', 'msgbox'], 'ui-bridge', 'dom', async (args, ctxE) => await invocarDialogoTopo('msgbox', args, ctxE), 'string');
            this.registrarFuncaoWit('subscreen.exists', 'tabs-bridge', 'abas', async ([a]) => this._ctxPonte ? this._ctxPonte.consultarSubtela('exists', a) : false, 'bool');
            this.registrarFuncaoWit('subscreen.read', 'dom-bridge', 'dom', async ([id]) => this._ctxPonte ? this._ctxPonte.consultarSubtela('read', id) : { ok: false }, 'record');
            this.registrarFuncaoWit('subtela.read', 'dom-bridge', 'dom', async ([id]) => this._ctxPonte ? this._ctxPonte.consultarSubtela('read', id) : { ok: false }, 'record');
            this.registrarFuncaoWit('web.clickMatching', 'dom-bridge', 'dom', async ([o, rx, attr, exc, dly, lim], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const rxStr = Array.isArray(rx) ? rx.filter(Boolean).join('|') : String(rx ?? ''); const excVal = nm.excludeRegex ?? exc ?? ''; const excStr = Array.isArray(excVal) ? excVal.filter(Boolean).join('|') : String(excVal); return Number((await invocarHalFrame('web.clickMatching', [o, rxStr, { attr: nm.attr ?? attr ?? 'Text', excludeRegex: excStr, delayMs: Number(nm.delayMs ?? dly) || 0, limite: Number(nm.limit ?? nm.max ?? lim) || 50 }])) || 0); }, 'u32');
            this.registrarFuncaoWit('web.clickText', 'dom-bridge', 'dom', async ([o, txt, op]) => Boolean(await invocarHalFrame('web.clickText', [o, txt, op])), 'bool');
            this.registrarFuncaoWit('web.clickLink', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('web.clickLink', [o, op])), 'bool');
            this.registrarFuncaoWit('web.ensureOpen', 'dom-bridge', 'dom', async ([o, ind, to], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('web.ensureOpen', [o, ind, Number(nm.timeoutMs ?? to) || 4000], [0, 1])); }, 'bool');
            this.registrarFuncaoWit('web.ensureClosed', 'dom-bridge', 'dom', async ([o, ind, to], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return Boolean(await invocarHalFrame('web.ensureClosed', [o, ind, Number(nm.timeoutMs ?? to) || 4000], [0, 1])); }, 'bool');
            this.registrarFuncaoWit('web.waitChange', 'dom-bridge', 'dom', async ([o, to, attr], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; return String((await invocarHalFrame('web.waitChange', [o, Number(nm.timeoutMs ?? to) || 8000, nm.attr || attr || 'Text'])) ?? ''); }, 'string');
            this.registrarFuncaoWit('web.waitContent', 'dom-bridge', 'dom', async ([txt, o, to], ctxE) => { const nm = (ctxE && ctxE.namedArgs) || {}; const alvo = nm.target !== undefined ? nm.target : o; return Boolean(await invocarHalFrame('web.waitContent', [String(txt ?? ''), alvo || '', Number(nm.timeoutMs ?? to) || 8000], alvo ? [1] : [])); }, 'bool');
            this.registrarFuncaoWit('web.hover', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('web.hover', [o])), 'bool');
            this.registrarFuncaoWit('web.sendKeys', 'dom-bridge', 'dom', async ([k, o]) => Boolean(await invocarHalFrame('web.sendKeys', [k, o || null], o ? [1] : [])), 'bool');
            this.registrarFuncaoWit('web.navigate', 'dom-bridge', 'dom', async ([u]) => Boolean(await invocarHalFrame('web.navigate', [u], [])), 'bool');
            this.registrarFuncaoWit('web.shadow', 'dom-bridge', 'dom', async ([h, s]) => await invocarHalFrame('web.shadow', [s ? `${h} >>> ${s}` : h]), 'string');
            this.registrarFuncaoWit('web.shadowAll', 'dom-bridge', 'dom', async ([h, s]) => (await invocarHalFrame('web.shadowAll', [s ? `${h} >>> ${s}` : h])) || [], 'list');
            this.registrarFuncaoWit('web.dispatch', 'dom-bridge', 'dom', async ([o, ev, op]) => Boolean(await invocarHalFrame('web.dispatch', [o, ev, op])), 'bool');
            this.registrarFuncaoWit('web.rect', 'dom-bridge', 'dom', async ([o]) => await invocarHalFrame('web.rect', [o]), 'record');
            this.registrarFuncaoWit('web.isVisible', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('web.isVisible', [o])), 'bool');
            this.registrarFuncaoWit('web.isObscured', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('web.isObscured', [o])), 'bool');
            this.registrarFuncaoWit('web.dataset', 'dom-bridge', 'dom', async ([o, k]) => await invocarHalFrame('web.dataset', [o, k]), 'any');
            this.registrarFuncaoWit('web.setDataset', 'dom-bridge', 'dom', async ([o, k, v]) => Boolean(await invocarHalFrame('web.setDataset', [o, k, v])), 'bool');
            this.registrarFuncaoWit('web.clickDownload', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('web.clickDownload', [o, op])), 'bool');
            this.registrarFuncaoWit('sync.domStable', 'sync-bridge', 'dom', async ([a0, a1, a2]) => { const primNum = typeof a0 === 'number' || (typeof a0 === 'string' && /^\d+$/.test(a0.trim())); return Boolean(await invocarHalFrame('sync.domStable', [a0, a1, a2], primNum ? (a2 ? [2] : []) : (a0 ? [0] : []))); }, 'bool');
            this.registrarFuncaoWit('sync.inViewport', 'sync-bridge', 'dom', async ([o, a1, a2]) => { const toMs = (typeof a1 === 'number' && a1 <= 1) ? (Number(a2) || 10000) : (Number(a1) || 5000); return Boolean(await invocarHalFrame('sync.inViewport', [o, toMs, { viewport: true }])); }, 'bool');
            this.registrarFuncaoWit('dom.unwatchObject', 'dom-bridge', 'dom', async ([id]) => Boolean(await invocarHalFrame('dom.unwatchObject', [String(id || '')])), 'bool');
            this.registrarFuncaoWit('dom.unwatchAll', 'dom-bridge', 'dom', async () => Boolean(await invocarHalFrame('dom.unwatchAll', [])), 'bool');            this.registrarFuncaoWit('dom.metaSet', 'dom-bridge', 'dom', async ([o, k, v]) => Boolean(await invocarHalFrame('dom.metaSet', [o, k, v])), 'bool');
            this.registrarFuncaoWit('dom.metaGet', 'dom-bridge', 'dom', async ([o, k]) => await invocarHalFrame('dom.metaGet', [o, k]), 'any');
            this.registrarFuncaoWit('dom.metaDelete', 'dom-bridge', 'dom', async ([o, k]) => Boolean(await invocarHalFrame('dom.metaDelete', [o, k])), 'bool');
            this.registrarFuncaoWit('dom.markSeen', 'dom-bridge', 'dom', async ([o, k]) => Boolean(await invocarHalFrame('dom.markSeen', [o, k])), 'bool');
            this.registrarFuncaoWit('dom.isSeen', 'dom-bridge', 'dom', async ([o, k]) => Boolean(await invocarHalFrame('dom.isSeen', [o, k])), 'bool');
            this.registrarFuncaoWit('dom.waitVisible', 'dom-bridge', 'dom', async ([o, ms, op]) => Boolean(await invocarHalFrame('dom.waitVisible', [o, ms, op])), 'bool');
            this.registrarFuncaoWit('dom.acquire', 'dom-bridge', 'dom', async ([o]) => await invocarHalFrame('adquirirHandle', [o]), 'string');
            this.registrarFuncaoWit('dom.release', 'dom-bridge', 'dom', async ([id]) => Boolean(await invocarHalFrame('liberarHandle', [String(id || '')])), 'bool');
            this.registrarFuncaoWit('dom.resetUniverse', 'dom-bridge', 'dom', async () => await invocarHalFrame('resetarUniverso', [], []), 'record');
            this.registrarFuncaoWit('dom.focused', 'dom-bridge', 'dom', async () => await invocarHalFrame('obterElementoFocado', [], []), 'string');
            this.registrarFuncaoWit('dom.count', 'dom-bridge', 'dom', async ([s]) => Number((await invocarHalFrame('contarElementos', [s])) || 0), 'u32');
            this.registrarFuncaoWit('dom.testSelector', 'dom-bridge', 'dom', async ([s]) => (await invocarHalFrame('testarSeletor', [s])) || { valido: false, quantidade: 0, visiveis: 0, amostra: [] }, 'record');
            this.registrarFuncaoWit('dom.parent', 'dom-bridge', 'dom', async ([o]) => await invocarHalFrame('obterPai', [o]), 'string');
            this.registrarFuncaoWit('dom.children', 'dom-bridge', 'dom', async ([o, f]) => (await invocarHalFrame('obterFilhos', [o, f])) || [], 'list');
            this.registrarFuncaoWit('dom.hasChildren', 'dom-bridge', 'dom', async ([o]) => Boolean(await invocarHalFrame('temFilhos', [o])), 'bool');
            this.registrarFuncaoWit('dom.nextSibling', 'dom-bridge', 'dom', async ([o]) => await invocarHalFrame('obterIrmaoProximo', [o]), 'string');
            this.registrarFuncaoWit('dom.prevSibling', 'dom-bridge', 'dom', async ([o]) => await invocarHalFrame('obterIrmaoAnterior', [o]), 'string');
            this.registrarFuncaoWit('dom.ancestors', 'dom-bridge', 'dom', async ([o, m]) => (await invocarHalFrame('obterAncestrais', [o, m])) || [], 'list');
            this.registrarFuncaoWit('dom.isDescendant', 'dom-bridge', 'dom', async ([o, a]) => Boolean(await invocarHalFrame('ehDescendenteDe', [o, a], [0, 1])), 'bool');
            this.registrarFuncaoWit('dom.index', 'dom-bridge', 'dom', async ([o, mt]) => { const r = await invocarHalFrame('obterIndiceElemento', [o, null, Boolean(mt)]); return typeof r === 'number' ? r : -1; }, 'i32');
            this.registrarFuncaoWit('dom.ensureVisible', 'dom-bridge', 'dom', async ([o, op]) => Boolean(await invocarHalFrame('garantirVisivel', [o, op || {}])), 'bool');
            this.registrarFuncaoWit('dom.rectGlobal', 'dom-bridge', 'dom', async ([o]) => {
                const envR = await invocarHalFrame('obterRetanguloGlobalLocal', [o], [0], true);
                const rectLoc = (envR && envR.ok) ? envR.resultado : null;
                if (!rectLoc) return null;
                const fid = Number((envR && envR.frameId) || 0);
                if (rectLoc.bloqueadoCrossOrigin || fid > 0) {
                    const envPuro = await invocarHalFrame('obterRetanguloLocal', [o], [0], true);
                    const rectPuro = (envPuro && envPuro.ok && envPuro.resultado) ? envPuro.resultado : rectLoc;
                    const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 };
                    const rSw = await enviarHalSw({ acao: 'HAL_RECT_GLOBAL_CROSS_ORIGIN', rectLocal: rectPuro, tabId: Number((envR && envR.tabId) || meta.tabAlvoId || 0), frameId: fid, sessaoId: meta.sessaoId });
                    if (rSw && rSw.ok && rSw.rect) return rSw.rect;
                }
                return rectLoc;
            }, 'record');
            this.registrarFuncaoWit('dom.fromPoint', 'dom-bridge', 'dom', async ([x, y]) => await invocarHalFrame('obterElementoNoPonto', [Number(x), Number(y)], []), 'string');
            this.registrarFuncaoWit('dom.options', 'dom-bridge', 'dom', async ([o]) => (await invocarHalFrame('obterOpcoesSelect', [o])) || [], 'list');
            this.registrarFuncaoWit('dom.getAttr', 'dom-bridge', 'dom', async ([o, n]) => await invocarHalFrame('obterAtributo', [o, String(n || '')]), 'any');
            this.registrarFuncaoWit('dom.getAttrAll', 'dom-bridge', 'dom', async ([o, ns]) => (await invocarHalFrame('obterAtributosTodos', [o, ns])) || {}, 'record');
            this.registrarFuncaoWit('dom.setAttrAll', 'dom-bridge', 'dom', async ([o, mp]) => (await invocarHalFrame('definirAtributosTodos', [o, mp])) || { aplicados: 0, bloqueados: [] }, 'record');
            this.registrarFuncaoWit('dom.getProp', 'dom-bridge', 'dom', async ([o, p]) => await invocarHalFrame('obterPropriedade', [o, String(p || '')]), 'any');
            this.registrarFuncaoWit('dom.setProp', 'dom-bridge', 'dom', async ([o, p, v]) => Boolean(await invocarHalFrame('definirPropriedade', [o, String(p || ''), v])), 'bool');
            this.registrarFuncaoWit('dom.watchChanges', 'dom-bridge', 'dom', async ([k, s, op]) => { const r = await invocarHalFrame('observarMudancas', [String(k || ''), s, op || {}], [1]); return Boolean(r && (r === true || r.ok)); }, 'bool');
            this.registrarFuncaoWit('dom.didChange', 'dom-bridge', 'dom', async ([k, rst]) => Boolean(await invocarHalFrame('houveMudancaElementos', [String(k || ''), rst !== false], [])), 'bool');
            this.registrarFuncaoWit('dom.unwatchChanges', 'dom-bridge', 'dom', async ([k]) => Boolean(await invocarHalFrame('descartarObservador', [String(k || '')], [])), 'bool');
            this.registrarFuncaoWit('dom.smartSearch', 'dom-bridge', 'dom', async ([t, op]) => (await invocarHalFrame('buscarTextoInteligente', [String(t || ''), op || {}], [])) || [], 'list');
            this.registrarFuncaoWit('dom.baseUri', 'dom-bridge', 'dom', async () => String((await invocarHalFrame('obterBaseUri', [], [])) || ''), 'string');
            this.registrarFuncaoWit('dom.extractTable', 'dom-bridge', 'dom', async ([o, op]) => (await invocarHalFrame('extrairTabela', [o, null, op || {}])) || { ok: false, linhas: [], cabecalho: [], objetos: [] }, 'record');
            this.registrarFuncaoWit('dom.extractList', 'dom-bridge', 'dom', async ([s, mp, op]) => (await invocarHalFrame('extrairLista', [s, mp || {}, null, op || {}])) || [], 'list');
            this.registrarFuncaoWit('tab.getZoom', 'tabs-bridge', 'abas', async ([alvo]) => { const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 }; const r = await enviarHalSw(typeof alvo === 'number' ? { acao: 'HAL_TAB_GET_ZOOM', tabId: alvo, sessaoId: meta.sessaoId } : { acao: 'HAL_TAB_GET_ZOOM', padraoUrl: String(alvo || ''), tabAlvoId: meta.tabAlvoId, sessaoId: meta.sessaoId }); return (r && r.ok) ? Number(r.zoom || 1) : 1; }, 'f64');
            this.registrarFuncaoWit('tab.setZoom', 'tabs-bridge', 'abas', async ([fator, alvo]) => { const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 }; const r = await enviarHalSw(typeof alvo === 'number' ? { acao: 'HAL_TAB_SET_ZOOM', zoom: Number(fator), tabId: alvo, sessaoId: meta.sessaoId } : { acao: 'HAL_TAB_SET_ZOOM', zoom: Number(fator), padraoUrl: String(alvo || ''), tabAlvoId: meta.tabAlvoId, sessaoId: meta.sessaoId }); return (r && r.ok) ? Number(r.zoom || 1) : 1; }, 'f64');
            this.registrarFuncaoWit('tab.reload', 'tabs-bridge', 'abas', async ([alvo, bypass]) => { const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 }; const r = await enviarHalSw(typeof alvo === 'number' ? { acao: 'HAL_TAB_RELOAD', tabId: alvo, bypassCache: Boolean(bypass), sessaoId: meta.sessaoId } : { acao: 'HAL_TAB_RELOAD', padraoUrl: String(alvo || ''), bypassCache: Boolean(bypass), tabAlvoId: meta.tabAlvoId, sessaoId: meta.sessaoId }); return Boolean(r && r.ok); }, 'bool');
            this.registrarFuncaoWit('clipboard.get', 'ui-bridge', 'clipboard', async () => (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) ? await navigator.clipboard.readText().catch(() => '') : '', 'string');
            this.registrarFuncaoWit('clipboard.set', 'ui-bridge', 'clipboard', async ([t]) => { const r = await enviarHalSw({ acao: 'COPIAR_CLIPBOARD_OFFSCREEN', texto: String(t ?? ''), html: '' }); return Boolean(r && r.ok !== false); }, 'bool');
            this.registrarFuncaoWit('clipboard.clear', 'ui-bridge', 'clipboard', async () => { const r = await enviarHalSw({ acao: 'COPIAR_CLIPBOARD_OFFSCREEN', texto: '', html: '' }); return Boolean(r && r.ok !== false); }, 'bool');
            ['acquire', 'release', 'delegate', 'revoke'].forEach((opLk) => this.registrarFuncaoWit('lock.' + opLk, 'storage-bridge', 'storage', (args) => { if (!this._ctxPonte) return false; const a = args || []; if ((opLk === 'acquire' || opLk === 'release') && a.length > 1 && a.every((x) => typeof x === 'string')) return this._ctxPonte.operarLock(opLk, a); return this._ctxPonte.operarLock(opLk, a[0], a[1]); }, opLk === 'delegate' ? 'string' : 'bool'));
            ['define', 'transition', 'state'].forEach((opF) => this.registrarFuncaoWit('fsm.' + opF, 'sync-bridge', '', async ([id, arg, pay]) => this._ctxPonte ? await this._ctxPonte.operarFsm(opF, id, arg, pay) : null, opF === 'define' ? 'record' : 'string'));
            ['create', 'set', 'get'].forEach((opS) => this.registrarFuncaoWit('signal.' + opS, 'sync-bridge', '', ([n, v]) => this._ctxPonte ? this._ctxPonte.operarSignal(opS, n, v) : null, 'any'));
            this.registrarFuncaoWit('http.pageFetch', 'network', 'net', async ([u, op]) => (await invocarHalFrame('http.pageFetch', [String(u || ''), op || {}], [])) || { ok: false, status: 0, data: null }, 'record');
            this.registrarFuncaoWit('http.request', 'network', 'net', async ([u, op]) => { const rSw = await enviarHalSw({ acao: 'HAL_HTTP_REQUEST', url: String(u || ''), opcoes: op || {} }); if (rSw && rSw.status !== undefined) return rSw; const o = (op && typeof op === 'object') ? op : {}; const r = await fetch(String(u || ''), { method: String(o.method || 'GET'), headers: o.headers || undefined, body: o.body, signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(Math.min(30000, Number(o.timeoutMs) || 12000)) : undefined }); const ct = (r.headers && r.headers.get) ? String(r.headers.get('content-type') || '') : ''; return { ok: r.ok, status: r.status, data: ct.includes('application/json') ? await r.json().catch(() => null) : await r.text().catch(() => '') }; }, 'record');
            this.registrarFuncaoWit('schema.validate', 'stdlib', '', ([d, e]) => this._ctxPonte ? this._ctxPonte.validarSchema(d, e) : { ok: true, valido: true, erros: [] }, 'record');
            ['filter', 'map', 'reduce', 'unique', 'sortBy'].forEach((opFn) => this.registrarFuncaoWit('fn.' + opFn, 'stdlib', '', async ([ent, crit, ini]) => this._ctxPonte ? await this._ctxPonte.executarFnTransform(opFn, ent, crit, ini) : ent, 'any'));
            this.registrarFuncaoWit('event.trigger', 'sync-bridge', '', ([ev, pay]) => { const s = obterScheduler(); return s ? s.emitirSinal('evt:' + String(ev || ''), pay || {}) : false; }, 'any');
            this.registrarFuncaoWit('event.emit', 'sync-bridge', '', ([ev, pay]) => { const s = obterScheduler(); return s ? s.emitirSinal('evt:' + String(ev || ''), pay || {}) : false; }, 'bool');
            this.registrarFuncaoWit('event.wait', 'sync-bridge', '', async ([ev, to], ctxE) => { const s = obterScheduler(); return s ? await s.aguardarSinal('evt:' + String(ev || ''), Number(to) || 15000, 1000, ctxE && ctxE.signal) : null; }, 'record');
            this.registrarFuncaoWit('scope.cancel', 'sync-bridge', '', ([p]) => { const s = obterScheduler(); return s ? s.pararPorContexto(String(p || '')) : 0; }, 'u32');
            this.registrarFuncaoWit('error.last', 'stdlib', '', () => this._ctxPonte ? this._ctxPonte.obterUltimoErro() : { ok: true, mensagem: '' }, 'record');
            ['create', 'add', 'remove', 'sort', 'unique', 'filter', 'merge', 'clear', 'reverse', 'shuffle', 'common', 'subtract', 'compact', 'flatten', 'zip'].forEach((opL) => this.registrarFuncaoWit('list.' + opL, 'stdlib', '', (args) => this._ctxPonte ? this._ctxPonte.executarLista(opL, ...(args || [])) : [], 'list'));
            /* Parte 2.1 (ARQ-142 / ADR-181): Primitivas in-place 0ms (ui.*), CSS USER (insertCSS/removeCSS) e dom.* estilos/moveBefore */
            [['ui.mount', [1], 'record'], ['ui.unmount', [], 'bool'], ['ui.enhanceEach', [1], 'record'], ['ui.unenhance', [], 'bool'], ['ui.popover', [1], 'record'], ['ui.closePopover', [], 'bool'], ['ui.moveBefore', [0, 1, 2], 'bool'], ['ui.clearAll', [], 'u32']].forEach(([opU, idxsU, retU]) => this.registrarFuncaoWit(opU, 'ui-bridge', 'dom', async (args) => await invocarHalFrame(opU, args || [], idxsU), retU));
            [['ui.insertCss', 'HAL_CSS_INSERT'], ['ui.removeCss', 'HAL_CSS_REMOVE']].forEach(([opC, acSw]) => this.registrarFuncaoWit(opC, 'ui-bridge', 'dom', async ([css, op]) => { const meta = this._ctxPonte ? this._ctxPonte.obterMetaSessao() : { sessaoId: '', tabAlvoId: 0 }; const r = await enviarHalSw(Object.assign({ acao: acSw, css: String(css || ''), tabAlvoId: meta.tabAlvoId, sessaoId: meta.sessaoId }, (op && typeof op === 'object') ? op : {})); return Boolean(r && r.ok); }, 'bool'));
            [['dom.addClass', 'adicionarClasse', [0]], ['dom.removeClass', 'removerClasse', [0]], ['dom.toggleClass', 'alternarClasse', [0]], ['dom.setStyle', 'definirEstilo', [0]], ['dom.removeStyle', 'removerEstilo', [0]], ['dom.moveBefore', 'moverAntesDe', [0, 1, 2]]].forEach(([opD, metD, idxsD]) => this.registrarFuncaoWit(opD, 'dom-bridge', 'dom', async (args) => Boolean(await invocarHalFrame(metD, args || [], idxsD)), 'bool'));
            const stBridge = (root && root.JusGovInstanciaStorageDbBridge) || (root && typeof root.JusGovStorageDbBridge === 'function' ? (root.JusGovInstanciaStorageDbBridge = new root.JusGovStorageDbBridge()) : null);
            if (stBridge && typeof stBridge.registrarFuncoesWit === 'function') stBridge.registrarFuncoesWit(this, { enviarHalSw, invocarHalFrame, obterScheduler });
        }
        /* Rotina auxiliar: carregar preferencias execucao */
        carregarPreferenciasExecucao() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(['jusgovAutomatePrefsPadrao'], (d) => {
                        const pr = (d && d.jusgovAutomatePrefsPadrao) || {};
                        if (pr.modoMotorVm) this._modoMotor = pr.modoMotorVm;
                        if (typeof pr.autoCuraAtiva === 'boolean') this._autoCuraAtiva = pr.autoCuraAtiva;
                    });
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('ponte_wit_webidl', { acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'get', area: 'local', chaves: ['jusgovAutomatePrefsPadrao'] }, (r) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        const pr = (r && r.ok && r.dados && r.dados.jusgovAutomatePrefsPadrao) || {};
                        if (pr.modoMotorVm) this._modoMotor = pr.modoMotorVm;
                        if (typeof pr.autoCuraAtiva === 'boolean') this._autoCuraAtiva = pr.autoCuraAtiva;
                    });
                }
            } catch (_) { }
        }
        /* Definir Preferencias mantendo consistencia do estado */
        definirPreferencias(prefs = {}) {
            if (prefs.modoMotorVm) this._modoMotor = prefs.modoMotorVm;
            if (typeof prefs.autoCuraAtiva === 'boolean') this._autoCuraAtiva = prefs.autoCuraAtiva;
        }
        /* Obter Modo Motor no escopo do modulo */
        obterModoMotor() { return this._modoMotor; }
        /* Verifica condicao ou integridade: eh comando elegivel para vm */
        ehComandoElegivelParaVm(cmd) {
            if (!cmd || this._modoMotor === 'declarativo' || !this._host || !this._parser || !this._irAst) return false;
            if (cmd.ast && typeof cmd.ast === 'object') return true;
            if (typeof cmd.codigoFonteMarca === 'string' && cmd.codigoFonteMarca.trim()) return true;
            const passos = Array.isArray(cmd.passos) ? cmd.passos : [];
            if (passos.length === 0) return false;
            return passos.every((p) => p && ACOES_ELEGIVEIS_HOST_AST.has(String(p.acao || '').toUpperCase()));
        }
        async tentarExecutarNaVm(cmd, contextoId = 'padrao') {
            if (!this.ehComandoElegivelParaVm(cmd)) return { usouVm: false };
            try {
                let codigoMarca = (typeof cmd.codigoFonteMarca === 'string' && cmd.codigoFonteMarca.trim()) ? cmd.codigoFonteMarca : '';
                if (!codigoMarca && !cmd.ast) {
                    const parserMd = this._motor && this._motor._parserMd;
                    const fnSer = parserMd && (typeof parserMd.serializarPassosParaMarca === 'function' ? parserMd.serializarPassosParaMarca.bind(parserMd) : (typeof parserMd.serializarPassosParaJg === 'function' ? parserMd.serializarPassosParaJg.bind(parserMd) : null));
                    if (!fnSer) return { usouVm: false };
                    codigoMarca = fnSer(cmd.passos || [], 0, cmd).join('\n');
                }
                const baseHash = codigoMarca || String(cmd.id || cmd.nome || 'ast_direta');
                let hCh = 2166136261;
                for (let hi = 0; hi < baseHash.length; hi++) { hCh ^= baseHash.charCodeAt(hi); hCh = Math.imul(hCh, 16777619); }
                const chaveCache = `ir_ast::${contextoId}::${cmd.id || cmd.nome || 'cmd'}::${(hCh >>> 0).toString(16)}`;
                let unidade = this._cacheUnidades.get(chaveCache), origemCache = 'memoria';
                if (!unidade && codigoMarca) { const hitIdb = await lerCacheAst(chaveCache).catch(() => null); if (hitIdb && hitIdb.unidade && hitIdb.unidade.raiz) { unidade = hitIdb.unidade; origemCache = 'indexeddb_ast'; } }
                if (!unidade) {
                    origemCache = cmd.ast ? 'ast_direta' : 'compilado_ast';
                    let astRaiz = (cmd.ast && typeof cmd.ast === 'object') ? cmd.ast : null;
                    if (!astRaiz) {
                        const parsed = this._parser.analisarCodigo(codigoMarca, { arquivo: (cmd.id || 'cmd') + '.marca' });
                        if (!parsed || (parsed.erros && parsed.erros.length > 0)) return { usouVm: false, bailout: true };
                        astRaiz = parsed.ast;
                    }
                    unidade = this._irAst.construirUnidadeNormalizada(astRaiz, { arquivo: (cmd.id || 'cmd') + '.marca' });
                    if (!unidade.verificacao || !unidade.verificacao.ok) return { usouVm: false, bailout: true };
                    if (codigoMarca) gravarCacheAst(chaveCache, unidade).catch(() => { });
                }
                if (this._cacheUnidades.size > 100) this._cacheUnidades.clear();
                this._cacheUnidades.set(chaveCache, unidade);
                const modoExecAtivo = 'modo1_interpretado';
                /* AUD-34: Propaga constantes, variaveisFuncao (FEAT-156) e variaveisLocais (FEAT-155) do contexto/comando ao motor AST */
                const dadosAutVm = this._motor && this._motor.dadosAutomate;
                const ctxsVm = [].concat(Array.isArray(dadosAutVm && dadosAutVm.contextosUsuario) ? dadosAutVm.contextosUsuario : [])
                    .concat(Array.isArray(dadosAutVm && dadosAutVm.contextos) ? dadosAutVm.contextos : []);
                const ctxVm = ctxsVm.find((c) => c && c.id === contextoId) || null;
                if (ctxVm && this._ctxPonte) { const varsMotor = this._motor ? this._motor.variaveis : null; this._ctxPonte.definirContextoAtivo(ctxVm, { lerVariavel: (k) => (varsMotor ? varsMotor[k] : undefined), definirVariavel: (k, v) => { if (varsMotor) varsMotor[k] = v; } }); }
                const constsVm = {};
                if (ctxVm && ctxVm.constantesContexto && typeof ctxVm.constantesContexto === 'object') {
                    Object.keys(ctxVm.constantesContexto).forEach((kc) => {
                        const itC = ctxVm.constantesContexto[kc];
                        if (kc && itC !== undefined) constsVm[kc] = (itC && typeof itC === 'object' && itC.valor !== undefined) ? itC.valor : itC;
                    });
                }
                const varsFnVm = []
                    .concat(ctxVm && Array.isArray(ctxVm.variaveisFuncao) ? ctxVm.variaveisFuncao : [])
                    .concat(dadosAutVm && Array.isArray(dadosAutVm.variaveisFuncao) ? dadosAutVm.variaveisFuncao : []);
                const resHost = await this._interpretador.executarUnidade(unidade, {
                    modoExecucao: modoExecAtivo,
                    contextoId,
                    variaveisContexto: this._motor ? this._motor.variaveis : {},
                    constantes: constsVm,
                    variaveisFuncao: varsFnVm,
                    variaveisLocais: Array.isArray(cmd && cmd.variaveisLocais) ? cmd.variaveisLocais : [],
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
        /* Executa rotina operacional: enviar heartbeat watchdog */
        enviarHeartbeatWatchdog(contextoId, etapa = '') {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_WATCHDOG_HEARTBEAT', contextoId: String(contextoId || 'padrao'), etapa: String(etapa || '') }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }
        /* Rotina auxiliar: reportar resultado ao monitor */
        reportarResultadoAoMonitor(payload = {}) {
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_MONITOR_REPORTAR_EXECUCAO', payload }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }
    }
    return JusGovMarcaPonteWitWebIdl;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ponte_wit_webidl';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/ponte-wit-webidl.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));