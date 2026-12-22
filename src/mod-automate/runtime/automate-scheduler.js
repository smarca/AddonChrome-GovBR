/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/automate-scheduler.js
- Hash: 67d6da92f4411e9f6d54010d293caca5
- Sign: d4089b3222245a269afd25ae829a6ad8daad09bcc966a06a039f1cb291df4f11
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/automate-scheduler.js
 * - Classe Exportada: AutomateScheduler (self.JusGovAutomateScheduler) extends BaseModulo
 * - Responsabilidade: Coordenador único de execução AST no Offscreen, Scheduler de concorrência
 *   (sequencial, ignorar, cancelar_anterior e paralelo), AbortController + DisposableStack,
 *   protocolo fire-and-ack sem timeout de IPC, lease de sobrevida, resolverSubrotina,
 *   moduleLoader local MV3-safe (ROOT-00), ponte storage/alarms (<= 1024B) e 13 primitivas sync.
 * - Referências: ARQ-142, ADR-181 (Onda 1 / Parte 1.3a), ROOT-00, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        if (root && typeof root.JusGovAutomateScheduler === 'function') return;
        root.JusGovAutomateScheduler = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'AutomateScheduler'; }
            inicializar() { return true; }
            destruir() { return true; }
        };
    const CANAL_EVENTOS = 'jusgov_automate_eventos_v1';
    const CANAL_SYNC = 'jusgov_automate_sync_v1';
    const RX_IMPORT_REMOTO = /^(?:https?:|data:|blob:|file:|chrome:|chrome-extension:|\/\/)/i;
    const LIMITE_ALARME_BYTES = 1024;
    const NULL_SCHEDULER = Object.freeze({
        sessoesAtivasCount: 0,
        agendar: () => ({ ok: false, aceito: false, motivo: 'null_object' }),
        iniciarSessaoAst: async () => ({ ok: false, motivo: 'null_object' }),
        pararSessao: () => false,
        pausarSessao: () => false,
        retomarSessao: () => false,
        listarSessoes: () => [],
        tratarMensagemCoordenador: async () => ({ ok: false, motivo: 'null_object' }),
        destruir: () => true
    });
    function criarDisposableStack() {
        if (typeof globalThis !== 'undefined' && typeof globalThis.DisposableStack === 'function') {
            return new globalThis.DisposableStack();
        }
        const pilha = [];
        return {
            defer(fn) { if (typeof fn === 'function') pilha.push(fn); },
            dispose() {
                while (pilha.length > 0) {
                    const fn = pilha.pop();
                    try { fn(); } catch (_) { }
                }
            }
        };
    }
    let _seqUidFallback = 0;
    function gerarUid(prefixo = 'ses') {
        const infra = (root && root.JusGovInfraNativa) || null;
        if (infra && typeof infra.gerarUidSeguro === 'function') return infra.gerarUidSeguro(prefixo);
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return `${prefixo}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
        }
        return `${prefixo}_${Date.now().toString(36)}_${(++_seqUidFallback).toString(36)}`;
    }
    class AutomateScheduler extends BasePai {
        #deps; #sessoes = new Map(); #ativasPorChave = new Map(); #filasSequenciais = new Map();
        #timerLease = null; #canalEventos = null; #canalSync = null;
        #throttlePorChave = new Map(); #debouncePorChave = new Map(); #sinais = new Map();
        #ouvintesSinais = new Map(); #barreiras = new Map(); #latches = new Map();
        #filasSync = new Map(); #estados = new Map(); #contextosConfigurados = new Set();
        constructor(deps = {}) {
            super('AutomateScheduler');
            this.#deps = (deps && typeof deps === 'object') ? deps : {};
            try {
                if (typeof BroadcastChannel === 'function') {
                    this.#canalEventos = new BroadcastChannel(CANAL_EVENTOS);
                    this.#canalSync = new BroadcastChannel(CANAL_SYNC);
                }
            } catch (_) { }
        }
        static get NULL_OBJECT() { return NULL_SCHEDULER; }
        get sessoesAtivasCount() { return this.#sessoes.size; }
        #enviarSw(payload) {
            try {
                if (typeof this.#deps.enviarSw === 'function') return Promise.resolve(this.#deps.enviarSw(payload)).catch(() => null);
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    return new Promise((res) => {
                        try {
                            const envRt = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                            envRt('automate_scheduler', payload, (r) => {
                                if (chrome.runtime && chrome.runtime.lastError) { res({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                                res(r || { ok: false });
                            });
                        } catch (_) { res({ ok: false }); }
                    });
                }
            } catch (_) { }
            return Promise.resolve(null);
        }
        #emitirEvento(tipo, dados = {}) {
            const ev = Object.assign({ tipo, ts: Date.now() }, dados);
            try { if (this.#canalEventos) this.#canalEventos.postMessage(ev); } catch (_) { }
            this.#enviarSw({ acao: 'OFFSCREEN_AUTOMATE_EVENTO_SESSAO', tipo, tabId: Number(dados.tabAlvoId || dados.tabId || 0), contextoId: String(dados.contextoId || ''), contextoNome: String(dados.contextoNome || dados.contextoId || ''), evento: ev }).catch(() => { });
        }
        #atualizarLease() {
            if (this.#sessoes.size > 0) {
                if (!this.#timerLease) {
                    this.#enviarSw({ acao: 'OFFSCREEN_AUTOMATE_LEASE_RENOVAR', moduloId: 'automate_sessoes', ttlMs: 90000 }).catch(() => { });
                    this.#timerLease = setInterval(() => {
                        if (this.#sessoes.size <= 0) { this.#pararLease(); return; }
                        this.#enviarSw({ acao: 'OFFSCREEN_AUTOMATE_LEASE_RENOVAR', moduloId: 'automate_sessoes', ttlMs: 90000 }).catch(() => { });
                    }, 25000);
                }
            } else { this.#pararLease(); }
        }
        #pararLease() {
            if (this.#timerLease) { clearInterval(this.#timerLease); this.#timerLease = null; }
            this.#enviarSw({ acao: 'OFFSCREEN_AUTOMATE_LEASE_RENOVAR', moduloId: 'automate_sessoes', liberar: true }).catch(() => { });
        }
        agendar(chave, opts = {}, fnExecutor) {
            const key = String(chave || 'padrao');
            const politica = String((opts && opts.politica) || 'cancelar_anterior').toLowerCase();
            const maxParalelo = Math.max(1, Number((opts && opts.maxParalelo) || 8));
            const ativasChave = this.#ativasPorChave.get(key) || new Set();
            if (politica === 'ignorar' && ativasChave.size > 0) {
                return { ok: true, aceito: false, ignorado: true, sessaoAtivaId: Array.from(ativasChave)[0], politica };
            }
            if (politica === 'cancelar_anterior' && ativasChave.size > 0) {
                Array.from(ativasChave).forEach((sid) => this.pararSessao(sid, 'cancelado_por_nova_execucao'));
            }
            if (politica === 'paralelo' && ativasChave.size >= maxParalelo) {
                return { ok: false, aceito: false, motivo: 'limite_paralelo_atingido', maxParalelo, politica };
            }
            const sessaoId = String((opts && opts.sessaoId) || gerarUid('ses'));
            const ac = new AbortController();
            const stack = criarDisposableStack();
            const reg = {
                sessaoId, chave: key, contextoId: String((opts && opts.contextoId) || key),
                ctx: (opts && opts.ctx) || null,
                contextoNome: String((opts && (opts.contextoNome || (opts.ctx && opts.ctx.nome) || opts.contextoId)) || key),
                tabAlvoId: Number((opts && opts.tabAlvoId) || 0), politica, status: 'executando',
                pausada: false, debugMode: Boolean(opts && opts.debugMode), ehRotinaExterna: Boolean(opts && opts.ehRotinaExterna),
                rotinaId: String((opts && opts.rotinaId) || ''), rotinaNome: String((opts && opts.rotinaNome) || ''),
                codigoFonte: String((opts && opts.codigoFonte) || ''), modo: String((opts && opts.modo) || 'Silente'),
                escopoExecucao: String((opts && opts.escopoExecucao) || 'guia_mestre'),
                ciclos: 0, statusTexto: '', logs: [],
                iniciadaEm: Date.now(), ac, stack, motor: null, resultado: null, erro: null, promessa: null
            };
            const iniciarExecucao = () => {
                this.#sessoes.set(sessaoId, reg);
                if (!this.#ativasPorChave.has(key)) this.#ativasPorChave.set(key, new Set());
                this.#ativasPorChave.get(key).add(sessaoId);
                this.#atualizarLease();
                this.#emitirEvento('iniciada', { sessaoId, contextoId: reg.contextoId, contextoNome: reg.contextoNome, tabAlvoId: reg.tabAlvoId, politica, debugMode: reg.debugMode, modo: reg.modo, escopoExecucao: reg.escopoExecucao, rotinaId: reg.rotinaId, rotinaNome: reg.rotinaNome, iniciadaEm: reg.iniciadaEm });
                reg.promessa = (async () => {
                    try {
                        const res = await fnExecutor({ sessaoId, signal: ac.signal, stack, reg });
                        reg.resultado = res;
                        if (reg.status === 'executando') reg.status = ac.signal.aborted ? 'abortada' : 'concluida';
                        this.#emitirEvento(reg.status, { sessaoId, contextoId: reg.contextoId, contextoNome: (reg.ctx && reg.ctx.nome) || reg.contextoNome || reg.contextoId, tabAlvoId: reg.tabAlvoId, debugMode: reg.debugMode, modo: reg.modo, escopoExecucao: reg.escopoExecucao, ok: reg.status === 'concluida' });
                        return res;
                    } catch (err) {
                        reg.erro = String((err && err.message) || err);
                        reg.status = ac.signal.aborted ? 'abortada' : 'erro';
                        this.#emitirEvento(reg.status, { sessaoId, contextoId: reg.contextoId, contextoNome: (reg.ctx && reg.ctx.nome) || reg.contextoNome || reg.contextoId, tabAlvoId: reg.tabAlvoId, debugMode: reg.debugMode, modo: reg.modo, escopoExecucao: reg.escopoExecucao, erro: reg.erro });
                        return { ok: false, erro: reg.erro, abortada: ac.signal.aborted };
                    } finally {
                        try { stack.dispose(); } catch (_) { }
                        const setK = this.#ativasPorChave.get(key);
                        if (setK) { setK.delete(sessaoId); if (setK.size === 0) this.#ativasPorChave.delete(key); }
                        this.#sessoes.delete(sessaoId);
                        this.#atualizarLease();
                        if (politica === 'sequencial') {
                            const fila = this.#filasSequenciais.get(key);
                            if (fila && fila.length > 0) {
                                const prox = fila.shift();
                                if (fila.length === 0) this.#filasSequenciais.delete(key);
                                prox();
                            }
                        }
                    }
                })();
            };
            if (politica === 'sequencial' && ativasChave.size > 0) {
                if (!this.#filasSequenciais.has(key)) this.#filasSequenciais.set(key, []);
                this.#filasSequenciais.get(key).push(iniciarExecucao);
                return { ok: true, aceito: true, enfileirada: true, sessaoId, status: 'enfileirada', politica };
            }
            iniciarExecucao();
            return { ok: true, aceito: true, sessaoId, status: 'executando', politica };
        }
        obterSessao(sessaoId) { return this.#sessoes.get(String(sessaoId || '')) || null; }
        listarSessoes() { const out = []; this.#sessoes.forEach((s) => out.push({ sessaoId: s.sessaoId, contextoId: s.contextoId, contextoNome: s.contextoNome || s.contextoId, tabAlvoId: s.tabAlvoId, politica: s.politica, status: s.status, pausada: Boolean(s.pausada), debugMode: Boolean(s.debugMode), ehRotinaExterna: Boolean(s.ehRotinaExterna), modo: s.modo || 'Silente', escopoExecucao: s.escopoExecucao || 'guia_mestre', rotinaId: s.rotinaId || '', rotinaNome: s.rotinaNome || '', ciclos: Number(s.ciclos || 0), iniciadaEm: s.iniciadaEm, inicioTs: s.iniciadaEm })); return out; }
        pausarSessao(sessaoId) { const s = this.obterSessao(sessaoId); if (!s) return false; s.pausada = true; s.status = 'pausada'; if (s.motor && typeof s.motor.pausar === 'function') s.motor.pausar(); this.#emitirEvento('pausada', { sessaoId: s.sessaoId, contextoId: s.contextoId, contextoNome: (s.ctx && s.ctx.nome) || s.contextoNome || s.contextoId, tabAlvoId: s.tabAlvoId, debugMode: s.debugMode, modo: s.modo, escopoExecucao: s.escopoExecucao }); return true; }
        retomarSessao(sessaoId) { const s = this.obterSessao(sessaoId); if (!s) return false; s.pausada = false; s.status = 'executando'; if (s.motor && typeof s.motor.retomar === 'function') s.motor.retomar(); this.#emitirEvento('retomada', { sessaoId: s.sessaoId, contextoId: s.contextoId, contextoNome: (s.ctx && s.ctx.nome) || s.contextoNome || s.contextoId, tabAlvoId: s.tabAlvoId, debugMode: s.debugMode, modo: s.modo, escopoExecucao: s.escopoExecucao }); return true; }
        alternarPausaSessao(sessaoId) { const s = this.obterSessao(sessaoId); if (!s) return { ok: false }; const ok = s.pausada ? this.retomarSessao(sessaoId) : this.pausarSessao(sessaoId); return { ok, pausada: s.pausada, status: s.status }; }
        pararSessao(sessaoId, motivo = 'parado_pelo_usuario') { const s = this.obterSessao(sessaoId); if (!s) return false; s.status = 'abortada'; if (s.motor && typeof s.motor.abortar === 'function') { try { s.motor.abortar(motivo); } catch (_) { } } try { s.ac.abort(motivo); } catch (_) { } return true; }
        pararPorContexto(contextoId, motivo = 'parado_por_contexto', tabAlvoId = 0) { const ctx = String(contextoId || ''), tNum = Number(tabAlvoId || 0); let qtd = 0; Array.from(this.#sessoes.values()).forEach((s) => { const bateCtx = !ctx || s.contextoId === ctx; const bateTab = !tNum || s.escopoExecucao === 'global_browser' || Number(s.tabAlvoId) === tNum; if (bateCtx && bateTab) { if (this.pararSessao(s.sessaoId, motivo)) qtd++; } }); return qtd; }
        pararTodas(motivo = 'teardown_scheduler') { let qtd = 0; Array.from(this.#sessoes.keys()).forEach((id) => { if (this.pararSessao(id, motivo)) qtd++; }); return qtd; }
        async iniciarSessaoAst(msg = {}) {
            const InterpCls = root && root.JusGovMarcaInterpretadorAst;
            const IrCls = root && root.JusGovMarcaIrAstNormalizada;
            const ParserCls = root && root.JusGovMarcaParser;
            if (typeof InterpCls !== 'function') return { ok: false, erro: 'Interpretador AST indisponível no Offscreen.' };
            const tabAlvoId = Number(msg.tabAlvoId || msg.tabId || 0);
            const ehCodigoRapido = Boolean(msg.codigoFonte && !msg.rotinaId && !msg.unidadeIrAst && !msg.ast);
            let ctxAtivo = (msg.contexto && typeof msg.contexto === 'object') ? msg.contexto : null;
            if (!ctxAtivo && !ehCodigoRapido) {
                const decls = await this._carregarContextosDeclarados().catch(() => []);
                const resCtx = this._resolverContextoAlvoParaExecucao(decls, msg);
                if (!resCtx.ok) return resCtx;
                ctxAtivo = resCtx.ctx;
            }
            const ctxId = String((ctxAtivo && ctxAtivo.id) || msg.contextoId || 'debug_sidepanel');
            const ctxNome = String((ctxAtivo && (ctxAtivo.nome || ctxAtivo.id)) || (ehCodigoRapido ? 'Código Rápido' : ctxId));
            let unidade = msg.unidadeIrAst || msg.ast || null;
            let codigoExec = String(msg.codigoFonte || '');
            let rotinaIdExec = String(msg.rotinaId || '');
            let rotinaExec = String(msg.rotinaNome || msg.rotinaId || '');
            if (!unidade && !codigoExec && ctxAtivo) {
                const cmdsC = Array.isArray(ctxAtivo.comandosInternos) ? ctxAtivo.comandosInternos : [];
                const cmdsAtv = cmdsC.filter((c) => c && c.ativo !== false && !c.desabilitado);
                const alvoR = String(msg.rotinaId || '').trim().toLowerCase();
                let cmdSel = null;
                if (alvoR && alvoR !== '__principal__') {
                    cmdSel = cmdsC.find((c) => c && (String(c.id || '').toLowerCase() === alvoR || String(c.nome || '').toLowerCase() === alvoR));
                    if (cmdSel && (cmdSel.ativo === false || cmdSel.desabilitado)) return { ok: false, codigo: 'ENTIDADE_DESABILITADA_EM_USO', erro: `Rotina "${cmdSel.id || alvoR}()" está desabilitada.` };
                } else {
                    cmdSel = cmdsAtv.find((c) => /^(main|principal|executar|inicio)$/i.test(String(c.id || c.nome || ''))) || cmdsAtv.find((c) => c.codigoFonteMarca || c.unidadeIrAst || c.ast) || cmdsAtv[0];
                }
                if (cmdSel) { unidade = cmdSel.unidadeIrAst || cmdSel.ast || null; codigoExec = String(cmdSel.codigoFonteMarca || ''); rotinaIdExec = String(cmdSel.id || rotinaIdExec); rotinaExec = String(cmdSel.nome || cmdSel.id || rotinaExec); }
            }
            if (!unidade && codigoExec && typeof IrCls === 'function' && typeof ParserCls === 'function') {
                const pr = new ParserCls().analisarCodigo(codigoExec, { arquivo: msg.arquivo || (rotinaExec || 'sessao') + '.marca' });
                if (pr && pr.erros && pr.erros.length > 0) return { ok: false, erro: pr.erros[0].mensagem, contextoId: ctxId, contextoNome: ctxNome };
                unidade = new IrCls().construirUnidadeNormalizada(pr.ast, { arquivo: msg.arquivo || (rotinaExec || 'sessao') + '.marca' });
            }
            if (!unidade) return { ok: false, erro: 'Unidade AST/IR ou código-fonte ausente.', contextoId: ctxId, contextoNome: ctxNome };
            rotinaExec = String(rotinaExec || (unidade && unidade.nome) || 'main');
            const escopoExec = String(msg.escopoExecucao || (ctxAtivo && ctxAtivo.escopoExecucao) || 'guia_mestre');
            const modoExecNome = String(msg.modo || (msg.debugMode ? 'Debug' : 'Silente'));
            const chave = String(msg.chaveConcorrencia || (escopoExec === 'global_browser' ? `global:${ctxId}` : `${ctxId}:${tabAlvoId}`));
            const ag = this.agendar(chave, {
                sessaoId: msg.sessaoId, contextoId: ctxId, contextoNome: ctxNome, ctx: ctxAtivo, tabAlvoId,
                debugMode: Boolean(msg.debugMode), rotinaId: rotinaIdExec, rotinaNome: rotinaExec, codigoFonte: codigoExec,
                modo: modoExecNome, escopoExecucao: escopoExec, politica: msg.politica || 'cancelar_anterior', maxParalelo: msg.maxParalelo, ehRotinaExterna: Boolean(msg.ehRotinaExterna)
            }, async ({ sessaoId, signal, reg }) => {
                const ponteCtx = (root && typeof root.JusGovPonteWitContexto === 'function') ? new root.JusGovPonteWitContexto() : null;
                const ponteWit = (root && typeof root.JusGovMarcaPonteWitWebIdl === 'function') ? new root.JusGovMarcaPonteWitWebIdl({ contextoPonte: ponteCtx, scheduler: this }) : null;
                const replayDbg = (root && typeof root.JusGovAutomateReplayDebugger === 'function') ? (root.JusGovInstanciaReplayDebugger || (root.JusGovInstanciaReplayDebugger = new root.JusGovAutomateReplayDebugger())) : null;
                const motor = new InterpCls({ modoExecucao: String(msg.modoExecucao || 'modo1_interpretado'), limitePassosSeguranca: Number(msg.maxPassos || 100000), ponteWit, moduleLoader: (spec) => this._carregarModuloLocal(spec, ctxAtivo) });
                if (Array.isArray(msg.breakpoints) && typeof motor.definirBreakpoints === 'function') motor.definirBreakpoints(msg.breakpoints);
                if (msg.modoVelocidadeDebug && typeof motor.definirModoVelocidadeDebug === 'function') motor.definirModoVelocidadeDebug(msg.modoVelocidadeDebug);
                reg.motor = motor; reg.ctx = ctxAtivo || { id: ctxId, nome: ctxNome };
                const rtCtx = (root && root.JusGovPonteWitContexto && typeof root.JusGovPonteWitContexto.filtrarContextoRuntime === 'function') ? root.JusGovPonteWitContexto.filtrarContextoRuntime(ctxAtivo) : null;
                const varsEstado = (msg.variaveisCompartilhadasRef && typeof msg.variaveisCompartilhadasRef === 'object') ? msg.variaveisCompartilhadasRef : Object.assign({}, (rtCtx ? rtCtx.varsEstado : ((ctxAtivo && ctxAtivo.variaveisPadrao) || {})), msg.variaveisIniciais || {}, msg.estado || {});
                if (msg.signalPai && typeof msg.signalPai.addEventListener === 'function' && !msg.signalPai.aborted) { const _onAbPai = () => { try { reg.ac.abort('contexto_pai_parado'); } catch (_) { } }; msg.signalPai.addEventListener('abort', _onAbPai, { once: true }); if (reg.stack && typeof reg.stack.defer === 'function') reg.stack.defer(() => { try { msg.signalPai.removeEventListener('abort', _onAbPai); } catch (_) { } }); }
                reg.varsEstado = varsEstado; reg.variaveisIniciais = Object.assign({}, varsEstado);
                const registrarStatus = (txt) => {
                    const sTxt = String(txt || '').trim();
                    if (!sTxt) return;
                    reg.statusTexto = sTxt;
                    reg.logs.push({ timestamp: Date.now(), subfluxo: rotinaExec, mensagem: sTxt, severidade: 'info' });
                    if (reg.logs.length > 120) reg.logs.shift();
                };
                if (ponteCtx) ponteCtx.definirContextoAtivo(reg.ctx, { sessaoId, tabAlvoId, lerVariavel: (k) => varsEstado[k], definirVariavel: (k, v) => { varsEstado[k] = v; }, onStatus: registrarStatus });
                /* Resolve seletores reais dos vinculos DOM (incluindo interpolacao de variaveis) antes de enviar a aba alvo */
                const vincAtivos = rtCtx ? rtCtx.vinculosAtivos : ((reg.ctx && Array.isArray(reg.ctx.variaveisVinculadasDom)) ? reg.ctx.variaveisVinculadasDom.filter((b) => b && !b.desabilitado) : []);
                const evsObjAtivos = (reg.ctx && Array.isArray(reg.ctx.eventos)) ? reg.ctx.eventos.filter((ev) => ev && ev.ativo !== false && String(ev.alvoTipo || ev.categoria || '').toLowerCase() === 'objeto' && (ev.objetoId || ev.alvo) && ev.id) : [];
                const todosObs = vincAtivos.concat(evsObjAtivos.map((ev) => ({ objeto: ev.objetoId || ev.alvo, evento: ev.id, condicao: (!ev.tipoEvento || ev.tipoEvento === 'criacao') ? 'exists' : ev.tipoEvento })));
                if (tabAlvoId > 0 && todosObs.length > 0) {
                    const vincResolvidos = ponteCtx ? todosObs.map((b) => { try { const rv = ponteCtx.resolverAlvoComInterpolacao(b.objeto); return Object.assign({}, b, { objeto: rv.alvo, subtela: rv.subtela || null, subtelaId: rv.subtelaId || '' }); } catch (_) { return b; } }) : todosObs;
                    this.#enviarSw({ acao: 'HAL_OBSERVAR_VINCULOS', tabAlvoId, contextoId: ctxId, sessaoId, vinculos: vincResolvidos }).catch(() => { });
                }
                const stBr = (root && root.JusGovInstanciaStorageDbBridge) || (root && typeof root.JusGovStorageDbBridge === 'function' ? (root.JusGovInstanciaStorageDbBridge = new root.JusGovStorageDbBridge()) : null);
                if (stBr && typeof stBr.hidratarContextoPersistente === 'function') await stBr.hidratarContextoPersistente(reg.ctx, reg.stack).catch(() => { });
                if (tabAlvoId > 0 && reg.ctx && Array.isArray(reg.ctx.estilosCss) && reg.ctx.estilosCss.length > 0) {
                    const cssBloco = reg.ctx.estilosCss.map((e) => (e && e.css) ? String(e.css) : '').filter(Boolean).join('\n');
                    if (cssBloco) { this.#enviarSw({ acao: 'HAL_CSS_INSERT', tabAlvoId, sessaoId, css: cssBloco }).catch(() => { }); reg.stack.defer(() => { this.#enviarSw({ acao: 'HAL_CSS_REMOVE', tabAlvoId, sessaoId, css: cssBloco }).catch(() => { }); }); }
                }
                const emitDbg = (ev) => {
                    if (ev && ev.event === 'CYCLE_RESTART') reg.ciclos = Number(ev.ciclo || (reg.ciclos + 1));
                    const pl = Object.assign({ contextoId: ctxId, contextoNome: ctxNome, rotinaId: rotinaIdExec, rotinaNome: rotinaExec }, ev || {});
                    this.#enviarSw({ acao: 'OFFSCREEN_AUTOMATE_EVENTO_SESSAO', tipo: 'debug_event', sessaoId, contextoId: ctxId, contextoNome: ctxNome, tabId: tabAlvoId, payload: pl }).catch(() => { });
                };
                return await motor.executarUnidade(unidade, {
                    contextoId: ctxId, sessaoId, tabAlvoId, signal, debugMode: reg.debugMode, iniciarPausado: reg.debugMode,
                    modoExecucao: String(msg.modoExecucao || 'modo1_interpretado'), codigoFonte: codigoExec, nomeRotinaRaiz: reg.rotinaNome,
                    passoDelayMs: msg.passoDelayMs, execucaoContinua: Boolean(msg.execucaoContinua), replayDebugger: replayDbg,
                    variaveisContexto: varsEstado, constantes: this._extrairConstantesContexto(ctxAtivo, msg.constantes),
                    variaveisFuncao: (Array.isArray(msg.variaveisFuncao) && msg.variaveisFuncao.length > 0 ? msg.variaveisFuncao : (rtCtx ? rtCtx.varsFuncaoAtivas : ((ctxAtivo && ctxAtivo.variaveisFuncao) || []))).filter((vf) => vf && !vf.desabilitado),
                    variaveisLocais: msg.variaveisLocais || [], maxGas: Number(msg.maxGas || 0),
                    maxTempoMs: msg.maxTempoMs !== undefined ? Number(msg.maxTempoMs) : 0, capturarTrilha: Boolean(msg.capturarTrilha),
                    aoEventoDebug: emitDbg, onStatus: registrarStatus,
                    resolverSubrotina: (nomeFn) => this._resolverSubrotinaContexto(nomeFn, ctxAtivo),
                    moduleLoader: (spec) => this._carregarModuloLocal(spec, ctxAtivo)
                });
            });
            return Object.assign({}, ag, { contextoId: ctxId, contextoNome: ctxNome, rotinaId: rotinaIdExec, rotinaNome: rotinaExec, codigoFonte: codigoExec, debugMode: Boolean(msg.debugMode), modo: modoExecNome });
        }
        _resolverSubrotinaContexto(nomeFn, ctx) {
            if (!ctx || !nomeFn) return null;
            const alvo = String(nomeFn).trim().toLowerCase();
            const listas = [ctx.comandosInternos, ctx.comandos];
            for (let i = 0; i < listas.length; i++) {
                const l = listas[i];
                if (!l) continue;
                const itens = Array.isArray(l) ? l : Object.values(l);
                const ach = itens.find((c) => c && (String(c.id || '').toLowerCase() === alvo || String(c.nome || '').toLowerCase() === alvo));
                if (ach) {
                    if (ach.ativo === false || ach.desabilitado === true) throw Object.assign(new Error(`Rotina "${ach.id || nomeFn}()" está desabilitada.`), { codigo: 'ENTIDADE_DESABILITADA_EM_USO' });
                    let uSub = ach.unidadeIrAst || ach.ast || null;
                    if (!uSub && ach.codigoFonteMarca && root && typeof root.JusGovMarcaParser === 'function' && typeof root.JusGovMarcaIrAstNormalizada === 'function') {
                        try { const prS = new root.JusGovMarcaParser().analisarCodigo(String(ach.codigoFonteMarca), { arquivo: (ach.id || nomeFn) + '.marca' }); if (prS && prS.ast) { uSub = new root.JusGovMarcaIrAstNormalizada().construirUnidadeNormalizada(prS.ast, { arquivo: (ach.id || nomeFn) + '.marca' }); ach.unidadeIrAst = uSub; } } catch (_) { }
                    }
                    return { nome: ach.nome || ach.id || nomeFn, unidadeIrAst: uSub, parametrosEntrada: ach.parametrosEntrada || '', variaveisLocais: (ach.variaveisLocais || []).filter((vl) => vl && !vl.desabilitado), codigoFonte: ach.codigoFonteMarca || '' };
                }
            }
            return null;
        }
        /* Desembrulha constantes declarativas { tipo, valor } da Base/Contexto para valores primitivos no interpretador */
        _extrairConstantesContexto(ctx, extras = null) {
            const out = {};
            const src = (ctx && ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? ctx.constantesContexto : null;
            const addC = (mp) => { if (mp && typeof mp === 'object') Object.keys(mp).forEach((k) => { const it = mp[k]; if (k && it !== undefined && !(it && typeof it === 'object' && it.desabilitado === true)) out[k] = (it && typeof it === 'object' && it.valor !== undefined) ? it.valor : it; }); };
            addC(src); addC(extras);
            return out;
        }
        _carregarModuloLocal(specOrigem, ctx) {
            const spec = String(specOrigem || '').trim();
            if (!spec || RX_IMPORT_REMOTO.test(spec) || spec.includes('..')) {
                throw Object.assign(new Error(`Importação remota ou fora do pacote bloqueada (ROOT-00): "${spec}"`), { codigo: 'SEC_IMPORT_REMOTO_PROIBIDO' });
            }
            const mapa = (ctx && (ctx.modulosLocais || ctx.submodulos)) || {};
            const mod = mapa[spec] || mapa[spec.replace(/^\.\//, '')] || null;
            if (!mod) throw Object.assign(new Error(`Módulo local não encontrado no contexto: "${spec}"`), { codigo: 'MODULO_NAO_ENCONTRADO' });
            if (mod.ast || mod.raiz || mod.tipoNo) return mod.ast || mod;
            const ParserCls = root && root.JusGovMarcaParser;
            if (typeof ParserCls === 'function' && mod.codigoFonte) {
                const pr = new ParserCls().analisarCodigo(String(mod.codigoFonte), { arquivo: spec });
                if (pr && pr.erros && pr.erros.length > 0) throw new Error(pr.erros[0].mensagem);
                return pr.ast;
            }
            return mod;
        }
        async storageGet(chaves, area = 'local') { return await this.#enviarSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'get', area, chaves }); }
        async storageSet(dados, area = 'local') { return await this.#enviarSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'set', area, dados }); }
        async agendarAlarme(nome, opts = {}) {
            const meta = (opts && opts.meta) ? opts.meta : {};
            const bytes = JSON.stringify(meta).length;
            if (bytes > LIMITE_ALARME_BYTES) return { ok: false, erro: `Payload de alarme excede ${LIMITE_ALARME_BYTES} bytes (${bytes}B).` };
            return await this.#enviarSw({ acao: 'OFFSCREEN_SW_ALARME', op: 'create', nome: String(nome || ''), delayInMinutes: opts.delayInMinutes, periodInMinutes: opts.periodInMinutes, meta });
        }
        /* ADR-236: Primitivas de concorrência blindadas (remoção limpa de waiters em timeout/abort + checagem imediata de signal.aborted) */
        async aplicarThrottle(chave = 'default', ms = 300, signal = null) {
            if (signal && signal.aborted) return false;
            const k = String(chave || 'default');
            const falta = ((this.#throttlePorChave.get(k) || 0) + Math.max(0, Number(ms) || 0)) - Date.now();
            if (falta > 0) await new Promise((res) => { const onAb = () => { clearTimeout(tm); res(); }; const tm = setTimeout(() => { if (signal) signal.removeEventListener('abort', onAb); res(); }, falta); if (signal) signal.addEventListener('abort', onAb, { once: true }); });
            if (signal && signal.aborted) return false;
            this.#throttlePorChave.set(k, Date.now());
            return true;
        }
        async aplicarDebounce(chave = 'default', ms = 300, signal = null) {
            if (signal && signal.aborted) return false;
            const k = String(chave || 'default');
            const ant = this.#debouncePorChave.get(k);
            if (ant) { clearTimeout(ant.tm); ant.res(false); this.#debouncePorChave.delete(k); }
            return new Promise((res) => {
                const regDb = { tm: 0, res };
                const limparDb = () => { if (this.#debouncePorChave.get(k) === regDb) this.#debouncePorChave.delete(k); };
                const onAb = () => { clearTimeout(regDb.tm); limparDb(); res(false); };
                regDb.tm = setTimeout(() => { if (signal) signal.removeEventListener('abort', onAb); limparDb(); res(!(signal && signal.aborted)); }, Math.max(10, Number(ms) || 300));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
                this.#debouncePorChave.set(k, regDb);
            });
        }
        emitirSinal(nome, payload = '') {
            const nm = String(nome || '').trim();
            if (!nm) return false;
            const reg = { payload, ts: Date.now() };
            this.#sinais.set(nm, reg);
            const ouv = this.#ouvintesSinais.get(nm);
            if (ouv && ouv.length > 0) { this.#ouvintesSinais.delete(nm); ouv.forEach((fn) => { try { fn(payload); } catch (_) { } }); }
            try { if (this.#canalSync) this.#canalSync.postMessage({ tipo: 'signal', nome: nm, payload, ts: reg.ts }); } catch (_) { }
            return true;
        }
        async aguardarSinal(nome, timeoutMs = 15000, aceitarRecenteMs = 3000, signal = null) {
            const nm = String(nome || '').trim();
            if (!nm || (signal && signal.aborted)) return '';
            const rec = this.#sinais.get(nm);
            if (rec && (Date.now() - rec.ts) <= Number(aceitarRecenteMs || 3000)) return rec.payload;
            return new Promise((res) => {
                let fim = false;
                const onAb = () => done('');
                const done = (v) => {
                    if (fim) return; fim = true; clearTimeout(tm);
                    if (signal) signal.removeEventListener('abort', onAb);
                    const arr = this.#ouvintesSinais.get(nm);
                    if (arr) { const ix = arr.indexOf(done); if (ix >= 0) arr.splice(ix, 1); if (arr.length === 0) this.#ouvintesSinais.delete(nm); }
                    res(v);
                };
                if (!this.#ouvintesSinais.has(nm)) this.#ouvintesSinais.set(nm, []);
                this.#ouvintesSinais.get(nm).push(done);
                const tm = setTimeout(() => done(''), Math.max(50, Number(timeoutMs) || 15000));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
            });
        }
        async aguardarBarreira(nome, parties = 2, timeoutMs = 15000, signal = null) {
            const nm = String(nome || '').trim();
            const alvo = Math.max(1, Number(parties) || 2);
            if (!nm || (signal && signal.aborted)) return false;
            let bar = this.#barreiras.get(nm);
            if (!bar) { bar = { waiters: [], alvo }; this.#barreiras.set(nm, bar); }
            if (bar.waiters.length + 1 >= bar.alvo) {
                const ws = bar.waiters.slice(); this.#barreiras.delete(nm);
                ws.forEach((fn) => fn(true)); return true;
            }
            return new Promise((res) => {
                let fim = false;
                const onAb = () => done(false);
                const done = (ok) => {
                    if (fim) return; fim = true; clearTimeout(tm);
                    if (signal) signal.removeEventListener('abort', onAb);
                    const ix = bar.waiters.indexOf(done);
                    if (ix >= 0) bar.waiters.splice(ix, 1);
                    if (bar.waiters.length === 0 && this.#barreiras.get(nm) === bar) this.#barreiras.delete(nm);
                    res(ok);
                };
                bar.waiters.push(done);
                const tm = setTimeout(() => done(false), Math.max(50, Number(timeoutMs) || 15000));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
            });
        }
        async operarLatch(subOp, nome, count = 1, timeoutMs = 15000, signal = null) {
            const nm = String(nome || '').trim();
            if (!nm) return false;
            if (subOp === 'init') { this.#latches.set(nm, { count: Math.max(0, Number(count) || 1), waiters: [] }); return true; }
            let lt = this.#latches.get(nm);
            if (!lt) { lt = { count: 0, waiters: [] }; this.#latches.set(nm, lt); }
            if (subOp === 'countdown') {
                lt.count = Math.max(0, lt.count - 1);
                if (lt.count === 0 && lt.waiters.length > 0) { const ws = lt.waiters.slice(); lt.waiters = []; ws.forEach((fn) => fn(true)); }
                return lt.count === 0;
            }
            if (lt.count <= 0) return true;
            if (signal && signal.aborted) return false;
            return new Promise((res) => {
                let fim = false;
                const onAb = () => done(false);
                const done = (ok) => {
                    if (fim) return; fim = true; clearTimeout(tm);
                    if (signal) signal.removeEventListener('abort', onAb);
                    const ix = lt.waiters.indexOf(done);
                    if (ix >= 0) lt.waiters.splice(ix, 1);
                    res(ok);
                };
                lt.waiters.push(done);
                const tm = setTimeout(() => done(false), Math.max(50, Number(timeoutMs) || 15000));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
            });
        }
        async operarFila(subOp, nome, item = null, timeoutMs = 15000, signal = null) {
            const nm = String(nome || '').trim();
            if (!nm) return subOp === 'size' ? 0 : '';
            let fq = this.#filasSync.get(nm);
            if (!fq) { fq = { itens: [], waiters: [] }; this.#filasSync.set(nm, fq); }
            if (subOp === 'size') return fq.itens.length;
            if (subOp === 'push') { if (fq.waiters.length > 0) fq.waiters.shift()(item); else fq.itens.push(item); return fq.itens.length; }
            if (fq.itens.length > 0) return fq.itens.shift();
            if (signal && signal.aborted) return '';
            return new Promise((res) => {
                let fim = false;
                const onAb = () => done('');
                const done = (v) => {
                    if (fim) return; fim = true; clearTimeout(tm);
                    if (signal) signal.removeEventListener('abort', onAb);
                    const ix = fq.waiters.indexOf(done);
                    if (ix >= 0) fq.waiters.splice(ix, 1);
                    res(v);
                };
                fq.waiters.push(done);
                const tm = setTimeout(() => done(''), Math.max(50, Number(timeoutMs) || 15000));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
            });
        }
        async aguardarEstado(subOp, chave, valor = '', timeoutMs = 15000, signal = null) {
            const k = String(chave || '').trim();
            if (!k) return false;
            let st = this.#estados.get(k);
            if (!st) { st = { valor: '', waiters: [] }; this.#estados.set(k, st); }
            if (subOp === 'set') {
                st.valor = valor;
                const rest = [];
                st.waiters.forEach((w) => {
                    const bateu = w.esperado === '' ? (String(valor ?? '').trim() !== '') : (String(valor ?? '') === String(w.esperado));
                    if (bateu) w.resolve(true); else rest.push(w);
                });
                st.waiters = rest;
                return true;
            }
            const jaBate = valor === '' ? (String(st.valor ?? '').trim() !== '') : (String(st.valor ?? '') === String(valor));
            if (jaBate) return true;
            if (signal && signal.aborted) return false;
            return new Promise((res) => {
                let fim = false;
                const onAb = () => entry.resolve(false);
                const entry = { esperado: valor, resolve: (ok) => { if (fim) return; fim = true; clearTimeout(tm); if (signal) signal.removeEventListener('abort', onAb); const ix = st.waiters.indexOf(entry); if (ix >= 0) st.waiters.splice(ix, 1); res(ok); } };
                st.waiters.push(entry);
                const tm = setTimeout(() => entry.resolve(false), Math.max(50, Number(timeoutMs) || 15000));
                if (signal) signal.addEventListener('abort', onAb, { once: true });
            });
        }
        async tratarMensagemCoordenador(msg = {}) {
            const acao = String(msg.acao || '');
            if (acao === 'OFFSCREEN_AUTOMATE_INICIAR_SESSAO') return await this.iniciarSessaoAst(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_PARAR_SESSAO') return msg.sessaoId ? { ok: this.pararSessao(msg.sessaoId, msg.motivo) } : { ok: true, paradas: this.pararPorContexto(msg.contextoId, msg.motivo, Number(msg.tabAlvoId || msg.tabId || 0)) };
            if (acao === 'OFFSCREEN_AUTOMATE_PAUSAR_SESSAO') return { ok: this.pausarSessao(msg.sessaoId) };
            if (acao === 'OFFSCREEN_AUTOMATE_RETOMAR_SESSAO') return { ok: this.retomarSessao(msg.sessaoId) };
            if (acao === 'OFFSCREEN_AUTOMATE_ALTERNAR_PAUSA' || acao === 'OFFSCREEN_AUTOMATE_PAUSAR_OU_RETOMAR') { const sAlvo = this._resolverSessaoAlvo(msg); return sAlvo ? this.alternarPausaSessao(sAlvo.sessaoId) : { ok: false, erro: 'sessao_nao_encontrada' }; }
            if (acao === 'OFFSCREEN_AUTOMATE_STATUS_SESSOES') return { ok: true, sessoes: this.listarSessoes(), total: this.sessoesAtivasCount };
            if (acao === 'OFFSCREEN_AUTOMATE_LIMPAR_LOGS') { this.#sessoes.forEach((s) => { if (Array.isArray(s.logs)) s.logs.length = 0; }); return { ok: true }; }
            if (acao === 'OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL') return await this._montarEstadoPainelLateral(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_OBTER_PAINEL_PAGINA') return await this._montarPainelPagina(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_PLAY_CONTEXTO') return await this._executarPlayContexto(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_EXECUTAR_ROTINA_EXTERNA') return await this._executarRotinaExternaParalela(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_ABRIR_DIALOGO_CFG') return await this._abrirDialogoCfgCoordenador(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_TESTAR_PASSO_ONLINE') return await this._testarPassoOnline(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_DEBUG_CMD') return await this._tratarComandoDebug(msg);
            if (acao === 'OFFSCREEN_AUTOMATE_EVENTO_BINDINGS') { const pl = msg.payload || {}; if (pl.variavel) this.#sessoes.forEach((s) => { if ((!pl.sessaoId || s.sessaoId === pl.sessaoId) && s.varsEstado) s.varsEstado[pl.variavel] = pl.valor; }); if (pl.evento) { this.emitirSinal('evt:' + String(pl.evento), pl); this._despacharEventoDeclarativoSessoes(String(pl.evento), msg).catch(() => { }); } this.emitirSinal('bindings:update', msg.bindings || pl || {}); return { ok: true }; }
            if (acao === 'OFFSCREEN_AUTOMATE_ALARME_DISPARADO') { const nmAl = String(msg.nome || ''); this.emitirSinal('alarm:' + nmAl, msg.meta || {}); if (msg.meta && msg.meta.evento) this.emitirSinal('evt:' + String(msg.meta.evento), msg.meta); return { ok: true }; }
            if (acao === 'OFFSCREEN_AUTOMATE_SYNC_EXEC') {
                const op = String(msg.operacao || ''), a = Array.isArray(msg.args) ? msg.args : [];
                const mapa = {
                    'sync.throttle': () => this.aplicarThrottle(a[0], a[1]), 'sync.debounce': () => this.aplicarDebounce(a[0], a[1]),
                    'sync.signal': () => this.emitirSinal(a[0], a[1]), 'sync.waitSignal': () => this.aguardarSinal(a[0], a[1], a[2]),
                    'sync.barrier': () => this.aguardarBarreira(a[0], a[1], a[2]), 'sync.latch': () => this.operarLatch('init', a[0], a[1]),
                    'sync.countDown': () => this.operarLatch('countdown', a[0]), 'sync.awaitLatch': () => this.operarLatch('await', a[0], 1, a[1]),
                    'sync.queuePush': () => this.operarFila('push', a[0], a[1]), 'sync.queuePop': () => this.operarFila('pop', a[0], null, a[1]),
                    'sync.queueSize': () => this.operarFila('size', a[0]), 'sync.setState': () => this.aguardarEstado('set', a[0], a[1]),
                    'sync.waitState': () => this.aguardarEstado('wait', a[0], a[1], a[2])
                };
                if (!mapa[op]) return { ok: false, erro: 'operacao_sync_desconhecida' };
                return { ok: true, resultado: await mapa[op]() };
            }
            return { ok: false, erro: 'acao_coordenador_desconhecida', acao };
        }
        _resolverSessaoAlvo(msg = {}) {
            if (msg.sessaoId && this.#sessoes.has(String(msg.sessaoId))) return this.#sessoes.get(String(msg.sessaoId));
            const todas = Array.from(this.#sessoes.values());
            const reqCtx = String(msg.contextoId || '').trim();
            const ctxValido = (reqCtx && !/^(?:debug_sidepanel|offscreen_padrao|padrao)$/i.test(reqCtx)) ? reqCtx : '';
            const tabNum = Number(msg.tabAlvoId || msg.tabId || 0);
            if (ctxValido && tabNum > 0) return todas.find((s) => s.contextoId === ctxValido && (Number(s.tabAlvoId) === tabNum || s.escopoExecucao === 'global_browser')) || null;
            if (ctxValido) return todas.find((s) => s.contextoId === ctxValido) || null;
            if (tabNum > 0) return todas.find((s) => Number(s.tabAlvoId) === tabNum || s.escopoExecucao === 'global_browser') || null;
            return todas[todas.length - 1] || null;
        }
        _filtrarContextosElegiveis(ctxs, urlAlvo = '') {
            const CtxCls = root && root.JusGovAutomateContextos;
            if (CtxCls && typeof CtxCls.filtrarContextosCompativeisComUrl === 'function') return CtxCls.filtrarContextosCompativeisComUrl(ctxs, urlAlvo);
            const url = String(urlAlvo || '').trim();
            if (url && !/^https?:\/\//i.test(url)) return [];
            return (Array.isArray(ctxs) ? ctxs : []).filter((c) => c && c.id && c.id !== 'navegador_geral' && !c._quebradoCritico && c.habilitado !== false && c.somenteBase !== true && ((Array.isArray(c.comandosInternos) && c.comandosInternos.some((x) => x && x.ativo !== false && !x.desabilitado)) || (Array.isArray(c.comandos) && c.comandos.some((x) => x && x.ativo !== false && !x.desabilitado))));
        }
        /* Verifica se uma rotina marcada como Externa e compativel com a URL/janela atual */
        _rotinaCompativelComUrl(cmd, ctx, urlAlvo = '') {
            if (!cmd || cmd.ativo === false || cmd.desabilitado) return false;
            const url = String(urlAlvo || '').trim();
            if (!url) return true;
            const testarUrl = (u, p) => {
                const pat = String(p || '').trim();
                if (!pat || pat === '*') return true;
                if (BasePai && typeof BasePai.testarUrlNativo === 'function') {
                    try { if (BasePai.testarUrlNativo(u, pat)) return true; } catch (_) { }
                }
                const limpo = pat.replace(/\*/g, '').toLowerCase();
                return !limpo || String(u).toLowerCase().includes(limpo);
            };
            const subs = (ctx && Array.isArray(ctx.subtelas)) ? ctx.subtelas : [];
            const subId = String(cmd.subtelaId || '').trim().toLowerCase();
            let st = subId ? subs.find((x) => x && String(x.id || '').trim().toLowerCase() === subId) : null;
            if (st && st.desabilitado) return false;
            let stJanela = st;
            let guarda = 0;
            while (stJanela && String(stJanela.tipo || stJanela.tipoContainer || '').toLowerCase() === 'iframe' && stJanela.paiSubtelaId && guarda++ < 8) {
                const paiId = String(stJanela.paiSubtelaId || '').trim().toLowerCase();
                stJanela = subs.find((x) => x && String(x.id || '').trim().toLowerCase() === paiId) || null;
            }
            const excl = [].concat((st && Array.isArray(st.excluirRotas)) ? st.excluirRotas : [], (stJanela && stJanela !== st && Array.isArray(stJanela.excluirRotas)) ? stJanela.excluirRotas : []);
            if (excl.some((rx) => rx && testarUrl(url, rx))) return false;
            const rotasCand = [].concat(
                (stJanela && Array.isArray(stJanela.rotas)) ? stJanela.rotas : [],
                (st && st !== stJanela && Array.isArray(st.rotas)) ? st.rotas : [],
                Array.isArray(cmd.urlsAlvo) ? cmd.urlsAlvo : []
            ).filter((r) => r && String(r).trim() && String(r).trim() !== '-');
            if (rotasCand.length === 0) return true;
            return rotasCand.some((r) => testarUrl(url, r));
        }
        _resumirContextosParaUi(elegiveis, tabAlvoId = 0, urlAlvo = '') {
            const sessoes = this.listarSessoes(), tNum = Number(tabAlvoId || 0);
            return (Array.isArray(elegiveis) ? elegiveis : []).map((c) => {
                const ex = sessoes.find((s) => !s.ehRotinaExterna && s.contextoId === c.id && (c.escopoExecucao === 'global_browser' || !tNum || Number(s.tabAlvoId) === tNum));
                const telasC = (c.telasDialogo && typeof c.telasDialogo === 'object') ? c.telasDialogo : {}, pInitC = (c.parametrosInicializacao && typeof c.parametrosInicializacao === 'object') ? c.parametrosInicializacao : {};
                const desabIC = new Set(Array.isArray(pInitC.variaveisIniciaisDesabilitadas) ? pInitC.variaveisIniciaisDesabilitadas : []);
                const temCfg = Boolean(c.temTelaConfiguracao || Object.values(telasC).some((tl) => tl && !tl.desabilitado) || (pInitC.dialogoInicialId && !(telasC[pInitC.dialogoInicialId] && telasC[pInitC.dialogoInicialId].desabilitado)) || (pInitC.variaveisIniciais && Object.keys(pInitC.variaveisIniciais).some((kI) => !desabIC.has(kI))));
                const modoPad = String(pInitC.modoPadrao || c.modoPadrao || 'Perguntar');
                                const cmdsExt = (Array.isArray(c.comandosInternos) ? c.comandosInternos : [])
                    .filter((cm) => cm && cm.id && cm.ativo !== false && !cm.desabilitado && cm.externa === true && this._rotinaCompativelComUrl(cm, c, urlAlvo))
                    .map((cm) => ({
                        id: cm.id,
                        nome: cm.nome || cm.id,
                        primaria: cm.tipoRotina === 'primaria',
                        executando: Boolean(sessoes.some((s) => s.ehRotinaExterna && s.contextoId === c.id && s.rotinaId === cm.id && (!tNum || Number(s.tabAlvoId) === tNum)))
                    }));
                return { id: c.id, nome: c.nome || c.id, nomeCurto: String(c.nomeCurto || c.nome || c.id).trim().slice(0, 32), ativo: Boolean(ex && (ex.status === 'executando' || ex.status === 'pausada')), pausado: Boolean(ex && ex.pausada), debugAtivo: Boolean(ex && ex.debugMode), debugPausado: Boolean(ex && ex.debugMode && ex.pausada), permitirConcorrencia: Boolean(c.permitirConcorrencia === true), rotinasExternas: cmdsExt, escopoExecucao: c.escopoExecucao || 'guia_mestre', modoPartida: c.modoPartida || 'manual_guia', modoPadrao: modoPad, temTelaConfiguracao: temCfg, configuradoNaSessao: this.#contextosConfigurados.has(c.id), modo: (ex && ex.modo) || modoPad, ciclos: (ex && ex.ciclos) || 0, inicioTs: (ex && ex.iniciadaEm) || 0 };
            });
        }
        _resolverContextoAlvoParaExecucao(ctxs, msg = {}) {
            const compat = this._filtrarContextosElegiveis(ctxs, msg.url || ''), tabNum = Number(msg.tabAlvoId || msg.tabId || 0);
            const rawId = String(msg.contextoId || '').trim();
            const reqId = (rawId && !/^(?:debug_sidepanel|offscreen_padrao|padrao)$/i.test(rawId)) ? rawId : '';
            if (reqId) {
                const ach = compat.find((c) => c && c.id === reqId) || (Array.isArray(ctxs) ? ctxs : []).find((c) => c && c.id === reqId && c.habilitado !== false && c.somenteBase !== true);
                if (!ach) return { ok: false, erro: 'Contexto não encontrado ou desabilitado.', contextosDisponiveis: this._resumirContextosParaUi(compat, tabNum, msg.url || '') };
                return { ok: true, ctx: ach, compat };
            }
            if (compat.length === 1) return { ok: true, ctx: compat[0], compat };
            if (compat.length > 1) return { ok: false, contextoIndefinido: true, erro: 'Múltiplos contextos disponíveis nesta guia. Selecione qual contexto executar.', contextosDisponiveis: this._resumirContextosParaUi(compat, tabNum, msg.url || '') };
            return { ok: false, semContexto: true, erro: 'Nenhum contexto compatível nesta guia.', contextosDisponiveis: [] };
        }
        async _executarDialogoInicialEncadeado(ctx, varsBase, tabAlvoId) {
            const rt = (root && root.JusGovPonteWitContexto && typeof root.JusGovPonteWitContexto.filtrarContextoRuntime === 'function') ? root.JusGovPonteWitContexto.filtrarContextoRuntime(ctx) : { dialogoInicialId: '', dialogoInicialDef: null };
            const telas = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const idIni = rt.dialogoInicialId || Object.keys(telas).find((k) => telas[k] && !telas[k].desabilitado) || '';
            const telaIni = idIni ? telas[idIni] : rt.dialogoInicialDef;
            if (!telaIni) return { ok: true, confirmado: true, valores: Object.assign({}, varsBase || {}), modoEscolhido: '' };
            const normBtn = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.{2,}$/, '').trim().toLowerCase();
            const outrasIds = Object.keys(telas).filter((k) => k !== idIni && telas[k] && !telas[k].desabilitado);
            const acharSub = (rot) => { const b = normBtn(rot); if (!b || /^(cancel|cancelar|ok|salvar|confirmar|voltar|fechar|automatizar|iniciar|executar|silente)$/i.test(b)) return null; for (let i = 0; i < outrasIds.length; i++) { const idS = outrasIds[i], tit = normBtn(telas[idS].titulo || ''); if (normBtn(idS) === b || normBtn(idS).includes(b) || tit.includes(b)) return telas[idS]; } return (/\.{2,}$/.test(String(rot || '').trim()) && outrasIds.length === 1) ? telas[outrasIds[0]] : null; };
            /* Suporta chaves aninhadas com ponto (ex.: CFG.Selecionar) ao exibir e gravar dialogos iniciais */
            const lerPath = (obj, k) => { if (!obj || !k) return undefined; if (k in obj) return obj[k]; if (!k.includes('.')) return undefined; let c = obj; for (const p of k.split('.')) { if (c == null) return undefined; c = c[p]; } return c; };
            const gravarPath = (obj, k, v) => {
                if (!obj || !k) return;
                if (!k.includes('.')) { obj[k] = v; return; }
                const ps = k.split('.').filter(Boolean);
                let c = obj;
                for (let i = 0; i < ps.length - 1; i++) { c[ps[i]] = (c[ps[i]] && typeof c[ps[i]] === 'object') ? Object.assign({}, c[ps[i]]) : {}; c = c[ps[i]]; }
                c[ps[ps.length - 1]] = v;
            };
            const montarValsTela = (obj, tela) => {
                const flat = Object.assign({}, obj);
                if (tela && Array.isArray(tela.campos)) tela.campos.forEach((cp) => { if (cp && cp.variavel && cp.variavel.includes('.')) { const v = lerPath(obj, cp.variavel); if (v !== undefined) flat[cp.variavel] = v; } });
                return flat;
            };
            const mesclarRetorno = (obj, retVals) => { if (retVals && typeof retVals === 'object') Object.keys(retVals).forEach((k) => gravarPath(obj, k, retVals[k])); };
            const vals = Object.assign({}, varsBase || {});
            for (let it = 0; it < 16; it++) {
                const rDlg = await this.#enviarSw({ acao: 'HAL_DIALOG_EXEC', tabAlvoId, tipoDialogo: 'form', payload: { defTela: telaIni, valoresAtuais: montarValsTela(vals, telaIni) } }).catch(() => null);
                if (!rDlg || rDlg.ok === false) return { ok: false, erro: (rDlg && rDlg.erro) || 'Não foi possível abrir o diálogo de configuração nesta guia.' };
                const resF = (rDlg.resultado && typeof rDlg.resultado === 'object') ? rDlg.resultado : rDlg;
                const btn = String(resF.botao || resF.ButtonPressed || '').trim();
                if (resF.confirmado === false || !btn || /^(cancel|cancelar|fechar)$/i.test(btn)) return { ok: true, confirmado: false, cancelado: true };
                mesclarRetorno(vals, resF.valores);
                const sub = acharSub(btn);
                if (sub) {
                    const rSub = await this.#enviarSw({ acao: 'HAL_DIALOG_EXEC', tabAlvoId, tipoDialogo: 'form', payload: { defTela: sub, valoresAtuais: montarValsTela(vals, sub) } }).catch(() => null);
                    const resS = (rSub && rSub.resultado && typeof rSub.resultado === 'object') ? rSub.resultado : rSub;
                    const btnS = String((resS && (resS.botao || resS.ButtonPressed)) || '').trim();
                    if (resS && resS.valores && btnS && !/^(cancel|cancelar|voltar|fechar)$/i.test(btnS)) mesclarRetorno(vals, resS.valores);
                    continue;
                }
                const cpModo = Array.isArray(telaIni.campos) ? telaIni.campos.find((c) => c && c.tipo === 'select' && c.variavel) : null;
                let modo = /^silente$/i.test(btn) ? 'Silente' : ((cpModo && lerPath(vals, cpModo.variavel)) ? String(lerPath(vals, cpModo.variavel)) : '');
                if (/^silente$/i.test(btn) && cpModo && cpModo.variavel) gravarPath(vals, cpModo.variavel, 'Silente');
                return { ok: true, confirmado: true, valores: vals, modoEscolhido: modo || 'Silente' };
            }
            return { ok: true, confirmado: false, cancelado: true };
        }
        async _carregarContextosDeclarados() {
            const [rPac, rSt] = await Promise.all([
                this.#enviarSw({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }).catch(() => null),
                this.storageGet(['jusgovAutomateContextosUsuario', 'jusgovAutomateContextosExcluidos', 'jusgovAutomateContextosOcultos', 'jusgovAutomateObjetosUsuario', 'jusgovAutomateComandosUsuario', 'jusgovAutomateComandosOverrides', 'jusgovAutomateVariaveisUsuario'], 'local').catch(() => null)
            ]);
            const dados = (rSt && rSt.dados) || {};
            const excl = new Set([].concat(dados.jusgovAutomateContextosExcluidos || [], dados.jusgovAutomateContextosOcultos || []));
            const mapa = new Map();
            const ParserMd = root && root.JusGovAutomateParserMd;
            if (typeof ParserMd === 'function' && rPac && Array.isArray(rPac.itens)) {
                const pMd = new ParserMd();
                rPac.itens.filter((it) => it && it.tipo === 'md' && it.texto).forEach((it) => {
                    try {
                        const c = pMd.compilarMarkdownParaDados(it.texto);
                        if (c && Array.isArray(c.contextos)) c.contextos.forEach((cx) => { if (cx && cx.id && !excl.has(cx.id)) mapa.set(cx.id, Object.assign({}, cx, { _diagnosticoParser: c.diagnosticoParser || { erros: [], avisos: [] } })); });
                    } catch (_) { }
                });
            }
            if (Array.isArray(dados.jusgovAutomateContextosUsuario)) {
                dados.jusgovAutomateContextosUsuario.forEach((cu) => { if (cu && cu.id && !excl.has(cu.id)) mapa.set(cu.id, Object.assign({}, mapa.get(cu.id) || {}, cu)); });
            }
            const ctxs = Array.from(mapa.values());
            /* Aplica overlays do Studio nos contextos base ANTES de expandir Layers (propaga edicoes compartilhadas e preserva isolamento de visibilidade por Layer) */
            if (root && root.JusGovPonteWitContexto && typeof root.JusGovPonteWitContexto.aplicarOverlaysUsuario === 'function') { try { root.JusGovPonteWitContexto.aplicarOverlaysUsuario(ctxs, dados); } catch (_) { } }
            const ctxsExp = (root && root.JusGovAutomateContextos && typeof root.JusGovAutomateContextos.expandirSubAutomacoesParaExecucao === 'function')
                ? root.JusGovAutomateContextos.expandirSubAutomacoesParaExecucao(ctxs)
                : ctxs;
            return ctxsExp;
        }
        async _montarEstadoPainelLateral(msg = {}) {
            const ctxs = await this._carregarContextosDeclarados().catch(() => []);
            const tabNum = Number(msg.tabAlvoId || msg.tabId || 0);
            const compat = this._filtrarContextosElegiveis(ctxs, msg.url || '');
            const contextosDisponiveis = this._resumirContextosParaUi(compat, tabNum, msg.url || '');
            const sessoes = this.listarSessoes();
            const sessoesAba = sessoes.filter((x) => !tabNum || Number(x.tabAlvoId) === tabNum || x.escopoExecucao === 'global_browser');
            const rawReq = String(msg.contextoId || '').trim();
            const reqCtxId = (rawReq && !/^(?:debug_sidepanel|offscreen_padrao|padrao)$/i.test(rawReq)) ? rawReq : '';
            let ctxAlvo = null, s = null;
            if (reqCtxId) {
                ctxAlvo = compat.find((c) => c && c.id === reqCtxId) || ctxs.find((c) => c && c.id === reqCtxId) || null;
                s = this._resolverSessaoAlvo({ contextoId: reqCtxId, tabId: tabNum });
            } else if (sessoesAba.length > 0) {
                const sPref = sessoesAba.find((x) => x.debugMode) || sessoesAba[0];
                s = this.obterSessao(sPref.sessaoId);
                ctxAlvo = compat.find((c) => c && c.id === sPref.contextoId) || (s && s.ctx) || null;
            } else if (compat.length === 1) {
                ctxAlvo = compat[0];
            } else if (compat.length > 1) {
                const diagM = this._avaliarCamadasContexto(null, compat, null);
                return { ok: true, contextoId: '', contextoAtivoId: '', contextoNome: '', contextosDisponiveis, multiplosContextos: true, contextoIndefinido: true, ativo: false, executando: false, pausado: false, debugAtivo: false, debugPausado: false, status: 'Selecione o contexto acima', substatus: 'Há múltiplos contextos compatíveis nesta guia. Escolha qual executar.', errosParser: diagM.errosParser, avisosParser: diagM.avisosParser, ultimoErro: '', resumoCamadasTitulo: diagM.resumoTitulo, camadas: diagM.camadas, rotinasDisponiveis: [], subtelasOrd: [], logs: [], variaveis: {}, variaveisPorEscopo: { constantes: {}, globais: {}, contexto: {}, locais: {} }, variaveisModificadasExecucao: [], sessoes, sessoesAba };
            } else {
                const diagV = this._avaliarCamadasContexto(null, [], null);
                return { ok: false, semContexto: true, contextosDisponiveis: [], multiplosContextos: false, contextoIndefinido: false, errosParser: [], avisosParser: [], ultimoErro: '', resumoCamadasTitulo: diagV.resumoTitulo, camadas: diagV.camadas, sessoes, sessoesAba };
            }
            const ctxId = (ctxAlvo && ctxAlvo.id) || (s && s.contextoId) || '';
            const ctxNome = (ctxAlvo && (ctxAlvo.nome || ctxAlvo.id)) || (s && s.contextoNome) || ctxId;
            const resumoCtx = contextosDisponiveis.find((x) => x && x.id === ctxId) || null;
            const vars = (s && s.varsEstado) ? Object.assign({}, s.varsEstado) : Object.assign({}, (ctxAlvo && ctxAlvo.variaveisPadrao) || {});
            const init = (s && s.variaveisIniciais) ? s.variaveisIniciais : {};
            const mod = Object.keys(vars).filter((k) => vars[k] !== init[k]);
            const cst = this._extrairConstantesContexto(ctxAlvo, null);
            const cmdsC = (ctxAlvo && Array.isArray(ctxAlvo.comandosInternos)) ? ctxAlvo.comandosInternos : [];
            const rotinasDisponiveis = cmdsC.filter((c) => c && c.id && c.ativo !== false && !c.desabilitado).sort((a, b) => (b.tipoRotina === 'primaria' ? 1 : 0) - (a.tipoRotina === 'primaria' ? 1 : 0)).map((c) => ({ id: c.id, nome: c.nomePad || c.nome || c.id, primaria: c.tipoRotina === 'primaria' }));
            const subtelasOrd = (ctxAlvo && Array.isArray(ctxAlvo.subtelas)) ? ctxAlvo.subtelas.filter((st) => st && !st.desabilitado).map((st) => ({ id: st.id || '', nome: st.nome || st.id || '', tipoTag: String(st.tipo || st.tipoContainer || 'janela').toLowerCase() === 'iframe' ? 'iframe' : 'janela', rotasStr: Array.isArray(st.rotas) ? st.rotas.join(', ') : '', nivel: st.paiSubtelaId ? 1 : 0, primarias: cmdsC.filter((c) => c && c.tipoRotina === 'primaria' && c.ativo !== false && !c.desabilitado && String(c.subtelaId || '') === String(st.id || '')).map((c) => ({ id: c.id, nome: c.nomePad || c.nome || c.id })) })) : [];
            const exec = Boolean(s && s.status === 'executando'), paus = Boolean(s && s.pausada), dbg = Boolean(s && s.debugMode);
            const diagCam = this._avaliarCamadasContexto(ctxAlvo, compat, s);
            return { ok: true, ativo: Boolean(s), executando: exec || paus, pausado: paus, debugAtivo: dbg, debugPausado: dbg && paus, contextoId: ctxId, contextoAtivoId: ctxId, contextoNome: ctxNome, contextosDisponiveis, multiplosContextos: compat.length > 1, contextoIndefinido: false, modo: (s && s.modo) || (resumoCtx && resumoCtx.modoPadrao) || 'Silente', modoPadrao: (resumoCtx && resumoCtx.modoPadrao) || 'Perguntar', temTelaConfiguracao: Boolean(resumoCtx && resumoCtx.temTelaConfiguracao), configuradoNaSessao: this.#contextosConfigurados.has(ctxId), status: (s && s.statusTexto) || (paus ? 'Pausado' : (exec ? (dbg ? 'Depurando' : 'Em execução') : 'Pronto')), substatus: s ? `${ctxNome} · ${s.rotinaNome || 'main'}()` : 'Pronto para iniciar', inicioTs: (s && s.iniciadaEm) || 0, ciclos: (s && s.ciclos) || 0, errosParser: diagCam.errosParser, avisosParser: diagCam.avisosParser, ultimoErro: diagCam.ultimoErro, resumoCamadasTitulo: diagCam.resumoTitulo, camadas: diagCam.camadas, sessoes, sessoesAba, rotinasAtivas: sessoes.map((x) => ({ nome: x.contextoNome || x.contextoId, status: x.status })), rotinasDisponiveis, subtelasOrd, logs: (s && s.logs) || [], variaveis: vars, variaveisPorEscopo: { constantes: cst, globais: {}, contexto: vars, locais: {} }, variaveisModificadasExecucao: mod };
        }
        /* Avalia estado real das Camadas da Linguagem (0..6 + Execucao & Debug) para Ministatus e Side Panel */
        _avaliarCamadasContexto(ctxAlvo, compat = [], s = null) {
            const alvos = ctxAlvo ? [ctxAlvo] : (Array.isArray(compat) ? compat.filter(Boolean) : []);
            if (alvos.length === 0) {
                return {
                    errosParser: [], avisosParser: [], ultimoErro: '', resumoTitulo: 'Sem contexto',
                    camadas: {
                        execucaoDebug: '⚪ Sem contexto ativo', c0Spec: '⚪ Sem contexto ativo',
                        c1LexSint: '⚪ Sem contexto ativo na aba', c2SemIr: '⚪ Sem contexto ativo na aba',
                        c3Contratos: '⚪ Sem contexto ativo', c4Execucao: '⚪ Sem contexto ativo na aba',
                        c5ReativoPipes: '⚪ Sem contexto ativo na aba', c6Interface: '✅ Passivo (sem contexto na aba)'
                    }
                };
            }
            const errosParser = [], avisosParser = [];
            let totTelas = 0, totObjs = 0, totRots = 0, totRotsProntas = 0, totVincs = 0, totEvs = 0;
            alvos.forEach((cx) => {
                const dp = cx && cx._diagnosticoParser;
                if (dp && Array.isArray(dp.erros)) dp.erros.forEach((e) => errosParser.push(e));
                if (dp && Array.isArray(dp.avisos)) dp.avisos.forEach((a) => avisosParser.push(a));
                totTelas += Array.isArray(cx.subtelas) ? cx.subtelas.filter((st) => st && !st.desabilitado).length : 0;
                totObjs += (cx.repositorioObjetos && typeof cx.repositorioObjetos === 'object') ? Object.keys(cx.repositorioObjetos).length : 0;
                const cmds = Array.isArray(cx.comandosInternos) ? cx.comandosInternos.filter((c) => c && c.ativo !== false && !c.desabilitado) : [];
                totRots += cmds.length;
                totRotsProntas += cmds.filter((c) => Boolean(c.codigoFonteMarca || c.unidadeIrAst || c.ast || (Array.isArray(c.passos) && c.passos.length > 0))).length;
                totVincs += Array.isArray(cx.variaveisVinculadasDom) ? cx.variaveisVinculadasDom.filter((b) => b && !b.desabilitado).length : 0;
                totEvs += Array.isArray(cx.eventos) ? cx.eventos.length : 0;
            });
            const temWit = Boolean(root && (typeof root.JusGovPonteWitContexto === 'function' || typeof root.JusGovMarcaPonteWitWebIdl === 'function'));
            const temReat = Boolean(root && (typeof root.JusGovMarcaSignalsReativos === 'function' || typeof root.JusGovMarcaPipeEngine === 'function'));
            const ultimoErro = String((s && s.erro) || '').trim();
            const resumoTitulo = ctxAlvo
                ? String(ctxAlvo.id || ctxAlvo.nome || 'Contexto')
                : `${alvos.length} contextos (${alvos.map((x) => x.id).slice(0, 2).join(', ')}${alvos.length > 2 ? '...' : ''})`;
            const execucaoDebug = s
                ? (s.pausada ? '🟡 Pausado' : (s.debugMode ? '🟣 Depurando' : '🟢 Executando'))
                : (alvos.length > 1 ? `🟢 Pronto (${alvos.length} compatíveis)` : '🟢 Pronto');
            const c0Spec = (totTelas > 0 || totObjs > 0 || totRots > 0)
                ? `✅ Válida (${totTelas} telas, ${totObjs} objs)` : '⚠️ Estrutura vazia';
            const c1LexSint = errosParser.length > 0
                ? `❌ ${errosParser.length} erro(s), ${avisosParser.length} aviso(s)`
                : (avisosParser.length > 0 ? `⚠️ ${avisosParser.length} aviso(s)` : '✅ Passou (0 erros)');
            const c2SemIr = errosParser.length > 0
                ? `❌ ${errosParser.length} erro(s) na compilação`
                : `✅ Pronta (${totRotsProntas}/${totRots} rotinas)`;
            const c3Contratos = `${temWit ? '✅ Alinhados' : '⚠️ WIT ausente'} (${totTelas} rotas)`;
            const c4Execucao = ultimoErro
                ? `❌ ${ultimoErro.slice(0, 48)}`
                : (s ? `🟢 ${s.rotinaNome || 'main'}() · ${Number(s.ciclos || 0)} ciclos` : '✅ Pronto (0 falhas)');
            const c5ReativoPipes = temReat
                ? `✅ Ativo (${totVincs} vínculos, ${totEvs} eventos)` : '⚠️ Motor reativo indisponível';
            const c6Interface = `✅ Sincronizada (${alvos.length} contexto(s))`;
            return { errosParser, avisosParser, ultimoErro, resumoTitulo, camadas: { execucaoDebug, c0Spec, c1LexSint, c2SemIr, c3Contratos, c4Execucao, c5ReativoPipes, c6Interface } };
        }

        async _montarPainelPagina(msg = {}) {
            const ctxs = await this._carregarContextosDeclarados();
            const elegiveis = this._filtrarContextosElegiveis(ctxs, msg.url || '');
            const out = this._resumirContextosParaUi(elegiveis, Number(msg.tabAlvoId || msg.tabId || 0), msg.url || '');
            return { ok: true, contextos: out, executandoAlgum: out.some((c) => c.ativo), pausadoAlgum: out.some((c) => c.pausado) };
        }
        async _executarPlayContexto(msg = {}) {
            const ctxs = await this._carregarContextosDeclarados();
            const resCtx = this._resolverContextoAlvoParaExecucao(ctxs, msg);
            if (!resCtx.ok) return resCtx;
            const ctx = resCtx.ctx;
            const rtP = (root && root.JusGovPonteWitContexto && typeof root.JusGovPonteWitContexto.filtrarContextoRuntime === 'function') ? root.JusGovPonteWitContexto.filtrarContextoRuntime(ctx) : { varsEstado: ctx.variaveisPadrao || {}, constantesAtivas: ctx.constantesContexto || {}, varsFuncaoAtivas: ctx.variaveisFuncao || [], dialogoInicialId: '', dialogoInicialDef: null };
            const rSalvo = await this.storageGet(['jusgovAutomateParametrosContexto'], 'local').catch(() => null);
            const mapaSalvo = (rSalvo && rSalvo.dados && rSalvo.dados.jusgovAutomateParametrosContexto && typeof rSalvo.dados.jusgovAutomateParametrosContexto === 'object') ? rSalvo.dados.jusgovAutomateParametrosContexto : {};
            const varsBase = Object.assign({}, rtP.varsEstado, (mapaSalvo[ctx.id] && typeof mapaSalvo[ctx.id] === 'object') ? mapaSalvo[ctx.id] : {});
            const modoPad = String((ctx.parametrosInicializacao && ctx.parametrosInicializacao.modoPadrao) || ctx.modoPadrao || 'Perguntar').trim();
            let varsDlg = {}, modoEscolhido = modoPad === 'Perguntar' ? 'Silente' : modoPad;
            const deveAbrirDlg = Boolean(rtP.dialogoInicialDef && msg.tabAlvoId && msg.pularDialogo !== true && (msg.forcarDialogo === true || modoPad.toLowerCase() === 'perguntar' || !this.#contextosConfigurados.has(ctx.id)));
            if (deveAbrirDlg) {
                const rDlg = await this._executarDialogoInicialEncadeado(ctx, varsBase, msg.tabAlvoId);
                if (!rDlg.ok) return { ok: false, erro: rDlg.erro, contextoId: ctx.id };
                if (rDlg.confirmado === false) return { ok: true, cancelado: true, contextoId: ctx.id };
                varsDlg = rDlg.valores || {};
                if (rDlg.modoEscolhido) modoEscolhido = rDlg.modoEscolhido;
                this.#contextosConfigurados.add(ctx.id);
                mapaSalvo[ctx.id] = Object.assign({}, mapaSalvo[ctx.id] || {}, varsDlg);
                await this.storageSet({ jusgovAutomateParametrosContexto: mapaSalvo }, 'local').catch(() => { });
            }
            const cmds = (Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : []).filter((c) => c && c.ativo !== false && !c.desabilitado);
            /* Prioriza o metodo Main explicito da Layer (Sub-Automacao) selecionada */
            const mainLayerId = String(ctx._subAutomacaoMain || '').trim();
            const cmd0 = (mainLayerId && cmds.find((c) => String(c.id || '') === mainLayerId))
                || cmds.find((c) => /^(main|principal|executar|inicio)$/i.test(String(c.id || c.nome || '')))
                || cmds.find((c) => c.codigoFonteMarca || c.unidadeIrAst || c.ast)
                || cmds[0] || null;
            /* Concorrencia entre Layers apenas se AMBOS permitirem explicitamente (padrao = false: encerra o anterior na mesma guia) */
            const tabPlayNum = Number(msg.tabAlvoId || msg.tabId || 0);
            const novoPermiteConc = Boolean(ctx.permitirConcorrencia === true);
            if (tabPlayNum > 0) {
                this.#sessoes.forEach((sOut) => {
                    if (!sOut || Number(sOut.tabAlvoId) !== tabPlayNum || sOut.contextoId === ctx.id) return;
                    const outPermiteConc = Boolean(sOut.ctx && sOut.ctx.permitirConcorrencia === true);
                    if (!(novoPermiteConc && outPermiteConc)) {
                        this.pararSessao(sOut.sessaoId, 'troca_sub_automacao');
                    }
                });
            }
            if (!cmd0) return { ok: true, contextoId: ctx.id, semRotina: true };
            const execCont = msg.execucaoContinua !== undefined ? Boolean(msg.execucaoContinua) : (ctx.cicloMain !== 'unica_vez');
            return await this.iniciarSessaoAst(Object.assign({}, msg, { contextoId: ctx.id, contexto: ctx, rotinaId: cmd0.id || '', rotinaNome: cmd0.nome || cmd0.id || 'main', codigoFonte: cmd0.codigoFonteMarca || '', unidadeIrAst: cmd0.unidadeIrAst || cmd0.ast || null, debugMode: false, execucaoContinua: execCont, modo: modoEscolhido, escopoExecucao: msg.escopoExecucao || ctx.escopoExecucao || 'guia_mestre', variaveisIniciais: Object.assign({}, varsBase, varsDlg, msg.variaveisIniciais || {}), constantes: rtP.constantesAtivas, variaveisFuncao: rtP.varsFuncaoAtivas }));
        }
        /* Executa uma rotina marcada como Externa em paralelo (estilo BRANCH de PARALLEL), compartilhando estado vivo com o contexto pai */
        async _executarRotinaExternaParalela(msg = {}) {
            const tabNum = Number(msg.tabAlvoId || msg.tabId || 0);
            const ctxIdReq = String(msg.contextoId || '').trim();
            const rotinaIdReq = String(msg.rotinaId || '').trim();
            if (!rotinaIdReq) return { ok: false, erro: 'rotinaId_ausente' };
            const todasSes = Array.from(this.#sessoes.values());
            const sPrinc = todasSes.find((s) => !s.ehRotinaExterna && (!ctxIdReq || s.contextoId === ctxIdReq) && (!tabNum || Number(s.tabAlvoId) === tabNum))
                || todasSes.find((s) => !s.ehRotinaExterna && (!ctxIdReq || s.contextoId === ctxIdReq))
                || null;
            let ctx = (sPrinc && sPrinc.ctx) || null;
            if (!ctx) {
                const decls = await this._carregarContextosDeclarados().catch(() => []);
                const resC = this._resolverContextoAlvoParaExecucao(decls, msg);
                if (!resC.ok) return resC;
                ctx = resC.ctx;
            }
            const cmds = Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : [];
            const cmd = cmds.find((cm) => cm && String(cm.id || '').toLowerCase() === rotinaIdReq.toLowerCase());
            if (!cmd || cmd.ativo === false || cmd.desabilitado) return { ok: false, erro: 'rotina_externa_indisponivel', rotinaId: rotinaIdReq };
            return await this.iniciarSessaoAst(Object.assign({}, msg, {
                contextoId: ctx.id,
                contexto: ctx,
                tabAlvoId: tabNum || (sPrinc && sPrinc.tabAlvoId) || 0,
                rotinaId: cmd.id,
                rotinaNome: cmd.nome || cmd.id,
                codigoFonte: cmd.codigoFonteMarca || '',
                unidadeIrAst: cmd.unidadeIrAst || cmd.ast || null,
                variaveisLocais: (cmd.variaveisLocais || []).filter((vl) => vl && !vl.desabilitado),
                chaveConcorrencia: 'ext:' + ctx.id + ':' + (tabNum || 0) + ':' + cmd.id,
                politica: 'paralelo',
                maxParalelo: 4,
                ehRotinaExterna: true,
                debugMode: false,
                execucaoContinua: false,
                modo: 'Paralelo',
                variaveisCompartilhadasRef: (sPrinc && sPrinc.varsEstado) ? sPrinc.varsEstado : null,
                signalPai: (sPrinc && sPrinc.ac) ? sPrinc.ac.signal : null
            }));
        }
        /* Despacha automaticamente rotinas vinculadas a eventos de objeto (ex.: abrir submenu de etiquetas) em paralelo */
        async _despacharEventoDeclarativoSessoes(eventoId, msg = {}) {
            const evIdLow = String(eventoId || '').trim().toLowerCase();
            if (!evIdLow) return 0;
            const tabMsg = Number(msg.tabId || msg.tabAlvoId || 0);
            const pl = (msg.payload && typeof msg.payload === 'object') ? msg.payload : {};
            let disparados = 0;
            const sessoes = Array.from(this.#sessoes.values());
            for (let i = 0; i < sessoes.length; i++) {
                const s = sessoes[i];
                if (!s || s.ehRotinaExterna || s.status !== 'executando' || s.pausada) continue;
                if (tabMsg > 0 && Number(s.tabAlvoId) > 0 && Number(s.tabAlvoId) !== tabMsg) continue;
                const evs = (s.ctx && Array.isArray(s.ctx.eventos)) ? s.ctx.eventos : [];
                const ev = evs.find((x) => x && x.ativo !== false && String(x.id || '').trim().toLowerCase() === evIdLow);
                if (!ev) continue;
                const chaveRef = String(ev.executarUmaVezPor || '').trim().replace(/^\$__?/, '');
                if (chaveRef) {
                    const valChave = String((s.varsEstado && s.varsEstado[chaveRef] !== undefined) ? s.varsEstado[chaveRef] : (pl.valor !== undefined ? pl.valor : '')).trim();
                    if (!s._eventosDisparadosChave) s._eventosDisparadosChave = new Set();
                    const keyDedup = `${ev.id}::${valChave}`;
                    if (valChave && s._eventosDisparadosChave.has(keyDedup)) continue;
                    if (valChave) s._eventosDisparadosChave.add(keyDedup);
                }
                const cmds = Array.isArray(ev.comandos) ? ev.comandos : String(ev.comandos || '').split(',').map((z) => z.trim()).filter(Boolean);
                for (let j = 0; j < cmds.length; j++) {
                    const cmdId = String(cmds[j] || '').trim();
                    if (!cmdId) continue;
                    this._executarRotinaExternaParalela({
                        contextoId: s.contextoId,
                        rotinaId: cmdId,
                        tabId: tabMsg || Number(s.tabAlvoId || 0),
                        tabAlvoId: tabMsg || Number(s.tabAlvoId || 0)
                    }).catch(() => { });
                    disparados++;
                }
            }
            return disparados;
        }
        async _abrirDialogoCfgCoordenador(msg = {}) {
            const ctxs = await this._carregarContextosDeclarados();
            const resCtx = this._resolverContextoAlvoParaExecucao(ctxs, msg);
            if (!resCtx.ok) return resCtx;
            const ctx = resCtx.ctx, tabNum = Number(msg.tabAlvoId || msg.tabId || 0);
            const rtC = (root && root.JusGovPonteWitContexto && typeof root.JusGovPonteWitContexto.filtrarContextoRuntime === 'function') ? root.JusGovPonteWitContexto.filtrarContextoRuntime(ctx) : null;
            if (!rtC || !rtC.dialogoInicialDef) return { ok: false, erro: 'tela_cfg_indisponivel', contextoId: ctx.id };
            const rSalvo = await this.storageGet(['jusgovAutomateParametrosContexto'], 'local').catch(() => null);
            const mapaSalvo = (rSalvo && rSalvo.dados && rSalvo.dados.jusgovAutomateParametrosContexto && typeof rSalvo.dados.jusgovAutomateParametrosContexto === 'object') ? rSalvo.dados.jusgovAutomateParametrosContexto : {};
            const sAtv = this._resolverSessaoAlvo({ contextoId: ctx.id, tabId: tabNum });
            const varsBase = Object.assign({}, rtC.varsEstado, mapaSalvo[ctx.id] || {}, (sAtv && sAtv.varsEstado) || {});
            const rDlg = await this._executarDialogoInicialEncadeado(ctx, varsBase, tabNum);
            if (!rDlg.ok) return rDlg;
            if (rDlg.confirmado) {
                this.#contextosConfigurados.add(ctx.id);
                mapaSalvo[ctx.id] = Object.assign({}, mapaSalvo[ctx.id] || {}, rDlg.valores || {});
                await this.storageSet({ jusgovAutomateParametrosContexto: mapaSalvo }, 'local').catch(() => { });
                if (sAtv && sAtv.varsEstado && rDlg.valores) Object.assign(sAtv.varsEstado, rDlg.valores);
            }
            return rDlg;
        }
        async _testarPassoOnline(msg = {}) {
            const t0 = Date.now();
            try {
                const res = await this.iniciarSessaoAst({ contextoId: msg.contextoId || 'teste_online', tabAlvoId: msg.tabAlvoId || msg.tabId || 0, codigoFonte: String(msg.codigo || msg.codigoFonte || ''), unidadeIrAst: msg.unidadeIrAst || null, politica: 'paralelo', maxTempoMs: 10000 });
                return { ok: Boolean(res && res.ok !== false), resultado: res, duracaoMs: Date.now() - t0 };
            } catch (e) { return { ok: false, erro: String((e && e.message) || e), duracaoMs: Date.now() - t0 }; }
        }
        async _tratarComandoDebug(msg = {}) {
            const cmd = String(msg.comando || '').toLowerCase();
            if (cmd === 'run_ast') return await this.iniciarSessaoAst(Object.assign({ debugMode: true }, msg));
            if (cmd === 'obter_codigo_rotina') {
                const sRot = this._resolverSessaoAlvo(msg);
                const decls = await this._carregarContextosDeclarados().catch(() => []);
                let ctxR = (sRot && sRot.ctx && (!msg.contextoId || sRot.contextoId === msg.contextoId)) ? sRot.ctx : null;
                if (!ctxR) { const rC = this._resolverContextoAlvoParaExecucao(decls, msg); if (rC.ok) ctxR = rC.ctx; }
                const cmdsR = (ctxR && Array.isArray(ctxR.comandosInternos)) ? ctxR.comandosInternos.filter((c) => c && c.ativo !== false && !c.desabilitado) : [];
                const alvoR = String(msg.rotinaId || '').trim().toLowerCase();
                const cmdR = (alvoR && alvoR !== '__principal__') ? cmdsR.find((c) => String(c.id || '').toLowerCase() === alvoR || String(c.nome || '').toLowerCase() === alvoR) : (cmdsR.find((c) => /^(main|principal|executar|inicio)$/i.test(String(c.id || c.nome || ''))) || cmdsR[0]);
                const cod = cmdR ? String(cmdR.codigoFonteMarca || '') : ((sRot && sRot.codigoFonte) || '');
                const rId = cmdR ? String(cmdR.id || '') : ((sRot && sRot.rotinaId) || '');
                const rNm = cmdR ? String(cmdR.nome || cmdR.id || '') : ((sRot && sRot.rotinaNome) || '');
                return cod ? { ok: true, contextoId: (ctxR && ctxR.id) || '', contextoNome: (ctxR && (ctxR.nome || ctxR.id)) || '', rotinaId: rId, rotinaNome: rNm, codigoFonte: cod, rotina: rNm, codigo: cod } : { ok: false, erro: 'codigo_rotina_indisponivel' };
            }
            const s = this._resolverSessaoAlvo(msg);
            if (!s) return { ok: false, erro: 'sessao_nao_encontrada' };
            if (cmd === 'pause') return { ok: this.pausarSessao(s.sessaoId) };
            if (cmd === 'resume') return { ok: this.retomarSessao(s.sessaoId) };
            if (cmd === 'stop') return { ok: this.pararSessao(s.sessaoId, 'debug_stop') };
            if (cmd === 'hot_swap') {
                let novaAst = msg.unidadeIrAst || msg.ast || msg.novaAst || null;
                if (!novaAst && msg.codigoFonte && root && typeof root.JusGovMarcaParser === 'function' && typeof root.JusGovMarcaIrAstNormalizada === 'function') {
                    const pr = new root.JusGovMarcaParser().analisarCodigo(String(msg.codigoFonte), { arquivo: (s.rotinaNome || 'hotswap') + '.marca' });
                    if (pr && pr.erros && pr.erros.length > 0) return { ok: false, erro: pr.erros[0].mensagem };
                    novaAst = new root.JusGovMarcaIrAstNormalizada().construirUnidadeNormalizada(pr.ast, { arquivo: (s.rotinaNome || 'hotswap') + '.marca' });
                }
                if (typeof msg.codigoFonte === 'string' && msg.codigoFonte) s.codigoFonte = msg.codigoFonte;
                return (s.motor && typeof s.motor.hotSwapUnidade === 'function') ? s.motor.hotSwapUnidade(novaAst, { codigoFonte: msg.codigoFonte }) : { ok: false, erro: 'motor_sem_hotswap' };
            }
            if (s.motor && typeof s.motor.executarComandoDebug === 'function') return await s.motor.executarComandoDebug(cmd, msg);
            if (cmd === 'obter_codigo_rotina') return { ok: true, rotina: s.rotinaNome || '', codigo: s.codigoFonte || '' };
            return { ok: true, comando: cmd, sessaoId: s.sessaoId };
        }
        destruir() {
            this.pararTodas('destruir_scheduler');
            this.#pararLease();
            this.#debouncePorChave.forEach((d) => { try { clearTimeout(d.tm); d.res(false); } catch (_) { } }); this.#debouncePorChave.clear();
            this.#ouvintesSinais.forEach((l) => l.forEach((fn) => { try { fn(''); } catch (_) { } })); this.#ouvintesSinais.clear();
            this.#barreiras.forEach((b) => b.waiters.forEach((fn) => { try { fn(false); } catch (_) { } })); this.#barreiras.clear();
            this.#latches.forEach((l) => l.waiters.forEach((fn) => { try { fn(false); } catch (_) { } })); this.#latches.clear();
            this.#filasSync.forEach((q) => q.waiters.forEach((fn) => { try { fn(''); } catch (_) { } })); this.#filasSync.clear();
            this.#estados.forEach((s) => s.waiters.slice().forEach((w) => { try { w.resolve(false); } catch (_) { } })); this.#estados.clear();
            try { if (this.#canalEventos) this.#canalEventos.close(); } catch (_) { }
            try { if (this.#canalSync) this.#canalSync.close(); } catch (_) { }
            return super.destruir ? super.destruir() : true;
        }
    }
    return AutomateScheduler;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'automate_scheduler';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/automate-scheduler.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));