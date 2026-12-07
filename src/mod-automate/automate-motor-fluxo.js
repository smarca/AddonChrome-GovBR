/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-motor-fluxo.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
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
 * ========================================================================== */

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
            this.contextoAtivoId = 'pje_trf1_1g';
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
            this._vinculosVariaveisDom = new Map();
            const ClsParserMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function')
                ? self.JusGovAutomateParserMd
                : ((typeof require === 'function') ? (() => { try { return require('./automate-parser-md.js'); } catch (_) { return null; } })() : null);
            this._parserMd = ClsParserMd ? new ClsParserMd() : null;

            if (this.seletores && typeof this.seletores.definirResolvedorVariavel === 'function') {
                this.seletores.definirResolvedorVariavel((nomeVar) => this.obterVariavel(nomeVar));
            }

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
                    tarefa: String(this.obterVariavel('_Tarefa_Agora_Listagem') || this.obterVariavel('Var_Listagem-Tarefa') || ''),
                    processo: String(this.obterVariavel('_Processo_Agora_Tarefa') || this.obterVariavel('Var_Selecionado-Processo') || this.obterVariavel('_Processo_Agora_Tarefa_N') || '')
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
        obterEstadoContexto(contextoId = '') {
            const id = String(contextoId || this.contextoAtivoId || 'pje_trf1_1g');
            if (!this._escoposContexto.has(id)) {
                const listaCtx = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos)
                    ? this.dadosAutomate.contextos : [];
                const defCtx = listaCtx.find((c) => c && c.id === id);
                const inicial = (defCtx && defCtx.estadoInicial) ? JSON.parse(JSON.stringify(defCtx.estadoInicial)) : { configuracao: {}, sessao: {} };
                this._escoposContexto.set(id, inicial);
            }
            return this._escoposContexto.get(id);
        }

        obterVariavel(nome, padrao = undefined, ctxIdOpt = '') {
            if (!nome || typeof nome !== 'string') return padrao;
            const ch = nome.trim().replace(/^this\./, '');
            const idC = String(ctxIdOpt || this.contextoAtivoId || '');
            if (idC) {
                const ec = this.obterEstadoContexto(idC);
                if (ec && ec.vars && Object.prototype.hasOwnProperty.call(ec.vars, ch) && ec.vars[ch] !== undefined) return ec.vars[ch];
                if (ec && ec.variaveis && Object.prototype.hasOwnProperty.call(ec.variaveis, ch) && ec.variaveis[ch] !== undefined) return ec.variaveis[ch];
            }
            if (Object.prototype.hasOwnProperty.call(this.variaveis, ch)) return this.variaveis[ch];
            return padrao;
        }
        /**
         * Define o valor de uma variavel no motor.
         * @param {string} nome
         * @param {*} valor
         * @returns {*}
         */
        _ehVariavelVinculadaDom(nome, ctxIdOpt = '') {
            if (!nome || !Array.isArray(this._vinculosVariaveisDom) || this._vinculosVariaveisDom.length === 0) return false;
            const ch = String(nome).trim().replace(/^this\./, '');
            const idC = String(ctxIdOpt || this.contextoAtivoId || '');
            return this._vinculosVariaveisDom.some((b) => b && b.variavel === ch && (!b.contextoId || !idC || b.contextoId === idC));
        }

        definirVariavel(nome, valor, opcoes = {}) {
            if (!nome || typeof nome !== 'string') return undefined;
            const ch = nome.trim().replace(/^this\./, '');
            if (!(opcoes && opcoes.origemVinculoDom === true) && this._ehVariavelVinculadaDom(ch)) {
                this.registrarLog('ProtecaoSomenteLeitura', `Atribuição bloqueada: "${ch}" é vinculada a objeto DOM (somente leitura).`);
                return this.obterVariavel(ch);
            }
            const estCtx = this.obterEstadoContexto(this.contextoAtivoId);
            if (estCtx) { if (!estCtx.vars) estCtx.vars = Object.assign({}, estCtx.variaveis || {}); estCtx.vars[ch] = valor; }
            this.variaveis[ch] = valor;
            return valor;
        }

        _definirVariavelNoEscopo(nome, valor, variaveisLocais = null) {
            if (!nome || typeof nome !== 'string') return undefined;
            const ch = nome.trim().replace(/^this\./, '');
            if (variaveisLocais && variaveisLocais.__locaisDeclaradas instanceof Set && variaveisLocais.__locaisDeclaradas.has(ch)) {
                variaveisLocais[ch] = valor;
                return valor;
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
                if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, chave)) {
                    const vLocal = variaveisLocais[chave];
                    return vLocal !== undefined && vLocal !== null ? String(vLocal) : '';
                }
                const vMotor = this.obterVariavel(chave, '', idCtx);
                return vMotor !== undefined && vMotor !== null ? String(vMotor) : '';
            };
            const conhecidas = this._obterNomesVariaveisConhecidas(variaveisLocais);
            if (texto.indexOf('${') === -1) {
                const trimBare = texto.trim().replace(/^this\./, '');
                if (trimBare && /^[A-Za-z_][A-Za-z0-9_.\-ºª]*$/.test(trimBare) && conhecidas.has(trimBare)) {
                    return resolverChaveDireta(trimBare);
                }
            }
            let res = texto.indexOf('${') === -1 ? texto : texto.replace(/\$\{([^}]+)\}/g, (_, chaveBruta) => {
                const bruto = String(chaveBruta || '').trim();
                const chave = bruto.replace(/^this\./, '');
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
            if (res && /(?:Var_|v_|c_|s_|t_|al_|g_|_)[A-Za-z0-9]/.test(res)) {
                const estruturadas = Array.from(conhecidas)
                    .filter((nm) => /^(?:Var_|v_|c_|s_|t_|al_|g_|_)[A-Za-z0-9_.\-ºª]{2,}$/.test(nm) && res.includes(nm))
                    .sort((a, b) => b.length - a.length);
                estruturadas.forEach((nm) => {
                    const esc = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const rx = new RegExp(`(?<![A-Za-z0-9_.\\-$])${esc}(?![A-Za-z0-9_\\-])`, 'g');
                    res = res.replace(rx, () => resolverChaveDireta(nm));
                });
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
        valoresPadrao() {
            const vp = (this.dadosAutomate && this.dadosAutomate.variaveisPadrao) || {};
            const cfg = vp.configuracao || {};
            const cst = vp.constantes || {};
            const est = vp.estadoExecucao || {};
            const flatVars = Object.assign({}, vp);
            delete flatVars.configuracao;
            delete flatVars.constantes;
            delete flatVars.estadoExecucao;

            const listaPadrao = Array.isArray(this.dadosAutomate.listaMovimentosPadrao)
                ? this.dadosAutomate.listaMovimentosPadrao.slice()
                : [];
            const tabelaMenu = Array.isArray(this.dadosAutomate.tabelaMenuMovimentos)
                ? JSON.parse(JSON.stringify(this.dadosAutomate.tabelaMenuMovimentos))
                : [];

            this.variaveis = Object.assign({
                v_CFGTarefaSequencia: 'Ler e Movimentar',
                v_CFGQtdPagsSequencia: 1,
                v_CFGAutosLista: 'Sentença, Decisão, Despacho, Acórdão',
                v_CFGAutosSoma: 'Perícia, Laudo',
                v_CFGTermoPesquisa: '',
                v_CFGEtiquetaAuto: true,
                v_CFGMovimentar: 'Perguntar, com Sugestão Padrão',
                c_EtiquetaManterPadrao: '',
                v_ContadorProcSequencialX: 0
            }, flatVars, cfg, cst, est, {
                c_Lista_MovimentosPadrao: listaPadrao,
                v_Lista_Movimentos: listaPadrao.slice(),
                v_Tabela_MenuMovimentos: tabelaMenu
            });

            const listaCtx = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
            listaCtx.forEach((c) => {
                if (!c) return;
                if (c.matrizes && typeof c.matrizes === 'object') {
                    Object.keys(c.matrizes).forEach((km) => {
                        if (Array.isArray(c.matrizes[km])) this.variaveis[km] = JSON.parse(JSON.stringify(c.matrizes[km]));
                    });
                }
                if (Array.isArray(c.tabelaMenuMovimentos) && !this.variaveis.tabelaMenuMovimentos) {
                    this.variaveis.tabelaMenuMovimentos = JSON.parse(JSON.stringify(c.tabelaMenuMovimentos));
                }
                if (Array.isArray(c.variaveisVinculadasDom)) {
                    c.variaveisVinculadasDom.forEach((b) => this.registrarVinculoVariavelDom(Object.assign({ contextoId: c.id }, b)));
                }
            });
            const temDadosCustom = Object.keys(flatVars).length > 0 || listaCtx.some((c) => c && ((c.matrizes && Object.keys(c.matrizes).length > 0) || (Array.isArray(c.variaveisVinculadasDom) && c.variaveisVinculadasDom.length > 0)));
            if (!this._logValoresPadraoEmitido && temDadosCustom) {
                this._logValoresPadraoEmitido = true;
                this.registrarLog('ValoresPadrão', 'Variaveis padrao, matrizes e vinculos DOM carregados.');
            }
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

        _aplicarAcoesStringVinculo(valorInicial, acoesStr = '', regexOpc = '', variaveisLocais = {}, modoValidacao = false) {
            let valAtual = valorInicial !== null && valorInicial !== undefined ? valorInicial : '';
            let txt = String(valAtual);
            const cadeia = String(acoesStr || '').trim();
            if (cadeia) {
                const passos = cadeia.split('|').map((s) => s.trim()).filter(Boolean);
                const desaspar = (v) => String(this._resolverArgOperacaoVinculo(v, variaveisLocais, modoValidacao) ?? '');
                const atualizarVal = (novo) => { valAtual = novo; txt = novo !== null && novo !== undefined ? String(novo) : ''; };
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
                    if (pLow === 'inverter' || pLow === 'reverse') { txt = Array.from(txt).reverse().join(''); continue; }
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

                    throw new Error('Operação desconhecida: "' + p + '"');
                }
                if (String(valAtual) !== txt) valAtual = txt;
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
            return (typeof valAtual === 'boolean' || typeof valAtual === 'number') ? valAtual : txt;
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
            return this._aplicarAcoesStringVinculo(strVal, transformacoesOpc, regexOpc, variaveisLocais, false);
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
            if (this._parserMd && typeof this._parserMd.avaliarExpressaoDeclarativa === 'function') {
                return this._parserMd.avaliarExpressaoDeclarativa(
                    expr,
                    (nome) => {
                        if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, nome)) return variaveisLocais[nome];
                        const nmL = String(nome || '').trim().replace(/^this\./, '');
                        if (nmL.toLowerCase() === 'page.title') return this.seletores ? this.seletores.obterTituloPagina() : (typeof document !== 'undefined' ? String(document.title || '') : '');
                        if (nmL.toLowerCase() === 'page.url') return (typeof location !== 'undefined' && location.href) ? String(location.href) : '';
                        if (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, nmL)) return variaveisLocais[nmL];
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

        _resolverExpressaoObjetoQualificado(exprBruta, variaveisLocais = {}) {
            if (!this.seletores || typeof exprBruta !== 'string') return undefined;
            const s = exprBruta.trim();
            if (!s || !s.includes('.')) return undefined;
            const mWin = s.match(/^(?:(?:Win(?:_[A-Za-z0-9$-]+)?)\.)+(Obj_[A-Za-z0-9$-]+(?:\[[^\]]+\])?)(?:\.([A-Za-z0-9_-]+))?$/i);
            const mObj = !mWin ? s.match(/^(Obj_[A-Za-z0-9$-]+(?:\[[^\]]+\])?)\.([A-Za-z0-9_-]+)$/i) : null;
            if (mWin || mObj) {
                const refObj = mWin ? mWin[1] : mObj[1];
                const prop = (mWin ? mWin[2] : mObj[2]) || 'Text';
                return this._extrairValorTipadoDom(refObj, prop, '', variaveisLocais);
            }
            const mVar = s.match(/^([A-Za-z_][A-Za-z0-9_-]*)\.([A-Za-z0-9_-]+)$/);
            if (mVar) {
                const valVar = (variaveisLocais && Object.prototype.hasOwnProperty.call(variaveisLocais, mVar[1]))
                    ? variaveisLocais[mVar[1]]
                    : this.obterVariavel(mVar[1], undefined, variaveisLocais && variaveisLocais.__contextoExecId);
                if (typeof valVar === 'string' && /^@?(?:Win(?:_[A-Za-z0-9$-]+)?\.)*Obj_[A-Za-z0-9$-]+/i.test(valVar.trim())) {
                    const refLimpa = valVar.trim().replace(/^@/, '').replace(/^(?:Win(?:_[A-Za-z0-9$-]+)?\.)+/i, '');
                    return this._extrairValorTipadoDom(refLimpa, mVar[2], '', variaveisLocais);
                }
            }
            return undefined;
        }

        _avaliarVerdadeiroComRefObjeto(val) {
            if (typeof val === 'string' && this.seletores && /^@?(?:Win(?:_[A-Za-z0-9$-]+)?\.)*Obj_[A-Za-z0-9$-]+(?:\[[^\]]+\])?$/i.test(val.trim())) {
                const refLimpa = val.trim().replace(/^@/, '').replace(/^(?:Win(?:_[A-Za-z0-9$-]+)?\.)+/i, '');
                return Boolean(this.seletores.contemElemento(refLimpa));
            }
            return Boolean(val);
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

            for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
                try {
                    return await this._executarPassoDeclarativoInterno(passo, variaveisLocais);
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
                    if (politicaErro === 'propagar' || politicaErro === 'abortar_fluxo') {
                        throw erroPasso;
                    }
                    this.registrarLog('AntiAbort', `Erro isolado e recuperado em ${passo.acao || 'PASSO'}: ${msgErro}`);
                    return null;
                }
            }
            return null;
        }

        async _executarPassoDeclarativoInterno(passo, variaveisLocais = {}) {
            const tipo = String(passo.acao || passo.tipo || '').toUpperCase();
            const tetoWatchdogMs = Number(passo.timeoutMaxMs || passo.timeoutMs) || 25000;

            switch (tipo) {
                case 'SET_VAR': {
                    let valor;
                    if (passo.fx) {
                        valor = this.avaliarExpressaoFx(passo.fx, variaveisLocais);
                    } else if (typeof passo.valor === 'string') {
                        const valQual = this._resolverExpressaoObjetoQualificado(passo.valor, variaveisLocais);
                        valor = valQual !== undefined ? valQual : this.interpolarTexto(passo.valor, variaveisLocais);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, retM);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, resB);
                    return resB;
                }

                case 'MATRIX_OP': {
                    const opM = String(passo.op || 'get').toLowerCase();
                    const nomeM = String(passo.nome || 'matriz').trim();
                    if (opM === 'create') {
                        const dims = Array.isArray(passo.dimensoes) ? passo.dimensoes : String(passo.dimensoes || 'Linha,Coluna').split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                        const matObj = { __matrizNomeada: true, dimensoes: dims, dados: {} };
                        this.definirVariavel(nomeM, matObj);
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
                        this.definirVariavel(nomeM, mat);
                        return mat;
                    }
                    let curG = mat.dados || mat;
                    for (let i = 0; i < chaves.length; i++) { if (!curG || typeof curG !== 'object') { curG = undefined; break; } curG = curG[chaves[i]]; }
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, curG);
                    return curG;
                }

                case 'BIND_VAR_DOM': {
                    this.registrarVinculoVariavelDom(passo);
                    const refB = (passo.indice && !String(passo.objeto || '').includes('[') && passo.objeto !== '__page__') ? `${passo.objeto}[${passo.indice}]` : passo.objeto;
                    const valB = this._extrairValorTipadoDom(refB, passo.propriedade || passo.atributo || 'Text', passo.regex || '', variaveisLocais);
                    if (passo.variavel && valB !== undefined) {
                        this.definirVariavel(passo.variavel, valB);
                    }
                    return valB;
                }

                case 'GET_ELEMENT_DETAIL': {
                    if (!this.seletores) return null;
                    const attrDet = passo.atributo || 'Own Text';
                    const val = this._extrairValorTipadoDom(passo.objeto, attrDet, passo.regex || '', variaveisLocais);
                    const valFinal = (val !== undefined && val !== null && val !== '') ? val : (passo.valorPadrao !== undefined ? passo.valorPadrao : (val ?? ''));
                    if (passo.variavelDestino) {
                        this.definirVariavel(passo.variavelDestino, valFinal);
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
                            try { if (typeof vAlvo.click === 'function') { vAlvo.click(); okEl = true; } } catch (_) { }
                            if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, okEl);
                            return okEl;
                        }
                        if (typeof vAlvo === 'string' && vAlvo.trim()) alvoResolvido = vAlvo.trim().replace(/^@/, '');
                    }
                    const okClick = Boolean(this.seletores.clicarElemento(alvoResolvido, variaveisLocais));
                    if (passo.variavelResultado) {
                        this.definirVariavel(passo.variavelResultado, okClick);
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
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, novoTxt);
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
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, okUi);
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
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, okRede);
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
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, resEv);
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
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, resClk.clicado);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, clicados);
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, clicados);
                    this.atualizarObjetoESincronizarVariaveis(passo.objeto, variaveisLocais);
                    return clicados;
                }

                case 'WAIT_MS': {
                    if (!this.espera) return true;
                    return this.espera.aguardarMs(Number(passo.ms) || 0);
                }

                case 'REGEX_PARSE': {
                    const textoFonte = passo.variavelFonte
                        ? String(this.obterVariavel(passo.variavelFonte, ''))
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
                        this.definirVariavel(passo.variavelDestino, correspondencia);
                    }
                    return correspondencia;
                }

                case 'REGEX_REPLACE': {
                    const textoFonte = passo.variavelFonte
                        ? String(this.obterVariavel(passo.variavelFonte, ''))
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
                        this.definirVariavel(passo.variavelDestino, resultado);
                    }
                    return resultado;
                }

                case 'IF_CONDITION': {
                    const condBase = passo.fx ? { fx: passo.fx } : (passo.condicao || passo);
                    const passou = this.avaliarCondicaoDeclarativa(condBase, variaveisLocais);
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
                            this.definirVariavel(nomeItem, lista[i]);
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

                case 'LOOP_WHILE': {
                    const maxIter = Math.min(500, Math.max(1, Number(passo.maxIteracoes) || 50));
                    const passosInternos = Array.isArray(passo.passos) ? passo.passos : [];
                    const topo = this._pilhaFluxosExecucao[this._pilhaFluxosExecucao.length - 1] || null;
                    const caminhoBase = topo ? topo.caminhoPasso : '';
                    let iter = 0;
                    try {
                        const condLoop = passo.fx ? { fx: passo.fx } : passo.condicao;
                        while (iter < maxIter && this.avaliarCondicaoDeclarativa(condLoop, variaveisLocais)) {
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
                    this.registrarLog('SET_STATUS', (statusVal || '') + (substatusVal ? ' · ' + substatusVal : ''), detalhe ? { detalhe, fluxo: metaExec.fluxo, onde: metaExec.onde } : null);
                    return payloadSt;
                }

                case 'CLICK_IF_UNCHECKED': {
                    if (!this.seletores) return false;
                    const el = this.seletores.localizarElemento(passo.objeto, variaveisLocais);
                    if (!el || el.disabled) return false;
                    if (!el.checked) {
                        el.click();
                        if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, true);
                        return true;
                    }
                    if (passo.variavelResultado) this.definirVariavel(passo.variavelResultado, false);
                    return false;
                }

                case 'TAB_CHECK_MATCH': {
                    if (!this.ponteAbas) return false;
                    const objVer = (this.dadosAutomate && this.dadosAutomate.repositorioObjetos && this.dadosAutomate.repositorioObjetos[passo.objetoVerificar]) || null;
                    const selsVer = objVer
                        ? (Array.isArray(objVer.seletores) ? objVer.seletores : (objVer.seletor ? [{ tipo: objVer.tipo || 'css', expressao: objVer.seletor }] : []))
                        : [];
                    const esperado = this.interpolarTexto(String(passo.textoEsperado || ''), variaveisLocais);
                    const esperaAbaMs = Number(passo.aguardarCargaMs !== undefined ? passo.aguardarCargaMs : (passo.waitMs !== undefined ? passo.waitMs : 0)) || 0;
                    const resp = await this._comTimeoutSeguranca(this.ponteAbas('AUTOMATE_EXECUTAR_EM_ABAS', {
                        padraoUrl: this.interpolarTexto(String(passo.padraoUrl || ''), variaveisLocais),
                        seletoresVerificar: selsVer,
                        regexExtrair: String(passo.regexExtrair || ''),
                        textoEsperado: esperado,
                        modoMatch: passo.modoMatch || 'igual',
                        acaoNaAba: 'verificar',
                        aguardarCargaMs: esperaAbaMs
                    }), Math.max(tetoWatchdogMs, esperaAbaMs + 5000), 'TAB_CHECK_MATCH');
                    const encontrado = Boolean(resp && resp.sucesso && Number(resp.correspondencias) > 0);
                    if (passo.variavelDestino) {
                        this.definirVariavel(passo.variavelDestino, encontrado);
                    }
                    return encontrado;
                }

                case 'TAB_ACTION_MATCH': {
                    if (!this.ponteAbas) return { sucesso: false, fechadas: 0, acoesExecutadas: 0 };
                    const repo = (this.dadosAutomate && this.dadosAutomate.repositorioObjetos) || {};
                    const objVer = repo[passo.objetoVerificar] || null;
                    const objAcao = repo[passo.objetoAcao] || null;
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
                        delayAposAcaoMs: Number(passo.delayAposAcaoMs) || 0,
                        textoPreencher: this.interpolarTexto(String(passo.textoPreencher || ''), variaveisLocais)
                    });
                    if (passo.variavelFechadas) {
                        this.definirVariavel(passo.variavelFechadas, Number(resp && resp.fechadas) || 0);
                    }
                    if (passo.variavelAcoes) {
                        this.definirVariavel(passo.variavelAcoes, Number(resp && resp.acoesExecutadas) || 0);
                    }
                    return resp;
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, resp);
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
                            if (passo.variavelToken) this.definirVariavel(passo.variavelToken, resSem.tokenPosse);
                        }
                    }
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, Boolean(resSem && resSem.adquirido));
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
                        this.definirVariavel(passo.variavelToken, resDel.tokenDelegado);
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
                    const nomeInformado = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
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
                            if (passo.variavelMetadados) this.definirVariavel(passo.variavelMetadados, r || { sucesso: false, motivo });
                            return null;
                        }
                        val = r.valor;
                        this._registrarMetadadosVariavelNoEstado(nomeVar, passo.variavelDestino, passo.variavelMetadados, r);
                    } else if (passo.variavelDestino) {
                        this.definirVariavel(passo.variavelDestino, val);
                    }
                    return val;
                }

                case 'GLOBAL_SET': {
                    const nomeInformado = this.interpolarTexto(String(passo.variavel || ''), variaveisLocais).trim();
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
                            if (passo.variavelMetadados) this.definirVariavel(passo.variavelMetadados, r || { sucesso: false, motivo });
                            return false;
                        }
                        const valorDest = r.itemRetirado !== undefined ? r.itemRetirado : r.valor;
                        this._registrarMetadadosVariavelNoEstado(nomeVar, passo.variavelDestino, passo.variavelMetadados, Object.assign({}, r, { valor: valorDest }));
                        return true;
                    }
                    return true;
                }

                case 'RETURN': {
                    const valRet = (typeof passo.valor === 'string')
                        ? this.interpolarTexto(passo.valor, variaveisLocais)
                        : (passo.variavel ? this.obterVariavel(passo.variavel) : passo.valor);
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
                        if (nomeVarErro) this.definirVariavel(nomeVarErro, msg);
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

                    let saidaParalela = null;
                    try {
                        if (modoParalelo === 'race') {
                            saidaParalela = await Promise.race(tarefas).catch((e) => ({ erro: String(e && e.message ? e.message : e) }));
                            // Concorrencia estruturada: cancela ramos perdedores para evitar filhos orfaos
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
                        this.definirVariavel(passo.variavelResultados || passo.variavelDestino, saidaParalela);
                    }
                    return saidaParalela;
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
                    Object.keys(argsBrutos).forEach((k) => {
                        const v = argsBrutos[k];
                        argsInterpolados[k] = typeof v === 'string' ? this.interpolarTexto(v, variaveisLocais) : v;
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
                        this.definirVariavel(varRet, retornoSub);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, retEv);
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
                        this.definirVariavel(varE, msgE);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, ultErr);
                    if (passo.limpar) this.definirVariavel('_UltimoErro', '');
                    return ultErr;
                }

                case 'SWITCH': {
                    const alvoSw = passo.fx ? String(this.avaliarExpressaoFx(passo.fx, variaveisLocais) ?? '') : this.interpolarTexto(String(passo.expressao || ''), variaveisLocais);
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
                        this.definirVariavel(nomeIdx, v);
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
                    const resFx = this.avaliarExpressaoFx(passo.expressao || passo.fx || '', variaveisLocais);
                    const destFx = passo.variavel || passo.variavelDestino;
                    if (destFx) this.definirVariavel(destFx, resFx);
                    return resFx;
                }

                case 'VAR_INC':
                case 'VAR_DEC': {
                    const nmV = String(passo.variavel || '').trim();
                    const deltaV = Number(this.interpolarTexto(String(passo.valor ?? passo.by ?? 1), variaveisLocais)) || 1;
                    const novoV = (Number(this.obterVariavel(nmV, 0)) || 0) + (tipo === 'VAR_DEC' ? -deltaV : deltaV);
                    if (nmV) this.definirVariavel(nmV, novoV);
                    return novoV;
                }

                case 'MATH_TRUNC': {
                    const vTr = Math.trunc(Number(this.interpolarTexto(String(passo.valor ?? 0), variaveisLocais)) || 0);
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, vTr);
                    return vTr;
                }

                case 'MATH_RANDOM': {
                    const minR = Number(passo.min ?? 0); const maxR = Number(passo.max ?? 100);
                    const vRnd = Math.floor(Math.random() * (maxR - minR + 1)) + minR;
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, vRnd);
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, fmt);
                    return fmt;
                }

                case 'LIST_CREATE': {
                    const novaL = [];
                    if (passo.variavel || passo.variavelDestino) this.definirVariavel(passo.variavel || passo.variavelDestino, novaL);
                    return novaL;
                }
                case 'LIST_CLEAR': {
                    if (passo.variavel) this.definirVariavel(passo.variavel, []);
                    return [];
                }
                case 'LIST_ADD': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    arr.push(typeof passo.item === 'string' ? this.interpolarTexto(passo.item, variaveisLocais) : passo.item);
                    this.definirVariavel(passo.variavel, arr);
                    return arr;
                }
                case 'LIST_REMOVE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    const valRem = typeof passo.item === 'string' ? this.interpolarTexto(passo.item, variaveisLocais) : passo.item;
                    const filtrada = passo.indice !== undefined ? arr.filter((_, i) => i !== Number(passo.indice)) : arr.filter((x) => x !== valRem);
                    this.definirVariavel(passo.variavel, filtrada);
                    return filtrada;
                }
                case 'LIST_SORT': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    arr.sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
                    if (passo.decrescente) arr.reverse();
                    this.definirVariavel(passo.variavel, arr);
                    return arr;
                }
                case 'LIST_REVERSE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice().reverse() : [];
                    this.definirVariavel(passo.variavel, arr);
                    return arr;
                }
                case 'LIST_SHUFFLE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel).slice() : [];
                    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
                    this.definirVariavel(passo.variavel, arr);
                    return arr;
                }
                case 'LIST_UNIQUE': {
                    const arr = Array.isArray(this.obterVariavel(passo.variavel)) ? Array.from(new Set(this.obterVariavel(passo.variavel))) : [];
                    this.definirVariavel(passo.variavel, arr);
                    return arr;
                }
                case 'LIST_MERGE': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const b = Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : [];
                    const m = a.concat(b);
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, m);
                    return m;
                }
                case 'LIST_COMMON': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const setB = new Set(Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : []);
                    const c = a.filter((x) => setB.has(x));
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, c);
                    return c;
                }
                case 'LIST_SUBTRACT': {
                    const a = Array.isArray(this.obterVariavel(passo.listaA)) ? this.obterVariavel(passo.listaA) : [];
                    const setB = new Set(Array.isArray(this.obterVariavel(passo.listaB)) ? this.obterVariavel(passo.listaB) : []);
                    const s = a.filter((x) => !setB.has(x));
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, s);
                    return s;
                }
                case 'LIST_FILTER': {
                    const a = Array.isArray(this.obterVariavel(passo.variavel)) ? this.obterVariavel(passo.variavel) : [];
                    const termo = this.interpolarTexto(String(passo.termo || ''), variaveisLocais).toLowerCase();
                    const f = a.filter((x) => String(x ?? '').toLowerCase().includes(termo));
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, f);
                    return f;
                }

                case 'TABLE_LOOKUP': {
                    const ctxs = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                    const ctx = ctxs.find((c) => c && c.id === this.contextoAtivoId);
                    const nomeTab = String(passo.tabela || '');
                    const tab = (ctx && ctx.matrizes && Array.isArray(ctx.matrizes[nomeTab])) ? ctx.matrizes[nomeTab] : ((ctx && Array.isArray(ctx[nomeTab])) ? ctx[nomeTab] : (Array.isArray(this.obterVariavel(nomeTab)) ? this.obterVariavel(nomeTab) : []));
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
                    if (passo.destinoEncontrada) this.definirVariavel(passo.destinoEncontrada, Boolean(achou));
                    if (achou && passo.mapearColunas) {
                        String(passo.mapearColunas).split(',').forEach((par) => {
                            const mPar = par.trim().match(/^(.+?)(?:->|:)(.+)$/);
                            if (!mPar) return;
                            const colOrig = mPar[1].trim();
                            const varDest = mPar[2].trim();
                            if (colOrig && varDest && achou[colOrig] !== undefined) this.definirVariavel(varDest, achou[colOrig]);
                        });
                    }
                    return achou;
                }

                case 'JSON_PARSE': {
                    const txtJ = this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    let objJ = null;
                    try { objJ = JSON.parse(txtJ); } catch (_) { objJ = null; }
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, objJ);
                    return objJ;
                }

                case 'JSON_STRINGIFY': {
                    const vOrig = passo.variavel ? this.obterVariavel(passo.variavel) : passo.valor;
                    const strJ = JSON.stringify(vOrig ?? null);
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, strJ);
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
                    if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rMsg && rMsg.ButtonPressed) || 'OK');
                    return rMsg;
                }

                case 'DIALOG_INPUT': {
                    if (!this.dialogos || typeof this.dialogos.exibirDialogoInputSequencial !== 'function') return { ButtonPressed: 'OK', UserInput: passo.valorPadrao || '' };
                    const rInp = await this.dialogos.exibirDialogoInputSequencial({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Entrada'), variaveisLocais),
                        mensagem: this.interpolarTexto(String(passo.mensagem || ''), variaveisLocais),
                        valorPadrao: this.interpolarTexto(String(passo.valorPadrao || ''), variaveisLocais)
                    });
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, (rInp && rInp.UserInput) ?? '');
                    if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rInp && rInp.ButtonPressed) || 'OK');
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, listaOut);
                    return listaOut;
                }


                case 'CLIPBOARD_GET': {
                    let txtClip = '';
                    try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) txtClip = await navigator.clipboard.readText(); } catch (_) { txtClip = ''; }
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, txtClip);
                    return txtClip;
                }

                case 'CLIPBOARD_SET': {
                    const txtSet = this.interpolarTexto(String(passo.texto || ''), variaveisLocais);
                    try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(txtSet); return true; } catch (_) { return false; }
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
                    if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, valDt);
                    if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rDt && rDt.ButtonPressed) || 'Cancel');
                    return valDt;
                }

                case 'DIALOG_SELECT_LIST': {
                    if (!this.dialogos || typeof this.dialogos.exibirDialogoSelecaoMovimento !== 'function') return { ButtonPressed: 'OK', SelectedItem: '' };
                    const baseLista = passo.itensVar && Array.isArray(this.obterVariavel(passo.itensVar))
                        ? this.obterVariavel(passo.itensVar).slice()
                        : (Array.isArray(passo.opcoes) ? passo.opcoes.slice() : []);
                    const fxRaw = passo.opcoesFixas ? this.interpolarTexto(String(passo.opcoesFixas), variaveisLocais) : '';
                    const fixas = fxRaw ? fxRaw.split(fxRaw.includes('|') ? '|' : ',').map((s) => s.trim()).filter(Boolean) : [];
                    const hRaw = String(this.obterVariavel(passo.historicoVar || 'v_Movimento_Historico', '') || '');
                    const sepH = /\r?\n/.test(hRaw) ? /\r?\n/ : (hRaw.includes('|') ? '|' : ',');
                    const hist = hRaw ? hRaw.split(sepH).map((s) => s.trim()).filter(Boolean).slice(0, Number(this.obterVariavel('c_Mov_NHistExtra', 5)) || 5) : [];
                    const opcoesMontadas = Array.from(new Set(fixas.slice(0, 1).concat(hist, baseLista, fixas.slice(1))));
                    const rSel = await this.dialogos.exibirDialogoSelecaoMovimento({
                        titulo: this.interpolarTexto(String(passo.titulo || 'Selecionar'), variaveisLocais),
                        mensagem: this.interpolarTexto(String(passo.mensagem || ''), variaveisLocais),
                        itens: opcoesMontadas
                    });
                    if (passo.itemDestino && rSel && rSel.SelectedItem !== undefined) this.definirVariavel(passo.itemDestino, rSel.SelectedItem);
                    if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rSel && rSel.ButtonPressed) || 'OK');
                    return rSel;
                }

                case 'DIALOG_FORM': {
                    if (!this.dialogos) return { ButtonPressed: 'OK' };
                    const ctxsF = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                    const ctxF = ctxsF.find((c) => c && c.id === this.contextoAtivoId);
                    const defTela = passo.telaId && ctxF && ctxF.telasDialogo && ctxF.telasDialogo[passo.telaId];
                    if (defTela && typeof this.dialogos.exibirFormularioDeclarativoCompacto === 'function') {
                        const valsAtual = {};
                        (defTela.campos || []).forEach((cp) => { valsAtual[cp.variavel] = this.obterVariavel(cp.variavel); });
                        const rDecl = await this.dialogos.exibirFormularioDeclarativoCompacto(defTela, valsAtual);
                        if (rDecl && rDecl.valores) {
                            Object.keys(rDecl.valores).forEach((k) => this.definirVariavel(k, rDecl.valores[k]));
                        }
                        if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rDecl && rDecl.ButtonPressed) || 'OK');
                        return rDecl;
                    }
                    if (typeof this.dialogos.exibirDialogoConfiguracao !== 'function') return { ButtonPressed: 'OK' };
                    const rFrm = await this.dialogos.exibirDialogoConfiguracao({
                        Selecionar: this.obterVariavel('v_CFGSelecionar', 'Manual'),
                        PrimeiroPlano: this.obterVariavel('v_CFGPrimeiroPlano', true),
                        EtqtListaRemoverTp0Txt: this.obterVariavel('v_CFGEtqtListaRemoverTp0Txt', ''),
                        EtqtListaRemoverTp1Lista: this.obterVariavel('v_CFGEtqtListaRemoverTp1Lista', ''),
                        EtqtListaRemoverTp2Lista: this.obterVariavel('v_CFGEtqtListaRemoverTp2Lista', ''),
                        EtqtListaRemoverTp3Lista: this.obterVariavel('v_CFGEtqtListaRemoverTp3Lista', ''),
                        EtqtListaIncluir1: this.obterVariavel('v_CFGEtqtListaIncluir1', ''),
                        EtqtListaIncluir2: this.obterVariavel('v_CFGEtqtListaIncluir2', ''),
                        EtiquetaEntrada: this.obterVariavel('v_CFGEtiquetaEntrada', false),
                        EtiquetaSaida: this.obterVariavel('v_CFGEtiquetaSaida', true),
                        EtiquetaControleExcludente: this.obterVariavel('v_CFGEtiquetaControleExcludente', false),
                        MarcarLidosDocsAutos: this.obterVariavel('v_CFGMarcarLidosDocsAutos', true),
                        PrazosEmAbertoVerf: this.obterVariavel('v_CFGPrazosEmAbertoVerf', false)
                    });
                    if (rFrm && rFrm.valores) {
                        Object.keys(rFrm.valores).forEach((k) => this.definirVariavel('v_CFG' + k, rFrm.valores[k]));
                    }
                    if (passo.botaoDestino) this.definirVariavel(passo.botaoDestino, (rFrm && rFrm.ButtonPressed) || 'OK');
                    return rFrm;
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
                            const txtObj = elsW.map((e) => String(e.innerText || e.textContent || '')).join('\n');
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
                        if (passo.variavelDestino) this.definirVariavel(passo.variavelDestino, resW);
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

                default:
                    return null;
            }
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
                    if (noSt.variavelRetornoTitulo) { this.definirVariavel(noSt.variavelRetornoTitulo, resMatchSt.valorTitulo); resultado[noSt.variavelRetornoTitulo] = resMatchSt.valorTitulo; }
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
                    if (nomeVar) this.definirVariavel(nomeVar, finalVal);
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
                this.definirVariavel(variavelDestino, resp.valor);
                if (variavelDestino !== nomeVar) prefixos.push(variavelDestino);
            }
            prefixos.forEach((p) => {
                if (!p) return;
                this.definirVariavel(p + '_dataMudanca', resp.dataMudanca || '');
                this.definirVariavel(p + '_dataMudancaLocal', resp.dataMudancaLocal || '');
                this.definirVariavel(p + '_atualizadoEm', resp.atualizadoEm || 0);
                this.definirVariavel(p + '_versao', resp.versao || 0);
                this.definirVariavel(p + '_autor', resp.autorUltimaMudanca || '');
                this.definirVariavel(p + '_esperouMs', resp.esperouMs || 0);
            });
            if (variavelMetadados) {
                this.definirVariavel(variavelMetadados, {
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
                });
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
            const id = String(contextoId || this.contextoAtivoId || 'pje_trf1_1g');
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
                !/\/pje\/Processo\//i.test(url) &&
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
                        const nmP = (idxEq >= 0 ? limpo.slice(0, idxEq) : limpo).trim().replace(/^this\./, '');
                        if (!nmP) return;
                        locaisCmdSet.add(nmP);
                        if (!Object.prototype.hasOwnProperty.call(variaveisIniciais, nmP) && idxEq >= 0) {
                            variaveisIniciais[nmP] = limpo.slice(idxEq + 1).trim().replace(/^["']|["']$/g, '');
                        }
                    });
                }
                if (locaisCmdSet.size > 0) variaveisIniciais.__locaisDeclaradas = locaisCmdSet;
                if (variaveisIniciais && typeof variaveisIniciais === 'object') {
                    Object.keys(variaveisIniciais).forEach((k) => {
                        if (!k.startsWith('__') && !locaisCmdSet.has(k)) this.definirVariavel(k, variaveisIniciais[k]);
                    });
                }
                this.registrarLog(frameExec.rotulo || cmd.id, '▶ Iniciando (' + (gatilho || 'manual') + ')');
                await this._executarSequenciaPassosComLabels(passos, variaveisIniciais, (j, tot) => {
                    frameExec.caminhoPasso = `${j + 1}/${tot}`;
                    const regF = this._rotinasAtivasMap.get(fiberCmdId);
                    if (regF) regF.caminhoPasso = `${j + 1}/${tot}`;
                });
                this._rotinasAtivasMap.delete(fiberCmdId);
                this.registrarLog(frameExec.rotulo || cmd.id, '✓ Concluído');
                return true;
            } catch (sinalOuErro) {
                this._rotinasAtivasMap.delete(fiberCmdId);
                if (!(sinalOuErro && (sinalOuErro.__jusgovReturnSignal || sinalOuErro.__jusgovStopFlowSignal))) {
                    this.registrarLog('AntiAbortCmd', `Comando ${cmd.id} encerrado por erro: ${String(sinalOuErro && sinalOuErro.message ? sinalOuErro.message : sinalOuErro)}`);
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
                Object.keys(variaveisIniciais).forEach((k) => this.definirVariavel(k, variaveisIniciais[k]));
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
            this._pilhaFluxosExecucao.push(frameExec);
            let ultimoResultado = null;
            let passosExecutados = 0;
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
                    throw sinalRet;
                }
            } finally {
                this._pilhaFluxosExecucao.pop();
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
            const casarChave = (c) => Boolean(c && (c.id === chave || c.nomePad === chave || c.nome === chave));
            const casarCtx = (c) => !ctxFiltro || !c.contextoId || c.contextoId === ctxFiltro;

            const cmdUsr = usuario.find((c) => casarCtx(c) && casarChave(c));
            if (cmdUsr && Array.isArray(cmdUsr.passos)) return cmdUsr;

            const todosInternos = internosRaiz.concat(internosCtx);
            const cmdOvr = todosInternos.find((c) => casarCtx(c) && casarChave(c) && ovr[c.id]);
            if (cmdOvr) {
                const aplicado = Object.assign({}, cmdOvr, ovr[cmdOvr.id]);
                if (Array.isArray(aplicado.passos)) return aplicado;
            }
            const cmdDeclarativoPuro = todosInternos.find((c) => casarCtx(c) && casarChave(c) && Array.isArray(c.passos) && c.passos.length > 0 &&
                !(c.passos.length === 1 && c.passos[0] && String(c.passos[0].acao || '').toUpperCase() === 'CALL_SUBFLOW' && c.passos[0].subfluxo === chave));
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
            if (customBd && !(parametros && parametros.__ignorarOverrideBd === chave)) {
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
                        const mDp = dp.match(/^([A-Za-z_][A-Za-z0-9_-]*)(?:\s*=\s*(.+))?$/);
                        if (!mDp) return;
                        const nmP = mDp[1];
                        if (idxP < posArgs.length && posArgs[idxP] !== undefined) {
                            paramsInternos[nmP] = posArgs[idxP];
                        } else if (!Object.prototype.hasOwnProperty.call(paramsInternos, nmP) && mDp[2] !== undefined) {
                            paramsInternos[nmP] = mDp[2].trim().replace(/^["']|["']$/g, '');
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
                if (!opcoes.manterVariaveisAtuais) {
                    this.valoresPadrao();
                }

                await this.getInfoTarefaListagem();
                await this.getInfoProcessoListagem();
                await this.getInfoProcessoTarefa();

                if (!opcoes.pularDialogoCfg) {
                    const resCfg = await this.dialogoCfg();
                    if (!resCfg.confirmado) {
                        this.emExecucao = false;
                        return { sucesso: false, motivo: 'CANCELADO_CFG' };
                    }
                }

                const modoSeq = String(this.obterVariavel('v_CFGTarefaSequencia', 'Ler e Movimentar'));
                let resAutos = null;
                if (modoSeq !== 'Apenas Movimentar') {
                    resAutos = await this.autosDocsAbrir(opcoes.raizAutos || null);
                }

                let resEtiquetas = null;
                if (this.obterVariavel('v_CFGEtiquetaAuto') === true) {
                    resEtiquetas = await this.etiquetaTarefas();
                }

                let resModAuto = null;
                if (this.obterVariavel('v_Tarefa_Agora_Auto') === true) {
                    resModAuto = await this.tarefaModAuto();
                }

                const resDialogoAcao = await this.dialogoAcao();
                if (resDialogoAcao.cancelado) {
                    this.emExecucao = false;
                    return { sucesso: false, motivo: 'CANCELADO_ACAO' };
                }

                const resMov = await this.movimentarMenuEncaminhar();
                if (resMov.executado) {
                    await this.autosDocsFechar();
                }

                this.emExecucao = false;
                return {
                    sucesso: true,
                    tarefa: this.obterVariavel('_Tarefa_Agora_TXT'),
                    processo: this.obterVariavel('_Processo_Agora_Tarefa_N'),
                    autos: resAutos,
                    etiquetas: resEtiquetas,
                    modAuto: resModAuto,
                    movimentacao: resMov
                };
            } catch (erro) {
                this.emExecucao = false;
                this.registrarLog('Main', 'Erro durante ciclo principal', { erro: String(erro && erro.message ? erro.message : erro) });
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

