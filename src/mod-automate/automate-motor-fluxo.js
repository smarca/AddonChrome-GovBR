/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-motor-fluxo.js
- Hash: e5188b1de030ddd7bb442a81f71bece5
- Sign: 15d1ad4a7bd40b58cdd08c5c8862c5f8cabcf618133f7ef5a581f1c84678d84a
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-motor-fluxo.js
 *
 * @MAPA-IA
 * - Arquivo: src/mod-automate/automate-motor-fluxo.js
 * - Modulo: mod-automate (Motor Declarativo de Fluxos, Variaveis e Subfluxos PJe)
 * - Contexto: Content Script / ISOLATED World e Runners Headless V8
 * - Dependencias: JusGovAutomateSeletores, JusGovAutomateEspera, JusGovAutomateDialogos
 * - Responsabilidade: Manter o estado de variaveis da automacao, interpretar passos declarativos JSON
 *   (para o futuro Pseudo-Editor) e executar todos os 23 subfluxos declarativos por contexto
 *   (`ValoresPadrão`, `Checkagem`, `GetInfo_Tarefa_Listagem`, `SetInfo_Tarefa`, `GetInfo_Processo_Listagem#º`,
 *   `GetInfo_Processo_Tarefa`, `AguardarNovaTarefa`, `AguardarNovoProcesso`, `DialogoCFG`, `DialogoStartTarefa`,
 *   `Selecionar_ListaAutos`, `AutosDocs_Abrir`, `AutosDocs_Fechar`, `AutosDocs_FecharTodos`, `PrazosFases`,
 *   `Etiqueta_Tarefas`, `TarefaModAuto`, `DialogoAção_Histórico`, `DialogoAção`, `EncaminharBnt`,
 *   `Movimentar_MenuEncaminhar`, `Movimentar_Chk`, `Listagem_Chk`, `DialogoLoop` e `Main`).
 * - Isolamento: 100% independente; pode ser removido sem quebrar nenhum outro modulo.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateMotorFluxo = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Motor de execucao de fluxos declarativos e subfluxos de automacao do PJe.
     */
    class JusGovAutomateMotorFluxo {
        /**
         * @param {Object} [opcoes]
         * @param {Object} [opcoes.dadosAutomate] Schema completo carregado de `automate-dados.json`.
         * @param {Object} [opcoes.seletores] Instancia de JusGovAutomateSeletores.
         * @param {Object} [opcoes.espera] Instancia de JusGovAutomateEspera.
         * @param {Object} [opcoes.dialogos] Instancia de JusGovAutomateDialogos.
         * @param {Function} [opcoes.ponteAbas] Callback opcional `(acao, payload) => Promise<any>` para coordenar abas via Background SW.
         */
        constructor(opcoes = {}) {
            this.dadosAutomate = (opcoes && opcoes.dadosAutomate && typeof opcoes.dadosAutomate === 'object')
                ? JSON.parse(JSON.stringify(opcoes.dadosAutomate))
                : {};
            this.seletores = (opcoes && opcoes.seletores) ? opcoes.seletores : null;
            this.espera = (opcoes && opcoes.espera) ? opcoes.espera : null;
            this.dialogos = (opcoes && opcoes.dialogos) ? opcoes.dialogos : null;
            this.ponteAbas = (opcoes && typeof opcoes.ponteAbas === 'function') ? opcoes.ponteAbas : null;
            this.onStatus = (opcoes && typeof opcoes.onStatus === 'function') ? opcoes.onStatus : null;
            this.onTelemetria = (opcoes && typeof opcoes.onTelemetria === 'function') ? opcoes.onTelemetria : null;

            this.variaveis = {};
            this._escoposContexto = new Map();
            this.contextoAtivoId = '';
            this._urlTopoAba = '';
            this.historicoLogs = [];
            this.emExecucao = false;
            this._pilhaFluxosExecucao = [];
            this._rotinasAtivasMap = new Map();
            this._comandosEmCurso = new Map();
            this._ultimaChaveExecCmd = new Map();
            this._seqFiberExec = 0;
            this._semaforosAtivosDono = new Set();
            this._tokensPosseSemaforo = new Map();
            this._ultimoYieldTs = Date.now();
            this._arvoreTarefasParalelas = new Map();
            this._pilhaTarefasParalelas = [];
            this._seqTarefaParalela = 0;
            /* Baseline pos-configuracao para filtro de variaveis modificadas na execucao */
            this._baselineVarsExecucao = null;
            this._varsModificadasExecucao = new Set();
            this._vinculosVariaveisDom = new Map();
            const ClsParserMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function')
                ? self.JusGovAutomateParserMd
                : ((typeof require === 'function') ? (() => { try { return require('./automate-parser-md.js'); } catch (_) { return null; } })() : null);
            this._parserMd = ClsParserMd ? new ClsParserMd() : null;

            if (this.seletores && typeof this.seletores.definirResolvedorVariavel === 'function') {
                this.seletores.definirResolvedorVariavel((nomeVar) => this.obterVariavel(nomeVar));
            }

            /* ARQ-29: Ponte para VM Bytecode, FFI DOM/Tab, Auto-Cura e Monitoramento de Resultados */
            const ClsPonteVm = (typeof self !== 'undefined' && typeof self.JusGovMarcaPonteWitWebIdl === 'function' ? self.JusGovMarcaPonteWitWebIdl : null)
                || ((typeof require === 'function') ? (() => { try { return require('./runtime/ponte-wit-webidl.js'); } catch (_) { return null; } })() : null);
            /* ADR-015: Statecharts (FSM), JSON Schema, Programação Funcional (PF) e Signals Reativos (FRP) no Motor */
            const ClsFsm = (typeof self !== 'undefined' && typeof self.JusGovMarcaStatechart === 'function') ? self.JusGovMarcaStatechart : null;
            const ClsPar = (typeof self !== 'undefined' && typeof self.JusGovMarcaParadigmas === 'function') ? self.JusGovMarcaParadigmas : null;
            this.fsm = ClsFsm ? new ClsFsm({ onTransicao: (idM, reg) => this.registrarLog('Statechart', `${idM}: ${reg.de} -> ${reg.para} (${reg.evento})`) }) : null;
            this.paradigmas = ClsPar ? new ClsPar({ onMudancaGlobal: (ev) => this.registrarLog('SignalFRP', `${ev.nome} = ${JSON.stringify(ev.atual)}`) }) : null;
            /* ADR-020: Observador Reativo em 2 níveis (Global Raiz + Direcionado por Objeto Encontrado) */
            const ClsObsObj = (typeof self !== 'undefined' && typeof self.JusGovObservadorObjetosReativo === 'function')
                ? self.JusGovObservadorObjetosReativo
                : ((typeof window !== 'undefined' && typeof window.JusGovObservadorObjetosReativo === 'function') ? window.JusGovObservadorObjetosReativo : null);
            this.observadorObjetos = ClsObsObj ? new ClsObsObj({
                seletores: this.seletores,
                aoAtualizarVariavel: (nomeVar, val) => this.definirVariavel(nomeVar, val, { origemVinculoDom: true }),
                aoAtualizarSignal: (nmSig, val) => { if (this.paradigmas && this.paradigmas.signals) this.paradigmas.signals.definir(nmSig, val); },
                aoDispararRotina: (rotina, args) => { this.executarSubfluxoPorNome(rotina, args || {}).catch(() => { }); }
            }) : null;
            this._ponteVmPje = ClsPonteVm ? new ClsPonteVm(this) : null;

            this.resetarValoresPadrao();
        }

        /**
         * Registra um evento no log em memoria da sessao de automacao.
         * @param {string} subfluxo
         * @param {string} mensagem
         * @param {Object} [detalhes]
         */
        registrarLog(subfluxo, mensagem, detalhes = null) {
            const entrada = {
                timestamp: Date.now(),
                subfluxo: String(subfluxo || 'MotorFluxo'),
                mensagem: String(mensagem || ''),
                detalhes: detalhes || null
            };
            this.historicoLogs.push(entrada);
            if (this.historicoLogs.length > 300) {
                this.historicoLogs.shift();
            }
            this._emitirTelemetriaMotor(entrada);
            try {
                if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
                    window.dispatchEvent(new CustomEvent('jusgov:automate-log', { detail: entrada }));
                }
            } catch (_) { }
            return entrada;
        }

        _resumirInstrucaoPasso(passo) {
            if (!passo || typeof passo !== 'object') return '';
            const ac = String(passo.acao || passo.tipo || 'PASSO').toUpperCase();
            const cur = (v, n = 34) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? (s.slice(0, n) + '...') : s; };
            if (ac === 'CALL_SUBFLOW') return `call ${passo.subfluxo || passo.nome || 'rotina'}()`;
            if (ac === 'CLICK') return `web.click(${passo.objeto || ''})`;
            if (ac === 'CLICK_IF_UNCHECKED') return `web.check(${passo.objeto || ''})`;
            if (ac === 'POPULATE_TEXT') return `web.fill(${passo.objeto || ''}, "${cur(passo.texto, 20)}")`;
            if (ac === 'GET_ELEMENT_DETAIL') return `${passo.variavelDestino ? passo.variavelDestino + ' = ' : ''}web.read(${passo.objeto || ''}, "${passo.atributo || 'Text'}")`;
            if (ac === 'WAIT_ELEMENT') return `web.wait(${passo.objeto || ''})`;
            if (ac === 'WAIT_NOT_ELEMENT') return `web.waitGone(${passo.objeto || ''})`;
            if (ac === 'WAIT_MS') return `wait(${passo.ms || 0}ms)`;
            if (ac === 'UI_ENSURE_OPEN') return `web.ensureOpen(${passo.objeto || ''})`;
            if (ac === 'UI_ENSURE_CLOSED') return `web.ensureClosed(${passo.objeto || ''})`;
            if (ac === 'WEB_CLICK_MATCHING') return `web.clickMatching(${passo.objeto || ''})`;
            if (ac === 'WEB_CLICK_TEXT' || ac === 'CLICK_LINK') return `web.clickText(${passo.objeto || passo.objetoMenu || ''}, "${cur(passo.texto, 20)}")`;
            if (ac === 'TAB_CHECK_MATCH') return `tab.check("${cur(passo.padraoUrl, 22)}")`;
            if (ac === 'TAB_ACTION_MATCH') return `tab.action("${cur(passo.padraoUrl, 22)}", ${passo.acaoNaAba || ''})`;
            if (ac === 'SET_VAR') return `${passo.variavel || 'var'} = ${cur(passo.fx || passo.valor, 26)}`;
            if (ac === 'EVAL_EXPRESSION') return `${passo.variavel || 'var'} = ${cur(passo.expressao, 28)}`;
            if (ac === 'IF_CONDITION') return `if (${cur(passo.fx || (passo.condicao && passo.condicao.fx) || 'condicao', 28)})`;
            if (ac === 'LOOP_WHILE') return `while (${cur(passo.fx || 'condicao', 26)})`;
            if (ac === 'LOOP_FOREACH') return `for (${passo.variavelItem || 'item'} of ${cur(passo.lista || passo.variavelLista, 20)})`;
            if (ac === 'PARALLEL') return `parallel (${Array.isArray(passo.ramos) ? passo.ramos.length : 0} ramos)`;
            if (ac === 'DIALOG_FORM') return `dialog.form("${passo.telaId || 'cfg'}")`;
            if (ac === 'DIALOG_SELECT_LIST') return `dialog.select("${cur(passo.titulo, 22)}")`;
            if (ac === 'DIALOG_INPUT') return `dialog.input("${cur(passo.titulo, 22)}")`;
            if (ac === 'DIALOG_MESSAGE') return `dialog.message("${cur(passo.titulo, 22)}")`;
            if (ac === 'SET_STATUS') return `status("${cur(passo.substatus || passo.status, 28)}")`;
            if (ac === 'GLOBAL_SET') return `global.set("${passo.variavel || ''}")`;
            if (ac === 'TABLE_LOOKUP') return `table.${passo.tabela || 'tab'}.lookup("${cur(passo.valorBusca, 20)}")`;
            if (ac === 'REGEX_PARSE') return `${passo.variavelDestino || 'var'} = regex.parse(${passo.variavelFonte || ''})`;
            if (ac === 'SEMAPHORE_ACQUIRE') return `lock(${passo.variavel || ''})`;
            if (ac === 'SEMAPHORE_RELEASE') return `unlock(${passo.variavel || ''})`;
            return ac.toLowerCase() + (passo.objeto ? `(${passo.objeto})` : '');
        }

        obterRotinasEInstrucoesAtivas() {
            const lista = [];
            this._rotinasAtivasMap.forEach((v) => {
                if (v) lista.push(Object.assign({}, v));
            });
            if (lista.length === 0 && this._pilhaFluxosExecucao.length > 0) {
                const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1];
                lista.push({
                    execId: 'main_stack',
                    rotinaId: topo.id || '',
                    rotinaNome: topo.rotulo || topo.id || 'Rotina',
                    pilhaNomes: this._pilhaFluxosExecucao.map((f) => f.rotulo || f.id).filter(Boolean).join(' > '),
                    subtela: topo.subtela || '',
                    caminhoPasso: topo.caminhoPasso || '',
                    instrucaoAtual: topo.instrucaoAtual || '',
                    ehParalelo: false,
                    ramoRotulo: '',
                    ts: Date.now()
                });
            }
            return lista;
        }

        _emitirTelemetriaMotor(novoLog = null) {
            if (typeof this.onTelemetria !== 'function') return;
            try {
                this.onTelemetria({
                    contextoId: this.contextoAtivoId || '',
                    ativas: this.obterRotinasEInstrucoesAtivas(),
                    novoLog: novoLog || null,
                    tarefa: String(this.obterVariavel('_Grupo_Ativo') || this.obterVariavel('_Tarefa_Ativa') || ''),
                    alvoAtivo: String(this.obterVariavel('_Item_Ativo') || this.obterVariavel('_Alvo_Ativo') || '')
                });
            } catch (_) { }
        }

        /**
         * Retorna o valor de uma variavel do motor.
         * @param {string} nome
         * @param {*} [padrao=undefined]
         * @returns {*}
         */
        /**
         * Retorna (ou instancia sob demanda) o escopo fechado POO (`estado`) exclusivo de um Contexto.
         * Garante zero poluicao de variaveis entre contextos distintos (ex.: PJe TRF1 vs outro sistema).
         * @param {string} [contextoId]
         * @returns {Object}
         */
        /* Obtém ou inicializa o gravador Time-Travel (ARQ-30) conectando failbacks ao trace ativo */
        _obterReplayDebugger() {
            if (this._replayDebugger) return this._replayDebugger;
            const ClsRep = (typeof self !== 'undefined' && typeof self.JusGovAutomateReplayDebugger === 'function')
                ? self.JusGovAutomateReplayDebugger
                : ((typeof window !== 'undefined' && typeof window.JusGovAutomateReplayDebugger === 'function') ? window.JusGovAutomateReplayDebugger : null);
            if (!ClsRep) return null;
            this._replayDebugger = new ClsRep();
            const Resil = this._obterResiliencia();
            if (Resil && typeof Resil.registrarOuvinteFailback === 'function') {
                this._limparOuvinteFailbackReplay = Resil.registrarOuvinteFailback((infoFb) => {
                    if (this._replayDebugger) this._replayDebugger.registrarFailbackNoTraceAtivo(infoFb);
                });
            }
            return this._replayDebugger;
        }

        /* ADR-035: Instância obrigatória do Coordenador Paralelo Mestre-Escravo no runtime */
        _obterCoordenadorMestreEscravo() {
            if (this._coordenadorMestreEscravo) return this._coordenadorMestreEscravo;
            const ClsME = (typeof self !== 'undefined' && typeof self.JusGovCoordenadorMestreEscravo === 'function')
                ? self.JusGovCoordenadorMestreEscravo
                : ((typeof window !== 'undefined' && typeof window.JusGovCoordenadorMestreEscravo === 'function') ? window.JusGovCoordenadorMestreEscravo : null);
            if (!ClsME) return null;
            this._coordenadorMestreEscravo = new ClsME({ contextoId: this.contextoAtivoId || 'padrao' });
            return this._coordenadorMestreEscravo;
        }

        /* ADR-035: Publica transição viva de estado de autômato para monitoramento em tempo real no Studio */
        _publicarEstadoAutomatoAoVivo(estadoAtual, evento = '', detalhes = {}) {
            try {
                this._ultimoEstadoAutomatoVivo = {
                    contextoId: this.contextoAtivoId || 'padrao',
                    estado: String(estadoAtual || 'OCIOSO'),
                    evento: String(evento || ''),
                    ts: Date.now(),
                    detalhes
                };
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_PIPELINE_PUBLICAR_TELEMETRIA',
                        origem: 'automato_runtime',
                        contextoId: this.contextoAtivoId || 'padrao',
                        automatoEstado: this._ultimoEstadoAutomatoVivo
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        _obterResiliencia() {
            return (typeof self !== 'undefined' && self.JusGovAutomateResiliencia) || (typeof window !== 'undefined' && window.JusGovAutomateResiliencia) || null;
        }

        _obterPropCI(obj, chave, padrao = undefined) {
            if (!obj || typeof obj !== 'object') return padrao;
            const res = this._obterResiliencia();
            if (res && typeof res.obterPropCI === 'function') return res.obterPropCI(obj, chave, padrao);
            const k = String(chave ?? '').trim();
            if (Object.prototype.hasOwnProperty.call(obj, k)) return obj[k];
            const low = k.toLowerCase();
            const ks = Object.keys(obj);
            for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === low) return obj[ks[i]];
            return padrao;
        }

        _definirPropCI(obj, chave, valor) {
            if (!obj || typeof obj !== 'object') return valor;
            const res = this._obterResiliencia();
            if (res && typeof res.definirPropCI === 'function') return res.definirPropCI(obj, chave, valor);
            const k = String(chave ?? '').trim();
            const low = k.toLowerCase();
            const ex = Object.keys(obj).find((x) => x.toLowerCase() === low);
            obj[ex || k] = valor;
            return valor;
        }

        obterEstadoContexto(contextoId = '') {
            const idBruto = String(contextoId || this.contextoAtivoId || 'padrao').trim();
            const idLow = idBruto.toLowerCase();
            for (const [kMap, vMap] of this._escoposContexto.entries()) {
                if (String(kMap).toLowerCase() === idLow) return vMap;
            }
            const listaCtx = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos)
                ? this.dadosAutomate.contextos : [];
            const defCtx = listaCtx.find((c) => c && String(c.id || '').toLowerCase() === idLow);
            const chaveFinal = (defCtx && defCtx.id) || idBruto;
            const inicial = (defCtx && defCtx.estadoInicial) ? JSON.parse(JSON.stringify(defCtx.estadoInicial)) : { configuracao: {}, sessao: {} };
            this._escoposContexto.set(chaveFinal, inicial);
            return inicial;
        }

        obterVariavel(nome, padrao = undefined, ctxIdOpt = '') {
            if (!nome || typeof nome !== 'string') return padrao;
            const bruto = nome.trim().replace(/^(?:\$\$_?|\$_?|&_)/, '');
            const gStore = (typeof globalThis !== 'undefined')
                ? (globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ = globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ || {})
                : {};
            /* ADR-019: Resolução 100% Case-Insensitive em 3 escopos hierárquicos (global., ctx., local/motor) */
            if (/^global\./i.test(bruto)) {
                const vG = this._obterPropCI(gStore, bruto.slice(7), undefined);
                return vG !== undefined ? vG : padrao;
            }
            const ch = bruto.replace(/^(?:this|ctx|contexto|local)\./i, '');
            const idC = String(ctxIdOpt || this.contextoAtivoId || '');
            if (idC) {
                const ec = this.obterEstadoContexto(idC);
                const vEcVars = ec && ec.vars ? this._obterPropCI(ec.vars, ch, undefined) : undefined;
                if (vEcVars !== undefined) return vEcVars;
                const vEcVariaveis = ec && ec.variaveis ? this._obterPropCI(ec.variaveis, ch, undefined) : undefined;
                if (vEcVariaveis !== undefined) return vEcVariaveis;
            }
            const vMot = this._obterPropCI(this.variaveis, ch, undefined);
            if (vMot !== undefined) return vMot;
            if (this._constantesImutaveis) {
                const vCst = this._obterPropCI(this._constantesImutaveis, ch, undefined);
                if (vCst !== undefined) return vCst;
                if (/^C_/i.test(ch)) {
                    const vCst2 = this._obterPropCI(this._constantesImutaveis, ch.slice(2), undefined);
                    if (vCst2 !== undefined) return vCst2;
                }
            }
            const vGlobFallback = this._obterPropCI(gStore, ch, undefined);
            return vGlobFallback !== undefined ? vGlobFallback : padrao;
        }

        _ehVariavelVinculadaDom(nome, ctxIdOpt = '') {
            if (!nome || !Array.isArray(this._vinculosVariaveisDom) || this._vinculosVariaveisDom.length === 0) return false;
            const chLow = String(nome).trim().replace(/^\$/, '').replace(/^this\./i, '').replace(/^\$/, '').toLowerCase();
            const idCLow = String(ctxIdOpt || this.contextoAtivoId || '').toLowerCase();
            return this._vinculosVariaveisDom.some((b) => b && String(b.variavel || '').toLowerCase() === chLow && (!b.contextoId || !idCLow || String(b.contextoId).toLowerCase() === idCLow));
        }

        definirConstante(nome, valor, silenciosoSeExistir = false) {
            if (!this._constantesImutaveis) this._constantesImutaveis = Object.create(null);
            const k = String(nome || '').trim().replace(/^\$/, '').replace(/^const\./i, '');
            if (!k) return undefined;
            if (Object.prototype.hasOwnProperty.call(this._constantesImutaveis, k)) {
                if (silenciosoSeExistir) return this._constantesImutaveis[k];
                throw new TypeError(`Constante "${k}" é imutável e não pode ser reatribuída.`);
            }
            this._constantesImutaveis[k] = valor;
            if (this.variaveis) this.variaveis[k] = valor;
            return valor;
        }

        destruirVariavel(nome, variaveisLocais = null) {
            const k = String(nome || '').trim().replace(/^\$/, '');
            if (!k) return false;
            if (this._constantesImutaveis && Object.prototype.hasOwnProperty.call(this._constantesImutaveis, k)) return false;
            let rem = false;
            if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, k)) { delete variaveisLocais[k]; rem = true; }
            if (this.variaveis && Object.prototype.hasOwnProperty.call(this.variaveis, k)) { delete this.variaveis[k]; rem = true; }
            return rem;
        }

        _serializarValorBaseline(v) {
            if (v === undefined) return 'undefined';
            if (v === null) return 'null';
            if (typeof v === 'object') { try { return JSON.stringify(v); } catch (_) { return String(v); } }
            return typeof v + ':' + String(v);
        }

        marcarBaselinePosConfiguracao() {
            const base = Object.create(null);
            const vars = this.variaveis || {};
            Object.keys(vars).forEach((k) => {
                if (k && !k.startsWith('__')) base[k] = this._serializarValorBaseline(vars[k]);
            });
            this._baselineVarsExecucao = base;
            if (!this._varsModificadasExecucao) this._varsModificadasExecucao = new Set();
            this._varsModificadasExecucao.clear();
        }

        obterVariaveisModificadasExecucao() {
            return Array.from(this._varsModificadasExecucao || []);
        }

        definirVariavel(nome, valor, opcoes = {}) {
            try {
                const nmLimpo = String(nome || '').replace(/^\$+/, '');
                if (nmLimpo && this._baselineVarsExecucao && !nmLimpo.startsWith('__')) {
                    const serNovo = this._serializarValorBaseline(valor);
                    if (this._baselineVarsExecucao[nmLimpo] !== serNovo) this._varsModificadasExecucao.add(nmLimpo);
                    else this._varsModificadasExecucao.delete(nmLimpo);
                }
            } catch (_) { }
            const kChkC = String(nome || '').trim().replace(/^\$/, '');
            if (this._constantesImutaveis && Object.prototype.hasOwnProperty.call(this._constantesImutaveis, kChkC)) {
                throw new TypeError(`Atribuição inválida à constante imutável "${kChkC}".`);
            }
            if (!nome || typeof nome !== 'string') return undefined;
            const bruto = nome.trim().replace(/^\$/, '');
            if (/^global\./i.test(bruto) || (opcoes && String(opcoes.escopo || '').toLowerCase() === 'global')) {
                const kg = bruto.replace(/^global\./i, '');
                const gStore = (typeof globalThis !== 'undefined')
                    ? (globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ = globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ || {})
                    : {};
                this._definirPropCI(gStore, kg, valor);
                this._definirPropCI(this.variaveis, kg, valor);
                return valor;
            }
            const ch = bruto.replace(/^(?:this|ctx|contexto)\./i, '');
            if (!(opcoes && opcoes.origemVinculoDom === true) && this._ehVariavelVinculadaDom(ch)) {
                this.registrarLog('ProtecaoSomenteLeitura', `Atribuição bloqueada: "${ch}" é vinculada a objeto DOM (somente leitura).`);
                return this.obterVariavel(ch);
            }
            const estCtx = this.obterEstadoContexto(this.contextoAtivoId);
            if (estCtx) {
                if (!estCtx.vars) estCtx.vars = Object.assign({}, estCtx.variaveis || {});
                this._definirPropCI(estCtx.vars, ch, valor);
            }
            this._definirPropCI(this.variaveis, ch, valor);
            return valor;
        }

        /**
         * ADR-019: Corrige bug de _estadoContextoAtual e resolve variáveis nos 3 escopos de forma 100% Case-Insensitive.
         */
        obterVariavelEscopoHierarquico(nomeBruto, variaveisLocais = null) {
            const nome = String(nomeBruto || '').trim().replace(/^\$/, '');
            if (!nome) return undefined;
            const gStore = (typeof globalThis !== 'undefined' && (globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ = globalThis.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ || {})) || {};
            const ec = this.obterEstadoContexto(this.contextoAtivoId);
            const ctxVars = (ec && (ec.vars || ec.variaveis)) || {};
            if (/^global\./i.test(nome)) return this._obterPropCI(gStore, nome.slice(7));
            if (/^ctx\./i.test(nome)) return this._obterPropCI(ctxVars, nome.slice(4));
            if (/^contexto\./i.test(nome)) return this._obterPropCI(ctxVars, nome.slice(9));
            if (/^local\./i.test(nome)) return variaveisLocais ? this._obterPropCI(variaveisLocais, nome.slice(6)) : undefined;
            if (variaveisLocais) {
                const vL = this._obterPropCI(variaveisLocais, nome, undefined);
                if (vL !== undefined) return vL;
            }
            const vC = this._obterPropCI(ctxVars, nome, undefined);
            if (vC !== undefined) return vC;
            return this._obterPropCI(gStore, nome);
        }

        /**
         * Frente 7: Define variavel no escopo explicito ('global.', 'ctx.', 'local.') mantendo compatibilidade retroativa.
         */
        definirVariavelEscopoExplicito(nomeBruto, valor, variaveisLocais = null) {
            const nome = String(nomeBruto || '').trim();
            if (!nome) return;
            const gStore = (typeof window !== 'undefined' && (window.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ = window.__JUSGOV_AUTOMATE_VARS_GLOBAIS__ || {})) || {};
            if (nome.startsWith('global.')) { gStore[nome.slice(7)] = valor; return; }
            if (nome.startsWith('local.') && variaveisLocais && typeof variaveisLocais === 'object') { variaveisLocais[nome.slice(6)] = valor; return; }
            if (nome.startsWith('ctx.') || nome.startsWith('contexto.')) {
                const limpo = nome.replace(/^(?:ctx|contexto)\./, '');
                return this._definirVariavelNoEscopo(limpo, valor, null);
            }
            return this._definirVariavelNoEscopo(nome, valor, variaveisLocais);
        }

        /**
         * Frente 7: Propaga comentario de passo em execucao para a minibarra visual da pagina.
         */
        notificarComentarioExecucao(comentario) {
            const txt = String(comentario || '').trim();
            if (!txt || typeof window === 'undefined') return;
            try {
                window.dispatchEvent(new CustomEvent('jusgov:automate-comentario', { detail: { texto: txt, ts: Date.now() } }));
            } catch (_) { }
        }

        /* ADR-043: Leitura e escrita unificadas com precedência estrita de variaveisLocais (case-insensitive, com ou sem $) */
        _obterVariavelNoEscopo(nome, valorPadrao = undefined, variaveisLocais = null) {
            if (!nome || typeof nome !== 'string') return valorPadrao;
            const rawTrim = nome.trim();
            const ch = rawTrim.replace(/^(?:\$\$_?|\$_?|&_?|this\.|local\.)/i, '');
            if (!ch) return valorPadrao;
            if (variaveisLocais && typeof variaveisLocais === 'object') {
                const vLoc = this._obterPropCI(variaveisLocais, ch, undefined);
                if (vLoc !== undefined) return vLoc;
                if (!ch.startsWith('_') && rawTrim.startsWith('$_')) {
                    const vLocLeg = this._obterPropCI(variaveisLocais, '_' + ch, undefined);
                    if (vLocLeg !== undefined) return vLocLeg;
                }
            }
            /* ADR-093 / BUG-172: Navegação de caminho pontuado em objetos/records locais ou de contexto (ex.: $_VerifAutos.extractedText, $_VerifAutos.ok) */
            if (ch.includes('.')) {
                const segs = ch.replace(/\?\./g, '.').split('.').filter(Boolean);
                if (segs.length >= 2) {
                    const baseNm = segs[0];
                    let atual = (variaveisLocais && typeof variaveisLocais === 'object')
                        ? this._obterPropCI(variaveisLocais, baseNm, undefined)
                        : undefined;
                    if (atual === undefined) {
                        atual = this.obterVariavel(baseNm, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                    }
                    if (atual !== undefined && atual !== null && typeof atual === 'object') {
                        let okCam = true;
                        for (let i = 1; i < segs.length; i++) {
                            if (atual === null || atual === undefined || typeof atual !== 'object') { okCam = false; break; }
                            const prox = this._obterPropCI(atual, segs[i], undefined);
                            if (prox === undefined) { okCam = false; break; }
                            atual = prox;
                        }
                        if (okCam) return atual;
                    }
                }
            }
            return this.obterVariavel(ch, valorPadrao, variaveisLocais && variaveisLocais.__contextoExecId);
        }

        _definirVariavelNoEscopo(nome, valor, variaveisLocais = null) {
            if (!nome || typeof nome !== 'string') return undefined;
            const ch = nome.trim().replace(/^(?:\$\$_?|\$_?|&_?|this\.|local\.)/i, '');
            if (!ch) return undefined;
            if (variaveisLocais && typeof variaveisLocais === 'object') {
                const chLow = ch.toLowerCase();
                if (variaveisLocais.__locaisDeclaradas instanceof Set) {
                    for (const d of variaveisLocais.__locaisDeclaradas) {
                        if (String(d || '').toLowerCase() === chLow) {
                            variaveisLocais[d] = valor;
                            return valor;
                        }
                    }
                }
                const keyExist = Object.keys(variaveisLocais).find((k) => !k.startsWith('__') && k.toLowerCase() === chLow);
                if (keyExist) {
                    variaveisLocais[keyExist] = valor;
                    return valor;
                }
            }
            return this.definirVariavel(ch, valor);
        }
        /**
         * Interpola `${variavel}` usando o estado atual do motor e variaveis locais opcionais.
         * @param {string} texto
         * @param {Object} [variaveisLocais]
         * @returns {string}
         */
        _obterNomesVariaveisConhecidas(variaveisLocais = {}) {
            const nomes = new Set();
            const addObj = (o) => {
                if (!o || typeof o !== 'object') return;
                Object.keys(o).forEach((k) => { if (k && !k.startsWith('__')) nomes.add(k); });
            };
            addObj(variaveisLocais);
            addObj(this.variaveis);
            const idCtx = String((variaveisLocais && variaveisLocais.__contextoExecId) || this.contextoAtivoId || '').trim();
            if (idCtx && typeof this.obterEstadoContexto === 'function') {
                const ec = this.obterEstadoContexto(idCtx);
                if (ec) { addObj(ec.variaveis); addObj(ec.vars); }
            }
            const ctxs = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [];
            const ctxAt = idCtx ? ctxs.find((c) => c && c.id === idCtx) : ctxs[0];
            if (ctxAt) {
                (ctxAt.variaveisVinculadasDom || []).forEach((b) => { if (b && b.variavel) nomes.add(b.variavel); });
                (ctxAt.variaveisGlobaisAssociadas || []).forEach((a) => { if (a && a.apelido) nomes.add(a.apelido); });
            }
            return nomes;
        }

        interpolarTexto(texto, variaveisLocais = {}) {
            if (typeof texto !== 'string') {
                return texto !== undefined && texto !== null ? String(texto) : '';
            }
            const idCtx = variaveisLocais && variaveisLocais.__contextoExecId;
            const resolverChaveDireta = (chave) => {
                const chLow = String(chave || '').trim().toLowerCase().replace(/^(?:\$\$_?|\$_?|&_)/, '');
                /* ADR-046: Propriedades canônicas nativas page.url e page.title ($page.url / page.url / ${page.url}) */
                if (chLow === 'page.url') return (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                if (chLow === 'page.title') return this.seletores ? String(this.seletores.obterTituloPagina() || '') : (typeof document !== 'undefined' ? String(document.title || '') : '');
                if (variaveisLocais) {
                    const vLocal = this._obterPropCI(variaveisLocais, chave, undefined);
                    if (vLocal !== undefined) return vLocal !== null ? String(vLocal) : '';
                }
                const vMotor = this.obterVariavel(chave, '', idCtx);
                return vMotor !== undefined && vMotor !== null ? String(vMotor) : '';
            };
            const conhecidas = this._obterNomesVariaveisConhecidas(variaveisLocais);
            const conhecidasLow = new Set(Array.from(conhecidas).map((x) => String(x || '').toLowerCase()));
            if (texto.indexOf('${') === -1) {
                const trimTxt = texto.trim();
                const trimBare = trimTxt.replace(/^(?:\$\$_?|\$_?|&_?)|^this\./i, '');
                if (trimBare && (/^(?:page\.url|page\.title)$/i.test(trimBare) || (/^[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(trimBare) && (conhecidasLow.has(trimBare.toLowerCase()) || trimTxt.startsWith('&_'))))) {
                    return resolverChaveDireta(trimBare);
                }
                /* ADR-046: Avalia expressões puras Marca passadas como argumento (Concat, coalesce, str.*, math.*, date.*, regex.*) */
                if (trimTxt.endsWith(')') && /^(?:Concat|Concatenar|coalesce|trim|upper|lower|replace|left|right|slice|join|toString|toNumber|str\.[A-Za-z_]+|math\.[A-Za-z_]+|date\.[A-Za-z_]+|regex\.(?:parse|replace|escape))\s*\(/i.test(trimTxt)) {
                    try {
                        const vCall = this.avaliarExpressaoFx(trimTxt, variaveisLocais);
                        if (vCall !== undefined && vCall !== null && !(typeof vCall === 'number' && Number.isNaN(vCall))) {
                            return String(vCall);
                        }
                    } catch (_) { }
                }
            }
            let res = texto.indexOf('${') === -1 ? texto : texto.replace(/\$\{([^}]+)\}/g, (_, chaveBruta) => {
                const bruto = String(chaveBruta || '').trim();
                const chave = bruto.replace(/^\$|^this\./i, '');
                if (/^[A-Za-z0-9_.\-ºª]+$/.test(chave)) {
                    return resolverChaveDireta(chave);
                }
                try {
                    const vExpr = this.avaliarExpressaoFx(bruto, variaveisLocais);
                    if (vExpr === undefined || vExpr === null || (typeof vExpr === 'number' && Number.isNaN(vExpr))) return '';
                    return String(vExpr);
                } catch (_) {
                    return '';
                }
            });
            if (res && (res.indexOf('$') !== -1 || res.indexOf('&_') !== -1)) {
                res = res.replace(/(?:\$\$_?|\$_?|&_)([A-Za-z_][A-Za-z0-9_.\-ºª]*)/g, (mSig, nmSig) => {
                    const nmLow = nmSig.toLowerCase();
                    if (nmLow === 'page.url' || nmLow === 'page.title' || conhecidasLow.has(nmLow) || mSig.startsWith('&_')) {
                        return resolverChaveDireta(nmSig);
                    }
                    if (!nmSig.startsWith('_') && mSig.startsWith('$_') && conhecidasLow.has('_' + nmLow)) {
                        return resolverChaveDireta('_' + nmSig);
                    }
                    return mSig;
                });
            }
            if (res && /(?:Var_|v_|c_|s_|t_|al_|g_|_)[A-Za-z0-9]/.test(res)) {
                const estruturadas = Array.from(conhecidas)
                    .filter((nm) => /^(?:Var_|v_|c_|s_|t_|al_|g_|_)[A-Za-z0-9_.\-ºª]{2,}$/.test(nm) && res.toLowerCase().includes(nm.toLowerCase()))
                    .sort((a, b) => b.length - a.length);
                estruturadas.forEach((nm) => {
                    const esc = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const rx = new RegExp(`(?<![A-Za-z0-9_.\\-$])${esc}(?![A-Za-z0-9_\\-])`, 'gi');
                    res = res.replace(rx, () => resolverChaveDireta(nm));
                });
            }
            if (res && (res.indexOf('@{') !== -1 || res.indexOf('#{') !== -1 || res.indexOf('%{') !== -1)) {
                res = res.replace(/([@#%])\{\s*\1?([A-Za-z_][A-Za-z0-9_.\-ºª]*)\s*\}/g, '$1$2');
            }
            return res;
        }
        /**
         * Exporta um snapshot profundo de todas as variaveis atuais.
         * @returns {Object}
         */
        exportarEstadoVariaveis(ctxIdOpcional = '') {
            const base = Object.assign({}, this.variaveis || {});
            const idCtx = String(ctxIdOpcional || this.contextoAtivoId || '').trim();
            if (idCtx && typeof this.obterEstadoContexto === 'function') {
                const ec = this.obterEstadoContexto(idCtx);
                if (ec && ec.variaveis && typeof ec.variaveis === 'object') Object.assign(base, ec.variaveis);
                if (ec && ec.vars && typeof ec.vars === 'object') Object.assign(base, ec.vars);
            }
            return JSON.parse(JSON.stringify(base));
        }

        /**
         * Importa/mescla um mapa de variaveis no estado atual.
         * @param {Object} mapaVariaveis
         * @param {boolean} [substituirTudo=false]
         */
        importarEstadoVariaveis(mapaVariaveis, substituirTudo = false) {
            if (!mapaVariaveis || typeof mapaVariaveis !== 'object') return;
            if (substituirTudo) {
                this.variaveis = JSON.parse(JSON.stringify(mapaVariaveis));
            } else {
                const clon = JSON.parse(JSON.stringify(mapaVariaveis)); Object.assign(this.variaveis, clon); const ecA = this.obterEstadoContexto(this.contextoAtivoId); if (ecA) { ecA.vars = Object.assign({}, ecA.variaveis || {}, ecA.vars || {}, clon); }
            }
        }
        // =========================================================================
        // 1. SUBFLUXO: ValoresPadrão
        // =========================================================================

        /**
         * Subfluxo `ValoresPadrão`: Inicializa todas as variaveis de configuracao, constantes e estado de runtime
         * a partir de `automate-dados.json`.
         * @returns {Object} Estado inicializado das variaveis.
         */
        /* Dispara %_Evento declarativo e executa rotinas vinculadas (ARQ-132) */
        async _dispararEventoDeclarativoPorId(nomeEvento, payload = {}, variaveisLocais = null) {
            const evId = String(nomeEvento || '').replace(/^%_?/, '').trim();
            if (!evId) return false;
            try { if (this.espera && typeof this.espera.emitirEvento === 'function') this.espera.emitirEvento(evId, payload); } catch (_) { }
            const ctx = (typeof this.obterContextoAtivo === 'function') ? this.obterContextoAtivo() : null;
            const listaEv = (ctx && Array.isArray(ctx.eventos)) ? ctx.eventos : [];
            const defEv = listaEv.find((e) => e && (String(e.id || '').toLowerCase() === evId.toLowerCase() || String(e.nome || '').toLowerCase() === evId.toLowerCase()));
            if (defEv && typeof this.executarSubfluxoPorNome === 'function') {
                const cmds = Array.isArray(defEv.comandos) ? defEv.comandos : String(defEv.comandos || '').split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                for (let i = 0; i < cmds.length; i++) {
                    await this.executarSubfluxoPorNome(cmds[i], variaveisLocais || {}).catch(() => { });
                }
            }
            return true;
        }

        valoresPadrao(forcar = false) {
            const listaCtxAssin = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const vpAssin = (this.dadosAutomate && this.dadosAutomate.variaveisPadrao) || {};
            const assinaturaAtual = String(listaCtxAssin.length) + '|' + String(Object.keys(vpAssin).length) + '|' + String(listaCtxAssin.reduce((acc, c) => acc + (c && c.constantesContexto ? Object.keys(c.constantesContexto).length : 0) + (c && c.matrizes ? Object.keys(c.matrizes).length : 0) + (c && Array.isArray(c.variaveisVinculadasDom) ? c.variaveisVinculadasDom.length : 0), 0));
            if (!forcar && this._valoresPadraoCarregadosAssinatura === assinaturaAtual && this.variaveis && Object.keys(this.variaveis).length > 0) {
                return this.variaveis;
            }
            this._valoresPadraoCarregadosAssinatura = assinaturaAtual;
            const vp = (this.dadosAutomate && this.dadosAutomate.variaveisPadrao) || {};
            const cfg = vp.configuracao || {};
            const cst = vp.constantes || {};
            const est = vp.estadoExecucao || {};
            const flatVars = Object.assign({}, vp);
            delete flatVars.configuracao;
            delete flatVars.constantes;
            delete flatVars.estadoExecucao;

            /* ADR-020 / ROOT-21: Zero variáveis de domínios específicos hardcoded; tudo nasce exclusivamente dos arquivos .md/.json carregados */
            this.variaveis = Object.assign({}, flatVars, cfg, cst, est);

            const listaCtx = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            listaCtx.forEach((c) => {
                if (!c) return;
                /* ADR-098 / BUG-177: Carrega constantesContexto e estadoInicial.variaveis em TODOS os frames (topo + iframes) */
                if (c.estadoInicial && c.estadoInicial.variaveis && typeof c.estadoInicial.variaveis === 'object') {
                    Object.keys(c.estadoInicial.variaveis).forEach((kv) => {
                        if (!Object.prototype.hasOwnProperty.call(this.variaveis, kv)) {
                            this.variaveis[kv] = c.estadoInicial.variaveis[kv];
                        }
                    });
                }
                if (c.constantesContexto && typeof c.constantesContexto === 'object') {
                    Object.keys(c.constantesContexto).forEach((kc) => {
                        const itC = c.constantesContexto[kc];
                        if (kc && itC !== undefined) {
                            this.definirConstante(kc, itC && typeof itC === 'object' && Object.prototype.hasOwnProperty.call(itC, 'valor') ? itC.valor : itC, true);
                        }
                    });
                }
                if (c.matrizes && typeof c.matrizes === 'object') {
                    Object.keys(c.matrizes).forEach((km) => {
                        if (Array.isArray(c.matrizes[km])) this.variaveis[km] = JSON.parse(JSON.stringify(c.matrizes[km]));
                    });
                }
                if (c.tabelas && typeof c.tabelas === 'object') {
                    Object.keys(c.tabelas).forEach((kt) => {
                        if (Array.isArray(c.tabelas[kt]) && !this.variaveis[kt]) this.variaveis[kt] = JSON.parse(JSON.stringify(c.tabelas[kt]));
                    });
                }
                if (Array.isArray(c.variaveisVinculadasDom)) {
                    c.variaveisVinculadasDom.forEach((b) => {
                        this.registrarVinculoVariavelDom(Object.assign({ contextoId: c.id }, b));
                        if (this.observadorObjetos && b && b.objeto && b.variavel) {
                            this.observadorObjetos.observarObjeto(b.objeto, {
                                id: `bind_${c.id}_${b.variavel}`,
                                var: b.variavel,
                                prop: b.propriedade || 'Text',
                                regex: b.regex || '',
                                onRefresh: (b.aoMudarRotina && b.aoMudarRotina !== '-') ? b.aoMudarRotina : ''
                            });
                        }
                    });
                }
            });
            const temDadosCustom = Object.keys(flatVars).length > 0 || listaCtx.some((c) => c && ((c.matrizes && Object.keys(c.matrizes).length > 0) || (Array.isArray(c.variaveisVinculadasDom) && c.variaveisVinculadasDom.length > 0)));
            const jaLogouJanela = (typeof window !== 'undefined' && window.__jusgovLogValoresPadraoEmitido);
            if (!this._logValoresPadraoEmitido && !jaLogouJanela && temDadosCustom) {
                this._logValoresPadraoEmitido = true;
                if (typeof window !== 'undefined') window.__jusgovLogValoresPadraoEmitido = true;
                this.registrarLog('ValoresPadrão', 'Variaveis padrao, matrizes e vinculos DOM carregados.');
            }
            this.marcarBaselinePosConfiguracao();
            return this.variaveis;
        }

        /**
         * Alias para `valoresPadrao()` para restauracao completa do estado inicial.
         * @returns {Object}
         */
        resetarValoresPadrao() {
            return this.valoresPadrao();
        }

        // =========================================================================
        // 2. SUBFLUXO: Checkagem
        // =========================================================================

        /**
         * Registra ou atualiza um fluxo declarativo customizado no schema em memoria (API para Pseudo-Editor).
         * @param {string} idFluxo
         * @param {Object} definicaoFluxo `{ titulo, descricao, passos: [...] }`
         * @returns {boolean}
         */
        registrarFluxoDeclarativo(idFluxo, definicaoFluxo) {
            if (!idFluxo || typeof idFluxo !== 'string' || !definicaoFluxo || typeof definicaoFluxo !== 'object') {
                return false;
            }
            if (!this.dadosAutomate.fluxosDeclarativos) {
                this.dadosAutomate.fluxosDeclarativos = {};
            }
            this.dadosAutomate.fluxosDeclarativos[idFluxo] = JSON.parse(JSON.stringify(definicaoFluxo));
            return true;
        }

        /**
         * Avalia uma condicao declarativa simples (`igual`, `diferente`, `contem`, `existeElemento`, `naoExisteElemento`, `truthy`).
         * @param {Object} condicao
         * @param {Object} [variaveisLocais]
         * @returns {boolean}
         */
        registrarVinculoVariavelDom(def) {
            if (!def || !def.variavel || !def.objeto) return false;
            const varNome = String(def.variavel).trim().replace(/^this\./, '');
            const ctxId = String(def.contextoId || this.contextoAtivoId || 'padrao');
            const chave = `${ctxId}::${varNome}`;
            const item = {
                contextoId: ctxId,
                variavel: varNome,
                objeto: String(def.objeto).trim(),
                indice: def.indice ? String(def.indice).trim() : '',
                propriedade: String(def.propriedade || def.atributo || 'Text').trim(),
                eventos: String(def.eventos || 'auto').toLowerCase(),
                aoMudarRotina: String(def.aoMudarRotina || def.aoMudarSubfluxo || '').trim(),
                regex: String(def.regex || '').trim(),
                transformacoes: String(def.transformacoes || def.acoesString || '').trim(),
                aoFalhar: String(def.aoFalhar || def.politicaErro || 'zerar').toLowerCase() === 'manter_anterior' ? 'manter_anterior' : 'zerar',
                valorNulo: def.valorNulo !== undefined ? def.valorNulo : ''
            };
            this._vinculosVariaveisDom.set(chave, item);
            return true;
        }

        _resolverArgOperacaoVinculo(bruto, variaveisLocais = {}, modoValidacao = false) {
            const s = String(bruto ?? '').trim();
            if (!s) return '';
            if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
                const interno = s.slice(1, -1);
                return modoValidacao ? interno : this.interpolarTexto(interno, variaveisLocais);
            }
            const mVar = s.match(/^(?:\$\{([A-Za-z0-9_.\-ºª]+)\}|\$([A-Za-z_][A-Za-z0-9_-]*)|this\.([A-Za-z_][A-Za-z0-9_-]*))$/);
            if (mVar) {
                if (modoValidacao) return '0';
                const ch = (mVar[1] || mVar[2] || mVar[3] || '').replace(/^this\./, '');
                if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, ch)) return variaveisLocais[ch];
                const vM = this.obterVariavel(ch, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                return vM !== undefined && vM !== null ? vM : '';
            }
            if (!modoValidacao && /^(?:Var_|v_|c_|g_|al_|_)[A-Za-z0-9_-]*$/.test(s)) {
                if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, s)) return variaveisLocais[s];
                const vB = this.obterVariavel(s, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                if (vB !== undefined) return vB;
            }
            return s;
        }

        _converterNumeroFlexOperacao(val) {
            if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
            if (typeof val === 'boolean') return val ? 1 : 0;
            const s0 = String(val ?? '').trim();
            if (!s0) return NaN;
            const s = s0.replace(/[R$\s\u00A0]/g, '');
            let norm = s;
            if (norm.includes(',') && norm.includes('.')) {
                norm = norm.lastIndexOf(',') > norm.lastIndexOf('.') ? norm.replace(/\./g, '').replace(',', '.') : norm.replace(/,/g, '');
            } else if (norm.includes(',')) {
                norm = norm.replace(',', '.');
            }
            if (!/^[+-]?\d+(?:\.\d+)?$/.test(norm)) return NaN;
            return Number(norm);
        }

        _parsearDataHoraOperacao(val) {
            if (val instanceof Date && !Number.isNaN(val.getTime())) return { data: val, temData: true, temHora: true, temSeg: true };
            const s = String(val ?? '').trim();
            if (!s) return null;
            const low = s.toLowerCase();
            if (low === 'hoje' || low === 'today') {
                const h = new Date();
                return { data: new Date(h.getFullYear(), h.getMonth(), h.getDate()), temData: true, temHora: false, temSeg: false };
            }
            if (low === 'agora' || low === 'now') {
                return { data: new Date(), temData: true, temHora: true, temSeg: true };
            }
            let m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
            if (m) {
                let ano = Number(m[3]); if (ano < 100) ano += 2000;
                const d = new Date(ano, Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
                if (!Number.isNaN(d.getTime())) return { data: d, temData: true, temHora: m[4] !== undefined, temSeg: m[6] !== undefined };
            }
            m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
            if (m) {
                const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
                if (!Number.isNaN(d.getTime())) return { data: d, temData: true, temHora: m[4] !== undefined, temSeg: m[6] !== undefined };
            }
            m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
            if (m) {
                const h = new Date();
                const d = new Date(h.getFullYear(), h.getMonth(), h.getDate(), Number(m[1]), Number(m[2]), Number(m[3] || 0));
                if (!Number.isNaN(d.getTime())) return { data: d, temData: false, temHora: true, temSeg: m[3] !== undefined };
            }
            return null;
        }

        _formatarDataHoraOperacao(info) {
            if (!info || !info.data || Number.isNaN(info.data.getTime())) return '';
            const d = info.data;
            const p2 = (n) => String(n).padStart(2, '0');
            const dtStr = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
            const hrStr = info.temSeg ? `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}` : `${p2(d.getHours())}:${p2(d.getMinutes())}`;
            if (info.temData && info.temHora) return `${dtStr} ${hrStr}`;
            if (info.temHora && !info.temData) return hrStr;
            return dtStr;
        }

        _hashMd5Puro(strIn) {
            /* ADR-113 / ARQ-131: MD5 determinístico puro JS (RFC 1321, CSP MV3-safe, zero eval) */
            const s = unescape(encodeURIComponent(String(strIn ?? '')));
            const n = s.length;
            const words = [];
            for (let i = 0; i < n; i++) words[i >> 2] |= (s.charCodeAt(i) & 0xff) << ((i % 4) * 8);
            words[n >> 2] |= 0x80 << ((n % 4) * 8);
            const totalWords = (((n + 8) >>> 6) + 1) * 16;
            while (words.length < totalWords) words.push(0);
            words[totalWords - 2] = (n * 8) >>> 0;
            words[totalWords - 1] = Math.floor((n * 8) / 0x100000000) >>> 0;
            const K = [
                0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
                0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
                0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
                0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
                0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
                0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
                0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
                0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391
            ];
            const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
            let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
            for (let i = 0; i < words.length; i += 16) {
                let A = a0, B = b0, C = c0, D = d0;
                for (let j = 0; j < 64; j++) {
                    let F, g;
                    if (j < 16) { F = (B & C) | ((~B) & D); g = j; }
                    else if (j < 32) { F = (D & B) | ((~D) & C); g = (5 * j + 1) % 16; }
                    else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) % 16; }
                    else { F = C ^ (B | (~D)); g = (7 * j) % 16; }
                    const shift = S[((j >> 4) * 4) + (j % 4)];
                    const tmp = D;
                    D = C; C = B;
                    const sum = (A + F + K[j] + (words[i + g] | 0)) >>> 0;
                    B = (B + (((sum << shift) | (sum >>> (32 - shift))) >>> 0)) >>> 0;
                    A = tmp;
                }
                a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
            }
            const hexLe = (v) => [0, 8, 16, 24].map((sh) => ((v >>> sh) & 0xff).toString(16).padStart(2, '0')).join('');
            return hexLe(a0) + hexLe(b0) + hexLe(c0) + hexLe(d0);
        }

        _aplicarAcoesStringVinculo(valorInicial, acoesStr = '', regexOpc = '', variaveisLocais = {}, modoValidacao = false, elDomOpc = null) {
            let valAtual = valorInicial !== null && valorInicial !== undefined ? valorInicial : '';
            let elDomAtual = elDomOpc || null;
            let txt = (typeof valAtual === 'object' && valAtual !== null) ? (() => { try { return JSON.stringify(valAtual); } catch (_) { return String(valAtual); } })() : String(valAtual);
            const cadeia = String(acoesStr || '').trim();
            if (cadeia) {
                const passos = cadeia.split('|').map((s) => s.trim()).filter(Boolean);
                const desaspar = (v) => String(this._resolverArgOperacaoVinculo(v, variaveisLocais, modoValidacao) ?? '');
                const atualizarVal = (novo) => {
                    valAtual = novo;
                    if (novo === null || novo === undefined) txt = '';
                    else if (typeof novo === 'object') { try { txt = JSON.stringify(novo); } catch (_) { txt = String(novo); } }
                    else txt = String(novo);
                };
                const garantirLista = () => {
                    if (Array.isArray(valAtual)) return valAtual.slice();
                    const sT = String(txt || '').trim();
                    if (sT.startsWith('[') && sT.endsWith(']')) { try { const parsed = JSON.parse(sT); if (Array.isArray(parsed)) return parsed; } catch (_) { } }
                    if (!sT) return [];
                    return sT.includes('\n') ? sT.split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : (sT.includes(',') ? sT.split(',').map((x) => x.trim()) : [sT]);
                };
                const garantirObj = () => {
                    if (valAtual && typeof valAtual === 'object' && !Array.isArray(valAtual)) return Object.assign({}, valAtual);
                    const sT = String(txt || '').trim();
                    if (sT.startsWith('{') && sT.endsWith('}')) { try { const parsed = JSON.parse(sT); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed; } catch (_) { } }
                    return {};
                };
                for (let i = 0; i < passos.length; i++) {
                    const p = passos[i];
                    const pLow = p.toLowerCase();
                    if (pLow === 'trim') { txt = txt.trim(); continue; }
                    if (pLow === 'ltrim' || pLow === 'trimstart') { txt = txt.trimStart(); continue; }
                    if (pLow === 'rtrim' || pLow === 'trimend') { txt = txt.trimEnd(); continue; }
                    if (pLow === 'compactar' || pLow === 'squish') { txt = txt.replace(/\s+/g, ' ').trim(); continue; }
                    if (pLow === 'upper' || pLow === 'maiusculas') { txt = txt.toUpperCase(); continue; }
                    if (pLow === 'lower' || pLow === 'minusculas') { txt = txt.toLowerCase(); continue; }
                    if (pLow === 'capitalizar' || pLow === 'titulo' || pLow === 'title') {
                        txt = txt.toLowerCase().replace(/(^|\s)([a-zà-ÿ])/g, (_, sp, ch) => sp + ch.toUpperCase());
                        continue;
                    }
                    if (pLow === 'sem_acentos' || pLow === 'normalizar') {
                        txt = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        continue;
                    }
                    if (pLow === 'inverter' || pLow === 'reverse') { if (Array.isArray(valAtual)) atualizarVal(valAtual.slice().reverse()); else atualizarVal(Array.from(txt).reverse().join('')); continue; }
                    if (pLow === 'tamanho' || pLow === 'length' || pLow === 'len') { atualizarVal(txt.length); continue; }
                    if (pLow === 'cnj' || pLow === 'processo') {
                        const mCnj = txt.match(/\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/);
                        txt = mCnj ? mCnj[0] : '';
                        continue;
                    }
                    if (pLow === 'numeros' || pLow === 'digits') {
                        txt = txt.replace(/\D+/g, '');
                        continue;
                    }
                    if (pLow === 'letras' || pLow === 'alpha') {
                        txt = txt.replace(/[^A-Za-zÀ-ÿ]/g, '');
                        continue;
                    }
                    if (pLow === 'alfanum' || pLow === 'alnum') {
                        txt = txt.replace(/[^A-Za-z0-9À-ÿ]/g, '');
                        continue;
                    }
                    let m = p.match(/^(?:palavra|word)\(\s*(-?\d+|last|ultima|última|(?:\$\{[^}]+\}|\$[A-Za-z_][A-Za-z0-9_-]*|this\.[A-Za-z_][A-Za-z0-9_-]*|[A-Za-z_][A-Za-z0-9_-]*))\s*\)$/i);
                    if (m) {
                        const pals = txt.trim().split(/\s+/).filter(Boolean);
                        const resArg = String(desaspar(m[1])).trim().toLowerCase();
                        let idx;
                        if (resArg === 'last' || resArg === 'ultima' || resArg === 'última') idx = pals.length - 1;
                        else {
                            const n = parseInt(resArg, 10) || 1;
                            idx = n < 0 ? (pals.length + n) : (n - 1);
                        }
                        atualizarVal((idx >= 0 && idx < pals.length) ? pals[idx] : '');
                        continue;
                    }
                    m = p.match(/^(?:inicio|início|left|esquerda)\(\s*(\d+)\s*\)$/i);
                    if (m) {
                        const n = Math.max(0, parseInt(m[1], 10));
                        txt = txt.slice(0, n);
                        continue;
                    }
                    m = p.match(/^(?:fim|right|direita)\(\s*(\d+)\s*\)$/i);
                    if (m) {
                        const n = Math.max(0, parseInt(m[1], 10));
                        txt = n > 0 ? txt.slice(-n) : '';
                        continue;
                    }
                    m = p.match(/^(?:meio|mid|substr)\(\s*(\d+)\s*(?:,\s*(\d+)\s*)?\)$/i);
                    if (m) {
                        const ini = Math.max(0, parseInt(m[1], 10) - 1);
                        const qtd = m[2] !== undefined ? Math.max(0, parseInt(m[2], 10)) : undefined;
                        txt = qtd !== undefined ? txt.slice(ini, ini + qtd) : txt.slice(ini);
                        continue;
                    }
                    m = p.match(/^(?:apensar|append|concat|sufixo)\(\s*(.*?)\s*\)$/i);
                    if (m) {
                        txt = txt + desaspar(m[1]);
                        continue;
                    }
                    m = p.match(/^(?:prefixo|prepend)\(\s*(.*?)\s*\)$/i);
                    if (m) {
                        txt = desaspar(m[1]) + txt;
                        continue;
                    }
                    m = p.match(/^(?:remover|remove)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const alvoR = desaspar(m[1]);
                        if (alvoR) txt = txt.split(alvoR).join('');
                        continue;
                    }
                    m = p.match(/^(?:depois_ultimo|depois_último|after_last)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const sep = desaspar(m[1]);
                        const ix = txt.lastIndexOf(sep);
                        txt = ix >= 0 ? txt.slice(ix + sep.length) : '';
                        continue;
                    }
                    m = p.match(/^(?:antes_ultimo|antes_último|before_last)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const sep = desaspar(m[1]);
                        const ix = txt.lastIndexOf(sep);
                        txt = ix >= 0 ? txt.slice(0, ix) : txt;
                        continue;
                    }
                    m = p.match(/^(?:pad_inicio|padstart)\(\s*(\d+)\s*(?:,\s*(.*?)\s*)?\)$/i);
                    if (m) {
                        const n = Math.max(0, parseInt(m[1], 10));
                        const ch = m[2] !== undefined ? (desaspar(m[2]) || ' ') : '0';
                        txt = txt.padStart(n, ch);
                        continue;
                    }
                    m = p.match(/^(?:pad_fim|padend)\(\s*(\d+)\s*(?:,\s*(.*?)\s*)?\)$/i);
                    if (m) {
                        const n = Math.max(0, parseInt(m[1], 10));
                        const ch = m[2] !== undefined ? (desaspar(m[2]) || ' ') : ' ';
                        txt = txt.padEnd(n, ch);
                        continue;
                    }
                    m = p.match(/^(?:repetir|repeat)\(\s*(\d+)\s*\)$/i);
                    if (m) {
                        const n = Math.max(0, Math.min(100, parseInt(m[1], 10)));
                        txt = txt.repeat(n);
                        continue;
                    }
                    m = p.match(/^(?:palavras|words)\(\s*(\d+)\s*,\s*(\d+|last)\s*\)$/i);
                    if (m) {
                        const pals = txt.trim().split(/\s+/).filter(Boolean);
                        const ini = Math.max(0, parseInt(m[1], 10) - 1);
                        const fim = m[2].toLowerCase() === 'last' ? pals.length : parseInt(m[2], 10);
                        txt = pals.slice(ini, fim).join(' ');
                        continue;
                    }
                    m = p.match(/^entre\(\s*(.+?)\s*,\s*(.+?)\s*\)$/i);
                    if (m) {
                        const a = desaspar(m[1]), b = desaspar(m[2]);
                        const iA = a ? txt.indexOf(a) : 0;
                        if (iA < 0) { txt = ''; continue; }
                        const ini = iA + a.length;
                        const iB = b ? txt.indexOf(b, ini) : txt.length;
                        txt = iB >= ini ? txt.slice(ini, iB) : '';
                        continue;
                    }
                    m = p.match(/^(?:depois|after)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const sep = desaspar(m[1]);
                        const ix = txt.indexOf(sep);
                        txt = ix >= 0 ? txt.slice(ix + sep.length) : '';
                        continue;
                    }
                    m = p.match(/^(?:antes|before)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const sep = desaspar(m[1]);
                        const ix = txt.indexOf(sep);
                        txt = ix >= 0 ? txt.slice(0, ix) : txt;
                        continue;
                    }
                    m = p.match(/^(?:parte|split)\(\s*(.+?)\s*,\s*(\d+|last)\s*\)$/i);
                    if (m) {
                        const sep = desaspar(m[1]);
                        const partes = txt.split(sep);
                        const idx = m[2].toLowerCase() === 'last' ? (partes.length - 1) : (parseInt(m[2], 10) - 1);
                        txt = (idx >= 0 && idx < partes.length) ? partes[idx] : '';
                        continue;
                    }
                    m = p.match(/^(?:sub|replace)\(\s*(.+?)\s*,\s*(.*?)\s*\)$/i);
                    if (m) {
                        const de = desaspar(m[1]), para = desaspar(m[2]);
                        txt = txt.split(de).join(para);
                        continue;
                    }
                    m = p.match(/^slice\(\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/i);
                    if (m) {
                        const ini = parseInt(m[1], 10);
                        txt = m[2] !== undefined ? txt.slice(ini, parseInt(m[2], 10)) : txt.slice(ini);
                        continue;
                    }
                    m = p.match(/^regex\(\s*(.+)\s*\)$/i);
                    if (m) {
                        let rx;
                        try {
                            rx = new RegExp(desaspar(m[1]), 'i');
                        } catch (eRx) {
                            throw new Error('Regex inválida em operação "' + p + '": ' + String(eRx && eRx.message ? eRx.message : eRx));
                        }
                        const mr = txt.match(rx);
                        atualizarVal(mr ? (mr[1] !== undefined ? mr[1] : mr[0]) : '');
                        continue;
                    }

                    // --- 2. OPERACOES BOOLEANAS (retornam true / false) ---
                    if (pLow === 'vazio' || pLow === 'isblank' || pLow === 'empty') { atualizarVal(txt.trim() === ''); continue; }
                    if (pLow === 'nao_vazio' || pLow === 'notblank' || pLow === 'not_empty') { atualizarVal(txt.trim() !== ''); continue; }
                    if (pLow === 'eh_numero' || pLow === 'isnumber') { atualizarVal(Number.isFinite(this._converterNumeroFlexOperacao(txt))); continue; }
                    if (pLow === 'eh_data' || pLow === 'isdate') { atualizarVal(Boolean(this._parsearDataHoraOperacao(txt))); continue; }
                    if (pLow === 'not' || p === '!') {
                        const bAt = (typeof valAtual === 'boolean') ? valAtual : (txt !== '' && txt.toLowerCase() !== 'false' && txt !== '0');
                        atualizarVal(!bAt);
                        continue;
                    }
                    m = p.match(/^(and|or)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const bEsq = (typeof valAtual === 'boolean') ? valAtual : (txt !== '' && txt.toLowerCase() !== 'false' && txt !== '0');
                        const vDir = this._resolverArgOperacaoVinculo(m[2], variaveisLocais, modoValidacao);
                        const bDir = (typeof vDir === 'boolean') ? vDir : (String(vDir ?? '').trim() !== '' && String(vDir).toLowerCase() !== 'false' && String(vDir) !== '0');
                        atualizarVal(m[1].toLowerCase() === 'and' ? (bEsq && bDir) : (bEsq || bDir));
                        continue;
                    }
                    m = p.match(/^(contem|contains|nao_contem|not_contains|comeca_com|startswith|termina_com|endswith)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const opB = m[1].toLowerCase();
                        const alvoB = String(desaspar(m[2])).toLowerCase();
                        const baseB = txt.toLowerCase();
                        if (opB === 'contem' || opB === 'contains') atualizarVal(baseB.includes(alvoB));
                        else if (opB === 'nao_contem' || opB === 'not_contains') atualizarVal(!baseB.includes(alvoB));
                        else if (opB === 'comeca_com' || opB === 'startswith') atualizarVal(baseB.startsWith(alvoB));
                        else atualizarVal(baseB.endsWith(alvoB));
                        continue;
                    }
                    m = p.match(/^(?:entre_num|between)\(\s*(.+?)\s*[;,]\s*(.+)\s*\)$/i);
                    if (m) {
                        const vA = this._resolverArgOperacaoVinculo(m[1], variaveisLocais, modoValidacao);
                        const vB = this._resolverArgOperacaoVinculo(m[2], variaveisLocais, modoValidacao);
                        const nX = this._converterNumeroFlexOperacao(txt);
                        const nA = this._converterNumeroFlexOperacao(vA);
                        const nB = this._converterNumeroFlexOperacao(vB);
                        if (Number.isFinite(nX) && Number.isFinite(nA) && Number.isFinite(nB)) atualizarVal(nX >= nA && nX <= nB);
                        else {
                            const dX = this._parsearDataHoraOperacao(txt), dA = this._parsearDataHoraOperacao(vA), dB = this._parsearDataHoraOperacao(vB);
                            atualizarVal(Boolean(dX && dA && dB && dX.data.getTime() >= dA.data.getTime() && dX.data.getTime() <= dB.data.getTime()));
                        }
                        continue;
                    }
                    const mCmpSimb = p.match(/^(===|!==|==|!=|<>|>=|<=|=|>|<)\s*(.+)$/);
                    const mCmpFn = !mCmpSimb ? p.match(/^(eq|ne|gt|lt|ge|le)\(\s*(.+)\s*\)$/i) : null;
                    const mCmpKw = (!mCmpSimb && !mCmpFn) ? p.match(/^(eq|ne|gt|lt|ge|le)\s+(.+)$/i) : null;
                    if (mCmpSimb || mCmpFn || mCmpKw) {
                        const rawOp = (mCmpSimb ? mCmpSimb[1] : (mCmpFn ? mCmpFn[1] : mCmpKw[1])).toLowerCase();
                        const rawAlvo = (mCmpSimb ? mCmpSimb[2] : (mCmpFn ? mCmpFn[2] : mCmpKw[2])).trim();
                        const vAlvo = this._resolverArgOperacaoVinculo(rawAlvo, variaveisLocais, modoValidacao);
                        const nEsq = this._converterNumeroFlexOperacao(txt);
                        const nDir = this._converterNumeroFlexOperacao(vAlvo);
                        const ambosNum = Number.isFinite(nEsq) && Number.isFinite(nDir);
                        const dEsq = !ambosNum ? this._parsearDataHoraOperacao(txt) : null;
                        const dDir = !ambosNum ? this._parsearDataHoraOperacao(vAlvo) : null;
                        const ambosData = Boolean(dEsq && dDir);
                        let resB = false;
                        if (rawOp === '=' || rawOp === '==' || rawOp === '===' || rawOp === 'eq') {
                            resB = ambosNum ? (nEsq === nDir) : (ambosData ? (dEsq.data.getTime() === dDir.data.getTime()) : (txt.trim().toLowerCase() === String(vAlvo ?? '').trim().toLowerCase()));
                        } else if (rawOp === '!=' || rawOp === '!==' || rawOp === '<>' || rawOp === 'ne') {
                            resB = ambosNum ? (nEsq !== nDir) : (ambosData ? (dEsq.data.getTime() !== dDir.data.getTime()) : (txt.trim().toLowerCase() !== String(vAlvo ?? '').trim().toLowerCase()));
                        } else if (rawOp === '>' || rawOp === 'gt') {
                            resB = ambosNum ? (nEsq > nDir) : (ambosData ? (dEsq.data.getTime() > dDir.data.getTime()) : false);
                        } else if (rawOp === '<' || rawOp === 'lt') {
                            resB = ambosNum ? (nEsq < nDir) : (ambosData ? (dEsq.data.getTime() < dDir.data.getTime()) : false);
                        } else if (rawOp === '>=' || rawOp === 'ge') {
                            resB = ambosNum ? (nEsq >= nDir) : (ambosData ? (dEsq.data.getTime() >= dDir.data.getTime()) : false);
                        } else if (rawOp === '<=' || rawOp === 'le') {
                            resB = ambosNum ? (nEsq <= nDir) : (ambosData ? (dEsq.data.getTime() <= dDir.data.getTime()) : false);
                        }
                        atualizarVal(resB);
                        continue;
                    }

                    // --- 3. OPERACOES MATEMATICAS (calcula se possivel e retorna numero) ---
                    if (pLow === 'numero' || pLow === 'tonumber') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(n);
                        continue;
                    }
                    if (pLow === 'modulo' || pLow === 'abs') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(Math.abs(n));
                        continue;
                    }
                    if (pLow === 'inverter_sinal' || pLow === 'neg') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(-n);
                        continue;
                    }
                    if (pLow === 'inc' || p === '++') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(n + 1);
                        continue;
                    }
                    if (pLow === 'dec' || p === '--') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(n - 1);
                        continue;
                    }
                    if (pLow === 'inteiro' || pLow === 'trunc' || pLow === 'int') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(Math.trunc(n));
                        continue;
                    }
                    if (pLow === 'floor' || pLow === 'piso') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(Math.floor(n));
                        continue;
                    }
                    if (pLow === 'ceil' || pLow === 'teto') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        if (Number.isFinite(n)) atualizarVal(Math.ceil(n));
                        continue;
                    }
                    m = p.match(/^(?:arredondar|round)\(\s*(\d+)?\s*\)$/i);
                    if (m || pLow === 'arredondar' || pLow === 'round') {
                        const n = this._converterNumeroFlexOperacao(txt);
                        const casas = (m && m[1] !== undefined) ? Math.max(0, Math.min(10, parseInt(m[1], 10))) : 0;
                        if (Number.isFinite(n)) {
                            const fator = Math.pow(10, casas);
                            atualizarVal(Math.round(n * fator) / fator);
                        }
                        continue;
                    }
                    const mMatSimb = !/^[+-](?:dias|meses|anos|horas|minutos|segundos)\b/i.test(p) ? p.match(/^([+\-*/%])\s*(.+)$/) : null;
                    const mMatFn = !mMatSimb ? p.match(/^(somar|add|inc|subtrair|sub_num|dec|multiplicar|mul|dividir|div|resto|mod|min|max)\(\s*(.+)\s*\)$/i) : null;
                    if (mMatSimb || mMatFn) {
                        const opM = (mMatSimb ? mMatSimb[1] : mMatFn[1]).toLowerCase();
                        const argRaw = (mMatSimb ? mMatSimb[2] : mMatFn[2]).trim();
                        const nBase = this._converterNumeroFlexOperacao(txt);
                        const nArg = this._converterNumeroFlexOperacao(this._resolverArgOperacaoVinculo(argRaw, variaveisLocais, modoValidacao));
                        if (Number.isFinite(nBase) && Number.isFinite(nArg)) {
                            if (opM === '+' || opM === 'somar' || opM === 'add' || opM === 'inc') atualizarVal(Number((nBase + nArg).toFixed(10)));
                            else if (opM === '-' || opM === 'subtrair' || opM === 'sub_num' || opM === 'dec') atualizarVal(Number((nBase - nArg).toFixed(10)));
                            else if (opM === '*' || opM === 'multiplicar' || opM === 'mul') atualizarVal(Number((nBase * nArg).toFixed(10)));
                            else if (opM === '/' || opM === 'dividir' || opM === 'div') atualizarVal(nArg !== 0 ? Number((nBase / nArg).toFixed(10)) : 0);
                            else if (opM === '%' || opM === 'resto' || opM === 'mod') atualizarVal(nArg !== 0 ? (nBase % nArg) : 0);
                            else if (opM === 'min') atualizarVal(Math.min(nBase, nArg));
                            else if (opM === 'max') atualizarVal(Math.max(nBase, nArg));
                        }
                        continue;
                    }

                    // --- 4. OPERACOES COM DATAS, HORAS E DATA/HORA (calcula se possivel e retorna) ---
                    if (pLow === 'hoje' || pLow === 'today') { atualizarVal(this._formatarDataHoraOperacao(this._parsearDataHoraOperacao('hoje'))); continue; }
                    if (pLow === 'agora' || pLow === 'now') { atualizarVal(this._formatarDataHoraOperacao(this._parsearDataHoraOperacao('agora'))); continue; }
                    if (pLow === 'data_br') {
                        const inf = this._parsearDataHoraOperacao(txt);
                        if (inf) atualizarVal(this._formatarDataHoraOperacao({ data: inf.data, temData: true, temHora: false, temSeg: false }));
                        continue;
                    }
                    if (pLow === 'hora_br' || pLow === 'hora_seg') {
                        const inf = this._parsearDataHoraOperacao(txt);
                        if (inf) atualizarVal(this._formatarDataHoraOperacao({ data: inf.data, temData: false, temHora: true, temSeg: pLow === 'hora_seg' || inf.temSeg }));
                        continue;
                    }
                    if (pLow === 'data_hora_br') {
                        const inf = this._parsearDataHoraOperacao(txt);
                        if (inf) atualizarVal(this._formatarDataHoraOperacao({ data: inf.data, temData: true, temHora: true, temSeg: inf.temSeg }));
                        continue;
                    }
                    if (pLow === 'dia' || pLow === 'mes' || pLow === 'ano' || pLow === 'dia_semana' || pLow === 'timestamp') {
                        const inf = this._parsearDataHoraOperacao(txt);
                        if (inf) {
                            if (pLow === 'dia') atualizarVal(inf.data.getDate());
                            else if (pLow === 'mes') atualizarVal(inf.data.getMonth() + 1);
                            else if (pLow === 'ano') atualizarVal(inf.data.getFullYear());
                            else if (pLow === 'dia_semana') atualizarVal(inf.data.getDay() === 0 ? 7 : inf.data.getDay());
                            else atualizarVal(inf.data.getTime());
                        }
                        continue;
                    }
                    m = p.match(/^([+-]?)(?:somar_)?(dias|days|meses|months|anos|years|horas|hours|minutos|minutes|segundos|seconds)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const sinal = m[1] === '-' ? -1 : 1;
                        const unid = m[2].toLowerCase();
                        const qtd = sinal * (this._converterNumeroFlexOperacao(this._resolverArgOperacaoVinculo(m[3], variaveisLocais, modoValidacao)) || 0);
                        const inf = this._parsearDataHoraOperacao(txt);
                        if (inf && Number.isFinite(qtd)) {
                            const nd = new Date(inf.data.getTime());
                            let temHoraOut = inf.temHora;
                            if (unid.startsWith('dia') || unid.startsWith('day')) nd.setDate(nd.getDate() + qtd);
                            else if (unid.startsWith('mes') || unid.startsWith('mon')) nd.setMonth(nd.getMonth() + qtd);
                            else if (unid.startsWith('ano') || unid.startsWith('year')) nd.setFullYear(nd.getFullYear() + qtd);
                            else if (unid.startsWith('hor') || unid.startsWith('hour')) { nd.setTime(nd.getTime() + qtd * 3600000); temHoraOut = true; }
                            else if (unid.startsWith('min')) { nd.setTime(nd.getTime() + qtd * 60000); temHoraOut = true; }
                            else if (unid.startsWith('seg') || unid.startsWith('sec')) { nd.setTime(nd.getTime() + qtd * 1000); temHoraOut = true; }
                            atualizarVal(this._formatarDataHoraOperacao({ data: nd, temData: inf.temData, temHora: temHoraOut, temSeg: inf.temSeg }));
                        }
                        continue;
                    }
                    m = p.match(/^(?:dias_ate|diff_dias|horas_ate|diff_horas|minutos_ate|diff_minutos)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const fnD = p.slice(0, p.indexOf('(')).toLowerCase();
                        const alvoD = this._resolverArgOperacaoVinculo(m[1], variaveisLocais, modoValidacao);
                        const d1 = this._parsearDataHoraOperacao(txt);
                        const d2 = this._parsearDataHoraOperacao(alvoD);
                        if (d1 && d2) {
                            const diffMs = d2.data.getTime() - d1.data.getTime();
                            if (fnD.includes('min')) atualizarVal(Math.round(diffMs / 60000));
                            else if (fnD.includes('hor')) atualizarVal(Number((diffMs / 3600000).toFixed(2)));
                            else atualizarVal(Math.round(diffMs / 86400000));
                        }
                        continue;
                    }


                    /* === MELHORIAS CAT 1 (TEXTO): Máscaras CPF e CNPJ === */
                    if (pLow === 'cpf') {
                        const dig = txt.replace(/\D+/g, '').slice(0, 11);
                        atualizarVal(dig.length === 11 ? dig.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : dig);
                        continue;
                    }
                    if (pLow === 'cnpj') {
                        const dig = txt.replace(/\D+/g, '').slice(0, 14);
                        atualizarVal(dig.length === 14 ? dig.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : dig);
                        continue;
                    }

                    /* === MELHORIAS CAT 4 (DATA/HORA): Dias Úteis === */
                    m = p.match(/^([+-])?(?:somar_)?(?:dias_uteis|dias_úteis|business_days)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const sinalU = m[1] === '-' ? -1 : 1;
                        const qtdU = Math.trunc(this._converterNumeroFlex(this._resolverArgOperacaoVinculo(m[2], variaveisLocais, modoValidacao))) * sinalU;
                        const infU = this._parsearDataHoraOperacao(txt);
                        if (infU && Number.isFinite(qtdU)) {
                            const nd = new Date(infU.data.getTime());
                            let rest = Math.abs(qtdU);
                            const passoD = qtdU >= 0 ? 1 : -1;
                            while (rest > 0) {
                                nd.setDate(nd.getDate() + passoD);
                                const dow = nd.getDay();
                                if (dow !== 0 && dow !== 6) rest--;
                            }
                            atualizarVal(this._formatarDataHoraOperacao({ data: nd, temData: infU.temData, temHora: infU.temHora, temSeg: infU.temSeg }));
                        }
                        continue;
                    }
                    m = p.match(/^(?:dias_uteis_ate|dias_úteis_ate|diff_dias_uteis)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const alvoU = this._resolverArgOperacaoVinculo(m[1], variaveisLocais, modoValidacao);
                        const d1 = this._parsearDataHoraOperacao(txt), d2 = this._parsearDataHoraOperacao(alvoU);
                        if (d1 && d2) {
                            const dir = d2.data.getTime() >= d1.data.getTime() ? 1 : -1;
                            const cur = new Date(d1.data.getFullYear(), d1.data.getMonth(), d1.data.getDate());
                            const fim = new Date(d2.data.getFullYear(), d2.data.getMonth(), d2.data.getDate());
                            let cnt = 0, lim = 0;
                            while (cur.getTime() !== fim.getTime() && lim++ < 50000) {
                                cur.setDate(cur.getDate() + dir);
                                const dow = cur.getDay();
                                if (dow !== 0 && dow !== 6) cnt += dir;
                            }
                            atualizarVal(cnt);
                        }
                        continue;
                    }

                    /* === CAT 5: LISTAS / COLEÇÕES (ARRAYS) === */
                    if (pLow === 'primeiro' || pLow === 'first') { const arr = garantirLista(); atualizarVal(arr.length > 0 ? arr[0] : ''); continue; }
                    if (pLow === 'ultimo' || pLow === 'último' || pLow === 'last') { const arr = garantirLista(); atualizarVal(arr.length > 0 ? arr[arr.length - 1] : ''); continue; }
                    if (pLow === 'unicos' || pLow === 'únicos' || pLow === 'unique') {
                        const arr = garantirLista(); const vistos = new Set(); const resU = [];
                        arr.forEach((x) => { const k = typeof x === 'object' ? JSON.stringify(x) : String(x); if (!vistos.has(k)) { vistos.add(k); resU.push(x); } });
                        atualizarVal(resU); continue;
                    }
                    if (pLow === 'ordenar' || pLow === 'sort') {
                        const arr = garantirLista();
                        arr.sort((a, b) => {
                            const na = Number(a), nb = Number(b);
                            if (Number.isFinite(na) && Number.isFinite(nb) && a !== '' && b !== '') return na - nb;
                            return String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR', { sensitivity: 'base' });
                        });
                        atualizarVal(arr); continue;
                    }
                    if (pLow === 'contar' || pLow === 'count') { atualizarVal(garantirLista().length); continue; }
                    m = p.match(/^item\(\s*(-?\d+|last|ultima|última)\s*\)$/i);
                    if (m) {
                        const arr = garantirLista();
                        const argI = m[1].toLowerCase();
                        const idx = (argI === 'last' || argI === 'ultima' || argI === 'última') ? (arr.length - 1) : (parseInt(argI, 10) < 0 ? arr.length + parseInt(argI, 10) : parseInt(argI, 10));
                        atualizarVal((idx >= 0 && idx < arr.length) ? arr[idx] : '');
                        continue;
                    }
                    m = p.match(/^(?:fatia|slice_lista)\(\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/i);
                    if (m) {
                        const arr = garantirLista();
                        atualizarVal(m[2] !== undefined ? arr.slice(parseInt(m[1], 10), parseInt(m[2], 10)) : arr.slice(parseInt(m[1], 10)));
                        continue;
                    }
                    m = p.match(/^(?:juntar|join)\(\s*(.*?)\s*\)$/i);
                    if (m) {
                        const sepJ = m[1] ? desaspar(m[1]) : ', ';
                        atualizarVal(garantirLista().join(sepJ));
                        continue;
                    }
                    m = p.match(/^(?:filtrar|filter)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const termoF = desaspar(m[1]).toLowerCase();
                        atualizarVal(garantirLista().filter((x) => String(x ?? '').toLowerCase().includes(termoF)));
                        continue;
                    }
                    m = p.match(/^(?:contem_item|contém_item|has_item)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const alvoIt = desaspar(m[1]).toLowerCase();
                        atualizarVal(garantirLista().some((x) => String(x ?? '').toLowerCase() === alvoIt || String(x ?? '').toLowerCase().includes(alvoIt)));
                        continue;
                    }
                    m = p.match(/^(?:indice|índice|index_of)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const alvoId = desaspar(m[1]).toLowerCase();
                        atualizarVal(garantirLista().findIndex((x) => String(x ?? '').toLowerCase() === alvoId || String(x ?? '').toLowerCase().includes(alvoId)));
                        continue;
                    }

                    /* === CAT 6: OBJETOS / JSON (DICIONÁRIOS) === */
                    if (pLow === 'chaves' || pLow === 'keys') { atualizarVal(Object.keys(garantirObj())); continue; }
                    if (pLow === 'valores' || pLow === 'values') { atualizarVal(Object.values(garantirObj())); continue; }
                    if (pLow === 'para_json' || pLow === 'to_json') {
                        try { atualizarVal(typeof valAtual === 'string' ? JSON.stringify(valAtual) : JSON.stringify(valAtual)); } catch (_) { atualizarVal('{}'); }
                        continue;
                    }
                    if (pLow === 'de_json' || pLow === 'from_json') {
                        try { atualizarVal(typeof valAtual === 'string' ? JSON.parse(valAtual) : valAtual); } catch (_) { atualizarVal(null); }
                        continue;
                    }
                    m = p.match(/^(?:prop|get_prop)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const camP = desaspar(m[1]).split('.').filter(Boolean);
                        let curP = garantirObj();
                        for (let ci = 0; ci < camP.length; ci++) {
                            if (curP === null || curP === undefined || typeof curP !== 'object') { curP = undefined; break; }
                            if (camP[ci] === '__proto__' || camP[ci] === 'constructor' || camP[ci] === 'prototype') { curP = undefined; break; }
                            curP = curP[camP[ci]];
                        }
                        atualizarVal(curP !== undefined ? curP : '');
                        continue;
                    }
                    m = p.match(/^(?:definir|set_prop)\(\s*(.+?)\s*,\s*(.+)\s*\)$/i);
                    if (m) {
                        const chD = desaspar(m[1]);
                        const vD = this._resolverArgOperacaoVinculo(m[2], variaveisLocais, modoValidacao);
                        const obD = garantirObj();
                        if (chD && chD !== '__proto__' && chD !== 'constructor' && chD !== 'prototype') obD[chD] = vD;
                        atualizarVal(obD);
                        continue;
                    }
                    m = p.match(/^(?:remover_prop|del_prop)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const chR = desaspar(m[1]);
                        const obR = garantirObj();
                        if (chR && Object.prototype.hasOwnProperty.call(obR, chR)) delete obR[chR];
                        atualizarVal(obR);
                        continue;
                    }
                    m = p.match(/^(?:mesclar|merge)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const obBase = garantirObj();
                        let outroV = this._resolverArgOperacaoVinculo(m[1], variaveisLocais, modoValidacao);
                        if (typeof outroV === 'string' && outroV.trim().startsWith('{')) { try { outroV = JSON.parse(outroV); } catch (_) { } }
                        if (outroV && typeof outroV === 'object' && !Array.isArray(outroV)) {
                            Object.keys(outroV).forEach((kM) => { if (kM !== '__proto__' && kM !== 'constructor' && kM !== 'prototype') obBase[kM] = outroV[kM]; });
                        }
                        atualizarVal(obBase);
                        continue;
                    }

                    /* === CAT 7: DOM / PÁGINA WEB (AUTOMAÇÃO) === */
                    if (pLow === 'texto_interno' || pLow === 'inner_text') {
                        if (elDomAtual && typeof elDomAtual === 'object') atualizarVal(String(elDomAtual.innerText ?? elDomAtual.textContent ?? '').trim());
                        continue;
                    }
                    if (pLow === 'html' || pLow === 'inner_html') {
                        if (elDomAtual && typeof elDomAtual === 'object') atualizarVal(String(elDomAtual.innerHTML ?? ''));
                        continue;
                    }
                    if (pLow === 'valor_input' || pLow === 'input_value') {
                        if (elDomAtual && typeof elDomAtual === 'object') atualizarVal(String(elDomAtual.value ?? elDomAtual.textContent ?? ''));
                        continue;
                    }
                    if (pLow === 'visivel' || pLow === 'visível' || pLow === 'is_visible') {
                        if (!elDomAtual || typeof elDomAtual.getBoundingClientRect !== 'function') { atualizarVal(false); continue; }
                        const rVis = elDomAtual.getBoundingClientRect();
                        const csVis = (typeof getComputedStyle === 'function') ? getComputedStyle(elDomAtual) : null;
                        atualizarVal(Boolean((rVis.width > 0 || rVis.height > 0) && (!csVis || (csVis.display !== 'none' && csVis.visibility !== 'hidden' && csVis.opacity !== '0'))));
                        continue;
                    }
                    if (pLow === 'habilitado' || pLow === 'enabled') {
                        atualizarVal(Boolean(elDomAtual && !elDomAtual.disabled && elDomAtual.getAttribute && elDomAtual.getAttribute('aria-disabled') !== 'true'));
                        continue;
                    }
                    if (pLow === 'existe' || pLow === 'exists') {
                        atualizarVal(Boolean(elDomAtual ? (elDomAtual.isConnected !== false) : (txt.trim().length > 0)));
                        continue;
                    }
                    if (pLow === 'pai' || pLow === 'parent') {
                        elDomAtual = (elDomAtual && elDomAtual.parentElement) ? elDomAtual.parentElement : null;
                        atualizarVal(elDomAtual ? String(elDomAtual.innerText ?? elDomAtual.textContent ?? '').trim() : '');
                        continue;
                    }
                    if (pLow === 'proximo' || pLow === 'próximo' || pLow === 'next') {
                        elDomAtual = (elDomAtual && elDomAtual.nextElementSibling) ? elDomAtual.nextElementSibling : null;
                        atualizarVal(elDomAtual ? String(elDomAtual.innerText ?? elDomAtual.textContent ?? '').trim() : '');
                        continue;
                    }
                    m = p.match(/^(?:filho|child)\(\s*(-?\d+)\s*\)$/i);
                    if (m) {
                        const chs = (elDomAtual && elDomAtual.children) ? elDomAtual.children : [];
                        const idxF = parseInt(m[1], 10);
                        const ixReal = idxF < 0 ? chs.length + idxF : idxF;
                        elDomAtual = (ixReal >= 0 && ixReal < chs.length) ? chs[ixReal] : null;
                        atualizarVal(elDomAtual ? String(elDomAtual.innerText ?? elDomAtual.textContent ?? '').trim() : '');
                        continue;
                    }
                    m = p.match(/^(?:atributo|attr)\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const nmAt = desaspar(m[1]);
                        atualizarVal((elDomAtual && typeof elDomAtual.getAttribute === 'function' && nmAt) ? String(elDomAtual.getAttribute(nmAt) ?? '') : '');
                        continue;
                    }
                    m = p.match(/^data_attr\(\s*(.+?)\s*\)$/i);
                    if (m) {
                        const nmDa = desaspar(m[1]).replace(/^data-/i, '');
                        atualizarVal((elDomAtual && typeof elDomAtual.getAttribute === 'function' && nmDa) ? String(elDomAtual.getAttribute('data-' + nmDa) ?? '') : '');
                        continue;
                    }

                    /* === CAT 8: UTILITÁRIOS / CONVERSÃO, FALLBACK E DEPURAÇÃO === */
                    if (pLow === 'tipo' || pLow === 'typeof') {
                        const tpR = Array.isArray(valAtual) ? 'lista' : (valAtual === null ? 'nulo' : (typeof valAtual === 'boolean' ? 'booleano' : (typeof valAtual === 'number' ? 'numero' : (typeof valAtual === 'object' ? 'objeto' : 'texto'))));
                        atualizarVal(tpR); continue;
                    }
                    if (pLow === 'url_encode') { try { atualizarVal(encodeURIComponent(txt)); } catch (_) { } continue; }
                    if (pLow === 'url_decode') { try { atualizarVal(decodeURIComponent(txt)); } catch (_) { } continue; }
                    if (pLow === 'base64_encode') {
                        try { atualizarVal(typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(txt))) : txt); } catch (_) { }
                        continue;
                    }
                    if (pLow === 'base64_decode') {
                        try { atualizarVal(typeof atob === 'function' ? decodeURIComponent(escape(atob(txt))) : txt); } catch (_) { }
                        continue;
                    }
                    if (pLow === 'hash_md5' || pLow === 'md5') { atualizarVal(this._hashMd5Puro(txt)); continue; }
                    if (pLow === 'log' || /^log\(\s*.*?\s*\)$/i.test(p)) {
                        const mLg = p.match(/^log\(\s*(.+?)\s*\)$/i);
                        const lblLg = mLg ? desaspar(mLg[1]) : 'Pipe';
                        if (!modoValidacao) {
                            try { if (typeof this.registrarLog === 'function') this.registrarLog('Pipe', lblLg, { valor: valAtual }); else if (typeof console !== 'undefined' && console.debug) console.debug('[JusGovBR Pipe]', lblLg, valAtual); } catch (_) { }
                        }
                        continue;
                    }
                    m = p.match(/^(?:padrao|padrão|default)\(\s*(.*?)\s*\)$/i);
                    if (m) {
                        const ehVz = valAtual === null || valAtual === undefined || (typeof valAtual === 'string' && valAtual.trim() === '') || (Array.isArray(valAtual) && valAtual.length === 0);
                        if (ehVz) atualizarVal(this._resolverArgOperacaoVinculo(m[1], variaveisLocais, modoValidacao));
                        continue;
                    }
                    m = p.match(/^(?:coalescer|coelescer|coalesce)\(\s*(.+)\s*\)$/i);
                    if (m) {
                        const ehVzC = (x) => x === null || x === undefined || (typeof x === 'string' && x.trim() === '');
                        if (ehVzC(valAtual)) {
                            const candidatos = m[1].split(',').map((s) => s.trim()).filter(Boolean);
                            for (let ci = 0; ci < candidatos.length; ci++) {
                                const vCand = this._resolverArgOperacaoVinculo(candidatos[ci], variaveisLocais, modoValidacao);
                                if (!ehVzC(vCand)) { atualizarVal(vCand); break; }
                            }
                        }
                        continue;
                    }

                    /* ADR-114 / ARQ-132: Delegação ao JusGovMarcaPipeEngine (68 categorias bilíngues en_US / pt_BR) */
                    const PipeEngCls = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine)
                        || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine)
                        || null;
                    if (PipeEngCls && typeof PipeEngCls.executarPassoExtendido === 'function') {
                        const resExt = PipeEngCls.executarPassoExtendido(p, { valAtual, txt, elDomAtual }, {
                            resolverArg: (argStr) => this._resolverArgOperacaoVinculo(argStr, variaveisLocais, modoValidacao),
                            garantirLista,
                            garantirObj,
                            parsearData: (vD) => this._parsearDataHoraOperacao(vD),
                            formatarData: (infD) => this._formatarDataHoraOperacao(infD),
                            variaveisSnapshot: Object.assign({}, this.variaveis || {}, variaveisLocais || {}),
                            executarSubPipe: (vIn, exprSub, varsExtra) => this._aplicarAcoesStringVinculo(
                                vIn, exprSub, '', Object.assign({}, variaveisLocais || {}, varsExtra || {}), modoValidacao, elDomAtual
                            )
                        });
                        if (resExt && resExt.tratado) {
                            if (resExt.elDom !== undefined) elDomAtual = resExt.elDom;
                            atualizarVal(resExt.valor);
                            continue;
                        }
                    }

                    throw new Error('Operação desconhecida: "' + p + '"');
                }
                if (typeof valAtual !== 'object' && typeof valAtual !== 'boolean' && typeof valAtual !== 'number' && String(valAtual) !== txt) valAtual = txt;
            }
            if (regexOpc) {
                let rxOpc;
                try {
                    rxOpc = new RegExp(regexOpc, 'i');
                } catch (eRxOpc) {
                    throw new Error('Regex inválida: ' + String(eRxOpc && eRxOpc.message ? eRxOpc.message : eRxOpc));
                }
                if (txt) {
                    const m = txt.match(rxOpc);
                    txt = m ? (m[1] !== undefined ? m[1] : m[0]) : '';
                }
                return txt;
            }
            return (typeof valAtual === 'boolean' || typeof valAtual === 'number' || (valAtual !== null && typeof valAtual === 'object')) ? valAtual : txt;
        }

        _extrairValorTipadoDom(refObj, propBruta, regexOpc = '', variaveisLocais = {}, transformacoesOpc = '') {
            if (!this.seletores) return undefined;
            const pLow = String(propBruta || 'Text').trim().toLowerCase();
            const raw = this.seletores.obterDetalheElemento(refObj, propBruta || 'Text', variaveisLocais);
            if ((pLow === 'exists' || pLow === 'existe' || pLow === 'hasnumber' || pLow === 'temnumero' || pLow === 'checked') && !transformacoesOpc) {
                return raw === 'true';
            }
            if ((pLow === 'count' || pLow === 'quantidade') && !transformacoesOpc) {
                return Number(raw) || 0;
            }
            if ((pLow === 'number' || pLow === 'numero') && !transformacoesOpc) {
                return raw !== null && raw !== '' ? Number(raw) : null;
            }
            const strVal = raw !== null && raw !== undefined ? String(raw) : '';
            const elDomRes = (transformacoesOpc && this.seletores && typeof this.seletores.localizarElemento === 'function') ? this.seletores.localizarElemento(refObj, variaveisLocais) : null;
            return this._aplicarAcoesStringVinculo(strVal, transformacoesOpc, regexOpc, variaveisLocais, false, elDomRes);
        }

        sincronizarVariaveisVinculadasDom(eventoOrigem = 'auto', alvoInteracao = null, variaveisLocais = {}) {
            if (!this.seletores) return [];
            const evLow = String(eventoOrigem || 'auto').toLowerCase();
            const ctxAlvo = String((variaveisLocais && variaveisLocais.__contextoExecId) || this.contextoAtivoId || '');
            const listaCtx = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            listaCtx.forEach((c) => {
                if (c && (!ctxAlvo || c.id === ctxAlvo) && Array.isArray(c.variaveisVinculadasDom)) {
                    c.variaveisVinculadasDom.forEach((b) => {
                        const ch = `${c.id}::${String(b.variavel || '').replace(/^this\./, '')}`;
                        this.registrarVinculoVariavelDom(Object.assign({ contextoId: c.id }, b));
                    });
                }
            });
            const mudancas = [];
            this._vinculosVariaveisDom.forEach((b) => {
                if (ctxAlvo && b.contextoId && b.contextoId !== 'padrao' && b.contextoId !== ctxAlvo) return;
                const aceitaTodos = b.eventos.includes('auto') || evLow === 'avaliacao' || evLow === 'init' || evLow === 'inspecao_studio';
                if (!aceitaTodos && !b.eventos.split(/[|,\s]+/).includes(evLow)) return;
                const refFinal = (b.indice && !b.objeto.includes('[') && b.objeto !== '__page__') ? `${b.objeto}[${b.indice}]` : b.objeto;
                if (alvoInteracao && b.objeto !== '__page__' && evLow !== 'avaliacao' && evLow !== 'init' && evLow !== 'inspecao_studio' && evLow !== 'mutation') {
                    const els = this.seletores.localizarTodosElementos(refFinal, variaveisLocais);
                    const casou = els.some((el) => el === alvoInteracao || (el.contains && el.contains(alvoInteracao)) || (alvoInteracao.contains && alvoInteracao.contains(el)));
                    if (!casou) return;
                }
                const pLow = String(b.propriedade || 'Text').trim().toLowerCase();
                const propIndepExiste = (pLow === 'exists' || pLow === 'existe' || pLow === 'count' || pLow === 'quantidade' || pLow === 'pagetitle' || b.objeto === '__page__');
                if (!this._errosVinculosDom) this._errosVinculosDom = {};
                let existeObjeto = true;
                let erroLeitura = false;
                let msgErroLeitura = '';
                let msgErroSintaxe = '';
                let novoVal;
                if (b.transformacoes || b.regex) {
                    try {
                        this._aplicarAcoesStringVinculo('', b.transformacoes, b.regex, variaveisLocais, true);
                    } catch (eSint) {
                        msgErroSintaxe = String(eSint && eSint.message ? eSint.message : eSint);
                    }
                }
                try {
                    if (!propIndepExiste) {
                        existeObjeto = Boolean(this.seletores.contemElemento(refFinal, variaveisLocais));
                    }
                    if (!existeObjeto) {
                        erroLeitura = true;
                        msgErroLeitura = 'Objeto "' + refFinal + '" não encontrado na guia.';
                    } else {
                        novoVal = this._extrairValorTipadoDom(refFinal, b.propriedade, b.regex, variaveisLocais, b.transformacoes);
                        if (novoVal === undefined) {
                            erroLeitura = true;
                            msgErroLeitura = 'Propriedade "' + (b.propriedade || 'Text') + '" retornou undefined.';
                        }
                    }
                } catch (eRead) {
                    erroLeitura = true;
                    msgErroLeitura = 'Erro ao ler vínculo: ' + String(eRead && eRead.message ? eRead.message : eRead);
                }
                if (msgErroSintaxe) {
                    erroLeitura = true;
                    msgErroLeitura = msgErroLeitura ? (msgErroSintaxe + ' | ' + msgErroLeitura) : msgErroSintaxe;
                }
                if (erroLeitura) this._errosVinculosDom[b.variavel] = msgErroLeitura;
                else delete this._errosVinculosDom[b.variavel];
                const antVal = this.obterVariavel(b.variavel, undefined, b.contextoId);
                if (erroLeitura) {
                    if (b.aoFalhar === 'manter_anterior') {
                        return;
                    }
                    if (pLow === 'hasnumber' || pLow === 'temnumero' || pLow === 'checked' || pLow === 'disabled' || pLow === 'hidden' || pLow === 'selected' || pLow === 'readonly') {
                        novoVal = false;
                    } else if (pLow === 'number' || pLow === 'numero') {
                        novoVal = null;
                    } else if (pLow === 'count' || pLow === 'quantidade') {
                        novoVal = 0;
                    } else {
                        novoVal = (b.valorNulo !== undefined) ? b.valorNulo : '';
                    }
                }
                if (antVal !== novoVal) {
                    this.definirVariavel(b.variavel, novoVal, { origemVinculoDom: true });
                    mudancas.push({ variavel: b.variavel, valorAnterior: antVal, valorNovo: novoVal, aoMudarRotina: b.aoMudarRotina, contextoId: b.contextoId });
                }
            });
            return mudancas;
        }

        atualizarObjetoESincronizarVariaveis(idObjeto, variaveisLocais = {}) {
            if (!idObjeto || !this.seletores) return [];
            const alvo = String(idObjeto).trim();
            const mudancas = [];
            this._vinculosVariaveisDom.forEach((b) => {
                if (b.objeto !== alvo) return;
                const refFinal = (b.indice && !b.objeto.includes('[') && b.objeto !== '__page__') ? `${b.objeto}[${b.indice}]` : b.objeto;
                const pLow = String(b.propriedade || 'Text').trim().toLowerCase();
                const propIndep = (pLow === 'exists' || pLow === 'existe' || pLow === 'count' || pLow === 'quantidade' || pLow === 'pagetitle' || b.objeto === '__page__');
                let erroLeitura = false;
                let novoVal;
                try {
                    if (!propIndep && !this.seletores.contemElemento(refFinal, variaveisLocais)) {
                        erroLeitura = true;
                    } else {
                        novoVal = this._extrairValorTipadoDom(refFinal, b.propriedade, b.regex, variaveisLocais, b.transformacoes);
                        if (novoVal === undefined) erroLeitura = true;
                    }
                } catch (_) {
                    erroLeitura = true;
                }
                const antVal = this.obterVariavel(b.variavel, undefined, b.contextoId);
                if (erroLeitura) {
                    if (b.aoFalhar === 'manter_anterior') return;
                    if (pLow === 'number' || pLow === 'numero') novoVal = null;
                    else if (pLow === 'count' || pLow === 'quantidade') novoVal = 0;
                    else if (pLow === 'hasnumber' || pLow === 'checked' || pLow === 'disabled' || pLow === 'hidden') novoVal = false;
                    else novoVal = (b.valorNulo !== undefined) ? b.valorNulo : '';
                }
                if (antVal !== novoVal) {
                    this.definirVariavel(b.variavel, novoVal, { origemVinculoDom: true });
                    mudancas.push({ variavel: b.variavel, valorAnterior: antVal, valorNovo: novoVal, aoMudarRotina: b.aoMudarRotina, contextoId: b.contextoId });
                }
            });
            return mudancas;
        }

        iniciarObservadorReativoVinculosDom(contextoId = '') {
            if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return () => { };
            if (typeof this._desligarObsVinculosDom === 'function') {
                try { this._desligarObsVinculosDom(); } catch (_) { }
            }
            let timerDeb = null;
            const obs = new MutationObserver(() => {
                if (timerDeb) clearTimeout(timerDeb);
                timerDeb = setTimeout(() => {
                    try { this.sincronizarVariaveisVinculadasDom('mutation', null, contextoId ? { __contextoExecId: contextoId } : {}); } catch (_) { }
                }, 60);
            });
            try {
                obs.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
            } catch (_) { }
            this._desligarObsVinculosDom = () => {
                if (timerDeb) clearTimeout(timerDeb);
                try { obs.disconnect(); } catch (_) { }
            };
            return this._desligarObsVinculosDom;
        }

        validarContextoJg(ctx) {
            const erros = [];
            const avisos = [];
            if (!ctx || typeof ctx !== 'object') return { ok: false, erros: ['Contexto invalido.'], avisos };
            const objs = ctx.repositorioObjetos || ctx.objetos || {};
            const varsDecl = new Set(Object.keys((ctx.estadoInicial && ctx.estadoInicial.variaveis) || ctx.variaveis || {}));
            (ctx.variaveisVinculadasDom || []).forEach((v) => {
                if (v && v.variavel) varsDecl.add(String(v.variavel).replace(/^this\./, ''));
                if (v && v.objeto && v.objeto !== '__page__' && !objs[v.objeto]) {
                    erros.push(`Vinculo DOM "this.${v.variavel}" aponta para objeto inexistente "@${v.objeto}".`);
                }
            });
            Object.keys(ctx.matrizes || {}).forEach((m) => varsDecl.add(m));
            Object.keys(objs).forEach((idObj) => {
                const o = objs[idObj];
                const sels = Array.isArray(o && o.seletores) ? o.seletores : (o && o.seletor ? [{ expressao: o.seletor }] : []);
                if (sels.length === 0) avisos.push(`Objeto "@${idObj}" sem seletores definidos.`);
            });
            return { ok: erros.length === 0, erros, avisos };
        }

        avaliarExpressaoFx(expressao, variaveisLocais = {}) {
            const expr = String(expressao || '').trim();
            if (!expr) return '';
            this.sincronizarVariaveisVinculadasDom('avaliacao', null, variaveisLocais);
            const AvJsTs = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
            const Resil = this._obterResiliencia();

            const resolverVarUnificadoCI = (nome) => {
                if (variaveisLocais) {
                    const vEx = this._obterPropCI(variaveisLocais, nome, undefined);
                    if (vEx !== undefined) return vEx;
                }
                const nmL = String(nome || '').trim().replace(/^\$|^this\./i, '');
                const nmLow = nmL.toLowerCase();
                if (nmLow === 'fsm' && this.fsm) return this.fsm;
                if (nmLow === 'fn' && this.paradigmas) return this.paradigmas.fn;
                if (nmLow === 'signal' && this.paradigmas) return this.paradigmas.signals;
                if (nmLow === 'page.title') return this.seletores ? this.seletores.obterTituloPagina() : (typeof document !== 'undefined' ? String(document.title || '') : '');
                if (nmLow === 'page.url') return (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                if (variaveisLocais) {
                    const vL2 = this._obterPropCI(variaveisLocais, nmL, undefined);
                    if (vL2 !== undefined) return vL2;
                }
                const valQual = this._resolverExpressaoObjetoQualificado(nmL, variaveisLocais);
                if (valQual !== undefined) return valQual;
                return this.obterVariavel(nmL, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
            };

            const chamarAvJsTs = () => AvJsTs.avaliarExpressao(expr, {
                resolverVar: resolverVarUnificadoCI,
                locais: variaveisLocais,
                contextoThis: this.variaveis,
                chamarFuncao: (fnUp, fnArgs) => {
                    if (fnUp === 'ISBLANK' || fnUp === 'ISBLANKORERROR' || fnUp === 'ISEMPTY') return fnArgs[0] === undefined || fnArgs[0] === null || String(fnArgs[0]).trim() === '';
                    if (fnUp === 'COALESCE') { for (let i = 0; i < fnArgs.length; i++) if (fnArgs[i] !== undefined && fnArgs[i] !== null && fnArgs[i] !== '') return fnArgs[i]; return ''; }
                    if (fnUp === 'CONCAT' || fnUp === 'CONCATENAR' || fnUp === 'STR.CONCAT') {
                        const flt = (a) => a.reduce((acc, it) => acc + (Array.isArray(it) ? flt(it) : (it === undefined || it === null ? '' : String(it))), '');
                        return flt(fnArgs);
                    }
                    if (fnUp === 'STR.REMOVE' || fnUp === 'STR.SUBTRACT' || fnUp === 'REMOVERTEXTO' || fnUp === 'REMOVER') {
                        let bs = String(fnArgs[0] ?? '');
                        for (let i = 1; i < fnArgs.length; i++) { const rm = String(fnArgs[i] ?? ''); if (rm) bs = bs.split(rm).join(''); }
                        return bs;
                    }
                    if (fnUp.startsWith('STR.')) {
                        const opS = fnUp.slice(4), s0 = String(fnArgs[0] ?? '');
                        if (opS === 'TRIM') return s0.trim();
                        if (opS === 'SPLIT') return s0.split(String(fnArgs[1] ?? ','));
                        if (opS === 'JOIN') return Array.isArray(fnArgs[0]) ? fnArgs[0].join(String(fnArgs[1] ?? ',')) : s0;
                        if (opS === 'REPLACE') return s0.split(String(fnArgs[1] ?? '')).join(String(fnArgs[2] ?? ''));
                        if (opS === 'LEFT') return s0.slice(0, Math.max(0, Number(fnArgs[1]) || 0));
                        if (opS === 'RIGHT') { const nR = Math.max(0, Number(fnArgs[1]) || 0); return nR > 0 ? s0.slice(-nR) : ''; }
                        if (opS === 'SLICE') return fnArgs[2] !== undefined ? s0.slice(Number(fnArgs[1]) || 0, Number(fnArgs[2])) : s0.slice(Number(fnArgs[1]) || 0);
                        if (opS === 'INDEXOF') return s0.indexOf(String(fnArgs[1] ?? ''));
                        if (opS === 'STARTSWITH') return s0.toLowerCase().startsWith(String(fnArgs[1] ?? '').toLowerCase());
                        if (opS === 'ENDSWITH') return s0.toLowerCase().endsWith(String(fnArgs[1] ?? '').toLowerCase());
                        if (opS === 'LOWER') return s0.toLowerCase();
                        if (opS === 'UPPER') return s0.toUpperCase();
                    }
                    if (fnUp.startsWith('MATH.')) {
                        const opM = fnUp.slice(5);
                        if (opM === 'MAX') return fnArgs.length > 0 ? Math.max(...fnArgs.map((x) => Number(x) || 0)) : 0;
                        if (opM === 'MIN') return fnArgs.length > 0 ? Math.min(...fnArgs.map((x) => Number(x) || 0)) : 0;
                        if (opM === 'MOD') { const dM = Number(fnArgs[1]) || 1; return (Number(fnArgs[0]) || 0) % dM; }
                        if (opM === 'INT') return Math.trunc(Number(fnArgs[0]) || 0);
                        if (opM === 'ABS') return Math.abs(Number(fnArgs[0]) || 0);
                        if (opM === 'ROUND') return Math.round(Number(fnArgs[0]) || 0);
                    }
                    if (this._parserMd && typeof this._parserMd._executarFuncaoFx === 'function') {
                        const rFx = this._parserMd._executarFuncaoFx(fnUp, fnArgs);
                        if (rFx !== undefined) return rFx;
                    }
                    return undefined;
                }
            });

            /* ADR-019: Failback prioritário de expressão: P1 JS/TS (quando avançada) -> P2 Declarativo -> P3 JS/TS fallback -> P4 Lookup direto CI */
            if (AvJsTs && typeof AvJsTs.requerAvaliadorAvancado === 'function' && AvJsTs.requerAvaliadorAvancado(expr)) {
                const rCadeia = Resil
                    ? Resil.executarCadeiaSincrona('avaliarExpressao', [
                        { nome: 'P1_AvaliadorJsTs', prioridade: 1, fn: chamarAvJsTs },
                        { nome: 'P2_LookupDiretoCI', prioridade: 2, fn: () => resolverVarUnificadoCI(expr) }
                    ], { aceitar: (v) => v !== undefined })
                    : { ok: false };
                if (rCadeia.ok) return rCadeia.valor;
            }
            if (this._parserMd && typeof this._parserMd.avaliarExpressaoDeclarativa === 'function') {
                return this._parserMd.avaliarExpressaoDeclarativa(
                    expr,
                    (nome) => {
                        /* ADR-047: Normaliza sigilo canônico $Var / this. / local. e resolve case-insensitive em variaveisLocais primeiro */
                        const nmL = String(nome || '').trim().replace(/^(?:\$|this\.|local\.)/i, '');
                        if (!nmL) return undefined;
                        if (nmL.toLowerCase() === 'page.title') return this.seletores ? this.seletores.obterTituloPagina() : (typeof document !== 'undefined' ? String(document.title || '') : '');
                        if (nmL.toLowerCase() === 'page.url') return (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                        if (variaveisLocais) {
                            const vLocCi = this._obterPropCI(variaveisLocais, nmL, undefined);
                            if (vLocCi !== undefined) return vLocCi;
                        }
                        const valQual = this._resolverExpressaoObjetoQualificado(nmL, variaveisLocais);
                        if (valQual !== undefined) return valQual;
                        return this.obterVariavel(nmL, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                    },
                    (fnUpper, fnArgs) => {
                        if (fnUpper === 'ISBLANK' || fnUpper === 'ISBLANKORERROR') {
                            const v0 = fnArgs[0];
                            return v0 === undefined || v0 === null || String(v0).trim() === '';
                        }
                        if (fnUpper === 'COALESCE') {
                            for (let ci = 0; ci < fnArgs.length; ci++) {
                                if (fnArgs[ci] !== undefined && fnArgs[ci] !== null && String(fnArgs[ci]) !== '') return fnArgs[ci];
                            }
                            return '';
                        }
                        if (fnUpper === 'TONUMBER') {
                            const sRaw = String(fnArgs[0] ?? '').trim();
                            if (!sRaw) return 0;
                            let sN = sRaw.replace(/\s+/g, '');
                            if (sN.includes(',') && sN.includes('.')) sN = sN.replace(/\./g, '').replace(',', '.');
                            else if (sN.includes(',')) sN = sN.replace(',', '.');
                            const nRes = Number(sN);
                            return Number.isFinite(nRes) ? nRes : 0;
                        }
                        if (fnUpper === 'REGEXESCAPE') return String(fnArgs[0] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        if (fnUpper === 'PAGE.TITLE') return this.seletores ? this.seletores.obterTituloPagina() : (typeof document !== 'undefined' ? String(document.title || '') : '');
                        if (fnUpper === 'PAGE.CONTAINSTEXT' || fnUpper === 'WEB.CONTAINS') {
                            let txtP = '';
                            if (fnArgs[1] && this.seletores) {
                                const idAlvoObj = String(fnArgs[1]).trim().replace(/^obj\./i, '');
                                const elsP = this.seletores.localizarTodosElementos(idAlvoObj, variaveisLocais);
                                txtP = elsP.map((e) => String(e.innerText || e.textContent || '')).join('\n');
                            } else {
                                const docP = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                                txtP = (docP && docP.body) ? String(docP.body.innerText || docP.body.textContent || '') : '';
                            }
                            const alvoP = String(fnArgs[0] || '').trim();
                            if (!alvoP) return false;
                            const mR = alvoP.match(/^\/(.+)\/([a-z]*)$/i);
                            if (mR) { try { return new RegExp(mR[1], mR[2] || 'i').test(txtP); } catch (_) { return false; } }
                            return txtP.toLowerCase().includes(alvoP.toLowerCase());
                        }
                        if (fnUpper === 'WEB.NOTEXISTS') return this.seletores ? !this.seletores.contemElemento(fnArgs[0], variaveisLocais) : true;
                        if (fnUpper === 'RUNTIME.ISRUNNING') {
                            const nmRun = String(fnArgs[0] || '').trim().toLowerCase();
                            return this._pilhaFluxosExecucao.some((f) => f && (String(f.id || '').toLowerCase() === nmRun || String(f.rotulo || '').toLowerCase() === nmRun));
                        }
                        if (fnUpper === 'TAB.ISALIVE') return Boolean(fnArgs[0]);
                        if (fnUpper === 'TAB.TITLE') return this.seletores ? this.seletores.obterTituloPagina() : (typeof document !== 'undefined' ? String(document.title || '') : '');
                        if (fnUpper === 'HOST.HASCAPABILITY') return false;
                        if (fnUpper.startsWith('STR.')) {
                            const opS = fnUpper.slice(4);
                            const s0 = String(fnArgs[0] !== undefined && fnArgs[0] !== null ? fnArgs[0] : '');
                            if (opS === 'TRIM') return s0.trim();
                            if (opS === 'SPLIT') return s0.split(String(fnArgs[1] ?? ','));
                            if (opS === 'JOIN') return Array.isArray(fnArgs[0]) ? fnArgs[0].join(String(fnArgs[1] ?? ',')) : s0;
                            if (opS === 'REPLACE') return s0.split(String(fnArgs[1] ?? '')).join(String(fnArgs[2] ?? ''));
                            if (opS === 'LEFT') return s0.slice(0, Math.max(0, Number(fnArgs[1]) || 0));
                            if (opS === 'RIGHT') { const nR = Math.max(0, Number(fnArgs[1]) || 0); return nR > 0 ? s0.slice(-nR) : ''; }
                            if (opS === 'SLICE') return fnArgs[2] !== undefined ? s0.slice(Number(fnArgs[1]) || 0, Number(fnArgs[2])) : s0.slice(Number(fnArgs[1]) || 0);
                            if (opS === 'INDEXOF') return s0.indexOf(String(fnArgs[1] ?? ''));
                            if (opS === 'STARTSWITH') return s0.toLowerCase().startsWith(String(fnArgs[1] ?? '').toLowerCase());
                            if (opS === 'ENDSWITH') return s0.toLowerCase().endsWith(String(fnArgs[1] ?? '').toLowerCase());
                            if (opS === 'LOWER') return s0.toLowerCase();
                            if (opS === 'UPPER') return s0.toUpperCase();
                            if (opS === 'REGEXESCAPE') return s0.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        }
                        if (fnUpper.startsWith('MATH.')) {
                            const opM = fnUpper.slice(5);
                            if (opM === 'INT') return Math.trunc(Number(fnArgs[0]) || 0);
                            if (opM === 'MAX') return fnArgs.length > 0 ? Math.max(...fnArgs.map((x) => Number(x) || 0)) : 0;
                            if (opM === 'MIN') return fnArgs.length > 0 ? Math.min(...fnArgs.map((x) => Number(x) || 0)) : 0;
                            if (opM === 'MOD') { const dM = Number(fnArgs[1]) || 1; return (Number(fnArgs[0]) || 0) % dM; }
                            if (opM === 'ABS') return Math.abs(Number(fnArgs[0]) || 0);
                            if (opM === 'ROUND') return Math.round(Number(fnArgs[0]) || 0);
                        }
                        if (fnUpper.startsWith('DATE.')) {
                            const opD = fnUpper.slice(5);
                            if (opD === 'TODAY') { const hj = new Date(); return new Date(hj.getFullYear(), hj.getMonth(), hj.getDate()).getTime(); }
                            if (opD === 'PARSE') {
                                const mD = String(fnArgs[0] || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
                                return mD ? new Date(Number(mD[3]), Number(mD[2]) - 1, Number(mD[1])).getTime() : NaN;
                            }
                            if (opD === 'DIFF') {
                                const aD = Number(fnArgs[0]);
                                const bD = Number(fnArgs[1]);
                                if (!Number.isFinite(aD) || !Number.isFinite(bD)) return NaN;
                                const uD = String(fnArgs[2] || 'days').toLowerCase();
                                const divD = (uD === 'ms') ? 1 : (uD === 's' || uD === 'sec' || uD === 'seconds') ? 1000 : (uD === 'm' || uD === 'min' || uD === 'minutes') ? 60000 : (uD === 'h' || uD === 'hour' || uD === 'hours') ? 3600000 : 86400000;
                                return Math.floor((bD - aD) / divD);
                            }
                            if (opD === 'COMPARE') return (Number(fnArgs[0]) || 0) - (Number(fnArgs[1]) || 0);
                        }
                        if (fnUpper.startsWith('BROWSER.')) {
                            const sub = fnUpper.slice(8);
                            const docB = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                            const winB = (docB && docB.defaultView) || (typeof window !== 'undefined' ? window : null);
                            if (sub === 'URL') return (winB && winB.location) ? String(winB.location.href || '') : '';
                            if (sub === 'DOMAIN') return (winB && winB.location) ? String(winB.location.hostname || '') : '';
                            if (sub === 'TITLE') return this.seletores ? this.seletores.obterTituloPagina() : String((docB && docB.title) || '');
                            if (sub === 'STORAGEGET') { try { return (winB && winB.localStorage) ? (winB.localStorage.getItem(String(fnArgs[0] || '')) || '') : ''; } catch (_) { return ''; } }
                            if (sub === 'COOKIEGET') { try { const m = String((docB && docB.cookie) || '').match(new RegExp('(?:^|;\\s*)' + String(fnArgs[0] || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (_) { return ''; } }
                            return undefined;
                        }
                        if (!fnUpper.startsWith('WEB.')) return undefined;
                        if (!this.seletores) return null;
                        const alvo = fnArgs[0];
                        if (fnUpper === 'WEB.EXISTS') return Boolean(this.seletores.contemElemento(alvo, variaveisLocais));
                        if (fnUpper === 'WEB.TEXT') return String(this.seletores.obterDetalheElemento(alvo, 'Text', variaveisLocais) ?? '');
                        if (fnUpper === 'WEB.READ') return String(this.seletores.obterDetalheElemento(alvo, fnArgs[1] || 'Own Text', variaveisLocais) ?? '');
                        if (fnUpper === 'WEB.NUMBER') { const n = this.seletores.obterDetalheElemento(alvo, 'number', variaveisLocais); return n !== null ? Number(n) : 0; }
                        if (fnUpper === 'WEB.HASNUMBER') return this.seletores.obterDetalheElemento(alvo, 'hasnumber', variaveisLocais) === 'true';
                        if (fnUpper === 'WEB.COUNT') return Number(this.seletores.obterDetalheElemento(alvo, 'count', variaveisLocais)) || 0;
                        if (fnUpper === 'WEB.TITLE') return this.seletores.obterTituloPagina();
                        return undefined;
                    }
                );
            }
            return this.interpolarTexto(expr, variaveisLocais);
        }

        _verificarExistenciaSubtelaLocal(alvoJanela) {
            const q = String(alvoJanela || '').trim().replace(/^#_?/, '').toLowerCase();
            if (!q) return false;
            const urlAtual = (typeof location !== 'undefined' && location.href) ? String(location.href).toLowerCase() : '';
            const titAtual = (typeof document !== 'undefined' && document.title) ? String(document.title).toLowerCase() : '';
            if (urlAtual.includes(q) || titAtual.includes(q)) return true;
            const ctxs = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            for (let i = 0; i < ctxs.length; i++) {
                const c = ctxs[i];
                const subs = (c && Array.isArray(c.subtelas)) ? c.subtelas : [];
                const st = subs.find((x) => x && (String(x.id || '').toLowerCase() === q || String(x.nome || '').toLowerCase() === q));
                if (st) {
                    const rts = Array.isArray(st.rotas) ? st.rotas : [];
                    if (rts.length > 0 && this.urlCorrespondePadroes(urlAtual, rts, c.id)) return true;
                }
            }
            return false;
        }

        async _verificarExistenciaJanelaOuAba(alvoJanela, variaveisLocais = {}) {
            const q = this.interpolarTexto(String(alvoJanela || ''), variaveisLocais).trim().replace(/^#_?/, '');
            if (!q) return false;
            if (this._verificarExistenciaSubtelaLocal(q)) return true;
            if (typeof this.ponteAbas === 'function') {
                const r = await this.ponteAbas('AUTOMATE_VERIFICAR_EXISTENCIA_GUIA', { padraoUrl: q }).catch(() => null);
                if (r && r.existe) return true;
            }
            return false;
        }

        _resolverExpressaoObjetoQualificado(exprBruta, variaveisLocais = {}) {
            if (typeof exprBruta !== 'string') return undefined;
            const s = exprBruta.trim();
            if (!s) return undefined;
            /* ADR-021: Suporte nativo a #Janela / #Janela.exists e @Objeto / @Objeto.prop */
            if (s.startsWith('#')) {
                const mJan = s.match(/^#([A-Za-z0-9_$-]+)(?:\.(exists|existe))?$/i);
                if (mJan) return this._verificarExistenciaSubtelaLocal(mJan[1]);
            }
            if (s.startsWith('@') && this.seletores) {
                const mAt = s.match(/^@([A-Za-z0-9_$-]+(?:\[[^\]]+\])?)(?:\.([A-Za-z0-9_-]+))?$/i);
                if (mAt) {
                    const propAt = mAt[2] || 'exists';
                    if (propAt.toLowerCase() === 'exists' || propAt.toLowerCase() === 'existe') {
                        return Boolean(this.seletores.contemElemento(mAt[1], variaveisLocais));
                    }
                    return this._extrairValorTipadoDom(mAt[1], propAt, '', variaveisLocais);
                }
            }
            if (!s.includes('.')) return undefined;
            /* ADR-023: Caminho Hierárquico Pontuado Multi-Nível `abc.x.y` (Página/Contexto, Janela #, Objeto @, Variável $) */
            const segs = s.split('.').map((p) => p.trim()).filter(Boolean);
            if (segs.length < 2) return undefined;
            const bloqueadas = new Set(['__proto__', 'constructor', 'prototype']);

            /* 1) Primeiro segmento é outro Contexto/Página cadastrado (ex.: PortalB.$v_X, PortalB.v_X, PortalB.#Win.exists, PortalB.#Win.@Obj.Text) */
            const ctxsTodos = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const seg0Limpo = segs[0].replace(/^(?:@@_?|##_?|\$\$_?|[#@$%&]_?)/, '').toLowerCase();
            const ctxAlvoMatch = ctxsTodos.find((c) => c && (String(c.id || '').toLowerCase() === seg0Limpo || String(c.nome || '').toLowerCase() === seg0Limpo));
            if (ctxAlvoMatch) {
                const resto = segs.slice(1);
                if (resto.length === 1) {
                    const chR = resto[0].replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    if (resto[0].startsWith('#')) return this._verificarExistenciaSubtelaLocal(resto[0].replace(/^#_?/, ''));
                    if (resto[0].startsWith('@') && this.seletores) return Boolean(this.seletores.contemElemento(resto[0].replace(/^@_?/, ''), variaveisLocais));
                    const vOutro = this.obterVariavel(chR, undefined, ctxAlvoMatch.id);
                    if (vOutro !== undefined) return vOutro;
                } else {
                    const ultR = resto[resto.length - 1];
                    const penR = resto[resto.length - 2].replace(/^@_?/, '');
                    if (resto[resto.length - 2].startsWith('#') && /^(?:exists|existe)$/i.test(ultR)) {
                        return this._verificarExistenciaSubtelaLocal(resto[resto.length - 2].replace(/^#_?/, ''));
                    }
                    if (this.seletores && this.seletores.obterDefinicaoObjeto(penR)) {
                        if (/^(?:exists|existe)$/i.test(ultR)) return Boolean(this.seletores.contemElemento(penR, variaveisLocais));
                        return this._extrairValorTipadoDom(penR, ultR, '', variaveisLocais);
                    }
                }
            }

            /* 2) Caminho terminando em Objeto DOM (qualquer nome cadastrado no repositório ou @Obj) com ou sem #Janela antes */
            if (this.seletores) {
                const ult = segs[segs.length - 1];
                const pen = segs[segs.length - 2];
                const penLimpo = pen.replace(/^@_?/, '');
                if (pen.startsWith('@') || this.seletores.obterDefinicaoObjeto(penLimpo.replace(/\[[^\]]+\]$/, ''))) {
                    if (/^(?:exists|existe)$/i.test(ult)) return Boolean(this.seletores.contemElemento(penLimpo, variaveisLocais));
                    return this._extrairValorTipadoDom(penLimpo, ult, '', variaveisLocais);
                }
                const ultLimpo = ult.replace(/^@_?/, '');
                if (ult.startsWith('@') || this.seletores.obterDefinicaoObjeto(ultLimpo.replace(/\[[^\]]+\]$/, ''))) {
                    return Boolean(this.seletores.contemElemento(ultLimpo, variaveisLocais));
                }
            }

            /* 3) Navegação por propriedade em Variável/Record/Lista multi-nível ($a.b.c ou a.b.c) */
            const raizVar = segs[0].replace(/^(?:\$\$_?|\$_?|&_)/, '');
            let atual = (variaveisLocais ? this._obterPropCI(variaveisLocais, raizVar, undefined) : undefined);
            if (atual === undefined) atual = this.obterVariavel(raizVar, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
            if (atual !== undefined && atual !== null) {
                if (typeof atual === 'string' && this.seletores && /^@?(?:(?:Win(?:_[A-Za-z0-9$-]+)?)\.)*[A-Za-z_][A-Za-z0-9_$-]+/i.test(atual.trim()) && segs.length === 2) {
                    const refL = atual.trim().replace(/^@_?/, '').replace(/^(?:Win(?:_[A-Za-z0-9$-]+)?\.)+/i, '');
                    if (this.seletores.obterDefinicaoObjeto(refL.replace(/\[[^\]]+\]$/, ''))) {
                        return this._extrairValorTipadoDom(refL, segs[1], '', variaveisLocais);
                    }
                }
                if (typeof atual === 'object') {
                    let cur = atual;
                    for (let k = 1; k < segs.length; k++) {
                        const propK = segs[k];
                        if (cur === null || cur === undefined || bloqueadas.has(propK.toLowerCase())) return undefined;
                        cur = this._obterPropCI(cur, propK, undefined);
                    }
                    return cur;
                }
            }
            return undefined;
        }

        _avaliarVerdadeiroComRefObjeto(val) {
            if (typeof val === 'string' && this.seletores && (/^@_?[A-Za-z_][A-Za-z0-9_$-]*(?:\[[^\]]+\])?$/i.test(val.trim()) || /^(?:Win(?:_[A-Za-z0-9$-]+)?\.)*Obj_[A-Za-z0-9$-]+(?:\[[^\]]+\])?$/i.test(val.trim()))) {
                const refLimpa = val.trim().replace(/^@_?/, '').replace(/^(?:Win(?:_[A-Za-z0-9$-]+)?\.)+/i, '');
                if (this.seletores.obterDefinicaoObjeto(refLimpa.replace(/\[[^\]]+\]$/, ''))) return Boolean(this.seletores.contemElemento(refLimpa));
            }
            return Boolean(val);
        }

        /**
         * ADR-021: Avaliador assíncrono de expressões com funções e condições encadeadas:
         * Suporta `A = funcaoX()`, `A = X = Y`, `A = Z() = H()`, `$A = Z() === H()`,
         * `$A = tab.exists("url") && @Obj.exists`, `if (Z() === H())`, etc.
         */
        async avaliarExpressaoAssincrona(expressao, variaveisLocais = {}) {
            let expr = String(expressao || '').trim();
            if (!expr) return '';
            const locaisTmp = Object.assign({}, variaveisLocais || {});
            let seqFn = 0;

            /* Localiza e executa chamadas de sub-rotinas ou funções assíncronas (tab.exists, window.exists, web.exists, web.read) */
            const rxCall = /(?:this\.)?([@#$%]?[A-Za-z_][A-Za-z0-9_.@#$%\[\]-]*)\s*\(([^()]*)\)/g;
            let iter = 0;
            while (iter < 12) {
                iter++;
                rxCall.lastIndex = 0;
                let encontrouAsync = false;
                const matches = [];
                let m;
                while ((m = rxCall.exec(expr)) !== null) {
                    matches.push({ full: m[0], fn: m[1], argsStr: m[2], idx: m.index });
                }
                if (matches.length === 0) break;

                for (let mi = matches.length - 1; mi >= 0; mi--) {
                    const it = matches[mi];
                    const fnLow = String(it.fn || '').toLowerCase();
                    let resolvido = false;
                    let valAsync;

                    const parseArgsSimples = (s) => {
                        if (!s || !s.trim()) return [];
                        return s.split(',').map((a) => {
                            const t = a.trim();
                            if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
                            if (t.startsWith('@') || t.startsWith('#')) return t;
                            const av = this.avaliarExpressaoFx(t, locaisTmp);
                            return av !== undefined && av !== '' ? av : t;
                        });
                    };

                    if (fnLow === 'tab.read') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = await this.executarPassoDeclarativo({
                            acao: 'TAB_READ',
                            padraoUrl: a[0] || '',
                            objetoVerificar: String(a[1] || '').replace(/^@_?/, '').replace(/^obj\./i, ''),
                            regexExtrair: a[2] || '',
                            aguardarCargaMs: Number(a[3] || 0) || 0
                        }, locaisTmp);
                        resolvido = true;
                    } else if (fnLow === 'web.inframe') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = await this.executarPassoDeclarativo({
                            acao: 'WEB_IN_FRAME',
                            iframe: a[0] || '',
                            seletor: a[1] || '',
                            acaoFrame: a[2] || 'query',
                            valor: a[3] ?? ''
                        }, locaisTmp);
                        resolvido = true;
                    } else if (fnLow === 'tab.exists') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = await this._verificarExistenciaJanelaOuAba(a[0] || '', locaisTmp);
                        resolvido = true;
                    } else if (fnLow === 'window.exists' || fnLow === 'subscreen.exists' || fnLow === 'subtela.exists') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = await this._verificarExistenciaJanelaOuAba(a[0] || '', locaisTmp);
                        resolvido = true;
                    } else if (fnLow === 'web.exists' || fnLow === 'existe') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = Boolean(this.seletores && this.seletores.contemElemento(String(a[0] || '').replace(/^@_?/, '').replace(/^obj\./i, ''), locaisTmp));
                        resolvido = true;
                    } else if (fnLow === 'web.notexists' || fnLow === 'naoexiste') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = !Boolean(this.seletores && this.seletores.contemElemento(String(a[0] || '').replace(/^@_?/, '').replace(/^obj\./i, ''), locaisTmp));
                        resolvido = true;
                    } else if (fnLow === 'web.read' || fnLow === 'web.text') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = this.seletores ? (this.seletores.obterDetalheElemento(String(a[0] || '').replace(/^@_?/, '').replace(/^obj\./i, ''), a[1] || (fnLow === 'web.text' ? 'Text' : 'Own Text'), locaisTmp) || '') : '';
                        resolvido = true;
                    } else if (fnLow === 'web.contains') {
                        const rawArgsC = it.argsStr;
                        const mTgtC = rawArgsC.match(/target\s*=\s*([^,)]+)/i);
                        const partesC = rawArgsC.split(',').map((s) => s.trim()).filter((s) => !/^target\s*=/i.test(s));
                        const txtBuscaC = parseArgsSimples(partesC[0] || '')[0] || '';
                        const objRefC = mTgtC ? mTgtC[1].trim().replace(/^["']|["']$/g, '').replace(/^@_?|^obj\./i, '') : (partesC[1] ? String(parseArgsSimples(partesC[1])[0] || '').replace(/^@_?|^obj\./i, '') : '');
                        valAsync = Boolean(await this.executarPassoDeclarativo({ acao: 'IF_WEB_CONTAINS', texto: String(txtBuscaC), objeto: objRefC }, locaisTmp));
                        resolvido = true;
                    } else if (fnLow === 'web.click') {
                        const a = parseArgsSimples(it.argsStr);
                        valAsync = Boolean(this.seletores && this.seletores.clicarElemento(String(a[0] || '').replace(/^@_?|^obj\./i, ''), locaisTmp));
                        resolvido = true;
                    } else if (!fnLow.includes('.')) {
                        const subDecl = this._buscarSubfluxoCustomizadoBd(it.fn, this.contextoAtivoId) || this._buscarSubfluxoCustomizadoBd(it.fn, '');
                        if (subDecl) {
                            const a = parseArgsSimples(it.argsStr);
                            valAsync = await this.executarSubfluxoPorNome(it.fn, a.length > 0 ? { __argsPosicionais: a } : {});
                            resolvido = true;
                        }
                    } else if (it.fn.includes('.') && !/^(?:str|math|date|regex|json|array|object|number|string|boolean)\./i.test(it.fn)) {
                        const segsAs = it.fn.split('.').map((x) => x.trim()).filter(Boolean);
                        const penAs = segsAs[segsAs.length - 2] || '';
                        const ultAs = (segsAs[segsAs.length - 1] || '').toLowerCase();
                        if (penAs.startsWith('@') || penAs.startsWith('#') || this._buscarSubfluxoCustomizadoBd(segsAs[segsAs.length - 1], '')) {
                            const a = parseArgsSimples(it.argsStr);
                            valAsync = await this.executarPassoDeclarativo({ acao: 'CALL_PATH', caminho: it.fn, segmentos: segsAs, argumentos: a.length > 0 ? { __argsPosicionais: a } : {} }, locaisTmp);
                            resolvido = true;
                        }
                        void ultAs;
                    }

                    if (resolvido) {
                        const tmpKey = `__expr_res_${++seqFn}`;
                        locaisTmp[tmpKey] = valAsync;
                        expr = expr.slice(0, it.idx) + tmpKey + expr.slice(it.idx + it.full.length);
                        encontrouAsync = true;
                    }
                }
                if (!encontrouAsync) break;
            }
            return this.avaliarExpressaoFx(expr, locaisTmp);
        }

        async avaliarCondicaoAssincrona(condicao, variaveisLocais = {}) {
            if (!condicao) return false;
            if (typeof condicao === 'string') return this._avaliarVerdadeiroComRefObjeto(await this.avaliarExpressaoAssincrona(condicao, variaveisLocais));
            if (typeof condicao === 'object' && condicao.fx) return this._avaliarVerdadeiroComRefObjeto(await this.avaliarExpressaoAssincrona(condicao.fx, variaveisLocais));
            return this.avaliarCondicaoDeclarativa(condicao, variaveisLocais);
        }

        avaliarCondicaoDeclarativa(condicao, variaveisLocais = {}) {
            if (!condicao) return false;
            if (typeof condicao === 'string') return this._avaliarVerdadeiroComRefObjeto(this.avaliarExpressaoFx(condicao, variaveisLocais));
            if (typeof condicao !== 'object') return false;
            if (condicao.fx) return this._avaliarVerdadeiroComRefObjeto(this.avaliarExpressaoFx(condicao.fx, variaveisLocais));
            const op = String(condicao.operador || 'igual').toLowerCase();
            if ((op === 'and' || op === 'or') && Array.isArray(condicao.regras)) {
                return op === 'and' ? condicao.regras.every((r) => this.avaliarCondicaoDeclarativa(r, variaveisLocais)) : condicao.regras.some((r) => this.avaliarCondicaoDeclarativa(r, variaveisLocais));
            }

            if (op === 'existeelemento' || op === 'contains_element') {
                return Boolean(this.seletores && this.seletores.contemElemento(condicao.objeto, variaveisLocais));
            }
            if (op === 'naoexisteelemento' || op === 'not_contains_element') {
                return Boolean(!this.seletores || !this.seletores.contemElemento(condicao.objeto, variaveisLocais));
            }
            if (op === 'paginacontemtexto' || op === 'paginanaocontemtexto') {
                const doc = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                const corpo = String((doc && doc.body && doc.body.textContent) || '');
                const alvo = this.interpolarTexto(String(condicao.texto || condicao.direita || ''), variaveisLocais);
                let encontrou = false;
                if (condicao.regex) {
                    try { encontrou = new RegExp(alvo, 'i').test(corpo); } catch (_) { encontrou = false; }
                } else {
                    encontrou = corpo.toLowerCase().includes(alvo.toLowerCase());
                }
                return op === 'paginacontemtexto' ? encontrou : !encontrou;
            }

            const ladoEsqBruto = condicao.esquerdo !== undefined ? condicao.esquerdo : condicao.esquerda;
            const ladoDirBruto = condicao.direito !== undefined ? condicao.direito : condicao.direita;
            const resolverVarCond = (nomeVar) => {
                if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, nomeVar)) {
                    return variaveisLocais[nomeVar];
                }
                return this.obterVariavel(nomeVar);
            };
            const esq = condicao.variavel
                ? resolverVarCond(condicao.variavel)
                : this.interpolarTexto(String(ladoEsqBruto || ''), variaveisLocais);
            const dir = condicao.direitaVariavel
                ? resolverVarCond(condicao.direitaVariavel)
                : ((typeof ladoDirBruto === 'string')
                    ? this.interpolarTexto(ladoDirBruto, variaveisLocais)
                    : ladoDirBruto);

            if (op === 'truthy' || op === 'nao_vazio') return Boolean(esq && String(esq).trim() !== '');
            if (op === 'falsy' || op === 'vazio') return !esq || String(esq).trim() === '';
            if (op === 'igual' || op === '==') return String(esq ?? '') === String(dir ?? '');
            if (op === 'diferente' || op === '!=') return String(esq ?? '') !== String(dir ?? '');
            if (op === 'contem') return String(esq || '').toLowerCase().includes(String(dir || '').toLowerCase());
            if (op === 'comecacom' || op === 'startswith') return String(esq || '').toLowerCase().startsWith(String(dir || '').toLowerCase());
            if (op === 'terminacom' || op === 'endswith') return String(esq || '').toLowerCase().endsWith(String(dir || '').toLowerCase());
            if (op === 'regex') { try { return new RegExp(String(dir || ''), 'i').test(String(esq || '')); } catch (_) { return false; } }
            if (op === 'maior' || op === '>') return Number(esq) > Number(dir);
            if (op === 'menor' || op === '<') return Number(esq) < Number(dir);
            if (op === 'maiorigual' || op === '>=') return Number(esq) >= Number(dir);
            if (op === 'menorigual' || op === '<=') return Number(esq) <= Number(dir);
            return false;
        }

        /**
         * Executa um unico passo declarativo JSON (primitiva do Pseudo-Editor).
         * Tipos suportados:
         * - `SET_VAR`, `GET_ELEMENT_DETAIL`, `CLICK`, `POPULATE_TEXT`, `WAIT_ELEMENT`,
         *   `WAIT_NOT_ELEMENT`, `WAIT_MS`, `IF_CONDITION`, `LOOP_FOREACH`, `LOOP_WHILE`,
         *   `REGEX_PARSE`, `REGEX_REPLACE`, `CALL_SUBFLOW`.
         * @param {Object} passo
         * @param {Object} [variaveisLocais]
         * @returns {Promise<any>}
         */
        async _cederThreadCooperativo() {
            const agora = Date.now();
            if (agora - this._ultimoYieldTs >= 14) {
                this._ultimoYieldTs = agora;
                await new Promise((r) => setTimeout(r, 0));
            }
        }

        async _comTimeoutSeguranca(promessa, timeoutMs = 25000, rotulo = 'PASSO') {
            const limite = Math.max(250, Number(timeoutMs) || 25000);
            let timer = null;
            try {
                return await Promise.race([
                    promessa,
                    new Promise((_, rej) => {
                        timer = setTimeout(() => rej(new Error(`Tempo limite esgotado (${limite}ms) em ${rotulo}`)), limite);
                    })
                ]);
            } finally {
                if (timer) clearTimeout(timer);
            }
        }

        async _executarSequenciaPassosComLabels(passos, variaveisLocais = {}, aoAtualizarIndice = null) {
            if (!Array.isArray(passos) || passos.length === 0) return null;
            const mapaLabels = new Map();
            for (let k = 0; k < passos.length; k++) {
                const pk = passos[k];
                if (pk && String(pk.acao || '').toUpperCase() === 'LABEL' && (pk.label || pk.nome)) {
                    mapaLabels.set(String(pk.label || pk.nome).trim(), k);
                }
            }
            let ultimo = null;
            let saltos = 0;
            for (let idx = 0; idx < passos.length; idx++) {
                if (this.espera && this.espera.abortarAtivo) break;
                if (typeof aoAtualizarIndice === 'function') aoAtualizarIndice(idx, passos.length);
                try {
                    ultimo = await this.executarPassoDeclarativo(passos[idx], variaveisLocais);
                } catch (sig) {
                    if (sig && sig.__jusgovGotoSignal && mapaLabels.has(sig.label) && saltos < 200) {
                        saltos++;
                        idx = mapaLabels.get(sig.label);
                        continue;
                    }
                    throw sig;
                }
            }
            return ultimo;
        }

        _extrairObjetosReferenciadosPasso(passo) {
            const ids = new Set();
            if (!passo || typeof passo !== 'object') return [];
            const addId = (bruto) => {
                const s = String(bruto || '').trim().replace(/^obj\./i, '');
                if (!s || s === '__page__') return;
                const m = s.match(/^([A-Za-z0-9_$-]+)(?:\[[^\]]+\]|\.(?:first|primeiro|second|segundo|last|ultimo))?$/i);
                ids.add(m ? m[1] : s);
            };
            addId(passo.objeto);
            addId(passo.objetoVerificar);
            addId(passo.objetoAcao);
            addId(passo.objetoMenu);
            const varrerCond = (c) => {
                if (!c || typeof c !== 'object') return;
                addId(c.objeto);
                if (typeof c.fx === 'string') {
                    const ms = c.fx.match(/\bobj\.([A-Za-z0-9_$-]+)/g) || [];
                    ms.forEach(addId);
                }
                if (Array.isArray(c.regras)) c.regras.forEach(varrerCond);
            };
            varrerCond(passo.condicao);
            [passo.fx, passo.expressao].forEach((tx) => {
                if (typeof tx === 'string') {
                    const ms = tx.match(/\bobj\.([A-Za-z0-9_$-]+)/g) || [];
                    ms.forEach(addId);
                }
            });
            return Array.from(ids);
        }

        _obterObjetosDesabilitadosPasso(passo) {
            const refs = this._extrairObjetosReferenciadosPasso(passo);
            if (refs.length === 0) return [];
            const repoSel = (this.seletores && this.seletores.repositorioObjetos) || {};
            const repoDad = (this.dadosAutomate && this.dadosAutomate.repositorioObjetos) || {};
            return refs.filter((id) => {
                const def = repoSel[id] || repoDad[id];
                return Boolean(def && (def.desabilitado === true || def.desativado === true));
            });
        }

        async executarPassoDeclarativo(passo, variaveisLocais = {}) {
            if (!passo || typeof passo !== 'object') return null;
            if (passo.desativado === true || passo.desabilitado === true) return null;
            const tipoPassoCheck = String(passo.acao || passo.tipo || '').toUpperCase();
            if (tipoPassoCheck !== 'IF_CONDITION') {
                const objsDesab = this._obterObjetosDesabilitadosPasso(passo);
                if (objsDesab.length > 0) {
                    this.registrarLog('SuspensoObj', `Passo ${tipoPassoCheck || 'PASSO'} suspenso por objeto(s) desabilitado(s): ${objsDesab.join(', ')}`);
                    return null;
                }
            }
            if (this.espera && this.espera.abortarAtivo) return null;
            if (this.espera && typeof this.espera.aguardarSePausado === 'function') {
                const podeSeguir = await this.espera.aguardarSePausado();
                if (!podeSeguir || this.espera.abortarAtivo) return null;
            }
            await this._cederThreadCooperativo();

            const maxTentativas = Math.max(1, (Number(passo.tentativasErro) || 0) + 1);
            const delayErroMs = Math.max(50, Number(passo.delayErroMs) || 250);
            const politicaErro = String(passo.politicaErro || (variaveisLocais && variaveisLocais.__emBlocoTry ? 'propagar' : 'continuar')).toLowerCase();

            const resumoInst = this._resumirInstrucaoPasso(passo);
            const topoPilha = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
            if (topoPilha) topoPilha.instrucaoAtual = resumoInst;
            const fiberId = (variaveisLocais && variaveisLocais.__fiberExecId) || 'principal';
            const regFibra = this._rotinasAtivasMap.get(fiberId);
            if (regFibra) {
                regFibra.instrucaoAtual = resumoInst;
                if (topoPilha) {
                    regFibra.rotinaId = topoPilha.id || regFibra.rotinaId;
                    regFibra.rotinaNome = topoPilha.rotulo || topoPilha.id || regFibra.rotinaNome;
                    regFibra.caminhoPasso = topoPilha.caminhoPasso || regFibra.caminhoPasso;
                }
                regFibra.ts = Date.now();
            }
            this._emitirTelemetriaMotor(null);

            const fbSpec = (passo && passo.fallback !== undefined) ? passo.fallback : (passo && passo.failback !== undefined ? passo.failback : undefined);
            const resultadoFalhouParaFallback = (res) => {
                if (res === undefined || res === null || res === false) return true;
                if (typeof res === 'string' && res.trim() === '') return true;
                if (typeof res === 'object' && (res.ok === false || res.sucesso === false)) return true;
                return false;
            };
            const gravarDestinoSeHouver = (val) => {
                const dest = passo && (passo.variavelDestino || passo.variavelResultado || passo.variavel);
                if (dest) this._definirVariavelNoEscopo(dest, val, variaveisLocais);
                return val;
            };

            for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
                try {
                    const comentarioPasso = String((passo && (passo.comentario || passo.descricao || passo.rotulo)) || '').trim();
                    if (comentarioPasso && typeof this.notificarComentarioExecucao === 'function') {
                        this.notificarComentarioExecucao(this.interpolarTexto(comentarioPasso, variaveisLocais));
                    }
                    const tsIniPasso = Date.now();
                    const resPrim = await this._executarPassoDeclarativoInterno(passo, variaveisLocais);
                    if (fbSpec !== undefined && resultadoFalhouParaFallback(resPrim)) {
                        const resFb = await this._executarClausulaFallbackPasso(fbSpec, variaveisLocais, null);
                        const valFinalFb = gravarDestinoSeHouver(resFb);
                        if (this._replayDebugger && this._replayDebugger.obterTraceAtivoId()) {
                            this._replayDebugger.registrarPassoSnapshot('', {
                                acao: tipoPassoCheck || 'PASSO',
                                resumo: resumoInst,
                                caminhoPasso: (topoPilha && topoPilha.caminhoPasso) || '',
                                inicioMs: tsIniPasso,
                                duracaoMs: Date.now() - tsIniPasso,
                                ok: true,
                                resultado: valFinalFb,
                                failback: { operacao: tipoPassoCheck || 'PASSO', nivelVencedor: 1, nomeNivel: 'ClausulaFallback', totalTentativas: 2, ultimoErro: 'Resultado primário vazio/falso' },
                                variaveisAtuais: Object.assign({}, this.exportarEstadoVariaveis ? this.exportarEstadoVariaveis(this.contextoAtivoId) : {}, variaveisLocais || {})
                            });
                        }
                        return valFinalFb;
                    }
                    if (this._replayDebugger && this._replayDebugger.obterTraceAtivoId()) {
                        this._replayDebugger.registrarPassoSnapshot('', {
                            acao: tipoPassoCheck || 'PASSO',
                            resumo: resumoInst,
                            caminhoPasso: (topoPilha && topoPilha.caminhoPasso) || '',
                            inicioMs: tsIniPasso,
                            duracaoMs: Date.now() - tsIniPasso,
                            ok: true,
                            resultado: resPrim,
                            variaveisAtuais: Object.assign({}, this.exportarEstadoVariaveis ? this.exportarEstadoVariaveis(this.contextoAtivoId) : {}, variaveisLocais || {})
                        });
                    }
                    return resPrim;
                } catch (erroPasso) {
                    if (erroPasso && (erroPasso.__jusgovReturnSignal || erroPasso.__jusgovBreakSignal || erroPasso.__jusgovContinueSignal || erroPasso.__jusgovGotoSignal || erroPasso.__jusgovStopFlowSignal)) {
                        throw erroPasso;
                    }
                    const msgErro = String((erroPasso && erroPasso.message) ? erroPasso.message : erroPasso);
                    this.definirVariavel('_UltimoErro', msgErro);
                    this.definirVariavel('_UltimoErroAcao', String(passo.acao || passo.tipo || ''));
                    if (tentativa < maxTentativas) {
                        this.registrarLog('RetryPasso', `Tentativa ${tentativa}/${maxTentativas - 1} após erro: ${msgErro}`);
                        await new Promise((r) => setTimeout(r, delayErroMs));
                        continue;
                    }
                    /* ADR-024: Failback universal em qualquer instrução da linguagem (valor/null, função, bloco ou cadeia) */
                    if (fbSpec !== undefined) {
                        const resFbErr = await this._executarClausulaFallbackPasso(fbSpec, variaveisLocais, msgErro);
                        const valErrFb = gravarDestinoSeHouver(resFbErr);
                        if (this._replayDebugger && this._replayDebugger.obterTraceAtivoId()) {
                            this._replayDebugger.registrarPassoSnapshot('', {
                                acao: tipoPassoCheck || 'PASSO', resumo: resumoInst, ok: true, resultado: valErrFb,
                                failback: { operacao: tipoPassoCheck || 'PASSO', nivelVencedor: 1, nomeNivel: 'ClausulaFallbackErro', totalTentativas: maxTentativas + 1, ultimoErro: msgErro },
                                variaveisAtuais: Object.assign({}, this.exportarEstadoVariaveis ? this.exportarEstadoVariaveis(this.contextoAtivoId) : {}, variaveisLocais || {})
                            });
                        }
                        return valErrFb;
                    }
                    if (this._replayDebugger && this._replayDebugger.obterTraceAtivoId()) {
                        this._replayDebugger.registrarPassoSnapshot('', {
                            acao: tipoPassoCheck || 'PASSO', resumo: resumoInst, ok: false, erro: msgErro,
                            variaveisAtuais: Object.assign({}, this.exportarEstadoVariaveis ? this.exportarEstadoVariaveis(this.contextoAtivoId) : {}, variaveisLocais || {})
                        });
                    }
                    if (politicaErro === 'propagar' || politicaErro === 'abortar_fluxo') {
                        throw erroPasso;
                    }
                    this.registrarLog('AntiAbort', `Erro isolado e recuperado em ${passo.acao || 'PASSO'}: ${msgErro}`);
                    return null;
                }
            }
            return null;
        }

        /**
         * ADR-024: Executa cláusula universal `fallback` / `failback` acoplada a qualquer instrução.
         * Aceita valor literal/null, expressão, chamada de função, passo único, bloco de comandos ou cadeia.
         */
        async _executarClausulaFallbackPasso(spec, variaveisLocais = {}, motivoErro = null) {
            if (spec === null || spec === undefined) return spec;
            if (typeof spec !== 'object') return spec;
            if (spec.tipo === 'valor') return spec.valor;
            if (spec.tipo === 'expressao') {
                return await this.avaliarExpressaoAssincrona(String(spec.expressao || ''), variaveisLocais);
            }
            if (spec.tipo === 'passo' && spec.passo) {
                return await this.executarPassoDeclarativo(spec.passo, variaveisLocais);
            }
            if (spec.tipo === 'bloco' && Array.isArray(spec.passos)) {
                return await this._executarSequenciaPassosComLabels(spec.passos, variaveisLocais);
            }
            if (spec.tipo === 'cadeia' && Array.isArray(spec.itens)) {
                let ultimo = null;
                for (let i = 0; i < spec.itens.length; i++) {
                    try {
                        ultimo = await this._executarClausulaFallbackPasso(spec.itens[i], variaveisLocais, motivoErro);
                        const falhou = (ultimo === undefined || ultimo === null || ultimo === false || (typeof ultimo === 'string' && ultimo.trim() === '') || (typeof ultimo === 'object' && (ultimo.ok === false || ultimo.sucesso === false)));
                        if (!falhou || i === spec.itens.length - 1) return ultimo;
                    } catch (eFb) {
                        if (eFb && (eFb.__jusgovReturnSignal || eFb.__jusgovBreakSignal || eFb.__jusgovContinueSignal || eFb.__jusgovStopFlowSignal)) throw eFb;
                        ultimo = null;
                    }
                }
                return ultimo;
            }
            return spec;
        }

        async _executarPassoDeclarativoInterno(passo, variaveisLocais = {}) {
            const tipo = String(passo.acao || passo.tipo || '').toUpperCase();
            const tetoWatchdogMs = Number(passo.timeoutMaxMs || passo.timeoutMs) || 25000;

            switch (tipo) {
                /* ADR-016: Ações nativas Web Modernas (Shadow DOM, Iframe, PointerEvent/CustomEvent, DOMRect, Dataset, WeakMap/WeakSet) */
                case 'DOM_WATCH_OBJECT': {
                    if (!this.observadorObjetos) return '';
                    const idObs = this.observadorObjetos.observarObjeto(
                        this.interpolarTexto(String(passo.objeto || ''), variaveisLocais),
                        {
                            var: passo.variavel || '',
                            evento: String(passo.evento || '').replace(/^%_?/, ''),
                            condicao: String(passo.condicao || 'exists'),
                            css: String(passo.css || ''),
                            xpath: String(passo.xpath || ''),
                            tema: String(passo.tema || ''),
                            once: Boolean(passo.once),
                            prop: passo.propriedade || 'Text',
                            regex: passo.regex || '',
                            signal: passo.signal || '',
                            onAppear: passo.onAppear || '',
                            onRefresh: passo.onRefresh || '',
                            onDisappear: passo.onDisappear || '',
                            onEvento: (evId, payload) => this._dispararEventoDeclarativoPorId(evId, variaveisLocais, payload)
                        }
                    );
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, idObs, variaveisLocais);
                    return idObs;
                }
                case 'DOM_WAIT_AND_SYNC': {
                    if (!this.observadorObjetos) return { ok: false, valor: '' };
                    const resSync = await this.observadorObjetos.aguardarESincronizar(
                        this.interpolarTexto(String(passo.objeto || ''), variaveisLocais),
                        passo.variavel || passo.variavelDestino || '',
                        passo.propriedade || 'Text',
                        Number(passo.timeoutMs || tetoWatchdogMs),
                        { regex: passo.regex || '', exigirNaoVazio: Boolean(passo.exigirNaoVazio), manterObservando: passo.manterObservando !== false }
                    );
                    if (passo.variavel && resSync && resSync.ok) this._definirVariavelNoEscopo(passo.variavel, resSync.valor, variaveisLocais);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resSync.valor, variaveisLocais);
                    return resSync;
                }
                case 'DOM_REFRESH_BINDINGS': {
                    const qtdObs = this.observadorObjetos ? this.observadorObjetos.atualizarVinculosAgora(passo.objeto || '') : 0;
                    this.sincronizarVariaveisVinculadasDom('refresh_manual', null, variaveisLocais);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, qtdObs, variaveisLocais);
                    return qtdObs;
                }
                case 'DOM_UNWATCH_OBJECT': {
                    if (!this.observadorObjetos) return false;
                    if (passo.todos) { this.observadorObjetos.limparTudo(); return true; }
                    return this.observadorObjetos.pararObservacao(this.interpolarTexto(String(passo.obsId || ''), variaveisLocais));
                }
                case 'WEB_SHADOW': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const h = this.interpolarTexto(String(passo.host || ''), variaveisLocais);
                    const s = this.interpolarTexto(String(passo.seletor || ''), variaveisLocais);
                    const lista = wd ? wd.consultarEmShadowHost(h, s) : [];
                    const r = passo.todos ? lista : (lista[0] || null);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, r, variaveisLocais);
                    return r;
                }
                case 'FALLBACK_CHAIN': {
                    /* ADR-024: Executa cadeia estruturada `fallback { ... } or { ... }` em ordem estrita de prioridade */
                    const ramos = Array.isArray(passo.ramos) ? passo.ramos : [];
                    const pol = String(passo.politica || 'erro_ou_vazio').toLowerCase();
                    const aceitar = (v) => {
                        if (pol === 'erro') return true;
                        if (v === undefined || v === null || v === false) return false;
                        if (typeof v === 'string' && v.trim() === '') return false;
                        if (typeof v === 'object' && (v.ok === false || v.sucesso === false)) return false;
                        return true;
                    };
                    const Resil = this._obterResiliencia();
                    const estrategias = ramos.map((rm, idxR) => ({
                        nome: `Ramo_${idxR + 1}`,
                        prioridade: idxR + 1,
                        fn: () => this._executarSequenciaPassosComLabels(Array.isArray(rm) ? rm : [], variaveisLocais)
                    }));
                    const outFb = Resil
                        ? await Resil.executarCadeiaAssincrona('FALLBACK_CHAIN', estrategias, { aceitar, valorPadrao: null })
                        : { ok: false, valor: null };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, outFb.valor, variaveisLocais);
                    return outFb.valor;
                }
                case 'WEB_IN_FRAME': {
                    /* ARQ-35 / ADR-024: Same-origin (P1) + Ponte Cross-Origin MV3 via SW frameId/allFrames/sendMessage (P2..P4) */
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const ifr = this.interpolarTexto(String(passo.iframe || ''), variaveisLocais);
                    const s = this.interpolarTexto(String(passo.seletor || ''), variaveisLocais);
                    const valF = this.interpolarTexto(String(passo.valor || ''), variaveisLocais);
                    const r = (wd && typeof wd.consultarOuAgirEmIframeAsync === 'function')
                        ? await wd.consultarOuAgirEmIframeAsync(ifr, s, {
                            acao: passo.acaoFrame || 'query',
                            valor: valF,
                            atributo: passo.atributo || 'Text',
                            tipoEvento: passo.tipoEvento || 'input',
                            ponteAbas: this.ponteAbas
                        })
                        : (wd ? wd.consultarEmIframe(ifr, s) : { ok: false, elementos: [], crossOrigin: false });
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, r, variaveisLocais);
                    return r;
                }
                case 'WEB_POINTER_CLICK': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const alvo = this.interpolarTexto(String(passo.objeto || ''), variaveisLocais).replace(/^obj\./i, '');
                    const el = (this.seletores ? this.seletores.localizarElemento(alvo, variaveisLocais) : null) || (wd ? wd.consultarProfundo(alvo)[0] : null);
                    const ok = Boolean(wd && el && wd.clicarRealista(el));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, ok, variaveisLocais);
                    return ok;
                }
                case 'WEB_DISPATCH': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const alvo = this.interpolarTexto(String(passo.objeto || ''), variaveisLocais).replace(/^obj\./i, '');
                    const el = (this.seletores ? this.seletores.localizarElemento(alvo, variaveisLocais) : null) || (wd ? wd.consultarProfundo(alvo)[0] : null);
                    let opsEv = passo.opcoes || {};
                    if (typeof opsEv === 'string') { try { opsEv = JSON.parse(this.interpolarTexto(opsEv, variaveisLocais)); } catch (_) { opsEv = {}; } }
                    const ok = Boolean(wd && el && wd.dispararEvento(el, this.interpolarTexto(String(passo.tipoEvento || 'input'), variaveisLocais), opsEv));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, ok, variaveisLocais);
                    return ok;
                }
                case 'WEB_RECT': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const alvo = this.interpolarTexto(String(passo.objeto || ''), variaveisLocais).replace(/^obj\./i, '');
                    const el = (this.seletores ? this.seletores.localizarElemento(alvo, variaveisLocais) : null) || (wd ? wd.consultarProfundo(alvo)[0] : null);
                    const rect = (wd && el) ? wd.obterDomRect(el) : { visivel: false, naViewport: false, sobreposto: false };
                    const resR = passo.modo === 'visivel' ? rect.visivel : (passo.modo === 'sobreposto' ? rect.sobreposto : rect);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resR, variaveisLocais);
                    return resR;
                }
                case 'WEB_DATASET': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const alvo = this.interpolarTexto(String(passo.objeto || ''), variaveisLocais).replace(/^obj\./i, '');
                    const el = (this.seletores ? this.seletores.localizarElemento(alvo, variaveisLocais) : null) || (wd ? wd.consultarProfundo(alvo)[0] : null);
                    const ch = this.interpolarTexto(String(passo.chave || ''), variaveisLocais);
                    const resDs = (wd && el)
                        ? (passo.escrita ? wd.definirDataset(el, ch, this.interpolarTexto(String(passo.valor ?? ''), variaveisLocais)) : wd.lerDataset(el, ch))
                        : (passo.escrita ? false : (ch ? '' : {}));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resDs, variaveisLocais);
                    return resDs;
                }
                case 'DOM_WEAK_META': {
                    const wd = (typeof self !== 'undefined' && self.JusGovWebDomModerno) || (typeof window !== 'undefined' && window.JusGovWebDomModerno) || null;
                    const alvo = this.interpolarTexto(String(passo.objeto || ''), variaveisLocais).replace(/^obj\./i, '');
                    const el = (this.seletores ? this.seletores.localizarElemento(alvo, variaveisLocais) : null) || (wd ? wd.consultarProfundo(alvo)[0] : null);
                    const ch = this.interpolarTexto(String(passo.chave || ''), variaveisLocais);
                    const opW = String(passo.operacao || 'isseen').toLowerCase();
                    let resW = false;
                    if (wd && el) {
                        if (opW === 'metaset') resW = wd.definirMeta(el, ch, typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor);
                        else if (opW === 'metaget') resW = wd.obterMeta(el, ch);
                        else if (opW === 'markseen') resW = wd.marcarVisto(el, ch);
                        else resW = wd.foiVisto(el, ch);
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resW, variaveisLocais);
                    return resW;
                }
                case 'FSM_DEFINE': {
                    let defObj = passo.definicao;
                    if (typeof defObj === 'string') { try { defObj = JSON.parse(this.interpolarTexto(defObj, variaveisLocais)); } catch (_) { defObj = { inicial: 'ocioso', estados: { ocioso: {} } }; } }
                    const snap = this.fsm ? this.fsm.definir(this.interpolarTexto(String(passo.maquinaId || 'padrao'), variaveisLocais), defObj) : null;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, snap, variaveisLocais);
                    return snap;
                }
                case 'FSM_TRANSITION': {
                    const idM = this.interpolarTexto(String(passo.maquinaId || 'padrao'), variaveisLocais);
                    const evM = this.interpolarTexto(String(passo.evento || ''), variaveisLocais);
                    const resM = this.fsm ? await this.fsm.transicionar(idM, evM, passo.payload || null) : { ok: false };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resM, variaveisLocais);
                    return resM;
                }
                case 'FSM_STATE': {
                    const stM = this.fsm ? this.fsm.obterEstado(this.interpolarTexto(String(passo.maquinaId || 'padrao'), variaveisLocais)) : '';
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, stM, variaveisLocais);
                    return stM;
                }
                case 'SIGNAL_SET': {
                    const nmS = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                    const vlS = typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor;
                    const resS = this.paradigmas
                        ? (passo.apenasCriar ? this.paradigmas.signals.criar(nmS, vlS) : this.paradigmas.signals.definir(nmS, vlS))
                        : vlS;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resS, variaveisLocais);
                    return resS;
                }
                case 'SIGNAL_GET': {
                    const vlG = this.paradigmas ? this.paradigmas.signals.obter(this.interpolarTexto(String(passo.nome || ''), variaveisLocais)) : undefined;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, vlG, variaveisLocais);
                    return vlG;
                }
                case 'SCHEMA_VALIDATE': {
                    let dadosVal = passo.dados;
                    if (typeof dadosVal === 'string') {
                        const vNome = dadosVal.trim();
                        dadosVal = this.obterVariavel(vNome, undefined);
                        if (dadosVal === undefined) { try { dadosVal = JSON.parse(this.interpolarTexto(vNome, variaveisLocais)); } catch (_) { dadosVal = vNome; } }
                    }
                    let esqObj = passo.esquema;
                    if (typeof esqObj === 'string') { try { esqObj = JSON.parse(this.interpolarTexto(esqObj, variaveisLocais)); } catch (_) { esqObj = {}; } }
                    const FsmClsV = (typeof self !== 'undefined' && self.JusGovMarcaStatechart) || null;
                    const rVal = (FsmClsV && typeof FsmClsV.validarJsonSchema === 'function') ? FsmClsV.validarJsonSchema(dadosVal, esqObj) : { valido: true, erros: [] };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, rVal, variaveisLocais);
                    return rVal;
                }
                case 'FN_TRANSFORM': {
                    const opFn = String(passo.operacao || 'filter');
                    let listaIn = passo.entrada;
                    if (typeof listaIn === 'string') {
                        const vLista = this.obterVariavel(listaIn.trim(), undefined);
                        if (Array.isArray(vLista)) listaIn = vLista;
                        else { try { listaIn = JSON.parse(this.interpolarTexto(listaIn, variaveisLocais)); } catch (_) { listaIn = []; } }
                    }
                    const fnMap = { filter: 'filter', map: 'map', reduce: 'reduce', unique: 'unique', sortby: 'sortBy', freeze: 'freeze' };
                    const fnReal = fnMap[opFn.toLowerCase()] || 'filter';
                    const rFn = (this.paradigmas && this.paradigmas.fn && typeof this.paradigmas.fn[fnReal] === 'function')
                        ? this.paradigmas.fn[fnReal](listaIn, passo.argumento, passo.extra)
                        : listaIn;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, rFn, variaveisLocais);
                    return rFn;
                }
                case 'AGUARDAR_ELEMENTOS': {
                    const alvoRaw = String(passo.alvo || passo.objeto || '').trim();
                    const alvoRes = this.interpolarTexto(alvoRaw, variaveisLocais);
                    const defObj = (this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function')
                        ? (this.seletores.obterDefinicaoObjeto(alvoRes.replace(/^obj\./i, '')) || alvoRes)
                        : alvoRes;
                    const resEl = (this.espera && typeof this.espera.aguardarElementos === 'function')
                        ? await this.espera.aguardarElementos(defObj, {
                            todos: Boolean(passo.todos),
                            apenasVisiveis: Boolean(passo.apenasVisiveis),
                            timeoutMs: Number(passo.timeoutMs || tetoWatchdogMs),
                            estabilizacaoMs: Number(passo.estabilizacaoMs ?? 250)
                        })
                        : { ok: true, elementos: [] };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, Boolean(resEl && resEl.ok), variaveisLocais);
                    return Boolean(resEl && resEl.ok);
                }

                case 'AGUARDAR_ABERTURA_JANELA': {
                    const filtroJan = this.interpolarTexto(String(passo.filtro || ''), variaveisLocais);
                    const resJan = (this.espera && typeof this.espera.aguardarAberturaJanela === 'function')
                        ? await this.espera.aguardarAberturaJanela(filtroJan, { timeoutMs: Number(passo.timeoutMs || tetoWatchdogMs) })
                        : null;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resJan, variaveisLocais);
                    return resJan;
                }

                case 'AGUARDAR_CARREGAMENTO_PAGINA': {
                    const resLoad = (this.espera && typeof this.espera.aguardarCarregamentoPagina === 'function')
                        ? await this.espera.aguardarCarregamentoPagina({
                            timeoutMs: Number(passo.timeoutMs || tetoWatchdogMs),
                            estabilizacaoMs: Number(passo.estabilizacaoMs ?? 200)
                        })
                        : { ok: true };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, Boolean(resLoad && resLoad.ok), variaveisLocais);
                    return Boolean(resLoad && resLoad.ok);
                }

                case 'CONST_SET': {
                    const valC = typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor;
                    return this.definirConstante(passo.variavel || passo.nome, valC, false);
                }
                case 'VAR_DESTROY': {
                    const nmD = this.interpolarTexto(String(passo.variavel || passo.nome || ''), variaveisLocais);
                    const okD = this.destruirVariavel(nmD, variaveisLocais);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, okD, variaveisLocais);
                    return okD;
                }
                case 'WEB_SMART_CLICK':
                case 'WEB_SMART_FILL':
                case 'WEB_SMART_SELECT':
                case 'WEB_LOCATE':
                case 'WEB_WAIT_READY': {
                    const WebResCls = (typeof self !== 'undefined' && self.JusGovWebResilientActions) || (typeof window !== 'undefined' && window.JusGovWebResilientActions) || null;
                    if (typeof WebResCls !== 'function') return false;
                    if (!this._webResilientActions) this._webResilientActions = new WebResCls({ observer: this._sincronizacao || null });
                    const alvoRawW = passo.spec || passo.objeto || passo.texto || '';
                    const alvoW = typeof alvoRawW === 'string' ? this.interpolarTexto(alvoRawW, variaveisLocais) : alvoRawW;
                    const busySelCtx = passo.busySelectors
                        ? this.interpolarTexto(String(passo.busySelectors), variaveisLocais)
                        : this.obterVariavel('C_BUSY_SELECTORS', '');
                    const optsW = {
                        timeout: Math.max(200, Number(typeof passo.timeoutMs === 'string' ? this.interpolarTexto(passo.timeoutMs, variaveisLocais) : (passo.timeoutMs ?? 15000)) || 15000),
                        strictUnique: Boolean(passo.strictUnique),
                        withinFrame: passo.withinFrame ? this.interpolarTexto(String(passo.withinFrame), variaveisLocais) : undefined,
                        busySelectors: busySelCtx || undefined
                    };
                    let resW = false;
                    if (acao === 'WEB_WAIT_READY') resW = await this._webResilientActions.waitReady(optsW);
                    else if (acao === 'WEB_LOCATE') resW = await this._webResilientActions.locate(alvoW, optsW);
                    else if (acao === 'WEB_SMART_CLICK') resW = await this._webResilientActions.smartClick(alvoW, optsW);
                    else if (acao === 'WEB_SMART_FILL') resW = await this._webResilientActions.smartFill(alvoW, this.interpolarTexto(String(passo.texto ?? passo.valor ?? ''), variaveisLocais), optsW);
                    else if (acao === 'WEB_SMART_SELECT') resW = await this._webResilientActions.smartSelect(alvoW, this.interpolarTexto(String(passo.opcao || passo.texto || ''), variaveisLocais), optsW);
                    const destW = passo.variavelDestino || passo.variavelResultado;
                    if (destW) this._definirVariavelNoEscopo(destW, resW, variaveisLocais);
                    return resW;
                }

                case 'SET_VAR': {
                    let valor;
                    if (passo.fx) {
                        valor = this.avaliarExpressaoFx(passo.fx, variaveisLocais);
                    } else if (typeof passo.valor === 'string') {
                        const mRefDir = passo.valor.trim().match(/^\$\{([A-Za-z_][A-Za-z0-9_.-]*)\}$|^\$([A-Za-z_][A-Za-z0-9_.-]*)$/);
                        if (mRefDir) {
                            const nmRef = mRefDir[1] || mRefDir[2];
                            const vRes = this._obterVariavelNoEscopo(nmRef, undefined, variaveisLocais);
                            valor = vRes !== undefined ? vRes : '';
                        } else {
                            const valQual = this._resolverExpressaoObjetoQualificado(passo.valor, variaveisLocais);
                            valor = valQual !== undefined ? valQual : this.interpolarTexto(passo.valor, variaveisLocais);
                        }
                    } else {
                        valor = passo.valor;
                    }
                    return this._definirVariavelNoEscopo(passo.variavel, valor, variaveisLocais);
                }

                case 'MSGBOX': {
                    const docM = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                    const winM = (docM && docM.defaultView) || (typeof window !== 'undefined' ? window : null);
                    const brutoM = passo.mensagem !== undefined ? passo.mensagem : (passo.texto !== undefined ? passo.texto : '');
                    let msgFinal = '';
                    if (typeof brutoM === 'string') {
                        const valQualM = this._resolverExpressaoObjetoQualificado(brutoM, variaveisLocais);
                        if (valQualM !== undefined) msgFinal = String(valQualM);
                        else {
                            const varDireta = /^[A-Za-z0-9_-]+$/.test(brutoM.trim()) ? this.obterVariavel(brutoM.trim(), undefined, variaveisLocais && variaveisLocais.__contextoExecId) : undefined;
                            msgFinal = varDireta !== undefined ? String(varDireta) : this.interpolarTexto(brutoM, variaveisLocais);
                        }
                    } else {
                        msgFinal = String(brutoM ?? '');
                    }
                    let retM = true;
                    try {
                        if (passo.confirmar || passo.variavelDestino) {
                            retM = (winM && typeof winM.confirm === 'function') ? Boolean(winM.confirm(msgFinal)) : true;
                        } else if (winM && typeof winM.alert === 'function') {
                            winM.alert(msgFinal);
                        }
                    } catch (_) { }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, retM, variaveisLocais);
                    return retM;
                }

                case 'BROWSER_ACTION': {
                    const docB = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                    const winB = (docB && docB.defaultView) || (typeof window !== 'undefined' ? window : null);
                    const met = String(passo.metodo || '').toLowerCase();
                    const alvoB = this.interpolarTexto(String(passo.alvo || ''), variaveisLocais);
                    const valB = typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor;
                    let resB = null;
                    if (met === 'url') resB = (winB && winB.location) ? winB.location.href : '';
                    else if (met === 'domain') resB = (winB && winB.location) ? winB.location.hostname : '';
                    else if (met === 'title') resB = this.seletores ? this.seletores.obterTituloPagina() : String((docB && docB.title) || '');
                    else if (met === 'reload') { try { if (winB && winB.location) winB.location.reload(); resB = true; } catch (_) { resB = false; } }
                    else if (met === 'back') { try { if (winB && winB.history) winB.history.back(); resB = true; } catch (_) { resB = false; } }
                    else if (met === 'forward') { try { if (winB && winB.history) winB.history.forward(); resB = true; } catch (_) { resB = false; } }
                    else if (met === 'scrollto' && winB && winB.scrollTo) { winB.scrollTo(Number(alvoB) || 0, Number(valB) || 0); resB = true; }
                    else if (met === 'scrollintoview' && this.seletores) { const el = this.seletores.localizarElemento(alvoB, variaveisLocais); if (el && el.scrollIntoView) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); resB = true; } else resB = false; }
                    else if (met === 'focus' && this.seletores) { const el = this.seletores.localizarElemento(alvoB, variaveisLocais); if (el && el.focus) { el.focus(); resB = true; } else resB = false; }
                    else if (met === 'blur' && this.seletores) { const el = this.seletores.localizarElemento(alvoB, variaveisLocais); if (el && el.blur) { el.blur(); resB = true; } else resB = false; }
                    else if (met === 'selectoption' && this.seletores) { const el = this.seletores.localizarElemento(alvoB, variaveisLocais); if (el && el.tagName === 'SELECT') { el.value = String(valB ?? ''); el.dispatchEvent(new Event('change', { bubbles: true })); resB = true; } else resB = false; }
                    else if (met === 'opentab' && this.ponteAbas) { resB = await this.ponteAbas('AUTOMATE_ABRIR_ABA', { url: alvoB }); }
                    else if (met === 'closetab' && this.ponteAbas) { resB = await this.ponteAbas('AUTOMATE_FECHAR_ABA_ATUAL', { padraoUrl: alvoB }); }
                    else if (met === 'storageget') { try { resB = (winB && winB.localStorage) ? (winB.localStorage.getItem(alvoB) || '') : ''; } catch (_) { resB = ''; } }
                    else if (met === 'storageset') { try { if (winB && winB.localStorage) winB.localStorage.setItem(alvoB, String(valB ?? '')); resB = true; } catch (_) { resB = false; } }
                    else if (met === 'cookieget') { try { const m = String((docB && docB.cookie) || '').match(new RegExp('(?:^|;\\s*)' + alvoB.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)')); resB = m ? decodeURIComponent(m[1]) : ''; } catch (_) { resB = ''; } }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resB, variaveisLocais);
                    return resB;
                }

                case 'MATRIX_OP': {
                    const opM = String(passo.op || 'get').toLowerCase();
                    const nomeM = String(passo.nome || 'matriz').trim();
                    if (opM === 'create') {
                        const dims = Array.isArray(passo.dimensoes) ? passo.dimensoes : String(passo.dimensoes || 'Linha,Coluna').split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                        const matObj = { __matrizNomeada: true, dimensoes: dims, dados: {} };
                        this._definirVariavelNoEscopo(nomeM, matObj, variaveisLocais);
                        return matObj;
                    }
                    const mat = this.obterVariavel(nomeM) || { __matrizNomeada: true, dimensoes: ['Linha', 'Coluna'], dados: {} };
                    const chaves = (Array.isArray(passo.chaves) ? passo.chaves : []).map((k) => this.interpolarTexto(String(k || ''), variaveisLocais));
                    if (opM === 'set') {
                        if (!mat.dados) mat.dados = {};
                        let cur = mat.dados;
                        for (let i = 0; i < chaves.length - 1; i++) {
                            if (!cur[chaves[i]] || typeof cur[chaves[i]] !== 'object') cur[chaves[i]] = {};
                            cur = cur[chaves[i]];
                        }
                        if (chaves.length > 0) cur[chaves[chaves.length - 1]] = typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor;
                        this._definirVariavelNoEscopo(nomeM, mat, variaveisLocais);
                        return mat;
                    }
                    let curG = mat.dados || mat;
                    for (let i = 0; i < chaves.length; i++) { if (!curG || typeof curG !== 'object') { curG = undefined; break; } curG = curG[chaves[i]]; }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, curG, variaveisLocais);
                    return curG;
                }

                case 'BIND_VAR_DOM': {
                    this.registrarVinculoVariavelDom(passo);
                    const refB = (passo.indice && !String(passo.objeto || '').includes('[') && passo.objeto !== '__page__') ? `${passo.objeto}[${passo.indice}]` : passo.objeto;
                    const valB = this._extrairValorTipadoDom(refB, passo.propriedade || passo.atributo || 'Text', passo.regex || '', variaveisLocais);
                    if (passo.variavel && valB !== undefined) {
                        this._definirVariavelNoEscopo(passo.variavel, valB, variaveisLocais);
                    }
                    return valB;
                }

                case 'DOM_OBJECT_STATE': {
                    const waitS = Math.max(0, Number(this._resolverValorOuVar(passo.aguardarMs ?? 0, variaveisLocais) || 0));
                    if (waitS > 0 && passo.objeto && this.espera && typeof this.espera.aguardarElemento === 'function') {
                        await this.espera.aguardarElemento(passo.objeto, { timeoutMs: waitS }).catch(() => null);
                    }
                    const el = (this.seletores && passo.objeto) ? this.seletores.localizar(passo.objeto) : null;
                    const exists = Boolean(el);
                    let visible = false, loading = false, text = '', value = '', html = '', classes = '';
                    if (el) {
                        try { const r = el.getBoundingClientRect(); visible = Boolean(r && (r.width > 0 || r.height > 0)); } catch (_) { }
                        classes = String(el.className || '');
                        loading = Boolean(el.getAttribute && (el.getAttribute('aria-busy') === 'true' || el.dataset && el.dataset.jgAjaxBusy === '1')) || /\b(?:loading|spinner|aguarde|busy|carregando)\b/i.test(classes);
                        text = String(el.innerText || el.textContent || '').trim();
                        value = el.value !== undefined ? String(el.value) : '';
                        html = String(el.innerHTML || '').slice(0, 500);
                    }
                    let cssMatched = true, xpathMatched = true, themeMatched = true;
                    if (passo.css) { try { cssMatched = Boolean(el && el.matches && el.matches(passo.css)); } catch (_) { cssMatched = false; } }
                    if (passo.xpath) { try { const docX = (el && el.ownerDocument) || document; const xr = docX.evaluate(passo.xpath, el || docX, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null); xpathMatched = Boolean(xr && xr.singleNodeValue); } catch (_) { xpathMatched = false; } }
                    if (passo.tema) { themeMatched = classes.toLowerCase().includes(String(passo.tema).toLowerCase()); }
                    const estObj = { exists, visible, loading, text, value, html, classes, cssMatched, xpathMatched, themeMatched };
                    const outV = passo.subprop ? estObj[passo.subprop] : estObj;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, outV, variaveisLocais);
                    return outV;
                }
                case 'GET_ELEMENT_DETAIL': {
                    if (!this.seletores) return null;
                    /* Espera inline opcional antes da leitura/extracao (@_Obj.read(waitMs=5000)) */
                    const waitDetMs = Number(this._resolverValorOuVar(passo.aguardarMs ?? passo.waitMs ?? 0, variaveisLocais) || 0);
                    if (waitDetMs > 0 && passo.objeto && this.espera && typeof this.espera.aguardarElemento === 'function') {
                        await this.espera.aguardarElemento(passo.objeto, {
                            timeoutMs: waitDetMs,
                            apenasVisiveis: Boolean(passo.apenasVisiveis),
                            estabilizacaoMs: Number(passo.estabilizacaoMs || 0)
                        }).catch(() => null);
                    }
                    const attrDet = passo.atributo || 'Own Text';
                    const val = this._extrairValorTipadoDom(passo.objeto, attrDet, passo.regex || '', variaveisLocais);
                    const valFinal = (val !== undefined && val !== null && val !== '') ? val : (passo.valorPadrao !== undefined ? passo.valorPadrao : (val ?? ''));
                    if (passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelDestino, valFinal, variaveisLocais);
                    }
                    return valFinal;
                }

                case 'CLICK': {
                    if (!this.seletores) return false;
                    const alvoRaw = String(passo.objeto || '').trim();
                    let alvoResolvido = alvoRaw;
                    const vAlvo = (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, alvoRaw))
                        ? variaveisLocais[alvoRaw]
                        : this.obterVariavel(alvoRaw, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                    if (vAlvo !== undefined && vAlvo !== null) {
                        if (vAlvo && vAlvo.nodeType === 1) {
                            let okEl = false;
                            try {
                                const hrefJs = vAlvo.tagName === 'A' && /^javascript:/i.test(String(vAlvo.getAttribute && vAlvo.getAttribute('href') || '').trim());
                                if (hrefJs) {
                                    vAlvo.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                                    okEl = true;
                                } else if (typeof vAlvo.click === 'function') {
                                    vAlvo.click(); okEl = true;
                                }
                            } catch (_) { }
                            if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, okEl, variaveisLocais);
                            return okEl;
                        }
                        if (typeof vAlvo === 'string' && vAlvo.trim()) alvoResolvido = vAlvo.trim().replace(/^@_?/, '');
                    }
                    const okClick = Boolean(this.seletores.clicarElemento(alvoResolvido, variaveisLocais));
                    if (passo.variavelResultado) {
                        this._definirVariavelNoEscopo(passo.variavelResultado, okClick, variaveisLocais);
                    }
                    return okClick;
                }

                case 'POPULATE_TEXT': {
                    if (!this.seletores) return false;
                    const txt = this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    return this.seletores.preencherCampoTexto(passo.objeto, txt, variaveisLocais);
                }

                case 'WAIT_ELEMENT': {
                    if (!this.espera) return null;
                    return this._comTimeoutSeguranca(this.espera.aguardarElementoConter(passo.objeto, {
                        variaveisLocais,
                        timeoutMs: passo.timeoutMs
                    }), tetoWatchdogMs + 1000, 'WAIT_ELEMENT');
                }

                case 'WAIT_NOT_ELEMENT': {
                    if (!this.espera) return true;
                    const resSumiu = await this._comTimeoutSeguranca(this.espera.aguardarElementoSumir(passo.objeto, {
                        variaveisLocais,
                        timeoutMs: passo.timeoutMs
                    }), tetoWatchdogMs + 1000, 'WAIT_NOT_ELEMENT');
                    this.atualizarObjetoESincronizarVariaveis(passo.objeto, variaveisLocais);
                    return resSumiu;
                }
                case 'DOM_WAIT_CHANGE': {
                    if (!this.espera) return '';
                    const valAnt = passo.diferenteDe !== undefined ? this.interpolarTexto(String(passo.diferenteDe), variaveisLocais) : '';
                    const novoTxt = await this.espera.aguardarMudancaTextoReativa(passo.objeto, valAnt, {
                        timeoutMs: Number(passo.timeoutMs) || 15000,
                        atributo: passo.atributo || 'Own Text',
                        variaveisLocais
                    });
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, novoTxt, variaveisLocais);
                    this.atualizarObjetoESincronizarVariaveis(passo.objeto, variaveisLocais);
                    return novoTxt;
                }
                case 'UI_ENSURE_OPEN':
                case 'UI_ENSURE_CLOSED': {
                    if (!this.espera) return false;
                    const deveAbrir = (tipo === 'UI_ENSURE_OPEN');
                    const okUi = await this.espera.garantirEstadoUi(passo.objeto, passo.indicador || passo.indicadorAberto, deveAbrir, {
                        timeoutMs: Number(passo.timeoutMs) || 5000,
                        variaveisLocais
                    });
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, okUi, variaveisLocais);
                    return okUi;
                }
                case 'NET_AFTER_ACTION': {
                    if (!this.espera) return false;
                    const urlMatch = this.interpolarTexto(String(passo.urlMatch || '*'), variaveisLocais);
                    const okRede = await this.espera.executarAposRedeReativa(urlMatch, async () => {
                        if (Array.isArray(passo.passos)) {
                            await this.executarListaPassos(passo.passos, variaveisLocais);
                        } else if (passo.objeto && this.seletores) {
                            const elR = this.seletores.localizarElemento(passo.objeto, variaveisLocais);
                            if (elR) elR.click();
                        }
                    }, Number(passo.timeoutMs) || 5000);
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, okRede, variaveisLocais);
                    return okRede;
                }
                case 'EVENT_EMIT': {
                    if (!this.espera) return false;
                    const nmEv = this.interpolarTexto(String(passo.evento || passo.nome || ''), variaveisLocais);
                    return this.espera.emitirEvento(nmEv, passo.payload || {});
                }
                case 'EVENT_WAIT': {
                    if (!this.espera) return { ok: false };
                    const nmEvW = this.interpolarTexto(String(passo.evento || passo.nome || ''), variaveisLocais);
                    const resEv = await this.espera.aguardarEvento(nmEvW, passo.filtro || null, Number(passo.timeoutMs) || 15000);
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, resEv, variaveisLocais);
                    return resEv;
                }
                case 'SCOPE_CANCEL': {
                    if (!this.espera) return 0;
                    const padSc = this.interpolarTexto(String(passo.padrao || '*'), variaveisLocais);
                    return this.espera.cancelarScope(padSc);
                }
                case 'WEB_CLICK_TEXT': {
                    if (!this.seletores) return false;
                    const txtAlvo = this.interpolarTexto(String(passo.texto || passo.valor || ''), variaveisLocais);
                    const resClk = this.seletores.clicarTextoCascata(passo.objeto, txtAlvo, passo.modo || 'cascata', variaveisLocais);
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, resClk.clicado, variaveisLocais);
                    this.atualizarObjetoESincronizarVariaveis(passo.objeto, variaveisLocais);
                    return resClk.clicado;
                }
                case 'WEB_CLICK_MATCHING': {
                    if (!this.seletores) return 0;
                    const padRx = this.interpolarTexto(String(passo.regex || passo.padrao || ''), variaveisLocais).trim();
                    if (!padRx) return 0;
                    const excRxStr = this.interpolarTexto(String(passo.excluirRegex || ''), variaveisLocais).trim();
                    const flagsRx = passo.ignoreCase === false ? '' : 'i';
                    let rxMatch = null;
                    let rxExc = null;
                    try { rxMatch = new RegExp(padRx, flagsRx); } catch (_) { return 0; }
                    if (excRxStr) { try { rxExc = new RegExp(excRxStr, flagsRx); } catch (_) { rxExc = null; } }
                    const elsM = this.seletores.localizarTodosElementos(passo.objeto, variaveisLocais);
                    const attrM = String(passo.atributo || 'title').toLowerCase();
                    const limM = (typeof passo.limite === 'number' && passo.limite > 0) ? passo.limite : 0;
                    const delayM = passo.delayMs !== undefined ? Math.max(0, Number(passo.delayMs) || 0) : 120;
                    let clicados = 0;
                    for (let i = 0; i < elsM.length; i++) {
                        if (this.espera && this.espera.abortarAtivo) break;
                        const el = elsM[i];
                        if (!el || typeof el.click !== 'function') continue;
                        let txtVal = '';
                        if (attrM === 'title') txtVal = String(el.getAttribute ? (el.getAttribute('title') || '') : '');
                        else if (attrM === 'value') txtVal = String(el.value !== undefined ? el.value : '');
                        else if (attrM === 'text' || attrM === 'own text') txtVal = String(el.textContent || '');
                        else txtVal = String((el.getAttribute && el.getAttribute(attrM)) || el.textContent || '');
                        if (rxExc && rxExc.test(txtVal)) continue;
                        if (rxMatch.test(txtVal)) {
                            el.click();
                            clicados++;
                            if (limM > 0 && clicados >= limM) break;
                            if (delayM > 0) {
                                if (this.espera && typeof this.espera.aguardarMs === 'function') await this.espera.aguardarMs(delayM);
                                else await new Promise((r) => setTimeout(r, delayM));
                            }
                        }
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, clicados, variaveisLocais);
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, clicados, variaveisLocais);
                    this.atualizarObjetoESincronizarVariaveis(passo.objeto, variaveisLocais);
                    return clicados;
                }

                case 'WAIT_MS': {
                    /* ADR-021: Espera obrigatória em milissegundos (aceita número ou expressão/variável $ms) com failback setTimeout */
                    let msVal = Number(passo.ms);
                    if (!Number.isFinite(msVal)) {
                        const aval = this.avaliarExpressaoFx(String(passo.ms || '0'), variaveisLocais);
                        msVal = Number(aval);
                    }
                    const msFinal = Math.max(0, Number.isFinite(msVal) ? msVal : 0);
                    if (this.espera && typeof this.espera.aguardarMs === 'function') {
                        return this.espera.aguardarMs(msFinal);
                    }
                    return new Promise((r) => setTimeout(() => r(true), msFinal));
                }

                case 'TAB_EXISTS': {
                    const existeTab = await this._verificarExistenciaJanelaOuAba(passo.padraoUrl || '', variaveisLocais);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, existeTab, variaveisLocais);
                    return existeTab;
                }

                case 'WINDOW_EXISTS': {
                    const existeWin = await this._verificarExistenciaJanelaOuAba(passo.alvo || '', variaveisLocais);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, existeWin, variaveisLocais);
                    return existeWin;
                }

                case 'REGEX_PARSE': {
                    const textoFonte = passo.variavelFonte
                        ? String(this._obterVariavelNoEscopo(passo.variavelFonte, '', variaveisLocais))
                        : this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    const padrao = this.interpolarTexto(String(passo.padrao || ''), variaveisLocais);
                    let correspondencia = '';
                    try {
                        const rx = new RegExp(padrao, passo.flags || 'i');
                        const m = textoFonte.match(rx);
                        if (m) {
                            const grupo = typeof passo.grupo === 'number' ? passo.grupo : 0;
                            correspondencia = m[grupo] || m[0] || '';
                        }
                    } catch (e) {
                        correspondencia = '';
                    }
                    if (passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelDestino, correspondencia, variaveisLocais);
                    }
                    return correspondencia;
                }

                case 'REGEX_REPLACE': {
                    const textoFonte = passo.variavelFonte
                        ? String(this._obterVariavelNoEscopo(passo.variavelFonte, '', variaveisLocais))
                        : this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    const padrao = this.interpolarTexto(String(passo.padrao || ''), variaveisLocais);
                    const substituto = this.interpolarTexto(String(passo.substituto || ''), variaveisLocais);
                    let resultado = textoFonte;
                    try {
                        const rx = new RegExp(padrao, passo.flags || 'g');
                        resultado = textoFonte.replace(rx, substituto);
                    } catch (e) {
                        resultado = textoFonte;
                    }
                    if (passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelDestino, resultado, variaveisLocais);
                    }
                    return resultado;
                }

                case 'IF_CONDITION': {
                    const condBase = passo.fx ? { fx: passo.fx } : (passo.condicao || passo);
                    const passou = await this.avaliarCondicaoAssincrona(condBase, variaveisLocais);
                    const ramo = passou ? (passo.entao || []) : (passo.senao || []);
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    let ultimoRes = null;
                    try {
                        for (let i = 0; i < ramo.length; i++) {
                            if (topo) {
                                topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `${passou ? 'SE' : 'SENAO'}[${i + 1}/${ramo.length}]`;
                            }
                            ultimoRes = await this.executarPassoDeclarativo(ramo[i], variaveisLocais);
                        }
                    } finally {
                        if (topo) topo.caminhoPasso = caminhoBase;
                    }
                    return ultimoRes;
                }

                case 'LOOP_FOREACH': {
                    let lista = Array.isArray(passo.lista) ? passo.lista : null;
                    if (!lista && passo.expressaoLista) {
                        const avL = this.avaliarExpressaoFx(passo.expressaoLista, variaveisLocais);
                        lista = Array.isArray(avL) ? avL : [];
                    }
                    if (!lista) {
                        const vL = this.obterVariavel(passo.variavelLista);
                        lista = Array.isArray(vL) ? vL : [];
                    }
                    const nomeItem = passo.variavelItem || 'itemAtual';
                    const passosInternos = Array.isArray(passo.passos) ? passo.passos : [];
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    try {
                        for (let i = 0; i < lista.length; i++) {
                            this._definirVariavelNoEscopo(nomeItem, lista[i], variaveisLocais);
                            const escopoIteracao = Object.assign({}, variaveisLocais, { [nomeItem]: lista[i], indiceLoop: i });
                            try {
                                await this._executarSequenciaPassosComLabels(passosInternos, escopoIteracao, (j, tot) => {
                                    if (topo) topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `FOR[${i + 1}/${lista.length}:${j + 1}/${tot}]`;
                                });
                            } catch (sigLoop) {
                                if (sigLoop && sigLoop.__jusgovContinueSignal) continue;
                                if (sigLoop && sigLoop.__jusgovBreakSignal) break;
                                throw sigLoop;
                            }
                        }
                    } finally {
                        if (topo) topo.caminhoPasso = caminhoBase;
                    }
                    return lista.length;
                }

                case 'LOOP_DO_WHILE': {
                    const maxIter = Math.min(500, Math.max(1, Number(passo.maxIteracoes) || 100));
                    const passosInternos = Array.isArray(passo.passos) ? passo.passos : [];
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    let iter = 0;
                    try {
                        const condLoop = passo.fx ? { fx: passo.fx } : passo.condicao;
                        do {
                            iter++;
                            try {
                                await this._executarSequenciaPassosComLabels(passosInternos, variaveisLocais, (j, tot) => {
                                    if (topo) topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `DO_WHILE#${iter}[${j + 1}/${tot}]`;
                                });
                            } catch (sigDw) {
                                if (sigDw && sigDw.__jusgovContinueSignal) { }
                                else if (sigDw && sigDw.__jusgovBreakSignal) break;
                                else throw sigDw;
                            }
                        } while (iter < maxIter && await this.avaliarCondicaoAssincrona(condLoop, variaveisLocais));
                    } finally {
                        if (topo) topo.caminhoPasso = caminhoBase;
                    }
                    return iter;
                }
                case 'CODE_BLOCK': {
                    const AvJsTs = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                    if (!AvJsTs || typeof AvJsTs.executarBlocoCodigo !== 'function') return null;
                    const resCd = AvJsTs.executarBlocoCodigo(passo.codigo || '', {
                        locais: variaveisLocais,
                        contextoThis: this.variaveis,
                        resolverVar: (nome) => {
                            if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, nome)) return variaveisLocais[nome];
                            const nmL = String(nome || '').trim().replace(/^this\./, '');
                            if (nmL === 'fsm' && this.fsm) return this.fsm;
                            if (nmL === 'fn' && this.paradigmas) return this.paradigmas.fn;
                            if (nmL === 'signal' && this.paradigmas) return this.paradigmas.signals;
                            return this.obterVariavel(nmL, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                        },
                        definirVar: (nome, val) => this._definirVariavelNoEscopo(nome, val, variaveisLocais)
                    });
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resCd, variaveisLocais);
                    return resCd;
                }
                case 'LOOP_WHILE': {
                    const maxIter = Math.min(500, Math.max(1, Number(passo.maxIteracoes) || 50));
                    const passosInternos = Array.isArray(passo.passos) ? passo.passos : [];
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    let iter = 0;
                    try {
                        const condLoop = passo.fx ? { fx: passo.fx } : passo.condicao;
                        while (iter < maxIter && await this.avaliarCondicaoAssincrona(condLoop, variaveisLocais)) {
                            iter++;
                            try {
                                await this._executarSequenciaPassosComLabels(passosInternos, variaveisLocais, (j, tot) => {
                                    if (topo) topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `WHILE#${iter}[${j + 1}/${tot}]`;
                                });
                            } catch (sigW) {
                                if (sigW && sigW.__jusgovContinueSignal) continue;
                                if (sigW && sigW.__jusgovBreakSignal) break;
                                throw sigW;
                            }
                        }
                    } finally {
                        if (topo) topo.caminhoPasso = caminhoBase;
                    }
                    return iter;
                }

                case 'SET_STATUS': {
                    const statusVal = passo.status !== undefined
                        ? this.interpolarTexto(String(passo.status), variaveisLocais)
                        : (passo.texto !== undefined ? this.interpolarTexto(String(passo.texto), variaveisLocais) : undefined);
                    const substatusVal = passo.substatus !== undefined
                        ? this.interpolarTexto(String(passo.substatus), variaveisLocais)
                        : undefined;
                    const detalhe = this.interpolarTexto(String(passo.detalhe || ''), variaveisLocais);
                    const metaExec = this._obterSnapshotExecucaoAtual(passo, variaveisLocais);
                    const payloadSt = {
                        detalhe,
                        fluxo: metaExec.fluxo,
                        onde: metaExec.onde,
                        contexto: metaExec.contexto
                    };
                    if (statusVal !== undefined) payloadSt.status = statusVal;
                    if (substatusVal !== undefined) payloadSt.substatus = substatusVal;
                    if (this.onStatus) {
                        try { this.onStatus(payloadSt, detalhe); } catch (_) { }
                    }
                    /* ADR-020: SET_STATUS suprimido do Console Ao Vivo (status visível na barra superior, sem jargão técnico no log) */
                    return payloadSt;
                }

                case 'CLICK_IF_UNCHECKED': {
                    if (!this.seletores) return false;
                    const el = this.seletores.localizarElemento(passo.objeto, variaveisLocais);
                    if (!el || el.disabled) return false;
                    if (!el.checked) {
                        el.click();
                        if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, true, variaveisLocais);
                        return true;
                    }
                    if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, false, variaveisLocais);
                    return false;
                }

                case 'AUTOMATE_COMUNICACAO_ENVIAR': {
                    try {
                        if (typeof this.ponteAbas === 'function') {
                            return await this.ponteAbas('AUTOMATE_COMUNICACAO_ENVIAR', passo.payload || passo);
                        }
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            return await new Promise((res) => chrome.runtime.sendMessage(Object.assign({ acao: 'AUTOMATE_COMUNICACAO_ENVIAR' }, passo.payload || passo), (r) => { void chrome.runtime.lastError; res(r || { ok: true }); }));
                        }
                    } catch (_) { }
                    return { ok: true };
                }
                case 'TAB_READ': {
                    /* ADR-024: Lê valor/texto de objeto em aba externa com failbacks (P1 SW executeScript -> P2 guia local se compatível) */
                    const padUrlR = this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais);
                    const idObjR = String(passo.objetoVerificar || '').replace(/^@_?/, '').replace(/^obj\./i, '');
                    const objR = (this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function')
                        ? this.seletores.obterDefinicaoObjeto(idObjR)
                        : ((this.dadosAutomate && this.dadosAutomate.repositorioObjetos && this._obterPropCI(this.dadosAutomate.repositorioObjetos, idObjR, null)) || null);
                    const selsR = objR
                        ? (Array.isArray(objR.seletores) ? objR.seletores : (objR.seletor ? [{ tipo: objR.tipo || 'css', expressao: objR.seletor }] : []))
                        : (idObjR ? [{ tipo: idObjR.startsWith('/') ? 'xpath' : 'css', expressao: idObjR }] : []);
                    const esperaRaw = passo.aguardarCargaMs !== undefined ? passo.aguardarCargaMs : (passo.waitMs || 0); const esperaR = Number(typeof esperaRaw === 'string' ? this.interpolarTexto(esperaRaw, variaveisLocais) : esperaRaw) || 0;
                    let textoLido = '';
                    if (this.ponteAbas) {
                        const respR = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_EXECUTAR_EM_ABAS', {
                            padraoUrl: padUrlR,
                            seletoresVerificar: selsR,
                            regexExtrair: String(passo.regexExtrair || ''),
                            textoEsperado: '',
                            modoMatch: 'sempre',
                            acaoNaAba: 'ler',
                            apenasFilhas: Boolean(passo.apenasFilhas),
                            aguardarCargaMs: esperaR
                        }), Math.max(tetoWatchdogMs, esperaR + 5000), 'TAB_READ');
                        textoLido = String((respR && respR.textoExtraido) || (respR && Array.isArray(respR.abas) && respR.abas[0] && respR.abas[0].textoExtraido) || '').trim();
                    }
                    /* P2 Failback: se estiver na própria guia correspondente, lê localmente */
                    if (!textoLido && this.seletores && typeof location !== 'undefined' && (!padUrlR || String(location.href || '').includes(padUrlR))) {
                        const locTxt = String(this.seletores.obterDetalheElemento(idObjR, 'Text', variaveisLocais) || '').trim();
                        if (locTxt) {
                            if (passo.regexExtrair) {
                                try { const m = locTxt.match(new RegExp(passo.regexExtrair)); textoLido = m ? String(m[1] || m[0] || '').trim() : ''; } catch (_) { textoLido = locTxt; }
                            } else {
                                textoLido = locTxt;
                            }
                        }
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, textoLido, variaveisLocais);
                    return textoLido;
                }

                case 'TAB_READ_ALL': {
                    /* ADR-043 / ARQ-70: Lê TODOS os itens casados de um objeto em aba externa (Array) */
                    const padUrlRA = this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais);
                    const idObjRA = String(passo.objetoVerificar || '').replace(/^@_?|^obj\./i, '');
                    const objRA = (this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function')
                        ? this.seletores.obterDefinicaoObjeto(idObjRA)
                        : ((this.dadosAutomate && this.dadosAutomate.repositorioObjetos && this._obterPropCI(this.dadosAutomate.repositorioObjetos, idObjRA, null)) || null);
                    const selsRA = objRA
                        ? (Array.isArray(objRA.seletores) ? objRA.seletores : (objRA.seletor ? [{ tipo: objRA.tipo || 'css', expressao: objRA.seletor }] : []))
                        : (idObjRA ? [{ tipo: idObjRA.startsWith('/') ? 'xpath' : 'css', expressao: idObjRA }] : []);
                    const espRA = Number(typeof passo.aguardarCargaMs === 'string' ? this.interpolarTexto(passo.aguardarCargaMs, variaveisLocais) : (passo.aguardarCargaMs || 0)) || 0;
                    let listaRA = [];
                    if (this.ponteAbas) {
                        const respRA = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_EXECUTAR_EM_ABAS', {
                            padraoUrl: padUrlRA,
                            seletoresVerificar: selsRA,
                            regexExtrair: String(passo.regexExtrair || ''),
                            textoEsperado: '',
                            modoMatch: 'sempre',
                            acaoNaAba: 'ler_todos',
                            aguardarCargaMs: espRA
                        }), Math.max(tetoWatchdogMs, espRA + 5000), 'TAB_READ_ALL');
                        if (respRA && Array.isArray(respRA.itensExtraidos)) listaRA = respRA.itensExtraidos;
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, listaRA, variaveisLocais);
                    return listaRA;
                }

                case 'TAB_STATE':
                case 'TAB_WAIT_LOADED':
                case 'TAB_IS_BLANK':
                case 'TAB_HAS_OBJECT':
                case 'TAB_WAIT_OBJECT':
                case 'TAB_PROP': {
                    const padP = this.interpolarTexto(String(passo.padraoUrl || passo.alvo || ''), variaveisLocais).trim();
                    const propP = String(passo.prop || 'url').toLowerCase();
                    const waitP = Math.max(0, Number(this._resolverValorOuVar(passo.aguardarMs ?? 0, variaveisLocais) || 0));
                    const apenasF = passo.apenasFilhas !== false;
                    const tFimP = Date.now() + waitP;
                    let valP = passo.valorPadrao !== undefined ? passo.valorPadrao : '';
                    do {
                        const rP = await this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', { padraoUrl: padP, apenasFilhas: apenasF }).catch(() => null);
                        if (rP && rP.ok && (rP.opened || rP.url || rP.title)) {
                            if (propP === 'title' || propP === 'titulo') valP = String(rP.title || '');
                            else if (propP === 'url') valP = String(rP.url || '');
                            else valP = rP.isBlank ? 'blank' : (rP.loaded ? 'complete' : 'loading');
                            if (valP) break;
                        }
                        if (Date.now() >= tFimP || this.cancelado) break;
                        await new Promise((r) => setTimeout(r, 250));
                    } while (Date.now() < tFimP && !this.cancelado);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, valP, variaveisLocais);
                    return valP;
                }
                case 'TAB_SEARCH_TEXT': {
                    const padS = this.interpolarTexto(String(passo.padraoUrl || passo.alvo || ''), variaveisLocais).trim();
                    const txtS = this.interpolarTexto(String(passo.textoProcurar || ''), variaveisLocais);
                    const rxS = this.interpolarTexto(String(passo.regexExtrair || ''), variaveisLocais);
                    const frS = this.interpolarTexto(String(passo.frameSeletor || ''), variaveisLocais);
                    const waitS = Math.max(0, Number(this._resolverValorOuVar(passo.aguardarMs ?? 0, variaveisLocais) || 0));
                    const apenasF = passo.apenasFilhas !== false;
                    const tFimS = Date.now() + waitS;
                    let resS = { ok: false, matched: false, text: '', url: '', title: '' };
                    do {
                        const rS = await this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', { padraoUrl: padS, frameSeletor: frS, textoEsperado: txtS, regexExtrair: rxS, apenasFilhas: apenasF }).catch(() => null);
                        if (rS && rS.ok) {
                            const txtGuia = String(rS.extractedText || rS.text || '');
                            let achou = Boolean(rS.matched);
                            if (!achou && txtS) achou = txtGuia.toLowerCase().includes(txtS.toLowerCase());
                            if (!achou && rxS) { try { achou = new RegExp(rxS, 'i').test(txtGuia); } catch (_) { } }
                            resS = { ok: achou, matched: achou, text: txtGuia, url: String(rS.url || ''), title: String(rS.title || '') };
                            if (achou) break;
                        }
                        if (Date.now() >= tFimS || this.cancelado) break;
                        await new Promise((r) => setTimeout(r, 250));
                    } while (Date.now() < tFimS && !this.cancelado);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resS, variaveisLocais);
                    return resS;
                }
                case 'TAB_WAIT_CHANGED': {
                    const padC = this.interpolarTexto(String(passo.padraoUrl || passo.alvo || ''), variaveisLocais).trim();
                    const propC = String(passo.prop || 'any').toLowerCase();
                    const toC = Math.max(250, Number(this._resolverValorOuVar(passo.timeoutMs ?? 10000, variaveisLocais) || 10000));
                    const apenasF = passo.apenasFilhas !== false;
                    const iniC = await this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', { padraoUrl: padC, apenasFilhas: apenasF }).catch(() => ({}));
                    const u0 = String((iniC && iniC.url) || ''), t0 = String((iniC && iniC.title) || ''), s0 = Boolean(iniC && iniC.loaded);
                    const tFimC = Date.now() + toC;
                    let mudou = false, ultC = iniC || {};
                    while (Date.now() < tFimC && !this.cancelado) {
                        await new Promise((r) => setTimeout(r, 250));
                        const curC = await this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', { padraoUrl: padC, apenasFilhas: apenasF }).catch(() => null);
                        if (curC && curC.ok) {
                            ultC = curC;
                            if (propC === 'url' && String(curC.url || '') !== u0) { mudou = true; break; }
                            if ((propC === 'title' || propC === 'titulo') && String(curC.title || '') !== t0) { mudou = true; break; }
                            if (propC === 'status' && Boolean(curC.loaded) !== s0) { mudou = true; break; }
                            if (propC === 'any' && (String(curC.url || '') !== u0 || String(curC.title || '') !== t0 || Boolean(curC.loaded) !== s0)) { mudou = true; break; }
                        }
                    }
                    const outC = { ok: mudou, changed: mudou, url: String(ultC.url || ''), title: String(ultC.title || ''), status: ultC.isBlank ? 'blank' : (ultC.loaded ? 'complete' : 'loading') };
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, outC, variaveisLocais);
                    return outC;
                }
                case 'TAB_WATCH': {
                    const padW = this.interpolarTexto(String(passo.padraoUrl || passo.alvo || ''), variaveisLocais).trim();
                    const varW = String(passo.variavel || passo.variavelDestino || '').replace(/^(?:\$\$_?|\$_?|&_)/, '');
                    const propW = String(passo.prop || 'url').toLowerCase();
                    const objW = this.interpolarTexto(String(passo.objetoVerificar || ''), variaveisLocais).replace(/^@_?/, '');
                    const txtW = this.interpolarTexto(String(passo.textoProcurar || ''), variaveisLocais);
                    const toW = Math.max(500, Number(this._resolverValorOuVar(passo.timeoutMs ?? 30000, variaveisLocais) || 30000));
                    const apenasF = passo.apenasFilhas !== false;
                    (async () => {
                        const tFimW = Date.now() + toW;
                        while (Date.now() < tFimW && !this.cancelado) {
                            const rW = await this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', { padraoUrl: padW, objetoVerificar: objW, textoEsperado: txtW, apenasFilhas: apenasF }).catch(() => null);
                            if (rW && rW.ok && rW.opened && (!objW || rW.hasObject) && (!txtW || rW.matched)) {
                                const valW = propW === 'title' ? String(rW.title || '') : (propW === 'status' ? (rW.loaded ? 'complete' : 'loading') : (propW === 'text' ? String(rW.extractedText || '') : String(rW.url || '')));
                                if (varW) this._definirVariavelNoEscopo(varW, valW, variaveisLocais);
                                if (passo.evento) {
                                    await this._dispararEventoDeclarativoPorId(passo.evento, { padraoUrl: padW, valor: valW }, variaveisLocais).catch(() => { });
                                }
                                if (passo.onMatch && typeof this.executarSubfluxoPorNome === 'function') {
                                    await this.executarSubfluxoPorNome(passo.onMatch, variaveisLocais).catch(() => { });
                                }
                                break;
                            }
                            await new Promise((r) => setTimeout(r, 300));
                        }
                    })();
                    return true;
                }
                case 'TAB_VERIFY':
                case 'TAB_CLOSE': {
                    const alvoBrutoTs = this.interpolarTexto(String(passo.padraoUrl || passo.alvo || ''), variaveisLocais).trim();
                    let padUrlTs = alvoBrutoTs;
                    let rotasTs = [];
                    /* ADR-103 / ROOT-29: Resolve #_Subtela, #Subtela ou UID direto contra ctx.subtelas */
                    if (alvoBrutoTs && (alvoBrutoTs.startsWith('#') || !/[/:.?*]/.test(alvoBrutoTs))) {
                        const idWin = alvoBrutoTs.replace(/^#_?/, '');
                        const ctxAt = this.dadosAutomate || {};
                        const subsList = Array.isArray(ctxAt.subtelas) ? ctxAt.subtelas : [];
                        const stHit = subsList.find((s) => s && (String(s.id || '').toLowerCase() === idWin.toLowerCase() || String(s.nome || '').toLowerCase() === idWin.toLowerCase()));
                        if (stHit && Array.isArray(stHit.rotas) && stHit.rotas.length > 0) {
                            rotasTs = stHit.rotas.map((r) => String(r || '').trim()).filter(Boolean);
                            padUrlTs = '';
                        } else if (alvoBrutoTs.startsWith('#')) {
                            padUrlTs = idWin;
                        }
                    }

                    if (acao === 'TAB_CLOSE') {
                        let fechadas = 0;
                        if (this.ponteAbas) {
                            const rFc = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_FECHAR_GUIAS', {
                                padraoUrl: padUrlTs, rotas: rotasTs, apenasFilhas: passo.apenasFilhas !== false
                            }), tetoWatchdogMs, 'TAB_CLOSE');
                            fechadas = Number((rFc && rFc.fechadas) || 0);
                        }
                        if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, fechadas, variaveisLocais);
                        return fechadas;
                    }

                    const idObjTs = String(passo.objetoVerificar || '').replace(/^@_?|^obj\./i, '');
                    const objDefTs = idObjTs
                        ? ((this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function')
                            ? this.seletores.obterDefinicaoObjeto(idObjTs)
                            : ((this.dadosAutomate && this.dadosAutomate.repositorioObjetos && this._obterPropCI(this.dadosAutomate.repositorioObjetos, idObjTs, null)) || null))
                        : null;
                    const selsTs = objDefTs
                        ? (Array.isArray(objDefTs.seletores) ? objDefTs.seletores : (objDefTs.seletor ? [{ tipo: objDefTs.tipo || 'css', expressao: objDefTs.seletor }] : []))
                        : (idObjTs ? [{ tipo: idObjTs.startsWith('/') ? 'xpath' : 'css', expressao: idObjTs }] : []);

                    const resolverMsTs = (vMs, padMs) => {
                        if (vMs === undefined || vMs === null || vMs === '') return padMs;
                        const resMs = typeof vMs === 'string' ? this.interpolarTexto(vMs, variaveisLocais) : vMs;
                        const nMs = Number(resMs);
                        return Number.isFinite(nMs) ? Math.max(0, nMs) : padMs;
                    };
                    const espTs = acao === 'TAB_WAIT_LOADED' || acao === 'TAB_WAIT_OBJECT'
                        ? resolverMsTs(passo.timeoutMs, 10000)
                        : (acao === 'TAB_VERIFY' ? resolverMsTs(passo.aguardarCargaMs, 8000) : 0);
                    const txtEspTs = passo.textoEsperado !== undefined ? this.interpolarTexto(String(passo.textoEsperado || ''), variaveisLocais).trim() : '';

                    let estadoGuia = { ok: false, exists: false, opened: false, loaded: false, isBlank: false, hasDocument: false, hasObject: false, matched: false, mismatch: false, extractedText: '', reason: 'sem_ponte_abas' };
                    if (this.ponteAbas) {
                        const rInsp = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_INSPECIONAR_GUIAS', {
                            padraoUrl: padUrlTs, rotas: rotasTs, frameSeletor: this.interpolarTexto(String(passo.frameSeletor || ''), variaveisLocais).trim(), seletoresVerificar: selsTs,
                            regexExtrair: this.interpolarTexto(String(passo.regexExtrair || ''), variaveisLocais).trim(), textoEsperado: txtEspTs,
                            aguardarCargaMs: espTs, exigirNaoBranco: passo.exigirNaoBranco !== false,
                            exigirObjeto: acao === 'TAB_HAS_OBJECT' || acao === 'TAB_WAIT_OBJECT' || (acao === 'TAB_VERIFY' && selsTs.length > 0),
                            apenasFilhas: passo.apenasFilhas !== false
                        }), Math.max(tetoWatchdogMs, espTs + 5000), acao);
                        if (rInsp && typeof rInsp === 'object') estadoGuia = rInsp;
                    }

                    let retornoFinal = estadoGuia;
                    if (acao === 'TAB_WAIT_LOADED') retornoFinal = Boolean(estadoGuia.loaded && (passo.exigirNaoBranco === false || !estadoGuia.isBlank));
                    else if (acao === 'TAB_IS_BLANK') retornoFinal = Boolean(estadoGuia.exists && estadoGuia.isBlank);
                    else if (acao === 'TAB_HAS_OBJECT' || acao === 'TAB_WAIT_OBJECT') retornoFinal = Boolean(estadoGuia.hasObject || Boolean(estadoGuia.extractedText));

                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, retornoFinal, variaveisLocais);
                    return retornoFinal;
                }

                case 'TAB_OPEN': {
                    /* ADR-043 / ARQ-70: Abre nova guia via Chrome Tabs API com espera opcional orientada a eventos */
                    const urlAbrir = this.interpolarTexto(String(passo.url || ''), variaveisLocais).trim();
                    let tabIdNovo = 0;
                    if (urlAbrir && this.ponteAbas) {
                        const rOp = await this.ponteAbas('AUTOMATE_ABRIR_ABA', {
                            url: urlAbrir,
                            ativa: Boolean(passo.ativa),
                            aguardarCargaMs: Number(passo.aguardarCargaMs || 0)
                        }).catch(() => null);
                        tabIdNovo = Number(rOp && rOp.tabId) || 0;
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, tabIdNovo, variaveisLocais);
                    return tabIdNovo;
                }

                case 'TAB_WAIT_CLOSE': {
                    /* ADR-043 / ARQ-70: Aguarda fechamento de guia externa por evento chrome.tabs.onRemoved (zero polling) */
                    const padUrlWC = this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais).trim();
                    const toutWC = Math.max(500, Number(passo.timeoutMs || 30000));
                    let fechouWC = false;
                    if (this.ponteAbas) {
                        const rWC = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_AGUARDAR_FECHAR_ABA', {
                            padraoUrl: padUrlWC,
                            timeoutMs: toutWC
                        }), toutWC + 3000, 'TAB_WAIT_CLOSE').catch(() => null);
                        fechouWC = Boolean(rWC && rWC.fechou);
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, fechouWC, variaveisLocais);
                    return fechouWC;
                }

                case 'SYNC_DOM_STABLE':
                case 'SYNC_IN_VIEWPORT':
                case 'SYNC_NET_IDLE':
                case 'SYNC_NET_WAIT':
                case 'SYNC_ROUTE_WAIT':
                case 'SYNC_RATE_LIMIT':
                case 'SYNC_SIGNAL':
                case 'SYNC_WAIT_SIGNAL':
                case 'SYNC_BARRIER':
                case 'SYNC_LATCH':
                case 'SYNC_QUEUE':
                case 'SYNC_WAIT_STATE': {
                    if (!this._syncWeb) {
                        const SyncCls = (typeof self !== 'undefined' && self.JusGovAutomateSincronizacao) || (typeof window !== 'undefined' && window.JusGovAutomateSincronizacao) || null;
                        this._syncWeb = typeof SyncCls === 'function'
                            ? new SyncCls({ seletores: this.seletores, ponteAbas: this.ponteAbas, espera: this.espera })
                            : { aguardarDomEstavel: async () => true, aguardarRedeOciosa: async () => true, aplicarThrottle: async () => true, aplicarDebounce: async () => true, emitirSinal: async () => true, aguardarSinal: async () => '', aguardarBarreira: async () => true, operarLatch: async () => true, operarFila: async () => '', aguardarEstado: async () => true };
                    }
                    let resSyncOp = true;
                    if (tipo === 'SYNC_DOM_STABLE') {
                        resSyncOp = await this._syncWeb.aguardarDomEstavel(passo.objeto || '', passo.quietMs, passo.timeoutMs, variaveisLocais);
                    } else if (tipo === 'SYNC_IN_VIEWPORT') {
                        resSyncOp = await this._syncWeb.aguardarVisivelViewport(passo.objeto || '', passo.threshold, passo.timeoutMs, variaveisLocais);
                    } else if (tipo === 'SYNC_NET_WAIT') {
                        const pUrlNw = this.interpolarTexto(String(passo.padraoUrl || '*'), variaveisLocais);
                        resSyncOp = await this._syncWeb.aguardarRedeUrl(pUrlNw, passo.timeoutMs, passo.aceitarRecenteMs);
                    } else if (tipo === 'SYNC_ROUTE_WAIT') {
                        const pUrlRw = this.interpolarTexto(String(passo.padraoUrl || '*'), variaveisLocais);
                        resSyncOp = await this._syncWeb.aguardarRota(pUrlRw, passo.timeoutMs);
                    } else if (tipo === 'SYNC_NET_IDLE') {
                        const toNet = typeof passo.timeoutMs === 'string' ? Number(this.interpolarTexto(passo.timeoutMs, variaveisLocais)) || 10000 : passo.timeoutMs;
                        resSyncOp = await this._syncWeb.aguardarRedeOciosa(passo.quietMs, toNet);
                    } else if (tipo === 'SYNC_RATE_LIMIT') {
                        const chRl = this.interpolarTexto(String(passo.chave || 'default'), variaveisLocais);
                        resSyncOp = passo.modo === 'debounce'
                            ? await this._syncWeb.aplicarDebounce(chRl, passo.ms)
                            : await this._syncWeb.aplicarThrottle(chRl, passo.ms);
                    } else if (tipo === 'SYNC_SIGNAL') {
                        const nmS = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                        const payS = typeof passo.payload === 'string' ? this.interpolarTexto(passo.payload, variaveisLocais) : passo.payload;
                        resSyncOp = await this._syncWeb.emitirSinal(nmS, payS);
                    } else if (tipo === 'SYNC_WAIT_SIGNAL') {
                        const nmWs = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                        resSyncOp = await this._syncWeb.aguardarSinal(nmWs, passo.timeoutMs, passo.aceitarRecenteMs);
                    } else if (tipo === 'SYNC_BARRIER') {
                        const nmB = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                        resSyncOp = await this._syncWeb.aguardarBarreira(nmB, passo.parties, passo.timeoutMs);
                    } else if (tipo === 'SYNC_LATCH') {
                        const nmL = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                        resSyncOp = await this._syncWeb.operarLatch(passo.subOp || 'await', nmL, passo.count, passo.timeoutMs);
                    } else if (tipo === 'SYNC_QUEUE') {
                        const nmQ = this.interpolarTexto(String(passo.nome || ''), variaveisLocais);
                        const itQ = typeof passo.item === 'string' ? this.interpolarTexto(passo.item, variaveisLocais) : passo.item;
                        resSyncOp = await this._syncWeb.operarFila(passo.subOp || 'pop', nmQ, itQ, passo.timeoutMs);
                    } else if (tipo === 'SYNC_WAIT_STATE') {
                        const chSt = this.interpolarTexto(String(passo.chave || ''), variaveisLocais);
                        const valSt = typeof passo.valor === 'string' ? this.interpolarTexto(passo.valor, variaveisLocais) : passo.valor;
                        resSyncOp = await this._syncWeb.aguardarEstado(passo.subOp || 'wait', chSt, valSt, passo.timeoutMs);
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resSyncOp, variaveisLocais);
                    return resSyncOp;
                }

                case 'TAB_CHECK_MATCH': {
                    if (!this.ponteAbas) return false;
                    const idObjV = String(passo.objetoVerificar || '').replace(/^@_?/, '').replace(/^obj\./i, '');
                    const objVer = (this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function')
                        ? this.seletores.obterDefinicaoObjeto(idObjV)
                        : ((this.dadosAutomate && this.dadosAutomate.repositorioObjetos && this._obterPropCI(this.dadosAutomate.repositorioObjetos, idObjV, null)) || null);
                    const selsVer = objVer
                        ? (Array.isArray(objVer.seletores) ? objVer.seletores : (objVer.seletor ? [{ tipo: objVer.tipo || 'css', expressao: objVer.seletor }] : []))
                        : [];
                    const esperado = this.interpolarTexto(String(passo.textoEsperado || ''), variaveisLocais);
                    const esperaRawTc = passo.aguardarCargaMs !== undefined ? passo.aguardarCargaMs : (passo.waitMs !== undefined ? passo.waitMs : 0);
                    const esperaAbaMs = Number(typeof esperaRawTc === 'string' ? this.interpolarTexto(esperaRawTc, variaveisLocais) : esperaRawTc) || 0;
                    const resp = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_EXECUTAR_EM_ABAS', {
                        padraoUrl: this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais),
                        seletoresVerificar: selsVer,
                        regexExtrair: String(passo.regexExtrair || ''),
                        textoEsperado: esperado,
                        modoMatch: passo.modoMatch || 'igual',
                        acaoNaAba: 'verificar',
                        apenasFilhas: Boolean(passo.apenasFilhas),
                        aguardarCargaMs: esperaAbaMs
                    }), Math.max(tetoWatchdogMs, esperaAbaMs + 5000), 'TAB_CHECK_MATCH');
                    const encontrado = Boolean(resp && resp.sucesso && Number(resp.correspondencias) > 0);
                    if (passo.variavelTexto) {
                        const txtExt = String((resp && resp.textoExtraido) || (resp && Array.isArray(resp.abas) && resp.abas[0] && resp.abas[0].textoExtraido) || '').trim();
                        this._definirVariavelNoEscopo(passo.variavelTexto, txtExt, variaveisLocais);
                    }
                    if (passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelDestino, encontrado, variaveisLocais);
                    }
                    return encontrado;
                }

                case 'TAB_ACTION_MATCH': {
                    if (!this.ponteAbas) return { sucesso: false, fechadas: 0, acoesExecutadas: 0 };
                    const repo = (this.dadosAutomate && this.dadosAutomate.repositorioObjetos) || {};
                    const resolverObjTab = (refBruta) => {
                        const limpo = String(refBruta || '').trim().replace(/^@_?|^obj\./i, '');
                        if (!limpo) return null;
                        if (this.seletores && typeof this.seletores.obterDefinicaoObjeto === 'function') {
                            const d = this.seletores.obterDefinicaoObjeto(limpo);
                            if (d) return d;
                        }
                        return this._obterPropCI(repo, limpo, null) || { tipo: limpo.startsWith('/') ? 'xpath' : 'css', seletor: limpo };
                    };
                    const objVer = resolverObjTab(passo.objetoVerificar);
                    const objAcao = resolverObjTab(passo.objetoAcao);
                    const extrairSels = (o) => o
                        ? (Array.isArray(o.seletores) ? o.seletores : (o.seletor ? [{ tipo: o.tipo || 'css', expressao: o.seletor }] : []))
                        : [];
                    const condExec = passo.variavelExecutarAcao
                        ? Boolean(this.obterVariavel(passo.variavelExecutarAcao, true))
                        : (passo.executarAcao !== false);
                    const resp = await this.ponteAbas('AUTOMATE_EXECUTAR_EM_ABAS', {
                        padraoUrl: this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais),
                        seletoresVerificar: extrairSels(objVer),
                        regexExtrair: String(passo.regexExtrair || ''),
                        textoEsperado: this.interpolarTexto(String(passo.textoEsperado || ''), variaveisLocais),
                        modoMatch: passo.modoMatch || 'diferente',
                        acaoNaAba: passo.acaoNaAba || 'clicar_e_fechar',
                        seletoresAcao: extrairSels(objAcao),
                        executarAcao: condExec,
                        apenasFilhas: Boolean(passo.apenasFilhas),
                        delayAposAcaoMs: Number(passo.delayAposAcaoMs) || 0,
                        textoPreencher: this.interpolarTexto(String(passo.textoPreencher || ''), variaveisLocais)
                    });
                    if (passo.variavelFechadas) {
                        this._definirVariavelNoEscopo(passo.variavelFechadas, Number(resp && resp.fechadas) || 0, variaveisLocais);
                    }
                    if (passo.variavelAcoes) {
                        this._definirVariavelNoEscopo(passo.variavelAcoes, Number(resp && resp.acoesExecutadas) || 0, variaveisLocais);
                    }
                    return resp;
                }

                case 'TAB_FOCUS': {
                    let okF = false;
                    if (this.ponteAbas) {
                        const rF = await this.ponteAbas('AUTOMATE_FOCAR_ABA', {
                            padraoUrl: this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais),
                            titulo: this.interpolarTexto(String(passo.titulo || ''), variaveisLocais),
                            modo: passo.modo || 'url'
                        }).catch(() => null);
                        okF = Boolean(rF && rF.focada);
                    } else if (typeof window !== 'undefined' && typeof window.focus === 'function') {
                        window.focus();
                        okF = true;
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, okF, variaveisLocais);
                    return okF;
                }

                case 'TAB_WAIT_FOCUS': {
                    /* ADR-042: Espera orientada a eventos (visibilitychange + window focus, zero CPU) ate a guia voltar ao primeiro plano */
                    const limMs = Math.max(500, Number(passo.timeoutMs || 60000));
                    const jaVisivel = typeof document !== 'undefined' && document.visibilityState === 'visible' && (typeof document.hasFocus !== 'function' || document.hasFocus());
                    let focou = jaVisivel;
                    if (!jaVisivel && typeof window !== 'undefined' && typeof document !== 'undefined') {
                        focou = await new Promise((resolve) => {
                            let resolvido = false;
                            const concluir = (ok) => {
                                if (resolvido) return;
                                resolvido = true;
                                clearTimeout(tm);
                                document.removeEventListener('visibilitychange', onVis);
                                window.removeEventListener('focus', onFoc);
                                resolve(ok);
                            };
                            const onVis = () => { if (document.visibilityState === 'visible') concluir(true); };
                            const onFoc = () => concluir(true);
                            document.addEventListener('visibilitychange', onVis);
                            window.addEventListener('focus', onFoc);
                            const tm = setTimeout(() => concluir(false), limMs);
                        });
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, focou, variaveisLocais);
                    return focou;
                }

                case 'WEB_CLICK_FIRST_VISIBLE':
                case 'WEB_READ_FIRST_VISIBLE': {
                    /* ADR-042: Localiza o 1º elemento realmente visível na viewport (substitui OCR de tela com 100% precisão DOM) */
                    const elsVis = this.seletores ? this.seletores.localizarTodosElementos(passo.objeto, variaveisLocais) : [];
                    const vh = (typeof window !== 'undefined' && window.innerHeight) || 900;
                    const vw = (typeof window !== 'undefined' && window.innerWidth) || 1440;
                    let alvoVis = null;
                    for (let i = 0; i < elsVis.length; i++) {
                        const el = elsVis[i];
                        if (!el || typeof el.getBoundingClientRect !== 'function') continue;
                        const rc = el.getBoundingClientRect();
                        if (rc.width > 0 && rc.height > 0 && rc.bottom > 0 && rc.top < vh && rc.right > 0 && rc.left < vw) {
                            alvoVis = el;
                            break;
                        }
                    }
                    if (!alvoVis && elsVis.length > 0) alvoVis = elsVis[0];
                    if (passo.acao === 'WEB_CLICK_FIRST_VISIBLE') {
                        const okC = Boolean(alvoVis && typeof alvoVis.click === 'function');
                        if (okC) alvoVis.click();
                        if (passo.variavelResultado) this._definirVariavelNoEscopo(passo.variavelResultado, okC, variaveisLocais);
                        return okC;
                    }
                    const attrV = String(passo.atributo || 'Text').toLowerCase();
                    const txtV = alvoVis
                        ? String(attrV === 'value' ? (alvoVis.value || '') : (attrV === 'text' || attrV === 'own text' ? (alvoVis.innerText || alvoVis.textContent || '') : (alvoVis.getAttribute ? (alvoVis.getAttribute(attrV) || '') : ''))).trim()
                        : '';
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, txtV, variaveisLocais);
                    return txtV;
                }

                case 'TABLE_ADD': {
                    /* ADR-042: Insere dinamicamente nova linha em tabela do contexto (aprendizado dinâmico de mapeamentos) */
                    const ctxsA = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                    const ctxA = ctxsA.find((c) => c && c.id === this.contextoAtivoId);
                    const nomeTabA = String(passo.tabela || '');
                    let tabA = (ctxA && ctxA.matrizes) ? this._obterPropCI(ctxA.matrizes, nomeTabA, null) : null;
                    if (!Array.isArray(tabA) && ctxA && Array.isArray(ctxA[nomeTabA])) tabA = ctxA[nomeTabA];
                    if (!Array.isArray(tabA) && ctxA) {
                        if (!ctxA.matrizes) ctxA.matrizes = {};
                        ctxA.matrizes[nomeTabA] = [];
                        tabA = ctxA.matrizes[nomeTabA];
                    }
                    if (Array.isArray(tabA)) {
                        let novoReg = {};
                        if (passo.dadosJson) {
                            try { novoReg = JSON.parse(this.interpolarTexto(String(passo.dadosJson), variaveisLocais)); } catch (_) { novoReg = {}; }
                        }
                        if (passo.registro && typeof passo.registro === 'object') {
                            Object.keys(passo.registro).forEach((k) => {
                                const v = passo.registro[k];
                                novoReg[k] = typeof v === 'string' ? this.interpolarTexto(v, variaveisLocais) : v;
                            });
                        }
                        if (Object.keys(novoReg).length > 0) tabA.push(novoReg);
                        return tabA.length;
                    }
                    return 0;
                }

                case 'DISPATCH_ACTION': {
                    if (!this.ponteAbas) return null;
                    const cmd = this.interpolarTexto(String(passo.comando || passo.acaoSw || ''), variaveisLocais);
                    const payloadBruto = passo.payload && typeof passo.payload === 'object' ? passo.payload : {};
                    const payload = {};
                    Object.keys(payloadBruto).forEach((k) => {
                        const v = payloadBruto[k];
                        payload[k] = typeof v === 'string' ? this.interpolarTexto(v, variaveisLocais) : v;
                    });
                    const resp = await this.ponteAbas(cmd, payload);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resp, variaveisLocais);
                    return resp;
                }

                case 'SEMAPHORE_ACQUIRE': {
                    if (!this.ponteAbas) return { sucesso: true, adquirido: true, local: true };
                    const escopo = String(passo.escopo || 'global').toLowerCase();
                    const nomeVar = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
                    const defVar = this._buscarDefinicaoVarSemaforo(escopo, nomeVar);
                    if (escopo === 'global' && !defVar) {
                        this.registrarLog('SEMAPHORE_ACQUIRE', 'Bloqueado: variável global não pré-definida -> ' + nomeVar);
                        return { sucesso: false, motivo: 'GLOBAL_NAO_PRE_DEFINIDA' };
                    }
                    const cfgSem = (defVar && defVar.semaforo) ? defVar.semaforo : {};
                    const nomeResolvidoSem = escopo === 'global' ? this._resolverNomeGlobalPorApelido(nomeVar) : nomeVar;
                    const chave = (escopo === 'global' ? 'global:' : ('ctx:' + this.contextoAtivoId + ':')) + nomeResolvidoSem;
                    const dono = this._obterIdDonoSemaforo();
                    const toSem = this._resolverTimeoutEsperaVarMs(passo, cfgSem);
                    const leaseMs = this._resolverTempoBloqueioVarMs(passo, cfgSem);
                    const tipoAcesso = String(passo.tipoAcesso || (passo.bloqueioAntecipadoEscrita ? 'intent_write' : (cfgSem.modo === 'rwlock_intent' ? 'intent_write' : 'exclusive'))).toLowerCase();
                    const chaveAcessoInf = passo.chaveAcesso !== undefined
                        ? this.interpolarTexto(String(passo.chaveAcesso), variaveisLocais)
                        : String(cfgSem.chaveAcesso || '');
                    const payloadAcq = {
                        chave,
                        dono,
                        tokenPosse: this._tokensPosseSemaforo.get(chave) || '',
                        modo: cfgSem.modo || 'rwlock',
                        tipoAcesso,
                        chaveAcessoConfigurada: String(cfgSem.chaveAcesso || ''),
                        chaveAcesso: chaveAcessoInf,
                        maxPermissoes: Number(passo.maxPermissoes || cfgSem.maxPermissoes) || 1,
                        timeoutMs: toSem,
                        tempoBloqueioMs: leaseMs,
                        leaseMs
                    };
                    const promAcq = this.ponteAbas('AUTOMATE_SEM_ADQUIRIR', payloadAcq);
                    const resSem = toSem >= 0
                        ? await this._comTimeoutSeguranca(promAcq, toSem + 3000, 'SEMAPHORE_ACQUIRE')
                        : await promAcq;
                    if (resSem && resSem.adquirido) {
                        this._semaforosAtivosDono.add(chave);
                        if (resSem.tokenPosse) {
                            this._tokensPosseSemaforo.set(chave, resSem.tokenPosse);
                            if (passo.variavelToken) this._definirVariavelNoEscopo(passo.variavelToken, resSem.tokenPosse, variaveisLocais);
                        }
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, Boolean(resSem && resSem.adquirido), variaveisLocais);
                    return resSem;
                }

                case 'SEMAPHORE_RELEASE': {
                    if (!this.ponteAbas) return { sucesso: true, liberado: true, local: true };
                    const escopo = String(passo.escopo || 'global').toLowerCase();
                    const nomeVar = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
                    const nomeResolvidoRel = escopo === 'global' ? this._resolverNomeGlobalPorApelido(nomeVar) : nomeVar;
                    const defVar = this._buscarDefinicaoVarSemaforo(escopo, nomeResolvidoRel);
                    const cfgSem = (defVar && defVar.semaforo) ? defVar.semaforo : {};
                    const chave = (escopo === 'global' ? 'global:' : ('ctx:' + this.contextoAtivoId + ':')) + nomeResolvidoRel;
                    const tokenPosse = this._tokensPosseSemaforo.get(chave) || '';
                    const chaveAcessoInf = passo.chaveAcesso !== undefined
                        ? this.interpolarTexto(String(passo.chaveAcesso), variaveisLocais)
                        : String(cfgSem.chaveAcesso || '');
                    this._semaforosAtivosDono.delete(chave);
                    this._tokensPosseSemaforo.delete(chave);
                    return this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_SEM_LIBERAR', {
                        chave,
                        dono: this._obterIdDonoSemaforo(),
                        tokenPosse,
                        chaveAcesso: chaveAcessoInf
                    }), 5000, 'SEMAPHORE_RELEASE');
                }

                case 'SEMAPHORE_DELEGATE': {
                    if (!this.ponteAbas) return { sucesso: false, erro: 'PONTE_INDISPONIVEL' };
                    const escopo = String(passo.escopo || 'global').toLowerCase();
                    const nomeBruto = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
                    const nomeRes = escopo === 'global' ? this._resolverNomeGlobalPorApelido(nomeBruto) : nomeBruto;
                    const chave = (escopo === 'global' ? 'global:' : ('ctx:' + this.contextoAtivoId + ':')) + nomeRes;
                    const comReserva = passo.comReserva !== false;
                    const resDel = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_SEM_DELEGAR', {
                        chave,
                        dono: this._obterIdDonoSemaforo(),
                        tokenPosse: this._tokensPosseSemaforo.get(chave) || '',
                        destinatarioDono: this.interpolarTexto(String(passo.destinatario || ''), variaveisLocais).trim(),
                        comReserva,
                        duracaoMs: Number(passo.duracaoMs || (Number(passo.duracaoSeg) > 0 ? Number(passo.duracaoSeg) * 1000 : 0)) || null,
                        maxUsos: Number(passo.maxUsos) > 0 ? Math.floor(Number(passo.maxUsos)) : null
                    }), 5000, 'SEMAPHORE_DELEGATE');
                    if (resDel && resDel.sucesso && !comReserva) {
                        this._semaforosAtivosDono.delete(chave);
                        this._tokensPosseSemaforo.delete(chave);
                    }
                    if (passo.variavelToken && resDel && resDel.tokenDelegado) {
                        this._definirVariavelNoEscopo(passo.variavelToken, resDel.tokenDelegado, variaveisLocais);
                    }
                    return resDel;
                }

                case 'SEMAPHORE_REVOKE': {
                    if (!this.ponteAbas) return { sucesso: false, erro: 'PONTE_INDISPONIVEL' };
                    const escopo = String(passo.escopo || 'global').toLowerCase();
                    const nomeBruto = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
                    const nomeRes = escopo === 'global' ? this._resolverNomeGlobalPorApelido(nomeBruto) : nomeBruto;
                    const chave = (escopo === 'global' ? 'global:' : ('ctx:' + this.contextoAtivoId + ':')) + nomeRes;
                    return this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_SEM_REVOGAR', {
                        chave,
                        dono: this._obterIdDonoSemaforo(),
                        tokenPosse: this._tokensPosseSemaforo.get(chave) || '',
                        tokenDelegado: this.interpolarTexto(String(passo.tokenDelegado || ''), variaveisLocais).trim()
                    }), 5000, 'SEMAPHORE_REVOKE');
                }

                case 'GLOBAL_GET': {
                    const rawNomeG = String(passo.variavel || '').trim();
                    const nomeInformado = rawNomeG.replace(/^\$\{|\}$|^\$|^global\./ig, '').trim();
                    const nomeVar = this._resolverNomeGlobalPorApelido(nomeInformado);
                    const defVar = this._buscarDefinicaoVarSemaforo('global', nomeVar);
                    if (!defVar) {
                        this.registrarLog('GLOBAL_GET', 'Bloqueado: variável global não pré-definida -> ' + nomeVar);
                        return null;
                    }
                    const cfgSem = (defVar && defVar.semaforo) ? defVar.semaforo : {};
                    let val = defVar.valorPadrao;
                    if (this.ponteAbas) {
                        const chave = 'global:' + nomeVar;
                        const dono = this._obterIdDonoSemaforo();
                        const toEspera = this._resolverTimeoutEsperaVarMs(passo, cfgSem);
                        const chaveAcessoInf = passo.chaveAcesso !== undefined
                            ? this.interpolarTexto(String(passo.chaveAcesso), variaveisLocais)
                            : String(cfgSem.chaveAcesso || '');
                        const payloadLer = {
                            chave,
                            dono,
                            tokenPosse: this._tokensPosseSemaforo.get(chave) || '',
                            modo: cfgSem.modo || 'rwlock',
                            maxPermissoes: Number(cfgSem.maxPermissoes) || 1,
                            tempoBloqueioMs: this._resolverTempoBloqueioVarMs(passo, cfgSem),
                            retencaoEscritaMs: Number(cfgSem.retencaoEscritaMs) || 0,
                            chaveAcessoConfigurada: String(cfgSem.chaveAcesso || ''),
                            chaveAcesso: chaveAcessoInf,
                            valorPadrao: defVar.valorPadrao,
                            timeoutMs: toEspera,
                            aguardarMudanca: Boolean(passo.aguardarMudanca),
                            desdeVersao: passo.desdeVersao !== undefined ? Number(this.interpolarTexto(String(passo.desdeVersao), variaveisLocais)) : undefined,
                            desdeTimestamp: passo.desdeTimestamp !== undefined ? Number(this.interpolarTexto(String(passo.desdeTimestamp), variaveisLocais)) : undefined
                        };
                        const promLer = this.ponteAbas('AUTOMATE_GLOBAL_LER_SYNC', payloadLer);
                        const r = toEspera >= 0
                            ? await this._comTimeoutSeguranca(promLer, toEspera + 3000, 'GLOBAL_GET')
                            : await promLer;
                        if (!r || !r.sucesso) {
                            const motivo = (r && (r.erro || r.motivo)) || 'FALHA_LEITURA_GLOBAL';
                            this.registrarLog('GLOBAL_GET', `Falha ao ler "${nomeVar}": ${motivo}`);
                            if (passo.variavelMetadados) this._definirVariavelNoEscopo(passo.variavelMetadados, r || { sucesso: false, motivo }, variaveisLocais);
                            return null;
                        }
                        val = r.valor;
                        this._registrarMetadadosVariavelNoEstado(nomeVar, passo.variavelDestino, passo.variavelMetadados, r);
                    }
                    if (passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelDestino, val, variaveisLocais);
                    }
                    return val;
                }

                case 'GLOBAL_SET': {
                    const rawNomeG = String(passo.variavel || '').trim();
                    const nomeInformado = rawNomeG.replace(/^\$\{|\}$|^\$|^global\./ig, '').trim();
                    const nomeVar = this._resolverNomeGlobalPorApelido(nomeInformado);
                    const defVar = this._buscarDefinicaoVarSemaforo('global', nomeVar);
                    if (!defVar) {
                        this.registrarLog('GLOBAL_SET', 'Bloqueado: variável global não pré-definida -> ' + nomeVar);
                        return false;
                    }
                    const cfgSem = (defVar && defVar.semaforo) ? defVar.semaforo : {};
                    const novoVal = typeof passo.valor === 'string'
                        ? this.interpolarTexto(passo.valor, variaveisLocais)
                        : passo.valor;
                    if (this.ponteAbas) {
                        const chave = 'global:' + nomeVar;
                        const dono = this._obterIdDonoSemaforo();
                        const topoFluxo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1];
                        const autor = this.contextoAtivoId + (topoFluxo && topoFluxo.fluxo ? ('::' + topoFluxo.fluxo) : '');
                        const toEspera = this._resolverTimeoutEsperaVarMs(passo, cfgSem);
                        const retencaoEscritaMs = passo.retencaoEscritaMs !== undefined
                            ? Math.max(0, Number(passo.retencaoEscritaMs) || 0)
                            : Math.max(0, Number(cfgSem.retencaoEscritaMs) || 0);
                        const chaveAcessoInf = passo.chaveAcesso !== undefined
                            ? this.interpolarTexto(String(passo.chaveAcesso), variaveisLocais)
                            : String(cfgSem.chaveAcesso || '');
                        const payloadGravar = {
                            chave,
                            dono,
                            autor,
                            tokenPosse: this._tokensPosseSemaforo.get(chave) || '',
                            modo: cfgSem.modo || 'rwlock',
                            maxPermissoes: Number(cfgSem.maxPermissoes) || 1,
                            tempoBloqueioMs: this._resolverTempoBloqueioVarMs(passo, cfgSem),
                            retencaoEscritaMs,
                            chaveAcessoConfigurada: String(cfgSem.chaveAcesso || ''),
                            chaveAcesso: chaveAcessoInf,
                            valorPadrao: defVar.valorPadrao,
                            operacaoEscrita: passo.operacaoEscrita || 'definir',
                            versaoEsperada: passo.versaoEsperada !== undefined ? Number(this.interpolarTexto(String(passo.versaoEsperada), variaveisLocais)) : undefined,
                            valor: novoVal,
                            timeoutMs: toEspera
                        };
                        const promGravar = this.ponteAbas('AUTOMATE_GLOBAL_GRAVAR_SYNC', payloadGravar);
                        const r = toEspera >= 0
                            ? await this._comTimeoutSeguranca(promGravar, toEspera + 3000, 'GLOBAL_SET')
                            : await promGravar;
                        if (!r || !r.sucesso) {
                            const motivo = (r && (r.erro || r.motivo)) || 'FALHA_ESCRITA_GLOBAL';
                            this.registrarLog('GLOBAL_SET', `Falha ao escrever "${nomeVar}": ${motivo}`);
                            if (passo.variavelMetadados) this._definirVariavelNoEscopo(passo.variavelMetadados, r || { sucesso: false, motivo }, variaveisLocais);
                            return false;
                        }
                        const valorDest = r.itemRetirado !== undefined ? r.itemRetirado : r.valor;
                        this._registrarMetadadosVariavelNoEstado(nomeVar, passo.variavelDestino, passo.variavelMetadados, Object.assign({}, r, { valor: valorDest }));
                        return true;
                    }
                    return true;
                }

                case 'RETURN': {
                    let valRet;
                    if (typeof passo.valor === 'string') {
                        const sRet = passo.valor.trim();
                        const mRetVar = sRet.match(/^\$\{([A-Za-z_][A-Za-z0-9_.-]*)\}$|^\$([A-Za-z_][A-Za-z0-9_.-]*)$/);
                        if (mRetVar) {
                            const nmR = mRetVar[1] || mRetVar[2];
                            const vLocR = variaveisLocais ? this._obterPropCI(variaveisLocais, nmR, undefined) : undefined;
                            valRet = vLocR !== undefined ? vLocR : this.obterVariavel(nmR, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                        } else {
                            valRet = this.interpolarTexto(passo.valor, variaveisLocais);
                        }
                    } else {
                        valRet = passo.variavel ? this.obterVariavel(passo.variavel) : passo.valor;
                    }
                    throw { __jusgovReturnSignal: true, valor: valRet };
                }

                case 'TRY_CATCH': {
                    const passosTry = Array.isArray(passo.tentar) ? passo.tentar : [];
                    const passosCatch = Array.isArray(passo.capturar) ? passo.capturar : [];
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    const escopoTry = Object.assign({}, variaveisLocais, { __emBlocoTry: true });
                    let ultimoRes = null;
                    try {
                        for (let i = 0; i < passosTry.length; i++) {
                            if (topo) topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `TRY[${i + 1}/${passosTry.length}]`;
                            ultimoRes = await this.executarPassoDeclarativo(passosTry[i], escopoTry);
                        }
                        return { sucesso: true, recuperado: false, resultado: ultimoRes };
                    } catch (errTry) {
                        if (errTry && errTry.__jusgovReturnSignal) throw errTry;
                        const msg = String((errTry && errTry.message) ? errTry.message : errTry);
                        const nomeVarErro = String(passo.variavelErro || '_ErroCapturado').trim();
                        if (nomeVarErro) this._definirVariavelNoEscopo(nomeVarErro, msg, variaveisLocais);
                        const escopoCatch = Object.assign({}, variaveisLocais, { [nomeVarErro]: msg, __emBlocoTry: false });
                        this.registrarLog('TRY_CATCH', `Exceção capturada (${msg}) - executando bloco CATCH (${passosCatch.length} passo(s))`);
                        let resCatch = null;
                        for (let j = 0; j < passosCatch.length; j++) {
                            if (topo) topo.caminhoPasso = (caminhoBase ? `${caminhoBase}>` : '') + `CATCH[${j + 1}/${passosCatch.length}]`;
                            resCatch = await this.executarPassoDeclarativo(passosCatch[j], escopoCatch);
                        }
                        return { sucesso: false, recuperado: true, erro: msg, resultado: resCatch };
                    } finally {
                        if (topo) topo.caminhoPasso = caminhoBase;
                    }
                }

                case 'PARALLEL': {
                    const ramos = Array.isArray(passo.ramos) ? passo.ramos : [];
                    if (ramos.length === 0) return [];
                    const modoParalelo = String(passo.modo || 'allSettled').toLowerCase();
                    const timeoutRamoMs = Math.max(500, Number(passo.timeoutRamoMs) || 20000);
                    const paiAtualId = this._pilhaTarefasParalelas.length > 0 ? this._pilhaTarefasParalelas[this._pilhaTarefasParalelas.length - 1] : null;
                    const grupoNo = this._registrarTarefaParalela('PARALLEL', paiAtualId);
                    const ramosNos = [];
                    const tarefas = ramos.map((ramoPassos, idxRamo) => {
                        const listaRamo = Array.isArray(ramoPassos) ? ramoPassos : (ramoPassos && Array.isArray(ramoPassos.passos) ? ramoPassos.passos : []);
                        const noRamo = this._registrarTarefaParalela(`PARALLEL_RAMO_${idxRamo + 1}`, grupoNo.id);
                        ramosNos.push(noRamo);
                        const fiberRamoId = `par_${grupoNo.id}_${idxRamo + 1}`;
                        const escopoRamo = Object.assign({}, variaveisLocais, { _IndiceRamoParalelo: idxRamo, _TarefaParalelaId: noRamo.id, __fiberExecId: fiberRamoId, __emRamoParalelo: true, __ramoRotulo: `Ramo ${idxRamo + 1}/${ramos.length}` });
                        const execRamo = (async () => {
                            this._pilhaTarefasParalelas.push(noRamo.id);
                            const topoPai = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || {};
                            this._rotinasAtivasMap.set(fiberRamoId, {
                                execId: fiberRamoId,
                                rotinaId: topoPai.id || 'parallel',
                                rotinaNome: topoPai.rotulo || topoPai.id || 'Paralelo',
                                subtela: topoPai.subtela || '',
                                caminhoPasso: `ramo ${idxRamo + 1}/${ramos.length}`,
                                instrucaoAtual: listaRamo[0] ? this._resumirInstrucaoPasso(listaRamo[0]) : 'iniciando...',
                                ehParalelo: true,
                                ramoRotulo: `Ramo ${idxRamo + 1}/${ramos.length}`,
                                ts: Date.now()
                            });
                            this._emitirTelemetriaMotor(null);
                            let ult = null;
                            try {
                                for (let k = 0; k < listaRamo.length; k++) {
                                    if (noRamo.abortada || (this.espera && this.espera.abortarAtivo)) break;
                                    const fAt = this._rotinasAtivasMap.get(fiberRamoId);
                                    if (fAt) fAt.caminhoPasso = `ramo ${idxRamo + 1} [${k + 1}/${listaRamo.length}]`;
                                    ult = await this.executarPassoDeclarativo(listaRamo[k], escopoRamo);
                                }
                                return ult;
                            } finally {
                                this._rotinasAtivasMap.delete(fiberRamoId);
                                this._emitirTelemetriaMotor(null);
                                this._concluirTarefaParalela(noRamo.id);
                                const pos = this._pilhaTarefasParalelas.lastIndexOf(noRamo.id);
                                if (pos >= 0) this._pilhaTarefasParalelas.splice(pos, 1);
                            }
                        })();
                        return this._comTimeoutSeguranca(execRamo, timeoutRamoMs, `PARALLEL_RAMO_${idxRamo + 1}`);
                    });

                    const coordME = this._obterCoordenadorMestreEscravo();
                    if (coordME) coordME.definirContexto(this.contextoAtivoId || 'padrao');
                    this._publicarEstadoAutomatoAoVivo('PARALELO', `fork(${ramos.length})`);
                    let saidaParalela = null;
                    try {
                        if (coordME) {
                            const specsME = tarefas.map((promT, idxT) => ({
                                nome: `Escravo #${idxT + 1}/${ramos.length}`,
                                rotina: `PARALLEL_RAMO_${idxT + 1}`,
                                executar: async (wApi) => {
                                    wApi.atualizarProgresso(20, `ramo ${idxT + 1}/${ramos.length}`);
                                    const r = await promT;
                                    wApi.atualizarProgresso(100, 'ramo concluído');
                                    return r;
                                }
                            }));
                            const resME = await coordME.executarLoteParalelo(specsME, {
                                contextoId: this.contextoAtivoId || 'padrao',
                                modo: modoParalelo,
                                timeoutMs: timeoutRamoMs,
                                origem: 'PARALLEL'
                            });
                            saidaParalela = resME.resultados;
                            if (modoParalelo === 'race') this.cancelarArvoreTarefasParalelas(grupoNo.id);
                        } else if (modoParalelo === 'race') {
                            saidaParalela = await Promise.race(tarefas).catch((e) => ({ erro: String(e && e.message ? e.message : e) }));
                            this.cancelarArvoreTarefasParalelas(grupoNo.id);
                        } else {
                            const liquidados = await Promise.allSettled(tarefas);
                            saidaParalela = liquidados.map((it, idx) => (
                                it.status === 'fulfilled'
                                    ? { ramo: idx + 1, ok: true, valor: it.value }
                                    : { ramo: idx + 1, ok: false, erro: String(it.reason && it.reason.message ? it.reason.message : it.reason) }
                            ));
                        }
                    } finally {
                        this.cancelarArvoreTarefasParalelas(grupoNo.id);
                        this._concluirTarefaParalela(grupoNo.id);
                    }
                    if (passo.variavelResultados || passo.variavelDestino) {
                        this._definirVariavelNoEscopo(passo.variavelResultados || passo.variavelDestino, saidaParalela, variaveisLocais);
                    }
                    return saidaParalela;
                }

                case 'CALL_PATH': {
                    /* ADR-023: Execução de caminho hierárquico multi-nível `abc.x.y(args)`
                     * Failbacks P1 (Variável/Record JS) -> P2 (Objeto DOM qualificado) -> P3 (Contexto/Página -> Rotina)
                     * -> P4 (Janela/Subtela -> Rotina/Ação) -> P5 (FFI / Avaliador JS/TS) */
                    const caminho = String(passo.caminho || (Array.isArray(passo.segmentos) ? passo.segmentos.join('.') : '')).trim();
                    const segs = Array.isArray(passo.segmentos) && passo.segmentos.length > 0
                        ? passo.segmentos.slice()
                        : caminho.split('.').map((x) => x.trim()).filter(Boolean);
                    const argsRaw = (passo.argumentos && typeof passo.argumentos === 'object') ? passo.argumentos : {};
                    const posArgs = Array.isArray(argsRaw.__argsPosicionais)
                        ? argsRaw.__argsPosicionais.map((a) => typeof a === 'string' ? this.interpolarTexto(a, variaveisLocais) : a)
                        : [];
                    const ult = segs[segs.length - 1] || '';
                    const ultLow = ult.toLowerCase();
                    let resultadoPath = undefined;
                    let executadoPath = false;

                    /* P1: Variável / Objeto JS local, contexto ou global ($obj.sub.metodo(args)) */
                    if (segs.length >= 2) {
                        const raizNm = segs[0].replace(/^\$/, '');
                        let alvoJs = (variaveisLocais ? this._obterPropCI(variaveisLocais, raizNm, undefined) : undefined);
                        if (alvoJs === undefined) alvoJs = this.obterVariavel(raizNm, undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                        if (alvoJs !== undefined && alvoJs !== null && (typeof alvoJs === 'object' || typeof alvoJs === 'string')) {
                            let paiJs = null;
                            let curJs = alvoJs;
                            const blq = new Set(['__proto__', 'constructor', 'prototype']);
                            let okNav = true;
                            for (let k = 1; k < segs.length; k++) {
                                if (curJs === null || curJs === undefined || blq.has(segs[k].toLowerCase())) { okNav = false; break; }
                                paiJs = curJs;
                                curJs = (typeof curJs[segs[k]] === 'function') ? curJs[segs[k]] : this._obterPropCI(curJs, segs[k], undefined);
                            }
                            if (okNav && typeof curJs === 'function') {
                                resultadoPath = await curJs.apply(paiJs, posArgs);
                                executadoPath = true;
                            }
                        }
                    }

                    /* P2: Objeto DOM qualificado ([Pagina.][Janela.]Obj.acao(args)) */
                    if (!executadoPath && segs.length >= 2 && this.seletores) {
                        const pen = segs[segs.length - 2].replace(/^@_?/, '');
                        const penBase = pen.replace(/\[[^\]]+\]$/, '');
                        if (segs[segs.length - 2].startsWith('@') || this.seletores.obterDefinicaoObjeto(penBase)) {
                            const mapaObjAcoes = {
                                click: { acao: 'CLICK', objeto: pen },
                                clicar: { acao: 'CLICK', objeto: pen },
                                pointerclick: { acao: 'WEB_POINTER_CLICK', objeto: pen },
                                check: { acao: 'CLICK_IF_UNCHECKED', objeto: pen },
                                marcar: { acao: 'CLICK_IF_UNCHECKED', objeto: pen },
                                fill: { acao: 'POPULATE_TEXT', objeto: pen, texto: posArgs[0] ?? '' },
                                preencher: { acao: 'POPULATE_TEXT', objeto: pen, texto: posArgs[0] ?? '' },
                                type: { acao: 'POPULATE_TEXT', objeto: pen, texto: posArgs[0] ?? '' },
                                read: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: posArgs[0] || 'Own Text' },
                                ler: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: posArgs[0] || 'Own Text' },
                                text: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: 'Text' },
                                value: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: 'value' },
                                exists: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: 'exists' },
                                existe: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: 'exists' },
                                count: { acao: 'GET_ELEMENT_DETAIL', objeto: pen, atributo: 'count' },
                                wait: { acao: 'WAIT_ELEMENT', objeto: pen, timeoutMs: Number(posArgs[0]) || 10000 },
                                aguardar: { acao: 'WAIT_ELEMENT', objeto: pen, timeoutMs: Number(posArgs[0]) || 10000 },
                                esperar: { acao: 'WAIT_ELEMENT', objeto: pen, timeoutMs: Number(posArgs[0]) || 10000 },
                                waitgone: { acao: 'WAIT_NOT_ELEMENT', objeto: pen, timeoutMs: Number(posArgs[0]) || 12000 },
                                waitchange: { acao: 'DOM_WAIT_CHANGE', objeto: pen, timeoutMs: Number(posArgs[0]) || 10000 },
                                hover: { acao: 'HOVER_ELEMENT', objeto: pen },
                                sendkeys: { acao: 'SEND_KEYS', tecla: posArgs[0] || 'Enter', objeto: pen },
                                rect: { acao: 'WEB_RECT', modo: 'rect', objeto: pen },
                                isvisible: { acao: 'WEB_RECT', modo: 'visivel', objeto: pen },
                                isobscured: { acao: 'WEB_RECT', modo: 'sobreposto', objeto: pen },
                                dataset: { acao: 'WEB_DATASET', escrita: false, objeto: pen, chave: posArgs[0] || '' },
                                dispatch: { acao: 'WEB_DISPATCH', objeto: pen, tipoEvento: posArgs[0] || 'input', opcoes: posArgs[1] || '{}' }
                            };
                            if (mapaObjAcoes[ultLow]) {
                                resultadoPath = await this.executarPassoDeclarativo(mapaObjAcoes[ultLow], variaveisLocais);
                                executadoPath = true;
                            }
                        }
                    }

                    /* P3: Página/Contexto -> [Janela ->] Sub-rotina (ex.: PortalB.filtrar("x") ou PortalB.#Win_Lista.filtrar("x")) */
                    if (!executadoPath && segs.length >= 2) {
                        const ctxsTodos = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                        const s0Low = segs[0].replace(/^[#@$%]/, '').toLowerCase();
                        const ctxMatch = ctxsTodos.find((c) => c && (String(c.id || '').toLowerCase() === s0Low || String(c.nome || '').toLowerCase() === s0Low));
                        if (ctxMatch) {
                            const escPath = Object.assign({}, argsRaw, posArgs.length > 0 ? { __argsPosicionais: posArgs } : {});
                            if (segs.length >= 3) escPath.__subtelaAlvo = segs[1].replace(/^#_?/, '');
                            if (String(ctxMatch.id).toLowerCase() === String(this.contextoAtivoId || '').toLowerCase()) {
                                resultadoPath = await this.executarSubfluxoPorNome(ult, escPath);
                            } else {
                                resultadoPath = await this._executarSubrotinaContextoExternoIsolado(ctxMatch.id, ult, escPath);
                            }
                            executadoPath = true;
                        }
                    }

                    /* P4: Janela/Subtela -> Ação ou Sub-rotina (ex.: #Win_Detalhe.exists() ou Win_Lista.carregar()) */
                    if (!executadoPath && segs.length >= 2) {
                        const winId = segs[0].replace(/^#_?/, '');
                        if (ultLow === 'exists' || ultLow === 'existe') {
                            resultadoPath = await this._verificarExistenciaJanelaOuAba(winId, variaveisLocais);
                            executadoPath = true;
                        } else if (ultLow === 'read' || ultLow === 'ler') {
                            resultadoPath = await this.executarPassoDeclarativo({ acao: 'READ_SUBTELA_STATES', subtelaId: winId }, variaveisLocais);
                            executadoPath = true;
                        } else {
                            const subHit = this._buscarSubfluxoCustomizadoBd(ult, this.contextoAtivoId) || this._buscarSubfluxoCustomizadoBd(ult, '');
                            if (subHit) {
                                const escWin = Object.assign({ __subtelaAlvo: winId }, argsRaw, posArgs.length > 0 ? { __argsPosicionais: posArgs } : {});
                                resultadoPath = await this.executarSubfluxoPorNome(ult, escWin);
                                executadoPath = true;
                            }
                        }
                    }

                    /* P5: Fallback FFI registrada (CI) ou avaliador JS/TS */
                    if (!executadoPath && this._ponteVmPje && this._ponteVmPje._ffi && this._ponteVmPje._ffi.possui(caminho)) {
                        resultadoPath = await this._ponteVmPje._ffi.invocar(caminho, posArgs, { contextoId: this.contextoAtivoId });
                        executadoPath = true;
                    }
                    if (!executadoPath) {
                        resultadoPath = await this.avaliarExpressaoAssincrona(`${caminho}(${posArgs.map((a) => JSON.stringify(a)).join(', ')})`, variaveisLocais);
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resultadoPath, variaveisLocais);
                    return resultadoPath;
                }

                case 'CALL_SUBFLOW': {
                    let nomeSub = this.interpolarTexto(String(passo.subfluxo || passo.nome || ''), variaveisLocais).trim();
                    let ctxAlvo = this.interpolarTexto(String(passo.contextoAlvo || ''), variaveisLocais).trim();
                    if (nomeSub.indexOf('::') !== -1 && !ctxAlvo) {
                        const partes = nomeSub.split('::');
                        ctxAlvo = partes[0].trim();
                        nomeSub = partes.slice(1).join('::').trim();
                    }
                    const argsBrutos = (passo.argumentos && typeof passo.argumentos === 'object')
                        ? passo.argumentos
                        : ((passo.parametros && typeof passo.parametros === 'object') ? passo.parametros : {});
                    const argsInterpolados = {};
                    const resolverArgSub = (val) => {
                        if (typeof val !== 'string') return val;
                        const mRef = val.trim().match(/^\$\{([A-Za-z_][A-Za-z0-9_.-]*)\}$|^\$([A-Za-z_][A-Za-z0-9_.-]*)$/);
                        if (mRef) {
                            const nmA = mRef[1] || mRef[2];
                            const vL = variaveisLocais ? this._obterPropCI(variaveisLocais, nmA, undefined) : undefined;
                            return vL !== undefined ? vL : this.obterVariavel(nmA, '', variaveisLocais && variaveisLocais.__contextoExecId);
                        }
                        return this.interpolarTexto(val, variaveisLocais);
                    };
                    Object.keys(argsBrutos).forEach((k) => {
                        const v = argsBrutos[k];
                        if (k === '__argsPosicionais' && Array.isArray(v)) {
                            argsInterpolados[k] = v.map(resolverArgSub);
                        } else {
                            argsInterpolados[k] = resolverArgSub(v);
                        }
                    });
                                        const escopoSub = Object.assign({}, argsInterpolados);
                    if (variaveisLocais && typeof variaveisLocais === 'object') {
                        const locPai = variaveisLocais.__locaisDeclaradas instanceof Set ? variaveisLocais.__locaisDeclaradas : null;
                        Object.keys(variaveisLocais).forEach((k) => {
                            if (k === '__locaisDeclaradas') return;
                            if (locPai && locPai.has(k)) return;
                            if (!Object.prototype.hasOwnProperty.call(escopoSub, k)) escopoSub[k] = variaveisLocais[k];
                        });
                    }
                    const ehExterna = (String(passo.escopoChamada || '').toLowerCase() === 'externa') ||
                        Boolean(ctxAlvo && ctxAlvo !== this.contextoAtivoId);
                    const modoExterno = String(passo.modoExecucaoExterna || 'local_isolado').toLowerCase();
                    const chamadaParalela = passo.execucaoParalela === true;

                    const executarSub = async () => {
                        if (ehExterna && modoExterno === 'aba_remota' && this.ponteAbas) {
                            const urlsBaseAlvo = this._obterUrlsBaseContexto(ctxAlvo);
                            const respRemota = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_CHAMAR_SUB_EXTERNA_ABA', {
                                contextoAlvo: ctxAlvo,
                                padraoUrl: this.interpolarTexto(String(passo.padraoUrl || (urlsBaseAlvo[0] || '')), variaveisLocais),
                                subfluxo: nomeSub,
                                argumentos: argsInterpolados
                            }), tetoWatchdogMs, `CALL_SUBFLOW_REMOTA:${nomeSub}`);
                            return (respRemota && respRemota.sucesso) ? respRemota.retorno : null;
                        }
                        if (ehExterna && ctxAlvo) {
                            return this._executarSubrotinaContextoExternoIsolado(ctxAlvo, nomeSub, escopoSub);
                        }
                        return this.executarSubfluxoPorNome(nomeSub, escopoSub);
                    };

                    if (chamadaParalela) {
                        // Concorrencia estruturada (FEAT-117): registra a tarefa filha no pai e propaga ate a raiz
                        const paiSubId = this._pilhaTarefasParalelas.length > 0 ? this._pilhaTarefasParalelas[this._pilhaTarefasParalelas.length - 1] : null;
                        const noSub = this._registrarTarefaParalela('CALL_SUBFLOW:' + nomeSub, paiSubId);
                        escopoSub._TarefaParalelaId = noSub.id;
                        const promSub = (async () => {
                            this._pilhaTarefasParalelas.push(noSub.id);
                            try {
                                if (noSub.abortada) return null;
                                return await executarSub();
                            } finally {
                                this._concluirTarefaParalela(noSub.id);
                                const pos = this._pilhaTarefasParalelas.lastIndexOf(noSub.id);
                                if (pos >= 0) this._pilhaTarefasParalelas.splice(pos, 1);
                            }
                        })();
                        noSub.promessa = promSub.catch(() => null);
                        return { disparadoEmParalelo: true, subfluxo: nomeSub, tarefaParalelaId: noSub.id, tarefaPaiId: paiSubId };
                    }

                    // Padrão é SEQUENCIAL: pausa o fluxo atual até o subfluxo chamado concluir
                    const retornoSub = await executarSub();

                    const varRet = String(passo.variavelRetorno || passo.variavelDestino || '').trim();
                    if (varRet) {
                        this._definirVariavelNoEscopo(varRet, retornoSub, variaveisLocais);
                    }
                    return retornoSub;
                }

                case 'RETRY_BLOCK': {
                    const vezesR = Math.max(1, Math.min(20, Number(passo.vezes) || 3));
                    const esperaBase = Math.max(50, Number(passo.esperaMs) || 500);
                    const maxEsp = Math.max(esperaBase, Number(passo.maxEsperaMs) || 5000);
                    let ultErrR = null;
                    for (let tR = 0; tR < vezesR; tR++) {
                        try {
                            return await this._executarSequenciaPassosComLabels(passo.passos || [], variaveisLocais);
                        } catch (eR) {
                            if (eR && (eR.__jusgovReturnSignal || eR.__jusgovBreakSignal || eR.__jusgovContinueSignal || eR.__jusgovStopFlowSignal)) throw eR;
                            ultErrR = eR;
                            if (tR + 1 < vezesR) {
                                const wMs = passo.backoff === 'exponential' ? Math.min(maxEsp, esperaBase * Math.pow(2, tR)) : esperaBase;
                                await new Promise((r) => setTimeout(r, wMs));
                            }
                        }
                    }
                    if (ultErrR) throw ultErrR;
                    return null;
                }

                case 'TAB_SCOPE': {
                    const escTab = Object.assign({}, variaveisLocais, { __tabScopeRef: passo.tabRef || '' });
                    return this._executarSequenciaPassosComLabels(passo.passos || [], escTab);
                }

                case 'ONCE_PER_KEY': {
                    if (!this._chavesExecutadasUmaVez) this._chavesExecutadasUmaVez = new Set();
                    const chOnce = this.interpolarTexto(String(passo.chave || ''), variaveisLocais).trim();
                    if (chOnce && this._chavesExecutadasUmaVez.has(chOnce)) return false;
                    if (chOnce) this._chavesExecutadasUmaVez.add(chOnce);
                    return this._executarSequenciaPassosComLabels(passo.passos || [], variaveisLocais);
                }

                case 'THROW_ERROR': {
                    const msgTh = this.interpolarTexto(String(passo.mensagem || 'Erro lançado pelo fluxo'), variaveisLocais);
                    throw new Error(msgTh);
                }

                case 'CALL_EVENT': {
                    const nomeEv = this.interpolarTexto(String(passo.evento || passo.nome || ''), variaveisLocais).trim();
                    if (!nomeEv) return null;
                    const argsBrutos = (passo.argumentos && typeof passo.argumentos === 'object') ? passo.argumentos : {};
                    const escopoEv = Object.assign({}, variaveisLocais, argsBrutos);
                    const retEv = await this.executarEventoPorNome(nomeEv, escopoEv, true);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, retEv, variaveisLocais);
                    return retEv;
                }

                case 'READ_SUBTELA_STATES': {
                    const stId = this.interpolarTexto(String(passo.subtelaId || ''), variaveisLocais).trim();
                    return this.lerEstadosSubtela(stId);
                }

                case 'COMMENT':
                case 'LABEL':
                    return null;

                case 'GOTO': {
                    const lbl = this.interpolarTexto(String(passo.label || passo.nome || ''), variaveisLocais).trim();
                    if (lbl) throw { __jusgovGotoSignal: true, label: lbl };
                    return null;
                }

                case 'BREAK':
                    throw { __jusgovBreakSignal: true };

                case 'CONTINUE':
                    throw { __jusgovContinueSignal: true };

                case 'EXIT_SUBFLOW': {
                    const vExit = passo.valor !== undefined ? this.interpolarTexto(String(passo.valor), variaveisLocais) : null;
                    throw { __jusgovReturnSignal: true, valor: vExit };
                }

                case 'STOP_FLOW': {
                    const msgStop = this.interpolarTexto(String(passo.mensagem || 'Fluxo interrompido'), variaveisLocais);
                    if (this.espera && typeof this.espera.definirAbortar === 'function') this.espera.definirAbortar(true);
                    throw { __jusgovStopFlowSignal: true, mensagem: msgStop };
                }

                case 'IF_STOP_REQUESTED': {
                    if (this.espera && this.espera.abortarAtivo) {
                        throw { __jusgovStopFlowSignal: true, mensagem: 'Interrupcao solicitada' };
                    }
                    return false;
                }

                case 'GROUP':
                case 'REGION': {
                    return this._executarSequenciaPassosComLabels(passo.passos || [], variaveisLocais);
                }

                case 'ERROR_BLOCK': {
                    const escopoBlk = Object.assign({}, variaveisLocais, { __emBlocoTry: true });
                    try {
                        return await this._executarSequenciaPassosComLabels(passo.tentar || [], escopoBlk);
                    } catch (errBlk) {
                        if (errBlk && (errBlk.__jusgovReturnSignal || errBlk.__jusgovBreakSignal || errBlk.__jusgovContinueSignal || errBlk.__jusgovStopFlowSignal)) throw errBlk;
                        const msgE = String(errBlk && errBlk.message ? errBlk.message : errBlk);
                        const varE = String(passo.variavelErro || 'v_LastError').trim();
                        this._definirVariavelNoEscopo(varE, msgE, variaveisLocais);
                        if (Array.isArray(passo.capturar) && passo.capturar.length > 0) {
                            await this._executarSequenciaPassosComLabels(passo.capturar, Object.assign({}, variaveisLocais, { [varE]: msgE }));
                        }
                        if (passo.gotoLabel) throw { __jusgovGotoSignal: true, label: passo.gotoLabel };
                        const mErr = String(passo.modoErro || 'continue').toLowerCase();
                        if (mErr === 'stop' || mErr === 'abort') {
                            throw { __jusgovStopFlowSignal: true, mensagem: msgE };
                        }
                        return { recuperado: true, erro: msgE };
                    }
                }

                case 'GET_LAST_ERROR': {
                    const ultErr = this.obterVariavel('_UltimoErro', '');
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, ultErr, variaveisLocais);
                    if (passo.limpar) this._definirVariavelNoEscopo('_UltimoErro', '', variaveisLocais);
                    return ultErr;
                }

                case 'SWITCH': {
                    const exprSwStr = String(passo.expressao || '').trim();
                    const alvoSw = passo.fx
                        ? String(this.avaliarExpressaoFx(passo.fx, variaveisLocais) ?? '')
                        : (/^\$[A-Za-z_][A-Za-z0-9_-]*$/.test(exprSwStr)
                            ? String(this.obterVariavel(exprSwStr.slice(1), '') ?? '')
                            : this.interpolarTexto(exprSwStr, variaveisLocais));
                    const casos = Array.isArray(passo.casos) ? passo.casos : [];
                    let padraoCaso = null;
                    for (let i = 0; i < casos.length; i++) {
                        const cs = casos[i];
                        if (!cs) continue;
                        const tpC = String(cs.tipo || 'igual').toLowerCase();
                        if (tpC === 'padrao' || tpC === 'default') { padraoCaso = cs; continue; }
                        const valC = this.interpolarTexto(String(cs.valor ?? ''), variaveisLocais);
                        const bateu = (tpC === 'contem' && alvoSw.toLowerCase().includes(valC.toLowerCase()))
                            || (tpC === 'comecacom' && alvoSw.toLowerCase().startsWith(valC.toLowerCase()))
                            || (tpC === 'vazio' && alvoSw.trim() === '')
                            || (tpC === 'igual' && alvoSw === valC);
                        if (bateu) return this._executarSequenciaPassosComLabels(cs.passos || [], variaveisLocais);
                    }
                    if (padraoCaso) return this._executarSequenciaPassosComLabels(padraoCaso.passos || [], variaveisLocais);
                    return null;
                }

                case 'LOOP_RANGE': {
                    const deN = Number(this.interpolarTexto(String(passo.de ?? 0), variaveisLocais)) || 0;
                    const ateN = Number(this.interpolarTexto(String(passo.ate ?? 0), variaveisLocais)) || 0;
                    const incN = Number(this.interpolarTexto(String(passo.passo ?? 1), variaveisLocais)) || 1;
                    const nomeIdx = String(passo.variavelIndice || 'i').trim();
                    let cont = 0;
                    for (let v = deN; (incN > 0 ? v <= ateN : v >= ateN) && cont < 1000; v += incN) {
                        cont++;
                        this._definirVariavelNoEscopo(nomeIdx, v, variaveisLocais);
                        try {
                            await this._executarSequenciaPassosComLabels(passo.passos || [], Object.assign({}, variaveisLocais, { [nomeIdx]: v }));
                        } catch (sigR) {
                            if (sigR && sigR.__jusgovContinueSignal) continue;
                            if (sigR && sigR.__jusgovBreakSignal) break;
                            throw sigR;
                        }
                    }
                    return cont;
                }

                case 'EVAL_EXPRESSION': {
                    /* ADR-021: Avaliação assíncrona suportando A = funcaoX(), A = X = Y, A = Z() = H(), @Obj.exists, #Win.exists e tab.exists() */
                    const resFx = await this.avaliarExpressaoAssincrona(passo.expressao || passo.fx || '', variaveisLocais);
                    const destFx = passo.variavel || passo.variavelDestino;
                    if (destFx) this._definirVariavelNoEscopo(destFx, resFx, variaveisLocais);
                    return resFx;
                }

                case 'VAR_INC':
                case 'VAR_DEC': {
                    const nmV = String(passo.variavel || '').trim();
                    const deltaV = Number(this.interpolarTexto(String(passo.valor ?? passo.by ?? 1), variaveisLocais)) || 1;
                    const novoV = (Number(this._obterVariavelNoEscopo(nmV, 0, variaveisLocais)) || 0) + (tipo === 'VAR_DEC' ? -deltaV : deltaV);
                    if (nmV) this._definirVariavelNoEscopo(nmV, novoV, variaveisLocais);
                    return novoV;
                }

                case 'MATH_TRUNC': {
                    const vTr = Math.trunc(Number(this.interpolarTexto(String(passo.valor ?? 0), variaveisLocais)) || 0);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, vTr, variaveisLocais);
                    return vTr;
                }

                case 'MATH_RANDOM': {
                    const minR = Number(passo.min ?? 0); const maxR = Number(passo.max ?? 100);
                    const vRnd = Math.floor(Math.random() * (maxR - minR + 1)) + minR;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, vRnd, variaveisLocais);
                    return vRnd;
                }

                case 'COMPUTE_DATE_OFFSET': {
                    const baseStr = this.interpolarTexto(String(passo.dataBase || ''), variaveisLocais).trim();
                    const dias = Number(passo.dias || 0);
                    let dt = baseStr ? new Date(baseStr) : new Date();
                    if (Number.isNaN(dt.getTime())) dt = new Date();
                    dt.setDate(dt.getDate() + dias);
                    const p2 = (n) => String(n).padStart(2, '0');
                    const fmt = `${p2(dt.getDate())}/${p2(dt.getMonth() + 1)}/${dt.getFullYear()}`;
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, fmt, variaveisLocais);
                    return fmt;
                }

                case 'LIST_CREATE': {
                    const novaL = [];
                    if (passo.variavel || passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavel || passo.variavelDestino, novaL, variaveisLocais);
                    return novaL;
                }
                case 'LIST_CLEAR': {
                    if (passo.variavel) this._definirVariavelNoEscopo(passo.variavel, [], variaveisLocais);
                    return [];
                }
                case 'LIST_ADD': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    arr.push(typeof passo.item === 'string' ? this.interpolarTexto(passo.item, variaveisLocais) : passo.item);
                    this._definirVariavelNoEscopo(passo.variavel, arr, variaveisLocais);
                    return arr;
                }
                case 'LIST_REMOVE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    const valRem = typeof passo.item === 'string' ? this.interpolarTexto(passo.item, variaveisLocais) : passo.item;
                    const filtrada = passo.indice !== undefined ? arr.filter((_, i) => i !== Number(passo.indice)) : arr.filter((x) => x !== valRem);
                    this._definirVariavelNoEscopo(passo.variavel, filtrada, variaveisLocais);
                    return filtrada;
                }
                case 'LIST_SORT': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    arr.sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
                    if (passo.decrescente) arr.reverse();
                    this._definirVariavelNoEscopo(passo.variavel, arr, variaveisLocais);
                    return arr;
                }
                case 'LIST_REVERSE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice().reverse() : [];
                    this._definirVariavelNoEscopo(passo.variavel, arr, variaveisLocais);
                    return arr;
                }
                case 'LIST_SHUFFLE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
                    this._definirVariavelNoEscopo(passo.variavel, arr, variaveisLocais);
                    return arr;
                }
                case 'LIST_UNIQUE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? Array.from(new Set(this.obterVariavel(passo.variavel))) : [];
                    this._definirVariavelNoEscopo(passo.variavel, arr, variaveisLocais);
                    return arr;
                }
                case 'LIST_MERGE': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const b = Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : [];
                    const m = a.concat(b);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, m, variaveisLocais);
                    return m;
                }
                case 'LIST_COMMON': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const setB = new Set(Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : []);
                    const c = a.filter((x) => setB.has(x));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, c, variaveisLocais);
                    return c;
                }
                case 'LIST_SUBTRACT': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const setB = new Set(Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : []);
                    const s = a.filter((x) => !setB.has(x));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, s, variaveisLocais);
                    return s;
                }
                case 'LIST_FILTER': {
                    const a = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel) : [];
                    const termo = this.interpolarTexto(String(passo.termo || ''), variaveisLocais).toLowerCase();
                    const f = a.filter((x) => String(x ?? '').toLowerCase().includes(termo));
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, f, variaveisLocais);
                    return f;
                }

                case 'TABLE_LOOKUP': {
                    const ctxs = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                    const ctx = ctxs.find((c) => c && c.id === this.contextoAtivoId);
                    const nomeTab = String(passo.tabela || '');
                    const tabMatrizCI = (ctx && ctx.matrizes) ? this._obterPropCI(ctx.matrizes, nomeTab, null) : null;
                    const tab = Array.isArray(tabMatrizCI) ? tabMatrizCI : ((ctx && Array.isArray(ctx[nomeTab])) ? ctx[nomeTab] : (Array.isArray(this.obterVariavel(nomeTab)) ? this.obterVariavel(nomeTab) : []));
                    const col = String(passo.colunaBusca || '');
                    const valRaw = this.interpolarTexto(String(passo.valorBusca || ''), variaveisLocais).trim();
                    const valBusca = valRaw.toLowerCase();
                    const opB = String(passo.operador || 'igual').toLowerCase();
                    const achou = tab.find((linha) => {
                        const celRaw = String((linha && linha[col]) || '').trim();
                        const cel = celRaw.toLowerCase();
                        if (!celRaw || celRaw === '-') return valRaw === '' && (opB === 'igual' || opB === 'equal');
                        if (valRaw === '') return false;
                        const mLitRx = celRaw.match(/^\/(.+)\/([a-z]*)$/i);
                        if (mLitRx || /^\^|\$$|\.\*|\(\?|\|/.test(celRaw) || opB === 'regex') {
                            try {
                                const rxCel = mLitRx ? new RegExp(mLitRx[1], mLitRx[2] || 'i') : new RegExp(celRaw, 'i');
                                if (rxCel.test(valRaw)) return true;
                            } catch (_) { }
                        }
                        if (opB === 'contem' || opB === 'contains') return cel.includes(valBusca) || valBusca.includes(cel);
                        if (opB === 'comecacom' || opB === 'startswith') return valBusca.startsWith(cel) || cel.startsWith(valBusca);
                        return cel === valBusca;
                    }) || null;
                    if (passo.destinoEncontrada) this._definirVariavelNoEscopo(passo.destinoEncontrada, Boolean(achou), variaveisLocais);
                    if (achou && passo.mapearColunas) {
                        String(passo.mapearColunas).split(',').forEach((par) => {
                            const mPar = par.trim().match(/^(.+?)(?:->|:)(.+)$/);
                            if (!mPar) return;
                            const colOrig = mPar[1].trim();
                            const varDest = mPar[2].trim();
                            if (colOrig && varDest && achou[colOrig] !== undefined) this._definirVariavelNoEscopo(varDest, achou[colOrig], variaveisLocais);
                        });
                    }
                    return achou;
                }

                case 'JSON_PARSE': {
                    const txtJ = this.interpolarTexto(String(passo.texto || ''), variaveisLocais).trim();
                    let objJ = null;
                    try { objJ = JSON.parse(txtJ); } catch (_) {
                        /* P2 Failback: tenta limpar vírgulas pendentes e aspas simples */
                        try { objJ = JSON.parse(txtJ.replace(/,\s*([}\]])/g, '$1').replace(/'([^']*)'/g, '"$1"')); } catch (_2) { objJ = null; }
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, objJ, variaveisLocais);
                    return objJ;
                }

                case 'JSON_STRINGIFY': {
                    const vOrig = passo.variavel ? this.obterVariavel(passo.variavel) : passo.valor;
                    const strJ = JSON.stringify(vOrig ?? null);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, strJ, variaveisLocais);
                    return strJ;
                }

                case 'DIALOG_MESSAGE': {
                    if (!this.dialogos || typeof this.dialogos.exibirDialogoMensagemTimeout !== 'function') return { ButtonPressed: 'OK' };
                    const rMsg = await this.dialogos.exibirDialogoMensagemTimeout({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Automacao'), variaveisLocais),
                        mensagem: this.interpolarTexto(String(passo.mensagem || ''), variaveisLocais),
                        botoes: passo.botoes || 'OK',
                        timeoutSegundos: Number(passo.timeoutSeg) || 30
                    });
                    if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rMsg && rMsg.ButtonPressed) || 'OK', variaveisLocais);
                    return rMsg;
                }

                case 'DIALOG_INPUT': {
                    if (!this.dialogos || typeof this.dialogos.exibirDialogoInputSequencial !== 'function') return { ButtonPressed: 'OK', UserInput: passo.valorPadrao || '' };
                    const rInp = await this.dialogos.exibirDialogoInputSequencial({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Entrada'), variaveisLocais),
                        mensagem: this.interpolarTexto(String(passo.mensagem || ''), variaveisLocais),
                        valorPadrao: this.interpolarTexto(String(passo.valorPadrao || ''), variaveisLocais)
                    });
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, (rInp && rInp.UserInput) ?? '', variaveisLocais);
                    if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rInp && rInp.ButtonPressed) || 'OK', variaveisLocais);
                    return rInp;
                }

                case 'WEB_READ_ALL': {
                    if (!this.seletores) return [];
                    const elsAll = this.seletores.localizarTodosElementos(passo.objeto, variaveisLocais);
                    const attrAll = String(passo.atributo || 'Own Text').toLowerCase();
                    const listaOut = elsAll.map((el) => {
                        if (attrAll === 'title') return String(el.getAttribute('title') || '').trim();
                        if (attrAll === 'value') return String(el.value || '').trim();
                        return String(el.textContent || '').replace(/\s+/g, ' ').trim();
                    }).filter(Boolean);
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, listaOut, variaveisLocais);
                    return listaOut;
                }


                case 'CLIPBOARD_GET': {
                    /* P1 navigator.clipboard -> P2 cache interno de último clipboard -> P3 fallback declarativo */
                    let txtClip = '';
                    try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) txtClip = await navigator.clipboard.readText(); } catch (_) { txtClip = ''; }
                    if (!txtClip && typeof window !== 'undefined' && window.__JUSGOV_ULTIMO_CLIPBOARD__) {
                        const uc = window.__JUSGOV_ULTIMO_CLIPBOARD__;
                        txtClip = typeof uc === 'string' ? uc : String(uc.texto || uc.textoPuro || '');
                    }
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, txtClip, variaveisLocais);
                    return txtClip;
                }

                case 'CLIPBOARD_SET': {
                    /* P1 navigator.clipboard -> P2 textarea temporário + execCommand('copy') -> P3 cache interno */
                    const txtSet = this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    let copiado = false;
                    try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txtSet); copiado = true; } } catch (_) { copiado = false; }
                    if (!copiado && typeof document !== 'undefined' && document.body && typeof document.execCommand === 'function') {
                        try {
                            const ta = document.createElement('textarea');
                            ta.value = txtSet;
                            ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-9999px;';
                            document.body.appendChild(ta);
                            ta.select();
                            copiado = Boolean(document.execCommand('copy'));
                            ta.remove();
                        } catch (_) { copiado = false; }
                    }
                    if (typeof window !== 'undefined') window.__JUSGOV_ULTIMO_CLIPBOARD__ = txtSet;
                    return copiado;
                }

                case 'CLIPBOARD_CLEAR': {
                    try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(''); return true; } catch (_) { return false; }
                }

                case 'DIALOG_DATE': {
                    if (!this.dialogos || typeof this.dialogos.exibirFormularioDeclarativoCompacto !== 'function') return '';
                    const rDt = await this.dialogos.exibirFormularioDeclarativoCompacto({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Selecionar Data'), variaveisLocais),
                        botoes: ['OK', 'Cancel'],
                        campos: [{ variavel: '_dataSel', tipo: 'date', rotulo: this.interpolarTexto(String(passo.mensagem || 'Data'), variaveisLocais) }]
                    }, { _dataSel: this.interpolarTexto(String(passo.valorPadrao || ''), variaveisLocais) });
                    const valDt = (rDt && rDt.valores && rDt.valores._dataSel) || '';
                    if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, valDt, variaveisLocais);
                    if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rDt && rDt.ButtonPressed) || 'Cancel', variaveisLocais);
                    return valDt;
                }

                case 'DIALOG_SELECT_LIST': {
                    if (!this.dialogos || typeof this.dialogos.exibirDialogoSelecaoMovimento !== 'function') return { ButtonPressed: 'OK', SelectedItem: '' };
                    const baseLista = passo.itensVar && Array.isArray(this._obterVariavelNoEscopo(passo.itensVar, null, variaveisLocais))
                        ? this._obterVariavelNoEscopo(passo.itensVar, [], variaveisLocais).slice()
                        : (Array.isArray(passo.opcoes) ? passo.opcoes.slice() : []);
                    const fxRaw = passo.opcoesFixas ? this.interpolarTexto(String(passo.opcoesFixas), variaveisLocais) : '';
                    const fixas = fxRaw ? fxRaw.split(fxRaw.includes('|') ? '|' : ',').map((s) => s.trim()).filter(Boolean) : [];
                    const hRaw = passo.historicoVar ? String(this.obterVariavel(passo.historicoVar, '') || '') : '';
                    const sepH = /\r?\n/.test(hRaw) ? /\r?\n/ : (hRaw.includes('|') ? '|' : ',');
                    const hist = hRaw ? hRaw.split(sepH).map((s) => s.trim()).filter(Boolean).slice(0, Number(passo.limiteHistorico || 5)) : [];
                    const opcoesMontadas = Array.from(new Set(fixas.slice(0, 1).concat(hist, baseLista, fixas.slice(1))));
                    const rSel = await this.dialogos.exibirDialogoSelecaoMovimento({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Selecionar'), variaveisLocais),
                        mensagem: this.interpolarTexto(String(passo.mensagem || ''), variaveisLocais),
                        itens: opcoesMontadas,
                        botoes: passo.botoes ? this.interpolarTexto(String(passo.botoes), variaveisLocais) : '',
                        acaoFechar: passo.acaoFechar ? this.interpolarTexto(String(passo.acaoFechar), variaveisLocais) : ''
                    });
                    if (passo.itemDestino && rSel && rSel.SelectedItem !== undefined) this._definirVariavelNoEscopo(passo.itemDestino, rSel.SelectedItem, variaveisLocais);
                    if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rSel && rSel.ButtonPressed) || 'OK', variaveisLocais);
                    return rSel;
                }

                case 'DIALOG_FORM': {
                    if (!this.dialogos) return { ButtonPressed: 'OK' };
                    const ctxsF = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                    const ctxF = ctxsF.find((c) => c && c.id === this.contextoAtivoId);
                    const defTela = passo.telaId && ctxF && ctxF.telasDialogo && this._obterPropCI(ctxF.telasDialogo, passo.telaId, null);
                    if (defTela && typeof this.dialogos.exibirFormularioDeclarativoCompacto === 'function') {
                        const valsAtual = {};
                        (defTela.campos || []).forEach((cp) => { valsAtual[cp.variavel] = this.obterVariavel(cp.variavel); });
                        const rDecl = await this.dialogos.exibirFormularioDeclarativoCompacto(defTela, valsAtual);
                        if (rDecl && rDecl.valores) {
                            Object.keys(rDecl.valores).forEach((k) => this._definirVariavelNoEscopo(k, rDecl.valores[k], variaveisLocais));
                        }
                        if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rDecl && rDecl.ButtonPressed) || 'OK', variaveisLocais);
                        return rDecl;
                    }
                    /* ADR-020: Diálogos definidos exclusivamente no .md do contexto */
                    const primeiraTela = ctxF && ctxF.telasDialogo ? Object.values(ctxF.telasDialogo)[0] : null;
                    if (primeiraTela && typeof this.dialogos.exibirFormularioDeclarativoCompacto === 'function') {
                        const valsGen = {};
                        (primeiraTela.campos || []).forEach((cp) => { valsGen[cp.variavel] = this.obterVariavel(cp.variavel); });
                        const rGen = await this.dialogos.exibirFormularioDeclarativoCompacto(primeiraTela, valsGen);
                        if (rGen && rGen.valores) Object.keys(rGen.valores).forEach((k) => this._definirVariavelNoEscopo(k, rGen.valores[k], variaveisLocais));
                        if (passo.botaoDestino) this._definirVariavelNoEscopo(passo.botaoDestino, (rGen && rGen.ButtonPressed) || 'OK', variaveisLocais);
                        return rGen;
                    }
                    return { ButtonPressed: 'OK' };
                }

                case 'HOVER_ELEMENT': {
                    if (!this.seletores) return false;
                    const elH = this.seletores.localizarElemento(passo.objeto, variaveisLocais);
                    if (!elH) return false;
                    elH.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
                    elH.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
                    return true;
                }

                case 'CLICK_LINK':
                case 'CLICK_DOWNLOAD': {
                    if (passo.objeto && this.seletores) return Boolean(this.seletores.clicarElemento(passo.objeto, variaveisLocais));
                    const txtRaw = this.interpolarTexto(String(passo.texto || ''), variaveisLocais).trim();
                    if (passo.objetoMenu && this.seletores && typeof this.seletores.clicarTextoCascata === 'function') {
                        const rCasc = this.seletores.clicarTextoCascata(passo.objetoMenu, txtRaw, passo.modo || 'cascata', variaveisLocais);
                        return Boolean(rCasc && rCasc.clicado);
                    }
                    const txtAlvo = txtRaw.toLowerCase();
                    const candidatos = passo.objetoMenu && this.seletores
                        ? this.seletores.localizarTodosElementos(passo.objetoMenu, variaveisLocais)
                        : (typeof document !== 'undefined' ? Array.from(document.querySelectorAll('a, button, [role="menuitem"]')) : []);
                    let rxAlvo = null;
                    const mLit = txtRaw.match(/^\/(.+)\/([a-z]*)$/i);
                    if (mLit || /^\^|\$$|\.\*|\|/.test(txtRaw)) {
                        try { rxAlvo = mLit ? new RegExp(mLit[1], mLit[2] || 'i') : new RegExp(txtRaw, 'i'); } catch (_) { rxAlvo = null; }
                    }
                    const achado = candidatos.find((el) => {
                        const tEl = String(el.textContent || '').trim();
                        return rxAlvo ? rxAlvo.test(tEl) : tEl.toLowerCase().includes(txtAlvo);
                    });
                    if (achado) { achado.click(); return true; }
                    return false;
                }

                case 'SEND_KEYS': {
                    const tecla = this.interpolarTexto(String(passo.tecla || 'Enter'), variaveisLocais);
                    const alvoK = (passo.objeto && this.seletores && this.seletores.localizarElemento(passo.objeto, variaveisLocais)) || (typeof document !== 'undefined' && document.activeElement) || null;
                    if (!alvoK) return false;
                    alvoK.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true }));
                    alvoK.dispatchEvent(new KeyboardEvent('keyup', { key: tecla, bubbles: true }));
                    return true;
                }

                case 'IF_WEB_CONTAINS':
                case 'WAIT_WEB_CONTENT': {
                    const testarConteudoWeb = () => {
                        const temFiltroTxt = Boolean((passo.texto !== undefined && String(passo.texto).trim() !== '') || (passo.regex !== undefined && String(passo.regex).trim() !== ''));
                        if (passo.objeto && temFiltroTxt) {
                            const elsW = this.seletores ? this.seletores.localizarTodosElementos(passo.objeto, variaveisLocais) : [];
                            if (!elsW || elsW.length === 0) return false;
                            const txtObj = elsW.map((e) => String(e.innerText || e.textContent || (e.getAttribute && e.getAttribute('title')) || '')).join('\n');
                            if (passo.regex) {
                                const rxStr = this.interpolarTexto(String(passo.regex), variaveisLocais).trim();
                                try { return new RegExp(rxStr, 'i').test(txtObj); } catch (_) { return false; }
                            }
                            const alvoTxt = this.interpolarTexto(String(passo.texto || ''), variaveisLocais).trim();
                            if (!alvoTxt) return true;
                            const mLit = alvoTxt.match(/^\/(.+)\/([a-z]*)$/i);
                            if (mLit || /^\^|\$$|\.\*/.test(alvoTxt)) {
                                try { return (mLit ? new RegExp(mLit[1], mLit[2] || 'i') : new RegExp(alvoTxt, 'i')).test(txtObj); } catch (_) { return false; }
                            }
                            return txtObj.toLowerCase().includes(alvoTxt.toLowerCase());
                        }
                        return this.avaliarCondicaoDeclarativa({
                            operador: passo.objeto ? 'existeElemento' : 'paginaContemTexto',
                            objeto: passo.objeto,
                            texto: passo.texto,
                            regex: passo.regex
                        }, variaveisLocais);
                    };
                    if (tipo === 'IF_WEB_CONTAINS') {
                        const resW = testarConteudoWeb();
                        if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, resW, variaveisLocais);
                        return resW;
                    }
                    const maxW = Number(passo.timeoutMs) || 10000;
                    if (this.espera && typeof this.espera.aguardarMutacaoDomReativa === 'function') {
                        const rWait = await this.espera.aguardarMutacaoDomReativa(() => testarConteudoWeb(), { timeoutMs: maxW });
                        return Boolean(rWait && rWait.sucesso);
                    }
                    const inicioW = Date.now();
                    while (Date.now() - inicioW < maxW) {
                        if (this.espera && this.espera.abortarAtivo) return false;
                        if (testarConteudoWeb()) return true;
                        await new Promise((r) => setTimeout(r, 250));
                    }
                    return false;
                }

                case 'NAVIGATE_URL': {
                    const uDest = this.interpolarTexto(String(passo.url || ''), variaveisLocais).trim();
                    if (uDest && typeof location !== 'undefined') location.href = uDest;
                    return true;
                }

                case 'CREATE_TAB':
                case 'CLOSE_TAB':
                case 'ATTACH_TAB': {
                    if (!this.ponteAbas) return false;
                    return this.ponteAbas('AUTOMATE_' + tipo, { url: this.interpolarTexto(String(passo.url || ''), variaveisLocais) });
                }

                case 'PARSER_ERROR': {
                    /* ADR-032: Quebra de parser nunca passa em silêncio na execução! */
                    const msgPE = `QUEBRA DE PARSER: ${passo.motivo || 'Instrução malformada'}${passo.codigoBruto ? (' → ' + String(passo.codigoBruto).slice(0, 80)) : ''}`;
                    this.registrarLog('QUEBRA_PARSER', msgPE);
                    this._notificarQuebraParserRuntime({
                        codigo: 'PASSO_QUEBRA_PARSER',
                        contextoId: this.contextoAtivoId || '',
                        linha: passo.linha || 0,
                        mensagem: msgPE,
                        trecho: passo.codigoBruto || ''
                    });
                    throw new Error(msgPE);
                }

                default: {
                    /* ADR-019: Failback de instrução desconhecida -> tenta FFI registrada CI ou avaliador JS/TS */
                    if (this._ponteVmPje && this._ponteVmPje._ffi && this._ponteVmPje._ffi.possui(tipo)) {
                        try {
                            const rFfiDef = await this._ponteVmPje._ffi.invocar(tipo, Array.isArray(passo.argumentos) ? passo.argumentos : [], { contextoId: this.contextoAtivoId });
                            if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, rFfiDef, variaveisLocais);
                            return rFfiDef;
                        } catch (_) { }
                    }
                    if (passo && (passo.expressao || passo.codigo)) {
                        const AvDef = (typeof self !== 'undefined' && self.JusGovJsTsAvaliador) || (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                        if (AvDef) {
                            try {
                                const rAvDef = passo.codigo
                                    ? AvDef.executarBlocoCodigo(passo.codigo, { locais: variaveisLocais, contextoThis: this.variaveis, resolverVar: (n) => this.obterVariavel(n), definirVar: (n, v) => this._definirVariavelNoEscopo(n, v, variaveisLocais) })
                                    : this.avaliarExpressaoFx(passo.expressao, variaveisLocais);
                                if (passo.variavelDestino) this._definirVariavelNoEscopo(passo.variavelDestino, rAvDef, variaveisLocais);
                                return rAvDef;
                            } catch (_) { }
                        }
                    }
                    const msgDesc = `QUEBRA DE PARSER: Ação desconhecida "${tipo || '(vazia)'}" não reconhecida pelo motor.`;
                    this.registrarLog('QUEBRA_PARSER', msgDesc);
                    this._notificarQuebraParserRuntime({
                        codigo: 'ACAO_DESCONHECIDA',
                        contextoId: this.contextoAtivoId || '',
                        mensagem: msgDesc,
                        trecho: JSON.stringify(passo || {}).slice(0, 100)
                    });
                    return null;
                }
            }
        }

        /* ADR-032: Propaga qualquer quebra de parser na execução para Monitor Global, Barra Flutuante e Console */
        _notificarQuebraParserRuntime(detalhe = {}) {
            try {
                const payload = Object.assign({
                    severidade: 'erro',
                    fase: 'parser',
                    contextoId: this.contextoAtivoId || '',
                    ts: Date.now()
                }, detalhe || {});
                if (typeof this.onErroParser === 'function') {
                    try { this.onErroParser(payload); } catch (_) { }
                }
                if (typeof this.onStatus === 'function') {
                    try { this.onStatus({ substatus: `⛔ ${payload.mensagem || 'Quebra de parser'}`, detalhe: payload.trecho || '', contexto: this._obterNomeContextoAtivo() }, `⛔ ${payload.mensagem || 'Quebra de parser'}`); } catch (_) { }
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO', diagnostico: payload }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                }
            } catch (_) { }
        }

        /**
         * Executa uma sequencia de passos declarativos de um fluxo pelo seu ID em `fluxosDeclarativos`
         * ou passando diretamente um objeto `{ passos: [...] }`.
         * @param {string|Object} idOuFluxo
         * @param {Object} [variaveisLocais]
         * @returns {Promise<{sucesso: boolean, passosExecutados: number, ultimoResultado: any}>}
         */
        /**
         * Verifica se uma URL corresponde a pelo menos um padrao da lista `urlsAlvo` (suporta wildcard `*` e prefixo).
         * Garante que comandos nunca rodem fora dos sites/contextos configurados.
         * @param {string} urlAtual
         * @param {string[]} urlsAlvo
         * @returns {boolean}
         */
        _obterIdDonoSemaforo() {
            if (!this._idDonoSemaforo) {
                this._idDonoSemaforo = 'worker_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
            }
            return this._idDonoSemaforo;
        }

        _registrarTarefaParalela(nome, paiId = null) {
            this._seqTarefaParalela = (this._seqTarefaParalela || 0) + 1;
            const id = 'tp_' + this._seqTarefaParalela;
            const no = {
                id,
                nome: String(nome || 'tarefa'),
                paiId: paiId || null,
                filhos: new Set(),
                abortada: false,
                concluida: false,
                criadaEm: Date.now()
            };
            this._arvoreTarefasParalelas.set(id, no);
            if (paiId && this._arvoreTarefasParalelas.has(paiId)) {
                this._arvoreTarefasParalelas.get(paiId).filhos.add(id);
            }
            return no;
        }

        _concluirTarefaParalela(id) {
            const no = this._arvoreTarefasParalelas.get(id);
            if (!no) return;
            no.concluida = true;
            // Cancela quaisquer filhos ainda ativos ao concluir o pai (garantia zero filhos orfaos)
            if (no.filhos && no.filhos.size > 0) {
                no.filhos.forEach((fId) => this.cancelarArvoreTarefasParalelas(fId));
            }
            if (no.paiId && this._arvoreTarefasParalelas.has(no.paiId)) {
                this._arvoreTarefasParalelas.get(no.paiId).filhos.delete(id);
            }
            this._arvoreTarefasParalelas.delete(id);
        }

        cancelarArvoreTarefasParalelas(tarefaId = null) {
            if (!this._arvoreTarefasParalelas || this._arvoreTarefasParalelas.size === 0) return 0;
            let canceladas = 0;
            const cancelarNo = (id) => {
                const no = this._arvoreTarefasParalelas.get(id);
                if (!no) return;
                no.abortada = true;
                canceladas++;
                if (no.filhos && no.filhos.size > 0) {
                    Array.from(no.filhos).forEach((fId) => cancelarNo(fId));
                }
            };
            if (tarefaId) {
                cancelarNo(tarefaId);
            } else {
                Array.from(this._arvoreTarefasParalelas.keys()).forEach((k) => cancelarNo(k));
            }
            return canceladas;
        }

        _resolverNomeGlobalPorApelido(nomeOuApelido) {
            const nm = String(nomeOuApelido || '').trim();
            if (!nm || !this.dadosAutomate) return nm;
            const ctxs = [].concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const ctx = ctxs.find((c) => c && c.id === this.contextoAtivoId);
            const assocs = (ctx && Array.isArray(ctx.variaveisGlobaisAssociadas)) ? ctx.variaveisGlobaisAssociadas : [];
            const achou = assocs.find((a) => a && a.apelido === nm && a.globalNome);
            return achou ? String(achou.globalNome).trim() : nm;
        }

        /**
         * Primitiva generica (FEAT-115): le os estados declarados em `subtela.estadosSubtela` no JSON
         * e atualiza as variaveis correspondentes do motor sem nenhuma logica especifica hardcoded.
         */
        lerEstadosSubtela(subtelaId = '', docRef = null) {
            const doc = docRef || (typeof document !== 'undefined' ? document : null);
            const ctxs = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const ctx = ctxs.find((c) => c && c.id === this.contextoAtivoId);
            const subtelas = (ctx && Array.isArray(ctx.subtelas)) ? ctx.subtelas : [];
            const urlPag = typeof location !== 'undefined' ? String(location.href || '') : '';
            const titPag = doc ? String(doc.title || '') : '';
            const casarSubtela = (s) => {
                if (!s) return { ok: false, valorTitulo: '' };
                const rts = (Array.isArray(s.rotas) ? s.rotas : []).map((r) => String(r || '').trim()).filter(Boolean);
                const tits = (Array.isArray(s.titulos) ? s.titulos : (s.tituloPadrao ? [s.tituloPadrao] : [])).map((t) => String(t || '').trim()).filter(Boolean);
                if (rts.length === 0 && tits.length === 0) return { ok: false, valorTitulo: '' };
                const okUrl = rts.length > 0 ? (Boolean(urlPag) && this.urlCorrespondePadroes(urlPag, rts, this.contextoAtivoId)) : true;
                const resTit = tits.length > 0 ? this._casarTituloSubtelaMotor(titPag, tits) : { ok: true, valor: '' };
                return { ok: okUrl && resTit.ok, valorTitulo: (tits.length > 0 && resTit.ok) ? resTit.valor : '' };
            };
            const mapaSubs = new Map(subtelas.filter((s) => s && s.id).map((s) => [s.id, s]));
            const profSub = (s) => {
                let p = 0, c = s; const v = new Set();
                while (c && c.paiSubtelaId && mapaSubs.has(c.paiSubtelaId) && !v.has(c.id)) { v.add(c.id); p++; c = mapaSubs.get(c.paiSubtelaId); }
                return p;
            };
            const st = subtelaId
                ? subtelas.find((s) => s && (s.id === subtelaId || s.nome === subtelaId))
                : subtelas.filter((s) => casarSubtela(s).ok).sort((a, b) => profSub(b) - profSub(a))[0];
            const resultado = {};
            if (!st) return { subtelaId: subtelaId || '', estados: resultado };
            const cadeia = [];
            let curSt = st; const visSt = new Set();
            while (curSt && curSt.id && !visSt.has(curSt.id)) {
                visSt.add(curSt.id); cadeia.unshift(curSt);
                curSt = (curSt.paiSubtelaId && mapaSubs.has(curSt.paiSubtelaId)) ? mapaSubs.get(curSt.paiSubtelaId) : null;
            }
            cadeia.forEach((noSt) => {
                const resMatchSt = casarSubtela(noSt);
                if (resMatchSt.valorTitulo) {
                    resultado._TituloMatch = resMatchSt.valorTitulo;
                    if (noSt.variavelRetornoTitulo) { this._definirVariavelNoEscopo(noSt.variavelRetornoTitulo, resMatchSt.valorTitulo, variaveisLocais); resultado[noSt.variavelRetornoTitulo] = resMatchSt.valorTitulo; }
                }
                if (!Array.isArray(noSt.estadosSubtela)) return;
                noSt.estadosSubtela.forEach((est) => {
                    if (!est || !est.id) return;
                    let bruto = '';
                    const fonte = String(est.fonte || 'objeto_dom').toLowerCase();
                    if (fonte === 'titulo_documento') bruto = doc ? String(doc.title || '') : '';
                    else if (fonte === 'url_atual') bruto = typeof location !== 'undefined' ? String(location.href || '') : '';
                    else if (fonte === 'variavel') bruto = String(this.obterVariavel(est.objeto || est.variavelOrigem || '', '') || '');
                    else if (this.seletores && est.objeto) {
                        const el = this.seletores.localizar(est.objeto, doc);
                        bruto = el ? String(el.value !== undefined && el.value !== '' ? el.value : (el.textContent || '')).trim() : '';
                    }
                    let finalVal = bruto;
                    if (est.regex && bruto) { try { const m = bruto.match(new RegExp(est.regex)); if (m) finalVal = m[Number(est.grupo) || 1] || m[0] || ''; } catch (_) { } }
                    resultado[est.id] = finalVal;
                    const nomeVar = String(est.variavel || est.id).trim();
                    if (nomeVar) this._definirVariavelNoEscopo(nomeVar, finalVal, variaveisLocais);
                });
            });
            return { subtelaId: st.id, estados: resultado };
        }

        _resolverTimeoutEsperaVarMs(passo, cfgSem = {}) {
            if (passo && passo.esperaSeg !== undefined && passo.esperaSeg !== '' && Number.isFinite(Number(passo.esperaSeg))) {
                const s = Number(passo.esperaSeg);
                return s < 0 ? -1 : Math.round(s * 1000);
            }
            if (passo && passo.timeoutMs !== undefined && Number.isFinite(Number(passo.timeoutMs))) {
                return Number(passo.timeoutMs);
            }
            if (cfgSem && typeof cfgSem.esperaSeg === 'number' && Number.isFinite(cfgSem.esperaSeg)) {
                return cfgSem.esperaSeg < 0 ? -1 : Math.round(cfgSem.esperaSeg * 1000);
            }
            if (cfgSem && cfgSem.timeoutMs !== undefined && Number.isFinite(Number(cfgSem.timeoutMs))) {
                return Number(cfgSem.timeoutMs);
            }
            return -1;
        }

        _resolverTempoBloqueioVarMs(passo, cfgSem = {}) {
            if (passo && passo.tempoBloqueioSeg !== undefined && Number.isFinite(Number(passo.tempoBloqueioSeg)) && Number(passo.tempoBloqueioSeg) > 0) {
                return Math.round(Number(passo.tempoBloqueioSeg) * 1000);
            }
            if (passo && passo.leaseMs !== undefined && Number.isFinite(Number(passo.leaseMs)) && Number(passo.leaseMs) > 0) {
                return Number(passo.leaseMs);
            }
            if (cfgSem && typeof cfgSem.tempoBloqueioSeg === 'number' && cfgSem.tempoBloqueioSeg > 0) {
                return Math.round(cfgSem.tempoBloqueioSeg * 1000);
            }
            if (cfgSem && Number(cfgSem.leaseMs) > 0) {
                return Number(cfgSem.leaseMs);
            }
            return 15000;
        }

        _registrarMetadadosVariavelNoEstado(nomeVar, variavelDestino, variavelMetadados, resp) {
            if (!resp) return;
            const prefixos = [nomeVar];
            if (variavelDestino) {
                this._definirVariavelNoEscopo(variavelDestino, resp.valor, variaveisLocais);
                if (variavelDestino !== nomeVar) prefixos.push(variavelDestino);
            }
            prefixos.forEach((p) => {
                if (!p) return;
                this._definirVariavelNoEscopo(p + '_dataMudanca', resp.dataMudanca || '', variaveisLocais);
                this._definirVariavelNoEscopo(p + '_dataMudancaLocal', resp.dataMudancaLocal || '', variaveisLocais);
                this._definirVariavelNoEscopo(p + '_atualizadoEm', resp.atualizadoEm || 0, variaveisLocais);
                this._definirVariavelNoEscopo(p + '_versao', resp.versao || 0, variaveisLocais);
                this._definirVariavelNoEscopo(p + '_autor', resp.autorUltimaMudanca || '', variaveisLocais);
                this._definirVariavelNoEscopo(p + '_esperouMs', resp.esperouMs || 0, variaveisLocais);
            });
            if (variavelMetadados) {
                this._definirVariavelNoEscopo(variavelMetadados, {
                    valor: resp.valor,
                    valorAnterior: resp.valorAnterior,
                    versao: resp.versao,
                    atualizadoEm: resp.atualizadoEm,
                    dataMudanca: resp.dataMudanca,
                    dataMudancaLocal: resp.dataMudancaLocal,
                    autorUltimaMudanca: resp.autorUltimaMudanca,
                    esperouMs: resp.esperouMs,
                    mudou: Boolean(resp.mudou),
                    totalLeituras: resp.totalLeituras,
                    totalEscritas: resp.totalEscritas
                }, variaveisLocais);
            }
        }

        _buscarDefinicaoVarSemaforo(escopo, nomeVar) {
            if (!nomeVar || !this.dadosAutomate) return null;
            if (escopo === 'global') {
                const usr = Array.isArray(this.dadosAutomate.globaisUsuario) ? this.dadosAutomate.globaisUsuario : [];
                const int = Array.isArray(this.dadosAutomate.variaveisGlobaisPreDefinidas) ? this.dadosAutomate.variaveisGlobaisPreDefinidas : [];
                const achouInt = int.find((g) => g && g.nome === nomeVar);
                const achouUsr = usr.find((g) => g && g.nome === nomeVar);
                if (achouInt && achouUsr) {
                    return Object.assign({}, achouInt, achouUsr, {
                        semaforo: Object.assign({}, achouInt.semaforo || {}, achouUsr.semaforo || {})
                    });
                }
                return achouUsr || achouInt || null;
            }
            const ctxs = []
                .concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                .concat(Array.isArray(this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const ctx = ctxs.find((c) => c && c.id === this.contextoAtivoId);
            const internas = (ctx && Array.isArray(ctx.variaveisInternasSemaforo)) ? ctx.variaveisInternasSemaforo : [];
            return internas.find((v) => v && v.nome === nomeVar) || null;
        }

        _obterUrlsBaseContexto(contextoId) {
            const id = String(contextoId || this.contextoAtivoId || 'padrao');
            const listas = []
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const ctx = listas.find((c) => c && c.id === id);
            return (ctx && Array.isArray(ctx.urlsBase)) ? ctx.urlsBase : [];
        }

        _casarPadraoFlexivelMotor(texto, padraoBruto) {
            const t = String(texto || '');
            const p = String(padraoBruto || '').trim();
            if (!p) return { ok: false, valor: '' };
            const mLit = p.match(/^\/(.+)\/([a-z]*)$/i);
            const ehRegex = Boolean(mLit) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(p);
            if (ehRegex) {
                try {
                    const rx = mLit ? new RegExp(mLit[1], mLit[2] || 'i') : new RegExp(p, 'i');
                    const m = t.match(rx);
                    return m ? { ok: true, valor: (m[1] !== undefined ? m[1] : m[0]) } : { ok: false, valor: '' };
                } catch (_) {
                    return { ok: false, valor: '' };
                }
            }
            if (p.indexOf('*') === -1 && p.indexOf('?') === -1) {
                const ok = t.toLowerCase().startsWith(p.toLowerCase()) || t.toLowerCase().includes(p.toLowerCase());
                return { ok, valor: ok ? t : '' };
            }
            try {
                const rxStr = '^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$';
                const ok = new RegExp(rxStr, 'i').test(t);
                return { ok, valor: ok ? t : '' };
            } catch (_) {
                return { ok: false, valor: '' };
            }
        }

        _casarPadraoWildcard(texto, padrao) {
            return this._casarPadraoFlexivelMotor(texto, padrao).ok;
        }

        _casarTituloSubtelaMotor(tituloAtual, padroesTitulo) {
            const tit = String(tituloAtual || '').trim();
            const lista = Array.isArray(padroesTitulo) ? padroesTitulo : String(padroesTitulo || '').split('|');
            for (let i = 0; i < lista.length; i++) {
                const res = this._casarPadraoFlexivelMotor(tit, lista[i]);
                if (res.ok) return res;
            }
            return { ok: false, valor: '' };
        }

        urlCorrespondePadroes(urlAtual, urlsAlvo, contextoId = '') {
            const url = String(urlAtual || '').trim();
            if (!url || !Array.isArray(urlsAlvo) || urlsAlvo.length === 0) return false;

            const basesCtx = this._obterUrlsBaseContexto(contextoId);
            let caminhoRelativo = '';
            let pertenceBaseCtx = basesCtx.length === 0;
            try {
                const uObj = new URL(url);
                caminhoRelativo = (uObj.pathname || '/') + (uObj.search || '') + (uObj.hash || '');
                if (basesCtx.length > 0) {
                    pertenceBaseCtx = basesCtx.some((b) => {
                        const baseLimpa = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                        return baseLimpa && url.toLowerCase().startsWith(baseLimpa);
                    });
                }
            } catch (_) {
                caminhoRelativo = url;
            }

            const idxQ = url.indexOf('?');
            const urlAteQ = idxQ >= 0 ? url.slice(0, idxQ + 1) : url;
            const idxQRel = caminhoRelativo.indexOf('?');
            const camAteQ = idxQRel >= 0 ? caminhoRelativo.slice(0, idxQRel + 1) : caminhoRelativo;

            return urlsAlvo.some((padraoBruto) => {
                const padrao = String(padraoBruto || '').trim();
                if (!padrao) return false;
                if (padrao === '*' || padrao === '/*') return pertenceBaseCtx;
                const padraoExigeQuery = /\?[^*]+/.test(padrao);
                const urlAlvoComp = padraoExigeQuery ? url : urlAteQ;
                const camAlvoComp = padraoExigeQuery ? caminhoRelativo : camAteQ;
                const ehRegexLit = /^\/.+\/[a-z]*$/i.test(padrao) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(padrao);
                if (/^https?:\/\//i.test(padrao) || ehRegexLit) return this._casarPadraoWildcard(urlAlvoComp, padrao) || this._casarPadraoWildcard(url, padrao);
                if (basesCtx.length > 0) {
                    const combOk = basesCtx.some((b) => {
                        const bl = String(b || '').trim().replace(/\/+$/, '');
                        if (!bl) return false;
                        const comb = bl + (padrao.startsWith('/') ? padrao : ('/' + padrao));
                        return this._casarPadraoWildcard(urlAlvoComp, comb) || this._casarPadraoWildcard(url, comb);
                    });
                    if (combOk) return true;
                }
                if (!pertenceBaseCtx) return false;
                return this._casarPadraoWildcard(camAlvoComp, padrao) || this._casarPadraoWildcard(caminhoRelativo, padrao);
            }) || Boolean(
                this._urlTopoAba &&
                this._urlTopoAba !== url &&
                /* ADR-051 / ROOT-21: Herança de URL do topo em subframe ocorre apenas quando o subframe não corresponde a outra subtela dedicada */
                this.urlCorrespondePadroes(this._urlTopoAba, urlsAlvo, contextoId)
            );
        }

        /**
         * Executa todos os comandos ativos do Banco de Dados JSON (`comandosInternos` + `comandosUsuario`)
         * que correspondam ao `gatilho` e cujo escopo `urlsAlvo` inclua `urlAtual`.
         * @param {string} gatilho
         * @param {string} urlAtual
         * @param {Object} [variaveisIniciais]
         * @returns {Promise<{executados: number, comandos: string[]}>}
         */
        _casarPadraoTextoOuRegex(valorAtual, padraoDeclarado) {
            const pad = String(padraoDeclarado || '').trim();
            if (!pad) return true;
            const val = String(valorAtual || '').trim();
            if (pad.startsWith('/') && pad.lastIndexOf('/') > 0) {
                const pUlt = pad.lastIndexOf('/');
                try { return new RegExp(pad.slice(1, pUlt), pad.slice(pUlt + 1) || 'i').test(val); } catch (_) { return false; }
            }
            return pad.split('|').map((s) => s.trim()).filter(Boolean).some((item) => val.toLowerCase().includes(item.toLowerCase()));
        }

        /**
         * Filtro Reativo Multi-Paradigma: verifica se um comando atende declarativamente
         * as condicoes de Tarefa, Movimento, Existencia/Ausencia de Objetos DOM e Strings na Pagina.
         */
        _atendeFiltrosReativosComando(cmd, variaveisIniciais = {}) {
            if (!cmd) return false;
            if (cmd.quandoTarefa || cmd.quandoMovimento) {
                this.lerEstadosSubtela(cmd.subtelaId || '');
            }
            if (cmd.quandoTarefa) {
                const tarAtual = variaveisIniciais._Tarefa_Agora_Listagem || this.obterVariavel('_Tarefa_Agora_Listagem') || this.obterVariavel('_Tarefa_Agora_TXT') || this.obterVariavel('_Tarefa_Agora_Tarefa') || '';
                if (!this._casarPadraoTextoOuRegex(tarAtual, cmd.quandoTarefa)) return false;
            }
            if (cmd.quandoMovimento) {
                const movAtual = variaveisIniciais.v_Movimento_Selecionado || this.obterVariavel('v_Movimento_Selecionado') || '';
                if (!this._casarPadraoTextoOuRegex(movAtual, cmd.quandoMovimento)) return false;
            }
            if (cmd.quandoObjetoExiste && this.seletores) {
                const idsExigidos = String(cmd.quandoObjetoExiste).split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                if (idsExigidos.some((idObj) => !this.seletores.contemElemento(idObj, variaveisIniciais))) return false;
            }
            if (cmd.quandoObjetoAusente && this.seletores) {
                const idsProibidos = String(cmd.quandoObjetoAusente).split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                if (idsProibidos.some((idObj) => this.seletores.contemElemento(idObj, variaveisIniciais))) return false;
            }
            this.sincronizarVariaveisVinculadasDom('avaliacao', null, variaveisIniciais);
            if (cmd.quandoTituloPagina) {
                const titAtual = (this.seletores && typeof this.seletores.obterTituloPagina === 'function') ? this.seletores.obterTituloPagina() : String((typeof document !== 'undefined' && document.title) || '');
                if (!this._casarPadraoTextoOuRegex(titAtual, cmd.quandoTituloPagina)) return false;
            }
            if (cmd.quandoObjetoNumero && this.seletores) {
                const idsNum = String(cmd.quandoObjetoNumero).split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                if (idsNum.some((idN) => this.seletores.obterDetalheElemento(idN, 'hasnumber', variaveisIniciais) !== 'true')) return false;
            }
            if (cmd.quandoFrame) {
                const infoFr = String((variaveisIniciais && (variaveisIniciais._Frame_Seletor || variaveisIniciais._Frame_Url)) || '');
                const docFr = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                let frameOk = infoFr ? this._casarPadraoTextoOuRegex(infoFr, cmd.quandoFrame) : false;
                if (!frameOk && docFr && typeof docFr.querySelector === 'function') {
                    try { frameOk = Boolean(docFr.querySelector(cmd.quandoFrame)); } catch (_) { frameOk = false; }
                }
                if (!frameOk) return false;
            }
            if (cmd.quandoObjetoEvento && variaveisIniciais && variaveisIniciais._Evento_Alvo_Elemento && this.seletores) {
                const idsEv = String(cmd.quandoObjetoEvento).split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                const elEv = variaveisIniciais._Evento_Alvo_Elemento;
                const bateuEv = idsEv.some((idE) => this.seletores.localizarTodosElementos(idE, variaveisIniciais).some((cand) => cand === elEv || (cand.contains && cand.contains(elEv))));
                if (!bateuEv) return false;
            }
            if (cmd.quandoTextoPagina || cmd.quandoNaoTextoPagina) {
                const doc = (this.seletores && this.seletores.documentoRaiz) || (typeof document !== 'undefined' ? document : null);
                const txtPag = String((doc && doc.body && doc.body.textContent) || '');
                if (cmd.quandoTextoPagina && !this._casarPadraoTextoOuRegex(txtPag, cmd.quandoTextoPagina)) return false;
                if (cmd.quandoNaoTextoPagina && this._casarPadraoTextoOuRegex(txtPag, cmd.quandoNaoTextoPagina)) return false;
            }
            return true;
        }

        _estaContextoHabilitado(contextoId = '') {
            const id = String(contextoId || '').trim();
            if (!id) return true;
            const base = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [];
            const usr = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : [];
            const uDef = usr.find((c) => c && c.id === id);
            if (uDef && uDef.habilitado === false) return false;
            if (uDef && uDef.habilitado === true) return true;
            const bDef = base.find((c) => c && c.id === id);
            if (bDef && bDef.habilitado === false) return false;
            return true;
        }

        async _executarUnicoComandoBD(cmd, gatilho, urlAtual, variaveisIniciais) {
            const passos = Array.isArray(cmd.passos) ? cmd.passos : [];
            if (passos.length === 0) return false;
            // Primitiva generica declarativa: `executarUmaVezPor` (ex.: "${_Processo_Agora_Tarefa_N}" ou qualquer variavel do JSON)
            if (cmd.executarUmaVezPor) {
                const chaveDedup = this.interpolarTexto(String(cmd.executarUmaVezPor), variaveisIniciais || {}).trim();
                if (chaveDedup) {
                    let mapaDedup = null;
                    try {
                        const topo = (typeof window !== 'undefined' && window.top) ? window.top : null;
                        if (topo) {
                            if (!topo.__jusgovAutomateDedupCmd) topo.__jusgovAutomateDedupCmd = {};
                            mapaDedup = topo.__jusgovAutomateDedupCmd;
                        }
                    } catch (_) { mapaDedup = null; }
                    if (!mapaDedup) {
                        if (!this._mapaDedupCmdLocal) this._mapaDedupCmdLocal = {};
                        mapaDedup = this._mapaDedupCmdLocal;
                    }
                    const idDedup = String(cmd.contextoId || this.contextoAtivoId || '') + '::' + String(cmd.id || cmd.nome || '');
                    if (mapaDedup[idDedup] === chaveDedup) return false;
                    mapaDedup[idDedup] = chaveDedup;
                }
            }
            const ctxAnterior = this.contextoAtivoId;
            const ctxExecId = String(cmd.contextoId || this.contextoAtivoId || '');
            this.contextoAtivoId = ctxExecId;
            const ecIni = this.obterEstadoContexto(ctxExecId);
            if (ecIni) { const mV = Object.assign({}, ecIni.variaveis || {}, ecIni.vars || {}); ecIni.vars = mV; Object.keys(mV).forEach((k) => { if (this.variaveis[k] === undefined) this.variaveis[k] = mV[k]; }); }
            if (this.seletores && this.dadosAutomate) { const cs = [].concat(this.dadosAutomate.contextos || []).concat(this.dadosAutomate.contextosUsuario || []); const dC = cs.find((x) => x && x.id === ctxExecId); if (dC && dC.repositorioObjetos) this.seletores.definirRepositorioObjetos(dC.repositorioObjetos, false); }
            variaveisIniciais = Object.assign({}, variaveisIniciais || {}, { __contextoExecId: ctxExecId });
            const frameExec = {
                id: String(cmd.id || ''),
                rotulo: this._extrairRotuloFluxoGenerico(cmd),                contexto: this._obterNomeContextoAtivo(this.contextoAtivoId),
                subtela: String(cmd.subtelaId || ''),
                gatilho: String(cmd.gatilho || gatilho || ''),
                caminhoPasso: ''
            };
            const idCmdUnico = String(cmd.id || cmd.nome || '').trim();
            const emRamoPar = Boolean(variaveisIniciais && variaveisIniciais.__emRamoParalelo);
            let chaveDedupExec = '';
            if (cmd.executarUmaVezPor && idCmdUnico) {
                chaveDedupExec = this.interpolarTexto(String(cmd.executarUmaVezPor), variaveisIniciais).trim();
                if (chaveDedupExec && this._ultimaChaveExecCmd && this._ultimaChaveExecCmd.get(idCmdUnico) === chaveDedupExec) {
                    this.contextoAtivoId = ctxAnterior;
                    return false;
                }
            }
            if (idCmdUnico && cmd.concorrencia !== 'paralela' && this._comandosEmCurso && this._comandosEmCurso.has(idCmdUnico)) {
                this.contextoAtivoId = ctxAnterior;
                return false;
            }
            if (idCmdUnico && this._comandosEmCurso) this._comandosEmCurso.set(idCmdUnico, Date.now());
            if (idCmdUnico && chaveDedupExec && this._ultimaChaveExecCmd) this._ultimaChaveExecCmd.set(idCmdUnico, chaveDedupExec);

            if (!emRamoPar) this._pilhaFluxosExecucao.push(frameExec);
            const fiberCmdId = 'cmd_' + (++this._seqFiberExec);
            variaveisIniciais = Object.assign({}, variaveisIniciais, { __fiberExecId: fiberCmdId });
            this._rotinasAtivasMap.set(fiberCmdId, {
                execId: fiberCmdId,
                rotinaId: frameExec.id,
                rotinaNome: frameExec.rotulo || frameExec.id,
                subtela: frameExec.subtela,
                caminhoPasso: `1/${passos.length}`,
                instrucaoAtual: passos[0] ? this._resumirInstrucaoPasso(passos[0]) : '',
                ehParalelo: emRamoPar || Boolean(cmd.execucaoParalela),
                ramoRotulo: (variaveisIniciais && variaveisIniciais.__ramoRotulo) || (gatilho && gatilho !== 'manual' ? `[${gatilho}]` : ''),
                ts: Date.now()
            });
            const noRaizCmd = this._registrarTarefaParalela('CMD:' + (cmd.id || cmd.nome || 'fluxo'), this._pilhaTarefasParalelas.length > 0 ? this._pilhaTarefasParalelas[this._pilhaTarefasParalelas.length - 1] : null);
            this._pilhaTarefasParalelas.push(noRaizCmd.id);
            try {
                const locaisCmdSet = new Set();
                if (Array.isArray(cmd.variaveisLocais)) {
                    cmd.variaveisLocais.forEach((vl) => {
                        const nmL = String((vl && vl.nome) || '').trim().replace(/^this\./, '');
                        if (!nmL) return;
                        locaisCmdSet.add(nmL);
                        if (!Object.prototype.hasOwnProperty.call(variaveisIniciais, nmL)) {
                            let valL = vl.valor !== undefined ? vl.valor : '';
                            if (vl.tipo === 'number') valL = Number(valL) || 0;
                            else if (vl.tipo === 'boolean') valL = (valL === true || valL === 'true' || valL === '1');
                            variaveisIniciais[nmL] = valL;
                        }
                    });
                }
                if (typeof cmd.parametrosEntrada === 'string' && cmd.parametrosEntrada.trim()) {
                    cmd.parametrosEntrada.split(',').forEach((seg) => {
                        const limpo = seg.trim();
                        if (!limpo) return;
                        const idxEq = limpo.indexOf('=');
                        const cabParam = (idxEq >= 0 ? limpo.slice(0, idxEq) : limpo).trim().replace(/^\.\.\./, '').replace(/^\$|^this\./i, '');
                        const [nmBruto, tpBruto] = cabParam.split(':').map((x) => x.trim());
                        const ehOpcional = nmBruto.endsWith('?');
                        const nmP = nmBruto.replace(/\?$/, '').trim();
                        if (!nmP) return;
                        locaisCmdSet.add(nmP);
                        if (!Object.prototype.hasOwnProperty.call(variaveisIniciais, nmP)) {
                            if (idxEq >= 0) {
                                let vDef = limpo.slice(idxEq + 1).trim().replace(/^["']|["']$/g, '');
                                const tpLow = String(tpBruto || '').toLowerCase();
                                if (tpLow === 'number') vDef = Number(vDef) || 0;
                                else if (tpLow === 'boolean') vDef = (vDef === 'true' || vDef === '1');
                                variaveisIniciais[nmP] = vDef;
                            } else if (ehOpcional) {
                                variaveisIniciais[nmP] = undefined;
                            }
                        }
                    });
                }
                if (locaisCmdSet.size > 0) variaveisIniciais.__locaisDeclaradas = locaisCmdSet;
                if (variaveisIniciais && typeof variaveisIniciais === 'object') {
                    Object.keys(variaveisIniciais).forEach((k) => {
                        if (!k.startsWith('__') && !locaisCmdSet.has(k)) this._definirVariavelNoEscopo(k, variaveisIniciais[k], variaveisLocais);
                    });
                }
                const _tIniCmdVm = Date.now();
                if (this._ponteVmPje) {
                    this._ponteVmPje.enviarHeartbeatWatchdog(ctxExecId, cmd.id || cmd.nome || 'cmd');
                }
                if (Array.isArray(cmd._errosParser) && cmd._errosParser.length > 0) {
                    const primeiroP = cmd._errosParser[0];
                    this._notificarQuebraParserRuntime({
                        codigo: primeiroP.codigo || 'QUEBRA_PARSER_ROTINA',
                        alvoTipo: 'comando',
                        alvoId: cmd.id,
                        alvoNome: cmd.nome || cmd.id,
                        linha: primeiroP.linha || 1,
                        mensagem: `Rotina "${cmd.nome || cmd.id}" contém ${cmd._errosParser.length} quebra(s) de parser: ${primeiroP.mensagem || ''}`
                    });
                }
                this.registrarLog(frameExec.rotulo || cmd.id, '▶ Iniciando (' + (gatilho || 'manual') + ')');

                /* ARQ-29: Execucao opcional pela VM Bytecode (hibrido_vm / vm_bytecode) com fallback seguro ao declarativo */
                let executouViaVm = false;
                if (this._ponteVmPje && this._ponteVmPje.ehComandoElegivelParaVm(cmd)) {
                    const resVm = await this._ponteVmPje.tentarExecutarNaVm(cmd, ctxExecId);
                    if (resVm && resVm.usouVm) {
                        executouViaVm = true;
                        if (!resVm.ok) {
                            throw Object.assign(new Error(resVm.erro || 'Falha no Interpretador AST / Motor Híbrido'), { codigo: resVm.codigoErro || 'AST_MOTOR_ERRO' });
                        }
                    }
                }
                if (!executouViaVm) {
                    await this._executarSequenciaPassosComLabels(passos, variaveisIniciais, (j, tot) => {
                        frameExec.caminhoPasso = `${j + 1}/${tot}`;
                        const regF = this._rotinasAtivasMap.get(fiberCmdId);
                        if (regF) regF.caminhoPasso = `${j + 1}/${tot}`;
                    });
                }
                this._rotinasAtivasMap.delete(fiberCmdId);
                this.registrarLog(frameExec.rotulo || cmd.id, executouViaVm ? '✓ Concluído (VM)' : '✓ Concluído');
                if (this._ponteVmPje) {
                    const autoCuraUsada = Boolean(this.seletores && typeof this.seletores.consumirSinalAutoCuraUsada === 'function' && this.seletores.consumirSinalAutoCuraUsada());
                    this._ponteVmPje.reportarResultadoAoMonitor({
                        contextoId: ctxExecId,
                        rotina: String(cmd.id || cmd.nome || 'cmd'),
                        alvo: String(this.obterVariavel('_Alvo_Atual', '') || ''),
                        sucesso: true,
                        duracaoMs: Math.max(0, Date.now() - _tIniCmdVm),
                        autoCuraUsada
                    });
                }
                return true;
            } catch (sinalOuErro) {
                this._rotinasAtivasMap.delete(fiberCmdId);
                const ehSinalNormal = Boolean(sinalOuErro && (sinalOuErro.__jusgovReturnSignal || sinalOuErro.__jusgovStopFlowSignal));
                if (!ehSinalNormal) {
                    const msgErr = String(sinalOuErro && sinalOuErro.message ? sinalOuErro.message : sinalOuErro);
                    this.registrarLog('AntiAbortCmd', `Comando ${cmd.id} encerrado por erro: ${msgErr}`);
                    if (this._ponteVmPje) {
                        this._ponteVmPje.reportarResultadoAoMonitor({
                            contextoId: ctxExecId,
                            rotina: String(cmd.id || cmd.nome || 'cmd'),
                            sucesso: false,
                            codigoErro: String((sinalOuErro && sinalOuErro.codigo) || 'ERR_CMD'),
                            mensagem: msgErr
                        });
                    }
                }
                return false;
            } finally {
                if (idCmdUnico && this._comandosEmCurso) this._comandosEmCurso.delete(idCmdUnico);
                this._rotinasAtivasMap.delete(fiberCmdId);
                this._emitirTelemetriaMotor(null);
                this.cancelarArvoreTarefasParalelas(noRaizCmd.id);
                this._concluirTarefaParalela(noRaizCmd.id);
                const posRaiz = this._pilhaTarefasParalelas.lastIndexOf(noRaizCmd.id);
                if (posRaiz >= 0) this._pilhaTarefasParalelas.splice(posRaiz, 1);
                if (!emRamoPar) {
                    const posFlx = this._pilhaFluxosExecucao.lastIndexOf(frameExec);
                    if (posFlx >= 0) this._pilhaFluxosExecucao.splice(posFlx, 1);
                }
                this.contextoAtivoId = ctxAnterior;
                await this._liberarSemaforosPendentesFluxo();
            }
        }

        async executarComandosPorGatilho(gatilho, urlAtual, variaveisIniciais = {}) {
            if (!gatilho || !urlAtual) return { executados: 0, comandos: [] };
            if (variaveisIniciais && typeof variaveisIniciais === 'object') {
                Object.keys(variaveisIniciais).forEach((k) => this._definirVariavelNoEscopo(k, variaveisIniciais[k], variaveisLocais));
            }
            const internos = Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosInternos)
                ? this.dadosAutomate.comandosInternos : [];
            const usuario = Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosUsuario)
                ? this.dadosAutomate.comandosUsuario : [];
            const todos = internos.concat(usuario);

            const docTitAtual = (this.seletores && typeof this.seletores.obterTituloPagina === 'function')
                ? this.seletores.obterTituloPagina()
                : String((typeof document !== 'undefined' && document.title) || '');
            const cacheHierCtx = new Map();
            const resolverHierarquiaCtx = (ctxId) => {
                if (cacheHierCtx.has(ctxId)) return cacheHierCtx.get(ctxId);
                const listas = []
                    .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : [])
                    .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
                const ctxDef = listas.find((c) => c && c.id === ctxId);
                const subs = (ctxDef && Array.isArray(ctxDef.subtelas)) ? ctxDef.subtelas : [];
                const mapaSubs = new Map(subs.filter((s) => s && s.id).map((s) => [s.id, s]));
                const profMap = new Map();
                const calcProf = (s) => {
                    if (!s || !s.id) return 0;
                    if (profMap.has(s.id)) return profMap.get(s.id);
                    let p = 0, c = s; const vis = new Set();
                    while (c && c.paiSubtelaId && mapaSubs.has(c.paiSubtelaId) && !vis.has(c.id)) { vis.add(c.id); p++; c = mapaSubs.get(c.paiSubtelaId); }
                    profMap.set(s.id, p);
                    return p;
                };
                const subCasa = (s) => {
                    if (!s) return false;
                    const rts = (Array.isArray(s.rotas) ? s.rotas : []).map((r) => String(r || '').trim()).filter(Boolean);
                    const tits = (Array.isArray(s.titulos) ? s.titulos : (s.tituloPadrao ? [s.tituloPadrao] : [])).map((t) => String(t || '').trim()).filter(Boolean);
                    if (rts.length === 0 && tits.length === 0) return false;
                    const okUrl = rts.length > 0 ? this.urlCorrespondePadroes(urlAtual, rts, ctxId) : true;
                    const okTit = tits.length > 0 ? this._casarTituloSubtelaMotor(docTitAtual, tits).ok : true;
                    return okUrl && okTit;
                };
                const ativas = subs.filter(subCasa).sort((a, b) => calcProf(b) - calcProf(a));
                const idsPermitidos = new Set();
                ativas.forEach((s) => {
                    let cur = s; const vis = new Set();
                    while (cur && cur.id && !vis.has(cur.id)) {
                        vis.add(cur.id); idsPermitidos.add(cur.id);
                        cur = (cur.paiSubtelaId && mapaSubs.has(cur.paiSubtelaId)) ? mapaSubs.get(cur.paiSubtelaId) : null;
                    }
                });
                const info = { mapaSubs, idsPermitidos, calcProf };
                cacheHierCtx.set(ctxId, info);
                return info;
            };

            const porContexto = new Map();
            for (let i = 0; i < todos.length; i++) {
                const cmd = todos[i];
                if (!cmd || cmd.ativo === false) continue;
                if (String(cmd.gatilho || '') !== String(gatilho)) continue;
                const ctxId = String(cmd.contextoId || this.contextoAtivoId || 'padrao');
                if (!this._estaContextoHabilitado(ctxId)) continue;
                const hier = resolverHierarquiaCtx(ctxId);
                const subIdCmd = String(cmd.subtelaId || '').trim();
                const casouSubCadeia = Boolean(subIdCmd && hier.idsPermitidos.has(subIdCmd));
                const casouUrlsAlvo = this.urlCorrespondePadroes(urlAtual, cmd.urlsAlvo, ctxId);
                if (!casouSubCadeia && !casouUrlsAlvo) continue;
                if (!Array.isArray(cmd.passos) || cmd.passos.length === 0) continue;
                if (!this._atendeFiltrosReativosComando(cmd, variaveisIniciais)) continue;
                if (!porContexto.has(ctxId)) porContexto.set(ctxId, []);
                porContexto.get(ctxId).push({ cmd, prof: (subIdCmd && hier.mapaSubs.has(subIdCmd)) ? hier.calcProf(hier.mapaSubs.get(subIdCmd)) : -1 });
            }

            if (porContexto.size === 0) return { executados: 0, comandos: [] };

            const executados = [];
            // Regra: Contextos SEMPRE rodam em paralelo entre si (travando via semaforos globais se houver).
            // Dentro de cada contexto, o padrao e SEQUENCIAL (execucaoParalela !== true); funcoes marcadas com execucaoParalela === true rodam em paralelo.
            const promessasContextos = Array.from(porContexto.entries()).map(async ([, itensDoContexto]) => {
                const cmdsDoContexto = itensDoContexto.slice().sort((a, b) => b.prof - a.prof).map((it) => it.cmd);
                const sequenciais = cmdsDoContexto.filter((c) => c.execucaoParalela !== true);
                const paralelos = cmdsDoContexto.filter((c) => c.execucaoParalela === true);

                const tarefaSeq = (async () => {
                    for (let k = 0; k < sequenciais.length; k++) {
                        if (this.espera && this.espera.abortarAtivo) break;
                        await this._executarUnicoComandoBD(sequenciais[k], gatilho, urlAtual, variaveisIniciais);
                        executados.push(sequenciais[k].id || sequenciais[k].nome || ('seq_' + k));
                    }
                })();

                const tarefasPar = paralelos.map(async (cPar, idxP) => {
                    await this._executarUnicoComandoBD(cPar, gatilho, urlAtual, Object.assign({}, variaveisIniciais));
                    executados.push(cPar.id || cPar.nome || ('par_' + idxP));
                });

                await Promise.allSettled([tarefaSeq].concat(tarefasPar));
            });

            await Promise.allSettled(promessasContextos);
            return { executados: executados.length, comandos: executados };
        }

        _extrairRotuloFluxoGenerico(defOuId) {
            if (!defOuId) return '';
            if (typeof defOuId === 'string') return defOuId.trim();
            if (defOuId.nomeCurto) return String(defOuId.nomeCurto).trim();
            const bruto = String(defOuId.nome || defOuId.titulo || defOuId.nomePad || defOuId.id || '').trim();
            if (bruto.indexOf(' - ') !== -1) {
                const resto = bruto.split(' - ').slice(1).join(' - ').trim();
                if (resto) return resto;
            }
            return bruto;
        }

        _obterNomeContextoAtivo(contextoId = '') {
            const id = String(contextoId || this.contextoAtivoId || '').trim();
            if (!id) return '';
            const listas = []
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const ctx = listas.find((c) => c && c.id === id);
            return ctx ? String(ctx.nomeCurto || ctx.nome || id).trim() : id;
        }

        _obterSnapshotExecucaoAtual(passo = null, variaveisLocais = {}) {
            const trilhaFluxo = this._pilhaFluxosExecucao
                .map((f) => String((f && f.rotulo) || '').trim())
                .filter(Boolean)
                .join(' > ');
            const fluxo = (passo && passo.fluxo !== undefined)
                ? this.interpolarTexto(String(passo.fluxo), variaveisLocais).trim()
                : trilhaFluxo;
            const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
            const partesOnde = [];
            if (topo && topo.subtela) partesOnde.push(topo.subtela);
            if (topo && topo.gatilho) partesOnde.push(topo.gatilho);
            if (topo && topo.caminhoPasso) partesOnde.push(`etapa ${topo.caminhoPasso}`);
            return {
                fluxo,
                onde: partesOnde.join(' > '),
                contexto: (topo && topo.contexto) || this._obterNomeContextoAtivo()
            };
        }

        async executarFluxoDeclarativo(idOuFluxo, variaveisLocais = {}) {
            const mapaFluxos = (this.dadosAutomate && this.dadosAutomate.fluxosDeclarativos) || {};
            const definicao = (typeof idOuFluxo === 'string') ? mapaFluxos[idOuFluxo] : idOuFluxo;
            if (!definicao || !Array.isArray(definicao.passos)) {
                return { sucesso: false, passosExecutados: 0, ultimoResultado: null };
            }

            const frameExec = {
                id: typeof idOuFluxo === 'string' ? idOuFluxo : String(definicao.id || ''),
                rotulo: this._extrairRotuloFluxoGenerico(definicao) || (typeof idOuFluxo === 'string' ? idOuFluxo : ''),
                contexto: this._obterNomeContextoAtivo(),
                subtela: String(definicao.subtelaId || ''),
                gatilho: '',
                caminhoPasso: ''
            };
            const ehRaizTrace = this._pilhaFluxosExecucao.length === 0;
            const repDbg = ehRaizTrace ? this._obterReplayDebugger() : null;
            const traceIdAtivo = repDbg ? repDbg.iniciarGravacaoTrace({
                contextoId: this.contextoAtivoId || 'padrao',
                rotinaId: frameExec.id || 'fluxo',
                rotinaNome: frameExec.rotulo || frameExec.id || 'Fluxo',
                estadoInicial: Object.assign({}, this.exportarEstadoVariaveis ? this.exportarEstadoVariaveis(this.contextoAtivoId) : {}, variaveisLocais || {})
            }) : '';
            this._pilhaFluxosExecucao.push(frameExec);
            let ultimoResultado = null;
            let passosExecutados = 0;
            let erroTraceFinal = '';
            /* ADR-115: Guarda leve de Contrato pré-execução em runtime (previne crash por regex inválida, timeout absurdo ou ROOT-00) */
            const _validarContratoPreExecucaoPasso = (ps) => {
                if (!ps || typeof ps !== 'object') return null;
                if (ps.regex && String(ps.regex).trim()) {
                    try { new RegExp(String(ps.regex).replace(/^\/|\/[gimsuy]*$/g, ''), 'i'); }
                    catch (eRx) { return 'Regex inválida no passo: ' + String((eRx && eRx.message) || eRx); }
                }
                const codChk = String(ps.codigo || ps.expressao || ps.transformacoes || '');
                if (codChk && /(?<!\w)eval\s*\(|new\s+Function\s*\(/i.test(codChk)) {
                    return 'Execução bloqueada por ROOT-00 (CSP MV3): eval/new Function proibido.';
                }
                if (ps.timeoutMs !== undefined && Number(ps.timeoutMs) > 600000) {
                    ps.timeoutMs = 600000;
                }
                return null;
            };
            for (let iChk = 0; iChk < definicao.passos.length; iChk++) {
                const errCtrRt = _validarContratoPreExecucaoPasso(definicao.passos[iChk]);
                if (errCtrRt) {
                    const msgRt = `⚠ Contrato bloqueou "${frameExec.rotulo || frameExec.id}": ${errCtrRt}`;
                    try {
                        if (typeof this.onStatus === 'function') this.onStatus({ substatus: msgRt, detalhe: errCtrRt, contexto: frameExec.contexto });
                    } catch (_) { }
                    try {
                        const UiTelaRt = (typeof window !== 'undefined' && window.JusGovLibUiTela) || (typeof self !== 'undefined' && self.JusGovLibUiTela) || null;
                        if (typeof UiTelaRt === 'function') {
                            new UiTelaRt({ idHostPadrao: 'jusgov-automate-contrato-rt' }).exibirNaTela({
                                idHost: 'jusgov-automate-contrato-rt', mensagem: msgRt, corBorda: '#ef4444', duracaoMs: 8000, posicao: 'topo_centro'
                            }).catch(() => { });
                        } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            chrome.runtime.sendMessage({
                                acao: 'EXIBIR_MENSAGEM_NA_TELA',
                                payload: { idHost: 'jusgov-automate-contrato-rt', mensagem: msgRt, corBorda: '#ef4444', duracaoMs: 8000, posicao: 'topo_centro' }
                            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        }
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            chrome.runtime.sendMessage({
                                acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                                diagnostico: { origem: 'motor_runtime', codigo: 'CONTRATO_RUNTIME', syslogNivel: 2, severidade: 'crit', contextoId: this.contextoAtivoId || '', rotinaId: frameExec.id, mensagem: errCtrRt, ts: Date.now() }
                            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        }
                    } catch (_) { }
                    return { sucesso: false, passosExecutados: 0, ultimoResultado: null, erroContrato: errCtrRt };
                }
            }
            try {
                for (let i = 0; i < definicao.passos.length; i++) {
                    if (this.espera && this.espera.abortarAtivo) break;
                    frameExec.caminhoPasso = `${i + 1}/${definicao.passos.length}`;
                    ultimoResultado = await this.executarPassoDeclarativo(definicao.passos[i], variaveisLocais);
                    passosExecutados++;
                }
            } catch (sinalRet) {
                if (sinalRet && sinalRet.__jusgovReturnSignal) {
                    ultimoResultado = sinalRet.valor;
                } else {
                    erroTraceFinal = String((sinalRet && sinalRet.message) || sinalRet || 'Erro');
                    throw sinalRet;
                }
            } finally {
                this._pilhaFluxosExecucao.pop();
                if (repDbg && traceIdAtivo) {
                    repDbg.finalizarGravacaoTrace(traceIdAtivo, { sucesso: !erroTraceFinal, erro: erroTraceFinal }).catch(() => { });
                }
            }

            return { sucesso: true, passosExecutados, ultimoResultado };
        }

        /**
         * Roteia a chamada de qualquer um dos 23 subfluxos pelo seu nome original no PAD ou camelCase.
         * @param {string} nomeSubfluxo
         * @param {Object} [parametros]
         * @returns {Promise<any>}
         */
        async _liberarSemaforosPendentesFluxo() {
            if (this._pilhaFluxosExecucao.length > 0 || this._semaforosAtivosDono.size === 0 || !this.ponteAbas) return;
            const chaves = Array.from(this._semaforosAtivosDono);
            this._semaforosAtivosDono.clear();
            const dono = this._obterIdDonoSemaforo();
            for (let i = 0; i < chaves.length; i++) {
                const tokenPosse = this._tokensPosseSemaforo.get(chaves[i]) || '';
                this._tokensPosseSemaforo.delete(chaves[i]);
                try { await this.ponteAbas('AUTOMATE_SEM_LIBERAR', { chave: chaves[i], dono, tokenPosse }); } catch (_) { }
            }
        }

        _buscarSubfluxoCustomizadoBd(chave, contextoAlvo = '') {
            if (!chave || !this.dadosAutomate) return null;
            const ctxFiltro = String(contextoAlvo || '').trim();
            const ovr = this.dadosAutomate.comandosOverrides || {};
            const usuario = Array.isArray(this.dadosAutomate.comandosUsuario) ? this.dadosAutomate.comandosUsuario : [];
            const internosRaiz = Array.isArray(this.dadosAutomate.comandosInternos) ? this.dadosAutomate.comandosInternos : [];
            const ctxs = []
                .concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                .concat(Array.isArray(this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            const internosCtx = [];
            ctxs.forEach((c) => {
                if (c && Array.isArray(c.comandosInternos)) {
                    c.comandosInternos.forEach((ci) => {
                        if (ci) internosCtx.push(Object.assign({ contextoId: c.id }, ci));
                    });
                }
            });
            const chaveLow = String(chave || '').trim().toLowerCase();
            const ctxLow = ctxFiltro.toLowerCase();
            const casarChave = (c) => Boolean(c && (
                String(c.id || '').toLowerCase() === chaveLow ||
                String(c.nomePad || '').toLowerCase() === chaveLow ||
                String(c.nome || '').toLowerCase() === chaveLow
            ));
            const casarCtx = (c) => !ctxLow || !c.contextoId || String(c.contextoId).toLowerCase() === ctxLow;

            const cmdUsr = usuario.find((c) => casarCtx(c) && casarChave(c));
            if (cmdUsr && Array.isArray(cmdUsr.passos)) return cmdUsr;

            const todosInternos = internosRaiz.concat(internosCtx);
            const cmdOvr = todosInternos.find((c) => casarCtx(c) && casarChave(c) && this._obterPropCI(ovr, c.id, null));
            if (cmdOvr) {
                const aplicado = Object.assign({}, cmdOvr, this._obterPropCI(ovr, cmdOvr.id, {}));
                if (Array.isArray(aplicado.passos)) return aplicado;
            }
            const cmdDeclarativoPuro = todosInternos.find((c) => casarCtx(c) && casarChave(c) && Array.isArray(c.passos) && c.passos.length > 0 &&
                !(c.passos.length === 1 && c.passos[0] && String(c.passos[0].acao || '').toUpperCase() === 'CALL_SUBFLOW' && String(c.passos[0].subfluxo || '').toLowerCase() === chaveLow));
            if (cmdDeclarativoPuro) return cmdDeclarativoPuro;
            return null;
        }

        async _executarSubrotinaContextoExternoIsolado(contextoAlvo, nomeSub, escopoLocal = {}) {
            if (this._pilhaFluxosExecucao.length >= 16) {
                this.registrarLog('AntiLoop', `Profundidade máxima de subfluxos (16) atingida ao chamar ${contextoAlvo}::${nomeSub}`);
                return null;
            }
            const ctxAnt = this.contextoAtivoId;
            const varsSnapshot = Object.assign({}, this.variaveis);
            const repoAnt = (this.seletores && this.seletores.repositorioObjetos) ? Object.assign({}, this.seletores.repositorioObjetos) : null;
            try {
                this.contextoAtivoId = contextoAlvo;
                const estExt = this.obterEstadoContexto(contextoAlvo);
                if (estExt && estExt.vars) Object.assign(this.variaveis, estExt.vars);
                const ctxs = []
                    .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                    .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                const defCtx = ctxs.find((c) => c && c.id === contextoAlvo);
                if (defCtx && defCtx.repositorioObjetos && this.seletores) {
                    this.seletores.definirRepositorioObjetos(defCtx.repositorioObjetos, false);
                }
                return await this.executarSubfluxoPorNome(nomeSub, Object.assign({}, escopoLocal, { __contextoForcado: contextoAlvo }));
            } finally {
                this.variaveis = varsSnapshot;
                this.contextoAtivoId = ctxAnt;
                if (repoAnt && this.seletores) {
                    this.seletores.definirRepositorioObjetos(repoAnt, true);
                }
            }
        }

        async executarSubfluxoPorNome(nomeSubfluxo, parametros = {}) {
            const chave = String(nomeSubfluxo || '').trim();
            if (!chave) return null;
            if (this._pilhaFluxosExecucao.length >= 16) {
                this.registrarLog('AntiLoop', `Limite de recursão (16) atingido em ${chave}`);
                return null;
            }
            const ctxBusca = (parametros && parametros.__contextoForcado) ? parametros.__contextoForcado : this.contextoAtivoId;
            const customBd = this._buscarSubfluxoCustomizadoBd(chave, ctxBusca) || this._buscarSubfluxoCustomizadoBd(chave, '');
            if (customBd && !(parametros && String(parametros.__ignorarOverrideBd || '').toLowerCase() === chave.toLowerCase())) {
                if (customBd.ativo === false) {
                    const msgOff = '⚠ Rotina "' + (customBd.nome || chave) + '" desabilitada - chamada ignorada, prosseguindo fluxo.';
                    this.registrarLog('ALERTA_ROTINA_OFF', msgOff);
                    if (this.onStatus) { try { this.onStatus({ substatus: msgOff, detalhe: msgOff, contexto: this._obterNomeContextoAtivo(ctxBusca) }, msgOff); } catch (_) { } }
                    return null;
                }
                const paramsInternos = Object.assign({}, parametros, { __ignorarOverrideBd: chave, __contextoExecId: ctxBusca });
                if (typeof customBd.parametrosEntrada === 'string' && customBd.parametrosEntrada.trim()) {
                    const posArgs = Array.isArray(parametros && parametros.__argsPosicionais) ? parametros.__argsPosicionais : [];
                    const defsParam = customBd.parametrosEntrada.split(',').map((s) => s.trim()).filter(Boolean);
                    defsParam.forEach((dp, idxP) => {
                        const ehRest = dp.startsWith('...');
                        const idxEq = dp.indexOf('=');
                        const cabP = (idxEq >= 0 ? dp.slice(0, idxEq) : dp).replace(/^\.\.\./, '').replace(/^\$|^this\./i, '').trim();
                        const [nmBruto, tpBruto] = cabP.split(':').map((x) => x.trim());
                        const nmP = nmBruto.replace(/\?$/, '').trim();
                        if (!nmP) return;
                        if (ehRest) {
                            paramsInternos[nmP] = posArgs.slice(idxP);
                        } else if (idxP < posArgs.length && posArgs[idxP] !== undefined) {
                            paramsInternos[nmP] = posArgs[idxP];
                        } else if (this._obterPropCI(paramsInternos, nmP, undefined) === undefined && idxEq >= 0) {
                            let vDef = dp.slice(idxEq + 1).trim().replace(/^["']|["']$/g, '');
                            const tpLow = String(tpBruto || '').toLowerCase();
                            if (tpLow === 'number') vDef = Number(vDef) || 0;
                            else if (tpLow === 'boolean') vDef = (vDef.toLowerCase() === 'true' || vDef === '1');
                            paramsInternos[nmP] = vDef;
                        }
                    });
                }
                const frameSub = {
                    id: String(customBd.id || chave),
                    rotulo: this._extrairRotuloFluxoGenerico(customBd) || chave,                    contexto: this._obterNomeContextoAtivo(customBd.contextoId || this.contextoAtivoId),
                    subtela: String(customBd.subtelaId || ''),
                    gatilho: 'subfluxo',
                    caminhoPasso: ''
                };
                this._pilhaFluxosExecucao.push(frameSub);
                const tinhaFibraPai = Boolean(paramsInternos.__fiberExecId && this._rotinasAtivasMap.has(paramsInternos.__fiberExecId));
                const fiberSubId = paramsInternos.__fiberExecId || ('sub_' + (++this._seqFiberExec));
                paramsInternos.__fiberExecId = fiberSubId;
                const snapFibraAnt = tinhaFibraPai ? Object.assign({}, this._rotinasAtivasMap.get(fiberSubId)) : null;
                if (!tinhaFibraPai) {
                    this._rotinasAtivasMap.set(fiberSubId, {
                        execId: fiberSubId,
                        rotinaId: frameSub.id,
                        rotinaNome: frameSub.rotulo || frameSub.id,
                        subtela: frameSub.subtela,
                        caminhoPasso: `1/${customBd.passos.length}`,
                        instrucaoAtual: customBd.passos[0] ? this._resumirInstrucaoPasso(customBd.passos[0]) : '',
                        ehParalelo: false,
                        ramoRotulo: '',
                        ts: Date.now()
                    });
                }
                this._publicarEstadoAutomatoAoVivo(customBd.id || chave, 'call()', { passos: customBd.passos.length });
                this.registrarLog(frameSub.rotulo || chave, `↳ Rotina (${customBd.passos.length} passos)`);
                let ult = null;
                try {
                    ult = await this._executarSequenciaPassosComLabels(customBd.passos, paramsInternos, (i, tot) => {
                        frameSub.caminhoPasso = `${i + 1}/${tot}`;
                        const regS = this._rotinasAtivasMap.get(fiberSubId);
                        if (regS) {
                            regS.rotinaId = frameSub.id;
                            regS.rotinaNome = frameSub.rotulo || frameSub.id;
                            regS.caminhoPasso = `${i + 1}/${tot}`;
                        }
                    });
                } catch (sinalRet) {
                    if (sinalRet && sinalRet.__jusgovReturnSignal) {
                        return sinalRet.valor;
                    }
                    throw sinalRet;
                } finally {
                    if (snapFibraAnt) this._rotinasAtivasMap.set(fiberSubId, snapFibraAnt);
                    else this._rotinasAtivasMap.delete(fiberSubId);
                    this._pilhaFluxosExecucao.pop();
                    this._emitirTelemetriaMotor(null);
                }
                return ult;
            }
            // ROOT-NIVEL-MENOS-2: Motor 100% generico - zero nomes/fluxos especificos de sistema hardcoded no JS.
            // Verifica fluxosDeclarativos customizados ou Eventos cadastrados no contexto.
            {
                    // Verifica se existe em fluxosDeclarativos customizados
                    if (this.dadosAutomate &&
                        this.dadosAutomate.fluxosDeclarativos &&
                        this.dadosAutomate.fluxosDeclarativos[chave]) {
                        return this.executarFluxoDeclarativo(chave, parametros);
                    }
                    // Ou se refere a um Evento cadastrado em ctx.eventos (permite chamar evento como funcao/comando)
                    const temEv = this._buscarEventoPorNomeOuId(chave, ctxBusca);
                    if (temEv && !(parametros && parametros.__ignorarOverrideBd === ('EVT:' + chave))) {
                        return this.executarEventoPorNome(chave, Object.assign({}, parametros, { __ignorarOverrideBd: 'EVT:' + chave }), true);
                    }
                return null;
            }
        }

        _buscarEventoPorNomeOuId(nomeOuId, ctxIdPref = '') {
            if (!this.dadosAutomate || !nomeOuId) return null;
            const chaveLow = String(nomeOuId).trim().toLowerCase();
            if (!chaveLow) return null;
            const listaCtx = []
                .concat(Array.isArray(this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : [])
                .concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
            const ordenar = ctxIdPref
                ? listaCtx.filter((c) => c && c.id === ctxIdPref).concat(listaCtx.filter((c) => c && c.id !== ctxIdPref))
                : listaCtx;
            for (let i = 0; i < ordenar.length; i++) {
                const c = ordenar[i];
                if (!c || !Array.isArray(c.eventos)) continue;
                const achou = c.eventos.find((ev) => ev && (String(ev.id || '').toLowerCase() === chaveLow || String(ev.nome || '').toLowerCase() === chaveLow));
                if (achou) return { evento: achou, contexto: c };
            }
            return null;
        }

        async executarEventoPorNome(nomeOuIdEvento, variaveisIniciais = {}, forcarAtivo = false) {
            const achado = this._buscarEventoPorNomeOuId(nomeOuIdEvento, (variaveisIniciais && variaveisIniciais.__contextoExecId) || this.contextoAtivoId);
            if (!achado || !achado.evento) return null;
            const ev = achado.evento;
            if (ev.ativo === false && !forcarAtivo) return null;
            const cmds = Array.isArray(ev.comandos) ? ev.comandos.filter(Boolean) : [];
            if (cmds.length === 0) return [];
            const escopoBase = Object.assign({}, variaveisIniciais, {
                __contextoExecId: achado.contexto.id || this.contextoAtivoId,
                _Evento_Atual: ev.nome || ev.id,
                _Evento_Tipo: ev.tipoEvento || '',
                _Evento_Objeto: ev.objetoId || ''
            });
            if (ev.modoExecucao === 'paralelo') {
                return Promise.all(cmds.map((cid) => this.executarSubfluxoPorNome(cid, Object.assign({}, escopoBase))));
            }
            const res = [];
            for (let i = 0; i < cmds.length; i++) {
                res.push(await this.executarSubfluxoPorNome(cmds[i], Object.assign({}, escopoBase)));
            }
            return res;
        }

        /**
         * Executa o ciclo principal para o processo atualmente selecionado na tarefa (`Cópia_de_Main` unitario ou sequencial).
         * @param {Object} [opcoes]
         * @param {boolean} [opcoes.pularDialogoCfg=false]
         * @returns {Promise<Object>} Resumo da execucao.
         */
        async executarCicloPrincipal(opcoes = {}) {
            this.emExecucao = true;
            if (this.espera) this.espera.definirAbortar(false);
            try {
                /* ADR-020: Orquestração 100% genérica delegada à rotina principal declarada no .md */
                const rotinaAlvo = String((opcoes && opcoes.rotinaPrincipal) || 'main');
                const retorno = await this.executarSubfluxoPorNome(rotinaAlvo, (opcoes && opcoes.parametros) || {});
                this.emExecucao = false;
                return { sucesso: true, retorno };
            } catch (erro) {
                this.emExecucao = false;
                this.registrarLog('Fluxo', 'Erro durante ciclo principal', { erro: String(erro && erro.message ? erro.message : erro) });
                return { sucesso: false, motivo: 'ERRO_EXECUCAO', erro: String(erro && erro.message ? erro.message : erro) };
            }
        }
    }

        const _ext_JusGovAutomateMotorFluxo = [
        { g: 'JusGovAutomateFluxoTarefas', p: './automate-fluxo-tarefas.js' },
        { g: 'JusGovAutomateFluxoMovimentos', p: './automate-fluxo-movimentos.js' }
    ];
    for (let i = 0; i < _ext_JusGovAutomateMotorFluxo.length; i++) {
        const it = _ext_JusGovAutomateMotorFluxo[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(JusGovAutomateMotorFluxo.prototype);
        }
    }

    Object.freeze(JusGovAutomateMotorFluxo.prototype);
    return JusGovAutomateMotorFluxo;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_motor_fluxo";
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
            origem: "src/mod-automate/automate-motor-fluxo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
