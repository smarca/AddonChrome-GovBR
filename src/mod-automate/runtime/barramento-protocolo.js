/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/barramento-protocolo.js
- Hash: 6302eaaefb2eb8b56c5a5990dbae5cee
- Sign: 1cdc4e24e1e76fc19e2a2b92db33e5750a05e6a1384ff486286c22b7852ffe6d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/barramento-protocolo.js
 * - Exportado: self.JusGovStudioMessageBus, self.JusGovProtocolSchema,
 *   self.JusGovChromePortBridge, self.JusGovDiagnosticService
 * - Responsabilidade: Protocolo Unificado (`CMD` / `RES` / `EVENT`), Barramento Central
 *   (`JusGovStudioMessageBus`), Ponte Persistente Chrome MV3 com reconexão automática e fila
 *   (`JusGovChromePortBridge`) e Serviço de Diagnóstico em Tempo Real com debounce
 *   (`JusGovDiagnosticService` -> `Editor.compile` + `Diagnostic.reported`), 100% CSP-safe.
 * - Referências: ROOT-00 (CWS MV3), ROOT-24 (0.0.0-dev), ROOT-25 (Zero Bytecode), ADR-081, ADR-082, ARQ-111, ARQ-112.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const api = factory(root);
        root.JusGovProtocolSchema = api.ProtocolSchema;
        root.JusGovStudioMessageBus = api.JusGovStudioMessageBus;
        root.JusGovChromePortBridge = api.JusGovChromePortBridge;
        root.JusGovDiagnosticService = api.JusGovDiagnosticService;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const ProtocolSchema = Object.freeze({
        Commands: Object.freeze({
            'Execution.start': Object.freeze({ ast: 'Object', breakpoints: 'Array', globals: 'Object' }),
            'Execution.stop': Object.freeze({}),
            'Debugger.resume': Object.freeze({}),
            'Debugger.pause': Object.freeze({}),
            'Debugger.stepOver': Object.freeze({}),
            'Debugger.stepInto': Object.freeze({}),
            'Debugger.stepOut': Object.freeze({}),
            'Debugger.stepBack': Object.freeze({}),
            'Debugger.repeat': Object.freeze({}),
            'Debugger.setBreakpoints': Object.freeze({ file: 'String', lines: 'Array<number>' }),
            'Debugger.evaluate': Object.freeze({ expr: 'String', frameId: 'number' }),
            'Editor.compile': Object.freeze({ file: 'String', code: 'String', lang: 'String' })
        }),
        Events: Object.freeze({
            'Debugger.paused': Object.freeze({ reason: 'breakpoint|step|exception|epilogue', callStack: 'Array', scopes: 'Array' }),
            'Debugger.resumed': Object.freeze({}),
            'Debugger.breakpointsChanged': Object.freeze({ file: 'String', lines: 'Array<number>', origin: 'String' }),
            'Execution.finished': Object.freeze({ result: 'Any', durationMs: 'number' }),
            'Diagnostic.reported': Object.freeze({ file: 'String', errors: 'Array', valid: 'Boolean' }),
            'Runtime.console': Object.freeze({ level: 'log|warn|error', args: 'Array', line: 'number' }),
            'DOM.actionTrace': Object.freeze({ action: 'click|type|wait|query', selector: 'String', status: 'ok|fail', durationMs: 'number' }),
            'Profiler.frame': Object.freeze({ name: 'String', durationMs: 'number', depth: 'number', linha: 'number' })
        })
    });

    let _seqUidBp = 0;
    function _calcularHashProtocolo(event, payload) {
        try {
            const pStr = typeof payload === 'string' ? payload.slice(0, 200) : JSON.stringify(payload || {}).slice(0, 240);
            const base = `${String(event || '')}|${pStr}`;
            let h1 = 0x811c9dc5;
            for (let i = 0; i < base.length; i++) h1 = Math.imul(h1 ^ base.charCodeAt(i), 0x01000193) >>> 0;
            return h1.toString(16).padStart(8, '0');
        } catch (_) { return '00000000'; }
    }

    class JusGovStudioMessageBus {
        static get NULL_OBJECT() { return Object.freeze({ on: () => () => {}, emit: () => 0, attachBridge: () => {}, dispose: () => {} }); }
        constructor(opcoes = {}) {
            this.handlers = new Map();
            this.subscribers = new Map();
            this.interceptors = [];
            this.bridges = [];
            this.pending = new Map();
            this.seq = 0;
            this._historicoEventos = [];
            this._dedupEventosBus = new Map();
            this._profEmit = 0;
            this._limiteHistorico = Math.max(20, Number(opcoes.limiteHistorico || 200));
        }

        handle(command, handlerFn) {
            if (!command || typeof handlerFn !== 'function') return () => { };
            this.handlers.set(String(command), handlerFn);
            return () => {
                if (this.handlers.get(String(command)) === handlerFn) this.handlers.delete(String(command));
            };
        }

        addInterceptor(fn) {
            if (typeof fn !== 'function') return () => { };
            this.interceptors.push(fn);
            return () => {
                const ix = this.interceptors.indexOf(fn);
                if (ix >= 0) this.interceptors.splice(ix, 1);
            };
        }

        on(event, callback) {
            const evKey = String(event || '');
            if (!evKey || typeof callback !== 'function') return () => { };
            if (!this.subscribers.has(evKey)) this.subscribers.set(evKey, new Set());
            this.subscribers.get(evKey).add(callback);
            return () => {
                const s = this.subscribers.get(evKey);
                if (s) s.delete(callback);
            };
        }

        emit(event, payload = {}, meta = { source: 'local' }) {
            if (this._profEmit >= 8) return 0;
            this._profEmit++;
            try {
                const agoraE = Date.now();
                const eventHash = (payload && typeof payload === 'object' && payload.eventHash) ? String(payload.eventHash) : _calcularHashProtocolo(event, payload);
                const eventoUid = (payload && typeof payload === 'object' && payload.eventoUid) ? String(payload.eventoUid) : `bus_${agoraE.toString(36)}_${++_seqUidBp}_${eventHash}`;
                const antE = this._dedupEventosBus.get(eventHash);
                if (antE && (agoraE - antE.ts) <= 1500 && meta && meta.source === 'remote') return 0;
                this._dedupEventosBus.set(eventHash, { ts: agoraE, eventoUid });
                if (this._dedupEventosBus.size > 200) {
                    const k0 = this._dedupEventosBus.keys().next().value;
                    if (k0) this._dedupEventosBus.delete(k0);
                }
                return this._emitInterno(event, payload, Object.assign({ eventHash, eventoUid }, meta || {}));
            } catch (_) {
                return 0;
            } finally {
                this._profEmit = Math.max(0, this._profEmit - 1);
            }
        }

        _emitInterno(event, payload = {}, meta = { source: 'local' }) {
            const packet = { kind: 'EVENT', event: String(event || ''), payload, timestamp: Date.now() };
            this._historicoEventos.push(packet);
            if (this._historicoEventos.length > this._limiteHistorico) this._historicoEventos.shift();

            const subEv = this.subscribers.get(packet.event);
            if (subEv) subEv.forEach((fn) => { try { fn(payload, meta); } catch (_) { } });
            const subAll = this.subscribers.get('*');
            if (subAll) subAll.forEach((fn) => { try { fn(packet, meta); } catch (_) { } });

            if (!meta || meta.source === 'local') {
                this.bridges.forEach((bridge) => {
                    try { if (bridge && typeof bridge.send === 'function') bridge.send(packet); } catch (_) { }
                });
            }
        }

        async _executarHandlerLocal(command, payload, meta = { source: 'local' }) {
            for (let i = 0; i < this.interceptors.length; i++) {
                const dec = await this.interceptors[i](command, payload, meta);
                if (dec && dec.bloquear) {
                    throw new Error(String(dec.motivo || `Comando "${command}" bloqueado por política de auditoria.`));
                }
            }
            return await this.handlers.get(command)(payload, meta);
        }

        send(command, payload = {}, timeoutMs = 10000) {
            const cmd = String(command || '');
            if (this.handlers.has(cmd)) {
                return Promise.resolve()
                    .then(() => this._executarHandlerLocal(cmd, payload, { source: 'local' }))
                    .catch((err) => {
                        this.emit('Runtime.console', { level: 'error', args: [String((err && err.message) || err)] });
                        throw err;
                    });
            }
            if (this.bridges.length === 0) {
                return Promise.reject(new Error(`Nenhum handler ou ponte registrada para "${cmd}".`));
            }
            const id = ++this.seq;
            const packet = { kind: 'CMD', id, command: cmd, payload };
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    this.pending.delete(id);
                    reject(new Error(`Timeout aguardando resposta de ${cmd}`));
                }, Math.max(200, Number(timeoutMs) || 10000));
                this.pending.set(id, { resolve, reject, timer });
                this.bridges.forEach((bridge) => {
                    try { if (bridge && typeof bridge.send === 'function') bridge.send(packet); } catch (_) { }
                });
            });
        }

        attachBridge(bridge) {
            if (!bridge || typeof bridge.send !== 'function' || typeof bridge.onReceive !== 'function') return () => { };
            this.bridges.push(bridge);
            bridge.onReceive(async (packet) => {
                if (!packet || typeof packet !== 'object') return;
                if (packet.kind === 'EVENT') {
                    this.emit(packet.event, packet.payload, { source: 'remote' });
                } else if (packet.kind === 'CMD' && this.handlers.has(packet.command)) {
                    try {
                        const result = await this._executarHandlerLocal(packet.command, packet.payload, { source: 'remote' });
                        bridge.send({ kind: 'RES', id: packet.id, ok: true, result });
                    } catch (err) {
                        bridge.send({ kind: 'RES', id: packet.id, ok: false, error: String((err && err.message) || err) });
                    }
                } else if (packet.kind === 'RES' && this.pending.has(packet.id)) {
                    const entry = this.pending.get(packet.id);
                    clearTimeout(entry.timer);
                    this.pending.delete(packet.id);
                    if (packet.ok) entry.resolve(packet.result);
                    else entry.reject(new Error(String(packet.error || 'Erro remoto')));
                }
            });
            return () => {
                const ix = this.bridges.indexOf(bridge);
                if (ix >= 0) this.bridges.splice(ix, 1);
            };
        }

        static criarBridgePortChrome(port) {
            return {
                send: (pkt) => { try { if (port) port.postMessage(pkt); } catch (_) { } },
                onReceive: (cb) => {
                    if (port && port.onMessage) port.onMessage.addListener((msg) => { if (msg && msg.kind) cb(msg); });
                }
            };
        }

        obterHistoricoEventos(limite = 60) {
            return this._historicoEventos.slice(-Math.max(1, Number(limite) || 60));
        }

        limparHistorico() {
            this._historicoEventos.length = 0;
        }
    }

    /**
     * ADR-082 / ARQ-112: Ponte Persistente Chrome MV3 (`ChromePortBridge`) com reconexão automática
     * caso o Service Worker hiberne e fila de mensagens acumuladas durante desconexões.
     */
    class JusGovChromePortBridge {
        constructor(channelName, targetTabId = null, opcoes = {}) {
            this.channelName = String(channelName || 'studio-ui:0');
            this.targetTabId = targetTabId !== null && targetTabId !== undefined ? Number(targetTabId) : null;
            this.port = null;
            this.listeners = new Set();
            this.queue = [];
            this._maxQueue = Math.max(20, Number(opcoes.maxQueue || 200));
            this._reconectarMs = Math.max(100, Number(opcoes.reconectarMs || 250));
            this._tentativas = 0;
            this._encerrado = false;
            this._timerReconn = 0;
            this._chromeApi = opcoes.chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            this._portFactory = typeof opcoes.portFactory === 'function' ? opcoes.portFactory : null;
            if (opcoes.autoConectar !== false) this.connect();
        }

        estaConectado() {
            return Boolean(this.port && !this._encerrado);
        }

        connect() {
            if (this._encerrado) return false;
            if (this._timerReconn) { clearTimeout(this._timerReconn); this._timerReconn = 0; }
            try {
                if (this._portFactory) {
                    this.port = this._portFactory(this.channelName, this.targetTabId);
                } else {
                    const api = this._chromeApi;
                    if (!api) return false;
                    if (this.targetTabId !== null && api.tabs && typeof api.tabs.connect === 'function') {
                        this.port = api.tabs.connect(this.targetTabId, { name: this.channelName });
                    } else if (api.runtime && typeof api.runtime.connect === 'function') {
                        this.port = api.runtime.connect({ name: this.channelName });
                    } else {
                        return false;
                    }
                }
                if (!this.port) return false;
                this._tentativas = 0;

                if (this.port.onMessage && typeof this.port.onMessage.addListener === 'function') {
                    this.port.onMessage.addListener((packet) => {
                        this.listeners.forEach((fn) => { try { fn(packet); } catch (_) { } });
                    });
                }
                if (this.port.onDisconnect && typeof this.port.onDisconnect.addListener === 'function') {
                    this.port.onDisconnect.addListener(() => {
                        this.port = null;
                        if (this._encerrado) return;
                        this._tentativas++;
                        const atraso = Math.min(3000, this._reconectarMs * Math.min(8, this._tentativas));
                        this._timerReconn = setTimeout(() => {
                            this._timerReconn = 0;
                            if (!this._encerrado) this.connect();
                        }, atraso);
                    });
                }

                while (this.queue.length > 0 && this.port) {
                    const prox = this.queue.shift();
                    try {
                        this.port.postMessage(prox);
                    } catch (_) {
                        this.queue.unshift(prox);
                        this.port = null;
                        break;
                    }
                }
                return true;
            } catch (_) {
                this.port = null;
                return false;
            }
        }

        send(packet) {
            if (this._encerrado) return false;
            if (this.port) {
                try {
                    this.port.postMessage(packet);
                    return true;
                } catch (_) {
                    this.port = null;
                }
            }
            this.queue.push(packet);
            if (this.queue.length > this._maxQueue) this.queue.shift();
            if (!this._timerReconn) {
                this._timerReconn = setTimeout(() => {
                    this._timerReconn = 0;
                    if (!this._encerrado && !this.port) this.connect();
                }, this._reconectarMs);
            }
            return false;
        }

        onReceive(callback) {
            if (typeof callback === 'function') this.listeners.add(callback);
            return () => this.listeners.delete(callback);
        }

        disconnect() {
            this._encerrado = true;
            if (this._timerReconn) { clearTimeout(this._timerReconn); this._timerReconn = 0; }
            if (this.port) {
                try { if (typeof this.port.disconnect === 'function') this.port.disconnect(); } catch (_) { }
                this.port = null;
            }
            this.queue.length = 0;
        }
    }

    /**
     * ADR-082 / ARQ-112: Serviço de Diagnóstico em Tempo Real (`DiagnosticService`) com debounce,
     * conectado ao `JusGovStudioMessageBus` (`Editor.compile` -> `Diagnostic.reported`), 100% local MV3.
     */
    class JusGovDiagnosticService {
        constructor(bus, opcoes = {}) {
            this.bus = bus || null;
            this.timers = new Map();
            this._ultimoPorArquivo = new Map();
            this._ParserJsCls = opcoes.ParserJsCls || (root && root.JusGovMarcaParserJsEstree) || null;
            this._ParserPascalCls = opcoes.ParserPascalCls || (root && root.JusGovMarcaParserPascal) || null;
            this._AdaptEstreeCls = opcoes.AdaptEstreeCls || (root && root.JusGovMarcaAdaptadorEstree) || null;
            this._ParserMarcaCls = opcoes.ParserMarcaCls || (root && root.JusGovMarcaParser) || null;
            this._NormCls = opcoes.NormCls || (root && root.JusGovMarcaNormalizadorSintaxe) || null;
            if (this.bus && typeof this.bus.handle === 'function') {
                this.bus.handle('Editor.compile', (p) => this.validate(
                    String((p && p.file) || 'script.js'),
                    String((p && p.code) || ''),
                    String((p && p.lang) || 'js')
                ));
            }
        }

        scheduleValidation(file, code, lang = 'js', delayMs = 280) {
            const arq = String(file || 'script.js');
            if (this.timers.has(arq)) clearTimeout(this.timers.get(arq));
            const tid = setTimeout(() => {
                this.timers.delete(arq);
                this.validate(arq, code, lang);
            }, Math.max(0, Number(delayMs) || 280));
            this.timers.set(arq, tid);
        }

        cancelarPendentes(file = '') {
            if (file) {
                if (this.timers.has(file)) { clearTimeout(this.timers.get(file)); this.timers.delete(file); }
                return;
            }
            this.timers.forEach((t) => clearTimeout(t));
            this.timers.clear();
        }

        validate(file = 'script.js', code = '', lang = 'js') {
            const arq = String(file || 'script.js');
            const src = String(code || '');
            const lNorm = String(lang || 'js').trim().toLowerCase();
            const errors = [];
            let normalizedAst = null;

            const ParJs = this._ParserJsCls || (root && root.JusGovMarcaParserJsEstree) || null;
            const ParPas = this._ParserPascalCls || (root && root.JusGovMarcaParserPascal) || null;
            const AdaptE = this._AdaptEstreeCls || (root && root.JusGovMarcaAdaptadorEstree) || null;
            const ParMarca = this._ParserMarcaCls || (root && root.JusGovMarcaParser) || null;
            const NormSint = this._NormCls || (root && root.JusGovMarcaNormalizadorSintaxe) || null;

            if (src.trim()) {
                try {
                    if ((lNorm === 'js' || lNorm === 'javascript') && ParJs && typeof ParJs.parse === 'function') {
                        const rawAst = ParJs.parse(src, { sourceType: 'module' });
                        normalizedAst = (AdaptE && typeof AdaptE.normalizar === 'function') ? AdaptE.normalizar(rawAst) : rawAst;
                    } else if ((lNorm === 'pascal' || lNorm === 'pas' || lNorm === 'pascal_oo') && ParPas && typeof ParPas.parse === 'function') {
                        const rawPasAst = ParPas.parse(src);
                        normalizedAst = (AdaptE && typeof AdaptE.normalizar === 'function') ? AdaptE.normalizar(rawPasAst) : rawPasAst;
                    } else if (typeof ParMarca === 'function') {
                        let codPrep = src;
                        if (NormSint && typeof NormSint.normalizarLinhasParaCompilador === 'function' && lNorm !== 'marca') {
                            codPrep = NormSint.normalizarLinhasParaCompilador(src.split(/\r?\n/), lNorm).linhas.join('\n');
                        }
                        const pr = new ParMarca().analisarCodigo(codPrep, { arquivo: arq });
                        normalizedAst = pr && pr.ast ? pr.ast : null;
                        if (pr && Array.isArray(pr.erros) && pr.erros.length > 0) {
                            pr.erros.forEach((eM) => {
                                const ln = Math.max(1, Number((eM && (eM.linha || (eM.loc && eM.loc.linha))) || 1));
                                const col = Math.max(1, Number((eM && (eM.coluna || (eM.loc && eM.loc.coluna))) || 1));
                                errors.push({
                                    line: ln,
                                    col,
                                    endLine: ln,
                                    endCol: col + 2,
                                    message: String((eM && eM.mensagem) || eM),
                                    severity: 'error'
                                });
                            });
                        }
                    }
                } catch (err) {
                    const lnErr = Math.max(1, Number((err && (err.linha || (err.loc && (err.loc.line || err.loc.linha)))) || 1));
                    const colErr = Math.max(1, Number((err && (err.coluna || (err.loc && (err.loc.column !== undefined ? err.loc.column + 1 : err.loc.coluna)))) || 1));
                    errors.push({
                        line: lnErr,
                        col: colErr,
                        endLine: lnErr,
                        endCol: colErr + 2,
                        message: String((err && err.message) || err).replace(/\s*\(\d+:\d+\)$/, ''),
                        severity: 'error'
                    });
                }
            }

            const resultado = { file: arq, lang: lNorm, valid: errors.length === 0, ast: normalizedAst, errors, ts: Date.now() };
            this._ultimoPorArquivo.set(arq, resultado);
            if (this.bus && typeof this.bus.emit === 'function') {
                this.bus.emit('Diagnostic.reported', { file: arq, lang: lNorm, errors, valid: resultado.valid });
            }
            return resultado;
        }

        obterUltimoDiagnostico(file) {
            return this._ultimoPorArquivo.get(String(file || '')) || null;
        }
    }

    return Object.freeze({
        ProtocolSchema,
        JusGovStudioMessageBus,
        JusGovChromePortBridge,
        JusGovDiagnosticService
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "barramento_protocolo";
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
            origem: "src/mod-automate/runtime/barramento-protocolo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
