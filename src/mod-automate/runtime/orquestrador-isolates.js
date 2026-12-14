/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/orquestrador-isolates.js
- Hash: 04b52cd8e208112fbef20d7151f20197
- Sign: 3ee8f5cb6003980a1c3ee06295d17e044fb4930c5859528b53701fee4496fa1f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/orquestrador-isolates.js
 * - Classe Exportada: JusGovMarcaOrquestradorIsolates (self.JusGovMarcaOrquestradorIsolates + self.JusGovAutomateHypervisor)
 * - Métodos Públicos: spawnIsolate, pauseIsolate, resumeIsolate, terminateIsolate, criarSnapshotEstado,
 *   restaurarSnapshotEstado, executarUnidadeNoIsolate, emitirEventoPubSub, processarComandoInspector,
 *   obterAdaptadorNavegador, listarIsolates
 * - Responsabilidade: Runtime Modular Autônomo (Isolate/Realm encapsulado com heap próprio, fila local,
 *   cotas/watchdog e Segurança Baseada em Capacidades), Orquestrador/Hypervisor, Barramento Pub/Sub com
 *   Event Bubbling pai-filho, Inspector Protocol JSON-RPC / DAP e Adaptador Multi-Navegador (Chrome MV3 / Firefox).
 * - Regras / Seções: ADR-040, ARQ-60, TB-20 (1 classe por arquivo, zero eval, 100% genérico)
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        const Cls = factory();
        root.JusGovMarcaOrquestradorIsolates = Cls;
        if (!root.JusGovAutomateHypervisor) {
            root.JusGovAutomateHypervisor = new Cls();
        }
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CAPACIDADES_PADRAO = Object.freeze({
        dom: true,
        rede: false,
        storage: true,
        clipboard: false,
        abas: false
    });

    const COTAS_PADRAO = Object.freeze({
        maxPassos: 15000,
        maxTempoMs: 12000,
        maxMemoriaKb: 4096
    });

    function clonarSeguro(obj) {
        try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return {}; }
    }

    function resolverGlobal(nome) {
        if (typeof self !== 'undefined' && self[nome]) return self[nome];
        if (typeof window !== 'undefined' && window[nome]) return window[nome];
        return null;
    }

    /* Orquestrador / Hypervisor de Isolates Autônomos, Capabilities e Inspector Protocol (TB-20) */
    class JusGovMarcaOrquestradorIsolates {
        static get NULL_OBJECT() { return Object.freeze({ criarIsolate: () => null, executarNoIsolate: async () => ({ ok: false }), encerrarIsolate: () => false, listarIsolates: () => [] }); }
        constructor() {
            this._isolates = new Map();
            this._snapshots = new Map();
            this._pubSubOuvintes = new Map();
            this._eventosBusLog = [];
            this._hooksCicloVida = new Map();
            this._ponteWitPadrao = null;
            this._seqIso = 0;
        }

        definirPonteWitPadrao(ponte) { this._ponteWitPadrao = ponte || null; return Boolean(this._ponteWitPadrao); }
        registrarHookCicloVida(tipoHook, fn) {
            const k = String(tipoHook || '').trim();
            if (!k || typeof fn !== 'function') return () => { };
            if (!this._hooksCicloVida.has(k)) this._hooksCicloVida.set(k, new Set());
            this._hooksCicloVida.get(k).add(fn);
            return () => { try { this._hooksCicloVida.get(k).delete(fn); } catch (_) { } };
        }
        _dispararHook(tipoHook, payload = {}) {
            const c = this._hooksCicloVida.get(tipoHook);
            if (c) c.forEach((fn) => { try { fn(payload); } catch (_) { } });
        }
        hotSwapAst(id, novaUnidadeAst) {
            const iso = this._isolates.get(id);
            if (!iso) return { ok: false, erro: `Isolate "${id}" inexistente.` };
            if (!novaUnidadeAst || !novaUnidadeAst.raiz) return { ok: false, erro: 'Unidade IR/AST inválida para Hot-Swap.' };
            const IrCls = resolverGlobal('JusGovMarcaIrAstNormalizada');
            if (typeof IrCls === 'function') {
                const v = new IrCls().verificarUnidade(novaUnidadeAst);
                if (!v.ok) return { ok: false, erro: 'Hot-Swap bloqueado pelo Verificador AST: ' + ((v.erros[0] && v.erros[0].mensagem) || 'inválido') };
            }
            iso.unidadeAtiva = novaUnidadeAst;
            iso.versaoHotSwap = (iso.versaoHotSwap || 0) + 1;
            iso.atualizadoEm = Date.now();
            this.emitirEventoPubSub(id, 'isolate:hotswap', { versao: iso.versaoHotSwap, nos: novaUnidadeAst.totalNos || 0 }, true);
            return { ok: true, versaoHotSwap: iso.versaoHotSwap, isolate: this._resumirIsolate(iso) };
        }

        /* Detecta o navegador (Chrome MV3 vs Firefox WebExtensions) e capacidades de concorrência Web disponíveis */
        obterAdaptadorNavegador() {
            const temBrowser = typeof browser !== 'undefined' && Boolean(browser && browser.runtime);
            const temChrome = typeof chrome !== 'undefined' && Boolean(chrome && chrome.runtime);
            const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            const ehFirefox = /Firefox\//i.test(ua) || (temBrowser && !/Chrome\//i.test(ua));
            const ehEdge = /Edg\//i.test(ua);
            const navegador = ehFirefox ? 'Firefox (WebExtensions)' : (ehEdge ? 'Microsoft Edge (Chromium MV3)' : 'Google Chrome (Chromium MV3)');
            return {
                navegador,
                apiNamespace: temBrowser ? 'browser.*' : (temChrome ? 'chrome.*' : 'web_standalone'),
                manifestV3: true,
                suporte: {
                    webWorkers: typeof Worker === 'function',
                    broadcastChannel: typeof BroadcastChannel === 'function',
                    messageChannel: typeof MessageChannel === 'function',
                    webLocks: typeof navigator !== 'undefined' && Boolean(navigator.locks),
                    webAssembly: typeof WebAssembly === 'object',
                    sharedArrayBuffer: typeof SharedArrayBuffer === 'function' && Boolean(typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated),
                    crossOriginIsolated: Boolean(typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated),
                    schedulerYield: typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function'
                }
            };
        }

        /* Cria um novo Isolate / Realm totalmente encapsulado com cotas e capacidades próprias */
        spawnIsolate(opcoes = {}) {
            const id = String(opcoes.id || `iso_${++this._seqIso}_${Date.now().toString(36).slice(-4)}`);
            const capabilities = Object.assign({}, CAPACIDADES_PADRAO, opcoes.capabilities || {});
            const cotas = Object.assign({}, COTAS_PADRAO, opcoes.cotas || {});
            const iso = {
                id,
                nome: String(opcoes.nome || id),
                contextoId: String(opcoes.contextoId || 'padrao'),
                paiId: opcoes.paiId ? String(opcoes.paiId) : null,
                estado: 'PRONTO', // PRONTO | EXECUTANDO | PAUSADO | ENCERRADO | ERRO
                heap: clonarSeguro(opcoes.variaveisIniciais || {}),
                filaTarefas: [],
                capabilities,
                cotas,
                criadoEm: Date.now(),
                atualizadoEm: Date.now(),
                execucoes: 0,
                passosTotais: 0,
                ultimoErro: '',
                ultimoProfiler: null,
                _ctrl: typeof AbortController === 'function' ? new AbortController() : null
            };
            this._isolates.set(id, iso);
            this.emitirEventoPubSub(id, 'isolate:spawn', { id, nome: iso.nome, capabilities, cotas }, true);
            return this._resumirIsolate(iso);
        }

        pauseIsolate(id) {
            const iso = this._isolates.get(id);
            if (!iso || iso.estado === 'ENCERRADO') return false;
            iso.estado = 'PAUSADO';
            iso.atualizadoEm = Date.now();
            this.emitirEventoPubSub(id, 'isolate:pause', { id }, true);
            return true;
        }

        resumeIsolate(id) {
            const iso = this._isolates.get(id);
            if (!iso || iso.estado !== 'PAUSADO') return false;
            iso.estado = 'PRONTO';
            iso.atualizadoEm = Date.now();
            this.emitirEventoPubSub(id, 'isolate:resume', { id }, true);
            return true;
        }

        terminateIsolate(id) {
            const iso = this._isolates.get(id);
            if (!iso) return false;
            if (iso._ctrl) { try { iso._ctrl.abort(); } catch (_) { } }
            iso.estado = 'ENCERRADO';
            iso.filaTarefas.length = 0;
            iso.atualizadoEm = Date.now();
            this.emitirEventoPubSub(id, 'isolate:terminate', { id }, true);
            return true;
        }

        atualizarCapabilities(id, novasCaps = {}) {
            const iso = this._isolates.get(id);
            if (!iso) return false;
            Object.assign(iso.capabilities, novasCaps);
            iso.atualizadoEm = Date.now();
            this.emitirEventoPubSub(id, 'isolate:capabilities', { id, capabilities: Object.assign({}, iso.capabilities) }, false);
            return true;
        }

        /* Congela o estado do Isolate em um Snapshot AOT serializável para Cold Start instantâneo */
        criarSnapshotEstado(id) {
            const iso = this._isolates.get(id);
            if (!iso) return null;
            const snapId = `snap_${id}_${Date.now().toString(36).slice(-4)}`;
            const snap = {
                snapId,
                isolateId: id,
                nome: iso.nome,
                contextoId: iso.contextoId,
                criadoEm: Date.now(),
                heap: clonarSeguro(iso.heap),
                capabilities: clonarSeguro(iso.capabilities),
                cotas: clonarSeguro(iso.cotas)
            };
            this._snapshots.set(snapId, snap);
            this.emitirEventoPubSub(id, 'isolate:snapshot', { snapId, variaveis: Object.keys(snap.heap).length }, false);
            return snap;
        }

        /* Restaura um Snapshot congelado em um Isolate existente ou recém-criado */
        restaurarSnapshotEstado(snapId, alvoIsolateId = '') {
            const snap = this._snapshots.get(snapId);
            if (!snap) return { ok: false, erro: `Snapshot "${snapId}" não encontrado.` };
            const idAlvo = alvoIsolateId || snap.isolateId;
            let iso = this._isolates.get(idAlvo);
            if (!iso) {
                this.spawnIsolate({ id: idAlvo, nome: snap.nome, contextoId: snap.contextoId, variaveisIniciais: snap.heap, capabilities: snap.capabilities, cotas: snap.cotas });
                iso = this._isolates.get(idAlvo);
            } else {
                iso.heap = clonarSeguro(snap.heap);
                iso.capabilities = clonarSeguro(snap.capabilities);
                iso.cotas = clonarSeguro(snap.cotas);
                iso.estado = 'PRONTO';
                iso.atualizadoEm = Date.now();
            }
            this.emitirEventoPubSub(idAlvo, 'isolate:restore', { snapId }, true);
            return { ok: true, isolate: this._resumirIsolate(iso) };
        }

        /* Executa uma unidade de bytecode dentro do Isolate respeitando Cotas, Watchdog e Capabilities */
        async executarUnidadeNoIsolate(id, unidadeIrAst, opcoes = {}) {
            const iso = this._isolates.get(id);
            if (!iso) return { ok: false, erro: `Isolate "${id}" inexistente.` };
            if (iso.estado === 'ENCERRADO') return { ok: false, erro: `Isolate "${id}" está encerrado.` };
            if (iso.estado === 'PAUSADO') return { ok: false, erro: `Isolate "${id}" está pausado.` };

            const InterpCls = resolverGlobal('JusGovMarcaInterpretadorAst');
            const TranspCls = resolverGlobal('JusGovMarcaTranspiladorJs');
            const modoExec = String(opcoes.modoExecucao || iso.modoExecucao || 'modo2_hibrido');
            if (typeof InterpCls !== 'function' && typeof TranspCls !== 'function') return { ok: false, erro: 'Nenhum motor AST/V8 disponível.' };

            iso.estado = 'EXECUTANDO';
            iso.atualizadoEm = Date.now();
            const unidadeAlvo = unidadeIrAst || iso.unidadeAtiva;
            const SigCls = resolverGlobal('JusGovMarcaSignalsReativos');
            if (!iso._motorReativo && typeof SigCls === 'function') iso._motorReativo = new SigCls();
            const ponteAtiva = opcoes.ponteWit || iso.ponteWit || this._ponteWitPadrao || null;
            this._dispararHook('onBeforeStart', { isolateId: id, contextoId: iso.contextoId, ts: Date.now() });
            const motorAtivo = new InterpCls({ ponteWit: ponteAtiva, limitePassosSeguranca: iso.cotas.maxPassos, modoExecucao: modoExec });
            iso._motorAtual = motorAtivo;
            try {
                const res = await motorAtivo.executarUnidade(unidadeAlvo, {
                    modoExecucao: modoExec,
                    contextoId: iso.contextoId,
                    variaveisContexto: iso.heap,
                    variaveisGlobais: opcoes.variaveisGlobais || {},
                    motorReativo: iso._motorReativo || null,
                    signal: iso._ctrl ? iso._ctrl.signal : null,
                    capabilities: iso.capabilities,
                    maxTempoMs: iso.cotas.maxTempoMs,
                    maxGas: Number(opcoes.maxGas || iso.cotas.maxGas || 0),
                    verificarAntesDeExecutar: opcoes.verificarAntesDeExecutar !== false,
                    capturarTrilha: opcoes.capturarTrilha !== false
                });
                iso.ultimoHostWasm = res.hostWasm || null;
                if (!res.ok) this._dispararHook('onError', { isolateId: id, erro: res.erro });
                iso.execucoes++;
                iso.passosTotais += Number(res.passosExecutados || 0);
                iso.ultimoProfiler = res.profiler || null;
                iso.ultimoErro = res.ok ? '' : String(res.erro || '');
                iso.estado = res.ok ? 'PRONTO' : 'ERRO';
                iso.atualizadoEm = Date.now();
                this.emitirEventoPubSub(id, res.ok ? 'isolate:exec_ok' : 'isolate:exec_erro', { passos: res.passosExecutados, duracaoMs: res.duracaoMs, erro: iso.ultimoErro }, true);
                return res;
            } catch (err) {
                iso.estado = 'ERRO';
                iso.ultimoErro = String((err && err.message) || err);
                iso.atualizadoEm = Date.now();
                return { ok: false, erro: iso.ultimoErro };
            }
        }

        /* Barramento Pub/Sub com Event Bubbling (filho -> pai -> Observador Global) */
        assinarPubSub(topico, fn) {
            if (!topico || typeof fn !== 'function') return () => { };
            if (!this._pubSubOuvintes.has(topico)) this._pubSubOuvintes.set(topico, new Set());
            this._pubSubOuvintes.get(topico).add(fn);
            return () => { try { this._pubSubOuvintes.get(topico).delete(fn); } catch (_) { } };
        }

        emitirEventoPubSub(origemIsolateId, topico, dados = {}, bubbling = true) {
            const trilha = [];
            let curId = origemIsolateId;
            const vist = new Set();
            while (curId && !vist.has(curId)) {
                vist.add(curId);
                trilha.push(curId);
                if (!bubbling) break;
                const iso = this._isolates.get(curId);
                curId = iso ? iso.paiId : null;
            }
            const ev = { ts: Date.now(), origem: origemIsolateId, topico, dados, trilhaBubbling: trilha };
            this._eventosBusLog.unshift(ev);
            if (this._eventosBusLog.length > 50) this._eventosBusLog.length = 50;
            [topico, '*'].forEach((k) => {
                const set = this._pubSubOuvintes.get(k);
                if (set) set.forEach((cb) => { try { cb(ev); } catch (_) { } });
            });
            return ev;
        }

        /* Inspector Protocol JSON-RPC / DAP Bridge (seguro, zero eval) */
        processarComandoInspector(rpc = {}) {
            const idReq = rpc.id !== undefined ? rpc.id : Date.now();
            const metodo = String(rpc.method || rpc.metodo || '').trim();
            const params = (rpc.params && typeof rpc.params === 'object') ? rpc.params : {};
            const ok = (result) => ({ jsonrpc: '2.0', id: idReq, result });
            const err = (code, message) => ({ jsonrpc: '2.0', id: idReq, error: { code, message } });

            if (metodo === 'Runtime.listIsolates') return ok({ isolates: this.listarIsolates(), snapshots: this.listarSnapshots() });
            if (metodo === 'Runtime.spawnIsolate') return ok(this.spawnIsolate(params));
            if (metodo === 'Runtime.pauseIsolate') return ok({ ok: this.pauseIsolate(params.id) });
            if (metodo === 'Runtime.resumeIsolate') return ok({ ok: this.resumeIsolate(params.id) });
            if (metodo === 'Runtime.terminateIsolate') return ok({ ok: this.terminateIsolate(params.id) });
            if (metodo === 'Runtime.snapshot') return ok(this.criarSnapshotEstado(params.id));
            if (metodo === 'Runtime.restore') return ok(this.restaurarSnapshotEstado(params.snapId, params.isolateId || ''));
            if (metodo === 'Runtime.getHeap') {
                const iso = this._isolates.get(params.id);
                return iso ? ok({ id: iso.id, heap: clonarSeguro(iso.heap), capabilities: iso.capabilities, cotas: iso.cotas }) : err(-32004, 'Isolate não encontrado.');
            }
            if (metodo === 'Runtime.evaluate') {
                const Av = resolverGlobal('JusGovJsTsAvaliador');
                if (!Av) return err(-32001, 'Avaliador AST seguro indisponível.');
                const iso = params.id ? this._isolates.get(params.id) : null;
                const vars = iso ? iso.heap : (params.vars || {});
                try {
                    const val = Av.avaliarExpressao(String(params.expression || ''), {
                        locais: vars, contextoThis: vars,
                        resolverVar: (n) => vars[String(n || '').replace(/^\$/, '')]
                    });
                    return ok({ valor: val, tipo: typeof val });
                } catch (eEv) {
                    return err(-32002, String((eEv && eEv.message) || eEv));
                }
            }
            if (metodo === 'Profiler.getHotSpots') {
                const iso = this._isolates.get(params.id);
                return ok({ id: params.id || '', profiler: iso ? iso.ultimoProfiler : null });
            }
            if (metodo === 'PubSub.emit') {
                return ok(this.emitirEventoPubSub(params.isolateId || 'global', String(params.topic || 'evento'), params.data || {}, params.bubbling !== false));
            }
            if (metodo === 'Environment.capabilities') return ok(this.obterAdaptadorNavegador());
            return err(-32601, `Método Inspector desconhecido: "${metodo}".`);
        }

        _resumirIsolate(iso) {
            const memBytes = JSON.stringify(iso.heap || {}).length * 2;
            return {
                id: iso.id,
                nome: iso.nome,
                contextoId: iso.contextoId,
                paiId: iso.paiId,
                estado: iso.estado,
                variaveisCount: Object.keys(iso.heap || {}).length,
                memoriaEstimadaKb: Number((memBytes / 1024).toFixed(2)),
                capabilities: Object.assign({}, iso.capabilities),
                cotas: Object.assign({}, iso.cotas),
                execucoes: iso.execucoes,
                passosTotais: iso.passosTotais,
                ultimoErro: iso.ultimoErro,
                atualizadoEm: iso.atualizadoEm
            };
        }

        listarIsolates() {
            return Array.from(this._isolates.values()).map((i) => this._resumirIsolate(i));
        }

        listarSnapshots() {
            return Array.from(this._snapshots.values()).map((s) => ({
                snapId: s.snapId, isolateId: s.isolateId, nome: s.nome,
                variaveis: Object.keys(s.heap || {}).length, criadoEm: s.criadoEm
            }));
        }

        obterLogPubSub() {
            return this._eventosBusLog.slice(0, 25);
        }
    }

    JusGovMarcaOrquestradorIsolates.CAPACIDADES_PADRAO = CAPACIDADES_PADRAO;
    return JusGovMarcaOrquestradorIsolates;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "orquestrador_isolates";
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
            origem: "src/mod-automate/runtime/orquestrador-isolates.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
