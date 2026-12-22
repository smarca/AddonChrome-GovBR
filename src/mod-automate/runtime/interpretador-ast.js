/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/interpretador-ast.js
- Hash: 3e6244a571135a267bd5fb6977a0a492
- Sign: 0f60119e917b1751614e8987449f995bbdeadd7053a1b9d7a5bf947bf5c1953d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/interpretador-ast.js
 * - Classe Exportada: JusGovMarcaInterpretadorAst (self.JusGovMarcaInterpretadorAst)
 * - Responsabilidade: MODO 1 (Padrão) - Interpretador Assíncrono de AST Normalizada / IR Tipada
 *   em JavaScript puro CSP-safe (zero WebAssembly, zero eval), com suporte nativo a async/await
 *   (ideal para esperar elementos carregarem na página), pausar/retomar/depuração passo a passo
 *   (pausar(), retomar(), avancarUmPasso(), breakpoints por linha/nó), especialização de nós em
 *   runtime (Monomórfico -> Polimórfico -> Megamórfico), slots locais O(1), cota de Gas, Watchdog,
 *   lock FIFO reativo, Motor de Reatividade unificado (Imperativo + Reativo `:=`) e Ponte WebIDL/WIT.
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

    /* ENG-00.2 / NAT-08: Delega cooperacao de thread a BaseModulo.cederAoNavegador() (scheduler.yield nativo) */
    async function cederCicloCooperativo() {
        if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.cederAoNavegador === 'function') {
            await JusGovBaseModulo.cederAoNavegador();
            return;
        }
        if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
            try { await scheduler.yield(); return; } catch (_) { }
        }
        await new Promise((r) => setTimeout(r, 0));
    }

    /* Rotina auxiliar: snapshot curto */
    function snapshotCurto(val) {
        if (val === null || val === undefined || typeof val === 'boolean' || typeof val === 'number') return val;
        if (typeof val === 'string') return val.length > 80 ? val.slice(0, 77) + '...' : val;
        if (Array.isArray(val)) return `[Array(${val.length})]`;
        try { const s = JSON.stringify(val); return s.length > 80 ? s.slice(0, 77) + '...' : s; } catch (_) { return '[Object]'; }
    }

    /* Rotina auxiliar: achatar */
    function achatar(no) {
        if (!no || typeof no !== 'object') return '';
        if (no.tipoNo === 'Identificador') return String(no.nome || '').replace(/^(?:\$\$_?|\$__?|&_)/, '');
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
        /* Definir mantendo consistencia do estado */
        definir(nome, valor, ehConst = false) {
            this.vars.set(nome, valor);
            if (ehConst) this.consts.add(nome);
            else this.consts.delete(nome);
            return valor;
        }
        /* Obter no escopo do modulo */
        obter(nome) {
            let cur = this;
            while (cur) {
                if (cur.vars.has(nome)) return { encontrado: true, valor: cur.vars.get(nome) };
                cur = cur.pai;
            }
            return { encontrado: false, valor: undefined };
        }
        /* Rotina auxiliar: atribuir */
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
        /* Executa rotina operacional: remover */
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
        /* Rotina auxiliar: estender */
        estender() {
            return new AmbienteLexico(this);
        }
        /* Rotina auxiliar: exportar cadeia */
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
        /* Rotina auxiliar: clonar mapa superficial */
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

    /* Rotina auxiliar: gerar uuid local aleatorio */
    function gerarUuidLocalAleatorio() {
        const Std = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
        if (Std && typeof Std.gerarUuid === 'function') return Std.gerarUuid();
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        } catch (_) { }
        return 'loc_' + Date.now().toString(36) + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36))) + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)));
    }

    /* ADR-085: Escopo Local Dinâmico Isolado por UUID (Call-Tree Scoped Locals).
     * Cada ativação de função/sub-rotina/ramo paralelo gera um `scopeUuid` único e mapeia cada
     * variável local para uma chave UUID ultrarrandômica em `heapUuid`. Sub-chamadas herdam
     * `paiDinamico` enxergando/mutando essas locais "como se globais fossem", enquanto processos
     * concorrentes com o mesmo nome (`x`, `y`, `i`) nunca se enxergam. Ao sair (`finally`),
     * `destruir()` remove 100% dos UUIDs deste frame do `heapUuid`. */
    class EscopoLocalDinamicoUuid {
        constructor(paiDinamico = null, heapUuid = new Map(), nomeFrame = 'root', isoladoLocal = false) {
            this.scopeUuid = gerarUuidLocalAleatorio();
            this.sufixoLocal = String(this.scopeUuid || '').replace(/[^a-zA-Z0-9]/g, '').slice(-8) || Date.now().toString(36);
            this.pai = paiDinamico;
            this.isoladoLocal = Boolean(isoladoLocal);
            this.heapUuid = heapUuid;
            this.nomeFrame = String(nomeFrame || 'frame');
            this.mapaNomesParaUuid = new Map(); // nome -> endereco interno nome_<sufixoRandomico>
            this.consts = new Set();
            this.destruido = false;
        }

        /* Definir mantendo consistencia do estado com sufixo randomico unico no escopo local */
        definir(nome, valor, ehConst = false) {
            if (this.destruido) return valor;
            let uuidKey = this.mapaNomesParaUuid.get(nome);
            if (!uuidKey) {
                uuidKey = `${nome}_${this.sufixoLocal}_${gerarUuidLocalAleatorio().slice(-6)}`;
                this.mapaNomesParaUuid.set(nome, uuidKey);
            }
            this.heapUuid.set(uuidKey, valor);
            if (ehConst) this.consts.add(nome);
            else this.consts.delete(nome);
            return valor;
        }

        /* Leitura estritamente local (sem vazar para frames pai quando isoladoLocal=true) */
        obterLocalProprio(nome) {
            if (!this.destruido && this.mapaNomesParaUuid.has(nome)) {
                const uuidKey = this.mapaNomesParaUuid.get(nome);
                if (this.heapUuid.has(uuidKey)) return { encontrado: true, valor: this.heapUuid.get(uuidKey), uuidKey, frame: this };
            }
            return { encontrado: false, valor: undefined, uuidKey: '', frame: null };
        }

        /* Obter no escopo do modulo */
        obter(nome) {
            let cur = this;
            while (cur) {
                if (!cur.destruido && cur.mapaNomesParaUuid.has(nome)) {
                    const uuidKey = cur.mapaNomesParaUuid.get(nome);
                    if (cur.heapUuid.has(uuidKey)) {
                        return { encontrado: true, valor: cur.heapUuid.get(uuidKey), uuidKey, frame: cur };
                    }
                }
                if (cur.isoladoLocal) break;
                cur = cur.pai;
            }
            return { encontrado: false, valor: undefined, uuidKey: '', frame: null };
        }

        /* Rotina auxiliar: atribuir */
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
                if (cur.isoladoLocal) break;
                cur = cur.pai;
            }
            return false;
        }

        /* DBG-02: Captura snapshot da cadeia dinamica UUID para restauracao fiel em Step Back / Repeat */
        clonarCadeia(clonarFn) {
            const lista = [];
            let cur = this;
            while (cur) {
                if (!cur.destruido) {
                    const entries = [];
                    cur.mapaNomesParaUuid.forEach((uuidKey, nome) => {
                        if (cur.heapUuid.has(uuidKey)) {
                            entries.push([nome, uuidKey, clonarFn ? clonarFn(cur.heapUuid.get(uuidKey)) : cur.heapUuid.get(uuidKey)]);
                        }
                    });
                    lista.push({ frame: cur, entries, consts: Array.from(cur.consts) });
                }
                cur = cur.pai;
            }
            return lista;
        }

        /* DBG-02: Restaura cadeia dinamica UUID removendo variaveis criadas apos o checkpoint */
        static restaurarCadeia(snapLista, clonarFn) {
            if (!Array.isArray(snapLista)) return;
            snapLista.forEach((item) => {
                if (!item || !item.frame || item.frame.destruido) return;
                const fr = item.frame;
                fr.mapaNomesParaUuid.forEach((uKey) => fr.heapUuid.delete(uKey));
                fr.mapaNomesParaUuid.clear();
                fr.consts.clear();
                item.entries.forEach(([nome, uuidKey, val]) => {
                    fr.mapaNomesParaUuid.set(nome, uuidKey);
                    fr.heapUuid.set(uuidKey, clonarFn ? clonarFn(val) : val);
                });
                item.consts.forEach((ck) => fr.consts.add(ck));
            });
        }

        /* Executa rotina operacional: destruir variavel */
        destruirVariavel(nome) {
            let cur = this;
            while (cur) {
                if (!cur.destruido && cur.mapaNomesParaUuid.has(nome)) {
                    const uuidKey = cur.mapaNomesParaUuid.get(nome);
                    /* FEAT-175: primeiro zera (null) e depois remove da tabela de variaveis */
                    cur.heapUuid.set(uuidKey, null);
                    cur.heapUuid.delete(uuidKey);
                    cur.mapaNomesParaUuid.delete(nome);
                    cur.consts.delete(nome);
                    return true;
                }
                cur = cur.pai;
            }
            return false;
        }

        /* Executa rotina operacional: destruir */
        destruir() {
            if (this.destruido) return 0;
            let removidas = 0;
            /* FEAT-175: desalocacao automatica ao fim da localidade (primeiro null, depois delete) */
            this.mapaNomesParaUuid.forEach((uuidKey) => {
                this.heapUuid.set(uuidKey, null);
                if (this.heapUuid.delete(uuidKey)) removidas++;
            });
            this.mapaNomesParaUuid.clear();
            this.consts.clear();
            this.destruido = true;
            return removidas;
        }

        /* Rotina auxiliar: exportar cadeia */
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

    /* Classe JusGovMarcaInterpretadorAst: encapsula a logica e o estado de jus gov marca interpretador ast */
    class JusGovMarcaInterpretadorAst {
        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() {
            return Object.freeze({
                modoExecucao: 'modo1_interpretador_ast',
                pausar: () => false,
                retomar: () => false,
                avancarUmPasso: () => false,
                executarUnidade: async () => ({ ok: false, erro: 'Interpretador AST indisponível.' })
            });
        }

        /* FEAT-175: Retorna snapshot da tabela unificada de controle do runtime */
        obterTabelaControle() {
            const base = this._tabelaControleRuntime || { variaveis: { local: {}, global: {}, shared: {} }, objetos: {}, janelas: {}, comandos: {}, eventos: {} };
            return {
                variaveis: {
                    local: Object.assign({}, base.variaveis.local),
                    global: Object.assign({}, base.variaveis.global),
                    shared: Object.assign({}, base.variaveis.shared)
                },
                objetos: Object.assign({}, base.objetos),
                janelas: Object.assign({}, base.janelas),
                comandos: Object.assign({}, base.comandos),
                eventos: Object.assign({}, base.eventos)
            };
        }

        constructor(opcoes = {}) {
            this.modoExecucao = 'modo1_interpretado';
            this._ponteWit = opcoes.ponteWit || null;
            this._ffi = opcoes.ffi || (this._ponteWit && this._ponteWit._ffi) || null;
            this._tipos = opcoes.tipos || (root && root.JusGovMarcaTipos) || null;
            this._limiteNos = Number(opcoes.limitePassosSeguranca || 25000);
            this._yieldACada = Number(opcoes.yieldACadaPassos || 80);
            this._breakpoints = new Set();
            this._breakpointsNo = new Set();
            this._pausado = false;
            this._modoDepuracao = Boolean(opcoes.debugMode);
            this._acaoPasso = 'into';
            this._irParaProximoCall = false;
            this._modoVelocidadeDebug = (opcoes && opcoes.modoVelocidadeDebug === 'objeto') ? 'objeto' : 'todos';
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
            bus.handle('Debugger.nextCall', () => ({ ok: this.irParaProximoCall() }));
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

        /* Rotina auxiliar: serializar valor seguro scope */
        static serializarValorSeguroScope(v) {
            if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'number') return v;
            if (typeof v === 'string') return v.length > 260 ? v.slice(0, 257) + '...' : v;
            if (typeof v === 'function') return `[Function ${v.name || 'anonima'}]`;
            if (typeof Element !== 'undefined' && v instanceof Element) {
                return `<${v.tagName.toLowerCase()}${v.id ? '#' + v.id : ''}>`;
            }
            try { return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(v); } catch (_) { return String(v); }
        }

        /* Obter Call Stack Serializada no escopo do modulo */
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

        /* Rotina auxiliar: avaliar expressao no frame */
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

        /* Executa rotina operacional: pausar */
        pausar() {
            this._pausado = true;
            this._acaoPasso = 'into';
            this._irParaProximoCall = false;
            return true;
        }

        /* Retoma a execucao continua liberando qualquer pausa ou busca de proximo call pendente */
        retomar() {
            this._pausado = false;
            this._modoDepuracao = false;
            this._acaoPasso = 'run';
            this._irParaProximoCall = false;
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = false;
            this._despacharDecisaoPausa('run');
            return true;
        }

        /* Define o modo de atraso visual no depurador: 'todos' os passos ou somente em acoes de objetos ('objeto') */
        definirModoVelocidadeDebug(modo) {
            this._modoVelocidadeDebug = (String(modo || '').toLowerCase() === 'objeto') ? 'objeto' : 'todos';
            return this._modoVelocidadeDebug;
        }

        /* ⬇ Entrar (Step Into): avança 1 passo entrando em funções e blocos compostos */
        avancarEntrando() {
            this._pausado = true;
            this._modoDepuracao = true;
            this._acaoPasso = 'into';
            this._irParaProximoCall = false;
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = true;
            this._despacharDecisaoPausa('into');
            return true;
        }

        /* ⏭📞 Ir para o Próximo Call: executa continuamente até a próxima chamada de função/procedimento e pausa antes dela */
        irParaProximoCall() {
            this._pausado = false;
            this._modoDepuracao = true;
            this._acaoPasso = 'into';
            this._irParaProximoCall = true;
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = false;
            this._despacharDecisaoPausa('next_call');
            return true;
        }

        /* Rotina auxiliar: avancar um passo */
        avancarUmPasso() {
            return this.avancarEntrando();
        }

        /* ⏭ Executar Linha Inteira (Step Over): executa a linha/função/bloco composto inteiro sem entrar nele e pausa na próxima linha */
        avancarLinhaInteira() {
            this._pausado = false;
            this._modoDepuracao = true;
            this._acaoPasso = 'over';
            this._irParaProximoCall = false;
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
            this._irParaProximoCall = false;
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
            this._irParaProximoCall = false;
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
            this._irParaProximoCall = false;
            this._profAlvoPasso = -1;
            this._passoUnicoPendente = true;
            this._despacharDecisaoPausa('repeat');
            return true;
        }

        /* Verifica condicao ou integridade: esta pausado */
        estaPausado() { return Boolean(this._pausado); }
        /* Definir Breakpoint mantendo consistencia do estado */
        definirBreakpoint(linha) { if (Number.isInteger(linha) && linha > 0) this._breakpoints.add(linha); }
        /* Executa rotina operacional: remover breakpoint */
        removerBreakpoint(linha) { this._breakpoints.delete(linha); }
        /* Definir Breakpoint No mantendo consistencia do estado */
        definirBreakpointNo(noId) { if (Number.isInteger(noId) && noId > 0) this._breakpointsNo.add(noId); }
        /* Definir Breakpoints mantendo consistencia do estado */
        definirBreakpoints(listaLinhas) {
            this._breakpoints.clear();
            if (Array.isArray(listaLinhas)) {
                listaLinhas.forEach((ln) => { const n = Number(ln); if (Number.isInteger(n) && n > 0) this._breakpoints.add(n); });
            }
            return Array.from(this._breakpoints);
        }
        /* Definir Delay Passo mantendo consistencia do estado */
        definirDelayPasso(ms) {
            const n = Number(ms);
            this._passoDelayMs = Number.isFinite(n) ? Math.max(0, Math.min(15000, Math.round(n))) : 1000;
            return this._passoDelayMs;
        }
        /* Obter Delay Passo no escopo do modulo */
        obterDelayPasso() { return this._passoDelayMs; }
        /* Executa rotina operacional: limpar breakpoints */
        limparBreakpoints() { this._breakpoints.clear(); this._breakpointsNo.clear(); }
        /* Rotina auxiliar: exportar perfil pgo */
        exportarPerfilPgo() { return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(this._perfilPgo); }
        /* Obter Status Motor no escopo do modulo */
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
                tsPreciso,
                _silenciarSemReceptor: true
            }, dados || {});
            if (opcoes && typeof opcoes.aoEventoDebug === 'function') {
                try { opcoes.aoEventoDebug(payload); } catch (_) { }
            }
            if (opcoes && opcoes.notificarUiDebug && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', payload, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                } catch (_) { }
            }
        }

        /* Rotina auxiliar: abortar */
        abortar() {
            this._abortadoManual = true;
            this.retomar();
            return true;
        }

        /* Executa rotina operacional: aguardar se pausado */
        async _aguardarSePausado(infoPausa, opcoes) {
            if (!this._pausado) return 'run';
            /* Registra o resolvedor antes dos callbacks de UI/debug para evitar deadlock em retomada sincrona */
            const promPausa = new Promise((resolve) => {
                this._resolvedoresPausa.push(resolve);
            });
            if (typeof opcoes.aoPausar === 'function') {
                try { opcoes.aoPausar(infoPausa); } catch (_) { }
            }
            if (this._bus && typeof this._bus.emit === 'function') {
                this._bus.emit('Debugger.paused', { reason: infoPausa.ehFimFuncao ? 'epilogue' : 'step', linha: infoPausa.linha || 0, callStack: this.obterCallStackSerializada(), varsPorEscopo: infoPausa.varsPorEscopo || null, vars: infoPausa.vars || null, historicoMudancas: infoPausa.historicoMudancas || null });
            }
            /* DBG-05: Inclui callStack e historicoMudancas tambem em PAUSED_AT_NODE para UI sem depender apenas do bridge secundario */
            const stackSerializada = this.obterCallStackSerializada();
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
                varsPorEscopo: infoPausa.varsPorEscopo || null,
                historicoMudancas: infoPausa.historicoMudancas || null,
                callStack: stackSerializada
            }, opcoes);
            const decisao = await promPausa;
            if (decisao === 'into') {
                this._passoUnicoPendente = false;
                this._pausado = true;
            } else if (decisao === 'over' || decisao === 'out' || decisao === 'run' || decisao === 'next_call') {
                /* DBG-04: Inclui 'next_call' para nao re-armar _pausado=true imediatamente ao clicar em Proximo Call */
                this._passoUnicoPendente = false;
                this._pausado = false;
                if (this._bus && typeof this._bus.emit === 'function') {
                    this._bus.emit('Debugger.resumed', { reason: decisao, linha: infoPausa.linha || 0 });
                }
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
         * Reativo (`:=`) e Ponte Rígida WebIDL/WIT.
         */
        /* Parte 1.5 (ARQ-142 / ADR-181): Agenda Hot-Swap de AST ao vivo preservando estado/sinais/checkpoints */
        hotSwapUnidade(novaAst, opcoesHs = {}) {
            if (!novaAst || typeof novaAst !== 'object') return { ok: false, motivo: 'AST inválida' };
            const raizNova = (novaAst.raiz && typeof novaAst.raiz === 'object') ? novaAst.raiz : novaAst;
            if (!raizNova || !Array.isArray(raizNova.corpo)) return { ok: false, motivo: 'AST sem corpo executável' };
            this._versaoHotSwap = (Number(this._versaoHotSwap) || 0) + 1;
            this._unidadeHotSwap = {
                raiz: raizNova,
                versao: this._versaoHotSwap,
                codigoFonte: typeof (opcoesHs && opcoesHs.codigoFonte) === 'string' ? opcoesHs.codigoFonte : null,
                ts: Date.now()
            };
            return { ok: true, versao: this._versaoHotSwap, totalInstrucoes: raizNova.corpo.length };
        }
        /* Parte 1.5 (ARQ-142 / ADR-181): Despachante unificado de depuracao cross-frame consumido pelo Coordenador */
        async executarComandoDebug(cmdBruto, payload = {}) {
            const cmd = String(cmdBruto || '').trim().toLowerCase();
            if (cmd === 'pause') return { ok: this.pausar() };
            if (cmd === 'resume') return { ok: this.retomar() };
            if (cmd === 'stop') return { ok: this.abortar() };
            if (cmd === 'step_into') return { ok: this.avancarEntrando() };
            if (cmd === 'step_over') return { ok: this.avancarLinhaInteira() };
            if (cmd === 'step_out') return { ok: this.sairDaFuncao() };
            if (cmd === 'step_back') return { ok: this.voltarUmPasso() };
            if (cmd === 'repeat_step') return { ok: this.repetirInstrucao() };
            if (cmd === 'next_call') return { ok: this.irParaProximoCall() };
            if (cmd === 'set_delay') return { ok: true, passoDelayMs: this.definirDelayPasso(payload.passoDelayMs ?? payload.delayMs) };
            if (cmd === 'set_velocidade_modo') return { ok: true, modoVelocidadeDebug: this.definirModoVelocidadeDebug(payload.modoVelocidadeDebug ?? payload.modo) };
            if (cmd === 'set_breakpoints') return { ok: true, breakpoints: this.definirBreakpoints(payload.breakpoints) };
            if (cmd === 'evaluate') return await this.avaliarExpressaoNoFrame(payload.expr ?? payload.expressao ?? '', payload.frameId || 0);
            if (cmd === 'obter_codigo_rotina') return { ok: true, rotina: this._rotinaAtualNome || '', codigo: this._codigoFonteAtual || '' };
            if (cmd === 'hot_swap') return this.hotSwapUnidade(payload.unidadeIrAst || payload.ast || payload.novaAst, { codigoFonte: payload.codigoFonte });
            return { ok: false, erro: 'comando_debug_desconhecido', comando: cmd };
        }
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
                return { ok: false, sucesso: false, modo: 'modo1_interpretado', erro: 'AST Normalizada / IR Nível 2 inválida.', trilhaExecucao: [], stackTrace: [] };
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
            this._codigoFonteAtual = codigoFonteBruto;
            this._rotinaAtualNome = rotinaAtualNome;
            this._unidadeHotSwap = null;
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
                        corrente: { num: numUlt + 1, texto: textoEpilogo || '} // Fim da rotina (no-op) - inspecione alterações finais', ehEpilogo: true },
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
            const modoAtivo = 'modo1_interpretado';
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
            /* AUD-34 / FEAT-155: Inicializa variaveisLocais declaradas na rotina raiz no escopo dinamico inicial do motor AST */
            if (Array.isArray(opcoes.variaveisLocais) && opcoes.variaveisLocais.length > 0 && escopoDinamicoRaiz) {
                opcoes.variaveisLocais.forEach((vl) => {
                    if (!vl || vl.desabilitado || !vl.nome) return;
                    const nmL = String(vl.nome).trim().replace(/^(?:\$\$_?|\$__?|&_)/, '');
                    if (!nmL) return;
                    const tp = String(vl.tipo || 'string').trim().toLowerCase();
                    let valL = vl.valor !== undefined ? vl.valor : '';
                    if (tp === 'number') valL = Number(valL) || 0;
                    else if (tp === 'boolean') valL = (valL === true || valL === 'true' || valL === '1');
                    else if (tp === 'list' || tp === 'array' || tp === 'lista' || tp === 'matrix' || tp === 'matriz' || tp === 'table' || tp === 'tabela') {
                        if (typeof valL === 'string' && valL.trim()) { try { valL = JSON.parse(valL); } catch (_) { valL = []; } }
                        valL = Array.isArray(valL) ? structuredClone(valL) : [];
                    } else if (tp === 'record' || tp === 'object' || tp === 'objeto') {
                        if (typeof valL === 'string' && valL.trim()) { try { valL = JSON.parse(valL); } catch (_) { valL = {}; } }
                        valL = (valL && typeof valL === 'object' && !Array.isArray(valL)) ? structuredClone(valL) : {};
                    }
                    escopoDinamicoRaiz.definir(nmL, valL, false);
                });
            }
            const envAtual = () => pilhaAmbientes[pilhaAmbientes.length - 1];
            const moduleLoaderAtivo = typeof opcoes.moduleLoader === 'function' ? opcoes.moduleLoader : this._moduleLoader;
            const moduleCacheAtivo = (opcoes.moduleCache instanceof Map) ? opcoes.moduleCache : this._moduleCache;
            const exportsRaiz = {};
            ambienteRaiz.definir('__exports__', exportsRaiz, true);
            const tabelaClasses = new Map();
            const errosRecuperados = [];
            let profundidadeTry = 0;
            const toleranteFalhaAtivo = (opcoes.toleranteFalha !== false && opcoes.estrito !== true);
            const CODIGOS_FATAIS_AST = new Set(['AST_ABORTADO', 'AST_LOOP_INFINITO', 'AST_GAS_ESGOTADO', 'AST_WATCHDOG_TEMPO', 'AST_MEMORIA_EXCEDIDA', 'AST_STOP_APP', 'AST_TIMEOUT']);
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

            /* AUD-12: Normalizacao de sigilos preservando o nome limpo de variaveis locais ($__) */
            const limparNm = (n) => String(n || '').trim().replace(/^(?:\$\$_?|\$__?|&_)/, '');
            /* AUD-27 / FEAT-156: Indice de Variaveis Funcao do contexto/execucao com guarda anti-recursao */
            const mapaVarsFuncaoAst = new Map();
            const mapaVarsFuncaoAstNo = new Map();
            const varsFuncaoEmEval = new Set();
            const srcVarsFn = opcoes && opcoes.variaveisFuncao;
            if (Array.isArray(srcVarsFn)) {
                srcVarsFn.forEach((vf) => {
                    if (vf && !vf.desabilitado && vf.nome && vf.expressao) mapaVarsFuncaoAst.set(limparNm(vf.nome).toLowerCase(), String(vf.expressao).trim());
                });
            } else if (srcVarsFn && typeof srcVarsFn === 'object') {
                Object.keys(srcVarsFn).forEach((kf) => {
                    const vf = srcVarsFn[kf];
                    if (vf && typeof vf === 'object' && vf.desabilitado) return;
                    const ex = typeof vf === 'string' ? vf : (vf && vf.expressao);
                    if (ex) mapaVarsFuncaoAst.set(limparNm(kf).toLowerCase(), String(ex).trim());
                });
            }
            const lerVar = (nome, slotOpc = -1, dynF = dynFrameRecente, lexE = envAtual()) => {
                const brutoNm = String(nome || '').trim();
                if (/^(?:@@?_|##?_|%_)/.test(brutoNm)) return brutoNm;
                const s = limparNm(nome), sLow = s.toLowerCase();
                /* Isolamento estrito por sigilo: $$_ (global entre contextos), $__ (local isolado), $_ (global do contexto) */
                if (/^\$\$?_/.test(brutoNm) && brutoNm.startsWith('$$_')) {
                    const kgEst = brutoNm.slice(3);
                    return Object.prototype.hasOwnProperty.call(escopoGlobal, kgEst) ? escopoGlobal[kgEst] : undefined;
                }
                if (brutoNm.startsWith('$__')) {
                    const klEst = brutoNm.slice(3);
                    const klSub = '_' + klEst;
                    if (dynF) {
                        const r1 = dynF.obterLocalProprio(klEst); if (r1.encontrado) return r1.valor;
                        const r2 = dynF.obterLocalProprio(klSub); if (r2.encontrado) return r2.valor;
                        const r3 = dynF.obter(klEst); if (r3.encontrado) return r3.valor;
                        const r4 = dynF.obter(klSub); if (r4.encontrado) return r4.valor;
                    }
                    if (lexE) { const rl = lexE.obter(klEst); if (rl.encontrado) return rl.valor; }
                    return undefined;
                }
                if (brutoNm.startsWith('$_') && !brutoNm.startsWith('$__')) {
                    const kcEst = brutoNm.slice(2);
                    if (Object.prototype.hasOwnProperty.call(escopoContexto, kcEst)) return escopoContexto[kcEst];
                }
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
                if (sLow === 'page.url') {
                    if (opcoes && typeof opcoes.urlGuiaAtiva === 'string' && opcoes.urlGuiaAtiva) return opcoes.urlGuiaAtiva;
                    const hLoc = (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                    return /^chrome-extension:/i.test(hLoc) ? '' : hLoc;
                }
                if (sLow === 'page') {
                    const hLocP = (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                    const uPg = (opcoes && typeof opcoes.urlGuiaAtiva === 'string' && opcoes.urlGuiaAtiva) ? opcoes.urlGuiaAtiva : (/^chrome-extension:/i.test(hLocP) ? '' : hLocP);
                    const tPg = (opcoes && typeof opcoes.tituloGuiaAtiva === 'string' && opcoes.tituloGuiaAtiva) ? opcoes.tituloGuiaAtiva : (/^chrome-extension:/i.test(hLocP) ? '' : ((typeof document !== 'undefined') ? String(document.title || '') : ''));
                    return Object.freeze({ url: uPg, title: tPg });
                }
                if (sLow === 'page.title') {
                    if (opcoes && typeof opcoes.tituloGuiaAtiva === 'string' && opcoes.tituloGuiaAtiva) return opcoes.tituloGuiaAtiva;
                    const hLocT = (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                    return /^chrome-extension:/i.test(hLocT) ? '' : ((typeof document !== 'undefined') ? String(document.title || '') : '');
                }
                if (/^global\./i.test(s)) return escopoGlobal[s.slice(7)];
                const idxSl = mapaNomeSlot.get(nmSemLocal.toLowerCase());
                if (idxSl !== undefined && slotsLocais[idxSl] !== undefined) return slotsLocais[idxSl];
                for (let e = pilhaEscopos.length - 1; e >= 0; e--) {
                    if (Object.prototype.hasOwnProperty.call(pilhaEscopos[e], s)) return pilhaEscopos[e][s];
                }
                if (motorReativo) { const vSig = motorReativo.obter(s, undefined); if (vSig !== undefined) return vSig; }
                /* Parte 2.3 (ARQ-142 / ADR-188): Avalia Variavel Funcao diretamente pelo próprio parser/avaliador AST nativo */
                if (mapaVarsFuncaoAst.has(sLow) && !varsFuncaoEmEval.has(sLow)) {
                    const exprVf = mapaVarsFuncaoAst.get(sLow);
                    const ParserVf = (root && root.JusGovMarcaParser) || null;
                    if (typeof ParserVf === 'function' && exprVf) {
                        varsFuncaoEmEval.add(sLow);
                        try {
                            let noExprVf = mapaVarsFuncaoAstNo.get(sLow);
                            if (noExprVf === undefined) {
                                const prVf = new ParserVf().analisarCodigo(exprVf, { arquivo: 'var_funcao.marca' });
                                const st0 = prVf && prVf.ast && Array.isArray(prVf.ast.corpo) ? prVf.ast.corpo[0] : null;
                                noExprVf = (st0 && st0.tipoNo === 'ExpressaoInstrucao' && st0.expressao) ? st0.expressao : (st0 || null);
                                mapaVarsFuncaoAstNo.set(sLow, noExprVf);
                            }
                            if (noExprVf) {
                                const valVf = avaliarPuro(noExprVf);
                                if (valVf !== undefined) return valVf;
                            }
                        } catch (_) {
                        } finally {
                            varsFuncaoEmEval.delete(sLow);
                        }
                    }
                }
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
                const brutoGrav = String(nome || '').trim();
                /* Bloqueia escrita pelo script em variáveis vinculadas a objetos DOM (somente leitura) */
                if (this._ponteWit && typeof this._ponteWit.ehVariavelVinculadaDom === 'function' && this._ponteWit.ehVariavelVinculadaDom(brutoGrav)) {
                    throw Object.assign(new TypeError(`Atribuição bloqueada: "${brutoGrav}" é uma variável vinculada a objeto DOM (somente leitura) e só se atualiza automaticamente pelo DOM.`), { codigo: 'AST_DOM_SOMENTE_LEITURA' });
                }
                const s = limparNm(nome);
                const nmSemLocal = s.replace(/^local\./i, '');
                /* Isolamento estrito na escrita por sigilo: $$_ -> Global entre contextos, $__ -> Local com sufixo unico, $_ -> Contexto */
                if (brutoGrav.startsWith('$$_')) {
                    const kgW = brutoGrav.slice(3);
                    const antGW = escopoGlobal[kgW];
                    escopoGlobal[kgW] = val;
                    registrarMudancaVariavel('globais', kgW, antGW, val);
                    return;
                }
                if (brutoGrav.startsWith('$__')) {
                    const klW = brutoGrav.slice(3);
                    if (dynF) {
                        const antLW = dynF.obterLocalProprio(klW).valor;
                        dynF.definir(klW, val, Boolean(opcoesGrav && opcoesGrav.constante));
                        registrarMudancaVariavel('locais', klW, antLW, val);
                        return;
                    }
                }
                if (brutoGrav.startsWith('$_') && !brutoGrav.startsWith('$__')) {
                    const kcW = brutoGrav.slice(2);
                    const antCW = escopoContexto[kcW];
                    escopoContexto[kcW] = val;
                    registrarMudancaVariavel('contexto', kcW, antCW, val);
                    return;
                }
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
                try { return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(v); } catch (_) { return v; }
            };
            /* DBG-02: Snapshot completo incluindo cadeia dinamica UUID ($__) e escopoGlobal para Step Back / Repeat fiel */
            const capturarEstadoDebug = () => ({
                slots: slotsLocais.map(clonarValorSeguro),
                ctx: Object.fromEntries(Object.keys(escopoContexto).map((k) => [k, clonarValorSeguro(escopoContexto[k])])),
                globais: Object.fromEntries(Object.keys(escopoGlobal).map((k) => [k, clonarValorSeguro(escopoGlobal[k])])),
                locais: pilhaEscopos.map((sc) => Object.fromEntries(Object.keys(sc).map((k) => [k, clonarValorSeguro(sc[k])]))),
                lexico: envAtual().clonarMapaSuperficial(clonarValorSeguro),
                dinamico: (dynFrameRecente && typeof dynFrameRecente.clonarCadeia === 'function')
                    ? dynFrameRecente.clonarCadeia(clonarValorSeguro)
                    : escopoDinamicoRaiz.clonarCadeia(clonarValorSeguro)
            });
            const restaurarEstadoDebug = (snap) => {
                if (!snap) return;
                for (let si = 0; si < slotsLocais.length; si++) slotsLocais[si] = clonarValorSeguro(snap.slots[si]);
                Object.keys(escopoContexto).forEach((k) => { if (!Object.prototype.hasOwnProperty.call(snap.ctx, k)) delete escopoContexto[k]; });
                Object.keys(snap.ctx).forEach((k) => {
                    escopoContexto[k] = clonarValorSeguro(snap.ctx[k]);
                    if (motorReativo) motorReativo.definir(k, escopoContexto[k], 'imperativo');
                });
                if (snap.globais && typeof snap.globais === 'object') {
                    Object.keys(escopoGlobal).forEach((kg) => { if (!Object.prototype.hasOwnProperty.call(snap.globais, kg)) delete escopoGlobal[kg]; });
                    Object.keys(snap.globais).forEach((kg) => { escopoGlobal[kg] = clonarValorSeguro(snap.globais[kg]); });
                }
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
                if (Array.isArray(snap.dinamico)) {
                    EscopoLocalDinamicoUuid.restaurarCadeia(snap.dinamico, clonarValorSeguro);
                }
            };
            let profundidadeExecucao = 0;
            let emExpressaoInterna = 0;
            let podeVoltarNoBlocoAtual = false;
            let repetindoSemPausar = false;
            /* DBG-01: Rastreia a ultima linha de breakpoint retomada para evitar pausa duplicada em sub-nos da mesma linha */
            let ultimaLinhaBpRetomada = -1;
            const ehSinalDebugPasso = (v) => Boolean(v && typeof v === 'object' && (v.__sig === SINAL_VOLTAR_PASSO || v.__sig === SINAL_REPETIR_PASSO));

            const tickDepuracaoESeguranca = async (no) => {
                if (this._abortadoManual || (signal && signal.aborted)) throw Object.assign(new Error('Execução abortada pelo usuário.'), { codigo: 'AST_ABORTADO' });
                passos++;
                if (passos > this._limiteNos) throw Object.assign(new Error(`Limite de segurança de ${this._limiteNos} nós excedido.`), { codigo: 'AST_LOOP_INFINITO' });
                if (maxGas > 0 && ++gasUsado > maxGas) throw Object.assign(new Error(`Cota de Gas excedida (${maxGas} nós).`), { codigo: 'AST_GAS_ESGOTADO' });
                if (maxTempoMs > 0 && (passos % 32 === 0) && (Date.now() - tIni) > maxTempoMs) throw Object.assign(new Error(`Watchdog de tempo excedido (${maxTempoMs}ms).`), { codigo: 'AST_WATCHDOG_TEMPO' });
                const passoYieldDbg = (opcoes && (opcoes.notificarUiDebug || typeof opcoes.aoEventoDebug === 'function')) ? Math.max(this._yieldACada, 40) : this._yieldACada;
                if (passos % passoYieldDbg === 0) {
                    try { if (!this._pausado && root && root.JusGovBaseModulo && root.JusGovBaseModulo.registrarTrabalhoModulo) root.JusGovBaseModulo.registrarTrabalhoModulo('interpretador_ast', (no && no.tipoNo) || 'AST'); } catch (_) { }
                    await cederCicloCooperativo();
                }

                const ln = (no && no.loc && no.loc.linha) || 0;
                const nid = (no && no.noId) || 0;
                callStack[callStack.length - 1].linha = ln;
                if (nid) { const hCur = hotSpotsNo.get(nid); if (hCur) hCur.execucoes++; else hotSpotsNo.set(nid, { noId: nid, tipoNo: no.tipoNo || 'No', linha: ln, execucoes: 1 }); }

                /* DBG-01: Breakpoints interativos respeitam ehNoDepuravel e evitam re-pausar em sub-nos da mesma linha recem-retomada */
                const ehInstrucaoStmt = Boolean(no && NOS_INSTRUCAO_DEBUG.has(no.tipoNo));
                const ehNoCall = Boolean(no && (no.tipoNo === 'Chamada' || no.tipoNo === 'ChamadaWit'));
                const ehNoDepuravel = Boolean(ehInstrucaoStmt && (emExpressaoInterna === 0 || (this._acaoPasso === 'into' && ehNoCall) || (this._irParaProximoCall && ehNoCall)));
                if (ln > 0 && ln !== ultimaLinhaBpRetomada && ehNoDepuravel) {
                    ultimaLinhaBpRetomada = -1;
                }
                const bateuBreakpoint = Boolean(
                    !repetindoSemPausar && ehNoDepuravel && (
                        (ln > 0 && this._breakpoints.has(ln) && ln !== ultimaLinhaBpRetomada) ||
                        (nid > 0 && this._breakpointsNo.has(nid))
                    )
                );
                if (bateuBreakpoint) {
                    this._pausado = true;
                    this._irParaProximoCall = false;
                    this._acaoPasso = 'into';
                    this._profAlvoPasso = -1;
                }
                const bateuStepOver = Boolean(this._acaoPasso === 'over' && ehNoDepuravel && emExpressaoInterna === 0 && profundidadeExecucao <= this._profAlvoPasso);
                const bateuStepOut = Boolean(this._acaoPasso === 'out' && ehNoDepuravel && emExpressaoInterna === 0 && profundidadeExecucao <= this._profAlvoPasso);
                /* AUD-28: Permite pausar em chamadas tambem dentro de atribuicoes e condicoes (ex.: $_Res = fn(), if (web.exists(@_Obj))) */
                const bateuProximoCall = Boolean(this._irParaProximoCall && ehNoCall);
                if (!repetindoSemPausar && (bateuStepOver || bateuStepOut || bateuProximoCall)) {
                    this._pausado = true;
                    if (bateuProximoCall) this._irParaProximoCall = false;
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
                    if (ln > 0 && this._breakpoints.has(ln) && (dec === 'run' || dec === 'over' || dec === 'out' || dec === 'next_call')) {
                        ultimaLinhaBpRetomada = ln;
                    } else if (dec === 'back' || dec === 'repeat') {
                        ultimaLinhaBpRetomada = -1;
                    }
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
                    const ehAtribSimples = Boolean(no && (no.tipoNo === 'Atribuicao' || no.tipoNo === 'DeclaracaoVar'));
                    const ehObjetoAcionado = Boolean(no && (
                        ((no.tipoNo === 'Chamada' || no.tipoNo === 'ChamadaWit') && no.chamado && (
                            (no.chamado.tipoNo === 'Identificador' && String(no.chamado.nome || '').startsWith('@')) ||
                            (no.chamado.tipoNo === 'AcessoMembro' && no.chamado.objeto && no.chamado.objeto.tipoNo === 'Identificador' && (
                                String(no.chamado.objeto.nome || '').startsWith('@') ||
                                /* AUD-28: Inclui namespaces canonicos de objetos web/tab/ui/sync no modo Delay Somente em Objetos (@) */
                                ['page', 'dom', 'browser', 'janela', 'aba', 'web', 'tab', 'ui', 'sync'].includes(String(no.chamado.objeto.nome || '').toLowerCase())
                            ))
                        ))
                    ));
                    const delayEfetivo = ehAtribSimples
                        ? 0
                        : (this._modoVelocidadeDebug === 'objeto'
                            ? (ehObjetoAcionado ? this._passoDelayMs : 0)
                            : this._passoDelayMs);
                    if (!this._pausado && !this._irParaProximoCall && delayEfetivo > 0 && !repetindoSemPausar) {
                        await aguardarDelayPasso(delayEfetivo);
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
                    if (no.operador === '~') return ~Number(v);
                    if (no.operador === '-') return -Number(v);
                    if (no.operador === '+') return +Number(v);
                    if (no.operador === 'typeof') return typeof v;
                    return v;
                }
                if (no.tipoNo === 'ExpressaoBinaria' || no.tipoNo === 'ExpressaoLogica') {
                    const a = avaliarPuro(no.esquerda);
                    if (no.operador === '&&') return a ? avaliarPuro(no.direita) : a;
                    if (no.operador === '||') return a ? a : avaliarPuro(no.direita);
                    if (no.operador === '??') return (a !== null && a !== undefined) ? a : avaliarPuro(no.direita);
                    if (no.operador === '?:') return a ? a : avaliarPuro(no.direita);
                    const b = avaliarPuro(no.direita);
                    registrarEspecializacao(no, `${typeof a}${no.operador}${typeof b}`);
                    if (no.operador === '&') return String(a ?? '') + String(b ?? '');
                        if (no.operador === '+') { if (Array.isArray(a)) return Array.isArray(b) ? a.concat(b) : a.concat([b]); if (a instanceof Date) return new Date(a.getTime() + Number(b || 0) * 86400000); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); }
                    if (no.operador === '-') { if (Array.isArray(a)) { const rem = Array.isArray(b) ? b : [b]; return a.filter((x) => !rem.includes(x)); } if (a instanceof Date) return (b instanceof Date) ? (a.getTime() - b.getTime()) : new Date(a.getTime() - Number(b || 0) * 86400000); return (typeof a === 'string' && b) ? a.split(String(b)).join('') : (Number(a) - Number(b)); }
                    if (no.operador === '*') return (typeof a === 'string' && typeof b === 'number') ? a.repeat(Math.max(0, Math.trunc(b))) : (Number(a) * Number(b));
                    if (no.operador === '/') return Number(b) !== 0 ? (Number(a) / Number(b)) : 0;
                    if (no.operador === 'div') return Number(b) !== 0 ? Math.trunc(Number(a) / Number(b)) : 0;
                    if (no.operador === '%' || no.operador === 'mod') return Number(b) !== 0 ? (Number(a) % Number(b)) : 0;
                    if (no.operador === '**') return Math.pow(Number(a), Number(b));
                    if (no.operador === 'xor') return Boolean(a) !== Boolean(b);
                    if (no.operador === 'in' || no.operador === 'not_in') { const hP = Array.isArray(b) ? b.includes(a) : (typeof b === 'string' ? b.includes(String(a ?? '')) : Boolean(b && typeof b === 'object' && Object.prototype.hasOwnProperty.call(b, String(a)))); return no.operador === 'not_in' ? !hP : hP; }
                    if (no.operador === 'is' || no.operador === 'is_not') { const tpP = String(b ?? '').trim().toLowerCase(); const hIsP = tpP === 'null' ? (a == null) : (tpP === 'list' || tpP === 'array' ? Array.isArray(a) : (tpP === 'int' ? (typeof a === 'number' && Number.isInteger(a)) : (tpP === 'record' || tpP === 'object' ? Boolean(a && typeof a === 'object' && !Array.isArray(a)) : typeof a === tpP))); return no.operador === 'is_not' ? !hIsP : hIsP; }
                    if (no.operador === '===') return a === b;
                    if (no.operador === '!==') return a !== b;
                    if (no.operador === '==') return a == b;
                    if (no.operador === '!=' || no.operador === '<>') return a != b;
                    if (no.operador === '~' || no.operador === '~=') return String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase());
                    if (no.operador === '~/') { try { return new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return false; } }
                    if (no.operador === '$=') return String(a ?? '').toLowerCase().endsWith(String(b ?? '').toLowerCase());
                    if (no.operador === '^') return String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '!^' || no.operador === '!^=') return !String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '!$=') return !String(a ?? '').toLowerCase().endsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '^~') return String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '=~') { try { return new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return false; } }
                        if (no.operador === '!*=') return !String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase());
                        if (no.operador === '!~/') { try { return !new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return true; } }
                        if (no.operador === '!~' || no.operador === '!~=') { const sbN = String(b ?? ''); const mRxN = sbN.match(/^\/(.+)\/([dgimsuvy]*)$/); if (mRxN) { try { return !new RegExp(mRxN[1], mRxN[2] || 'i').test(String(a ?? '')); } catch (_) { return true; } } return !String(a ?? '').toLowerCase().includes(sbN.toLowerCase()); }
                    if (no.operador === '<') return a < b;
                    if (no.operador === '<=') return a <= b;
                    if (no.operador === '>') return a > b;
                    if (no.operador === '>=') return a >= b;
                    return null;
                }
                if (no.tipoNo === 'Se' || no.tipoNo === 'ExpressaoCondicional' || no.tipoNo === 'Ternario') return avaliarPuro(no.condicao) ? avaliarPuro(no.consequente) : (no.alternativo ? avaliarPuro(no.alternativo) : null);
                if (no.tipoNo === 'AcessoMembro') { let oP = avaliarPuro(no.objeto); if (oP === null || oP === undefined) return undefined; if (typeof oP === 'string') { const sJp = oP.trim(); if ((sJp.startsWith('{') && sJp.endsWith('}')) || (sJp.startsWith('[') && sJp.endsWith(']'))) { try { oP = JSON.parse(sJp); } catch (_) { } } } const kP = no.computado ? avaliarPuro(no.propriedade) : (no.propriedade && no.propriedade.nome !== undefined ? no.propriedade.nome : no.propriedade); if (kP === '__proto__' || kP === 'constructor' || kP === 'prototype') return undefined; if (no.computado && typeof kP === 'number' && kP < 0 && (Array.isArray(oP) || typeof oP === 'string')) return oP[oP.length + Math.trunc(kP)]; return oP[kP]; }
                if (no.tipoNo === 'LiteralArray') return (no.elementos || []).map((elP) => avaliarPuro(elP));
                if (no.tipoNo === 'LiteralObjeto') { const objP = {}; (no.propriedades || []).forEach((prP) => { if (!prP) return; if (prP.espalhamento) { const spP = avaliarPuro(prP.argumento); if (spP && typeof spP === 'object') Object.assign(objP, spP); } else if (prP.computado && prP.chaveExpr) objP[String(avaliarPuro(prP.chaveExpr))] = avaliarPuro(prP.valor); else if (prP.chave !== undefined) objP[String(prP.chave)] = avaliarPuro(prP.valor); }); return objP; }
                /* ADR-231: Fix TemplateString em avaliarPuro() usando quasis/expressoes canônicos do AST */
                if (no.tipoNo === 'TemplateString') {
                    if (Array.isArray(no.quasis)) {
                        const exP = Array.isArray(no.expressoes) ? no.expressoes : [];
                        let outTp = String(no.quasis[0] ?? '');
                        for (let ti = 0; ti < exP.length; ti++) outTp += String(avaliarPuro(exP[ti]) ?? '') + String(no.quasis[ti + 1] ?? '');
                        return outTp;
                    }
                    return (no.partes || []).map((ptP) => String(avaliarPuro(ptP) ?? '')).join('');
                }
                if (no.tipoNo === 'Chamada') {
                    const fn = achatar(no.chamado).toLowerCase();
                    const args = (no.argumentos || []).map((a) => avaliarPuro(a && a.tipoNo === 'ArgumentoNomeado' ? a.valor : a));
                    if (stdlibFuncoes.has(fn)) {
                        try { const rStdP = stdlibFuncoes.get(fn)(args); if (!(rStdP && typeof rStdP.then === 'function')) return rStdP; } catch (_) { }
                    }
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
                            trecho: `} // Fim de ${metAst.nome || 'método'}() (no-op) - inspecione locais antes de sair`,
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

            /* ADR-080 / ADR-222: Vinculação recursiva de padrões com sincronização dynAlvo e avaliador da fibra ativa */
            const vincularPadrao = async (padrao, valor, envAlvo, ehConst = false, avFn = null, dynAlvo = null) => {
                if (!padrao) return;
                const gravarAmbos = (nmBruto, valB) => {
                    const nmL = limparNm(nmBruto);
                    if (!nmL) return;
                    envAlvo.definir(nmL, valB, ehConst);
                    if (dynAlvo && typeof dynAlvo.definir === 'function') dynAlvo.definir(nmL, valB, ehConst);
                };
                if (typeof padrao === 'string') { gravarAmbos(padrao, valor); return; }
                const avAtivo = typeof avFn === 'function' ? avFn : avaliarNo;
                switch (padrao.kind) {
                    case 'id':
                        gravarAmbos(padrao.name || padrao.nome, valor);
                        return;
                    case 'default': {
                        const valFinal = valor === undefined ? (await avAtivo(padrao.right)) : valor;
                        await vincularPadrao(padrao.left, valFinal, envAlvo, ehConst, avAtivo, dynAlvo);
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
                                gravarAmbos(pr.name || pr.nome, restObj);
                            } else {
                                usadas.add(pr.key);
                                await vincularPadrao(pr.target, valor[pr.key], envAlvo, ehConst, avAtivo, dynAlvo);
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
                            if (elP.kind === 'rest') { gravarAmbos(elP.name || elP.nome, iter.slice(ai)); break; }
                            await vincularPadrao(elP, iter[ai], envAlvo, ehConst, avAtivo, dynAlvo);
                        }
                        return;
                    }
                }
            };

            const vincularParametrosChamada = async (padroesParams, nomesParams, callArgs, envAlvo, avFn = null, dynAlvo = null) => {
                if (Array.isArray(padroesParams) && padroesParams.length > 0) {
                    for (let pi = 0; pi < padroesParams.length; pi++) {
                        const pp = padroesParams[pi];
                        if (!pp) continue;
                        if (pp.kind === 'rest') {
                            const nmR = limparNm(pp.name || pp.nome);
                            const sliceR = callArgs.slice(pi);
                            envAlvo.definir(nmR, sliceR, false);
                            if (dynAlvo && typeof dynAlvo.definir === 'function') dynAlvo.definir(nmR, sliceR, false);
                            break;
                        }
                        await vincularPadrao(pp, callArgs[pi], envAlvo, false, avFn, dynAlvo);
                    }
                    return;
                }
                const listaN = Array.isArray(nomesParams) ? nomesParams : [];
                for (let pi = 0; pi < listaN.length; pi++) {
                    const nmP = limparNm(listaN[pi]);
                    envAlvo.definir(nmP, callArgs[pi], false);
                    if (dynAlvo && typeof dynAlvo.definir === 'function') dynAlvo.definir(nmP, callArgs[pi], false);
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

                switch (no.tipoNo) {
                    case 'Programa':
                    case 'Bloco': {
                        let stmts = Array.isArray(no.corpo) ? no.corpo : [];
                        const ehBlocoRaiz = (no === unidade.raiz);
                        const checkpoints = [];
                        let ult = undefined;
                        let i = 0;
                        const prevPodeVoltar = podeVoltarNoBlocoAtual;
                        const abriuEscopoBloco = Boolean(no.tipoNo === 'Bloco' && no.escopoProprio);
                        const avaliarNoBloco = abriuEscopoBloco ? criarAvaliadorFibra(dynFrame, lexEnv.estender()) : avaliarNo;
                        const defersBloco = [];
                        try {
                            while (i < stmts.length) {
                                /* Parte 1.5 (ARQ-142 / ADR-181): Aplica Hot-Swap de AST no proximo ponto seguro preservando variaveis, sinais e checkpoints */
                                if (ehBlocoRaiz && this._unidadeHotSwap && this._unidadeHotSwap.raiz && Array.isArray(this._unidadeHotSwap.raiz.corpo)) {
                                    const hsPend = this._unidadeHotSwap;
                                    this._unidadeHotSwap = null;
                                    stmts = hsPend.raiz.corpo;
                                    unidade.raiz = hsPend.raiz;
                                    if (typeof hsPend.codigoFonte === 'string') {
                                        codigoFonteBruto = hsPend.codigoFonte;
                                        linhasCodigoFonte = codigoFonteBruto ? codigoFonteBruto.split(/\r?\n/) : [];
                                        this._codigoFonteAtual = codigoFonteBruto;
                                    }
                                    try {
                                        if (opcoes.replayDebugger && typeof opcoes.replayDebugger.registrarHotSwap === 'function') {
                                            opcoes.replayDebugger.registrarHotSwap('', { versao: hsPend.versao, indiceInstrucao: i, totalInstrucoes: stmts.length });
                                        }
                                    } catch (_) { }
                                    this.notificarUi('HOT_SWAP_APPLIED', { versao: hsPend.versao, indice: i, totalInstrucoes: stmts.length, rotina: rotinaAtualNome, codigoFonte: codigoFonteBruto }, opcoes);
                                    if (i >= stmts.length) break;
                                }
                                podeVoltarNoBlocoAtual = i > 0;
                                if (!checkpoints[i]) checkpoints[i] = capturarEstadoDebug();
                                let r = undefined;
                                try {
                                    /* ADR-220: Enfileira DEFER para execução LIFO no finally do bloco */
                                    if (stmts[i] && stmts[i].tipoNo === 'FluxoControle' && stmts[i].comando === 'defer') {
                                        if (stmts[i].alvo) defersBloco.push(stmts[i].alvo);
                                        r = undefined;
                                    } else {
                                        /* DBG-06: Usa avaliarNoBloco para respeitar escopoProprio de let/const em blocos */
                                        r = await avaliarNoBloco(stmts[i]);
                                    }
                                } catch (errStmt) {
                                    const codErrS = String((errStmt && errStmt.codigo) || '');
                                    const ehFatalOuControle = Boolean(
                                        !toleranteFalhaAtivo ||
                                        profundidadeTry > 0 ||
                                        (errStmt && (errStmt.__bailoutPausa || errStmt.stopApp)) ||
                                        CODIGOS_FATAIS_AST.has(codErrS)
                                    );
                                    if (ehFatalOuControle) throw errStmt;
                                    const stFalha = stmts[i];
                                    const lnErr = (stFalha && stFalha.loc && stFalha.loc.linha) || 0;
                                    const tipoErrNo = (stFalha && stFalha.tipoNo) || 'Instrucao';
                                    const msgErrS = String((errStmt && errStmt.message) || errStmt || 'Erro na instrução');
                                    const regErrS = {
                                        linha: lnErr,
                                        tipoNo: tipoErrNo,
                                        codigo: codErrS || 'AST_INSTRUCAO_FALHA',
                                        mensagem: msgErrS,
                                        rotina: rotinaAtualNome,
                                        recuperado: true,
                                        ts: Date.now()
                                    };
                                    errosRecuperados.push(regErrS);
                                    if (errosRecuperados.length > 100) errosRecuperados.shift();
                                    trilhaExecucao.push({ passo: passos, linha: lnErr, tipoNo: tipoErrNo, ok: false, recuperado: true, erro: msgErrS, ts: regErrS.ts });
                                    try { escopoGlobal._UltimoErro = msgErrS; escopoGlobal._UltimoErroLinha = lnErr; } catch (_) { }
                                    try {
                                        if (opcoes.replayDebugger && typeof opcoes.replayDebugger.registrarPassoSnapshot === 'function' && opcoes.replayDebugger.obterTraceAtivoId && opcoes.replayDebugger.obterTraceAtivoId()) {
                                            opcoes.replayDebugger.registrarPassoSnapshot('', { acao: tipoErrNo, resumo: `L${lnErr}: ${tipoErrNo}`, ok: false, erro: msgErrS, variaveisAtuais: exportarVars() });
                                        }
                                    } catch (_) { }
                                    if (busAtivo && typeof busAtivo.emit === 'function') {
                                        busAtivo.emit('Runtime.console', { level: 'error', args: [`[Recuperado L${lnErr}] ${msgErrS} -> prosseguindo para próxima instrução`], line: lnErr });
                                    }
                                    this.notificarUi('NODE_ERROR_RECOVERED', { linha: lnErr, nodeType: tipoErrNo, rotina: rotinaAtualNome, erro: msgErrS, recuperado: true }, opcoes);
                                    ult = undefined;
                                    i++;
                                    continue;
                                }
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
                                            await avaliarNoBloco(stmts[idxRep]);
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
                                    /* ADR-072 + DBG-07: Pausa no epilogo no-op antes de sair por return; repeat re-executa 1 unica vez e pausa novamente no epilogo */
                                    if (no.tipoNo === 'Programa' && r.__sig === SINAL_RETORNO && !repetindoSemPausar && (this._pausado || this._modoDepuracao) && this._acaoPasso !== 'run') {
                                        let voltouDoEpilogoRet = false;
                                        while (true) {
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
                                                trecho: '} // Fim da rotina (no-op) - inspecione alterações finais',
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
                                                voltouDoEpilogoRet = true;
                                                break;
                                            }
                                            if (decFimR === 'repeat') {
                                                if (checkpoints[i]) restaurarEstadoDebug(checkpoints[i]);
                                                repetindoSemPausar = true;
                                                try { r = await avaliarNoBloco(stmts[i]); } finally { repetindoSemPausar = false; }
                                                continue;
                                            }
                                            break;
                                        }
                                        if (voltouDoEpilogoRet) continue;
                                    }
                                    return r;
                                }
                                ult = r;
                                i++;
                                /* ADR-072 + DBG-07: Pausa no epilogo apos a ultima linha; repeat re-executa a ultima linha 1 unica vez e re-pausa no epilogo */
                                if (no.tipoNo === 'Programa' && i === stmts.length && stmts.length > 0 && !repetindoSemPausar && (this._pausado || this._modoDepuracao) && this._acaoPasso !== 'run') {
                                    let voltouDoEpilogo = false;
                                    while (true) {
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
                                            trecho: '} // Fim da rotina (no-op) - inspecione alterações finais',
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
                                            voltouDoEpilogo = true;
                                            break;
                                        }
                                        if (decEpi === 'repeat') {
                                            const idxUlt = stmts.length - 1;
                                            if (checkpoints[idxUlt]) restaurarEstadoDebug(checkpoints[idxUlt]);
                                            repetindoSemPausar = true;
                                            try { ult = await avaliarNoBloco(stmts[idxUlt]); } finally { repetindoSemPausar = false; }
                                            continue;
                                        }
                                        break;
                                    }
                                    if (voltouDoEpilogo) continue;
                                }
                            }
                        } finally {
                            /* ADR-220: Executa pilha DEFER em ordem LIFO (Go/Swift) mesmo em RETURN ou THROW */
                            for (let di = defersBloco.length - 1; di >= 0; di--) {
                                try { await avaliarNoBloco(defersBloco[di]); } catch (_) { }
                            }
                            podeVoltarNoBlocoAtual = prevPodeVoltar;
                        }
                        return ult;
                    }
                    case 'InstrucaoDesabilitada': return undefined;
                    case 'Literal': {
                        if (no.tipoDado === 'list' && Array.isArray(no.valor)) {
                            const arrLit = [];
                            for (let il = 0; il < no.valor.length; il++) {
                                const itemL = no.valor[il];
                                arrLit.push((itemL && typeof itemL === 'object' && itemL.tipoNo) ? await avaliarNo(itemL) : itemL);
                            }
                            return arrLit;
                        }
                        if (no.tipoDado === 'record' && Array.isArray(no.valor)) {
                            const objLit = {};
                            for (let ir = 0; ir < no.valor.length; ir++) {
                                const entR = no.valor[ir];
                                if (!entR) continue;
                                const chR = String(entR.chave ?? '');
                                if (!chR || BLOCKLIST_PROPS_PERIGOSAS.has(chR)) continue;
                                objLit[chR] = (entR.valor && typeof entR.valor === 'object' && entR.valor.tipoNo) ? await avaliarNo(entR.valor) : entR.valor;
                            }
                            return objLit;
                        }
                        return no.valor;
                    }
                    case 'Identificador': {
                        if (this._ponteWit && typeof this._ponteWit.ehVariavelVinculadaDom === 'function' && this._ponteWit.ehVariavelVinculadaDom(no.nome)) {
                            const valDom = await this._ponteWit.resolverVariavelDom(no.nome, { signal, lerVariavelLocal: lerVarF });
                            if (valDom !== undefined) return valDom;
                        }
                        return lerVarF(no.nome, typeof no.slotLocal === 'number' ? no.slotLocal : -1);
                    }
                    case 'AcessoMembro': {
                        let obj = await avaliarNo(no.objeto);
                        /* FEAT-171: Permite acessar variáveis json (string '{...}'/'[...]') como objeto/array nomeado */
                        if (typeof obj === 'string') {
                            const sJsonT = obj.trim();
                            if ((sJsonT.startsWith('{') && sJsonT.endsWith('}')) || (sJsonT.startsWith('[') && sJsonT.endsWith(']'))) {
                                try { obj = JSON.parse(sJsonT); } catch (_) { }
                            }
                        }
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
                        if (Array.isArray(prop) && (typeof obj === 'object' || typeof obj === 'string')) {
                            const lenO = (Array.isArray(obj) || typeof obj === 'string') ? obj.length : 0;
                            const mapped = prop.map((subI) => {
                                if (BLOCKLIST_PROPS_PERIGOSAS.has(String(subI))) return undefined;
                                const ixN = (typeof subI === 'number' && subI < 0 && lenO > 0) ? (lenO + Math.trunc(subI)) : subI;
                                return obj[ixN];
                            });
                            return typeof obj === 'string' ? mapped.filter((c) => c !== undefined).join('') : mapped;
                        }
                        if (no.computado && typeof prop === 'number' && prop < 0 && (Array.isArray(obj) || typeof obj === 'string')) {
                            return obj[obj.length + Math.trunc(prop)];
                        }
                        return obj[prop];
                    }
                    case 'DeclaracaoVar': {
                        const v = no.inicializador ? await avaliarNo(no.inicializador) : undefined;
                        if (ehSinalDebugPasso(v)) return v;
                        const ehConstDecl = Boolean(no.constante || no.kind === 'const');
                        if (no.padrao && no.padrao.kind && no.padrao.kind !== 'id') {
                            await vincularPadrao(no.padrao, v, envFibra(), ehConstDecl, avaliarNo, dynFrame);
                            return v;
                        }
                        /* FEAT-175: Respeita escopo formal (local, global de contexto, shared entre contextos) */
                        const escDecl = (no.escopo === 'global' || no.escopo === 'shared') ? no.escopo : 'local';
                        let nmAlvoDecl = String(no.nome || '');
                        if (escDecl === 'shared' && !nmAlvoDecl.startsWith('$$_')) nmAlvoDecl = '$$_' + nmAlvoDecl.replace(/^(?:\$\$__?|\$__?)/, '');
                        else if (escDecl === 'global' && !nmAlvoDecl.startsWith('$_') && !nmAlvoDecl.startsWith('$$_')) nmAlvoDecl = '$_' + nmAlvoDecl.replace(/^(?:\$\$__?|\$__?)/, '');
                        const ehLex = Boolean(escDecl === 'local' && (no.escopoLexico || ehConstDecl || no.kind === 'let' || no.kind === 'local'));
                        if (ehLex) {
                            gravarVarF(nmAlvoDecl, v, -1, { declaracaoLexica: true, constante: ehConstDecl, escopo: escDecl });
                        } else {
                            gravarVarF(nmAlvoDecl, v, escDecl === 'local' && typeof no.slotLocal === 'number' ? no.slotLocal : -1, { escopo: escDecl, constante: ehConstDecl });
                        }
                        if (!this._tabelaControleRuntime) this._tabelaControleRuntime = { variaveis: { local: {}, global: {}, shared: {} }, objetos: {}, janelas: {}, comandos: {}, eventos: {} };
                        this._tabelaControleRuntime.variaveis[escDecl][nmAlvoDecl] = { tipo: no.tipoDado || 'auto', constante: ehConstDecl, declaradaEm: Date.now() };
                        return v;
                    }
                    case 'Atribuicao': {
                        if (no.padrao) {
                            const valD = await avaliarNo(no.valor);
                            if (ehSinalDebugPasso(valD)) return valD;
                            const aplicarPadraoAtrib = async (pd, vl) => {
                                if (!pd) return;
                                if (pd.kind === 'id') { gravarVarF(pd.name, vl); return; }
                                if (pd.kind === 'default') {
                                    const vf = vl === undefined ? (await avaliarNo(pd.right)) : vl;
                                    await aplicarPadraoAtrib(pd.left, vf); return;
                                }
                                if (pd.kind === 'array') {
                                    const arrV = Array.from(vl || []);
                                    for (let ai = 0; ai < (pd.elements || []).length; ai++) {
                                        const ep = pd.elements[ai];
                                        if (!ep) continue;
                                        if (ep.kind === 'rest') { gravarVarF(ep.name, arrV.slice(ai)); break; }
                                        await aplicarPadraoAtrib(ep, arrV[ai]);
                                    }
                                    return;
                                }
                                if (pd.kind === 'object' && vl && typeof vl === 'object') {
                                    const us = new Set();
                                    for (let oi = 0; oi < (pd.properties || []).length; oi++) {
                                        const pr = pd.properties[oi];
                                        if (!pr) continue;
                                        if (pr.rest) {
                                            const ro = {}; Object.keys(vl).forEach((k) => { if (!us.has(k)) ro[k] = vl[k]; });
                                            gravarVarF(pr.name, ro);
                                        } else { us.add(pr.key); await aplicarPadraoAtrib(pr.target, vl[pr.key]); }
                                    }
                                }
                            };
                            await aplicarPadraoAtrib(no.padrao, valD);
                            return valD;
                        }
                        if (no.alvo && no.alvo.tipoNo === 'AcessoMembro') {
                            const segsM = [];
                            let noRaizM = no.alvo;
                            while (noRaizM && noRaizM.tipoNo === 'AcessoMembro') { segsM.unshift(noRaizM); noRaizM = noRaizM.objeto; }
                            const coordsAval = [];
                            let valM;
                            emExpressaoInterna++;
                            try {
                                for (let si = 0; si < segsM.length; si++) {
                                    const sNo = segsM[si];
                                    coordsAval.push(sNo.computado ? await avaliarNo(sNo.propriedade) : sNo.propriedade);
                                }
                                valM = await avaliarNo(no.valor);
                            } finally { emExpressaoInterna--; }
                            if (ehSinalDebugPasso(valM)) return valM;
                            for (let ci = 0; ci < coordsAval.length; ci++) {
                                const pChk = String(coordsAval[ci] ?? '');
                                if (pChk === '__proto__' || pChk === 'prototype' || pChk === 'constructor') {
                                    throw Object.assign(new Error(`Escrita na propriedade restrita "${pChk}" bloqueada.`), { name: 'SecurityError', codigo: 'AST_PROP_PROIBIDA' });
                                }
                            }
                            if (segsM.length === 1) {
                                const objDireto = await avaliarNo(noRaizM);
                                const propAlvo = coordsAval[0], pStr = String(propAlvo ?? '');
                                if (objDireto && (typeof objDireto === 'object' || typeof objDireto === 'function')) {
                                    const protoAlv = Object.getPrototypeOf(objDireto);
                                    const temSetter = (objDireto.__marcaSetters && objDireto.__marcaSetters.has(pStr)) || (protoAlv && protoAlv.__marcaSetters && protoAlv.__marcaSetters.has(pStr));
                                    if (temSetter) {
                                        if (no.operador && no.operador !== '=') {
                                            const curM = (objDireto.__marcaGetters && objDireto.__marcaGetters.has(pStr)) ? await objDireto.__marcaGetters.get(pStr).call(objDireto) : objDireto[propAlvo];
                                            if (no.operador === '+=') valM = (typeof curM === 'string' || typeof valM === 'string') ? (String(curM ?? '') + String(valM ?? '')) : (Number(curM || 0) + Number(valM || 0));
                                            else if (no.operador === '-=') valM = Number(curM || 0) - Number(valM || 0);
                                            else if (no.operador === '&=') valM = String(curM ?? '') + String(valM ?? '');
                                            else if (no.operador === '%=') valM = Number(curM || 0) % Number(valM || 1);
                                            else if (no.operador === '^=' || no.operador === '**=') valM = Math.pow(Number(curM || 0), Number(valM || 0));
                                            else if (no.operador === '*=') valM = Number(curM || 0) * Number(valM || 0);
                                            else if (no.operador === '/=') valM = Number(valM) !== 0 ? (Number(curM || 0) / Number(valM)) : 0;
                                            else if (no.operador === '??=') valM = (curM !== null && curM !== undefined) ? curM : valM;
                                            else if (no.operador === '||=') valM = curM ? curM : valM;
                                            else if (no.operador === '&&=') valM = curM ? valM : curM;
                                        }
                                        if (objDireto.__marcaSetters && objDireto.__marcaSetters.has(pStr)) await objDireto.__marcaSetters.get(pStr).call(objDireto, valM);
                                        else await protoAlv.__marcaSetters.get(pStr).call(objDireto, valM);
                                        return valM;
                                    }
                                }
                            }
                            const StdM = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
                            const MatEng = StdM && StdM.MatrizEngine;
                            if (MatEng && noRaizM && noRaizM.tipoNo === 'Identificador') {
                                const nmRaizId = String(noRaizM.nome || '');
                                const slRaiz = typeof noRaizM.slotLocal === 'number' ? noRaizM.slotLocal : -1;
                                let valRaizAnt = lerVarF(nmRaizId, slRaiz);
                                if (typeof valRaizAnt === 'string') {
                                    const sJa = valRaizAnt.trim();
                                    if ((sJa.startsWith('{') && sJa.endsWith('}')) || (sJa.startsWith('[') && sJa.endsWith(']'))) {
                                        try { valRaizAnt = JSON.parse(sJa); } catch (_) { }
                                    }
                                }
                                const rDef = MatEng.definirCaminho(valRaizAnt, coordsAval, valM, no.operador || '=');
                                /* ADR-227: Fix crítico ReferenceError na escrita de membro via fibra (gravarVarF) */
                                gravarVarF(nmRaizId, rDef.raiz, slRaiz);
                                registrarMudancaVariavel('contexto', `${limparNm(nmRaizId)}[${coordsAval.join(',')}]`, rDef.valorAnterior, rDef.valorFinal);
                                return rDef.valorFinal;
                            }
                            const objAlvo = await avaliarNo(noRaizM);
                            if (MatEng && objAlvo && typeof objAlvo === 'object') return MatEng.definirCaminho(objAlvo, coordsAval, valM, no.operador || '=').valorFinal;
                            /* Fallback nativo sem MatrizEngine (suporta índice negativo e operadores compostos) */
                            if (objAlvo && typeof objAlvo === 'object' && coordsAval.length > 0) {
                                let curAlv = objAlvo;
                                for (let ci = 0; ci < coordsAval.length - 1; ci++) {
                                    let kC = coordsAval[ci];
                                    if (Array.isArray(curAlv) && typeof kC === 'number' && kC < 0) kC = curAlv.length + Math.trunc(kC);
                                    if (!curAlv[kC] || typeof curAlv[kC] !== 'object') curAlv[kC] = {};
                                    curAlv = curAlv[kC];
                                }
                                let kUlt = coordsAval[coordsAval.length - 1];
                                if (Array.isArray(curAlv) && typeof kUlt === 'number' && kUlt < 0) kUlt = curAlv.length + Math.trunc(kUlt);
                                const curV = curAlv[kUlt];
                                let nvF = valM;
                                if (no.operador === '+=') nvF = (typeof curV === 'string' || typeof valM === 'string') ? (String(curV ?? '') + String(valM ?? '')) : (Number(curV || 0) + Number(valM || 0));
                                else if (no.operador === '-=') nvF = Number(curV || 0) - Number(valM || 0);
                                else if (no.operador === '&=') nvF = String(curV ?? '') + String(valM ?? '');
                                else if (no.operador === '*=') nvF = Number(curV || 0) * Number(valM || 0);
                                else if (no.operador === '/=') nvF = Number(valM) !== 0 ? (Number(curV || 0) / Number(valM)) : 0;
                                else if (no.operador === '%=') nvF = Number(valM) !== 0 ? (Number(curV || 0) % Number(valM)) : 0;
                                else if (no.operador === '^=' || no.operador === '**=') nvF = Math.pow(Number(curV || 0), Number(valM || 0));
                                else if (no.operador === '??=') nvF = (curV !== null && curV !== undefined) ? curV : valM;
                                else if (no.operador === '||=') nvF = curV ? curV : valM;
                                else if (no.operador === '&&=') nvF = curV ? valM : curV;
                                curAlv[kUlt] = nvF;
                                return nvF;
                            }
                            return valM;
                        }
                        /* Preserva sigilo original ($__, $_, $$_) para roteamento estrito de escopo em lerVarF/gravarVarF */
                        const alvoNm = (no.alvo && no.alvo.tipoNo === 'Identificador' && typeof no.alvo.nome === 'string') ? no.alvo.nome : achatar(no.alvo);
                        const sl = typeof no.slotLocal === 'number' ? no.slotLocal : -1;
                        emExpressaoInterna++; let val;
                        try { val = await avaliarNo(no.valor); } finally { emExpressaoInterna--; }
                        if (ehSinalDebugPasso(val)) return val;
                        if (no.operador && no.operador !== '=') {
                            const cur = lerVarF(alvoNm, sl);
                            if (no.operador === '+=') val = (typeof cur === 'string' || typeof val === 'string') ? (String(cur ?? '') + String(val ?? '')) : (Number(cur || 0) + Number(val || 0));
                            else if (no.operador === '-=') val = Number(cur || 0) - Number(val || 0);
                            else if (no.operador === '&=') val = String(cur ?? '') + String(val ?? '');
                            else if (no.operador === '%=') val = Number(cur || 0) % Number(val || 1);
                            else if (no.operador === '^=' || no.operador === '**=') val = Math.pow(Number(cur || 0), Number(val || 0));
                            else if (no.operador === '*=') val = Number(cur || 0) * Number(val || 0);
                            else if (no.operador === '/=') val = Number(val) !== 0 ? (Number(cur || 0) / Number(val)) : 0;
                            else if (no.operador === '??=') val = (cur !== null && cur !== undefined) ? cur : val;
                            else if (no.operador === '||=') val = cur ? cur : val;
                            else if (no.operador === '&&=') val = cur ? val : cur;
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
                        if (no.operador === '++' || no.operador === '--') {
                            const deltaU = no.operador === '++' ? 1 : -1;
                            if (no.argumento && no.argumento.tipoNo === 'AcessoMembro') {
                                const objU = await avaliarNo(no.argumento.objeto);
                                let propU = no.argumento.computado ? await avaliarNo(no.argumento.propriedade) : no.argumento.propriedade;
                                if (Array.isArray(objU) && typeof propU === 'number' && Number.isInteger(propU) && propU < 0) propU = objU.length + propU;
                                const pStrU = String(propU ?? '');
                                if (objU && typeof objU === 'object' && !BLOCKLIST_PROPS_PERIGOSAS.has(pStrU)) {
                                    const protoU = Object.getPrototypeOf(objU);
                                    const getFnU = (objU.__marcaGetters && objU.__marcaGetters.get(pStrU)) || (protoU && protoU.__marcaGetters && protoU.__marcaGetters.get(pStrU));
                                    const setFnU = (objU.__marcaSetters && objU.__marcaSetters.get(pStrU)) || (protoU && protoU.__marcaSetters && protoU.__marcaSetters.get(pStrU));
                                    const antU = Number(getFnU ? await getFnU.call(objU) : objU[propU]) || 0;
                                    const nvU = antU + deltaU;
                                    if (setFnU) await setFnU.call(objU, nvU); else objU[propU] = nvU;
                                    return no.ehPosfixa ? antU : nvU;
                                }
                                return 0;
                            }
                            const atualU = Number(await avaliarNo(no.argumento)) || 0;
                            const novoU = atualU + deltaU;
                            if (no.argumento && no.argumento.tipoNo === 'Identificador' && no.argumento.nome) {
                                gravarVarF(no.argumento.nome, novoU);
                            }
                            return no.ehPosfixa ? atualU : novoU;
                        }
                        const a = await avaliarNo(no.argumento);
                        if (no.operador === '!' || no.operador === 'not' || no.operador === 'nao') return !a;
                        if (no.operador === '~') return ~Number(a);
                        if (no.operador === '-') return -Number(a);
                        if (no.operador === '+') return +Number(a);
                        if (no.operador === 'typeof') return typeof a;
                        return a;
                    }
                    case 'ExpressaoBinaria': {
                        if (no.operador === '->') {
                            const valPipe = await avaliarNo(no.esquerda);
                            if (ehSinalDebugPasso(valPipe)) return valPipe;
                            const alvoRaw = (no.direita && (no.direita.nome || no.direita.valor || no.direita.lexema)) ? String(no.direita.nome || no.direita.valor || no.direita.lexema) : '';
                            const alvoNm = alvoRaw.replace(/^(?:\$\$_?|\$__?|\$_?)/, '');
                            /* DBG-12: Persiste o resultado do operador pipe-assign (->) via gravarVarF no escopo ativo */
                            if (alvoNm) {
                                try { gravarVarF(alvoRaw || alvoNm, valPipe); } catch (_) { }
                            }
                            return valPipe;
                        }
                        if (no.operador === '|>' || no.operador === '|') {
                            const valEnt = await avaliarNo(no.esquerda);
                            /* ADR-225: Pipe universal `|>` suporta lambda, função local, WIT e Stdlib antes de PipeEngine */
                            if (no.direita && no.direita.tipoNo === 'ExpressaoFuncao') {
                                const fnLam = await avaliarNo(no.direita);
                                if (typeof fnLam === 'function') {
                                    return typeof fnLam.__marcaInvocarComDyn === 'function' ? await fnLam.__marcaInvocarComDyn(dynFrame, undefined, [valEnt]) : await fnLam(valEnt);
                                }
                            }
                            const PipeSync = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
                            const PipeAsync = (typeof self !== 'undefined' && (self.JusGovMarcaPipeAsync || self.JusGovMarcaPipeEngineAsync)) || (typeof window !== 'undefined' && (window.JusGovMarcaPipeAsync || window.JusGovMarcaPipeEngineAsync)) || null;
                            let fnPipeNome = '';
                            let fnPipeArgs = [];
                            if (no.direita && (no.direita.tipoNo === 'Identificador' || no.direita.tipoNo === 'AcessoMembro')) {
                                fnPipeNome = achatar(no.direita);
                            } else if (no.direita && (no.direita.tipoNo === 'Chamada' || no.direita.tipoNo === 'ChamadaFuncao') && no.direita.chamado) {
                                fnPipeNome = achatar(no.direita.chamado);
                                for (let iaP = 0; iaP < (no.direita.argumentos || []).length; iaP++) {
                                    const aNo = no.direita.argumentos[iaP];
                                    fnPipeArgs.push(await avaliarNo(aNo && aNo.tipoNo === 'ArgumentoNomeado' ? aNo.valor : aNo));
                                }
                            }
                            if (fnPipeNome) {
                                const argsPipeAll = [valEnt, ...fnPipeArgs];
                                const nmPipeLow = fnPipeNome.toLowerCase();
                                const fnLocalP = lerVarF(limparNm(fnPipeNome));
                                if (typeof fnLocalP === 'function') {
                                    return typeof fnLocalP.__marcaInvocarComDyn === 'function' ? await fnLocalP.__marcaInvocarComDyn(dynFrame, undefined, argsPipeAll) : await fnLocalP(...argsPipeAll);
                                }
                                if (this._ponteWit && this._ponteWit.possui(fnPipeNome)) {
                                    return await this._ponteWit.invocarWit(fnPipeNome, argsPipeAll, { contextoId, signal, capabilities, bus: busAtivo });
                                }
                                if (stdlibFuncoes.has(nmPipeLow)) {
                                    return await stdlibFuncoes.get(nmPipeLow)(argsPipeAll);
                                }
                                /* ADR-231: Pipe `|>` sobre método de instância/objeto (ex.: "oi" |> $__inst.transformar) */
                                const alvoMetP = (no.direita && no.direita.tipoNo === 'AcessoMembro') ? no.direita : ((no.direita && (no.direita.tipoNo === 'Chamada' || no.direita.tipoNo === 'ChamadaFuncao') && no.direita.chamado && no.direita.chamado.tipoNo === 'AcessoMembro') ? no.direita.chamado : null);
                                if (alvoMetP) {
                                    const recP = await avaliarNo(alvoMetP.objeto);
                                    const propP = alvoMetP.computado ? await avaliarNo(alvoMetP.propriedade) : alvoMetP.propriedade;
                                    if (recP && (typeof recP === 'object' || typeof recP === 'function') && !BLOCKLIST_PROPS_PERIGOSAS.has(String(propP)) && typeof recP[propP] === 'function') {
                                        return await recP[propP].apply(recP, argsPipeAll);
                                    }
                                }
                            }
                            if (fnPipeNome) {
                                if (PipeSync && typeof PipeSync.operacaoPermitidaNoManifest === 'function') {
                                    const gAst = PipeSync.operacaoPermitidaNoManifest(fnPipeNome);
                                    if (!gAst.permitida) {
                                        throw new Error(`Função "${fnPipeNome}" indisponível com as permissões atuais da extensão (requer: ${gAst.faltantes.join(', ')}).`);
                                    }
                                }
                                /* DBG-12: Conecta helpers de estagios Pipe ao escopo real do motor AST (gravarVarF e exportarVars) */
                                const helpersPipeAst = {
                                    gravarVar: (kV, vV) => {
                                        try { gravarVarF(kV, vV); } catch (_) { }
                                    },
                                    variaveisSnapshot: exportarVars(),
                                    ponteWit: this._ponteWit || null,
                                    sessaoId: String(opcoes.sessaoId || ''),
                                    tabAlvoId: Number(opcoes.tabAlvoId || 0),
                                    signal
                                };
                                if (PipeSync && typeof PipeSync.executarEstagio === 'function') {
                                    const rP = PipeSync.executarEstagio(valEnt, fnPipeNome, fnPipeArgs, helpersPipeAst);
                                    if (rP !== undefined) return rP;
                                }
                                const argStr = fnPipeArgs.map((x) => { try { return JSON.stringify(x); } catch (_) { return 'null'; } }).join(', ');
                                const exprStage = fnPipeArgs.length > 0 ? `${fnPipeNome}(${argStr})` : fnPipeNome;
                                if (PipeSync && typeof PipeSync.executar === 'function') {
                                    const rP = PipeSync.executar(valEnt, exprStage, helpersPipeAst);
                                    if (rP !== undefined) return rP;
                                }
                                if (PipeAsync && typeof PipeAsync.executarAsync === 'function') {
                                    return await PipeAsync.executarAsync(valEnt, exprStage, helpersPipeAst);
                                }
                            }
                            return valEnt;
                        }
                        if (no.operador === '&&') { const a = await avaliarNo(no.esquerda); return a ? Boolean(await avaliarNo(no.direita)) : false; }
                        if (no.operador === '||') { const a = await avaliarNo(no.esquerda); return a ? true : Boolean(await avaliarNo(no.direita)); }
                        if (no.operador === '??') { const a = await avaliarNo(no.esquerda); return (a !== null && a !== undefined) ? a : await avaliarNo(no.direita); }
                        if (no.operador === '?:') { const a = await avaliarNo(no.esquerda); return a ? a : await avaliarNo(no.direita); }
                        const a = await avaliarNo(no.esquerda), b = await avaliarNo(no.direita);
                        registrarEspecializacao(no, `${typeof a}${no.operador}${typeof b}`);
                        if (no.operador === '&') return String(a ?? '') + String(b ?? '');
                        if (no.operador === '+') { if (Array.isArray(a)) return Array.isArray(b) ? a.concat(b) : a.concat([b]); if (a instanceof Date) return new Date(a.getTime() + Number(b || 0) * 86400000); return (typeof a === 'number' && typeof b === 'number') ? (a + b) : (String(a ?? '') + String(b ?? '')); }
                        if (no.operador === '-') { if (Array.isArray(a)) { const rem = Array.isArray(b) ? b : [b]; return a.filter((x) => !rem.includes(x)); } if (a instanceof Date) return (b instanceof Date) ? (a.getTime() - b.getTime()) : new Date(a.getTime() - Number(b || 0) * 86400000); return (typeof a === 'string' && b) ? a.split(String(b)).join('') : (Number(a) - Number(b)); }
                        if (no.operador === '*') return (typeof a === 'string' && typeof b === 'number') ? a.repeat(Math.max(0, Math.trunc(b))) : (Number(a) * Number(b));
                        if (no.operador === '/') return Number(b) !== 0 ? (Number(a) / Number(b)) : 0;
                        if (no.operador === 'div') return Number(b) !== 0 ? Math.trunc(Number(a) / Number(b)) : 0;
                        if (no.operador === '%' || no.operador === 'mod') return Number(b) !== 0 ? (Number(a) % Number(b)) : 0;
                        if (no.operador === '**') return Math.pow(Number(a), Number(b));
                        if (no.operador === '..' || no.operador === '..=') {
                            const i0 = Math.trunc(Number(a) || 0), i1 = Math.trunc(Number(b) || 0);
                            const pRaw = no.passo ? Number(await avaliarNo(no.passo)) : 0;
                            const stp = (Number.isFinite(pRaw) && pRaw !== 0) ? Math.trunc(pRaw) : (i0 <= i1 ? 1 : -1);
                            const arr = [];
                            if ((stp > 0 && i0 <= i1) || (stp < 0 && i0 >= i1)) {
                                for (let k = i0; stp > 0 ? k <= i1 : k >= i1; k += stp) { arr.push(k); if (arr.length >= 2000) break; }
                            }
                            return arr;
                        }
                        if (no.operador === 'xor') return Boolean(a) !== Boolean(b);
                        if (no.operador === 'in' || no.operador === 'not_in') {
                            let hitIn = false;
                            if (Array.isArray(b)) hitIn = b.includes(a);
                            else if (typeof b === 'string') hitIn = b.includes(String(a ?? ''));
                            else if (b && typeof b === 'object') hitIn = Object.prototype.hasOwnProperty.call(b, String(a));
                            return no.operador === 'not_in' ? !hitIn : hitIn;
                        }
                        if (no.operador === 'is' || no.operador === 'is_not') {
                            const tpAlvo = String(b ?? '').trim().toLowerCase();
                            let hitIs = false;
                            if (tpAlvo === 'null') hitIs = (a === null || a === undefined);
                            else if (tpAlvo === 'array' || tpAlvo === 'list') hitIs = Array.isArray(a);
                            else if (tpAlvo === 'blank') hitIs = (a === null || a === undefined || String(a).trim() === '');
                            else if (tpAlvo === 'empty') hitIs = (a === null || a === undefined || (typeof a === 'string' && a.length === 0) || (Array.isArray(a) && a.length === 0) || (typeof a === 'object' && !Array.isArray(a) && Object.keys(a).length === 0));
                            else if (tpAlvo === 'int' || tpAlvo === 'integer') hitIs = (typeof a === 'number' && Number.isInteger(a));
                            else if (tpAlvo === 'object' || tpAlvo === 'record') hitIs = Boolean(a && typeof a === 'object' && !Array.isArray(a));
                            else hitIs = (typeof a === tpAlvo);
                            return no.operador === 'is_not' ? !hitIs : hitIs;
                        }
                        if (no.operador === '===') return a === b;
                        if (no.operador === '!==') return a !== b;
                        if (no.operador === '==') return a == b;
                        if (no.operador === '!=' || no.operador === '<>') return a != b;
                        if (no.operador === '~' || no.operador === '~=') {
                            const sb = String(b ?? '');
                            const mRx = sb.match(/^\/(.+)\/([dgimsuvy]*)$/);
                            if (mRx) { try { return new RegExp(mRx[1], mRx[2] || 'i').test(String(a ?? '')); } catch (_) { return false; } }
                            return String(a ?? '').toLowerCase().includes(sb.toLowerCase());
                        }
                        if (no.operador === '~/') { try { return new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return false; } }
                        if (no.operador === '$=') return String(a ?? '').toLowerCase().endsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '^') return String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '!^' || no.operador === '!^=') return !String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '!$=') return !String(a ?? '').toLowerCase().endsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '^~') return String(a ?? '').toLowerCase().startsWith(String(b ?? '').toLowerCase());
                        if (no.operador === '=~') { try { return new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return false; } }
                        if (no.operador === '!*=') return !String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase());
                        if (no.operador === '!~/') { try { return !new RegExp(String(b ?? ''), 'i').test(String(a ?? '')); } catch (_) { return true; } }
                        if (no.operador === '!~' || no.operador === '!~=') { const sbN = String(b ?? ''); const mRxN = sbN.match(/^\/(.+)\/([dgimsuvy]*)$/); if (mRxN) { try { return !new RegExp(mRxN[1], mRxN[2] || 'i').test(String(a ?? '')); } catch (_) { return true; } } return !String(a ?? '').toLowerCase().includes(sbN.toLowerCase()); }
                        if (no.operador === '<') return a < b;
                        if (no.operador === '<=') return a <= b;
                        if (no.operador === '>') return a > b;
                        if (no.operador === '>=') return a >= b;
                        if (no.operador === '??') return (a !== null && a !== undefined) ? a : b;
                        if (no.operador === '?:') return a ? a : b;
                        return null;
                    }
                    case 'Chamada': {
                        const metaArgsChamada = { namedArgs: null, namedArgIdentNames: null, argIdentNames: [] };
                        const avaliarArgsChamada = async () => {
                            const resA = [];
                            metaArgsChamada.namedArgs = null; metaArgsChamada.namedArgIdentNames = null; metaArgsChamada.argIdentNames = [];
                            for (let i = 0; i < (no.argumentos || []).length; i++) {
                                const argN = no.argumentos[i];
                                if (argN && argN.tipoNo === 'Espalhamento') {
                                    const sprVal = await avaliarNo(argN.argumento);
                                    if (sprVal != null && typeof sprVal[Symbol.iterator] === 'function') { for (const sv of sprVal) { resA.push(sv); metaArgsChamada.argIdentNames.push(''); } }
                                } else if (argN && argN.tipoNo === 'ArgumentoNomeado') {
                                    const valNm = await avaliarNo(argN.valor), chNm = String(argN.nome || '').trim();
                                    if (chNm) {
                                        if (!metaArgsChamada.namedArgs) metaArgsChamada.namedArgs = Object.create(null);
                                        metaArgsChamada.namedArgs[chNm] = valNm;
                                        if (argN.valor && argN.valor.tipoNo === 'Identificador' && argN.valor.nome) {
                                            if (!metaArgsChamada.namedArgIdentNames) metaArgsChamada.namedArgIdentNames = Object.create(null);
                                            metaArgsChamada.namedArgIdentNames[chNm] = String(argN.valor.nome);
                                        }
                                    }
                                    resA.push(valNm);
                                    metaArgsChamada.argIdentNames.push((argN.valor && argN.valor.tipoNo === 'Identificador' && argN.valor.nome) ? String(argN.valor.nome) : '');
                                } else {
                                    resA.push(await avaliarNo(argN));
                                    metaArgsChamada.argIdentNames.push((argN && argN.tipoNo === 'Identificador' && argN.nome) ? String(argN.nome) : '');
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
                            if (this._ponteWit && this._ponteWit.possui(nomeFn)) return await this._ponteWit.invocarWit(nomeFn, argsWit, { contextoId, signal, capabilities, bus: busAtivo, namedArgs: metaArgsChamada.namedArgs, namedArgIdentNames: metaArgsChamada.namedArgIdentNames, argIdentNames: metaArgsChamada.argIdentNames, lerVariavelLocal: lerVarF });
                            return await this._ffi.invocar(nomeFn, argsWit, { contextoId, signal });
                        }
                        /* 3) Chamada de método em objeto (DOM/Web API, super.metodo(), instância de classe, Array/String/Math) preservando `this`! */
                        if (no.chamado && no.chamado.tipoNo === 'AcessoMembro') {
                            const objRec = await avaliarNo(no.chamado.objeto);
                            const propMet = no.chamado.computado ? await avaliarNo(no.chamado.propriedade) : no.chamado.propriedade;
                            const propMetStr = String(propMet ?? '');
                            /* Extensoes seguras estilo .has/.notHas/.equals/.matches para string, Array e Object sem alterar prototypes */
                            if (objRec !== null && objRec !== undefined && typeof objRec[propMetStr] !== 'function' && !(typeof objRec === 'string' && /^@@?_|^#_/.test(objRec))) {
                                if (typeof objRec === 'string') {
                                    const sLow = objRec.toLowerCase();
                                    const _argsStr = () => avaliarArgsChamada();
                                    if (propMetStr === 'has' || propMetStr === 'contains') { const as = await _argsStr(); return as.some((x) => sLow.includes(String(x ?? '').toLowerCase())); }
                                    if (propMetStr === 'notHas' || propMetStr === 'notContains') { const as = await _argsStr(); return as.every((x) => !sLow.includes(String(x ?? '').toLowerCase())); }
                                    if (propMetStr === 'notStartsWith') { const as = await _argsStr(); return as.every((x) => !sLow.startsWith(String(x ?? '').toLowerCase())); }
                                    if (propMetStr === 'notEndsWith') { const as = await _argsStr(); return as.every((x) => !sLow.endsWith(String(x ?? '').toLowerCase())); }
                                    if (propMetStr === 'equals') { const as = await _argsStr(); return as.some((x) => objRec === String(x ?? '')); }
                                    if (propMetStr === 'notEquals') { const as = await _argsStr(); return as.every((x) => objRec !== String(x ?? '')); }
                                    if (propMetStr === 'equalsIgnoreCase') { const as = await _argsStr(); return as.some((x) => sLow === String(x ?? '').toLowerCase()); }
                                    if (propMetStr === 'notEqualsIgnoreCase') { const as = await _argsStr(); return as.every((x) => sLow !== String(x ?? '').toLowerCase()); }
                                    if (propMetStr === 'matches') { const as = await _argsStr(); try { return new RegExp(String(as[0] ?? ''), String(as[1] || 'i')).test(objRec); } catch (_) { return false; } }
                                    if (propMetStr === 'notMatches') { const as = await _argsStr(); try { return !new RegExp(String(as[0] ?? ''), String(as[1] || 'i')).test(objRec); } catch (_) { return true; } }
                                } else if (Array.isArray(objRec)) {
                                    if (propMetStr === 'has' || propMetStr === 'contains') { const as = await avaliarArgsChamada(); return as.some((x) => objRec.includes(x)); }
                                    if (propMetStr === 'notHas' || propMetStr === 'notContains') { const as = await avaliarArgsChamada(); return as.every((x) => !objRec.includes(x)); }
                                    if (propMetStr === 'isEmpty') { await avaliarArgsChamada(); return objRec.length === 0; }
                                    if (propMetStr === 'notEmpty') { await avaliarArgsChamada(); return objRec.length > 0; }
                                } else if (typeof objRec === 'object') {
                                    if (propMetStr === 'has' || propMetStr === 'hasKey') { const as = await avaliarArgsChamada(); return as.some((k) => Object.prototype.hasOwnProperty.call(objRec, String(k))); }
                                    if (propMetStr === 'notHas' || propMetStr === 'notHasKey') { const as = await avaliarArgsChamada(); return as.every((k) => !Object.prototype.hasOwnProperty.call(objRec, String(k))); }
                                    if (propMetStr === 'hasValue') { const as = await avaliarArgsChamada(); const valsO = Object.values(objRec); return as.some((v) => valsO.includes(v)); }
                                    if (propMetStr === 'notHasValue') { const as = await avaliarArgsChamada(); const valsO = Object.values(objRec); return as.every((v) => !valsO.includes(v)); }
                                }
                            }
                            if (typeof objRec === 'string' && this._ponteWit) {
                                let fnWitMet = '';
                                if (/^@@?_/.test(objRec)) {
                                    if (this._ponteWit.possui('web.' + propMetStr)) fnWitMet = 'web.' + propMetStr;
                                    else if (this._ponteWit.possui('dom.' + propMetStr)) fnWitMet = 'dom.' + propMetStr;
                                } else if (/^#_/.test(objRec)) {
                                    if (this._ponteWit.possui('tab.' + propMetStr)) fnWitMet = 'tab.' + propMetStr;
                                    else if (this._ponteWit.possui('window.' + propMetStr)) fnWitMet = 'window.' + propMetStr;
                                }
                                if (fnWitMet) {
                                    const argsWitMet = await avaliarArgsChamada();
                                    return await this._ponteWit.invocarWit(fnWitMet, [objRec, ...argsWitMet], {
                                        contextoId, signal, capabilities, bus: busAtivo,
                                        namedArgs: metaArgsChamada.namedArgs, namedArgIdentNames: metaArgsChamada.namedArgIdentNames,
                                        argIdentNames: [objRec].concat(metaArgsChamada.argIdentNames)
                                    });
                                }
                            }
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
                                const StdMet = (root && root.JusGovMarcaStdlibCryptoAmbiente) || null;
                                const MatMet = StdMet && StdMet.MatrizEngine;
                                if (MatMet && typeof objRec === 'object' && !objRec.__marcaInstancia) {
                                    const mAlias = { dims: 'shape', exists: 'has', delete: 'remove', concat: 'merge', push: 'append', distinct: 'unique', transform: 'map', replace: 'replaceAll' }[propMetStr] || propMetStr;
                                    if (typeof MatMet[mAlias] === 'function') {
                                        const argsMat = await avaliarArgsChamada();
                                        return MatMet[mAlias](objRec, ...argsMat);
                                    }
                                }
                                if (no.opcional || no.chamado.opcional) return undefined;
                                if (objRec.__marcaInstancia) {
                                    throw Object.assign(new Error(`Método "${propMetStr}" não encontrado na instância de "${objRec.__classe}".`), { codigo: 'OO_METODO_INEXISTENTE' });
                                }
                            } else if (no.opcional || no.chamado.opcional) {
                                return undefined;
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
                            if (no.opcional && typeof valLexCall !== 'function') return undefined;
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
                        if (fnLow === 'isblank' || fnLow === 'isblankorerror') return argsAval.length === 0 ? true : argsAval.every((v) => v === null || v === undefined || String(v).trim() === '');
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
                            /* Fix Critico Base/Onda 1: elimina TDZ ReferenceError em raizSub e normaliza tipoNo:'Bloco' */
                            const uSub = subSpec && subSpec.unidadeIrAst;
                            const raizSub = (uSub && (uSub.raiz || (uSub.tipoNo ? uSub : null))) || (subSpec && subSpec.raiz) || (subSpec && subSpec.ast) || (subSpec && Array.isArray(subSpec.corpo) ? { tipoNo: 'Bloco', corpo: subSpec.corpo } : null);
                            if (raizSub) {
                                const nomeSub = String(subSpec.nome || nomeFn);
                                const prevCodBruto = codigoFonteBruto;
                                const prevLinhasSrc = linhasCodigoFonte;
                                const prevRotinaNm = rotinaAtualNome;
                                const prevCallLen = callStack.length;
                                const dynSub = new EscopoLocalDinamicoUuid(null, heapLocaisUuid, nomeSub, true);
                                const lexSub = lexEnv.estender();
                                pilhaEscopos.push(Object.create(null));
                                if (Array.isArray(subSpec.variaveisLocais)) {
                                    subSpec.variaveisLocais.forEach((vl) => {
                                        if (!vl || !vl.nome || vl.desabilitado) return;
                                        let vInitL = vl.valor !== undefined ? vl.valor : '';
                                        if (vInitL && typeof vInitL === 'object') {
                                            try { vInitL =structuredClone(vInitL); } catch (_) { }
                                        }
                                        dynSub.definir(limparNm(vl.nome), vInitL, false);
                                    });
                                }
                                /* Vincula parametrosEntrada (string separada por virgula ou array) ao escopo da subrotina */
                                const rawParamsIn = subSpec.parametrosEntrada;
                                const listaParamsIn = Array.isArray(rawParamsIn)
                                    ? rawParamsIn
                                    : (typeof rawParamsIn === 'string' && rawParamsIn.trim() ? rawParamsIn.split(',').map((s) => s.trim()).filter(Boolean) : []);
                                listaParamsIn.forEach((pItem, idxP) => {
                                    let nmP = '', valDefP = undefined;
                                    if (typeof pItem === 'string') {
                                        const idxEqP = pItem.indexOf('=');
                                        nmP = limparNm(idxEqP >= 0 ? pItem.slice(0, idxEqP) : pItem);
                                        if (idxEqP >= 0) {
                                            const rawDef = pItem.slice(idxEqP + 1).trim();
                                            if ((rawDef.startsWith('"') && rawDef.endsWith('"')) || (rawDef.startsWith("'") && rawDef.endsWith("'"))) valDefP = rawDef.slice(1, -1);
                                            else if (rawDef.toLowerCase() === 'true') valDefP = true;
                                            else if (rawDef.toLowerCase() === 'false') valDefP = false;
                                            else if (/^-?\d+(?:\.\d+)?$/.test(rawDef)) valDefP = Number(rawDef);
                                            else valDefP = rawDef;
                                        }
                                    } else if (pItem && typeof pItem === 'object' && pItem.nome) {
                                        nmP = limparNm(pItem.nome);
                                        valDefP = pItem.valorPadrao !== undefined ? pItem.valorPadrao : pItem.valor;
                                    }
                                    if (!nmP) return;
                                    const valParam = (idxP < argsAval.length && argsAval[idxP] !== undefined) ? argsAval[idxP] : valDefP;
                                    dynSub.definir(nmP, valParam, false);
                                    lexSub.definir(nmP, valParam, false);
                                });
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
                                    const rSub = await criarAvaliadorFibra(dynSub, lexSub)(raizSub);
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
                        if (ehSinalDebugPasso(condSe)) return condSe;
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
                            const listaTestes = Array.isArray(cs.testes) && cs.testes.length > 0 ? cs.testes : [cs.teste];
                            let ok = false;
                            for (let itC = 0; itC < listaTestes.length && !ok; itC++) {
                                const tNo = listaTestes[itC];
                                if (tNo && tNo.tipoNo === 'Identificador' && tNo.nome === '_') { ok = true; break; }
                                const tv = await avaliarNo(tNo);
                                if (tNo && tNo.tipoNo === 'ExpressaoBinaria' && (tNo.operador === '..' || tNo.operador === '..=') && Array.isArray(tv)) {
                                    ok = tv.includes(disc) || tv.includes(Number(disc));
                                } else {
                                    const opC = cs.operador || '==';
                                    if (opC === '~' || opC === '~=') ok = String(disc ?? '').toLowerCase().includes(String(tv ?? '').toLowerCase());
                                    else if (opC === '^') ok = String(disc ?? '').toLowerCase().startsWith(String(tv ?? '').toLowerCase());
                                    else if (opC === '$=') ok = String(disc ?? '').toLowerCase().endsWith(String(tv ?? '').toLowerCase());
                                    else if (opC === '~/') { try { ok = new RegExp(String(tv ?? ''), 'i').test(String(disc ?? '')); } catch (_) { ok = false; } }
                                    else if (opC === '!~' || opC === '!~=') ok = !String(disc ?? '').toLowerCase().includes(String(tv ?? '').toLowerCase());
                                    else if (opC === '!^' || opC === '!^=') ok = !String(disc ?? '').toLowerCase().startsWith(String(tv ?? '').toLowerCase());
                                    else if (opC === '!$=') ok = !String(disc ?? '').toLowerCase().endsWith(String(tv ?? '').toLowerCase());
                                    else if (opC === '^~') ok = String(disc ?? '').toLowerCase().startsWith(String(tv ?? '').toLowerCase());
                                    else if (opC === '=~') { try { ok = new RegExp(String(tv ?? ''), 'i').test(String(disc ?? '')); } catch (_) { ok = false; } }
                                    else if (opC === '!*=') ok = !String(disc ?? '').toLowerCase().includes(String(tv ?? '').toLowerCase());
                                    else if (opC === '!~/') { try { ok = !new RegExp(String(tv ?? ''), 'i').test(String(disc ?? '')); } catch (_) { ok = true; } }
                                    else if (opC === '===') ok = (disc === tv);
                                    else if (opC === '!==') ok = (disc !== tv);
                                    else if (opC === '!=') ok = (disc !== tv && String(disc) !== String(tv));
                                    else if (opC === '<') ok = disc < tv;
                                    else if (opC === '<=') ok = disc <= tv;
                                    else if (opC === '>') ok = disc > tv;
                                    else if (opC === '>=') ok = disc >= tv;
                                    else ok = (disc === tv || String(disc) === String(tv));
                                }
                            }
                            if (ok && cs.guarda) ok = Boolean(await avaliarNo(cs.guarda));
                            if (ok) {
                                let ultValSw = undefined;
                                let continuarProxCaso = false;
                                for (let j = 0; j < (cs.corpo || []).length; j++) {
                                    const rC = await avaliarNo(cs.corpo[j]);
                                    if (ehSinalDebugPasso(rC) || (rC && rC.__sig === SINAL_RETORNO)) return rC;
                                    if (rC && rC.__sig === SINAL_BREAK) {
                                        if (!rC.rotulo || (no.rotulo && rC.rotulo === no.rotulo) || rC.rotulo === 'switch' || rC.rotulo === 'case') {
                                            return no.ehExpressao ? ultValSw : undefined;
                                        }
                                        return rC;
                                    }
                                    if (rC && rC.__sig === SINAL_CONTINUE) {
                                        if (rC.rotulo === 'case' || rC.rotulo === 'switch' || (no.rotulo && rC.rotulo === no.rotulo)) {
                                            continuarProxCaso = true;
                                            break;
                                        }
                                        return rC;
                                    }
                                    ultValSw = rC;
                                }
                                if (continuarProxCaso) continue;
                                return no.ehExpressao ? ultValSw : undefined;
                            }
                        }
                        if (defCaso) {
                            let ultValDef = undefined;
                            for (let j = 0; j < (defCaso.corpo || []).length; j++) {
                                const rD = await avaliarNo(defCaso.corpo[j]);
                                if (ehSinalDebugPasso(rD) || (rD && rD.__sig === SINAL_RETORNO)) return rD;
                                if (rD && rD.__sig === SINAL_BREAK) return rD.rotulo ? rD : (no.ehExpressao ? ultValDef : undefined);
                                if (rD && rD.__sig === SINAL_CONTINUE) return rD;
                                ultValDef = rD;
                            }
                            return no.ehExpressao ? ultValDef : undefined;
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
                                if (ehSinalDebugPasso(condW)) return condW;
                                if (!condW) break;
                                const rW = await avaliarNo(no.corpo);
                                if (ehSinalDebugPasso(rW) || (rW && rW.__sig === SINAL_RETORNO)) return rW;
                                if (rW && rW.__sig === SINAL_BREAK) { if (!rW.rotulo || (no.rotulo && rW.rotulo === no.rotulo)) break; return rW; }
                                if (rW && rW.__sig === SINAL_CONTINUE) { if (!rW.rotulo || (no.rotulo && rW.rotulo === no.rotulo)) continue; return rW; }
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
                                if (ehSinalDebugPasso(rD) || (rD && rD.__sig === SINAL_RETORNO)) return rD;
                                if (rD && rD.__sig === SINAL_BREAK) { if (!rD.rotulo || (no.rotulo && rD.rotulo === no.rotulo)) break; return rD; }
                                if (rD && rD.__sig === SINAL_CONTINUE) { if (rD.rotulo && (!no.rotulo || rD.rotulo !== no.rotulo)) return rD; }
                                if (++itD >= maxD) break;
                                emExpressaoInterna++;
                                let condD;
                                try { condD = await avaliarNo(no.condicao); } finally { emExpressaoInterna--; }
                                if (ehSinalDebugPasso(condD)) return condD;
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
                        const itens = Array.isArray(lista) ? lista
                            : (typeof lista === 'string' ? Array.from(lista)
                            : (lista instanceof Set ? Array.from(lista)
                            : (lista instanceof Map ? Array.from(lista.entries())
                            : (lista && typeof lista === 'object' ? (no.padrao && no.padrao.kind === 'array' ? Object.entries(lista) : Object.values(lista)) : []))));
                        const nmIterBruto = String(no.variavel || '$__it').trim();
                        const nmIter = /^(?:\$\$?_|\$__)/.test(nmIterBruto) ? nmIterBruto : ('$__' + limparNm(nmIterBruto || 'it'));
                        const maxValP = no.maxIteracoes ? Number(await avaliarNo(no.maxIteracoes)) : 0;
                        const limP = (Number.isFinite(maxValP) && maxValP > 0) ? Math.min(itens.length, Math.trunc(maxValP)) : itens.length;
                        profundidadeExecucao++;
                        try {
                            for (let k = 0; k < limP; k++) {
                                if (no.padrao && no.padrao.kind && no.padrao.kind !== 'id') {
                                    await vincularPadrao(no.padrao, itens[k], envFibra(), false, avaliarNo, dynFrame);
                                } else {
                                    gravarVarF(nmIter, itens[k]);
                                }
                                const rP = await avaliarNo(no.corpo);
                                if (ehSinalDebugPasso(rP) || (rP && rP.__sig === SINAL_RETORNO)) return rP;
                                if (rP && rP.__sig === SINAL_BREAK) { if (!rP.rotulo || (no.rotulo && rP.rotulo === no.rotulo)) break; return rP; }
                                if (rP && rP.__sig === SINAL_CONTINUE) { if (!rP.rotulo || (no.rotulo && rP.rotulo === no.rotulo)) continue; return rP; }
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
                        profundidadeTry++;
                        let _resTryVal;
                        try { _resTryVal = await avaliarNo(no.blocoTry); profundidadeTry = Math.max(0, profundidadeTry - 1); return _resTryVal; } catch (errT) {
                            profundidadeTry = Math.max(0, profundidadeTry - 1);
                            if (no.blocoCatch) {
                                const catchEnv = envFibra().estender();
                                const dynCatch = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'catch');
                                const avCatch = criarAvaliadorFibra(dynCatch, catchEnv);
                                const errObj = (errT && errT.__marcaErro)
                                    ? errT
                                    : criarErroEstruturado((errT && errT.message) || String(errT), (errT && (errT.type || errT.name)) || 'AutomationError', (errT && errT.codigo) || 'AST_ERRO');
                                try {
                                    if (no.padraoCatch && no.padraoCatch.kind && no.padraoCatch.kind !== 'id') {
                                        await vincularPadrao(no.padraoCatch, errObj, catchEnv, false, avCatch, dynCatch);
                                    } else {
                                        const nmErrCatch = limparNm(no.varCatch || '_err');
                                        catchEnv.definir(nmErrCatch, errObj, false);
                                        dynCatch.definir(nmErrCatch, errObj, false);
                                    }
                                    return await avCatch(no.blocoCatch);
                                } finally {
                                    dynCatch.destruir();
                                }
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
                        const rotLp = String(no.rotulo || '').trim();
                        let itLp = 0;
                        while (itLp++ < maxLoop) {
                            const rLp = await avaliarNo(no.corpo);
                            if (rLp && rLp.__sig === SINAL_RETORNO) return rLp;
                            if (rLp && rLp.__sig === SINAL_BREAK) {
                                if (!rLp.rotulo || rLp.rotulo === rotLp) break;
                                return rLp;
                            }
                            if (rLp && rLp.__sig === SINAL_CONTINUE) {
                                if (!rLp.rotulo || rLp.rotulo === rotLp) continue;
                                return rLp;
                            }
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
                            const failEnv = envFibra().estender();
                            const dynFail = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'onfail');
                            const avFail = criarAvaliadorFibra(dynFail, failEnv);
                            const errFailObj = (ultimoErrRet && ultimoErrRet.__marcaErro)
                                ? ultimoErrRet
                                : criarErroEstruturado((ultimoErrRet && ultimoErrRet.message) || String(ultimoErrRet || 'Falha em retry'), (ultimoErrRet && (ultimoErrRet.type || ultimoErrRet.name)) || 'RetryError', (ultimoErrRet && ultimoErrRet.codigo) || 'AST_RETRY_EXHAUSTED');
                            try {
                                if (no.padraoErro && no.padraoErro.kind && no.padraoErro.kind !== 'id') {
                                    await vincularPadrao(no.padraoErro, errFailObj, failEnv, false, avFail, dynFail);
                                } else if (no.varErro) {
                                    const nmEr = limparNm(no.varErro);
                                    failEnv.definir(nmEr, errFailObj, false);
                                    dynFail.definir(nmEr, errFailObj, false);
                                }
                                return await avFail(no.blocoFalha);
                            } finally {
                                dynFail.destruir();
                            }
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
                            gravarVarF(nmSig, valSig);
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
                        const AvJsB = (root && root.JusGovJsTsAvaliador) || null;
                        const codB = String(no.codigo || '').trim();
                        if (!codB) return undefined;
                        if (ParJsB && AdpB) {
                            const astB = ParJsB.parse(codB, { sourceType: 'script' });
                            const canonB = AdpB.normalizar(astB);
                            return await avaliarNo(canonB);
                        }
                        /* ADR-227 / ADR-232: Fallback real MV3-safe via JusGovJsTsAvaliador com env estruturado ({ locais, resolverVar, definirVar }) */
                        if (AvJsB && typeof AvJsB.executarBloco === 'function') {
                            const varsSnap = exportarVars();
                            const envBloco = {
                                locais: varsSnap,
                                contextoThis: varsSnap,
                                resolverVar: (k) => lerVarF(String(k || '')),
                                definirVar: (k, v) => {
                                    const kLim = String(k || '');
                                    if (!kLim || BLOCKLIST_PROPS_PERIGOSAS.has(kLim)) return;
                                    varsSnap[kLim] = v;
                                    gravarVarF(kLim, v);
                                }
                            };
                            const rAv = AvJsB.executarBloco(codB, envBloco);
                            return (rAv && typeof rAv === 'object' && Object.prototype.hasOwnProperty.call(rAv, 'resultado')) ? rAv.resultado : rAv;
                        }
                        return undefined;
                    }
                    case 'ArgumentoNomeado': {
                        return no.valor ? await avaliarNo(no.valor) : undefined;
                    }
                    case 'ChamadaWit': {
                        const valsWit = [], argIdentNames = [];
                        let namedArgs = null, namedArgIdentNames = null;
                        const argsWit = Array.isArray(no.argumentos) ? no.argumentos : [];
                        for (let wi = 0; wi < argsWit.length; wi++) {
                            const aW = argsWit[wi];
                            if (aW && aW.tipoNo === 'ArgumentoNomeado') {
                                const valW = await avaliarNo(aW.valor), chW = String(aW.nome || '').trim();
                                if (chW) {
                                    if (!namedArgs) namedArgs = Object.create(null);
                                    namedArgs[chW] = valW;
                                    if (aW.valor && aW.valor.tipoNo === 'Identificador' && aW.valor.nome) { if (!namedArgIdentNames) namedArgIdentNames = Object.create(null); namedArgIdentNames[chW] = String(aW.valor.nome); }
                                }
                                valsWit.push(valW);
                                argIdentNames.push((aW.valor && aW.valor.tipoNo === 'Identificador' && aW.valor.nome) ? String(aW.valor.nome) : '');
                            } else {
                                valsWit.push(await avaliarNo(aW));
                                argIdentNames.push((aW && aW.tipoNo === 'Identificador' && aW.nome) ? String(aW.nome) : '');
                            }
                        }
                        if (this._ponteWit && typeof this._ponteWit.invocarWit === 'function') {
                            return await this._ponteWit.invocarWit(String(no.metodo || ''), valsWit, { contextoId, capabilities: opcoes.capabilities || null, bus: busAtivo, signal: opcoes.signal || null, namedArgs, namedArgIdentNames, argIdentNames, lerVariavelLocal: lerVarF });
                        }
                        return undefined;
                    }
                    case 'ComLock': {
                        /* ADR-221: Multi-lock ordenado anti-deadlock (`LOCK $_s1, $_s2 BEGIN ... END`) */
                        const argsLk = Array.isArray(no.argumentos) ? no.argumentos : [];
                        const chavesRaw = argsLk
                            .filter((a) => a && a.tipoNo === 'Identificador' && a.nome)
                            .map((a) => 'marca_lock::' + limparNm(a.nome));
                        const chavesUniq = Array.from(new Set(chavesRaw.length > 0 ? chavesRaw : ['marca_lock::default'])).sort();
                        const pendentes = chavesUniq.filter((c) => !locksRetidos.includes(c));
                        if (pendentes.length === 0) return await avaliarNo(no.corpo);
                        const infraLk = (root && root.JusGovInfraNativa) || (typeof globalThis !== 'undefined' ? globalThis.JusGovInfraNativa : null);
                        const adquirirRecursivo = async (idxLk) => {
                            if (idxLk >= pendentes.length) return await avaliarNo(no.corpo);
                            const chaveL = pendentes[idxLk];
                            const rodarComEsta = async () => {
                                this._locksAtivos.add(chaveL); locksRetidos.push(chaveL);
                                try { return await adquirirRecursivo(idxLk + 1); } finally {
                                    this._locksAtivos.delete(chaveL);
                                    const ix = locksRetidos.lastIndexOf(chaveL); if (ix >= 0) locksRetidos.splice(ix, 1);
                                    const fl = this._filasLock.get(chaveL);
                                    if (fl && fl.length > 0) { const p = fl.shift(); try { p(); } catch (_) { } }
                                }
                            };
                            if (infraLk && typeof infraLk.executarComTravaDistribuida === 'function') {
                                return await infraLk.executarComTravaDistribuida(chaveL, rodarComEsta, { timeoutMs: 15000 });
                            }
                            if (this._locksAtivos.has(chaveL)) {
                                await new Promise((resLk) => { if (!this._filasLock.has(chaveL)) this._filasLock.set(chaveL, []); this._filasLock.get(chaveL).push(resLk); });
                            }
                            return await rodarComEsta();
                        };
                        return await adquirirRecursivo(0);
                    }
                    case 'Paralelo': {
                        const ramos = Array.isArray(no.ramos) ? no.ramos : [];
                        const ClsME = (root && root.JusGovCoordenadorMestreEscravo) || null;
                        const executarRamoIsolado = async (rm, idx) => {
                            const dynRamo = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, `ramo#${idx + 1}`, true);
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
                        if (no.comando === 'break') return { __sig: SINAL_BREAK, rotulo: (no.alvo && no.alvo.nome) ? String(no.alvo.nome) : '' };
                        if (no.comando === 'continue') return { __sig: SINAL_CONTINUE, rotulo: (no.alvo && no.alvo.nome) ? String(no.alvo.nome) : '' };
                        if (no.comando === 'unset' || no.comando === 'delete') {
                            if (no.alvo && no.alvo.tipoNo === 'AcessoMembro') {
                                const objDel = await avaliarNo(no.alvo.objeto);
                                const propDel = no.alvo.computado ? await avaliarNo(no.alvo.propriedade) : no.alvo.propriedade;
                                if (objDel && typeof objDel === 'object' && !BLOCKLIST_PROPS_PERIGOSAS.has(String(propDel))) delete objDel[propDel];
                                return true;
                            }
                            if (no.alvo && no.alvo.tipoNo === 'Identificador' && no.alvo.nome) {
                                destruirVarF(no.alvo.nome);
                                return true;
                            }
                            return false;
                        }
                        if (no.comando === 'stop' || no.comando === 'exit') {
                            const msgStop = no.alvo ? await avaliarNo(no.alvo) : 'Automação encerrada por stop()';
                            throw Object.assign(new Error(String(msgStop || 'Automação encerrada')), { codigo: 'AST_STOP_APP', stopApp: true });
                        }
                        if (no.comando === 'throw') {
                            const valErr = no.alvo ? await avaliarNo(no.alvo) : 'throw';
                            if (valErr && (typeof Error.isError === 'function' ? Error.isError(valErr) : (valErr instanceof Error))) {
                                throw valErr;
                            }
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
                        if (no.comprehension) {
                            const cp = no.comprehension;
                            const listaC = await avaliarNo(cp.iteravel);
                            const itensC = Array.isArray(listaC) ? listaC : (typeof listaC === 'string' ? Array.from(listaC) : []);
                            const envC = envFibra().estender();
                            const dynC = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'comp');
                            const avC = criarAvaliadorFibra(dynC, envC);
                            const outC = [];
                            const nmC = limparNm(cp.variavel || '_it');
                            try {
                                for (let ic = 0; ic < itensC.length; ic++) {
                                    if (cp.padrao && cp.padrao.kind && cp.padrao.kind !== 'id') {
                                        await vincularPadrao(cp.padrao, itensC[ic], envC, false, avC, dynC);
                                    } else {
                                        envC.definir(nmC, itensC[ic], false);
                                        dynC.definir(nmC, itensC[ic], false);
                                    }
                                    if (cp.filtro && !(await avC(cp.filtro))) continue;
                                    outC.push(await avC(cp.expr));
                                }
                            } finally { dynC.destruir(); }
                            return outC;
                        }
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
                        /* ADR-226: Dict / Object Comprehension Python `{ [$k]: $v * 2 FOR [$k, $v] IN iter [IF cond] }` */
                        if (no.comprehension) {
                            const cpO = no.comprehension;
                            const listaOC = await avaliarNo(cpO.iteravel);
                            const itensOC = Array.isArray(listaOC) ? listaOC : (listaOC && typeof listaOC === 'object' ? Object.entries(listaOC) : []);
                            const envOC = envFibra().estender();
                            const dynOC = new EscopoLocalDinamicoUuid(dynFrame, heapLocaisUuid, 'dcomp');
                            const avOC = criarAvaliadorFibra(dynOC, envOC);
                            const outOC = {};
                            const nmOC = limparNm(cpO.variavel || '_it');
                            try {
                                for (let io = 0; io < itensOC.length; io++) {
                                    if (cpO.padrao && cpO.padrao.kind && cpO.padrao.kind !== 'id') {
                                        await vincularPadrao(cpO.padrao, itensOC[io], envOC, false, avOC, dynOC);
                                    } else {
                                        envOC.definir(nmOC, itensOC[io], false);
                                        dynOC.definir(nmOC, itensOC[io], false);
                                    }
                                    if (cpO.filtro && !(await avOC(cpO.filtro))) continue;
                                    const chOC = String(await avOC(cpO.chaveExpr) ?? '');
                                    if (chOC && !BLOCKLIST_PROPS_PERIGOSAS.has(chOC)) outOC[chOC] = await avOC(cpO.valor);
                                }
                            } finally { dynOC.destruir(); }
                            return outOC;
                        }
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
                        const maxValRaw = (no.maxIteracoes && typeof no.maxIteracoes === 'object') ? await avLoop(no.maxIteracoes) : no.maxIteracoes;
                        const maxItFor = Math.max(1, Number(maxValRaw || 5000));
                        let itFor = 0;
                        try {
                            if (no.inicializador) await avLoop(no.inicializador);
                            while (true) {
                                if (no.condicao) {
                                    emExpressaoInterna++;
                                    let condFor;
                                    try { condFor = await avLoop(no.condicao); } finally { emExpressaoInterna--; }
                                    if (ehSinalDebugPasso(condFor)) return condFor;
                                    if (!condFor) break;
                                }
                                if (++itFor > maxItFor) break;
                                const rFor = await avLoop(no.corpo);
                                if (ehSinalDebugPasso(rFor) || (rFor && rFor.__sig === SINAL_RETORNO)) return rFor;
                                if (rFor && rFor.__sig === SINAL_BREAK) { if (!rFor.rotulo) break; return rFor; }
                                if (rFor && rFor.__sig === SINAL_CONTINUE && rFor.rotulo) return rFor;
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
                            await vincularParametrosChamada(no.padroesParametros, paramsFn, callArgs, fnEnv, criarAvaliadorFibra(dynFn, fnEnv), dynFn);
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
                            await vincularParametrosChamada(metDef.padroesParametros, metDef.parametros, mArgs, fnEnv, criarAvaliadorFibra(dynMet, fnEnv), dynMet);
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
                            this.__marcaClasseRef = Klass;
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
                        Klass.__marcaClasseNome = no.nome || 'ClasseAnonima';
                        Klass.__marcaClassePaiNome = no.classePai || (SuperClass && (SuperClass.__marcaClasseNome || SuperClass.name)) || '';
                        Klass.__marcaClassePaiRef = SuperClass || null;
                        Klass.__marcaMetodosMeta = [];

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
                            const pListM = Array.isArray(m.parametros) ? m.parametros.map((p, idxP) => '${' + (idxP + 1) + ':' + p + '}').join(', ') : '';
                            Klass.__marcaMetodosMeta.push({ nome: m.nome, kind: kindM, estatico: Boolean(m.estatico), parametros: Array.isArray(m.parametros) ? m.parametros.slice() : [], mascara: kindM === 'get' ? m.nome : (kindM === 'set' ? (m.nome + ' = ${1:valor}') : (m.nome + '(' + pListM + ')')) });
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

            /* ADR-081: Console Watch / REPL ao vivo (`Debugger.evaluate`) no frame selecionado - 100% CSP-Safe sem eval! */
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
                    constantes: Object.assign({}, escopoConstantes), sucesso: true, modo: 'modo1_interpretado', resultado: valorRetorno,
                    passosExecutados: passos, gasConsumido: gasUsado, duracaoMs: Math.max(1, Date.now() - tIni),
                    variaveis: exportarVars(), grafoReativo: motorReativo ? motorReativo.exportarGrafoDependencias() : null,
                    eventLogReativo: motorReativo ? motorReativo.exportarEventLog(40) : [],
                    profiler: { hotSpots, especializacaoTruffle: { sites: especializacaoPorNo.size, monomorficos: mono, polimorficos: poli, megamorficos: mega, hits: icHits, misses: icMisses, hitRatePct: totIc > 0 ? Math.round((icHits / totIc) * 100) : 100 } },
                    errosRecuperados, totalErrosRecuperados: errosRecuperados.length,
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

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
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
