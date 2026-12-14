/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/interpretador-ast.js
- Hash: 11a61920b08dc05cb1874474786fe9c9
- Sign: d18811066e58eb87eb3d6f13974d0a7f318efea46530c2209e879cd274bacd6f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/interpretador-ast.js
 * - Classe Exportada: JusGovMarcaInterpretadorAst (self.JusGovMarcaInterpretadorAst)
 * - Responsabilidade: MODO 1 (Padrão) — Interpretador Assíncrono de AST Normalizada / IR Tipada
 *   em JavaScript puro CSP-safe (zero WebAssembly, zero eval), com suporte nativo a async/await
 *   (ideal para esperar elementos carregarem na página), pausar/retomar/depuração passo a passo
 *   (pausar(), retomar(), avancarUmPasso(), breakpoints por linha/nó), especialização de nós em
 *   runtime (Monomórfico -> Polimórfico -> Megamórfico), slots locais O(1), cota de Gas, Watchdog,
 *   lock FIFO reativo, Motor de Reatividade unificado (Imperativo + Power Fx `:=`) e Ponte WebIDL/WIT.
 * - Referências: ADR-054, ARQ-85, ROOT-22, ROOT-23, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const Cls = factory(root);
        root.JusGovMarcaInterpretadorAst = Cls;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    async function cederCicloCooperativo() {
        if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
            try { await scheduler.yield(); return; } catch (_) { }
        }
        await new Promise((r) => setTimeout(r, 0));
    }

    function snapshotCurto(val) {
        if (val === null || val === undefined || typeof val === 'boolean' || typeof val === 'number') return val;
        if (typeof val === 'string') return val.length > 80 ? val.slice(0, 77) + '...' : val;
        if (Array.isArray(val)) return `[Array(${val.length})]`;
        try { const s = JSON.stringify(val); return s.length > 80 ? s.slice(0, 77) + '...' : s; } catch (_) { return '[Object]'; }
    }

    function achatar(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^\$/, '');
        if (no.tipoNo === 'AcessoMembro') return `${achatar(no.objeto)}.${no.propriedade}`;
        return '';
    }

    const SINAL_RETORNO = Symbol('MARCA_RET');
    const SINAL_BREAK = Symbol('MARCA_BRK');
    const SINAL_CONTINUE = Symbol('MARCA_CONT');
    const SINAL_VOLTAR_PASSO = Symbol('MARCA_STEP_BACK');
    const SINAL_REPETIR_PASSO = Symbol('MARCA_REPEAT_STEP');
    const NOS_INSTRUCAO_DEBUG = Object.freeze(new Set([
        'DeclaracaoVar', 'Atribuicao', 'FormulaReativa', 'Se', 'Switch',
        'Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Loop', 'Tentar', 'Retentar',
        'ComTimeout', 'ComLock', 'Paralelo', 'Retorno', 'FluxoControle',
        'Chamada', 'ChamadaWit', 'CadeiaFallback', 'DeclaracaoFuncao', 'DeclaracaoClasse',
        'ImportacaoModulo', 'ExportacaoModulo', 'ExportacaoPadrao'
    ]));

    /* ADR-079 / ROOT-00: Allowlist estrita de APIs Web/DOM seguras (bloqueia eval, Function, chrome, WebAssembly) */
    const ALLOWLIST_APIS_WEB_SEGURAS = Object.freeze(new Set([
        'document', 'window', 'Math', 'JSON', 'Date', 'Number', 'String', 'Boolean',
        'Array', 'Object', 'Map', 'Set', 'Promise', 'RegExp', 'URL', 'URLSearchParams',
        'Intl', 'console', 'setTimeout', 'clearTimeout', 'parseInt', 'parseFloat',
        'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent',
        'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError',
        'EventTarget', 'CustomEvent', 'AbortController', 'DOMException',
        'performance', 'navigator', 'location', 'HTMLElement', 'Node'
    ]));

    const BLOCKLIST_GLOBAIS_PROIBIDOS = Object.freeze(new Set([
        'eval', 'Function', 'AsyncFunction', 'GeneratorFunction', 'AsyncGeneratorFunction',
        'chrome', 'browser', 'importScripts', 'WebAssembly'
    ]));

    const BLOCKLIST_PROPS_PERIGOSAS = Object.freeze(new Set([
        '__proto__', 'eval', 'Function', 'importScripts'
    ]));

    /* ADR-079: Escopo Léxico encadeado com proteção estrita de constantes (`const` -> TypeError) */
    class AmbienteLexico {
        constructor(pai = null) {
            this.pai = pai;
            this.vars = new Map();
            this.consts = new Set();
        }
        definir(nome, valor, ehConst = false) {
            this.vars.set(nome, valor);
            if (ehConst) this.consts.add(nome);
            else this.consts.delete(nome);
            return valor;
        }
        obter(nome) {
            let cur = this;
            while (cur) {
                if (cur.vars.has(nome)) return { encontrado: true, valor: cur.vars.get(nome) };
                cur = cur.pai;
            }
            return { encontrado: false, valor: undefined };
        }
        atribuir(nome, valor) {
            let cur = this;
            while (cur) {
                if (cur.vars.has(nome)) {
                    if (cur.consts.has(nome)) {
                        throw Object.assign(new TypeError(`Atribuição inválida à constante "${nome}".`), { codigo: 'AST_CONST_REASSIGN' });
                    }
                    cur.vars.set(nome, valor);
                    return true;
                }
                cur = cur.pai;
            }
            return false;
        }
        remover(nome) {
            let cur = this;
            while (cur) {
                if (cur.vars.has(nome)) {
                    cur.vars.delete(nome);
                    cur.consts.delete(nome);
                    return true;
                }
                cur = cur.pai;
            }
            return false;
        }
        estender() {
            return new AmbienteLexico(this);
        }
        exportarCadeia() {
            const out = {};
            const pilha = [];
            let cur = this;
            while (cur) { pilha.unshift(cur); cur = cur.pai; }
            pilha.forEach((sc) => {
                sc.vars.forEach((v, k) => {
                    if (!String(k).startsWith('__') && k !== 'this' && k !== 'super') out[k] = v;
                });
            });
            return out;
        }
        clonarMapaSuperficial(clonarFn) {
            const arr = [];
            let cur = this;
            while (cur) {
                const entries = [];
                cur.vars.forEach((v, k) => entries.push([k, clonarFn(v)]));
                arr.push({ env: cur, entries, consts: Array.from(cur.consts) });
                cur = cur.pai;
            }
            return arr;
        }
    }

    function gerarUuidLocalAleatorio() {
        const Std = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
        if (Std && typeof Std.gerarUuid === 'function') return Std.gerarUuid();
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        } catch (_) { }
        return 'loc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2) + '_' + Math.random().toString(36).slice(2);
    }

    /* ADR-085: Escopo Local Dinâmico Isolado por UUID (Call-Tree Scoped Locals).
     * Cada ativação de função/sub-rotina/ramo paralelo gera um `scopeUuid` único e mapeia cada
     * variável local para uma chave UUID ultrarrandômica em `heapUuid`. Sub-chamadas herdam
     * `paiDinamico` enxergando/mutando essas locais "como se globais fossem", enquanto processos
     * concorrentes com o mesmo nome (`x`, `y`, `i`) nunca se enxergam. Ao sair (`finally`),
     * `destruir()` remove 100% dos UUIDs deste frame do `heapUuid`. */
    class EscopoLocalDinamicoUuid {
        constructor(paiDinamico = null, heapUuid = new Map(), nomeFrame = 'root') {
            this.scopeUuid = gerarUuidLocalAleatorio();
            this.pai = paiDinamico;
            this.heapUuid = heapUuid;
            this.nomeFrame = String(nomeFrame || 'frame');
            this.mapaNomesParaUuid = new Map(); // nome -> uuidChaveInterna
            this.consts = new Set();
            this.destruido = false;
        }

        definir(nome, valor, ehConst = false) {
            if (this.destruido) return valor;
            let uuidKey = this.mapaNomesParaUuid.get(nome);
            if (!uuidKey) {
                uuidKey = `${this.scopeUuid}::${nome}::${gerarUuidLocalAleatorio()}`;
                this.mapaNomesParaUuid.set(nome, uuidKey);
            }
            this.heapUuid.set(uuidKey, valor);
            if (ehConst) this.consts.add(nome);
            else this.consts.delete(nome);
            return valor;
        }

        obter(nome) {
            let cur = this;
            while (cur) {
                if (!cur.destruido && cur.mapaNomesParaUuid.has(nome)) {
                    const uuidKey = cur.mapaNomesParaUuid.get(nome);
                    if (cur.heapUuid.has(uuidKey)) {
                        return { encontrado: true, valor: cur.heapUuid.get(uuidKey), uuidKey, frame: cur };
                    }
                }
                cur = cur.pai;
            }
            return { encontrado: false, valor: undefined, uuidKey: '', frame: null };
        }

        atribuir(nome, valor) {
            let cur = this;
            while (cur) {
                if (!cur.destruido && cur.mapaNomesParaUuid.has(nome)) {
                    if (cur.consts.has(nome)) {
                        throw Object.assign(new TypeError(`Atribuição inválida à constante local "${nome}".`), { codigo: 'AST_CONST_REASSIGN' });
                    }
                    const uuidKey = cur.mapaNomesParaUuid.get(nome);
                    cur.heapUuid.set(uuidKey, valor);
                    return true;
                }
                cur = cur.pai;
            }
            return false;
        }

        destruirVariavel(nome) {
            let cur = this;
            while (cur) {
                if (!cur.destruido && cur.mapaNomesParaUuid.has(nome)) {
                    const uuidKey = cur.mapaNomesParaUuid.get(nome);
                    cur.heapUuid.delete(uuidKey);
                    cur.mapaNomesParaUuid.delete(nome);
                    cur.consts.delete(nome);
                    return true;
                }
                cur = cur.pai;
            }
            return false;
        }

        destruir() {
            if (this.destruido) return 0;
            let removidas = 0;
            this.mapaNomesParaUuid.forEach((uuidKey) => {
                if (this.heapUuid.delete(uuidKey)) removidas++;
            });
            this.mapaNomesParaUuid.clear();
            this.consts.clear();
            this.destruido = true;
            return removidas;
        }

        exportarCadeia() {
            const out = {};
            const pilha = [];
            let cur = this;
            while (cur) { pilha.unshift(cur); cur = cur.pai; }
            pilha.forEach((sc) => {
                if (sc.destruido) return;
                sc.mapaNomesParaUuid.forEach((uuidKey, nome) => {
                    if (!String(nome).startsWith('__') && sc.heapUuid.has(uuidKey)) {
                        out[nome] = sc.heapUuid.get(uuidKey);
                    }
                });
            });
            return out;
        }
    }

    class JusGovMarcaInterpretadorAst {
        static get NULL_OBJECT() {
            return Object.freeze({
                modoExecucao: 'modo1_interpretador_ast',
                pausar: () => false,
                retomar: () => false,
                avancarUmPasso: () => false,
                executarUnidade: async () => ({ ok: false, erro: 'Interpretador AST indisponível.' })
            });
        }

        constructor(opcoes = {}) {
            this.modoExecucao = String(opcoes.modoExecucao || 'modo1_interpretado');
            this._hotThreshold = Math.max(1, Number(opcoes.hotThreshold || 5));
            this._transpilador = opcoes.transpilador || ((root && typeof root.JusGovMarcaTranspiladorJs === 'function') ? new root.JusGovMarcaTranspiladorJs({ ponteWit: this._ponteWit }) : null);
            this._ponteWit = opcoes.ponteWit || null;
            this._ffi = opcoes.ffi || (this._ponteWit && this._ponteWit._ffi) || null;
            this._tipos = opcoes.tipos || (root && root.JusGovMarcaTipos) || null;
            this._limiteNos = Number(opcoes.limitePassosSeguranca || 25000);
            this._yieldACada = Number(opcoes.yieldACadaPassos || 80);
            this._breakpoints = new Set();
            this._breakpointsNo = new Set();
            this._pausado = false;
            this._modoDepuracao = Boolean(opcoes.debugMode);
            this._acaoPasso = 'into'; // 'run' | 'into' | 'over' | 'out' | 'back' | 'repeat'
            this._profAlvoPasso = -1;
            this._profundidadeAtual = 0;
            this._passoDelayMs = Math.max(0, Math.min(15000, Number(opcoes.passoDelayMs || 0) || 0));
            this._passoUnicoPendente = false;
            this._abortadoManual = false;
            this._resolvedoresPausa = [];
            this._locksAtivos = new Set();
            this._filasLock = new Map();
            this._moduleLoader = typeof opcoes.moduleLoader === 'function' ? opcoes.moduleLoader : null;
            this._moduleCache = (opcoes.moduleCache instanceof Map) ? opcoes.moduleCache : new Map();
            this._bus = opcoes.bus || null;
            this._avaliadorFrameAtivo = null;
            this._callStackAtivo = [];
            if (this._bus && typeof this._bus.handle === 'function') {
                this._vincularProtocoloBus(this._bus);
            }
            this._perfilPgo = { hotSpots: {}, especializacoes: { monomorficos: 0, polimorficos: 0, megamorficos: 0 }, totalExecucoes: 0 };
        }

        /* ADR-081: Protocolo Unificado (StudioMessageBus) + Console Watch/REPL (`Debugger.evaluate`) + Serialização Segura */
        _vincularProtocoloBus(bus) {
            if (!bus || typeof bus.handle !== 'function') return;
            bus.handle('Execution.stop', () => this.abortar());
            bus.handle('Debugger.resume', () => { const ok = this.retomar(); bus.emit('Debugger.resumed', {}); return { ok }; });
            bus.handle('Debugger.pause', () => ({ ok: this.pausar() }));
            bus.handle('Debugger.stepInto', () => ({ ok: this.avancarEntrando() }));
            bus.handle('Debugger.stepOver', () => ({ ok: this.avancarLinhaInteira() }));
            bus.handle('Debugger.stepOut', () => ({ ok: this.sairDaFuncao() }));
            bus.handle('Debugger.stepBack', () => ({ ok: this.voltarUmPasso() }));
            bus.handle('Debugger.repeat', () => ({ ok: this.repetirInstrucao() }));
            bus.handle('Debugger.setBreakpoints', (p) => {
                const atualizados = this.definirBreakpoints((p && p.lines) || []);
                if (typeof bus.emit === 'function') {
                    bus.emit('Debugger.breakpointsChanged', {
                        file: String((p && p.file) || ''),
                        lines: atualizados,
                        origin: String((p && p.origin) || 'motor')
                    });
                }
                return { ok: true, breakpoints: atualizados };
            });
            bus.handle('Debugger.evaluate', async (p) => await this.avaliarExpressaoNoFrame(p && p.expr, p && p.frameId));
        }

        static serializarValorSeguroScope(v) {
            if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'number') return v;
            if (typeof v === 'string') return v.length > 260 ? v.slice(0, 257) + '...' : v;
            if (typeof v === 'function') return `[Function ${v.name || 'anonima'}]`;
            if (typeof Element !== 'undefined' && v instanceof Element) {
                return `<${v.tagName.toLowerCase()}${v.id ? '#' + v.id : ''}>`;
            }
            try { return JSON.parse(JSON.stringify(v)); } catch (_) { return String(v); }
        }

        obterCallStackSerializada() {
            return (this._callStackAtivo || []).map((f) => ({
                frameId: f.frameId,
                name: f.name || f.rotina || 'main',
                file: f.file || 'script',
                line: f.line || f.linha || 0,
                durationMs: Math.max(0, Date.now() - Number(f.inicioMs || Date.now())),
                locals: f.env && typeof f.env.exportarCadeia === 'function'
                    ? Object.fromEntries(Object.entries(f.env.exportarCadeia()).map(([k, v]) => [k, JusGovMarcaInterpretadorAst.serializarValorSeguroScope(v)]))
                    : {}
            })).reverse();
        }

        async avaliarExpressaoNoFrame(exprStr, frameId = 0) {
            const s = String(exprStr || '').trim();
            if (!s) return { ok: false, erro: 'Expressão vazia.' };
            if (typeof this._avaliadorFrameAtivo !== 'function') {
                return { ok: false, erro: 'Nenhuma sessão de depuração ativa para avaliar expressão.' };
            }
            return await this._avaliadorFrameAtivo(s, Number(frameId || 0));
        }

        /* ADR-079: Alias ergonômico compatível com AsyncASTInterpreter (aceita ESTree, AST curta ou IR Marca) */
        async run(programNode, globals = {}, opcoesExtra = {}) {
            const res = await this.executarUnidade(programNode, Object.assign({}, opcoesExtra || {}, {
                variaveisGlobais: Object.assign({}, (opcoesExtra && opcoesExtra.variaveisGlobais) || {}, globals || {})
            }));
            if (!res.ok) {
                const e = new Error(res.erro || 'Erro na execução AST');
                e.codigo = res.codigoErro || 'AST_ERRO';
                throw e;
            }
            return res.resultado;
        }

        /* ADR-066: Controles Completos de Depuração Interativa (Pause / Resume / Step Into / Step Over / Step Out / Step Back / Repeat) */
        _despacharDecisaoPausa(decisao) {
            const fila = this._resolvedoresPausa.splice(0);
            fila.forEach((fn) => { try { fn(decisao); } catch (_) { } });
        }

        pausar() {
            this._pausado = true;
            this._acaoPasso = 'into';
            return true;
        }

        retomar() {
            this._pausado = false;
            this._modoDepuracao = false;
            this._acaoPasso = 'run';
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = false;
            this._despacharDecisaoPausa('run');
            return true;
        }

        /* ⬇ Entrar (Step Into): avança 1 passo entrando em funções e blocos compostos */
        avancarEntrando() {
            this._pausado = true;
            this._modoDepuracao = true;
            this._acaoPasso = 'into';
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = true;
            this._despacharDecisaoPausa('into');
            return true;
        }

        avancarUmPasso() {
            return this.avancarEntrando();
        }

        /* ⏭ Executar Linha Inteira (Step Over): executa a linha/função/bloco composto inteiro sem entrar nele e pausa na próxima linha */
        avancarLinhaInteira() {
            this._pausado = false;
            this._modoDepuracao = true;
            this._acaoPasso = 'over';
            this._profAlvoPasso = this._profundidadeAtual;
            this._passoUnicoPendente = false;
            this._despacharDecisaoPausa('over');
            return true;
        }

        /* ⬆ Sair da Função/Bloco (Step Out): executa até sair da função ou bloco composto atual */
        sairDaFuncao() {
            this._pausado = false;
            this._modoDepuracao = true;
            this._acaoPasso = 'out';
            this._profAlvoPasso = Math.max(0, this._profundidadeAtual - 1);
            this._passoUnicoPendente = false;
            this._despacharDecisaoPausa('out');
            return true;
        }

        /* ⏮ Caminhar para Trás (Step Back): restaura o estado anterior e retrocede para a instrução anterior */
        voltarUmPasso() {
            this._pausado = true;
            this._modoDepuracao = true;
            this._acaoPasso = 'back';
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = true;
            this._despacharDecisaoPausa('back');
            return true;
        }

        /* ↻ Repetir Instrução: restaura estado pré-execução da instrução anterior e a re-executa imediatamente */
        repetirInstrucao() {
            this._pausado = true;
            this._modoDepuracao = true;
            this._acaoPasso = 'repeat';
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = true;
            this._despacharDecisaoPausa('repeat');
            return true;
        }

        estaPausado() { return Boolean(this._pausado); }
        definirBreakpoint(linha) { if (Number.isInteger(linha) && linha > 0) this._breakpoints.add(linha); }
        removerBreakpoint(linha) { this._breakpoints.delete(linha); }
        definirBreakpointNo(noId) { if (Number.isInteger(noId) && noId > 0) this._breakpointsNo.add(noId); }
        definirBreakpoints(listaLinhas) {
            this._breakpoints.clear();
            if (Array.isArray(listaLinhas)) {
                listaLinhas.forEach((ln) => { const n = Number(ln); if (Number.isInteger(n) && n > 0) this._breakpoints.add(n); });
            }
            return Array.from(this._breakpoints);
        }
        definirDelayPasso(ms) {
            const n = Number(ms);
            this._passoDelayMs = Number.isFinite(n) ? Math.max(0, Math.min(15000, Math.round(n))) : 1000;
            return this._passoDelayMs;
        }
        obterDelayPasso() { return this._passoDelayMs; }
        limparBreakpoints() { this._breakpoints.clear(); this._breakpointsNo.clear(); }
        exportarPerfilPgo() { return JSON.parse(JSON.stringify(this._perfilPgo)); }
        obterStatusMotor() { return { modo: 'modo1_interpretador_ast', pausado: this._pausado, cspSafe: true, usaWasm: false }; }

        /* ADR-060: Envia telemetria ao vivo para Studio/Opções (ENGINE_DEBUG_EVENT) */
        notificarUi(evento, dados = {}, opcoes = {}) {
            const agoraMs = Date.now();
            const fracPerf = (typeof performance !== 'undefined' && typeof performance.now === 'function')
                ? Math.floor((performance.now() % 1) * 100)
                : 0;
            const dtN = new Date(agoraMs);
            const tsPreciso = `${String(dtN.getHours()).padStart(2, '0')}:${String(dtN.getMinutes()).padStart(2, '0')}:${String(dtN.getSeconds()).padStart(2, '0')}.${String(dtN.getMilliseconds()).padStart(3, '0')}${String(fracPerf).padStart(2, '0')}`;
            const payload = Object.assign({
                acao: 'AUTOMATE_ENGINE_DEBUG_EVENT',
                type: 'ENGINE_DEBUG_EVENT',
                event: String(evento || ''),
                ts: agoraMs,
                tsPreciso
            }, dados || {});
            if (opcoes && typeof opcoes.aoEventoDebug === 'function') {
                try { opcoes.aoEventoDebug(payload); } catch (_) { }
            }
            if (opcoes && opcoes.notificarUiDebug && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    chrome.runtime.sendMessage(payload, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                } catch (_) { }
            }
        }

        abortar() {
            this._abortadoManual = true;
            this.retomar();
            return true;
        }

        async _aguardarSePausado(infoPausa, opcoes) {
            if (!this._pausado) return 'run';
            if (typeof opcoes.aoPausar === 'function') {
                try { opcoes.aoPausar(infoPausa); } catch (_) { }
            }
            if (this._bus && typeof this._bus.emit === 'function') {
                this._bus.emit('Debugger.paused', { reason: infoPausa.ehFimFuncao ? 'epilogue' : 'step', linha: infoPausa.linha || 0, callStack: this.obterCallStackSerializada(), varsPorEscopo: infoPausa.varsPorEscopo || null, vars: infoPausa.vars || null, historicoMudancas: infoPausa.historicoMudancas || null });
            }
            this.notificarUi('PAUSED_AT_NODE', {
                nodeId: `node_${infoPausa.noId || infoPausa.passo || 0}`,
                noId: infoPausa.noId || 0,
                rotina: infoPausa.rotina || '',
                nodeType: infoPausa.tipoNo || 'No',
                linha: infoPausa.linha || 0,
                profundidade: infoPausa.profundidade || 0,
                podeVoltar: Boolean(infoPausa.podeVoltar),
                podeSair: (infoPausa.profundidade || 0) > 0,
                trecho: infoPausa.trecho || '',
                ehFimFuncao: Boolean(infoPausa.ehFimFuncao),
                contextoLinhas: infoPausa.contextoLinhas || null,
                codigoFonte: infoPausa.codigoFonte !== undefined ? infoPausa.codigoFonte : undefined,
                state: infoPausa.vars || {},
                varsPorEscopo: infoPausa.varsPorEscopo || null
            }, opcoes);
            const decisao = await new Promise((resolve) => {
                this._resolvedoresPausa.push(resolve);
            });
            if (decisao === 'into') {
                this._passoUnicoPendente = false;
                this._pausado = true;
            } else if (decisao === 'over' || decisao === 'out' || decisao === 'run') {
                this._passoUnicoPendente = false;
                this._pausado = false;
            } else if (decisao === 'back' || decisao === 'repeat') {
                this._passoUnicoPendente = false;
                this._pausado = true;
            } else if (this._passoUnicoPendente || this._modoDepuracao) {
                this._passoUnicoPendente = false;
                this._pausado = true;
            }
            return decisao || 'into';
        }

        /**
         * MODO 1 (Padrão): Executa diretamente a IR Tipada Simplificada / AST Normalizada
         * com suporte completo a async/await, pausas, depuração passo a passo, reatividade
         * Power Fx (`:=`) e Ponte Rígida WebIDL/WIT.
         */
        async executarUnidade(unidadeEntrada, opcoes = {}) {
            const AdaptEstree = (root && root.JusGovMarcaAdaptadorEstree) || null;
            let entradaNorm = unidadeEntrada;
            if (AdaptEstree && typeof AdaptEstree.ehAstExterna === 'function' && AdaptEstree.ehAstExterna(entradaNorm)) {
                entradaNorm = AdaptEstree.normalizar(entradaNorm);
            }
            const unidade = (entradaNorm && entradaNorm.raiz)
                ? entradaNorm
                : ((entradaNorm && entradaNorm.tipoNo) ? { formato: 'MARCA_IR_NIVEL2_DEV', arquivo: String(opcoes.arquivo || 'script.marca'), raiz: entradaNorm, slotsLocais: [], verificacao: { ok: true, erros: [] } } : null);
            if (!unidade || !unidade.raiz) {
                return { ok: false, sucesso: false, modo: String(opcoes.modoExecucao || this.modoExecucao || 'modo1_interpretado'), erro: 'AST Normalizada / IR Nível 2 inválida.', trilhaExecucao: [], stackTrace: [] };
            }
            if (opcoes.verificarAntesDeExecutar !== false) {
                const IrCls = (root && root.JusGovMarcaIrAstNormalizada) || null;
                if (typeof IrCls === 'function') {
                    const vRes = new IrCls().verificarUnidade(unidade);
                    if (!vRes.ok) {
                        return { ok: false, sucesso: false, modo: 'modo1_interpretador_ast', codigoErro: 'VER_IR_BLOQUEIO', erro: (vRes.erros[0] && vRes.erros[0].mensagem) || 'Bloqueado pelo verificador leve Nível 2.', verificacao: vRes, trilhaExecucao: [], stackTrace: [] };
                    }
                }
            }

            this._abortadoManual = false;
            this._modoDepuracao = Boolean(opcoes.debugMode);
            this._acaoPasso = (opcoes.iniciarPausado || this._modoDepuracao) ? 'into' : 'run';
            this._profAlvoPasso = -1;
            this._profundidadeAtual = 0;
            if (opcoes.passoDelayMs !== undefined) this.definirDelayPasso(opcoes.passoDelayMs);
            const execucaoContinua = Boolean(opcoes.execucaoContinua);
            let codigoFonteBruto = typeof opcoes.codigoFonte === 'string' ? opcoes.codigoFonte : '';
            let linhasCodigoFonte = codigoFonteBruto ? codigoFonteBruto.split(/\r?\n/) : [];
            let rotinaAtualNome = String(opcoes.nomeRotinaRaiz || unidade.arquivo || 'main');
            let enviouCodigoFonteUi = false;
            const aguardarDelayPasso = async (msAlvo) => {
                const totalMs = Math.max(0, Math.min(15000, Number(msAlvo) || 0));
                if (totalMs <= 0) return;
                let restante = totalMs;
                while (restante > 0) {
                    if (this._abortadoManual || (signal && signal.aborted) || this._pausado) return;
                    const fatia = Math.min(restante, 60);
                    await new Promise((r) => setTimeout(r, fatia));
                    restante -= fatia;
                }
            };
            const montarContextoLinhasDebug = (linhaNum, ehFimFuncao = false, textoEpilogo = '') => {
                const total = linhasCodigoFonte.length;
                if (ehFimFuncao) {
                    const numUlt = total > 0 ? total : Math.max(1, Number(linhaNum) || 1);
                    return {
                        totalLinhas: total,
                        anterior: (total > 0) ? { num: numUlt, texto: String(linhasCodigoFonte[numUlt - 1] ?? '') } : null,
                        corrente: { num: numUlt + 1, texto: textoEpilogo || '} // Fim da rotina (no-op) — inspecione alterações finais', ehEpilogo: true },
                        proxima: null
                    };
                }
                const k = Math.max(1, Number(linhaNum) || 1);
                return {
                    totalLinhas: total,
                    anterior: (k > 1 && k - 2 < total) ? { num: k - 1, texto: String(linhasCodigoFonte[k - 2] ?? '') } : null,
                    corrente: { num: k, texto: (k - 1 < total) ? String(linhasCodigoFonte[k - 1] ?? '') : '' },
                    proxima: (k < total) ? { num: k + 1, texto: String(linhasCodigoFonte[k] ?? '') } : null
                };
            };
            if (opcoes.iniciarPausado || this._modoDepuracao) this._pausado = true;
            const modoAtivo = String(opcoes.modoExecucao || this.modoExecucao || 'modo1_interpretado');
            const ehHibrido = modoAtivo === 'modo2_hibrido' || modoAtivo === 'hibrido';
            const limiarQuente = Math.max(1, Number(opcoes.hotThreshold || this._hotThreshold || 5));
            const compiladosV8 = new WeakMap();
            const hitsNoPuro = new WeakMap();
            let promocoesHibridas = 0;
            let execucoesV8Diretas = 0;
            let bailoutsParaCamada1 = 0;
            const thisRefInterp = this;
            const tIni = Date.now();
            const contextoId = String(opcoes.contextoId || 'padrao');
            const signal = opcoes.signal || null;
            const capabilities = (opcoes.capabilities && typeof opcoes.capabilities === 'object') ? opcoes.capabilities : null;
            const maxTempoMs = Number(opcoes.maxTempoMs || 0);
            const maxGas = Number(opcoes.maxGas || 0);
            const capturarTrilha = Boolean(opcoes.capturarTrilha);
            const limiteTrilha = Math.max(20, Number(opcoes.limiteTrilha || 400));
            const trilhaExecucao = [];

            const SigCls = (root && root.JusGovMarcaSignalsReativos) || null;
            const motorReativo = opcoes.motorReativo || (typeof SigCls === 'function' ? new SigCls() : null);

            const escopoContexto = opcoes.variaveisContexto || Object.create(null);
            const escopoGlobal = opcoes.variaveisGlobais || Object.create(null);
            const nomesSlots = Array.isArray(unidade.slotsLocais) ? unidade.slotsLocais : [];
            const slotsLocais = new Array(nomesSlots.length);
            const mapaNomeSlot = new Map();
            nomesSlots.forEach((nm, idx) => { if (nm) mapaNomeSlot.set(String(nm).toLowerCase(), idx); });

            if (motorReativo) {
                Object.keys(escopoContexto).forEach((k) => { if (!k.startsWith('__')) motorReativo.criar(k, escopoContexto[k]); });
            }

            const pilhaEscopos = [Object.create(null)];
            const heapLocaisUuid = new Map();
            const escopoDinamicoRaiz = new EscopoLocalDinamicoUuid(null, heapLocaisUuid, rotinaAtualNome || 'root');
            const StdlibCls = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
            const stdlibFuncoes = (StdlibCls && typeof StdlibCls.obterMapaFuncoesStdlib === 'function')
                ? StdlibCls.obterMapaFuncoesStdlib()
                : new Map();
            const escopoAmbiente = (StdlibCls && typeof StdlibCls.construirAmbienteSistema === 'function')
                ? StdlibCls.construirAmbienteSistema({ contextoId, nomeRotina: rotinaAtualNome, modoExecucao: modoAtivo, extras: opcoes.variaveisAmbiente || null })
                : Object.assign({ contextId: contextoId, routineName: rotinaAtualNome, mode: modoAtivo }, opcoes.variaveisAmbiente || {});
            const chavesAmbienteSistema = new Set(Object.keys(escopoAmbiente));
            /* ADR-086: Constantes imutáveis organizadas em escopo próprio + Rastreamento completo de última mudança (timestamp no TZ do sistema + valor anterior) */
            const escopoConstantes = Object.create(null);
            if (opcoes.constantes && typeof opcoes.constantes === 'object') {
                Object.keys(opcoes.constantes).forEach((kc) => { if (kc && !kc.startsWith('__')) escopoConstantes[kc] = opcoes.constantes[kc]; });
            }
            const historicoMudancasVars = new Map(); // chave (`escopo:nome`) -> { escopo, nome, valorAnterior, valorAtual, alteradoEm, alteradoEmFmt, tz, qtdMudancas, seqMudanca }
            let seqMudancaGlobal = 0;
            const formatarHoraLocalMudanca = (tsMs) => {
                if (StdlibCls && typeof StdlibCls.formatarHoraPrecisaLocal === 'function') return StdlibCls.formatarHoraPrecisaLocal(tsMs);
                const d = new Date(tsMs);
                const p2 = (n) => String(n).padStart(2, '0');
                return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
            };
            const serializarCurtoMudanca = (v) => {
                if (v === undefined) return 'undefined';
                if (v === null) return 'null';
                if (typeof v === 'string') return v.length > 160 ? v.slice(0, 157) + '…' : v;
                if (typeof v === 'number' || typeof v === 'boolean') return String(v);
                try { const s = JSON.stringify(v); return s.length > 160 ? s.slice(0, 157) + '…' : s; } catch (_) { return String(v); }
            };
            const registrarMudancaVariavel = (escopoNome, nomeVar, valorAntes, valorDepois) => {
                const nm = String(nomeVar || '').trim();
                if (!nm || nm.startsWith('__') || nm === 'this' || nm === 'super') return;
                const sAntes = serializarCurtoMudanca(valorAntes);
                const sDepois = serializarCurtoMudanca(valorDepois);
                const ch = `${escopoNome}:${nm}`;
                const prev = historicoMudancasVars.get(ch);
                if (prev && prev.valorAtual === sDepois) return;
                const agora = Date.now();
                const reg = {
                    escopo: escopoNome,
                    nome: nm,
                    valorAnterior: prev ? prev.valorAtual : (valorAntes === undefined ? '(novo)' : sAntes),
                    valorAtual: sDepois,
                    alteradoEm: agora,
                    alteradoEmFmt: formatarHoraLocalMudanca(agora),
                    tz: (StdlibCls && typeof StdlibCls.obterTimezoneSistema === 'function') ? StdlibCls.obterTimezoneSistema() : 'local',
                    qtdMudancas: prev ? (prev.qtdMudancas + 1) : 1,
                    seqMudanca: ++seqMudancaGlobal
                };
                historicoMudancasVars.set(ch, reg);
            };
            const exportarHistoricoMudancas = () => {
                const out = {};
                historicoMudancasVars.forEach((v, k) => { out[k] = Object.assign({}, v); });
                return out;
            };
            const ambienteRaiz = new AmbienteLexico(null);
            const pilhaAmbientes = [ambienteRaiz];
            let dynFrameRecente = escopoDinamicoRaiz;
            const envAtual = () => pilhaAmbientes[pilhaAmbientes.length - 1];
            const moduleLoaderAtivo = typeof opcoes.moduleLoader === 'function' ? opcoes.moduleLoader : this._moduleLoader;
            const moduleCacheAtivo = (opcoes.moduleCache instanceof Map) ? opcoes.moduleCache : this._moduleCache;
            const exportsRaiz = {};
            ambienteRaiz.definir('__exports__', exportsRaiz, true);
            const tabelaClasses = new Map();
            const pilhaThis = [null];
            const thisAtual = () => {
                const rThis = envAtual().obter('this');
                if (rThis.encontrado) return rThis.valor;
                return pilhaThis[pilhaThis.length - 1];
            };
            const topoLocal = () => pilhaEscopos[pilhaEscopos.length - 1];
            const locksRetidos = [];
            let frameSeq = 1;
            const callStack = [{ frameId: frameSeq, name: String(opcoes.nomeRotinaRaiz || 'main'), rotina: unidade.arquivo || 'main', file: unidade.arquivo || 'main', line: 1, linha: 1, coluna: 1, env: ambienteRaiz, inicioMs: Date.now() }];
            this._callStackAtivo = callStack;
            const busAtivo = opcoes.bus || this._bus || null;
            const especializacaoPorNo = new Map();
            const hotSpotsNo = new Map();
            let icHits = 0, icMisses = 0, passos = 0, gasUsado = 0;

            const registrarEspecializacao = (no, assinaturaTipo) => {
                const nid = no.noId || 0;
                let reg = especializacaoPorNo.get(nid);
                if (!reg) {
                    reg = { noId: nid, tipoNo: no.tipoNo, linha: (no.loc && no.loc.linha) || 0, formas: [assinaturaTipo], estado: 'MONOMORFICO', hits: 0 };
                    especializacaoPorNo.set(nid, reg);
                    no.especializacao = 'MONOMORFICO';
                    icMisses++;
                } else if (reg.formas.includes(assinaturaTipo)) {
                    reg.hits++; icHits++;
                } else {
                    reg.formas.push(assinaturaTipo);
                    reg.estado = reg.formas.length <= 4 ? 'POLIMORFICO' : 'MEGAMORFICO';
                    no.especializacao = reg.estado;
                    icMisses++;
                }
                return reg.estado;
            };

            const limparNm = (n) => String(n || '').trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
            const lerVar = (nome, slotOpc = -1, dynF = dynFrameRecente, lexE = envAtual()) => {
                const s = limparNm(nome), sLow = s.toLowerCase();
                /* 0) Variáveis de Ambiente auto-mapeadas (`env` ou `env.<chave>`) */
                if (sLow === 'env') return escopoAmbiente;
                if (/^env\./i.test(s)) {
                    const kEnv = s.slice(4);
                    return Object.prototype.hasOwnProperty.call(escopoAmbiente, kEnv) ? escopoAmbiente[kEnv] : undefined;
                }
                /* 0b) Constantes imutáveis (`const.<nome>` ou nome direto em `escopoConstantes`) */
                if (/^const\./i.test(s)) {
                    const kC = s.slice(6);
                    return Object.prototype.hasOwnProperty.call(escopoConstantes, kC) ? escopoConstantes[kC] : undefined;
                }
                if (Object.prototype.hasOwnProperty.call(escopoConstantes, s)) return escopoConstantes[s];
                if (Object.prototype.hasOwnProperty.call(escopoConstantes, 'C_' + s)) return escopoConstantes['C_' + s];
                if (/^C_/i.test(s) && Object.prototype.hasOwnProperty.call(escopoConstantes, s.slice(2))) return escopoConstantes[s.slice(2)];
                /* 1) Escopo Local Dinâmico UUID (privado por árvore de chamada, herdado por sub-chamadas, isolado em concorrência!) */
                const nmSemLocal = s.replace(/^local\./i, '');
                if (dynF) {
                    const rDyn = dynF.obter(nmSemLocal);
                    if (rDyn.encontrado) return rDyn.valor;
                }
                /* 2) Escopo léxico encadeado (closures JS, parâmetros, imports, super) */
                const rLex = lexE ? lexE.obter(s) : { encontrado: false };
                if (rLex.encontrado) return rLex.valor;
                if (slotOpc >= 0 && slotOpc < slotsLocais.length && slotsLocais[slotOpc] !== undefined) return slotsLocais[slotOpc];
                if (sLow === 'page.url') return (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                if (sLow === 'page.title') return (typeof document !== 'undefined') ? String(document.title || '') : '';
                if (/^global\./i.test(s)) return escopoGlobal[s.slice(7)];
                const idxSl = mapaNomeSlot.get(nmSemLocal.toLowerCase());
                if (idxSl !== undefined && slotsLocais[idxSl] !== undefined) return slotsLocais[idxSl];
                for (let e = pilhaEscopos.length - 1; e >= 0; e--) {
                    if (Object.prototype.hasOwnProperty.call(pilhaEscopos[e], s)) return pilhaEscopos[e][s];
                }
                if (motorReativo) { const vSig = motorReativo.obter(s, undefined); if (vSig !== undefined) return vSig; }
                if (Object.prototype.hasOwnProperty.call(escopoContexto, s)) return escopoContexto[s];
                if (Object.prototype.hasOwnProperty.call(escopoGlobal, s)) return escopoGlobal[s];
                /* 3) Allowlist estrita de APIs Web/DOM seguras (ROOT-00: jamais expõe eval, Function ou chrome) */
                if (BLOCKLIST_GLOBAIS_PROIBIDOS.has(s)) {
                    throw Object.assign(new Error(`Acesso bloqueado ao global "${s}" pela política MV3.`), { name: 'SecurityError', codigo: 'AST_GLOBAL_PROIBIDO' });
                }
                if (ALLOWLIST_APIS_WEB_SEGURAS.has(s) && typeof globalThis !== 'undefined' && s in globalThis) {
                    return globalThis[s];
                }
                return undefined;
            };

            const definirConstanteImutavel = (nomeC, valorC) => {
                const kC = limparNm(nomeC).replace(/^const\./i, '');
                if (!kC) throw Object.assign(new TypeError('Nome de constante inválido.'), { codigo: 'AST_CONST_INVALIDA' });
                if (Object.prototype.hasOwnProperty.call(escopoConstantes, kC)) {
                    throw Object.assign(new TypeError(`Constante "${kC}" já foi declarada e não pode ser reatribuída.`), { codigo: 'AST_CONST_REASSIGN' });
                }
                escopoConstantes[kC] = valorC;
                registrarMudancaVariavel('constantes', kC, undefined, valorC);
                return valorC;
            };

            const gravarVar = (nome, val, slotOpc = -1, opcoesGrav = null, dynF = dynFrameRecente, lexE = envAtual()) => {
                const s = limparNm(nome);
                const nmSemLocal = s.replace(/^local\./i, '');
                /* Proteção estrita de constantes globais/contexto */
                if (/^const\./i.test(s)) {
                    return definirConstanteImutavel(s.slice(6), val);
                }
                if (Object.prototype.hasOwnProperty.call(escopoConstantes, s) && !(opcoesGrav && opcoesGrav.declaracaoLexica && dynF && dynF.pai !== null)) {
                    throw Object.assign(new TypeError(`Atribuição inválida à constante imutável "${s}".`), { codigo: 'AST_CONST_REASSIGN' });
                }
                /* Proteção de chaves de sistema em `env.*` */
                if (/^env\./i.test(s)) {
                    const kEnv = s.slice(4);
                    if (chavesAmbienteSistema.has(kEnv)) return;
                    const antEnv = escopoAmbiente[kEnv];
                    escopoAmbiente[kEnv] = val;
                    registrarMudancaVariavel('ambiente', kEnv, antEnv, val);
                    return;
                }
                /* Declaração local explícita (`var.local`, `local.x`) */
                if (opcoesGrav && opcoesGrav.declaracaoDinamicaLocal && dynF) {
                    const antD = dynF.obter(nmSemLocal).valor;
                    dynF.definir(nmSemLocal, val, Boolean(opcoesGrav.constante));
                    if (lexE) lexE.definir(nmSemLocal, val, Boolean(opcoesGrav.constante));
                    registrarMudancaVariavel(opcoesGrav.constante ? 'constantes' : 'locais', nmSemLocal, antD, val);
                    return;
                }
                if (opcoesGrav && opcoesGrav.declaracaoLexica) {
                    const ehConst = Boolean(opcoesGrav.constante);
                    const antL = lexE ? lexE.obter(s).valor : undefined;
                    if (lexE) lexE.definir(s, val, ehConst);
                    if (dynF && dynF.pai !== null) {
                        dynF.definir(s, val, ehConst);
                        registrarMudancaVariavel('locais', s, antL, val);
                    } else if (ehConst) {
                        /* Constante declarada no escopo raiz entra também no grupo 💎 Constantes */
                        escopoConstantes[s] = val;
                        registrarMudancaVariavel('constantes', s, antL, val);
                    } else {
                        registrarMudancaVariavel('locais', s, antL, val);
                    }
                    return;
                }
                /* Atribuição em variável existente na cadeia dinâmica UUID */
                if (dynF) {
                    const rAntDyn = dynF.obter(nmSemLocal);
                    if (rAntDyn.encontrado) {
                        dynF.atribuir(nmSemLocal, val);
                        if (lexE) { try { lexE.atribuir(nmSemLocal, val); } catch (_) { } }
                        registrarMudancaVariavel('locais', nmSemLocal, rAntDyn.valor, val);
                        return;
                    }
                }
                /* Atribuição em variável existente na cadeia léxica (const -> TypeError) */
                if (lexE) {
                    const rAntLex = lexE.obter(s);
                    if (rAntLex.encontrado) {
                        lexE.atribuir(s, val);
                        registrarMudancaVariavel('locais', s, rAntLex.valor, val);
                        return;
                    }
                }
                if (/^local\./i.test(s) && dynF) {
                    dynF.definir(nmSemLocal, val, false);
                    registrarMudancaVariavel('locais', nmSemLocal, undefined, val);
                    return;
                }
                if (slotOpc >= 0 && slotOpc < slotsLocais.length) {
                    const antSl = slotsLocais[slotOpc];
                    slotsLocais[slotOpc] = val;
                    registrarMudancaVariavel('locais', nomesSlots[slotOpc] || s, antSl, val);
                    return;
                }
                if (/^global\./i.test(s)) {
                    const kg = s.slice(7);
                    const antG = escopoGlobal[kg];
                    escopoGlobal[kg] = val;
                    registrarMudancaVariavel('globais', kg, antG, val);
                    return;
                }
                const idxSl = mapaNomeSlot.get(nmSemLocal.toLowerCase());
                if (idxSl !== undefined) {
                    const antSl2 = slotsLocais[idxSl];
                    slotsLocais[idxSl] = val;
                    registrarMudancaVariavel('locais', nomesSlots[idxSl] || nmSemLocal, antSl2, val);
                    return;
                }
                if (s.startsWith('_')) {
                    if (dynF && dynF.pai !== null) {
                        const antU = dynF.obter(s).valor;
                        dynF.definir(s, val, false);
                        registrarMudancaVariavel('locais', s, antU, val);
                        return;
                    }
                    const antTp = topoLocal()[s];
                    topoLocal()[s] = val;
                    registrarMudancaVariavel('locais', s, antTp, val);
                    return;
                }
                const nmCtx = s.replace(/^(?:ctx|contexto|this)\./i, '');
                const escAlvo = /^g_/i.test(nmCtx) ? 'globais' : 'contexto';
                const antCtx = escopoContexto[nmCtx];
                escopoContexto[nmCtx] = val;
                if (motorReativo) motorReativo.definir(nmCtx, val, 'imperativo');
                registrarMudancaVariavel(escAlvo, nmCtx, antCtx, val);
            };

            /* ADR-085: Destruição explícita de variável (`var.destroy`, `unset`, `destroy`) em todos os escopos alcançáveis */
            const destruirVar = (nome, dynF = dynFrameRecente, lexE = envAtual()) => {
                const s = limparNm(nome);
                if (!s) return false;
                /* Constantes imutáveis nunca podem ser destruídas */
                if (/^const\./i.test(s) || Object.prototype.hasOwnProperty.call(escopoConstantes, s)) return false;
                const valAntesDest = lerVar(s, -1, dynF, lexE);
                const nmSemLocal = s.replace(/^local\./i, '');
                let destruiu = false;
                if (/^env\./i.test(s)) {
                    const kEnv = s.slice(4);
                    if (!chavesAmbienteSistema.has(kEnv) && Object.prototype.hasOwnProperty.call(escopoAmbiente, kEnv)) {
                        delete escopoAmbiente[kEnv];
                        return true;
                    }
                    return false;
                }
                if (dynF && dynF.destruirVariavel(nmSemLocal)) destruiu = true;
                if (lexE && lexE.remover(s)) destruiu = true;
                if (lexE && nmSemLocal !== s && lexE.remover(nmSemLocal)) destruiu = true;
                const idxSl = mapaNomeSlot.get(nmSemLocal.toLowerCase());
                if (idxSl !== undefined && slotsLocais[idxSl] !== undefined) {
                    slotsLocais[idxSl] = undefined;
                    destruiu = true;
                }
                for (let e = pilhaEscopos.length - 1; e >= 0; e--) {
                    if (Object.prototype.hasOwnProperty.call(pilhaEscopos[e], nmSemLocal)) {
                        delete pilhaEscopos[e][nmSemLocal];
                        destruiu = true;
                    }
                }
                if (/^global\./i.test(s)) {
                    const kg = s.slice(7);
                    if (Object.prototype.hasOwnProperty.call(escopoGlobal, kg)) { delete escopoGlobal[kg]; destruiu = true; }
                    return destruiu;
                }
                const nmCtx = s.replace(/^(?:ctx|contexto|this)\./i, '');
                if (Object.prototype.hasOwnProperty.call(escopoContexto, nmCtx)) {
                    delete escopoContexto[nmCtx];
                    destruiu = true;
                }
                if (Object.prototype.hasOwnProperty.call(escopoGlobal, s)) {
                    delete escopoGlobal[s];
                    destruiu = true;
                }
                if (motorReativo && typeof motorReativo.remover === 'function') {
                    try { if (motorReativo.remover(nmCtx)) destruiu = true; } catch (_) { }
                } else if (motorReativo && motorReativo._sinais instanceof Map && motorReativo._sinais.has(nmCtx.toLowerCase())) {
                    motorReativo._sinais.delete(nmCtx.toLowerCase());
                    destruiu = true;
                }
                if (destruiu) registrarMudancaVariavel('locais', s, valAntesDest, '(destruída)');
                return destruiu;
            };

            const exportarVars = () => {
                const out = {};
                Object.keys(escopoContexto).forEach((k) => { if (!k.startsWith('__')) out[k] = escopoContexto[k]; });
                if (motorReativo) {
                    const snapR = motorReativo.exportarSnapshot();
                    Object.keys(snapR).forEach((k) => { out[snapR[k].nome || k] = snapR[k].valor; });
                }
                nomesSlots.forEach((nm, idx) => { if (nm && slotsLocais[idx] !== undefined) out[nm] = slotsLocais[idx]; });
                pilhaEscopos.forEach((sc) => Object.keys(sc).forEach((k) => { out[k] = sc[k]; }));
                Object.assign(out, envAtual().exportarCadeia(), dynFrameRecente ? dynFrameRecente.exportarCadeia() : {});
                return out;
            };

            /* ADR-072 / ARQ-104 / ADR-079: Exporta variáveis agrupadas fielmente por escopo (Globais, Contexto e Locais) */
            const exportarVarsPorEscopo = () => {
                const globais = {};
                const contexto = {};
                const locais = {};
                Object.keys(escopoGlobal).forEach((k) => {
                    if (!k.startsWith('__')) globais[k] = escopoGlobal[k];
                });
                Object.keys(escopoContexto).forEach((k) => {
                    if (k.startsWith('__')) return;
                    if (/^g_/i.test(k)) {
                        if (!Object.prototype.hasOwnProperty.call(globais, k)) globais[k] = escopoContexto[k];
                    } else {
                        contexto[k] = escopoContexto[k];
                    }
                });
                if (motorReativo) {
                    const snapR = motorReativo.exportarSnapshot();
                    Object.keys(snapR).forEach((k) => {
                        const nm = snapR[k].nome || k;
                        if (/^g_/i.test(nm)) globais[nm] = snapR[k].valor;
                        else contexto[nm] = snapR[k].valor;
                    });
                }
                nomesSlots.forEach((nm, idx) => {
                    if (nm && slotsLocais[idx] !== undefined) locais[nm] = slotsLocais[idx];
                });
                pilhaEscopos.forEach((sc) => {
                    Object.keys(sc).forEach((k) => {
                        if (!k.startsWith('__')) locais[k] = sc[k];
                    });
                });
                Object.assign(locais, envAtual().exportarCadeia(), dynFrameRecente ? dynFrameRecente.exportarCadeia() : {});
                const constantes = Object.assign({}, escopoConstantes);
                /* Evita duplicar constantes raiz dentro do grupo Locais */
                Object.keys(constantes).forEach((kc) => { if (Object.prototype.hasOwnProperty.call(locais, kc)) delete locais[kc]; });
                const ambiente = Object.assign({}, escopoAmbiente);
                return { constantes, globais, ambiente, contexto, locais };
            };

            const clonarValorSeguro = (v) => {
                if (v === null || v === undefined || typeof v !== 'object') return v;
                if (v.__marcaInstancia || v.__marcaErro) return v;
                try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; }
            };
            const capturarEstadoDebug = () => ({
                slots: slotsLocais.map(clonarValorSeguro),
                ctx: Object.fromEntries(Object.keys(escopoContexto).map((k) => [k, clonarValorSeguro(escopoContexto[k])])),
                locais: pilhaEscopos.map((sc) => Object.fromEntries(Object.keys(sc).map((k) => [k, clonarValorSeguro(sc[k])]))),
                lexico: envAtual().clonarMapaSuperficial(clonarValorSeguro)
            });
            const restaurarEstadoDebug = (snap) => {
                if (!snap) return;
                for (let si = 0; si < slotsLocais.length; si++) slotsLocais[si] = clonarValorSeguro(snap.slots[si]);
                Object.keys(escopoContexto).forEach((k) => { if (!Object.prototype.hasOwnProperty.call(snap.ctx, k)) delete escopoContexto[k]; });
                Object.keys(snap.ctx).forEach((k) => {
                    escopoContexto[k] = clonarValorSeguro(snap.ctx[k]);
                    if (motorReativo) motorReativo.definir(k, escopoContexto[k], 'imperativo');
                });
                for (let e = 0; e < pilhaEscopos.length && e < snap.locais.length; e++) {
                    const sc = pilhaEscopos[e];
                    const alv = snap.locais[e] || {};
                    Object.keys(sc).forEach((k) => { if (!Object.prototype.hasOwnProperty.call(alv, k)) delete sc[k]; });
                    Object.keys(alv).forEach((k) => { sc[k] = clonarValorSeguro(alv[k]); });
                }
                if (Array.isArray(snap.lexico)) {
                    snap.lexico.forEach((itemL) => {
                        if (!itemL || !itemL.env) return;
                        itemL.env.vars.clear();
                        itemL.env.consts.clear();
                        itemL.entries.forEach(([k, v]) => itemL.env.vars.set(k, clonarValorSeguro(v)));
                        itemL.consts.forEach((ck) => itemL.env.consts.add(ck));
                    });
                }
            };
            let profundidadeExecucao = 0;
            let emExpressaoInterna = 0;
            let podeVoltarNoBlocoAtual = false;
            let repetindoSemPausar = false;

            const tickDepuracaoESeguranca = async (no) => {
                if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada pelo usuário.'), { codigo: 'AST_ABORTADO' });
                passos++;
                if (passos > this._limiteNos) throw Object.assign(new Error(`Limite de segurança de ${this._limiteNos} nós excedido.`), { codigo: 'AST_LOOP_INFINITO' });
                if (maxGas > 0 && ++gasUsado > maxGas) throw Object.assign(new Error(`Cota de Gas excedida (${maxGas} nós).`), { codigo: 'AST_GAS_ESGOTADO' });
                if (maxTempoMs > 0 && (passos % 32 === 0) && (Date.now() - tIni) > maxTempoMs) throw Object.assign(new Error(`Watchdog de tempo excedido (${maxTempoMs}ms).`), { codigo: 'AST_WATCHDOG_TEMPO' });
                if (passos % this._yieldACada === 0) await cederCicloCooperativo();

                const ln = (no && no.loc && no.loc.linha) || 0;
                const nid = (no && no.noId) || 0;
                callStack[callStack.length - 1].linha = ln;
                if (nid) { const hCur = hotSpotsNo.get(nid); if (hCur) hCur.execucoes++; else hotSpotsNo.set(nid, { noId: nid, tipoNo: no.tipoNo || 'No', linha: ln, execucoes: 1 }); }

                /* Breakpoints interativos (por linha ou noId) e suporte real a pausa/step */
                if ((ln > 0 && this._breakpoints.has(ln)) || (nid > 0 && this._breakpointsNo.has(nid))) {
                    this._pausado = true;
                }
                const ehInstrucaoStmt = Boolean(no && NOS_INSTRUCAO_DEBUG.has(no.tipoNo));
                const ehNoDepuravel = Boolean(ehInstrucaoStmt && (emExpressaoInterna === 0 || (this._acaoPasso === 'into' && (no.tipoNo === 'Chamada' || no.tipoNo === 'ChamadaWit'))));
                const bateuStepOver = Boolean(this._acaoPasso === 'over' && ehNoDepuravel && emExpressaoInterna === 0 && profundidadeExecucao <= this._profAlvoPasso);
                const bateuStepOut = Boolean(this._acaoPasso === 'out' && ehNoDepuravel && emExpressaoInterna === 0 && profundidadeExecucao <= this._profAlvoPasso);
                if (!repetindoSemPausar && (bateuStepOver || bateuStepOut)) {
                    this._pausado = true;
                    this._acaoPasso = 'into';
                    this._profAlvoPasso = -1;
                }
                if (!repetindoSemPausar && this._pausado && ehNoDepuravel) {
                    this._profundidadeAtual = profundidadeExecucao;
                    const trechoLn = (ln > 0 && linhasCodigoFonte[ln - 1] !== undefined) ? String(linhasCodigoFonte[ln - 1]) : '';
                    const enviarCodAgora = !enviouCodigoFonteUi && Boolean(codigoFonteBruto);
                    if (enviarCodAgora) enviouCodigoFonteUi = true;
                    const dec = await this._aguardarSePausado({
                        passo: passos,
                        noId: nid,
                        rotina: rotinaAtualNome,
                        tipoNo: no.tipoNo,
                        linha: ln,
                        profundidade: profundidadeExecucao,
                        podeVoltar: podeVoltarNoBlocoAtual,
                        trecho: trechoLn.trim(),
                        contextoLinhas: montarContextoLinhasDebug(ln, false),
                        codigoFonte: enviarCodAgora ? codigoFonteBruto : undefined,
                        vars: exportarVars(),
                        varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                    }, opcoes);
                    if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada durante pausa.'), { codigo: 'AST_ABORTADO' });
                    if (dec === 'back') return SINAL_VOLTAR_PASSO;
                    if (dec === 'repeat') return SINAL_REPETIR_PASSO;
                }
                if (ehNoDepuravel && (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function')) {
                    const enviarCodExec = !enviouCodigoFonteUi && Boolean(codigoFonteBruto);
                    if (enviarCodExec) enviouCodigoFonteUi = true;
                    const trechoExec = (ln > 0 && linhasCodigoFonte[ln - 1] !== undefined) ? String(linhasCodigoFonte[ln - 1]).trim() : '';
                    this.notificarUi('EXECUTING_NODE', {
                        nodeId: `node_${nid || passos}`,
                        noId: nid,
                        rotina: rotinaAtualNome,
                        profundidade: profundidadeExecucao,
                        nodeType: no.tipoNo,
                        linha: ln,
                        trecho: trechoExec,
                        contextoLinhas: montarContextoLinhasDebug(ln, false),
                        codigoFonte: enviarCodExec ? codigoFonteBruto : undefined,
                        state: Object.fromEntries(Object.entries(exportarVars()).slice(0, 30).map(([k, v]) => [k, snapshotCurto(v)])),
                        varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                    }, opcoes);
                    if (!this._pausado && this._passoDelayMs > 0 && !repetindoSemPausar) {
                        await aguardarDelayPasso(this._passoDelayMs);
                        if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada pelo usuário.'), { codigo: 'AST_ABORTADO' });
                        if (this._pausado) {
                            const decPosDelay = await this._aguardarSePausado({
                                passo: passos,
                                noId: nid,
                                rotina: rotinaAtualNome,
                                tipoNo: no.tipoNo,
                                linha: ln,
                                profundidade: profundidadeExecucao,
                                podeVoltar: podeVoltarNoBlocoAtual,
                                trecho: trechoExec,
                                contextoLinhas: montarContextoLinhasDebug(ln, false),
                                vars: exportarVars(),
                                varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                            }, opcoes);
                            if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada durante pausa.'), { codigo: 'AST_ABORTADO' });
                            if (decPosDelay === 'back') return SINAL_VOLTAR_PASSO;
                            if (decPosDelay === 'repeat') return SINAL_REPETIR_PASSO;
                        }
                    }
                }

                if (capturarTrilha && trilhaExecucao.length < limiteTrilha && no && no.tipoNo) {
                    trilhaExecucao.push({
                        passo: passos, noId: nid, tipoNo: no.tipoNo,
                        especializacao: no.especializacao || 'GENERICO', linha: ln,
                        vars: Object.fromEntries(Object.entries(exportarVars()).slice(0, 12).map(([k, v]) => [k, snapshotCurto(v)]))
                    });
                }
            };

            const avaliarPuro = (no) => {
                if (!no || typeof no !== 'object') return no;
                if (no.tipoNo === 'Literal') return no.valor;
                if (no.tipoNo === 'Identificador') return lerVar(no.nome, typeof no.slotLocal === 'number' ? no.slotLocal : -1);
                if (no.tipoNo === 'ExpressaoUnaria') {
                    const v = avaliarPuro(no.argumento);
                    if (no.operador === '!') return !v;
                    if (no.operador === '-') return -Number(v);
                    if (no.operador === '+') return +Number(v);
                    if (no.operador === 'typeof') return typeof v;
                    return v;
                }
                if (no.tipoNo === 'ExpressaoBinaria') {
                    const a = avaliarPuro(no.esquerda), b = avaliarPuro(no.direita);
                    registrarEspecializacao(no, `${typeof a}${no.operador}${typeof b}`);
                    if (no.operador === '&') return String(a ?? '') + String(b ?? '');
                        if (no.operador === '+') { if (Array.isArray(a)) return Array.isArray(b) ? a.concat(b) : a.concat([b]); if (a instanceof Date) return new Date(a.getTime() + Number(b || 0) * 86400000); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); }
                    if (no.operador === '-') { if (Array.isArray(a)) { const rem = Array.isArray(b) ? b : [b]; return a.filter((x) => !rem.includes(x)); } if (a instanceof Date) return (b instanceof Date) ? (a.getTime() - b.getTime()) : new Date(a.getTime() - Number(b || 0) * 86400000); return (typeof a === 'string' && b) ? a.split(String(b)).join('') : (Number(a) - Number(b)); }
                    if (no.operador === '*') return (typeof a === 'string' && typeof b === 'number') ? a.repeat(Math.max(0, Math.trunc(b))) : (Number(a) * Number(b));
                    if (no.operador === '/') return Number(b) !== 0 ? (Number(a) / Number(b)) : 0;
                    if (no.operador === '%') return Number(b) !== 0 ? (Number(a) % Number(b)) : 0;
                    if (no.operador === '===') return a === b;
                    if (no.operador === '!==') return a !== b;
                    if (no.operador === '==') return a == b;
                    if (no.operador === '!=' || no.operador === '<>') return a != b;
                    if (no.operador === '<') return a < b;
                    if (no.operador === '<=') return a <= b;
                    if (no.operador === '>') return a > b;
                    if (no.operador === '>=') return a >= b;
                    if (no.operador === '&&') return Boolean(a && b);
                    if (no.operador === '||') return Boolean(a || b);
                    if (no.operador === '??') return (a !== null && a !== undefined) ? a : b;
                        if (no.operador === '?:') return a ? a : b;
                    return null;
                }
                if (no.tipoNo === 'Se') return avaliarPuro(no.condicao) ? avaliarPuro(no.consequente) : (no.alternativo ? avaliarPuro(no.alternativo) : null);
                if (no.tipoNo === 'Chamada') {
                    const fn = achatar(no.chamado).toLowerCase();
                    const args = (no.argumentos || []).map((a) => avaliarPuro(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                    if (fn === 'isblank' || fn === 'isblankorerror') return args[0] === null || args[0] === undefined || String(args[0]).trim() === '';
                    if (fn === 'concat' || fn === 'concatenate') return args.map((x) => (x === null || x === undefined ? '' : String(x))).join('');
                    if (fn === 'coalesce') return args.find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '';
                    if (fn === 'str.trim') return String(args[0] ?? '').trim();
                    if (fn === 'str.upper') return String(args[0] ?? '').toUpperCase();
                    if (fn === 'str.lower') return String(args[0] ?? '').toLowerCase();
                    if (fn === 'str.len') return String(args[0] ?? '').length;
                    if (fn === 'tonumber') return Number(String(args[0] ?? 0).replace(',', '.')) || 0;
                    if (fn === 'tostring') return String(args[0] ?? '');
                    return null;
                }
                return null;
            };

            const criarEnvHibridoV8 = () => ({
                slots: slotsLocais,
                get: (nm) => lerVar(nm, -1),
                set: (nm, val) => gravarVar(nm, val, -1),
                range: (a, b) => {
                    const i0 = Math.trunc(Number(a) || 0), i1 = Math.trunc(Number(b) || 0), s = i0 <= i1 ? 1 : -1, out = [];
                    for (let k = i0; s > 0 ? k <= i1 : k >= i1; k += s) { out.push(k); if (out.length >= 2000) break; }
                    return out;
                },
                tickSync: () => {
                    if (this._pausado || (signal && signal.aborted)) throw { __bailoutPausa: true };
                    passos++;
                    if (passos > this._limiteNos) throw Object.assign(new Error(`Limite de segurança de ${this._limiteNos} nós excedido.`), { codigo: 'AST_LOOP_INFINITO' });
                    if (maxGas > 0 && ++gasUsado > maxGas) throw Object.assign(new Error(`Cota de Gas excedida (${maxGas} nós).`), { codigo: 'AST_GAS_ESGOTADO' });
                }
            });

            const executarMetodoClasse = async (metAst, instancia, callArgs = []) => {
                pilhaEscopos.push(Object.create(null));
                pilhaThis.push(instancia);
                profundidadeExecucao++;
                const nmMetHier = `${(instancia && instancia.__classe) || 'Obj'}.${metAst.nome || 'metodo'}`;
                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                    this.notificarUi('CALL_ENTER', { rotina: nmMetHier, profundidade: profundidadeExecucao, linha: (metAst.loc && metAst.loc.linha) || 0 }, opcoes);
                }
                const params = Array.isArray(metAst.parametros) ? metAst.parametros : [];
                for (let pi = 0; pi < params.length; pi++) topoLocal()[params[pi]] = callArgs[pi];
                try {
                    const rMet = await avaliarNo(metAst.corpo);
                    if (!repetindoSemPausar && (this._pausado || (this._modoDepuracao && this._acaoPasso === 'into')) && this._acaoPasso !== 'run') {
                        this._pausado = true;
                        this._profundidadeAtual = profundidadeExecucao;
                        await this._aguardarSePausado({
                            passo: passos,
                            noId: (metAst.noId || 0) + 910000,
                            tipoNo: 'FimFuncao',
                            ehFimFuncao: true,
                            linha: (metAst.loc && metAst.loc.linha) || 0,
                            profundidade: profundidadeExecucao,
                            podeVoltar: false,
                            trecho: `} // Fim de ${metAst.nome || 'método'}() (no-op) — inspecione locais antes de sair`,
                            contextoLinhas: montarContextoLinhasDebug((metAst.loc && metAst.loc.linha) || 0, true, `} // Fim de ${metAst.nome || 'método'}() (no-op)`),
                            vars: exportarVars(),
                            varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                        }, opcoes);
                    }
                    return (rMet && typeof rMet === 'object' && rMet.__sig === SINAL_RETORNO) ? rMet.valor : rMet;
                } finally {
                    if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                        this.notificarUi('CALL_EXIT', { rotina: nmMetHier, profundidade: profundidadeExecucao }, opcoes);
                    }
                    profundidadeExecucao = Math.max(0, profundidadeExecucao - 1);
                    pilhaThis.pop();
                    pilhaEscopos.pop();
                }
            };

            const CLASSES_ERRO_NATIVAS = new Set(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TimeoutError', 'AutomationError', 'Exception', 'ValueError', 'RuntimeError']);
            const criarErroEstruturado = (msg, tipo = 'AutomationError', codigo = 'AST_ERRO') => {
                const texto = String(msg ?? '');
                return {
                    __marcaErro: true,
                    message: texto,
                    type: String(tipo || 'AutomationError'),
                    codigo: String(codigo || 'AST_ERRO'),
                    timestamp: Date.now(),
                    toString() { return this.message; },
                    valueOf() { return this.message; }
                };
            };

            const instanciarClasse = async (nomeCls, argsCtor = []) => {
                if (CLASSES_ERRO_NATIVAS.has(nomeCls)) {
                    return criarErroEstruturado(argsCtor[0] !== undefined ? argsCtor[0] : nomeCls, nomeCls, 'AST_THROW_SCRIPT');
                }
                const defCls = tabelaClasses.get(nomeCls);
                if (!defCls) throw Object.assign(new Error(`Classe "${nomeCls}" não declarada.`), { codigo: 'OO_CLASSE_INEXISTENTE' });
                const inst = { __marcaInstancia: true, __classe: nomeCls };
                const cadeia = [];
                let cur = defCls;
                const visit = new Set();
                while (cur && !visit.has(cur.nome)) {
                    visit.add(cur.nome);
                    cadeia.unshift(cur);
                    cur = cur.classePai ? tabelaClasses.get(cur.classePai) : null;
                }
                let ctorAst = null;
                cadeia.forEach((clsDef) => {
                    (clsDef.metodos || []).forEach((m) => {
                        if (m.nome === 'constructor' || m.nome === '__init__') ctorAst = m;
                        else inst[m.nome] = async (...mArgs) => await executarMetodoClasse(m, inst, mArgs);
                    });
                });
                if (ctorAst) await executarMetodoClasse(ctorAst, inst, argsCtor);
                return inst;
            };

            /* ADR-080: Vinculação recursiva de padrões (Destructuring Object/Array, Rest '...x', Default '= v') */
            const vincularPadrao = async (padrao, valor, envAlvo, ehConst = false) => {
                if (!padrao) return;
                if (typeof padrao === 'string') {
                    envAlvo.definir(limparNm(padrao), valor, ehConst);
                    return;
                }
                switch (padrao.kind) {
                    case 'id':
                        envAlvo.definir(limparNm(padrao.name), valor, ehConst);
                        return;
                    case 'default': {
                        const valFinal = valor === undefined ? (await avaliarNo(padrao.right)) : valor;
                        await vincularPadrao(padrao.left, valFinal, envAlvo, ehConst);
                        return;
                    }
                    case 'object': {
                        if (valor === null || valor === undefined) {
                            throw Object.assign(new TypeError('Não é possível desestruturar null ou undefined.'), { codigo: 'AST_DESTRUCTURE_NULL' });
                        }
                        const usadas = new Set();
                        const propsP = Array.isArray(padrao.properties) ? padrao.properties : [];
                        for (let pi = 0; pi < propsP.length; pi++) {
                            const pr = propsP[pi];
                            if (!pr) continue;
                            if (pr.rest) {
                                const restObj = {};
                                Object.keys(valor).forEach((k) => { if (!usadas.has(k)) restObj[k] = valor[k]; });
                                envAlvo.definir(limparNm(pr.name), restObj, ehConst);
                            } else {
                                usadas.add(pr.key);
                                await vincularPadrao(pr.target, valor[pr.key], envAlvo, ehConst);
                            }
                        }
                        return;
                    }
                    case 'array': {
                        const iter = Array.from(valor || []);
                        const elsP = Array.isArray(padrao.elements) ? padrao.elements : [];
                        for (let ai = 0; ai < elsP.length; ai++) {
                            const elP = elsP[ai];
                            if (!elP) continue;
                            if (elP.kind === 'rest') {
                                envAlvo.definir(limparNm(elP.name), iter.slice(ai), ehConst);
                                break;
                            }
                            await vincularPadrao(elP, iter[ai], envAlvo, ehConst);
                        }
                        return;
                    }
                }
            };

            const vincularParametrosChamada = async (padroesParams, nomesParams, callArgs, envAlvo) => {
                if (Array.isArray(padroesParams) && padroesParams.length > 0) {
                    for (let pi = 0; pi < padroesParams.length; pi++) {
                        const pp = padroesParams[pi];
                        if (!pp) continue;
                        if (pp.kind === 'rest') {
                            envAlvo.definir(limparNm(pp.name), callArgs.slice(pi), false);
                            break;
                        }
                        await vincularPadrao(pp, callArgs[pi], envAlvo, false);
                    }
                    return;
                }
                const listaN = Array.isArray(nomesParams) ? nomesParams : [];
                for (let pi = 0; pi < listaN.length; pi++) {
                    envAlvo.definir(limparNm(listaN[pi]), callArgs[pi], false);
                }
            };

            /* ADR-085: Avaliador isolado por fibra (`dynFrame` UUID + `lexEnv`), 100% seguro em concorrência `Paralelo`/`Promise.all` */
            const criarAvaliadorFibra = (dynFrame = escopoDinamicoRaiz, lexEnv = ambienteRaiz) => {
                const envFibra = () => lexEnv;
                const lerVarF = (nm, sl = -1) => lerVar(nm, sl, dynFrame, lexEnv);
                const gravarVarF = (nm, vl, sl = -1, opG = null) => gravarVar(nm, vl, sl, opG, dynFrame, lexEnv);
                const destruirVarF = (nm) => destruirVar(nm, dynFrame, lexEnv);
                const avaliarNo = async (no) => {
                    dynFrameRecente = dynFrame;
                if (!no || typeof no !== 'object') return no;
                const sigTick = await tickDepuracaoESeguranca(no);
                if (sigTick === SINAL_VOLTAR_PASSO) return { __sig: SINAL_VOLTAR_PASSO };
                if (sigTick === SINAL_REPETIR_PASSO) return { __sig: SINAL_REPETIR_PASSO };

                /* ADR-055: MODO 2 HÍBRIDO (Tiered Execution 100% CWS-Safe — ZERO eval / ZERO new Function / ZERO sandbox)
                 * Se subárvore for pura síncrona (`isPureSync`) e sem pausa/breakpoint ativo, promove para closures nativas V8! */
                if (ehHibrido && !this._modoDepuracao && this._transpilador && no.isPureSync && !this._pausado && this._breakpoints.size === 0 && this._breakpointsNo.size === 0 && ['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico', 'Bloco'].includes(no.tipoNo)) {
                    let fnV8 = compiladosV8.get(no);
                    if (!fnV8) {
                        const h = (hitsNoPuro.get(no) || 0) + 1;
                        hitsNoPuro.set(no, h);
                        /* Laços puros síncronos promovem na 1ª entrada (ou após limiar em blocos repetidos) */
                        if (['Enquanto', 'FazerEnquanto', 'Para', 'ParaClassico'].includes(no.tipoNo) || h >= limiarQuente) {
                            fnV8 = this._transpilador.compilarSubarvorePuraV8(no);
                            if (fnV8) {
                                compiladosV8.set(no, fnV8);
                                no.especializacao = 'V8_NATIVO_CSP_SAFE';
                                promocoesHibridas++;
                            }
                        }
                    }
                    if (fnV8) {
                        try {
                            execucoesV8Diretas++;
                            const rV8 = fnV8(criarEnvHibridoV8());
                            if (rV8 && typeof rV8 === 'object' && rV8.__s) {
                                const desc = String(rV8.__s);
                                if (desc.includes('RET')) return { __sig: SINAL_RETORNO, valor: rV8.valor };
                                if (desc.includes('BRK')) return { __sig: SINAL_BREAK };
                                if (desc.includes('CNT')) return { __sig: SINAL_CONTINUE };
                            }
                            return rV8;
                        } catch (errV8) {
                            if (errV8 && errV8.__bailoutPausa) {
                                bailoutsParaCamada1++;
                                /* ADR-064: Bailout imediato com pausa real na Camada 1 (evita re-executar laço antes de pausar) */
                                if (this._abortadoManual || (signal && signal.aborted)) {
                                    throw Object.assign(new Error('Execução abortada durante bailout híbrido.'), { codigo: 'AST_ABORTADO' });
                                }
                                if (this._pausado) {
                                    await this._aguardarSePausado({
                                        passo: passos,
                                        noId: no.noId || 0,
                                        tipoNo: no.tipoNo,
                                        linha: (no.loc && no.loc.linha) || 0,
                                        motivo: 'bailout_hibrido',
                                        vars: exportarVars(),
                                        varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                                    }, opcoes);
                                }
                            } else {
                                throw errV8;
                            }
                        }
                    }
                }

                switch (no.tipoNo) {
                    case 'Programa':
                    case 'Bloco': {
                        const stmts = no.corpo || [];
                        const checkpoints = [];
                        let ult = undefined;
                        let i = 0;
                        const prevPodeVoltar = podeVoltarNoBlocoAtual;
                        const abriuEscopoBloco = Boolean(no.tipoNo === 'Bloco' && no.escopoProprio);
                        const avaliarNoBloco = abriuEscopoBloco ? criarAvaliadorFibra(dynFrame, lexEnv.estender()) : avaliarNo;
                        try {
                            while (i < stmts.length) {
                                podeVoltarNoBlocoAtual = i > 0;
                                if (!checkpoints[i]) checkpoints[i] = capturarEstadoDebug();
                                const r = await avaliarNo(stmts[i]);
                                if (r && typeof r === 'object' && r.__sig === SINAL_VOLTAR_PASSO) {
                                    if (i > 0) {
                                        i--;
                                        if (checkpoints[i]) restaurarEstadoDebug(checkpoints[i]);
                                        checkpoints.length = i + 1;
                                    } else if (checkpoints[0]) {
                                        restaurarEstadoDebug(checkpoints[0]);
                                    }
                                    this._pausado = true;
                                    this._acaoPasso = 'into';
                                    continue;
                                }
                                if (r && typeof r === 'object' && r.__sig === SINAL_REPETIR_PASSO) {
                                    if (i > 0) {
                                        const idxRep = i - 1;
                                        if (checkpoints[idxRep]) restaurarEstadoDebug(checkpoints[idxRep]);
                                        repetindoSemPausar = true;
                                        try {
                                            await avaliarNo(stmts[idxRep]);
                                        } finally {
                                            repetindoSemPausar = false;
                                        }
                                        checkpoints[i] = capturarEstadoDebug();
                                    } else if (checkpoints[0]) {
                                        restaurarEstadoDebug(checkpoints[0]);
                                    }
                                    this._pausado = true;
                                    this._acaoPasso = 'into';
                                    continue;
                                }
                                if (r && typeof r === 'object' && (r.__sig === SINAL_RETORNO || r.__sig === SINAL_BREAK || r.__sig === SINAL_CONTINUE)) {
                                    /* ADR-072: No modo Debug, antes de sair por `return` na rotina principal, pausa no epílogo no-op mantendo locais vivas */
                                    if (no.tipoNo === 'Programa' && r.__sig === SINAL_RETORNO && !repetindoSemPausar && (this._pausado || this._modoDepuracao) && this._acaoPasso !== 'run') {
                                        this._pausado = true;
                                        this._profundidadeAtual = profundidadeExecucao;
                                        const lnFimR = (stmts[i] && stmts[i].loc && stmts[i].loc.linha) || (linhasCodigoFonte.length || 1);
                                        const decFimR = await this._aguardarSePausado({
                                            passo: passos,
                                            noId: (no.noId || 0) + 900000,
                                            tipoNo: 'FimFuncao',
                                            ehFimFuncao: true,
                                            linha: lnFimR,
                                            profundidade: profundidadeExecucao,
                                            podeVoltar: true,
                                            trecho: '} // Fim da rotina (no-op) — inspecione alterações finais',
                                            contextoLinhas: montarContextoLinhasDebug(lnFimR, true),
                                            vars: exportarVars(),
                                            varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                                        }, opcoes);
                                        if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada no epílogo.'), { codigo: 'AST_ABORTADO' });
                                        if (decFimR === 'back') {
                                            if (checkpoints[i]) restaurarEstadoDebug(checkpoints[i]);
                                            checkpoints.length = i + 1;
                                            this._pausado = true;
                                            this._acaoPasso = 'into';
                                            continue;
                                        }
                                        if (decFimR === 'repeat') {
                                            if (checkpoints[i]) restaurarEstadoDebug(checkpoints[i]);
                                            repetindoSemPausar = true;
                                            try { await avaliarNo(stmts[i]); } finally { repetindoSemPausar = false; }
                                            this._pausado = true;
                                            this._acaoPasso = 'into';
                                            continue;
                                        }
                                    }
                                    return r;
                                }
                                ult = r;
                                i++;
                                /* ADR-072: Após executar a última linha do Programa em modo Debug, pausa no epílogo no-op sem sair da função! */
                                if (no.tipoNo === 'Programa' && i === stmts.length && stmts.length > 0 && !repetindoSemPausar && (this._pausado || this._modoDepuracao) && this._acaoPasso !== 'run') {
                                    this._pausado = true;
                                    this._profundidadeAtual = profundidadeExecucao;
                                    const lnUlt = (stmts[stmts.length - 1] && stmts[stmts.length - 1].loc && stmts[stmts.length - 1].loc.linha) || (linhasCodigoFonte.length || 1);
                                    const decEpi = await this._aguardarSePausado({
                                        passo: passos,
                                        noId: (no.noId || 0) + 900000,
                                        tipoNo: 'FimFuncao',
                                        ehFimFuncao: true,
                                        linha: lnUlt,
                                        profundidade: profundidadeExecucao,
                                        podeVoltar: true,
                                        trecho: '} // Fim da rotina (no-op) — inspecione alterações finais',
                                        contextoLinhas: montarContextoLinhasDebug(lnUlt, true),
                                        vars: exportarVars(),
                                        varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                                    }, opcoes);
                                    if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada no epílogo.'), { codigo: 'AST_ABORTADO' });
                                    if (decEpi === 'back') {
                                        i = stmts.length - 1;
                                        if (checkpoints[i]) restaurarEstadoDebug(checkpoints[i]);
                                        checkpoints.length = i + 1;
                                        this._pausado = true;
                                        this._acaoPasso = 'into';
                                        continue;
                                    }
                                    if (decEpi === 'repeat') {
                                        const idxUlt = stmts.length - 1;
                                        if (checkpoints[idxUlt]) restaurarEstadoDebug(checkpoints[idxUlt]);
                                        repetindoSemPausar = true;
                                        try { ult = await avaliarNo(stmts[idxUlt]); } finally { repetindoSemPausar = false; }
                                        this._pausado = true;
                                        this._acaoPasso = 'into';
                                        i = idxUlt;
                                        continue;
                                    }
                                }
                            }
                        } finally {
                            /* Escopo do bloco encerrado automaticamente com avaliarNoBloco */
                            podeVoltarNoBlocoAtual = prevPodeVoltar;
                        }
                        return ult;
                    }
                    case 'InstrucaoDesabilitada': return undefined;
                    case 'Literal': return no.valor;
                    case 'Identificador': return lerVarF(no.nome, typeof no.slotLocal === 'number' ? no.slotLocal : -1);
                    case 'AcessoMembro': {
                        const obj = await avaliarNo(no.objeto);
                        const prop = no.computado ? await avaliarNo(no.propriedade) : no.propriedade;
                        const propStr = String(prop ?? '');
                        if (BLOCKLIST_PROPS_PERIGOSAS.has(propStr) || (obj === globalThis && BLOCKLIST_GLOBAIS_PROIBIDOS.has(propStr))) {
                            throw Object.assign(new Error(`Acesso à propriedade restrita "${propStr}" bloqueado pela política MV3.`), { name: 'SecurityError', codigo: 'AST_PROP_PROIBIDA' });
                        }
                        const shape = obj == null ? 'null' : (Array.isArray(obj) ? 'Array' : (typeof obj === 'object' ? Object.keys(obj).slice(0, 5).join(',') : typeof obj));
                        registrarEspecializacao(no, `${shape}.${propStr}`);
                        if (obj == null) return undefined;
                        if (obj.__marcaGetters && obj.__marcaGetters.has(propStr)) {
                            return await obj.__marcaGetters.get(propStr).call(obj);
                        }
                        const protoObj = Object.getPrototypeOf(obj);
                        if (protoObj && protoObj.__marcaGetters && protoObj.__marcaGetters.has(propStr)) {
                            return await protoObj.__marcaGetters.get(propStr).call(obj);
                        }
                        return obj[prop];
                    }
                    case 'DeclaracaoVar': {
                        const v = no.inicializador ? await avaliarNo(no.inicializador) : undefined;
                        const ehConstDecl = Boolean(no.constante || no.kind === 'const');
                        if (no.padrao && no.padrao.kind && no.padrao.kind !== 'id') {
                            await vincularPadrao(no.padrao, v, envFibra(), ehConstDecl);
                            return v;
                        }
                        const ehLex = Boolean(no.escopoLexico || ehConstDecl || no.kind === 'let');
                        if (ehLex) {
                            gravarVarF(no.nome, v, -1, { declaracaoLexica: true, constante: ehConstDecl });
                        } else {
                            gravarVarF(no.nome, v, typeof no.slotLocal === 'number' ? no.slotLocal : -1);
                        }
                        return v;
                    }
                    case 'Atribuicao': {
                        if (no.alvo && no.alvo.tipoNo === 'AcessoMembro') {
                            emExpressaoInterna++; let objAlvo, propAlvo, valM;
                            try { objAlvo = await avaliarNo(no.alvo.objeto); propAlvo = no.alvo.computado ? await avaliarNo(no.alvo.propriedade) : no.alvo.propriedade; valM = await avaliarNo(no.valor); } finally { emExpressaoInterna--; }
                            const pStr = String(propAlvo ?? '');
                            if (pStr === '__proto__' || pStr === 'prototype' || pStr === 'constructor') {
                                throw Object.assign(new Error(`Escrita na propriedade restrita "${pStr}" bloqueada.`), { name: 'SecurityError', codigo: 'AST_PROP_PROIBIDA' });
                            }
                            if (objAlvo && (typeof objAlvo === 'object' || typeof objAlvo === 'function')) {
                                if (no.operador && no.operador !== '=') {
                                    const curM = (objAlvo.__marcaGetters && objAlvo.__marcaGetters.has(pStr))
                                        ? await objAlvo.__marcaGetters.get(pStr).call(objAlvo)
                                        : objAlvo[propAlvo];
                                    if (no.operador === '+=') valM = (typeof curM === 'string' || typeof valM === 'string') ? (String(curM ?? '') + String(valM ?? '')) : (Number(curM || 0) + Number(valM || 0));
                                    else if (no.operador === '-=') valM = Number(curM || 0) - Number(valM || 0);
                                else if (no.operador === '&=') valM = String(curM ?? '') + String(valM ?? '');
                                else if (no.operador === '%=') valM = Number(curM || 0) % Number(valM || 1);
                                else if (no.operador === '^=' || no.operador === '**=') valM = Math.pow(Number(curM || 0), Number(valM || 0));
                                    else if (no.operador === '*=') valM = Number(curM || 0) * Number(valM || 0);
                                    else if (no.operador === '/=') valM = Number(valM) !== 0 ? (Number(curM || 0) / Number(valM)) : 0;
                                }
                                const protoAlv = Object.getPrototypeOf(objAlvo);
                                if (objAlvo.__marcaSetters && objAlvo.__marcaSetters.has(pStr)) {
                                    await objAlvo.__marcaSetters.get(pStr).call(objAlvo, valM);
                                } else if (protoAlv && protoAlv.__marcaSetters && protoAlv.__marcaSetters.has(pStr)) {
                                    await protoAlv.__marcaSetters.get(pStr).call(objAlvo, valM);
                                } else {
                                    const valAntProp = objAlvo[propAlvo];
                                    objAlvo[propAlvo] = valM;
                                    const nmBaseObj = achatar(no.alvo.objeto);
                                    if (nmBaseObj) registrarMudancaVariavel('contexto', `${nmBaseObj}.${pStr}`, valAntProp, valM);
                                }
                            }
                            return valM;
                        }
                        const alvoNm = achatar(no.alvo), sl = typeof no.slotLocal === 'number' ? no.slotLocal : -1;
                        emExpressaoInterna++; let val;
                        try { val = await avaliarNo(no.valor); } finally { emExpressaoInterna--; }
                        if (no.operador && no.operador !== '=') {
                            const cur = lerVarF(alvoNm, sl);
                            if (no.operador === '+=') val = (typeof cur === 'string' || typeof val === 'string') ? (String(cur ?? '') + String(val ?? '')) : (Number(cur || 0) + Number(val || 0));
                            else if (no.operador === '-=') val = Number(cur || 0) - Number(val || 0);
                            else if (no.operador === '&=') val = String(cur ?? '') + String(val ?? '');
                            else if (no.operador === '%=') val = Number(cur || 0) % Number(val || 1);
                            else if (no.operador === '^=' || no.operador === '**=') val = Math.pow(Number(cur || 0), Number(val || 0));
                            else if (no.operador === '*=') val = Number(cur || 0) * Number(val || 0);
                            else if (no.operador === '/=') val = Number(val) !== 0 ? (Number(cur || 0) / Number(val)) : 0;
                        }
                        gravarVarF(alvoNm, val, sl);
                        return val;
                    }
                    case 'FormulaReativa': {
                        if (motorReativo) {
                            const valComp = motorReativo.computado(no.alvo, no.dependencias || [], () => avaliarPuro(no.expressao));
                            escopoContexto[no.alvo] = valComp;
                            motorReativo.observar(no.alvo, (nv) => { escopoContexto[no.alvo] = nv; });
                            return valComp;
                        }
                        const vFb = avaliarPuro(no.expressao); gravarVarF(no.alvo, vFb); return vFb;
                    }
                    case 'ExpressaoUnaria': {
                        const a = await avaliarNo(no.argumento);
                        if (no.operador === '!' || no.operador === 'not' || no.operador === 'nao') return !a;
                        if (no.operador === '-') return -Number(a);
                        if (no.operador === '+') return +Number(a);
                        if (no.operador === 'typeof') return typeof a;
                        return a;
                    }
                    case 'ExpressaoBinaria': {
                        if (no.operador === '->') {
                            const valPipe = await avaliarNo(no.esquerda);
                            const alvoNm = (no.direita && (no.direita.nome || no.direita.valor || no.direita.lexema)) ? String(no.direita.nome || no.direita.valor || no.direita.lexema).replace(/^(?:\$\$_?|\$__?|\$_?)/, '') : '';
                            if (alvoNm) {
                                try {
                                    if (typeof escopoAtual !== 'undefined' && escopoAtual && typeof escopoAtual.definir === 'function') {
                                        escopoAtual.definir(alvoNm, valPipe);
                                    }
                                } catch (_) { }
                            }
                            return valPipe;
                        }
                        if (no.operador === '|>' || no.operador === '|') {
                            const valEnt = await avaliarNo(no.esquerda);
                            const PipeSync = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                            const PipeAsync = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngineAsync) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngineAsync) || null;
                            let fnPipeNome = '';
                            let fnPipeArgs = [];
                            if (no.direita && no.direita.tipoNo === 'Identificador') {
                                fnPipeNome = String(no.direita.nome || '').trim();
                            } else if (no.direita && no.direita.tipoNo === 'ChamadaFuncao' && no.direita.chamado && no.direita.chamado.tipoNo === 'Identificador') {
                                fnPipeNome = String(no.direita.chamado.nome || '').trim();
                                for (let iaP = 0; iaP < (no.direita.argumentos || []).length; iaP++) {
                                    fnPipeArgs.push(await avaliarNo(no.direita.argumentos[iaP]));
                                }
                            }
                            if (fnPipeNome) {
                                if (PipeSync && typeof PipeSync.operacaoPermitidaNoManifest === 'function') {
                                    const gAst = PipeSync.operacaoPermitidaNoManifest(fnPipeNome);
                                    if (!gAst.permitida) {
                                        throw new Error(`Função "${fnPipeNome}" desabilitada dinamicamente pelo manifest.json (requer permissão: ${gAst.faltantes.join(', ')}).`);
                                    }
                                }
                                if (PipeSync && typeof PipeSync.executarEstagio === 'function') {
                                    const rP = PipeSync.executarEstagio(valEnt, fnPipeNome, fnPipeArgs, {});
                                    if (rP !== undefined) return rP;
                                } else if (PipeSync && typeof PipeSync.executar === 'function') {
                                    const argStr = fnPipeArgs.map((x) => JSON.stringify(x)).join(', ');
                                    const rP = PipeSync.executar(valEnt, fnPipeArgs.length > 0 ? `${fnPipeNome}(${argStr})` : fnPipeNome, {});
                                    if (rP !== undefined) return rP;
                                }
                                if (PipeAsync && typeof PipeAsync.executarAsync === 'function') {
                                    return await PipeAsync.executarAsync(valEnt, exprStage, {});
                                }
                            }
                            return valEnt;
                        }
                        if (no.operador === '&&') { const a = await avaliarNo(no.esquerda); return a ? Boolean(await avaliarNo(no.direita)) : false; }
                        if (no.operador === '||') { const a = await avaliarNo(no.esquerda); return a ? true : Boolean(await avaliarNo(no.direita)); }
                        const a = await avaliarNo(no.esquerda), b = await avaliarNo(no.direita);
                        registrarEspecializacao(no, `${typeof a}${no.operador}${typeof b}`);
                        if (no.operador === '&') return String(a ?? '') + String(b ?? '');
                        if (no.operador === '+') { if (Array.isArray(a)) return Array.isArray(b) ? a.concat(b) : a.concat([b]); if (a instanceof Date) return new Date(a.getTime() + Number(b || 0) * 86400000); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); }
                        if (no.operador === '-') { if (Array.isArray(a)) { const rem = Array.isArray(b) ? b : [b]; return a.filter((x) => !rem.includes(x)); } if (a instanceof Date) return (b instanceof Date) ? (a.getTime() - b.getTime()) : new Date(a.getTime() - Number(b || 0) * 86400000); return (typeof a === 'string' && b) ? a.split(String(b)).join('') : (Number(a) - Number(b)); }
                        if (no.operador === '*') return (typeof a === 'string' && typeof b === 'number') ? a.repeat(Math.max(0, Math.trunc(b))) : (Number(a) * Number(b));
                        if (no.operador === '/') return Number(b) !== 0 ? (Number(a) / Number(b)) : 0;
                        if (no.operador === '%') return Number(b) !== 0 ? (Number(a) % Number(b)) : 0;
                        if (no.operador === '**') return Math.pow(Number(a), Number(b));
                        if (no.operador === '..') {
                            const i0 = Math.trunc(Number(a) || 0), i1 = Math.trunc(Number(b) || 0), stp = i0 <= i1 ? 1 : -1, arr = [];
                            for (let k = i0; stp > 0 ? k <= i1 : k >= i1; k += stp) { arr.push(k); if (arr.length >= 2000) break; }
                            return arr;
                        }
                        if (no.operador === '===') return a === b;
                        if (no.operador === '!==') return a !== b;
                        if (no.operador === '==') return a == b;
                        if (no.operador === '!=' || no.operador === '<>') return a != b;
                        if (no.operador === '~') return String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase());
                        if (no.operador === '^') return String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '<') return a < b;
                        if (no.operador === '<=') return a <= b;
                        if (no.operador === '>') return a > b;
                        if (no.operador === '>=') return a >= b;
                        if (no.operador === '??') return (a !== null && a !== undefined) ? a : b;
                        if (no.operador === '?:') return a ? a : b;
                        return null;
                    }
                    case 'Chamada': {
                        const avaliarArgsChamada = async () => {
                            const resA = [];
                            for (let i = 0; i < (no.argumentos || []).length; i++) {
                                const argN = no.argumentos[i];
                                if (argN && argN.tipoNo === 'Espalhamento') {
                                    const sprVal = await avaliarNo(argN.argumento);
                                    if (sprVal != null && typeof sprVal[Symbol.iterator] === 'function') {
                                        resA.push(...sprVal);
                                    }
                                } else {
                                    resA.push(await avaliarNo(argN && argN.tipoNo === 'ArgumentoNomeado' ? argN.valor : argN));
                                }
                            }
                            return resA;
                        };
                        /* 1) Chamada super(...) dentro de construtor de subclasse */
                        if (no.chamado && no.chamado.tipoNo === 'ReferenciaSuper') {
                            const supObj = envFibra().obter('super');
                            if (!supObj.encontrado || typeof supObj.valor !== 'function') {
                                throw Object.assign(new SyntaxError('super() só pode ser chamado dentro de uma subclasse.'), { codigo: 'OO_SUPER_INVALIDO' });
                            }
                            const argsSup = await avaliarArgsChamada();
                            return await supObj.valor(...argsSup);
                        }
                        const nomeFn = achatar(no.chamado);
                        /* 2) Pontes WIT/FFI têm precedência quando o caminho completo corresponde (ex.: web.click, dom.watchObject) */
                        if (nomeFn && ((this._ponteWit && this._ponteWit.possui(nomeFn)) || (this._ffi && this._ffi.possui(nomeFn)))) {
                            const argsWit = await avaliarArgsChamada();
                            registrarEspecializacao(no, `call:${nomeFn}`);
                            if (this._ponteWit && this._ponteWit.possui(nomeFn)) return await this._ponteWit.invocarWit(nomeFn, argsWit, { contextoId, signal, capabilities, bus: busAtivo });
                            return await this._ffi.invocar(nomeFn, argsWit, { contextoId, signal });
                        }
                        /* 3) Chamada de método em objeto (DOM/Web API, super.metodo(), instância de classe, Array/String/Math) preservando `this`! */
                        if (no.chamado && no.chamado.tipoNo === 'AcessoMembro') {
                            const objRec = await avaliarNo(no.chamado.objeto);
                            const propMet = no.chamado.computado ? await avaliarNo(no.chamado.propriedade) : no.chamado.propriedade;
                            const propMetStr = String(propMet ?? '');
                            if (BLOCKLIST_PROPS_PERIGOSAS.has(propMetStr) || (objRec === globalThis && BLOCKLIST_GLOBAIS_PROIBIDOS.has(propMetStr))) {
                                throw Object.assign(new Error(`Chamada bloqueada ao método restrito "${propMetStr}".`), { name: 'SecurityError', codigo: 'AST_PROP_PROIBIDA' });
                            }
                            if (objRec != null) {
                                const fnMet = objRec[propMet];
                                if (typeof fnMet === 'function') {
                                    if (fnMet === Function) {
                                        throw Object.assign(new Error('Execução de Function() bloqueada pela política CSP MV3.'), { name: 'SecurityError', codigo: 'AST_CHAMADA_PROIBIDA' });
                                    }
                                    const argsM = await avaliarArgsChamada();
                                    registrarEspecializacao(no, `method:${propMetStr}`);
                                    const ehAcaoDom = /^(?:querySelector|querySelectorAll|getElementById|click|focus|blur|submit|dispatchEvent|scrollIntoView)$/.test(propMetStr);
                                    const tDom0 = ehAcaoDom ? Date.now() : 0;
                                    try {
                                        const rDom = await fnMet.apply(objRec, argsM);
                                        if (ehAcaoDom) {
                                            const selD = typeof argsM[0] === 'string' ? argsM[0].slice(0, 120) : (objRec && objRec.tagName ? `<${String(objRec.tagName).toLowerCase()}${objRec.id ? '#' + objRec.id : ''}>` : '');
                                            const traceObj = { action: propMetStr, selector: selD, status: (propMetStr.startsWith('query') && !rDom) ? 'fail' : 'ok', durationMs: Math.max(0, Date.now() - tDom0) };
                                            if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('DOM.actionTrace', traceObj);
                                            if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') this.notificarUi('DOM_ACTION_TRACE', traceObj, opcoes);
                                        }
                                        return rDom;
                                    } catch (eDom) {
                                        if (ehAcaoDom) {
                                            const traceErr = { action: propMetStr, selector: typeof argsM[0] === 'string' ? argsM[0].slice(0, 120) : '', status: 'fail', durationMs: Math.max(0, Date.now() - tDom0), erro: String((eDom && eDom.message) || eDom) };
                                            if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('DOM.actionTrace', traceErr);
                                            if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') this.notificarUi('DOM_ACTION_TRACE', traceErr, opcoes);
                                        }
                                        throw eDom;
                                    }
                                }
                                if (objRec.__marcaInstancia) {
                                    throw Object.assign(new Error(`Método "${propMetStr}" não encontrado na instância de "${objRec.__classe}".`), { codigo: 'OO_METODO_INEXISTENTE' });
                                }
                            }
                        }
                        const argsAval = await avaliarArgsChamada();
                        /* 4) Expressão chamável / Closure léxica / Classe JS / Helper global */
                        if (no.chamado && no.chamado.tipoNo === 'Identificador') {
                            const nmIdCall = limparNm(no.chamado.nome);
                            if (BLOCKLIST_GLOBAIS_PROIBIDOS.has(nmIdCall)) {
                                throw Object.assign(new Error(`Chamada bloqueada à função restrita "${nmIdCall}()".`), { name: 'SecurityError', codigo: 'AST_CHAMADA_PROIBIDA' });
                            }
                            const valLexCall = lerVarF(nmIdCall);
                            if (typeof valLexCall === 'function') {
                                if (valLexCall === Function) {
                                    throw Object.assign(new Error('Execução de Function() bloqueada pela política CSP MV3.'), { name: 'SecurityError', codigo: 'AST_CHAMADA_PROIBIDA' });
                                }
                                if (valLexCall.__marcaClasseCtor) {
                                    const instCall = new valLexCall(...argsAval);
                                    return (instCall && typeof instCall.then === 'function') ? await instCall : instCall;
                                }
                                if (typeof valLexCall.__marcaInvocarComDyn === 'function') {
                                    return await valLexCall.__marcaInvocarComDyn(dynFrame, undefined, argsAval);
                                }
                                return await valLexCall(...argsAval);
                            }
                            if (tabelaClasses.has(nmIdCall)) {
                                return await instanciarClasse(nmIdCall, argsAval);
                            }
                        } else if (no.chamado && no.chamado.tipoNo !== 'AcessoMembro') {
                            const fnDin = await avaliarNo(no.chamado);
                            if (typeof fnDin === 'function') {
                                if (fnDin === Function) {
                                    throw Object.assign(new Error('Execução de Function() bloqueada pela política CSP MV3.'), { name: 'SecurityError', codigo: 'AST_CHAMADA_PROIBIDA' });
                                }
                                if (typeof fnDin.__marcaInvocarComDyn === 'function') {
                                    return await fnDin.__marcaInvocarComDyn(dynFrame, undefined, argsAval);
                                }
                                return await fnDin(...argsAval);
                            }
                            throw Object.assign(new TypeError('Expressão invocada não é uma função.'), { codigo: 'AST_NAO_CHAMAVEL' });
                        }
                        registrarEspecializacao(no, `call:${nomeFn}`);
                        const fnLow = nomeFn.toLowerCase();
                        if (fnLow === 'concat' || fnLow === 'concatenate') return argsAval.map((x) => (x === null || x === undefined ? '' : String(x))).join('');
                        if (fnLow === 'coalesce') return argsAval.find((x) => x !== null && x !== undefined && String(x).trim() !== '') ?? '';
                        if (fnLow === 'isblank' || fnLow === 'isblankorerror') return argsAval[0] === null || argsAval[0] === undefined || String(argsAval[0]).trim() === '';
                        if (fnLow === 'log') return argsAval.map((x) => (x && x.__marcaErro ? x.message : String(x ?? ''))).join(' ');
                        if (fnLow === 'stop' || fnLow === 'exit') throw Object.assign(new Error(String(argsAval[0] || 'Automação encerrada por stop()')), { codigo: 'AST_STOP_APP', stopApp: true });
                        if (fnLow === 'checkstop') { if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada pelo usuário.'), { codigo: 'AST_ABORTADO' }); return false; }
                        if (fnLow === 'status') { if (typeof opcoes.onStatus === 'function') { try { opcoes.onStatus(String(argsAval[0] || '')); } catch (_) { } } return String(argsAval[0] || ''); }
                        /* ADR-085: Destruição explícita, locais dinâmicas UUID, Variáveis de Ambiente e Stdlib Crypto/JS hospedeiro */
                        if (fnLow === 'var.destroy' || fnLow === 'unset' || fnLow === 'destroy' || fnLow === 'destruir') {
                            return destruirVarF(argsAval[0]);
                        }
                        if (fnLow === 'var.local') {
                            gravarVarF(argsAval[0], argsAval[1], -1, { declaracaoDinamicaLocal: true, constante: Boolean(argsAval[2]) });
                            return argsAval[1];
                        }
                        if (fnLow === 'var.exists' || fnLow === 'isset') {
                            return lerVarF(argsAval[0]) !== undefined;
                        }
                        if (fnLow === 'var.uuid') {
                            const rU = dynFrame ? dynFrame.obter(limparNm(argsAval[0])) : { encontrado: false };
                            return rU.encontrado ? rU.uuidKey : '';
                        }
                        if (fnLow === 'var.heapsize') {
                            return heapLocaisUuid.size;
                        }
                        if (fnLow === 'var.history') {
                            const hAll = exportarHistoricoMudancas();
                            if (argsAval[0]) {
                                const alvoH = limparNm(argsAval[0]);
                                return Object.values(hAll).find((x) => x && x.nome === alvoH) || null;
                            }
                            return hAll;
                        }
                        if (fnLow === 'const.set' || fnLow === 'const.define') {
                            return definirConstanteImutavel(argsAval[0], argsAval[1]);
                        }
                        if (fnLow === 'const.get') {
                            const kC = limparNm(argsAval[0]).replace(/^const\./i, '');
                            return Object.prototype.hasOwnProperty.call(escopoConstantes, kC) ? escopoConstantes[kC] : (argsAval[1] !== undefined ? argsAval[1] : undefined);
                        }
                        if (fnLow === 'const.has') {
                            const kC = limparNm(argsAval[0]).replace(/^const\./i, '');
                            return Object.prototype.hasOwnProperty.call(escopoConstantes, kC);
                        }
                        if (fnLow === 'const.all') {
                            return Object.assign({}, escopoConstantes);
                        }
                        if (fnLow === 'env.get') {
                            const kE = String(argsAval[0] || '').trim();
                            return Object.prototype.hasOwnProperty.call(escopoAmbiente, kE) ? escopoAmbiente[kE] : (argsAval[1] !== undefined ? argsAval[1] : undefined);
                        }
                        if (fnLow === 'env.has') {
                            return Object.prototype.hasOwnProperty.call(escopoAmbiente, String(argsAval[0] || '').trim());
                        }
                        if (fnLow === 'env.all') {
                            return Object.assign({}, escopoAmbiente);
                        }
                        if (fnLow === 'env.set') {
                            const kE = String(argsAval[0] || '').trim();
                            if (!kE || chavesAmbienteSistema.has(kE)) return false;
                            escopoAmbiente[kE] = argsAval[1];
                            return true;
                        }
                        if (stdlibFuncoes.has(fnLow)) {
                            return await stdlibFuncoes.get(fnLow)(argsAval);
                        }
                        if (typeof opcoes.resolverSubrotina === 'function') {
                            const subSpec = await opcoes.resolverSubrotina(nomeFn, argsAval);
                            if (subSpec && subSpec.unidadeIrAst && subSpec.unidadeIrAst.raiz) {
                                const nomeSub = String(subSpec.nome || nomeFn);
                                const prevCodBruto = codigoFonteBruto;
                                const prevLinhasSrc = linhasCodigoFonte;
                                const prevRotinaNm = rotinaAtualNome;
                                const prevCallLen = callStack.length;
                                const dynSub = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, nomeSub);
                                const lexSub = lexEnv.estender();
                                pilhaEscopos.push(Object.create(null));
                                if (Array.isArray(subSpec.variaveisLocais)) {
                                    subSpec.variaveisLocais.forEach((vl) => {
                                        if (vl && vl.nome) dynSub.definir(limparNm(vl.nome), vl.valor !== undefined ? vl.valor : '', false);
                                    });
                                }
                                profundidadeExecucao++;
                                const tSubFrame0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                                callStack.push({ frameId: ++frameSeq, name: nomeSub, rotina: nomeSub, file: nomeSub, line: 1, linha: 1, coluna: 1, env: envFibra(), inicioMs: Date.now() });
                                codigoFonteBruto = String(subSpec.codigoFonte || '');
                                linhasCodigoFonte = codigoFonteBruto ? codigoFonteBruto.split(/\r?\n/) : [];
                                rotinaAtualNome = nomeSub;
                                enviouCodigoFonteUi = false;
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                    this.notificarUi('CALL_ENTER', {
                                        rotina: nomeSub,
                                        profundidade: profundidadeExecucao,
                                        linha: (no.loc && no.loc.linha) || 0,
                                        args: argsAval.map(snapshotCurto),
                                        codigoFonte: codigoFonteBruto
                                    }, opcoes);
                                }
                                let retSub = undefined;
                                try {
                                    const rSub = await criarAvaliadorFibra(dynSub, lexSub)(subSpec.unidadeIrAst.raiz);
                                    retSub = (rSub && typeof rSub === 'object' && rSub.__sig === SINAL_RETORNO) ? rSub.valor : rSub;
                                    return retSub;
                                } finally {
                                    if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                        this.notificarUi('CALL_EXIT', {
                                            rotina: nomeSub,
                                            profundidade: profundidadeExecucao,
                                            retorno: snapshotCurto(retSub),
                                            codigoFonte: prevCodBruto
                                        }, opcoes);
                                    }
                                    codigoFonteBruto = prevCodBruto;
                                    linhasCodigoFonte = prevLinhasSrc;
                                    rotinaAtualNome = prevRotinaNm;
                                    enviouCodigoFonteUi = false;
                                    const durSubMs = Number((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tSubFrame0).toFixed(2));
                                    const profSub = { name: nomeSub, durationMs: Math.max(0, durSubMs), depth: profundidadeExecucao, linha: (no.loc && no.loc.linha) || 0 };
                                    if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('Profiler.frame', profSub);
                                    if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') this.notificarUi('PROFILER_FRAME', profSub, opcoes);
                                    callStack.length = prevCallLen;
                                    profundidadeExecucao = Math.max(0, profundidadeExecucao - 1);
                                    dynSub.destruir();
                                    pilhaEscopos.pop();
                                }
                            }
                        }
                        if (typeof opcoes.invocarSubfluxo === 'function') {
                            profundidadeExecucao++;
                            if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                this.notificarUi('CALL_ENTER', { rotina: nomeFn, profundidade: profundidadeExecucao, linha: (no.loc && no.loc.linha) || 0, args: argsAval.map(snapshotCurto) }, opcoes);
                            }
                            let retInv = null;
                            try {
                                retInv = await opcoes.invocarSubfluxo(nomeFn, argsAval);
                                return retInv;
                            } finally {
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                    this.notificarUi('CALL_EXIT', { rotina: nomeFn, profundidade: profundidadeExecucao, retorno: snapshotCurto(retInv) }, opcoes);
                                }
                                profundidadeExecucao = Math.max(0, profundidadeExecucao - 1);
                            }
                        }
                        return null;
                    }
                    case 'Se': {
                        emExpressaoInterna++;
                        let condSe;
                        try { condSe = await avaliarNo(no.condicao); } finally { emExpressaoInterna--; }
                        profundidadeExecucao++;
                        try {
                            return condSe ? (await avaliarNo(no.consequente)) : (no.alternativo ? await avaliarNo(no.alternativo) : undefined);
                        } finally {
                            profundidadeExecucao--;
                        }
                    }
                    case 'Switch': {
                        const disc = await avaliarNo(no.discriminante);
                        let defCaso = null;
                        for (let i = 0; i < (no.casos || []).length; i++) {
                            const cs = no.casos[i];
                            if (cs.tipo === 'default') { defCaso = cs; continue; }
                            const tv = await avaliarNo(cs.teste);
                            const ok = cs.operador === '~' ? String(disc ?? '').toLowerCase().includes(String(tv ?? '').toLowerCase()) : (cs.operador === '^' ? String(disc ?? '').toLowerCase().startsWith(String(tv ?? '').toLowerCase()) : (disc === tv || String(disc) === String(tv)));
                            if (ok) {
                                for (let j = 0; j < (cs.corpo || []).length; j++) {
                                    const rC = await avaliarNo(cs.corpo[j]);
                                    if (rC && rC.__sig === SINAL_RETORNO) return rC;
                                    if (rC && rC.__sig === SINAL_BREAK) return undefined;
                                }
                                return undefined;
                            }
                        }
                        if (defCaso) {
                            for (let j = 0; j < (defCaso.corpo || []).length; j++) {
                                const rD = await avaliarNo(defCaso.corpo[j]);
                                if (rD && rD.__sig === SINAL_RETORNO) return rD;
                            }
                        }
                        return undefined;
                    }
                    case 'Enquanto': {
                        const maxIt = no.maxIteracoes ? (Number(await avaliarNo(no.maxIteracoes)) || 1000) : 1000;
                        let it = 0;
                        profundidadeExecucao++;
                        try {
                            while (it++ < maxIt) {
                                emExpressaoInterna++;
                                let condW;
                                try { condW = await avaliarNo(no.condicao); } finally { emExpressaoInterna--; }
                                if (!condW) break;
                                const rW = await avaliarNo(no.corpo);
                                if (rW && rW.__sig === SINAL_RETORNO) return rW;
                                if (rW && rW.__sig === SINAL_BREAK) break;
                            }
                        } finally {
                            profundidadeExecucao--;
                        }
                        return undefined;
                    }
                    case 'FazerEnquanto': {
                        const maxD = no.maxIteracoes ? (Number(await avaliarNo(no.maxIteracoes)) || 1000) : 1000;
                        let itD = 0;
                        profundidadeExecucao++;
                        try {
                            while (true) {
                                const rD = await avaliarNo(no.corpo);
                                if (rD && rD.__sig === SINAL_RETORNO) return rD;
                                if (rD && rD.__sig === SINAL_BREAK) break;
                                if (++itD >= maxD) break;
                                emExpressaoInterna++;
                                let condD;
                                try { condD = await avaliarNo(no.condicao); } finally { emExpressaoInterna--; }
                                if (!condD) break;
                            }
                        } finally {
                            profundidadeExecucao--;
                        }
                        return undefined;
                    }
                    case 'Para': {
                        emExpressaoInterna++;
                        let lista;
                        try { lista = await avaliarNo(no.iteravel); } finally { emExpressaoInterna--; }
                        const itens = Array.isArray(lista) ? lista : [], nmIter = limparNm(no.variavel || '_it');
                        profundidadeExecucao++;
                        try {
                            for (let k = 0; k < itens.length; k++) {
                                if (no.padrao && no.padrao.kind && no.padrao.kind !== 'id') {
                                    await vincularPadrao(no.padrao, itens[k], envFibra(), false);
                                } else {
                                    gravarVarF(nmIter, itens[k]);
                                }
                                const rP = await avaliarNo(no.corpo);
                                if (rP && rP.__sig === SINAL_RETORNO) return rP;
                                if (rP && rP.__sig === SINAL_BREAK) break;
                            }
                        } finally {
                            profundidadeExecucao--;
                        }
                        return undefined;
                    }
                    case 'CadeiaFallback': {
                        let ultFb = null;
                        for (let r = 0; r < (no.ramos || []).length; r++) {
                            try {
                                const vR = await avaliarNo(no.ramos[r]);
                                if (vR !== undefined && vR !== null && vR !== false && !(typeof vR === 'string' && vR.trim() === '')) return vR;
                                ultFb = vR;
                            } catch (_) { ultFb = null; }
                        }
                        return ultFb;
                    }
                    case 'Tentar': {
                        profundidadeExecucao++;
                        try {
                        try { return await avaliarNo(no.blocoTry); } catch (errT) {
                            if (no.blocoCatch) {
                                const catchEnv = envFibra().estender();
                                const errObj = (errT && errT.__marcaErro)
                                    ? errT
                                    : criarErroEstruturado((errT && errT.message) || String(errT), (errT && (errT.type || errT.name)) || 'AutomationError', (errT && errT.codigo) || 'AST_ERRO');
                                const nmErrCatch = limparNm(no.varCatch || '_err');
                                catchEnv.definir(nmErrCatch, errObj, false);
                                return await criarAvaliadorFibra(dynFrame, catchEnv)(no.blocoCatch);
                            }
                            if (String(no.onError || '').toLowerCase() !== 'continue') throw errT;
                        } finally { if (no.blocoFinally) await avaliarNo(no.blocoFinally); }
                        } finally { profundidadeExecucao--; }
                        return undefined;
                    }
                    case 'ComTimeout': {
                        const msLim = Math.max(10, Number(await avaliarNo(no.ms)) || 5000);
                        let timerTo = null;
                        let restanteMs = msLim;
                        let ultimoTickTs = Date.now();
                        const promTimeout = new Promise((_, reject) => {
                            const checarTo = () => {
                                const agora = Date.now();
                                if (!this._pausado) restanteMs -= (agora - ultimoTickTs);
                                ultimoTickTs = agora;
                                if (restanteMs <= 0) {
                                    reject(Object.assign(new Error(`Timeout excedido (${msLim}ms)`), { name: 'TimeoutError', codigo: 'AST_TIMEOUT' }));
                                    return;
                                }
                                timerTo = setTimeout(checarTo, Math.min(restanteMs, 100));
                            };
                            timerTo = setTimeout(checarTo, Math.min(msLim, 100));
                        });
                        try {
                            return await Promise.race([avaliarNo(no.corpo), promTimeout]);
                        } finally {
                            if (timerTo) clearTimeout(timerTo);
                        }
                    }
                    case 'Loop': {
                        const maxLoop = Math.max(1, Number(no.maxIteracoes || 1000));
                        let itLp = 0;
                        while (itLp++ < maxLoop) {
                            const rLp = await avaliarNo(no.corpo);
                            if (rLp && rLp.__sig === SINAL_RETORNO) return rLp;
                            if (rLp && rLp.__sig === SINAL_BREAK) break;
                        }
                        return undefined;
                    }
                    case 'Retentar': {
                        const optsRet = Object.create(null);
                        const rawOps = Array.isArray(no.opcoes) ? no.opcoes : [];
                        for (let ri = 0; ri < rawOps.length; ri++) {
                            const opIt = rawOps[ri];
                            if (opIt && opIt.tipoNo === 'ArgumentoNomeado') {
                                optsRet[String(opIt.nome || '').toLowerCase()] = await avaliarNo(opIt.valor);
                            } else if (opIt && typeof opIt === 'object') {
                                optsRet['arg' + ri] = await avaliarNo(opIt);
                            }
                        }
                        const maxTent = Math.max(1, Number(optsRet.times ?? optsRet.tentativas ?? optsRet.arg0 ?? 3) || 3);
                        const esperaBase = Math.max(0, Number(optsRet.waitms ?? optsRet.esperams ?? optsRet.delayms ?? optsRet.arg1 ?? 300) || 300);
                        const backoffTipo = String(optsRet.backoff || 'linear').toLowerCase();
                        const maxEspera = Math.max(esperaBase, Number(optsRet.maxwaitms ?? 10000) || 10000);
                        let ultimoErrRet = null;
                        for (let tent = 1; tent <= maxTent; tent++) {
                            try {
                                return await avaliarNo(no.corpo);
                            } catch (eRet) {
                                ultimoErrRet = eRet;
                                if (tent < maxTent && esperaBase > 0) {
                                    const esperaAtual = backoffTipo === 'exponential'
                                        ? Math.min(maxEspera, esperaBase * Math.pow(2, tent - 1))
                                        : Math.min(maxEspera, esperaBase * tent);
                                    await new Promise((r) => setTimeout(r, esperaAtual));
                                }
                            }
                        }
                        if (no.blocoFalha) {
                            if (no.varErro) gravarVar(no.varErro, String((ultimoErrRet && ultimoErrRet.message) || ultimoErrRet || 'Falha em retry'));
                            return await avaliarNo(no.blocoFalha);
                        }
                        throw ultimoErrRet;
                    }
                    case 'Escopo': {
                        const dynSub = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'scope');
                        const lexSub = lexEnv.estender();
                        try {
                            return await criarAvaliadorFibra(dynSub, lexSub)(no.corpo);
                        } finally {
                            dynSub.destruir();
                        }
                    }
                    case 'Spawn': {
                        const dynSp = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'spawn');
                        const lexSp = lexEnv.estender();
                        const promSp = Promise.resolve().then(async () => {
                            try { return await criarAvaliadorFibra(dynSp, lexSp)(no.corpo); }
                            finally { dynSp.destruir(); }
                        });
                        promSp.catch(() => { });
                        return promSp;
                    }
                    case 'EventoOn': {
                        const alvoEv = no.alvo ? await avaliarNo(no.alvo) : 'evento';
                        const nomeEv = String(alvoEv || 'evento');
                        if (this._bus && typeof this._bus.on === 'function') {
                            this._bus.on(nomeEv, () => { avaliarNo(no.corpo).catch(() => { }); });
                        }
                        return true;
                    }
                    case 'SinalDecl': {
                        const nmSig = limparNm(no.nome || '');
                        const valSig = no.valorInicial ? await avaliarNo(no.valorInicial) : undefined;
                        if (nmSig) {
                            if (motorReativo && typeof motorReativo.criar === 'function') motorReativo.criar(nmSig, valSig);
                            gravarVar(nmSig, valSig);
                        }
                        return valSig;
                    }
                    case 'EfeitoReativo': {
                        const depsEf = Array.isArray(no.dependencias) ? no.dependencias : [];
                        if (motorReativo && typeof motorReativo.observar === 'function' && depsEf.length > 0) {
                            depsEf.forEach((dp) => {
                                motorReativo.observar(limparNm(dp), () => { avaliarNo(no.corpo).catch(() => { }); });
                            });
                        }
                        return await avaliarNo(no.corpo);
                    }
                    case 'BlocoCodigo': {
                        const ParJsB = (root && root.JusGovMarcaParserJsEstree) || null;
                        const AdpB = (root && root.JusGovMarcaAdaptadorEstree) || null;
                        const codB = String(no.codigo || '').trim();
                        if (!codB) return undefined;
                        if (ParJsB && AdpB) {
                            const astB = ParJsB.parse(codB, { sourceType: 'script' });
                            const canonB = AdpB.normalizar(astB);
                            return await avaliarNo(canonB);
                        }
                        return undefined;
                    }
                    case 'ArgumentoNomeado': {
                        return no.valor ? await avaliarNo(no.valor) : undefined;
                    }
                    case 'ChamadaWit': {
                        const valsWit = [];
                        const argsWit = Array.isArray(no.argumentos) ? no.argumentos : [];
                        for (let wi = 0; wi < argsWit.length; wi++) {
                            const aW = argsWit[wi];
                            valsWit.push(aW && aW.tipoNo === 'ArgumentoNomeado' ? await avaliarNo(aW.valor) : await avaliarNo(aW));
                        }
                        if (this._ponteWit && typeof this._ponteWit.invocarWit === 'function') {
                            return await this._ponteWit.invocarWit(String(no.metodo || ''), valsWit, { contextoId, capabilities: opcoes.capabilities || null, bus: busAtivo, signal: opcoes.signal || null });
                        }
                        return undefined;
                    }
                    case 'ComLock': {
                        const chaveL = 'marca_lock::' + limparNm((no.argumentos && no.argumentos[0] && no.argumentos[0].nome) || 'default');
                        if (this._locksAtivos.has(chaveL) && !locksRetidos.includes(chaveL)) {
                            await new Promise((resLk) => { if (!this._filasLock.has(chaveL)) this._filasLock.set(chaveL, []); this._filasLock.get(chaveL).push(resLk); });
                        }
                        this._locksAtivos.add(chaveL); locksRetidos.push(chaveL);
                        try { return await avaliarNo(no.corpo); } finally {
                            this._locksAtivos.delete(chaveL);
                            const ix = locksRetidos.lastIndexOf(chaveL); if (ix >= 0) locksRetidos.splice(ix, 1);
                            const fl = this._filasLock.get(chaveL);
                            if (fl && fl.length > 0) { const p = fl.shift(); try { p(); } catch (_) { } }
                        }
                    }
                    case 'Paralelo': {
                        const ramos = Array.isArray(no.ramos) ? no.ramos : [];
                        const ClsME = (root && root.JusGovCoordenadorMestreEscravo) || null;
                        const executarRamoIsolado = async (rm, idx) => {
                            const dynRamo = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, `ramo#${idx + 1}`);
                            const lexRamo = lexEnv.estender();
                            try {
                                return await criarAvaliadorFibra(dynRamo, lexRamo)(rm);
                            } finally {
                                dynRamo.destruir();
                            }
                        };
                        if (typeof ClsME === 'function') {
                            const coord = new ClsME({ contextoId });
                            await coord.executarLoteParalelo(ramos.map((rm, idx) => ({ nome: `AST-Ramo#${idx + 1}`, rotina: `${unidade.arquivo}:ramo${idx + 1}`, executar: async () => await executarRamoIsolado(rm, idx) })), { contextoId, modo: 'allSettled', origem: 'AST_PARALLEL' });
                        } else {
                            await Promise.allSettled(ramos.map((rm, idx) => executarRamoIsolado(rm, idx)));
                        }
                        return undefined;
                    }
                    case 'Retorno': return { __sig: SINAL_RETORNO, valor: no.valor ? await avaliarNo(no.valor) : undefined };
                    case 'FluxoControle':
                        if (no.comando === 'break') return { __sig: SINAL_BREAK };
                        if (no.comando === 'continue') return { __sig: SINAL_CONTINUE };
                        if (no.comando === 'stop' || no.comando === 'exit') {
                            const msgStop = no.alvo ? await avaliarNo(no.alvo) : 'Automação encerrada por stop()';
                            throw Object.assign(new Error(String(msgStop || 'Automação encerrada')), { codigo: 'AST_STOP_APP', stopApp: true });
                        }
                        if (no.comando === 'throw') {
                            const valErr = no.alvo ? await avaliarNo(no.alvo) : 'throw';
                            if (valErr && typeof valErr === 'object' && valErr.__marcaErro) {
                                throw Object.assign(new Error(valErr.message || 'Erro'), { name: valErr.type || 'Error', type: valErr.type || 'Error', codigo: valErr.codigo || 'AST_THROW_SCRIPT' });
                            }
                            throw Object.assign(new Error(String(valErr || 'Erro lançado pelo script')), { codigo: 'AST_THROW_SCRIPT' });
                        }
                        return undefined;
                    case 'Esperar':
                        return await avaliarNo(no.argumento);
                    case 'ExpressaoCondicional': {
                        const cTern = await avaliarNo(no.condicao);
                        return cTern ? (await avaliarNo(no.consequente)) : (await avaliarNo(no.alternativo));
                    }
                    case 'TemplateString': {
                        const qs = Array.isArray(no.quasis) ? no.quasis : [''];
                        const exs = Array.isArray(no.expressoes) ? no.expressoes : [];
                        let outT = String(qs[0] ?? '');
                        for (let ti = 0; ti < exs.length; ti++) {
                            const vT = await avaliarNo(exs[ti]);
                            outT += String(vT ?? '') + String(qs[ti + 1] ?? '');
                        }
                        return outT;
                    }
                    case 'Espalhamento':
                        return await avaliarNo(no.argumento);
                    case 'LiteralArray': {
                        const arrOut = [];
                        const elsA = Array.isArray(no.elementos) ? no.elementos : [];
                        for (let idxA = 0; idxA < elsA.length; idxA++) {
                            const elA = elsA[idxA];
                            if (elA && elA.tipoNo === 'Espalhamento') {
                                const spA = await avaliarNo(elA.argumento);
                                if (spA != null && typeof spA[Symbol.iterator] === 'function') arrOut.push(...spA);
                            } else {
                                arrOut.push(await avaliarNo(elA));
                            }
                        }
                        return arrOut;
                    }
                    case 'LiteralObjeto': {
                        const objOut = {};
                        const propsO = Array.isArray(no.propriedades) ? no.propriedades : [];
                        for (let idxO = 0; idxO < propsO.length; idxO++) {
                            const pr = propsO[idxO];
                            if (!pr) continue;
                            if (pr.espalhamento) {
                                const spO = await avaliarNo(pr.argumento);
                                if (spO && typeof spO === 'object') {
                                    Object.keys(spO).forEach((kSp) => {
                                        if (kSp !== '__proto__' && kSp !== 'prototype' && kSp !== 'constructor') objOut[kSp] = spO[kSp];
                                    });
                                }
                                continue;
                            }
                            const chO = pr.computado && pr.chaveExpr ? String(await avaliarNo(pr.chaveExpr)) : String(pr.chave ?? '');
                            if (chO === '__proto__' || chO === 'prototype') continue;
                            objOut[chO] = await avaliarNo(pr.valor);
                        }
                        return objOut;
                    }
                    case 'ParaClassico': {
                        const loopEnv = envFibra().estender();
                        const dynLoop = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'for');
                        const avLoop = criarAvaliadorFibra(dynLoop, loopEnv);
                        profundidadeExecucao++;
                        const maxItFor = Math.max(1, Number(no.maxIteracoes || 5000));
                        let itFor = 0;
                        try {
                            if (no.inicializador) await avLoop(no.inicializador);
                            while (true) {
                                if (no.condicao) {
                                    emExpressaoInterna++;
                                    let condFor;
                                    try { condFor = await avLoop(no.condicao); } finally { emExpressaoInterna--; }
                                    if (!condFor) break;
                                }
                                if (++itFor > maxItFor) break;
                                const rFor = await avLoop(no.corpo);
                                if (rFor && rFor.__sig === SINAL_RETORNO) return rFor;
                                if (rFor && rFor.__sig === SINAL_BREAK) break;
                                if (no.atualizacao) await avLoop(no.atualizacao);
                            }
                        } finally {
                            profundidadeExecucao--;
                            dynLoop.destruir();
                        }
                        return undefined;
                    }
                    case 'DeclaracaoFuncao':
                    case 'ExpressaoFuncao': {
                        const envCapturado = envFibra();
                        const thisCapturado = no.ehArrow ? thisAtual() : undefined;
                        const nomeFnClos = no.nome ? String(no.nome) : 'anonima';
                        const paramsFn = Array.isArray(no.parametros) ? no.parametros : [];
                        const invocarFnInterna = async (dynChamador, thisArg, callArgs) => {
                            const fnEnv = envCapturado.estender();
                            const dynFn = new EscopoLocalDinamicoUuid(dynChamador || escopoDinamicoRaiz, heapLocaisUuid, nomeFnClos);
                            if (no.ehArrow) fnEnv.definir('this', thisCapturado, true);
                            else fnEnv.definir('this', thisArg, true);
                            const tClos0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                            await vincularParametrosChamada(no.padroesParametros, paramsFn, callArgs, fnEnv);
                            /* Replica parâmetros no frame dinâmico UUID para visibilidade nas sub-chamadas e destruição no finally */
                            fnEnv.vars.forEach((vp, kp) => { if (kp !== 'this' && kp !== 'super') dynFn.definir(kp, vp, false); });
                            profundidadeExecucao++;
                            const frameObj = { frameId: ++frameSeq, name: nomeFnClos, rotina: nomeFnClos, file: unidade.arquivo || 'script', line: (no.loc && no.loc.linha) || 0, linha: (no.loc && no.loc.linha) || 0, env: fnEnv, dynEnv: dynFn, inicioMs: Date.now() };
                            callStack.push(frameObj);
                            if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                thisRefInterp.notificarUi('CALL_ENTER', { rotina: nomeFnClos, profundidade: profundidadeExecucao, linha: (no.loc && no.loc.linha) || 0, args: callArgs.map(snapshotCurto) }, opcoes);
                            }
                            let retClos = undefined;
                            try {
                                const rClos = await criarAvaliadorFibra(dynFn, fnEnv)(no.corpo);
                                retClos = (rClos && typeof rClos === 'object' && rClos.__sig === SINAL_RETORNO) ? rClos.valor : undefined;
                                return retClos;
                            } finally {
                                dynFn.destruir();
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                    thisRefInterp.notificarUi('CALL_EXIT', { rotina: nomeFnClos, profundidade: profundidadeExecucao, retorno: snapshotCurto(retClos) }, opcoes);
                                }
                                const durClosMs = Number((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tClos0).toFixed(2));
                                const profClos = { name: nomeFnClos, durationMs: Math.max(0, durClosMs), depth: profundidadeExecucao, linha: (no.loc && no.loc.linha) || 0 };
                                if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('Profiler.frame', profClos);
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') thisRefInterp.notificarUi('PROFILER_FRAME', profClos, opcoes);
                                const ixF = callStack.lastIndexOf(frameObj);
                                if (ixF >= 0) callStack.splice(ixF, 1);
                                profundidadeExecucao = Math.max(0, profundidadeExecucao - 1);
                            }
                        };
                        const fnClosure = async function (...callArgs) {
                            return await invocarFnInterna(escopoDinamicoRaiz, this, callArgs);
                        };
                        fnClosure.__marcaInvocarComDyn = invocarFnInterna;
                        if (no.tipoNo === 'DeclaracaoFuncao' && no.nome) {
                            envFibra().definir(no.nome, fnClosure, false);
                            if (dynFrame && dynFrame.pai !== null) dynFrame.definir(no.nome, fnClosure, false);
                        }
                        return fnClosure;
                    }
                    case 'ReferenciaThis':
                        return thisAtual() || escopoContexto;
                    case 'ReferenciaSuper': {
                        const rSup = envFibra().obter('super');
                        if (rSup.encontrado) return rSup.valor;
                        throw Object.assign(new SyntaxError('Referência super fora de uma subclasse.'), { codigo: 'OO_SUPER_INVALIDO' });
                    }
                    case 'DeclaracaoClasse': {
                        const envDefClasse = envFibra();
                        let SuperClass = null;
                        if (no.superExpressao) {
                            SuperClass = await avaliarNo(no.superExpressao);
                        } else if (no.classePai) {
                            const rPaiLex = envDefClasse.obter(no.classePai);
                            if (rPaiLex.encontrado && typeof rPaiLex.valor === 'function') SuperClass = rPaiLex.valor;
                            else if (ALLOWLIST_APIS_WEB_SEGURAS.has(no.classePai) && typeof globalThis !== 'undefined' && typeof globalThis[no.classePai] === 'function') SuperClass = globalThis[no.classePai];
                        }
                        let ctorMet = null;
                        const invocarMetodoAst = async (metDef, selfObj, mArgs) => {
                            const fnEnv = envDefClasse.estender();
                            fnEnv.definir('this', selfObj, true);
                            if (SuperClass) {
                                const superHelper = new Proxy(
                                    async (...superArgs) => {
                                        if (typeof SuperClass.__marcaExecutarCtor === 'function') {
                                            await SuperClass.__marcaExecutarCtor(selfObj, superArgs);
                                        } else {
                                            const parentInst = Reflect.construct(SuperClass, superArgs, (selfObj && selfObj.constructor) ? selfObj.constructor : Klass);
                                            Object.assign(selfObj, parentInst);
                                            if (parentInst && parentInst.message && !selfObj.message) selfObj.message = parentInst.message;
                                        }
                                        return selfObj;
                                    },
                                    {
                                        get(_, prop) {
                                            const protoSup = SuperClass.prototype || {};
                                            if (protoSup.__marcaGetters && protoSup.__marcaGetters.has(String(prop))) {
                                                return protoSup.__marcaGetters.get(String(prop)).call(selfObj);
                                            }
                                            const valSup = protoSup[prop];
                                            return typeof valSup === 'function' ? valSup.bind(selfObj) : valSup;
                                        }
                                    }
                                );
                                fnEnv.definir('super', superHelper, true);
                            }
                            const dynMet = new EscopoLocalDinamicoUuid(dynFrameRecente || escopoDinamicoRaiz, heapLocaisUuid, `${no.nome || 'Classe'}.${metDef.nome || 'metodo'}`);
                            await vincularParametrosChamada(metDef.padroesParametros, metDef.parametros, mArgs, fnEnv);
                            fnEnv.vars.forEach((vp, kp) => { if (kp !== 'this' && kp !== 'super') dynMet.definir(kp, vp, false); });
                            const tMet0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                            pilhaThis.push(selfObj);
                            profundidadeExecucao++;
                            const nmMetHier = `${no.nome || 'Classe'}.${metDef.nome || 'metodo'}`;
                            const frameMet = { frameId: ++frameSeq, name: nmMetHier, rotina: nmMetHier, file: unidade.arquivo || 'script', line: (metDef.loc && metDef.loc.linha) || 0, linha: (metDef.loc && metDef.loc.linha) || 0, env: fnEnv, dynEnv: dynMet, inicioMs: Date.now() };
                            callStack.push(frameMet);
                            if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                thisRefInterp.notificarUi('CALL_ENTER', { rotina: nmMetHier, profundidade: profundidadeExecucao, linha: (metDef.loc && metDef.loc.linha) || 0 }, opcoes);
                            }
                            let retMet = undefined;
                            try {
                                const rM = await criarAvaliadorFibra(dynMet, fnEnv)(metDef.corpo);
                                retMet = (rM && typeof rM === 'object' && rM.__sig === SINAL_RETORNO) ? rM.valor : (metDef.kind === 'constructor' ? selfObj : rM);
                                return retMet;
                            } finally {
                                dynMet.destruir();
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                                    thisRefInterp.notificarUi('CALL_EXIT', { rotina: nmMetHier, profundidade: profundidadeExecucao, retorno: snapshotCurto(retMet) }, opcoes);
                                }
                                const durMetMs = Number((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tMet0).toFixed(2));
                                const profMet = { name: nmMetHier, durationMs: Math.max(0, durMetMs), depth: profundidadeExecucao, linha: (metDef.loc && metDef.loc.linha) || 0 };
                                if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('Profiler.frame', profMet);
                                if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') thisRefInterp.notificarUi('PROFILER_FRAME', profMet, opcoes);
                                const ixM = callStack.lastIndexOf(frameMet);
                                if (ixM >= 0) callStack.splice(ixM, 1);
                                profundidadeExecucao = Math.max(0, profundidadeExecucao - 1);
                                pilhaThis.pop();
                            }
                        };

                        const Klass = function (...ctorArgs) {
                            this.__marcaInstancia = true;
                            this.__classe = no.nome || 'ClasseAnonima';
                            if (SuperClass && !ctorMet) {
                                if (typeof SuperClass.__marcaExecutarCtor === 'function') {
                                    return SuperClass.__marcaExecutarCtor(this, ctorArgs).then(() => this);
                                }
                                const instNat = Reflect.construct(SuperClass, ctorArgs, new.target || Klass);
                                instNat.__marcaInstancia = true;
                                instNat.__classe = no.nome || 'ClasseAnonima';
                                return instNat;
                            }
                            if (ctorMet) {
                                return invocarMetodoAst(ctorMet, this, ctorArgs).then((rC) => ((rC && typeof rC === 'object') ? rC : this));
                            }
                            return this;
                        };
                        Klass.__marcaClasseCtor = true;

                        if (SuperClass) {
                            Object.setPrototypeOf(Klass.prototype, SuperClass.prototype);
                            Object.setPrototypeOf(Klass, SuperClass);
                        }
                        Klass.prototype.__marcaGetters = new Map((SuperClass && SuperClass.prototype && SuperClass.prototype.__marcaGetters) || []);
                        Klass.prototype.__marcaSetters = new Map((SuperClass && SuperClass.prototype && SuperClass.prototype.__marcaSetters) || []);
                        Klass.__marcaGetters = new Map((SuperClass && SuperClass.__marcaGetters) || []);
                        Klass.__marcaSetters = new Map((SuperClass && SuperClass.__marcaSetters) || []);

                        (Array.isArray(no.metodos) ? no.metodos : []).forEach((m) => {
                            if (!m || !m.nome) return;
                            const kindM = String(m.kind || (m.nome === 'constructor' || m.nome === '__init__' ? 'constructor' : 'method'));
                            if (kindM === 'constructor') {
                                ctorMet = Object.assign({}, m, { kind: 'constructor' });
                                return;
                            }
                            const alvoM = m.estatico ? Klass : Klass.prototype;
                            const fnMetAst = async function (...mArgs) {
                                return await invocarMetodoAst(m, this, mArgs);
                            };
                            if (kindM === 'get') {
                                alvoM.__marcaGetters.set(m.nome, fnMetAst);
                                Object.defineProperty(alvoM, m.nome, { get: fnMetAst, configurable: true, enumerable: true });
                            } else if (kindM === 'set') {
                                alvoM.__marcaSetters.set(m.nome, fnMetAst);
                                Object.defineProperty(alvoM, m.nome, { set: fnMetAst, configurable: true, enumerable: true });
                            } else {
                                alvoM[m.nome] = fnMetAst;
                            }
                        });

                        Klass.__marcaExecutarCtor = async (instAlvo, cArgs) => {
                            if (ctorMet) return await invocarMetodoAst(ctorMet, instAlvo, cArgs);
                            if (SuperClass && typeof SuperClass.__marcaExecutarCtor === 'function') {
                                return await SuperClass.__marcaExecutarCtor(instAlvo, cArgs);
                            }
                            return instAlvo;
                        };

                        if (no.nome) {
                            tabelaClasses.set(no.nome, no);
                            envDefClasse.definir(no.nome, Klass, false);
                        }
                        return Klass;
                    }
                    case 'NovaInstancia': {
                        const argsCtor = [];
                        for (let i = 0; i < (no.argumentos || []).length; i++) {
                            const argN = no.argumentos[i];
                            if (argN && argN.tipoNo === 'Espalhamento') {
                                const spN = await avaliarNo(argN.argumento);
                                if (spN != null && typeof spN[Symbol.iterator] === 'function') argsCtor.push(...spN);
                            } else {
                                argsCtor.push(await avaliarNo(argN && argN.tipoNo === 'ArgumentoNomeado' ? argN.valor : argN));
                            }
                        }
                        let CtorAlvo = null;
                        if (no.chamado) {
                            CtorAlvo = await avaliarNo(no.chamado);
                        } else if (no.classeNome) {
                            const rC = envFibra().obter(no.classeNome);
                            if (rC.encontrado && typeof rC.valor === 'function') CtorAlvo = rC.valor;
                            else if (tabelaClasses.has(no.classeNome)) return await instanciarClasse(no.classeNome, argsCtor);
                            else if (ALLOWLIST_APIS_WEB_SEGURAS.has(no.classeNome) && typeof globalThis !== 'undefined') CtorAlvo = globalThis[no.classeNome];
                        }
                        if (typeof CtorAlvo !== 'function') {
                            if (no.classeNome && CLASSES_ERRO_NATIVAS.has(no.classeNome)) {
                                return criarErroEstruturado(argsCtor[0] !== undefined ? argsCtor[0] : no.classeNome, no.classeNome, 'AST_THROW_SCRIPT');
                            }
                            throw Object.assign(new TypeError(`Alvo de new ("${no.classeNome || 'expressão'}") não é um construtor válido.`), { codigo: 'OO_CLASSE_INEXISTENTE' });
                        }
                        if (CtorAlvo === Function) {
                            throw Object.assign(new Error('new Function() bloqueado pela política CSP MV3.'), { name: 'SecurityError', codigo: 'AST_CHAMADA_PROIBIDA' });
                        }
                        const instNew = new CtorAlvo(...argsCtor);
                        return (instNew && typeof instNew.then === 'function') ? await instNew : instNew;
                    }
                    case 'ImportacaoModulo': {
                        if (typeof moduleLoaderAtivo !== 'function') {
                            throw Object.assign(new Error(`moduleLoader não configurado para importar "${no.origem || ''}".`), { codigo: 'MODULO_LOADER_AUSENTE' });
                        }
                        const specOrigem = String(no.origem || '');
                        let exportsObj = moduleCacheAtivo.get(specOrigem);
                        if (!exportsObj) {
                            exportsObj = {};
                            /* Registra antes de executar para suportar referências circulares sem loop infinito */
                            moduleCacheAtivo.set(specOrigem, exportsObj);
                            let modBruto = await moduleLoaderAtivo(specOrigem);
                            if (AdaptEstree && typeof AdaptEstree.ehAstExterna === 'function' && AdaptEstree.ehAstExterna(modBruto)) {
                                modBruto = AdaptEstree.normalizar(modBruto);
                            }
                            const modRaiz = (modBruto && modBruto.raiz) ? modBruto.raiz : modBruto;
                            if (!modRaiz || !modRaiz.tipoNo) {
                                throw Object.assign(new Error(`Módulo "${specOrigem}" não retornou uma AST válida.`), { codigo: 'MODULO_AST_INVALIDA' });
                            }
                            const modEnv = new AmbienteLexico(null);
                            modEnv.definir('__exports__', exportsObj, true);
                            const dynMod = new EscopoLocalDinamicoUuid(null, heapLocaisUuid, specOrigem || 'mod');
                            try {
                                await criarAvaliadorFibra(dynMod, modEnv)(modRaiz);
                            } finally {
                                dynMod.destruir();
                            }
                        }
                        (Array.isArray(no.especificadores) ? no.especificadores : []).forEach((sp) => {
                            if (!sp || !sp.local) return;
                            if (sp.tipo === 'ImportNamespaceSpecifier') {
                                envFibra().definir(sp.local, exportsObj, true);
                            } else {
                                envFibra().definir(sp.local, exportsObj[sp.importado], true);
                            }
                        });
                        return undefined;
                    }
                    case 'ExportacaoModulo': {
                        const rExp = envFibra().obter('__exports__');
                        const exportsObj = (rExp.encontrado && rExp.valor && typeof rExp.valor === 'object') ? rExp.valor : exportsRaiz;
                        if (no.declaracao) {
                            const valExp = await avaliarNo(no.declaracao);
                            if (no.declaracao.nome) {
                                exportsObj[no.declaracao.nome] = valExp;
                            } else if (no.declaracao.tipoNo === 'Bloco' && Array.isArray(no.declaracao.corpo)) {
                                no.declaracao.corpo.forEach((dSub) => {
                                    if (dSub && dSub.nome) {
                                        const rD = envFibra().obter(dSub.nome);
                                        if (rD.encontrado) exportsObj[dSub.nome] = rD.valor;
                                    }
                                });
                            }
                        }
                        (Array.isArray(no.especificadores) ? no.especificadores : []).forEach((sp) => {
                            if (sp && sp.exportado && sp.local) {
                                exportsObj[sp.exportado] = lerVarF(sp.local);
                            }
                        });
                        return undefined;
                    }
                    case 'ExportacaoPadrao': {
                        const rExpD = envFibra().obter('__exports__');
                        const exportsObjD = (rExpD.encontrado && rExpD.valor && typeof rExpD.valor === 'object') ? rExpD.valor : exportsRaiz;
                        const valDef = await avaliarNo(no.declaracao);
                        exportsObjD.default = valDef;
                        return valDef;
                    }
                    default: return undefined;
                }
            };
                return avaliarNo;
            };
            const avaliarNo = criarAvaliadorFibra(escopoDinamicoRaiz, ambienteRaiz);

            /* ADR-081: Console Watch / REPL ao vivo (`Debugger.evaluate`) no frame selecionado — 100% CSP-Safe sem eval! */
            this._avaliadorFrameAtivo = async (exprRaw, frameIdAlvo = 0) => {
                try {
                    const ParJs = (root && root.JusGovMarcaParserJsEstree) || null;
                    const AdaptE = (root && root.JusGovMarcaAdaptadorEstree) || null;
                    const ParM = (root && root.JusGovMarcaParser) || null;
                    let astExpr = null;
                    if (ParJs && AdaptE) {
                        try {
                            const est = ParJs.parse(exprRaw, { sourceType: 'script' });
                            astExpr = AdaptE.normalizar(est);
                        } catch (_) { astExpr = null; }
                    }
                    if (!astExpr && ParM) {
                        const prM = new ParM().analisarCodigo(exprRaw, { arquivo: 'watch_repl.marca' });
                        if (prM && (!prM.erros || prM.erros.length === 0)) astExpr = prM.ast;
                    }
                    if (!astExpr) return { ok: false, erro: 'Não foi possível analisar a expressão.' };
                    const frameHit = frameIdAlvo > 0 ? callStack.find((f) => f && f.frameId === frameIdAlvo) : callStack[callStack.length - 1];
                    const envEval = (frameHit && frameHit.env) ? frameHit.env : envAtual();
                    const dynEval = (frameHit && frameHit.dynEnv && !frameHit.dynEnv.destruido) ? frameHit.dynEnv : (dynFrameRecente || escopoDinamicoRaiz);
                    const prevPausado = this._pausado;
                    const prevRep = repetindoSemPausar;
                    this._pausado = false;
                    repetindoSemPausar = true;
                    try {
                        const valRes = await criarAvaliadorFibra(dynEval, envEval)(astExpr);
                        const valFinal = (valRes && typeof valRes === 'object' && valRes.__sig === SINAL_RETORNO) ? valRes.valor : valRes;
                        return {
                            ok: true,
                            valor: JusGovMarcaInterpretadorAst.serializarValorSeguroScope(valFinal),
                            tipo: valFinal === null ? 'null' : (Array.isArray(valFinal) ? 'array' : typeof valFinal)
                        };
                    } finally {
                        this._pausado = prevPausado;
                        repetindoSemPausar = prevRep;
                    }
                } catch (eEval) {
                    return { ok: false, erro: String((eEval && eEval.message) || eEval) };
                }
            };

            try {
                let resRoot = undefined;
                let cicloExec = 0;
                while (true) {
                    cicloExec++;
                    if (execucaoContinua && cicloExec > 1) {
                        passos = 0;
                        enviouCodigoFonteUi = false;
                        if (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function') {
                            this.notificarUi('CYCLE_RESTART', { ciclo: cicloExec, rotina: rotinaAtualNome }, opcoes);
                        }
                    }
                    try {
                        resRoot = await avaliarNo(unidade.raiz);
                    } catch (errCiclo) {
                        if (errCiclo && (errCiclo.stopApp || errCiclo.codigo === 'AST_STOP_APP')) {
                            resRoot = errCiclo.message || 'Encerrado por stop()';
                            break;
                        }
                        throw errCiclo;
                    }
                    if (!execucaoContinua) break;
                    if (this._abortadoManual || (signal && signal.aborted)) break;
                    const esperaCicloMs = Math.max(250, this._passoDelayMs || 1000);
                    await aguardarDelayPasso(esperaCicloMs);
                    if (this._abortadoManual || (signal && signal.aborted)) break;
                    if (this._pausado) {
                        await this._aguardarSePausado({
                            passo: passos,
                            noId: 0,
                            rotina: rotinaAtualNome,
                            tipoNo: 'CicloContinuo',
                            linha: 1,
                            profundidade: 0,
                            podeVoltar: false,
                            trecho: `↻ Ciclo #${cicloExec + 1} aguardando retomada`,
                            contextoLinhas: montarContextoLinhasDebug(1, false),
                            vars: exportarVars(),
                            varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas()
                        }, opcoes);
                        if (this._abortadoManual || (signal && signal.aborted)) break;
                    }
                }
                const valorRetorno = (resRoot && typeof resRoot === 'object' && resRoot.__sig === SINAL_RETORNO) ? resRoot.valor : resRoot;
                let mono = 0, poli = 0, mega = 0;
                especializacaoPorNo.forEach((st) => { if (st.estado === 'MONOMORFICO') mono++; else if (st.estado === 'POLIMORFICO') poli++; else mega++; });
                const totIc = icHits + icMisses;
                const hotSpots = Array.from(hotSpotsNo.values()).sort((a, b) => b.execucoes - a.execucoes).slice(0, 12);
                this._perfilPgo.totalExecucoes++;
                this._perfilPgo.especializacoes = { monomorficos: mono, polimorficos: poli, megamorficos: mega };
                const varsFim = exportarVars();
                if (busAtivo && typeof busAtivo.emit === 'function') busAtivo.emit('Execution.finished', { result: snapshotCurto(valorRetorno), durationMs: Math.max(1, Date.now() - tIni) });
                this.notificarUi('FINISHED', { resultado: snapshotCurto(valorRetorno), passosExecutados: passos, state: varsFim, varsPorEscopo: exportarVarsPorEscopo(),
                            historicoMudancas: exportarHistoricoMudancas() }, opcoes);
                return {
                    ok: true,
                    historicoMudancas: exportarHistoricoMudancas(),
                    constantes: Object.assign({}, escopoConstantes), sucesso: true, modo: ehHibrido ? 'modo2_hibrido' : 'modo1_interpretado', resultado: valorRetorno, tiered: { promocoesHibridas, execucoesV8Diretas, bailoutsParaCamada1 },
                    passosExecutados: passos, gasConsumido: gasUsado, duracaoMs: Math.max(1, Date.now() - tIni),
                    variaveis: exportarVars(), grafoReativo: motorReativo ? motorReativo.exportarGrafoDependencias() : null,
                    eventLogReativo: motorReativo ? motorReativo.exportarEventLog(40) : [],
                    profiler: { hotSpots, especializacaoTruffle: { sites: especializacaoPorNo.size, monomorficos: mono, polimorficos: poli, megamorficos: mega, hits: icHits, misses: icMisses, hitRatePct: totIc > 0 ? Math.round((icHits / totIc) * 100) : 100 } },
                    trilhaExecucao, stackTrace: []
                };
            } catch (err) {
                return {
                    ok: false, sucesso: false, modo: 'modo1_interpretador_ast',
                    codigoErro: (err && err.codigo) || 'AST_ERRO', erro: String((err && err.message) || err),
                    passosExecutados: passos, gasConsumido: gasUsado, duracaoMs: Math.max(1, Date.now() - tIni),
                    variaveis: exportarVars(), trilhaExecucao, stackTrace: callStack.slice()
                };
            } finally {
                escopoDinamicoRaiz.destruir();
                heapLocaisUuid.clear();
                this._avaliadorFrameAtivo = null;
                this._callStackAtivo = [];
                this._pausado = false;
                while (locksRetidos.length > 0) {
                    const lk = locksRetidos.pop(); this._locksAtivos.delete(lk);
                    const fl = this._filasLock.get(lk);
                    if (fl && fl.length > 0) { const p = fl.shift(); try { p(); } catch (_) { } }
                }
            }
        }
    }

    return JusGovMarcaInterpretadorAst;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "interpretador_ast";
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
            origem: "src/mod-automate/runtime/interpretador-ast.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
