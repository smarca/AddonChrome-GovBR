/* ==========================================================================
 * ARQUIVO: src/mod-automate/mod-automate.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/mod-automate.js
 *
 * @MAPA-IA
 * - Arquivo: src/mod-automate/mod-automate.js
 * - Modulo: mod-automate (Fachada Principal, Coordenador Background SW e API do Pseudo-Editor)
 * - Contexto: Background Service Worker (importScripts) e Content Script (ISOLATED World)
 * - Dependencias: Opcionais JusGovAutomateSeletores, JusGovAutomateEspera, JusGovAutomateDialogos,
 *   JusGovAutomateMotorFluxo (com degradacao graciosa Null Object caso qualquer subarquivo falte)
 * - Responsabilidade: Orquestrar o Modulo de Automacao PJe de forma 100% isolada e desacoplada,
 *   permitindo desativacao total via chave mestra (`automatePjeAtivo: false` por padrao), coordenacao
 *   de abas do PJe (Tarefas <-> Autos Digitais) no Background SW e exposicao da API declarativa
 *   JSON para o futuro Pseudo-Editor.
 * - Isolamento: Se a pasta `src/mod-automate/` inteira ou qualquer arquivo `.js`/`.json` for excluido,
 *   o restante da extensao continua operando sem nenhum erro (`ENG-01`, `ENG-02`).
 * ========================================================================== */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovModuloAutomate = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Schema minimo de seguranca caso `automate-dados.json` tenha sido removido do disco.
     */
    const SCHEMA_FALLBACK_VAZIO = Object.freeze({
        meta: { modulo: 'mod-automate', versaoSchema: '1.1.0-fallback', nome: 'JusGovBR Automação de Tarefas - Motor Declarativo RPA' },
        contextosAutomacao: [],
        variaveisPadrao: {
            configuracao: {
                v_CFGTarefaSequencia: 'Ler e Movimentar',
                v_CFGQtdPagsSequencia: 1,
                v_CFGAutosLista: 'Sentença, Decisão, Despacho, Acórdão',
                v_CFGAutosSoma: 'Perícia, Laudo',
                v_CFGTermoPesquisa: '',
                v_CFGEtiquetaAuto: true,
                v_CFGMovimentar: 'Perguntar, com Sugestão Padrão'
            },
            constantes: {
                c_EtiquetaManterPadrao: ''
            },
            estadoExecucao: {
                v_ContadorProcSequencialX: 0
            }
        },
        opcoesDialogoConfig: {},
        listaMovimentosPadrao: ['- Não Movimentar, Só Tarefas'],
        tabelaMenuMovimentos: [],
        algoritmosEsperaIteracao: {},
        telas: {},
        repositorioObjetos: {},
        fluxosDeclarativos: {}
    });

    /**
     * Fachada Principal do Modulo de Automacao PJe (`src/mod-automate/`).
     */
    class JusGovModuloAutomate {
        /**
         * @param {Object} [opcoes]
         * @param {boolean} [opcoes.ativo=false] Estado inicial da chave mestra `automatePjeAtivo`.
         * @param {Object} [opcoes.dadosAutomate] Schema JSON injetado diretamente (ex.: testes ou preload).
         * @param {boolean} [opcoes.modoInstantaneo=false] Desativa delays em testes headless.
         * @param {Document} [opcoes.documentoRaiz]
         */
        constructor(opcoes = {}) {
            this.ativo = Boolean(opcoes && opcoes.ativo);
            this.modoInstantaneo = Boolean(opcoes && opcoes.modoInstantaneo);
            this.documentoRaiz = (opcoes && opcoes.documentoRaiz)
                ? opcoes.documentoRaiz
                : (typeof document !== 'undefined' ? document : null);

            const globalRef = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);
            const dadosIniciais = (opcoes && opcoes.dadosAutomate) ||
                (globalRef && globalRef.__JUSGOV_AUTOMATE_DADOS_PRELOAD__) ||
                SCHEMA_FALLBACK_VAZIO;

            this.dadosAutomate = JSON.parse(JSON.stringify(dadosIniciais));
            this.seletores = null;
            this.espera = null;
            this.dialogos = null;
            this.motorFluxo = null;
            this.minimizado = false;
            this.fechadaNaAba = true;
            this.barraX = null;
            this.contextosOverrides = {};
            this._limparOuvintesBarra = null;
            this.monitorAtivo = false;
            this.modoMonitor = 'Silente';
            this._ultimoCnjAberto = '';
            this._processandoNovoProc = false;
            this._timerMonitorProc = null;
            this._observerMonitorProc = null;
            this._listenerCliqueMonitor = null;
            this._topicoSinteseAtivadoNesteFrame = false;
            this._ultimoCnjTopicoSintese = '';
            this._executandoTopicoSintese = false;
            this._timerTopicoSintese = null;
            this._observerTopicoSintese = null;
            this._statusPrincipal = '';
            this._substatus = '';
            this._fluxoAtual = '';
            this._ondeFluxo = '';
            this._contextoExec = '';
            this._reajustarPosicaoBarraAtiva = null;
            this.execucoesPorContexto = {};
            this._ehAbaFilhaCriadaNaAutomacao = false;
            this._telemetriaSubframes = {};
            this._logsSubframes = [];
            this._tarefaSubframe = '';
            this._processoSubframe = '';
            this._idFrameLocal = 'fr_' + Math.random().toString(36).slice(2, 8);

            this._inicializarSubmodulos(opcoes);
        }

        /**
         * Fabrica estatica de Objeto Nulo (`ENG-01`) para uso seguro quando o modulo estiver ausente ou desativado.
         * @returns {Object}
         */
        static criarObjetoNuloAutomate() {
            const noopAsync = async () => ({ sucesso: false, motivo: 'NULL_OBJECT' });
            return Object.freeze({
                ativo: false,
                estaAtivo: () => false,
                definirAtivo: () => false,
                carregarDadosDeclarativos: async () => SCHEMA_FALLBACK_VAZIO,
                obterSchemaDeclarativo: () => SCHEMA_FALLBACK_VAZIO,
                registrarObjetoUI: () => false,
                registrarFluxoDeclarativo: () => false,
                executarSubfluxo: noopAsync,
                executarFluxoDeclarativo: noopAsync,
                executarCicloPrincipal: noopAsync,
                abortarExecucao: () => {},
                tratarMensagemRuntime: () => false
            });
        }

        /**
         * Instancia os submodulos POO caso suas classes estejam carregadas no contexto atual.
         * @private
         */
        _inicializarSubmodulos(opcoes = {}) {
            const globalRef = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);
            const ClasseSeletores = (opcoes && opcoes.ClasseSeletores) || (globalRef && globalRef.JusGovAutomateSeletores);
            const ClasseEspera = (opcoes && opcoes.ClasseEspera) || (globalRef && globalRef.JusGovAutomateEspera);
            const ClasseDialogos = (opcoes && opcoes.ClasseDialogos) || (globalRef && globalRef.JusGovAutomateDialogos);
            const ClasseMotorFluxo = (opcoes && opcoes.ClasseMotorFluxo) || (globalRef && globalRef.JusGovAutomateMotorFluxo);

            if (typeof ClasseSeletores === 'function') {
                this.seletores = new ClasseSeletores({
                    repositorioObjetos: this.dadosAutomate.repositorioObjetos || {},
                    documentoRaiz: this.documentoRaiz
                });
            }

            if (typeof ClasseEspera === 'function') {
                this.espera = new ClasseEspera({
                    seletores: this.seletores,
                    configAlgoritmos: this.dadosAutomate.algoritmosEsperaIteracao || {},
                    modoInstantaneo: this.modoInstantaneo
                });
            }

            if (typeof ClasseDialogos === 'function') {
                this.dialogos = new ClasseDialogos({
                    documentoRaiz: this.documentoRaiz,
                    manipuladorMock: opcoes ? opcoes.manipuladorMockDialogos : null
                });
            }

            if (typeof ClasseMotorFluxo === 'function') {
                this.motorFluxo = new ClasseMotorFluxo({
                    dadosAutomate: this.dadosAutomate,
                    seletores: this.seletores,
                    espera: this.espera,
                    dialogos: this.dialogos,
                    ponteAbas: (acao, payload) => this.enviarComandoBackground(acao, payload),
                    onStatus: (texto, detalhe) => this._notificarStatusBarraTopo(texto, detalhe),
                    onTelemetria: (snap) => this._tratarTelemetriaMotorLocal(snap)
                });
            }
        }

        /**
         * Ativa ou desativa globalmente o modulo de automacao.
         * Quando desativado (`false`), interrompe imediatamente qualquer aguardo/fluxo em andamento
         * e remove a barra flutuante caso nao haja auto-ativacao por dominio na aba.
         * @param {boolean} novoEstado
         * @param {Object} [opcoes]
         * @returns {boolean}
         */
        definirAtivo(novoEstado, opcoes = {}) {
            this.ativo = Boolean(novoEstado);
            if (!this.ativo) {
                this._escopoForcadoSessao = '';
                this._papelGuiaAutomate = '';
                this.abortarExecucao();
                this.fechadaNaAba = true;
            } else {
                if (opcoes && opcoes.restaurarBarra === true) {
                    this.fechadaNaAba = false;
                    if (opcoes.expandir === true) this.minimizado = false;
                }
            if (typeof window !== 'undefined' && window === window.top) {
                this.carregarDadosDeclarativos().then(() => {
                    this._sincronizarAbaFilhaAutomacao();
                    this.renderizarOuRemoverBarraControlePje(true);
                }).catch(() => { });
            }
            }
            this.renderizarOuRemoverBarraControlePje(true);
            return this.ativo;
        }

        /**
         * Retorna se o modulo de automacao esta habilitado.
         * @returns {boolean}
         */
        estaAtivo() {
            return Boolean(this.ativo);
        }

        /**
         * Interrompe qualquer espera, loop ou dialogo aberto pelo modulo.
         */
        abortarExecucao() {
            if (typeof this.pararMonitorAutomacao === 'function') {
                this.pararMonitorAutomacao();
            }
            if (this.espera && typeof this.espera.definirAbortar === 'function') {
                this.espera.definirAbortar(true);
            }
            if (this.dialogos && typeof this.dialogos.fecharDialogoAtivo === 'function') {
                this.dialogos.fecharDialogoAtivo();
            }
            if (this.motorFluxo) {
                if (typeof this.motorFluxo.cancelarArvoreTarefasParalelas === 'function') {
                    this.motorFluxo.cancelarArvoreTarefasParalelas();
                }
                this.motorFluxo.emExecucao = false;
            }
        }

        /**
         * Carrega ou atualiza o schema declarativo (`automate-dados.json`) via objeto direto,
         * preload global ou IPC `OBTER_ARQUIVO_JSON_ESTATICO` do Background SW.
         * @param {Object} [dadosCustom]
         * @returns {Promise<Object>}
         */
        async carregarDadosDeclarativos(dadosCustom = null) {
            let dadosCarregados = dadosCustom;

            if (!dadosCarregados) {
                const globalRef = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);
                if (globalRef && globalRef.__JUSGOV_AUTOMATE_DADOS_PRELOAD__) {
                    dadosCarregados = globalRef.__JUSGOV_AUTOMATE_DADOS_PRELOAD__;
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        const ClsMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : null;
                        const respPacs = await new Promise((resolve) => {
                            chrome.runtime.sendMessage({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (r) => resolve(chrome.runtime.lastError ? null : r));
                        });
                        if (respPacs && respPacs.ok && Array.isArray(respPacs.itens) && respPacs.itens.length > 0) {
                            const mesclado = { contextos: [], variaveisGlobaisPreDefinidas: [], comandosInternos: [], repositorioObjetos: {}, variaveisPadrao: {}, algoritmosEsperaIteracao: {} };
                            const idsCtxVistos = new Set();
                            const anexarPacote = (pacObj) => {
                                if (!pacObj || typeof pacObj !== 'object') return;
                                const listaC = Array.isArray(pacObj.contextos) ? pacObj.contextos : (pacObj.id ? [pacObj] : []);
                                listaC.forEach((cOrig) => {
                                    if (!cOrig || !cOrig.id) return;
                                    let c = cOrig;
                                    let idFinal = String(c.id);
                                    if (idsCtxVistos.has(idFinal)) {
                                        let nDup = 2;
                                        while (idsCtxVistos.has(idFinal + '_' + nDup)) nDup++;
                                        idFinal = idFinal + '_' + nDup;
                                        c = Object.assign({}, c, { id: idFinal, nome: String(c.nome || c.id).trim() + ' (' + nDup + ')' });
                                        if (Array.isArray(c.comandosInternos)) {
                                            c.comandosInternos = c.comandosInternos.map((cm) => cm ? Object.assign({}, cm, { contextoId: idFinal }) : cm);
                                        }
                                    }
                                    idsCtxVistos.add(idFinal);
                                    mesclado.contextos.push(c);
                                    if (c.repositorioObjetos && typeof c.repositorioObjetos === 'object') Object.assign(mesclado.repositorioObjetos, c.repositorioObjetos);
                                    if (Array.isArray(c.comandosInternos)) mesclado.comandosInternos.push(...c.comandosInternos);
                                });
                                const listaG = Array.isArray(pacObj.variaveisGlobaisPreDefinidas) ? pacObj.variaveisGlobaisPreDefinidas : (Array.isArray(pacObj.globais) ? pacObj.globais : []);
                                listaG.forEach((g) => {
                                    if (g && g.nome && !mesclado.variaveisGlobaisPreDefinidas.some((x) => x && x.nome === g.nome)) mesclado.variaveisGlobaisPreDefinidas.push(g);
                                });
                            };
                            respPacs.itens.filter((it) => it.tipo === 'json' && it.dados).forEach((it) => anexarPacote(it.dados));
                            if (ClsMd) {
                                const parser = new ClsMd();
                                respPacs.itens.filter((it) => it.tipo === 'md' && it.texto).forEach((it) => {
                                    try { anexarPacote(parser.compilarMarkdownParaDados(it.texto)); } catch (_) { }
                                });
                            }
                            if (mesclado.contextos.length > 0 || mesclado.variaveisGlobaisPreDefinidas.length > 0) {
                                dadosCarregados = mesclado;
                            }
                        }
                        // Carga sequencial (1.md, 2.md... / 1.json, 2.json...) ja concluida via OBTER_PACOTES_MODULO
                    } catch (eIpc) {
                        dadosCarregados = null;
                    }
                }
            }

            if (!dadosCarregados || typeof dadosCarregados !== 'object') {
                dadosCarregados = { contextos: [], comandosInternos: [], repositorioObjetos: {}, variaveisPadrao: {}, algoritmosEsperaIteracao: {} };
            }
            if (dadosCarregados && typeof dadosCarregados === 'object') {
                this.dadosAutomate = JSON.parse(JSON.stringify(dadosCarregados));
                try {
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.get === 'function') {
                        const overridesBd = await new Promise((resolve) => {
                            chrome.storage.local.get(['jusgovAutomateObjetosUsuario', 'jusgovAutomateComandosUsuario', 'jusgovAutomateComandosOverrides', 'jusgovAutomateContextosUsuario', 'jusgovAutomateContextosOcultos', 'jusgovAutomateGlobaisUsuario', 'jusgovAutomateVariaveisUsuario'], (r) => resolve(r || {}));
                        });
                        if (Array.isArray(overridesBd.jusgovAutomateContextosOcultos) && overridesBd.jusgovAutomateContextosOcultos.length > 0) {
                            const ocultosSet = new Set(overridesBd.jusgovAutomateContextosOcultos);
                            if (Array.isArray(this.dadosAutomate.contextos)) {
                                this.dadosAutomate.contextos = this.dadosAutomate.contextos.filter((c) => c && !ocultosSet.has(c.id));
                            }
                            if (Array.isArray(overridesBd.jusgovAutomateContextosUsuario)) {
                                overridesBd.jusgovAutomateContextosUsuario = overridesBd.jusgovAutomateContextosUsuario.filter((c) => c && !ocultosSet.has(c.id));
                            }
                        }
                        if (overridesBd.jusgovAutomateVariaveisUsuario && typeof overridesBd.jusgovAutomateVariaveisUsuario === 'object') {
                            const mapVarsUsr = overridesBd.jusgovAutomateVariaveisUsuario;
                            const listaCtxVars = []
                                .concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                                .concat(Array.isArray(overridesBd.jusgovAutomateContextosUsuario) ? overridesBd.jusgovAutomateContextosUsuario : []);
                            listaCtxVars.forEach((ctxV) => {
                                const vu = ctxV && ctxV.id ? mapVarsUsr[ctxV.id] : null;
                                if (!vu || typeof vu !== 'object') return;
                                if (!ctxV.estadoInicial) ctxV.estadoInicial = { configuracao: {}, sessao: {}, variaveis: {} };
                                if (!ctxV.estadoInicial.variaveis) ctxV.estadoInicial.variaveis = {};
                                if (vu.escalares && typeof vu.escalares === 'object') {
                                    Object.assign(ctxV.estadoInicial.variaveis, vu.escalares);
                                    Object.assign(this.dadosAutomate.variaveisPadrao, vu.escalares);
                                }
                                if (Array.isArray(vu.ocultas)) {
                                    vu.ocultas.forEach((ko) => { delete ctxV.estadoInicial.variaveis[ko]; delete this.dadosAutomate.variaveisPadrao[ko]; });
                                }
                                if (Array.isArray(vu.vinculosDom)) ctxV.variaveisVinculadasDom = vu.vinculosDom;
                                if (vu.matrizes && typeof vu.matrizes === 'object') {
                                    ctxV.matrizes = Object.assign({}, ctxV.matrizes || {}, vu.matrizes);
                                    if (Array.isArray(vu.matrizes.tabelaMenuMovimentos)) ctxV.tabelaMenuMovimentos = vu.matrizes.tabelaMenuMovimentos;
                                }
                            });
                        }
                        if (overridesBd.jusgovAutomateObjetosUsuario && typeof overridesBd.jusgovAutomateObjetosUsuario === 'object') {
                            this.dadosAutomate.repositorioObjetos = Object.assign(
                                {},
                                this.dadosAutomate.repositorioObjetos || {},
                                overridesBd.jusgovAutomateObjetosUsuario
                            );
                        }
                        if (overridesBd.jusgovAutomateComandosOverrides && typeof overridesBd.jusgovAutomateComandosOverrides === 'object') {
                            const mapOvr = overridesBd.jusgovAutomateComandosOverrides;
                            if (Array.isArray(this.dadosAutomate.comandosInternos)) {
                                this.dadosAutomate.comandosInternos = this.dadosAutomate.comandosInternos.map((c) =>
                                    (c && c.id && mapOvr[c.id]) ? Object.assign({}, c, mapOvr[c.id], { id: c.id }) : c
                                );
                            }
                            if (Array.isArray(this.dadosAutomate.contextos)) {
                                this.dadosAutomate.contextos.forEach((ctx) => {
                                    if (ctx && Array.isArray(ctx.comandosInternos)) {
                                        ctx.comandosInternos = ctx.comandosInternos.map((c) =>
                                            (c && c.id && mapOvr[c.id]) ? Object.assign({}, c, mapOvr[c.id], { id: c.id }) : c
                                        );
                                    }
                                });
                            }
                            this.dadosAutomate.comandosOverrides = mapOvr;
                        }
                        if (Array.isArray(overridesBd.jusgovAutomateComandosUsuario)) {
                            this.dadosAutomate.comandosUsuario = overridesBd.jusgovAutomateComandosUsuario;
                        }
                        if (Array.isArray(overridesBd.jusgovAutomateContextosUsuario)) {
                            this.dadosAutomate.contextosUsuario = overridesBd.jusgovAutomateContextosUsuario;
                        }
                        if (Array.isArray(overridesBd.jusgovAutomateGlobaisUsuario)) {
                            this.dadosAutomate.globaisUsuario = overridesBd.jusgovAutomateGlobaisUsuario;
                        }
                    }
                } catch (eMergeBd) { /* silencioso em headless/mock */ }
                if (this.contextosOverrides && Object.keys(this.contextosOverrides).length > 0) {
                    this.aplicarSobrescritasContextos(this.contextosOverrides);
                }
                if (Array.isArray(this.dadosAutomate.contextos)) {
                    if (!this.dadosAutomate.repositorioObjetos) this.dadosAutomate.repositorioObjetos = {};
                    if (!this.dadosAutomate.variaveisPadrao) this.dadosAutomate.variaveisPadrao = {};
                    this.dadosAutomate.contextos.forEach((ctxItem) => {
                        if (ctxItem && ctxItem.repositorioObjetos && typeof ctxItem.repositorioObjetos === 'object') {
                            Object.keys(ctxItem.repositorioObjetos).forEach((kObj) => {
                                if (!this.dadosAutomate.repositorioObjetos[kObj]) this.dadosAutomate.repositorioObjetos[kObj] = ctxItem.repositorioObjetos[kObj];
                            });
                        }
                        if (ctxItem && ctxItem.estadoInicial && ctxItem.estadoInicial.variaveis && typeof ctxItem.estadoInicial.variaveis === 'object') {
                            Object.keys(ctxItem.estadoInicial.variaveis).forEach((kVar) => {
                                if (this.dadosAutomate.variaveisPadrao[kVar] === undefined) this.dadosAutomate.variaveisPadrao[kVar] = ctxItem.estadoInicial.variaveis[kVar];
                            });
                        }
                    });
                }
                if (this.seletores) {
                    this.seletores.definirRepositorioObjetos(this.dadosAutomate.repositorioObjetos || {}, true);
                }                if (this.espera) {
                    this.espera.definirConfigAlgoritmos(this.dadosAutomate.algoritmosEsperaIteracao || {});
                }
                if (this.motorFluxo) {
                    this.motorFluxo.dadosAutomate = this.dadosAutomate;
                    this.motorFluxo.valoresPadrao();
                }
            }

            return this.dadosAutomate;
        }

        /**
         * Retorna uma copia profunda do schema declarativo atual (para inspecao/edicao no Pseudo-Editor).
         * @returns {Object}
         */
        obterSchemaDeclarativo() {
            return JSON.parse(JSON.stringify(this.dadosAutomate));
        }

        /**
         * Registra ou atualiza um objeto XPath/CSS/PAD-Custom no repositorio em memoria (API Pseudo-Editor).
         * @param {string} idObjeto
         * @param {Object} definicaoObjeto
         * @returns {boolean}
         */
        registrarObjetoUI(idObjeto, definicaoObjeto) {
            if (!idObjeto || !definicaoObjeto || typeof definicaoObjeto !== 'object') return false;
            if (!this.dadosAutomate.repositorioObjetos) {
                this.dadosAutomate.repositorioObjetos = {};
            }
            this.dadosAutomate.repositorioObjetos[idObjeto] = JSON.parse(JSON.stringify(definicaoObjeto));
            if (this.seletores) {
                return this.seletores.registrarObjeto(idObjeto, definicaoObjeto);
            }
            return true;
        }

        /**
         * Registra ou atualiza um fluxo declarativo JSON no motor (API Pseudo-Editor).
         * @param {string} idFluxo
         * @param {Object} definicaoFluxo
         * @returns {boolean}
         */
        registrarFluxoDeclarativo(idFluxo, definicaoFluxo) {
            if (!this.motorFluxo) return false;
            return this.motorFluxo.registrarFluxoDeclarativo(idFluxo, definicaoFluxo);
        }

        /**
         * Executa qualquer subfluxo do PJe (ex.: `'SetInfo_Tarefa'`, `'Etiqueta_Tarefas'`, `'TarefaModAuto'`),
         * respeitando a chave mestra `this.ativo`.
         * @param {string} nomeSubfluxo
         * @param {Object} [parametros]
         * @returns {Promise<any>}
         */
        async executarSubfluxo(nomeSubfluxo, parametros = {}) {
            if (!this.ativo) {
                return { sucesso: false, motivo: 'MODULO_DESATIVADO' };
            }
            if (!this.motorFluxo) {
                return { sucesso: false, motivo: 'MOTOR_INDISPONIVEL' };
            }
            return this.motorFluxo.executarSubfluxoPorNome(nomeSubfluxo, parametros);
        }

        /**
         * Executa um fluxo declarativo JSON customizado (criado pelo Pseudo-Editor), respeitando `this.ativo`.
         * @param {string|Object} idOuFluxo
         * @param {Object} [variaveisLocais]
         * @returns {Promise<Object>}
         */
        async executarFluxoDeclarativo(idOuFluxo, variaveisLocais = {}) {
            if (!this.ativo) {
                return { sucesso: false, motivo: 'MODULO_DESATIVADO' };
            }
            if (!this.motorFluxo) {
                return { sucesso: false, motivo: 'MOTOR_INDISPONIVEL' };
            }
            return this.motorFluxo.executarFluxoDeclarativo(idOuFluxo, variaveisLocais);
        }

        /**
         * Executa o ciclo principal de automacao PJe (`Cópia_de_Main`), respeitando `this.ativo`.
         * @param {Object} [opcoes]
         * @returns {Promise<Object>}
         */
        async executarCicloPrincipal(opcoes = {}) {
            if (!this.ativo) {
                return { sucesso: false, motivo: 'MODULO_DESATIVADO' };
            }
            if (!this.motorFluxo) {
                return { sucesso: false, motivo: 'MOTOR_INDISPONIVEL' };
            }
            return this.motorFluxo.executarCicloPrincipal(opcoes);
        }

        // =========================================================================
        // MONITOR AUTOMÁTICO DE NOVO PROCESSO SELECIONADO -> ABRIR AUTOS DIGITAIS
        // =========================================================================

        /**
         * Inicia o monitoramento na aba inteira (incluindo iframe#ngFrame cross-origin via Background SW)
         * para detectar sempre que um novo processo for selecionado no PJe e abrir automaticamente os autos.
         * @param {string} [modo='Silente']
         */
        possuiExecucaoAtiva() {
            const ids = Object.keys(this.execucoesPorContexto || {});
            for (let i = 0; i < ids.length; i++) {
                const ex = this.execucoesPorContexto[ids[i]];
                if (ex && ex.ativo) return true;
            }
            return Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
        }

        estaContextoPausado(ctxId = '') {
            if (ctxId && this.execucoesPorContexto[ctxId]) {
                return Boolean(this.execucoesPorContexto[ctxId].pausado);
            }
            const ids = Object.keys(this.execucoesPorContexto || {});
            if (ids.length === 0) return Boolean(this._monitorLocalPausado);
            return ids.every((k) => this.execucoesPorContexto[k] && this.execucoesPorContexto[k].pausado);
        }

        _persistirSessaoMonitorGlobal() {
            if (typeof window === 'undefined' || window !== window.top || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            const ativoAlgum = this.possuiExecucaoAtiva();
            try {
                chrome.storage.local.set({
                    jusgovAutomateMonitorSessao: {
                        ativo: ativoAlgum,
                        modo: this.modoMonitor || 'Silente',
                        pausado: this.estaContextoPausado(),
                        contextosAtivos: JSON.parse(JSON.stringify(this.execucoesPorContexto || {})),
                        ultimoStatusGlobal: {
                            status: this._statusPrincipal || '',
                            substatus: this._substatus || '',
                            texto: this._statusBarraTexto || '',
                            detalhe: this._statusBarraDetalhe || ''
                        },
                        visualizarAutos: this.motorFluxo ? (this.motorFluxo.obterVariavel('v_VisualizarAutos', true) !== false) : true,
                        marcarLidos: this.motorFluxo ? Boolean(this.motorFluxo.obterVariavel('v_CFGMarcarLidosDocsAutos', true)) : true,
                        ts: Date.now()
                    }
                }).catch(() => { });
            } catch (_) { }
        }

        _sincronizarAbaFilhaAutomacao(sessaoOpcional = null) {
            if (typeof window === 'undefined' || window !== window.top) return;
            const aplicarSessao = (sess) => {
                const ctxs = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
                const ehFilhaPassiva = ctxs.length > 0 && ctxs.every((c) => c.ehSubtelaFilhaPassiva);
                if (!ehFilhaPassiva) {
                    this._ehAbaFilhaCriadaNaAutomacao = false;
                    return;
                }
                const ativaPai = Boolean(sess && sess.ativo && (Date.now() - Number(sess.ts || 0) < 12 * 3600000));
                if (ativaPai) {
                    const eraFilha = this._ehAbaFilhaCriadaNaAutomacao;
                    this._ehAbaFilhaCriadaNaAutomacao = true;
                    if (!eraFilha) {
                        this.fechadaNaAba = false;
                        this.minimizado = false;
                    }
                    const stG = (sess && sess.ultimoStatusGlobal) || {};
                    if (stG.status || stG.substatus || stG.texto) {
                        this._statusPrincipal = stG.status || stG.texto || 'Autos';
                        this._substatus = stG.substatus || 'Pronto ✓';
                        this._statusBarraTexto = (this._statusPrincipal && this._substatus)
                            ? `${this._statusPrincipal} · ${this._substatus}`
                            : (stG.texto || 'Ativo ✓');
                        this._statusBarraDetalhe = stG.detalhe || '';
                    } else if (!this._statusBarraTexto) {
                        const mCnj = String(document.title || '').match(/\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/);
                        this._statusPrincipal = mCnj ? mCnj[0] : 'Página Filha';
                        this._substatus = 'Aberta pela Automação ✓';
                        this._statusBarraTexto = `${this._statusPrincipal} · ${this._substatus}`;
                    }
                } else {
                    this._ehAbaFilhaCriadaNaAutomacao = false;
                    this.fechadaNaAba = true;
                }
                this.renderizarOuRemoverBarraControlePje(true);
            };

            if (sessaoOpcional) {
                aplicarSessao(sessaoOpcional);
                return;
            }
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(['jusgovAutomateMonitorSessao'], (r) => {
                    aplicarSessao(r && r.jusgovAutomateMonitorSessao);
                });
            }
        }

        _tratarTelemetriaMotorLocal(snap) {
            if (!snap || typeof snap !== 'object') return;
            if (typeof window !== 'undefined' && window === window.top) {
                if (typeof this._agendarAtualizacaoMiniConsole === 'function') this._agendarAtualizacaoMiniConsole();
                return;
            }
            if (typeof this.enviarComandoBackground === 'function') {
                const agora = Date.now();
                const ativasArr = Array.isArray(snap.ativas) ? snap.ativas : [];
                const temLog = Boolean(snap.novoLog);
                const mudouQtd = (this._ultimaQtdAtivasSub !== ativasArr.length);
                const enviarAgora = (snapEnv) => {
                    this._ultimoEnvioTelSubTs = Date.now();
                    const atvEnv = Array.isArray(snapEnv.ativas) ? snapEnv.ativas : [];
                    this._ultimaQtdAtivasSub = atvEnv.length;
                    this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                        subAcao: 'AUTOMATE_TELEMETRIA_SUBFRAME',
                        payload: {
                            frameId: this._idFrameLocal,
                            contextoId: snapEnv.contextoId || '',
                            ativas: atvEnv,
                            novoLog: snapEnv.novoLog || null,
                            tarefa: snapEnv.tarefa || '',
                            processo: snapEnv.processo || ''
                        }
                    }).catch(() => { });
                };
                if (temLog || ativasArr.length === 0 || mudouQtd || !this._ultimoEnvioTelSubTs || (agora - this._ultimoEnvioTelSubTs >= 120)) {
                    if (this._timerTelSubPendente) { clearTimeout(this._timerTelSubPendente); this._timerTelSubPendente = null; }
                    enviarAgora(snap);
                } else {
                    this._snapTelSubPendente = snap;
                    if (!this._timerTelSubPendente) {
                        this._timerTelSubPendente = setTimeout(() => {
                            this._timerTelSubPendente = null;
                            if (this._snapTelSubPendente) {
                                const sPend = this._snapTelSubPendente;
                                this._snapTelSubPendente = null;
                                enviarAgora(sPend);
                            }
                        }, 125);
                    }
                }
            }
        }

        iniciarAutomacaoContexto(contextoId = '', modo = 'Silente') {
            const ctxsUrl = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idAlvo = String(contextoId || (ctxsUrl[0] && ctxsUrl[0].id) || 'pje_trf1_1g');
            const ctxDef = ctxsUrl.find((c) => c && c.id === idAlvo) || null;
            if (this.motorFluxo && idAlvo) {
                this.motorFluxo.contextoAtivoId = idAlvo;
                this.motorFluxo.definirVariavel('v_CFGSelecionar', String(modo || 'Silente'));
            }
            const existente = this.execucoesPorContexto[idAlvo];
            if (existente && existente.ativo) {
                existente.modo = String(modo || existente.modo || 'Silente');
                if (existente.pausado) {
                    existente.pausado = false;
                    this._persistirSessaoMonitorGlobal();
                    this.atualizarStatusBarra(`${existente.modo} ●`, `Automação retomada (${idAlvo})`);
                    this.renderizarOuRemoverBarraControlePje(true);
                }
                return existente;
            }
            this.execucoesPorContexto[idAlvo] = {
                ativo: true,
                pausado: false,
                sempreAtivo: Boolean(ctxDef && ctxDef.sempreAtivo),
                modo: String(modo || 'Silente'),
                inicioTs: Date.now(),
                ciclos: 0,
                ultimoAlvo: '',
                ultimoSubstatus: ''
            };
            this.iniciarMonitorAutomacao(modo, idAlvo);
            return this.execucoesPorContexto[idAlvo];
        }

        pausarOuRetomarContexto(contextoId = '', opcoes = {}) {
            const ids = contextoId ? [contextoId] : Object.keys(this.execucoesPorContexto);
            const temForcado = Boolean(opcoes && typeof opcoes.pausadoForcado === 'boolean');
            let pausadoFinal = temForcado ? Boolean(opcoes.pausadoForcado) : !this.estaContextoPausado(contextoId);
            let alterouLocal = false;
            ids.forEach((id) => {
                const ex = this.execucoesPorContexto[id];
                if (ex && ex.ativo) {
                    ex.pausado = temForcado ? Boolean(opcoes.pausadoForcado) : !ex.pausado;
                    pausadoFinal = ex.pausado;
                    alterouLocal = true;
                }
            });
            const tudoPausado = temForcado ? pausadoFinal : (alterouLocal ? this.estaContextoPausado() : pausadoFinal);
            this._monitorLocalPausado = tudoPausado;
            if (this.espera && typeof this.espera.definirPausado === 'function') {
                this.espera.definirPausado(tudoPausado);
            }
            this._persistirSessaoMonitorGlobal();
            if (typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                if (!(opcoes && opcoes.origemBackground === true)) {
                    this.enviarComandoBackground('AUTOMATE_PAUSAR_SESSAO', {
                        contextoId: contextoId || '',
                        pausado: tudoPausado
                    }).catch(() => { });
                }
                this.enviarComandoBackground('AUTOMATE_TAREFA_GLOBAL_ATUALIZAR', {
                    contextoId: contextoId || Object.keys(this.execucoesPorContexto)[0] || '',
                    pausado: tudoPausado
                }).catch(() => { });
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_PAUSAR_MONITOR_LOCAL',
                    payload: { pausado: tudoPausado }
                }).catch(() => { });
            }
            this.atualizarStatusBarra(tudoPausado ? '⏸ Pausado' : `${this.modoMonitor || 'Silente'} ●`, tudoPausado ? 'Execução temporariamente pausada' : 'Execução retomada');
            this.renderizarOuRemoverBarraControlePje(true);
            return { pausado: tudoPausado };
        }

        pararAutomacaoContexto(contextoId = '', opcoes = {}) {
            if (!(opcoes && opcoes.origemBackground === true) && typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                this.enviarComandoBackground('AUTOMATE_ENCERRAR_SESSAO', { contextoId: contextoId || '' }).catch(() => { });
            }
            if (contextoId && this.execucoesPorContexto[contextoId]) {
                delete this.execucoesPorContexto[contextoId];
            } else {
                this.execucoesPorContexto = {};
            }
            if (!this.possuiExecucaoAtiva()) {
                this.pararMonitorAutomacao();
            } else {
                this._persistirSessaoMonitorGlobal();
                this.renderizarOuRemoverBarraControlePje(true);
            }
        }

        iniciarMonitorAutomacao(modo = 'Silente', contextoIdOpcional = '') {
            const ctxsUrl = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idCtx = String(contextoIdOpcional || (ctxsUrl[0] && ctxsUrl[0].id) || '');
            const ctxCfgEncontrado = ctxsUrl.find((c) => c && c.id === idCtx) || ctxsUrl[0] || {};
            if (this.motorFluxo && idCtx) {
                this.motorFluxo.contextoAtivoId = idCtx;
                this.motorFluxo.definirVariavel('v_CFGSelecionar', String(modo || 'Silente'));
            }
            if (idCtx && !this.execucoesPorContexto[idCtx]) {
                this.execucoesPorContexto[idCtx] = {
                    ativo: true,
                    pausado: false,
                    sempreAtivo: Boolean(ctxCfgEncontrado && ctxCfgEncontrado.sempreAtivo),
                    modo: String(modo || 'Silente'),
                    inicioTs: Date.now(),
                    ciclos: 0,
                    ultimoAlvo: '',
                    ultimoSubstatus: ''
                };
            }
            this.monitorAtivo = true;
            this.fechadaNaAba = false;
            this.minimizado = true;
            this.modoMonitor = String(modo || 'Silente');
            const payload = {
                contextoId: idCtx,
                urlTopoAba: (typeof location !== 'undefined' && location.href) ? location.href : '',
                tituloTopoAba: (typeof document !== 'undefined' && document.title) ? document.title : '',
                sempreAtivo: Boolean(ctxCfgEncontrado && ctxCfgEncontrado.sempreAtivo),
                variaveis: (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : {},
                modo: this.modoMonitor,
                pausado: false,
                visualizarAutos: this.motorFluxo ? (this.motorFluxo.obterVariavel('v_VisualizarAutos', true) !== false) : true,
                marcarLidos: this.motorFluxo ? Boolean(this.motorFluxo.obterVariavel('v_CFGMarcarLidosDocsAutos', true)) : true
            };
            this._persistirSessaoMonitorGlobal();
            this._iniciarMonitorLocalPje(payload);
            const ctxCfgAtivo = ctxsUrl.find((c) => c && c.id === idCtx) || ctxsUrl[0] || {};
            const escopoAtivo = this._escopoForcadoSessao || ctxCfgAtivo.escopoExecucao || 'global_browser';
            const partidaAtiva = ctxCfgAtivo.modoPartida || 'manual_guia';
            if (typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                if (this._papelGuiaAutomate !== 'filha') {
                    this.enviarComandoBackground('AUTOMATE_ATIVAR_SESSAO', {
                        contextoId: idCtx || 'padrao',
                        escopoExecucao: escopoAtivo,
                        modoPartida: partidaAtiva,
                        modo: this.modoMonitor
                    }).catch(() => { });
                }
                this.enviarComandoBackground('AUTOMATE_TAREFA_GLOBAL_REGISTRAR', {
                    contextoId: idCtx || 'padrao',
                    escopoExecucao: escopoAtivo,
                    modoPartida: partidaAtiva,
                    modo: this.modoMonitor,
                    urlOrigem: (typeof location !== 'undefined') ? location.href : ''
                }).catch(() => { });
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_INICIAR_MONITOR',
                    payload
                }).catch(() => { });
            }
        }

        pararMonitorAutomacao() {
            const estavaAtivo = this.monitorAtivo || this.possuiExecucaoAtiva();
            this.execucoesPorContexto = {};
            this._monitorLocalPausado = false;
            if (this.espera) {
                if (typeof this.espera.definirPausado === 'function') this.espera.definirPausado(false);
                if (typeof this.espera.definirAbortar === 'function') this.espera.definirAbortar(true);
            }
            this._pararMonitorLocalPje();
            if (this.motorFluxo) { if (this.motorFluxo._comandosEmCurso) this.motorFluxo._comandosEmCurso.clear(); if (this.motorFluxo._ultimaChaveExecCmd) this.motorFluxo._ultimaChaveExecCmd.clear(); }
            this.consoleExpandido = false;
            this.fechadaNaAba = true;
            this._ehAbaFilhaCriadaNaAutomacao = false;
            this._telemetriaSubframes = {};
            if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
            this._persistirSessaoMonitorGlobal();
            if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
            try {
                const docRm = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
                if (docRm) {
                    ['jusgov-automate-mini-console', 'jusgov-automate-pje-barra', 'jusgov-automate-dialog-overlay'].forEach((idRm) => {
                        const elRm = docRm.getElementById(idRm);
                        if (elRm) {
                            try { if (typeof elRm.hidePopover === 'function') elRm.hidePopover(); } catch (_) { }
                            if (elRm.parentNode) elRm.parentNode.removeChild(elRm);
                        }
                    });
                }
            } catch (_) { }
            if (estavaAtivo && typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                this.enviarComandoBackground('AUTOMATE_TAREFA_GLOBAL_PARAR', {}).catch(() => { });
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_PARAR_MONITOR',
                    payload: {}
                }).catch(() => { });
            }
        }

        /**
         * Verifica se o documento atual possui o painel de tarefas do PJe (direto ou via iframe#ngFrame same-origin).
         * @private
         */
        _obterDocumentoPainelPje() {
            const doc = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!doc || typeof doc.querySelector !== 'function') return null;
            if (doc.querySelector('#divProcessosTarefa, #frameTarefas, #conteudoTarefa, #processosTarefa')) {
                return doc;
            }
            const ifr = doc.querySelector('iframe#ngFrame');
            if (ifr) {
                try {
                    const docInt = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
                    if (docInt && docInt.querySelector('#divProcessosTarefa, #frameTarefas, #conteudoTarefa, #processosTarefa')) {
                        return docInt;
                    }
                } catch (_) {
                    return null;
                }
            }
            return null;
        }

        /**
         * Extrai o numero CNJ do processo atualmente carregado no painel de tarefa do PJe.
         * @private
         */
        _extrairCnjProcessoAtualPainel(docPainel) {
            if (!docPainel) return '';
            const rxCnj = /(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})/;
            if (this.seletores && this.seletores.repositorioObjetos && this.seletores.repositorioObjetos.tarefaProcessoTarefa) {
                const txtSel = String(this.seletores.obterDetalheElemento('tarefaProcessoTarefa', 'Own Text', {}, docPainel) || '').trim();
                const mSel = txtSel.match(rxCnj);
                if (mSel) return mSel[1];
            }
            const candidatos = docPainel.querySelectorAll('#frameTarefas a[class*="processo"], #conteudoTarefa a[class*="processo"], #frameTarefas .titulo-topo, #frameTarefas h1, #frameTarefas h2, #frameTarefas h3, #frameTarefas span');
            for (let i = 0; i < candidatos.length; i++) {
                const txt = String(candidatos[i].textContent || '').trim();
                const m = txt.match(rxCnj);
                if (m) return m[1];
            }
            return '';
        }

        /**
         * Verifica se ha ampulheta/spinner ativo no painel de tarefas do PJe.
         * @private
         */
        _painelPjeEmCarregamento(docPainel) {
            if (!docPainel) return false;
            const spinners = docPainel.querySelectorAll('#divProcessosTarefa mat-progress-spinner circle, #conteudoTarefa mat-progress-spinner circle');
            for (let i = 0; i < spinners.length; i++) {
                const el = spinners[i];
                if (el && el.offsetParent !== null) return true;
            }
            return false;
        }

        /**
         * Localiza e clica no botao "Abrir autos digitais" do processo selecionado (cabecalho da tarefa ou card na listagem).
         * @private
         */
        _clicarBotaoAbrirAutos(docPainel, cnjAlvo) {
            if (!docPainel) return false;

            // 1) Tenta pelo repositorio declarativo `tarefaLerAutosBnt`
            if (this.seletores && this.seletores.repositorioObjetos && this.seletores.repositorioObjetos.tarefaLerAutosBnt) {
                if (this.seletores.contemElemento('tarefaLerAutosBnt', {}, docPainel)) {
                    if (this.seletores.clicarElemento('tarefaLerAutosBnt', {}, docPainel)) {
                        return true;
                    }
                }
            }

            // 2) Fallback direto no cabecalho do painel da tarefa (#frameTarefas / #conteudoTarefa)
            const seletoresCabecalho = [
                '#conteudoTarefa #frameTarefas button[title*="Autos" i]',
                '#frameTarefas button[title*="autos" i]',
                '#frameTarefas pje-link-autos-digitais button',
                '#conteudoTarefa pje-link-autos-digitais button',
                '#frameTarefas a[title*="autos" i]',
                '#frameTarefas button[aria-label*="autos" i]'
            ];
            for (let i = 0; i < seletoresCabecalho.length; i++) {
                try {
                    const btn = docPainel.querySelector(seletoresCabecalho[i]);
                    if (btn && typeof btn.click === 'function') {
                        btn.click();
                        return true;
                    }
                } catch (_) { }
            }

            // 3) Fallback na listagem da esquerda: encontra o card do CNJ selecionado e clica no seu pje-link-autos-digitais button
            if (cnjAlvo) {
                const cards = docPainel.querySelectorAll('processo-datalist-card, #processosTarefa li, #agrupador-etiqueta-aberta li');
                for (let i = 0; i < cards.length; i++) {
                    const card = cards[i];
                    if (card && String(card.textContent || '').includes(cnjAlvo)) {
                        const btnCard = card.querySelector('pje-link-autos-digitais button, button[title*="autos" i], a[title*="autos" i]');
                        if (btnCard && typeof btnCard.click === 'function') {
                            btnCard.click();
                            return true;
                        }
                    }
                }
            }

            return false;
        }

        /**
         * Notifica a barra flutuante no window.top sobre o status do monitor.
         * @private
         */
        _notificarStatusBarraTopo(texto, detalhe = '') {
            if (typeof window !== 'undefined' && window === window.top) {
                if (typeof this.atualizarStatusBarra === 'function') this.atualizarStatusBarra(texto, detalhe);
                return;
            }
            if (typeof this.enviarComandoBackground === 'function') {
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_STATUS_BARRA',
                    payload: (texto && typeof texto === 'object') ? { statusObj: texto, detalhe: texto.detalhe || detalhe } : { texto, detalhe }
                }).catch(() => { });
            }
        }

        /**
         * Inicia o observador local no frame que realmente contem o painel do PJe (`ngFrame` ou top same-origin).
         * @private
         */
        async _iniciarMonitorLocalPje(opcoes = {}) {
            this._pararMonitorLocalPje();
            if (this.motorFluxo) { if (this.motorFluxo._comandosEmCurso) this.motorFluxo._comandosEmCurso.clear(); if (this.motorFluxo._ultimaChaveExecCmd) this.motorFluxo._ultimaChaveExecCmd.clear(); }
            this._monitorLocalPausado = Boolean(opcoes && opcoes.pausado);
            if (opcoes && opcoes.contextoId) this._contextoForcadoAbaId = String(opcoes.contextoId);
            if (opcoes && opcoes.urlTopoAba) this._urlTopoAba = String(opcoes.urlTopoAba);
            if (opcoes && opcoes.tituloTopoAba) this._tituloTopoAba = String(opcoes.tituloTopoAba);
            if (this.espera) {
                if (typeof this.espera.definirAbortar === 'function') this.espera.definirAbortar(false);
                if (typeof this.espera.definirPausado === 'function') this.espera.definirPausado(this._monitorLocalPausado);
            }
            this.monitorAtivo = true;
            this.modoMonitor = String((opcoes && opcoes.modo) || this.modoMonitor || 'Silente');

            if (!this.dadosAutomate || !this.dadosAutomate.repositorioObjetos || Object.keys(this.dadosAutomate.repositorioObjetos).length === 0 || !Array.isArray(this.dadosAutomate.comandosInternos) || this.dadosAutomate.comandosInternos.length === 0) {
                await this.carregarDadosDeclarativos().catch(() => { });
            }

            const ctxsCompLocal = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idCtxLocal = String((opcoes && opcoes.contextoId) || this._contextoForcadoAbaId || (ctxsCompLocal[0] && ctxsCompLocal[0].id) || '');
            const ctxObjLocal = ctxsCompLocal.find((c) => c && c.id === idCtxLocal) || ctxsCompLocal[0] || null;
            const sempreAtivoLocal = Boolean((opcoes && opcoes.sempreAtivo) || (ctxObjLocal && ctxObjLocal.sempreAtivo));
            if (idCtxLocal && !this.execucoesPorContexto[idCtxLocal]) {
                this.execucoesPorContexto[idCtxLocal] = {
                    ativo: true,
                    pausado: this._monitorLocalPausado,
                    sempreAtivo: sempreAtivoLocal,
                    modo: this.modoMonitor,
                    inicioTs: Date.now(),
                    ciclos: 0,
                    ultimoAlvo: '',
                    ultimoSubstatus: ''
                };
            }
            if (this.motorFluxo) {
                if (idCtxLocal) this.motorFluxo.contextoAtivoId = idCtxLocal;
                this.motorFluxo._urlTopoAba = this._urlTopoAba || '';
                if (opcoes && opcoes.variaveis && typeof opcoes.variaveis === 'object' && Object.keys(opcoes.variaveis).length > 0) {
                    this.motorFluxo.importarEstadoVariaveis(opcoes.variaveis, false);
                }
                this.motorFluxo.definirVariavel('v_CFGSelecionar', this.modoMonitor);
                this.motorFluxo.sincronizarVariaveisVinculadasDom('init', null, idCtxLocal ? { __contextoExecId: idCtxLocal } : {});
            }

            this._iniciarMotorEventosGenerico();
            let docPainel = this._obterDocumentoPainelPje();
            if (!docPainel && typeof window !== 'undefined' && window !== window.top) {
                const urlSub = String((window.location && window.location.href) || '');
                if (/\/pje\/Processo\//i.test(urlSub)) {
                    this._executarTopicoSinteseUmaVez('').catch(() => { });
                    return;
                }
                if (!this.ehContextoPjePermitido(urlSub)) return;
            }

            const visualizarAutos = (opcoes && opcoes.visualizarAutos !== undefined) ? Boolean(opcoes.visualizarAutos) : true;
            const marcarLidos = (opcoes && opcoes.marcarLidos !== undefined) ? Boolean(opcoes.marcarLidos) : true;

            // Mesmo se der Play na tela inicial (antes de entrar em qualquer tarefa), mantem observador vivo!
            const cnjInicial = docPainel ? this._extrairCnjProcessoAtualPainel(docPainel) : '';
            let autosInicialJaAberto = false;
            if (cnjInicial && typeof this.enviarComandoBackground === 'function') {
                try {
                    const respInit = await this.enviarComandoBackground('AUTOMATE_LOCALIZAR_ABA_AUTOS', { numeroProcesso: cnjInicial });
                    autosInicialJaAberto = Boolean(respInit && respInit.sucesso && Array.isArray(respInit.abas) && respInit.abas.length > 0);
                } catch (_) {
                    autosInicialJaAberto = false;
                }
            }
            this._ultimoCnjAberto = (cnjInicial && autosInicialJaAberto) ? cnjInicial : '';
            if (docPainel && docPainel.documentElement) docPainel.documentElement.__jusgovUltimoCnjAberto = this._ultimoCnjAberto;

            const verificarNovoProcesso = async () => {
                if (!this.monitorAtivo || this._processandoNovoProc || this._loopOrquestradorEmCurso || this._monitorLocalPausado || this.estaContextoPausado()) return;
                const docAtual = this._obterDocumentoPainelPje();
                if (!docAtual || this._painelPjeEmCarregamento(docAtual)) return;

                const cnjAtual = this._extrairCnjProcessoAtualPainel(docAtual);
                if (!cnjAtual || cnjAtual === this._ultimoCnjAberto) return;

                const cnjAnterior = this._ultimoCnjAberto;
                this._processandoNovoProc = true;
                this._ultimoCnjAberto = cnjAtual;
                Object.keys(this.execucoesPorContexto || {}).forEach((k) => {
                    if (this.execucoesPorContexto[k] && this.execucoesPorContexto[k].ativo && !this.execucoesPorContexto[k].pausado) {
                        this.execucoesPorContexto[k].ciclos = (Number(this.execucoesPorContexto[k].ciclos) || 0) + 1;
                        this.execucoesPorContexto[k].ultimoAlvo = cnjAtual;
                    }
                });
                this._persistirSessaoMonitorGlobal();
                if (typeof window !== 'undefined' && window !== window.top && typeof this.enviarComandoBackground === 'function') {
                    this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                        subAcao: 'AUTOMATE_REGISTRAR_CICLO_EXEC',
                        payload: { alvo: cnjAtual }
                    }).catch(() => { });
                }

                try {
                    const curto = cnjAtual.slice(0, 7);
                    const urlFrameAtual = (typeof window !== 'undefined' && window.location) ? window.location.href : '';
                    if (this.motorFluxo && typeof this.motorFluxo.executarComandosPorGatilho === 'function') {
                        await this.motorFluxo.executarComandosPorGatilho('ao_selecionar_processo', urlFrameAtual, {
                            'Var_Selecionado-Processo': cnjAtual,
                            _Processo_Agora_Tarefa: cnjAtual,
                            _Processo_Agora_Tarefa_N: cnjAtual,
                            _Processo_Anterior_Tarefa_N: cnjAnterior,
                            _Processo_Curto: curto,
                            v_ModoMonitor: this.modoMonitor,
                            v_CFGVisualizarAutos: visualizarAutos,
                            v_CFGMarcarLidosDocsAutos: marcarLidos
                        });
                    }
                    if (typeof this.enviarComandoBackground === 'function') {
                        const dispararTopicoFrame = () => {
                            if (!this.monitorAtivo || this._monitorLocalPausado) return;
                            this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                                subAcao: 'AUTOMATE_EXECUTAR_TOPICO_SINTESE_UMA_VEZ',
                                payload: { cnj: cnjAtual }
                            }).catch(() => { });
                        };
                        setTimeout(dispararTopicoFrame, 450);
                        setTimeout(dispararTopicoFrame, 1600);
                    }
                } finally {
                    this._processandoNovoProc = false;
                }            };

            // Em modo ativo nao-Silente (Manual, Visivel, Sequencial, Loop), inicia o orquestrador principal no frame do painel
            if (this.modoMonitor !== 'Silente' && docPainel && this.motorFluxo && !this._loopOrquestradorEmCurso) {
                this._loopOrquestradorEmCurso = true;
                (async () => {
                    try {
                        while (this.monitorAtivo && !(this.espera && this.espera.abortarAtivo)) {
                            if (this._monitorLocalPausado || this.estaContextoPausado()) {
                                await new Promise((r) => setTimeout(r, 400));
                                continue;
                            }
                            this.motorFluxo.definirVariavel('v_inConfig', false);
                            this.motorFluxo.definirVariavel('v_CFGSelecionar', this.modoMonitor);
                            await this.motorFluxo.executarSubfluxoPorNome('main', idCtxLocal ? { __contextoForcado: idCtxLocal } : {});
                            if (!sempreAtivoLocal) break;
                            await new Promise((r) => setTimeout(r, 600));
                        }
                    } catch (_) { } finally {
                        this._loopOrquestradorEmCurso = false;
                    }
                })();
            } else if (cnjInicial) {
                this._ultimoCnjAberto = '';
                verificarNovoProcesso().catch(() => { });
            }

            // 3) Listener de clique cross-iframe (reativa automaticamente apos entrar em tarefa vindo da tela inicial)
            const docsComClique = new WeakSet();
            this._docsMonitoradosLista = [];
            this._listenerCliqueMonitor = (ev) => {
                const alvo = ev && ev.target;
                if (!alvo || typeof alvo.closest !== 'function') return;
                if (alvo.closest('a.selecionarProcesso, processo-datalist-card, [id*="processosTarefa"] a, tr.rich-table-row')) {
                    setTimeout(() => { verificarNovoProcesso().catch(() => { }); }, 260);
                    setTimeout(() => { verificarNovoProcesso().catch(() => { }); }, 750);
                    setTimeout(() => { verificarNovoProcesso().catch(() => { }); }, 1500);
                }
            };
            const anexarOuvintesFrames = () => {
                [this.documentoRaiz || (typeof document !== 'undefined' ? document : null), this._obterDocumentoPainelPje()].forEach((d) => {
                    if (d && !docsComClique.has(d) && typeof d.addEventListener === 'function') {
                        docsComClique.add(d);
                        this._docsMonitoradosLista.push(d);
                        d.addEventListener('click', this._listenerCliqueMonitor, true);
                    }
                });
            };
            anexarOuvintesFrames();

            // 1) Polling leve (400ms) + reanexacao automatica de iframes
            this._timerMonitorProc = setInterval(() => {
                anexarOuvintesFrames();
                verificarNovoProcesso().catch(() => { });
            }, 400);

            // 2) MutationObserver reativo no painel da tarefa
            const docObsBase = docPainel || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            const alvoObs = (docPainel && docPainel.querySelector('#conteudoTarefa, #frameTarefas')) || (docObsBase && docObsBase.body);
            if (alvoObs && typeof MutationObserver === 'function') {
                let debounceId = null;
                this._observerMonitorProc = new MutationObserver(() => {
                    if (debounceId) clearTimeout(debounceId);
                    debounceId = setTimeout(() => { anexarOuvintesFrames(); verificarNovoProcesso().catch(() => { }); }, 180);
                });
                this._observerMonitorProc.observe(alvoObs, { childList: true, subtree: true, characterData: true });
            }
        }

        /**         * Detecta e ativa automaticamente o Quadro-Resumo Estruturado (Topico-Sintese) dentro do frame de tarefa do PJe:
         * 1) Marca o checkbox "Envio automatico para implantacao a partir da assinatura?" (se ainda desmarcado);
         * 2) Clica no botao "ADICIONAR" (se ainda nao houver Topico-Sintese inserido nem modal aberto).
         * Espelha 1:1 a secao `Revisar Sentença - Secretaria` de `FUNCTION TarefaModAuto` do PAD.
         * @private
         */
        /**
         * Executa o fluxo de Topico-Sintese UMA UNICA VEZ (sem loop!) para o processo atualizado.
         * @param {string} [cnjAtual='']
         * @returns {Promise<boolean>}
         */
        async _executarTopicoSinteseUmaVez(cnjAtual = '') {
            if (!this.monitorAtivo || this._executandoTopicoSintese || this._monitorLocalPausado || this.estaContextoPausado()) return false;
            if (!this.motorFluxo || typeof this.motorFluxo.executarComandosPorGatilho !== 'function') return false;
            const urlFrameAtual = (typeof window !== 'undefined' && window.location) ? window.location.href : '';
            if (!/\/pje\/Processo\//i.test(urlFrameAtual)) return false;

            // Identifica o processo de forma unica (priorizando CNJ real da aba/frame para nao duplicar entre load + broadcast)
            const rxCnj = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;
            let cnjResolvido = String(cnjAtual || '').trim();
            let topInst = null;
            try {
                topInst = (typeof window !== 'undefined' && window.top && window.top.JusGovAutomateInstancia) ? window.top.JusGovAutomateInstancia : null;
            } catch (_) { topInst = null; }
            if (!cnjResolvido && topInst && topInst._ultimoCnjAberto) {
                cnjResolvido = String(topInst._ultimoCnjAberto).trim();
            }
            if (!cnjResolvido && typeof document !== 'undefined' && document.body) {
                const mDoc = String(document.body.textContent || '').match(rxCnj);
                if (mDoc) cnjResolvido = mDoc[0];
            }
            const chaveProc = cnjResolvido || urlFrameAtual;
            const hostRegistro = topInst || this;
            if (chaveProc && hostRegistro._ultimoProcTopicoSinteseExecutado === chaveProc) {
                return false;
            }
            hostRegistro._ultimoProcTopicoSinteseExecutado = chaveProc;

            this._executandoTopicoSintese = true;
            try {
                if (!this.dadosAutomate || !Array.isArray(this.dadosAutomate.comandosInternos) || this.dadosAutomate.comandosInternos.length === 0) {
                    await this.carregarDadosDeclarativos().catch(() => { });
                }
                this.motorFluxo.definirVariavel('v_TopicoSinteseAtivado', false);
                await this.motorFluxo.executarComandosPorGatilho('ao_carregar_frame_tarefa', urlFrameAtual, {
                    _Processo_Agora_Tarefa_N: cnjResolvido || this.motorFluxo.obterVariavel('_Processo_Agora_Tarefa_N', ''),
                    v_ModoMonitor: this.modoMonitor
                });
                if (this.motorFluxo.obterVariavel('v_TopicoSinteseAtivado', false)) {
                    this._topicoSinteseAtivadoNesteFrame = true;
                    this._ultimoCnjTopicoSintese = chaveProc;
                    return true;
                }
                return false;
            } finally {
                this._executandoTopicoSintese = false;
            }
        }

        /**
         * Encerra timers, observers e ouvintes do monitor local.
         * @private
         */
        _iniciarMotorEventosGenerico() {
            this._pararMotorEventosGenerico();
            if (!this.motorFluxo || typeof document === 'undefined') return;
            const urlBase = (typeof location !== 'undefined' && location.href) ? location.href : '';
            this._ultimoTituloEvento = String(document.title || '');
            this._ultimaUrlEvento = urlBase;
            this._mapaPresencaObjetosEv = new Map();
            this._mapaEstadoObjetosEv = new Map();
            this._mapaSubtelasAtivasEv = new Map();
            this._eventosPaiDisparados = new Set();
            this._chavesEventosDedup = new Map();
            const docsEv = new WeakSet();
            const iframesEv = new WeakSet();
            this._limpadoresEventosGen = [];

            const obterEventosAtivosCtx = () => {
                const saida = [];
                const ctxsComp = typeof this.listarContextosCompativeisComUrl === 'function' ? this.listarContextosCompativeisComUrl() : [];
                ctxsComp.forEach((c) => {
                    if (!c || !Array.isArray(c.eventos)) return;
                    c.eventos.forEach((ev) => {
                        if (!ev || ev.ativo === false) return;
                        const alvoTipo = ev.alvoTipo || ev.categoriaAlvo || 'janela';
                        const evNorm = Object.assign({}, ev, {
                            alvoTipo,
                            objetoId: ev.objetoId || (alvoTipo === 'objeto' ? (ev.alvoId || '') : ''),
                            subtelaId: ev.subtelaId || (alvoTipo !== 'objeto' ? (ev.alvoId || '') : ''),
                            eventoPaiId: ev.eventoPaiId || ev.eventoPai || ''
                        });
                        saida.push({ evento: evNorm, ctx: c });
                    });
                });
                return saida;
            };

            const subtelaAtivaNoUrl = (ctx, stId, urlAt, titAt) => {
                if (!stId) return true;
                const st = Array.isArray(ctx && ctx.subtelas) ? ctx.subtelas.find((s) => s && s.id === stId) : null;
                if (!st) return false;
                let camRel = urlAt;
                try { const uo = new URL(urlAt); camRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || ''); } catch (_) { }
                const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                return typeof this._subtelaCorrespondePagina === 'function' ? this._subtelaCorrespondePagina(st, urlAt, camRel, titAt, true, bases) : true;
            };

            const dispararEventosDeclarativos = (filtroFn, urlAt, extraVars = {}) => {
                if (!this.motorFluxo) return;
                const titAt = this.seletores ? this.seletores.obterTituloPagina() : String(document.title || '');
                obterEventosAtivosCtx().forEach(({ evento: ev, ctx }) => {
                    if (ev.eventoPaiId && !this._eventosPaiDisparados.has(ev.eventoPaiId)) return;
                    if (ev.subtelaId && ev.alvoTipo === 'objeto' && !subtelaAtivaNoUrl(ctx, ev.subtelaId, urlAt, titAt)) return;
                    if (!filtroFn(ev, ctx, urlAt, titAt)) return;
                    if (ev.executarUmaVezPor && this.motorFluxo) {
                        const chDedup = this.motorFluxo.interpolarTexto(String(ev.executarUmaVezPor), extraVars).trim();
                        const idEvDedup = String(ev.id || ev.nome || 'evt');
                        if (chDedup && this._chavesEventosDedup.get(idEvDedup) === chDedup) return;
                        if (chDedup) this._chavesEventosDedup.set(idEvDedup, chDedup);
                    }
                    if (ev.id) this._eventosPaiDisparados.add(ev.id);
                    this.motorFluxo.executarEventoPorNome(ev.id || ev.nome, Object.assign({ __contextoExecId: ctx.id, _Url_Atual: urlAt }, extraVars)).catch(() => { });
                });
            };

            const coletarObjetosMonitorados = () => {
                const setIds = new Set();
                const cmds = [].concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosInternos) ? this.dadosAutomate.comandosInternos : []).concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosUsuario) ? this.dadosAutomate.comandosUsuario : []);
                cmds.forEach((c) => {
                    if (!c || c.ativo === false) return;
                    [c.quandoObjetoExiste, c.quandoObjetoAusente, c.quandoObjetoNumero, c.quandoObjetoEvento].forEach((str) => {
                        if (str) String(str).split(/[|,]/).map((s) => s.trim()).filter(Boolean).forEach((id) => setIds.add(id));
                    });
                });
                obterEventosAtivosCtx().forEach(({ evento: ev }) => {
                    if (ev && ev.alvoTipo === 'objeto' && ev.objetoId) setIds.add(ev.objetoId);
                });
                return Array.from(setIds);
            };

            const lerSnapshotObjEv = (idObj) => {
                if (!this.seletores) return { existe: false, texto: '', attrs: '', desabilitado: false, visivel: false };
                const el = this.seletores.localizarElemento(idObj);
                if (!el) return { existe: false, texto: '', attrs: '', desabilitado: false, visivel: false };
                const texto = String(this.seletores.extrairTextoElemento ? this.seletores.extrairTextoElemento(el, false) : (el.textContent || '')).trim();
                const attrs = (el.className || '') + '|' + (el.getAttribute ? (el.getAttribute('disabled') || '') + '|' + (el.getAttribute('aria-disabled') || '') + '|' + (el.getAttribute('style') || '') : '');
                const desabilitado = Boolean(el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true'));
                let visivel = true;
                try {
                    const winEl = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                    if (winEl && typeof winEl.getComputedStyle === 'function') {
                        const st = winEl.getComputedStyle(el);
                        if (st.display === 'none' || st.visibility === 'hidden') visivel = false;
                    }
                } catch (_) { }
                return { existe: true, texto, attrs, desabilitado, visivel };
            };

            const processarMudancasVinculos = (mudancas) => {
                if (!Array.isArray(mudancas) || mudancas.length === 0) return;
                mudancas.forEach((m) => {
                    if (m && m.aoMudarRotina && this.motorFluxo) {
                        this.motorFluxo.executarSubfluxoPorNome(m.aoMudarRotina, { _Variavel_Alterada: m.variavel, _Novo_Valor: m.valorNovo, _Valor_Anterior: m.valorAnterior }).catch(() => { });
                    }
                });
            };

            const avaliarTransicoesDom = (ehMutacao = false) => {
                if (!this.monitorAtivo || this._monitorLocalPausado || !this.motorFluxo) return;
                const urlAt = (typeof location !== 'undefined' && location.href) ? location.href : urlBase;
                processarMudancasVinculos(this.motorFluxo.sincronizarVariaveisVinculadasDom(ehMutacao ? 'mutation' : 'auto'));
                const titAt = this.seletores ? this.seletores.obterTituloPagina() : String(document.title || '');
                if (titAt !== this._ultimoTituloEvento) {
                    const titAnt = this._ultimoTituloEvento;
                    this._ultimoTituloEvento = titAt;
                    this.motorFluxo.executarComandosPorGatilho('ao_mudar_titulo', urlAt, { _Titulo_Pagina: titAt, _Titulo_Anterior: titAnt }).catch(() => { });
                    dispararEventosDeclarativos((ev) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'mudanca_titulo', urlAt, { _Titulo_Pagina: titAt, _Titulo_Anterior: titAnt });
                }
                if (urlAt !== this._ultimaUrlEvento) {
                    const urlAnt = this._ultimaUrlEvento;
                    this._ultimaUrlEvento = urlAt;
                    dispararEventosDeclarativos((ev) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'navegacao', urlAt, { _Url_Anterior: urlAnt });
                }
                const ctxsComp = typeof this.listarContextosCompativeisComUrl === 'function' ? this.listarContextosCompativeisComUrl() : [];
                ctxsComp.forEach((c) => {
                    (Array.isArray(c.subtelas) ? c.subtelas : []).forEach((st) => {
                        if (!st || !st.id) return;
                        const chS = c.id + '::' + st.id;
                        const atvAg = subtelaAtivaNoUrl(c, st.id, urlAt, titAt);
                        const atvAnt = this._mapaSubtelasAtivasEv.get(chS);
                        this._mapaSubtelasAtivasEv.set(chS, atvAg);
                        if (atvAg && atvAnt === false) {
                            dispararEventosDeclarativos((ev) => ev.alvoTipo === 'janela' && ev.subtelaId === st.id && ev.tipoEvento === 'abertura', urlAt, { _Janela: st.id });
                        } else if (!atvAg && atvAnt === true) {
                            dispararEventosDeclarativos((ev) => ev.alvoTipo === 'janela' && ev.subtelaId === st.id && (ev.tipoEvento === 'pre_fechamento' || ev.tipoEvento === 'fechamento'), urlAt, { _Janela: st.id });
                        }
                    });
                });
                if (this.seletores) {
                    coletarObjetosMonitorados().forEach((idObj) => {
                        const snapAt = lerSnapshotObjEv(idObj);
                        const existeAgora = snapAt.existe;
                        const existiaAntes = this._mapaPresencaObjetosEv.get(idObj);
                        const snapAnt = this._mapaEstadoObjetosEv.get(idObj);
                        this._mapaPresencaObjetosEv.set(idObj, existeAgora);
                        this._mapaEstadoObjetosEv.set(idObj, snapAt);
                        if (existeAgora && (existiaAntes === false || existiaAntes === undefined)) {
                            this.motorFluxo.executarComandosPorGatilho('ao_existir_objeto', urlAt, { _Objeto_Detectado: idObj }).catch(() => { });
                            dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === 'criacao', urlAt, { _Objeto_Detectado: idObj });
                        } else if (!existeAgora && existiaAntes === true) {
                            this.motorFluxo.executarComandosPorGatilho('ao_ocultar_objeto', urlAt, { _Objeto_Ocultado: idObj }).catch(() => { });
                            dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === 'remocao', urlAt, { _Objeto_Ocultado: idObj });
                        } else if (existeAgora && snapAnt && snapAnt.existe) {
                            if (snapAt.texto !== snapAnt.texto) {
                                dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === 'mudanca_conteudo', urlAt, { _Objeto: idObj, _Texto_Novo: snapAt.texto, _Texto_Anterior: snapAnt.texto });
                            }
                            if (snapAt.attrs !== snapAnt.attrs) {
                                dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === 'mudanca_atributo', urlAt, { _Objeto: idObj });
                            }
                            if (snapAt.desabilitado !== snapAnt.desabilitado) {
                                const tpHab = snapAt.desabilitado ? 'desabilitado' : 'habilitado';
                                dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === tpHab, urlAt, { _Objeto: idObj });
                            }
                            if (snapAt.visivel !== snapAnt.visivel) {
                                const tpVis = snapAt.visivel ? 'visivel' : 'oculto';
                                dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === tpVis, urlAt, { _Objeto: idObj });
                            }
                            const temNumAt = /\d/.test(snapAt.texto);
                            const temNumAnt = /\d/.test(snapAnt.texto);
                            if (temNumAt && !temNumAnt) {
                                dispararEventosDeclarativos((ev) => ev.alvoTipo === 'objeto' && ev.objetoId === idObj && ev.tipoEvento === 'contem_numero', urlAt, { _Objeto: idObj, _Texto_Novo: snapAt.texto });
                            }
                        }
                    });
                }
                if (!ehMutacao) {
                    dispararEventosDeclarativos((ev, ctx) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'ciclo_continuo' && (!ev.subtelaId || subtelaAtivaNoUrl(ctx, ev.subtelaId, urlAt, titAt)), urlAt, {});
                }
                if (ehMutacao) {
                    this.motorFluxo.executarComandosPorGatilho('ao_carregar_parte', urlAt, {}).catch(() => { });
                    this.motorFluxo.executarComandosPorGatilho('ao_mutar_dom', urlAt, {}).catch(() => { });
                    dispararEventosDeclarativos((ev) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'mudanca_conteudo', urlAt, {});
                }
            };

            let ultimoMouseOverTs = 0;
            const tratarInteracaoDoc = (ev) => {
                if (!this.monitorAtivo || this._monitorLocalPausado || !this.motorFluxo || !ev || !ev.target) return;
                if (ev.type === 'mouseover') {
                    const agoraMo = Date.now();
                    if (agoraMo - ultimoMouseOverTs < 150) return;
                    ultimoMouseOverTs = agoraMo;
                }
                const el = ev.target.nodeType === 3 ? ev.target.parentElement : ev.target;
                if (!el || (el.closest && el.closest('[data-jusgov-ignore="true"], #jusgov-automate-pje-barra'))) return;
                processarMudancasVinculos(this.motorFluxo.sincronizarVariaveisVinculadasDom(ev.type, el));
                const urlAt = (typeof location !== 'undefined' && location.href) ? location.href : urlBase;
                this.motorFluxo.executarComandosPorGatilho('ao_evento_objeto', urlAt, { _Evento_Tipo: ev.type, _Evento_Alvo_Elemento: el }).catch(() => { });
                if (this.seletores) {
                    dispararEventosDeclarativos((evCfg) => {
                        if (evCfg.alvoTipo !== 'objeto' || evCfg.tipoEvento !== ev.type || !evCfg.objetoId) return false;
                        const els = this.seletores.localizarTodosElementos(evCfg.objetoId);
                        return els.some((alvo) => alvo === el || (alvo.contains && alvo.contains(el)) || (el.contains && el.contains(alvo)));
                    }, urlAt, { _Evento_Tipo: ev.type });
                }
            };

            const eventosDomMonitorados = ['click', 'dblclick', 'contextmenu', 'change', 'input', 'focus', 'blur', 'mouseover', 'keydown', 'keyup', 'submit'];
            const observarDocESubframes = (docRef) => {
                if (!docRef || docsEv.has(docRef) || typeof docRef.addEventListener !== 'function') return;
                docsEv.add(docRef);
                eventosDomMonitorados.forEach((tp) => docRef.addEventListener(tp, tratarInteracaoDoc, true));
                this._limpadoresEventosGen.push(() => { eventosDomMonitorados.forEach((tp) => { try { docRef.removeEventListener(tp, tratarInteracaoDoc, true); } catch (_) { } }); });
                if (docRef.body && typeof MutationObserver === 'function') {
                    let deb = null;
                    const obs = new MutationObserver(() => { if (deb) clearTimeout(deb); deb = setTimeout(() => { varrerIframes(docRef); avaliarTransicoesDom(true); }, 160); });
                    obs.observe(docRef.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'disabled', 'hidden', 'aria-hidden', 'aria-disabled', 'aria-expanded', 'checked', 'title'] });
                    this._limpadoresEventosGen.push(() => { if (deb) clearTimeout(deb); try { obs.disconnect(); } catch (_) { } });
                }
                varrerIframes(docRef);
            };

            const varrerIframes = (docPai) => {
                if (!docPai || typeof docPai.querySelectorAll !== 'function') return;
                let listaF = [];
                try { listaF = Array.from(docPai.querySelectorAll('iframe, frame')); } catch (_) { }
                listaF.forEach((fr) => {
                    if (!fr || iframesEv.has(fr)) return;
                    iframesEv.add(fr);
                    const aoCarregarFr = () => {
                        if (!this.monitorAtivo || this._monitorLocalPausado || !this.motorFluxo) return;
                        const selFr = fr.id ? `${fr.tagName.toLowerCase()}#${fr.id}` : (fr.name ? `${fr.tagName.toLowerCase()}[name="${fr.name}"]` : fr.tagName.toLowerCase());
                        let urlFr = String(fr.src || '');
                        try { if (fr.contentDocument) { urlFr = fr.contentDocument.location ? fr.contentDocument.location.href : urlFr; observarDocESubframes(fr.contentDocument); } } catch (_) { }
                        processarMudancasVinculos(this.motorFluxo.sincronizarVariaveisVinculadasDom('load'));
                        this.motorFluxo.executarComandosPorGatilho('ao_carregar_frame', urlBase, { _Frame_Seletor: selFr, _Frame_Url: urlFr }).catch(() => { });
                        dispararEventosDeclarativos((ev) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'carregar_frame', urlBase, { _Frame_Seletor: selFr, _Frame_Url: urlFr });
                    };
                    fr.addEventListener('load', aoCarregarFr);
                    this._limpadoresEventosGen.push(() => { try { fr.removeEventListener('load', aoCarregarFr); } catch (_) { } });
                    try { if (fr.contentDocument) observarDocESubframes(fr.contentDocument); } catch (_) { }
                });
            };

            if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                const regWinEv = (nomeWinEv, tipoEvJan, alvoObj = window) => {
                    const fnW = () => {
                        if (!this.monitorAtivo || this._monitorLocalPausado) return;
                        const urlAt = (typeof location !== 'undefined' && location.href) ? location.href : urlBase;
                        dispararEventosDeclarativos((ev, ctx) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === tipoEvJan && (!ev.subtelaId || subtelaAtivaNoUrl(ctx, ev.subtelaId, urlAt, this._ultimoTituloEvento)), urlAt, { _Janela_Evento: nomeWinEv });
                    };
                    try {
                        alvoObj.addEventListener(nomeWinEv, fnW);
                        this._limpadoresEventosGen.push(() => { try { alvoObj.removeEventListener(nomeWinEv, fnW); } catch (_) { } });
                    } catch (_) { }
                };
                regWinEv('beforeunload', 'pre_fechamento', window);
                regWinEv('pagehide', 'fechamento', window);
                regWinEv('unload', 'fechamento', window);
                regWinEv('hashchange', 'navegacao', window);
                regWinEv('popstate', 'navegacao', window);
                regWinEv('focus', 'foco', window);
                regWinEv('blur', 'perda_foco', window);
                regWinEv('resize', 'redimensionar', window);
                if (typeof document !== 'undefined') regWinEv('visibilitychange', 'visibilidade', document);
            }

            let paiMesmaOrigem = false;
            try { paiMesmaOrigem = Boolean(typeof window !== 'undefined' && window !== window.top && window.parent && window.parent.document); } catch (_) { paiMesmaOrigem = false; }
            if (!paiMesmaOrigem) { observarDocESubframes(this.documentoRaiz || document); }
            processarMudancasVinculos(this.motorFluxo.sincronizarVariaveisVinculadasDom('init'));
            this.motorFluxo.executarComandosPorGatilho('ao_abrir_pagina', urlBase, { _Titulo_Pagina: this._ultimoTituloEvento }).catch(() => { });
            const ctxsIni = typeof this.listarContextosCompativeisComUrl === 'function' ? this.listarContextosCompativeisComUrl() : [];
            ctxsIni.forEach((c) => {
                (Array.isArray(c.subtelas) ? c.subtelas : []).forEach((st) => {
                    if (st && st.id) this._mapaSubtelasAtivasEv.set(c.id + '::' + st.id, subtelaAtivaNoUrl(c, st.id, urlBase, this._ultimoTituloEvento));
                });
            });
            dispararEventosDeclarativos((ev, ctx) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'abertura' && (!ev.subtelaId || subtelaAtivaNoUrl(ctx, ev.subtelaId, urlBase, this._ultimoTituloEvento)), urlBase, { _Titulo_Pagina: this._ultimoTituloEvento });
            let navRefresh = false;
            try {
                const ents = typeof performance !== 'undefined' && performance.getEntriesByType ? performance.getEntriesByType('navigation') : [];
                navRefresh = Boolean(ents && ents[0] && ents[0].type === 'reload');
            } catch (_) { }
            if (navRefresh) {
                dispararEventosDeclarativos((ev, ctx) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === 'refresh' && (!ev.subtelaId || subtelaAtivaNoUrl(ctx, ev.subtelaId, urlBase, this._ultimoTituloEvento)), urlBase, {});
            }
            avaliarTransicoesDom(false);
            this._timerEventosGen = setInterval(() => { varrerIframes(this.documentoRaiz || document); avaliarTransicoesDom(false); }, 650);
        }

        _pararMotorEventosGenerico() {
            if (this._timerEventosGen) { clearInterval(this._timerEventosGen); this._timerEventosGen = null; }
            if (Array.isArray(this._limpadoresEventosGen)) {
                this._limpadoresEventosGen.forEach((fn) => { try { fn(); } catch (_) { } });
                this._limpadoresEventosGen = [];
            }
        }

        _pararMonitorLocalPje() {
            this._pararMotorEventosGenerico();
            this.monitorAtivo = false;
            this._processandoNovoProc = false;
            this._executandoTopicoSintese = false;
            if (this._timerTopicoSintese) {
                clearInterval(this._timerTopicoSintese);
                this._timerTopicoSintese = null;
            }
            if (this._observerTopicoSintese) {
                try { this._observerTopicoSintese.disconnect(); } catch (_) { }
                this._observerTopicoSintese = null;
            }
            if (this._timerMonitorProc) {
                clearInterval(this._timerMonitorProc);
                this._timerMonitorProc = null;
            }
            if (this._observerMonitorProc) {
                try { this._observerMonitorProc.disconnect(); } catch (_) { }
                this._observerMonitorProc = null;
            }
            if (this._listenerCliqueMonitor) {
                const docsLimpar = Array.isArray(this._docsMonitoradosLista) && this._docsMonitoradosLista.length > 0 ? this._docsMonitoradosLista : [this._obterDocumentoPainelPje(), this.documentoRaiz];
                docsLimpar.forEach((d) => { if (d) { try { d.removeEventListener('click', this._listenerCliqueMonitor, true); } catch (_) { } } });
                this._docsMonitoradosLista = [];
                this._listenerCliqueMonitor = null;
            }
            this._topicoSinteseAtivadoNesteFrame = false;
            this._ultimoCnjTopicoSintese = '';
            this._executandoTopicoSintese = false;
            this._timerTopicoSintese = null;
            this._observerTopicoSintese = null;
            this._statusPrincipal = '';
            this._substatus = '';
            this._fluxoAtual = '';
            this._ondeFluxo = '';
            this._contextoExec = '';
            this._reajustarPosicaoBarraAtiva = null;
            this.execucoesPorContexto = {};
            this._ehAbaFilhaCriadaNaAutomacao = false;
            this._telemetriaSubframes = {};
            this._logsSubframes = [];
            this._tarefaSubframe = '';
            this._processoSubframe = '';
            this._idFrameLocal = 'fr_' + Math.random().toString(36).slice(2, 8);
        }

        _gerarSeletorGravacaoDom(el) {
            if (!el || el.nodeType !== 1) return null;
            const tag = String(el.tagName || '').toLowerCase();
            if (!tag) return null;
            const id = String(el.id || '').trim();
            if (id && !/\s/.test(id)) return { tipo: 'CSS', seletor: /^[A-Za-z_][A-Za-z0-9_-]*$/.test(id) ? `#${id}` : `${tag}[id='${id.replace(/'/g, "\\'")}']` };
            for (const atr of ['name', 'title', 'aria-label', 'placeholder']) {
                const v = String(el.getAttribute(atr) || '').trim();
                if (v && v.length <= 80 && !/'/.test(v)) return { tipo: 'CSS', seletor: `${tag}[${atr}='${v}']` };
            }
            const partes = [];
            let cur = el, prof = 0;
            while (cur && cur.nodeType === 1 && prof < 4 && !['html', 'body'].includes(String(cur.tagName || '').toLowerCase())) {
                const cTag = String(cur.tagName).toLowerCase(), cId = String(cur.id || '').trim();
                if (cId && !/\s/.test(cId)) { partes.unshift(/^[A-Za-z_][A-Za-z0-9_-]*$/.test(cId) ? `#${cId}` : `${cTag}[id='${cId.replace(/'/g, "\\'")}']`); break; }
                const cls = Array.from(cur.classList || []).filter((c) => c && !/^(ng-|ui-state|active|focus|hover)/.test(c)).slice(0, 2);
                let seg = cTag + (cls.length ? '.' + cls.join('.') : '');
                if (cur.parentElement) {
                    const irm = Array.from(cur.parentElement.children).filter((ch) => ch.tagName === cur.tagName);
                    if (irm.length > 1) seg += `:nth-of-type(${irm.indexOf(cur) + 1})`;
                }
                partes.unshift(seg); cur = cur.parentElement; prof++;
            }
            return { tipo: 'CSS', seletor: partes.join(' > ') || tag };
        }

        iniciarGravadorAcoesPagina() {
            this.pararGravadorAcoesPagina();
            this._gravadorAtivo = true;
            const docsGrav = new WeakSet();
            this._docsGravador = [];
            const ignorar = (el) => !el || typeof el.closest !== 'function' || Boolean(el.closest('#jusgov-gravador-acoes-badge, #jusgov-automate-pje-barra, #jusgov-automate-dialog-overlay, [data-jusgov-ignore="true"]'));
            const empilhar = (item) => {
                if (!this._gravadorAtivo || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
                chrome.storage.local.get(['jusgovAutomateGravacaoPassos'], (res) => {
                    const arr = Array.isArray(res && res.jusgovAutomateGravacaoPassos) ? res.jusgovAutomateGravacaoPassos.slice() : [];
                    arr.push(item);
                    chrome.storage.local.set({ jusgovAutomateGravacaoPassos: arr }, () => this._atualizarBadgeGravador(arr.length));
                });
            };
            this._onClickGravador = (ev) => {
                const a0 = ev && ev.target && ev.target.nodeType === 1 ? ev.target : null;
                if (!a0 || ignorar(a0)) return;
                const el = a0.closest('button, a, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"], [role="button"], [onclick]') || a0;
                const tag = String(el.tagName || '').toLowerCase(), tp = String(el.getAttribute && el.getAttribute('type') || '').toLowerCase();
                if ((tag === 'input' && !['button', 'submit', 'checkbox', 'radio'].includes(tp)) || tag === 'textarea' || tag === 'select') return;
                const sInfo = this._gerarSeletorGravacaoDom(el);
                if (!sInfo) return;
                const txt = String(el.textContent || el.value || el.getAttribute('title') || tag).replace(/\s+/g, ' ').trim().slice(0, 36);
                const slug = (el.id || txt || tag).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20) || 'elem';
                empilhar({ ts: Date.now(), acao: tp === 'checkbox' ? 'CLICK_IF_UNCHECKED' : 'CLICK', objetoId: `grav_${slug}_${Date.now().toString(36).slice(-3)}`, tipoSeletor: sInfo.tipo, seletor: sInfo.seletor, tag, texto: txt });
            };
            this._onChangeGravador = (ev) => {
                const el = ev && ev.target && ev.target.nodeType === 1 ? ev.target : null;
                if (!el || ignorar(el)) return;
                const tag = String(el.tagName || '').toLowerCase(), tp = String(el.getAttribute('type') || '').toLowerCase();
                if (!['input', 'textarea', 'select'].includes(tag) || ['checkbox', 'radio', 'button', 'submit'].includes(tp)) return;
                const sInfo = this._gerarSeletorGravacaoDom(el);
                if (!sInfo) return;
                const txt = String(el.name || el.id || el.placeholder || tag).replace(/\s+/g, ' ').trim().slice(0, 32);
                const slug = txt.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20) || 'campo';
                empilhar({ ts: Date.now(), acao: 'POPULATE_TEXT', objetoId: `grav_${slug}_${Date.now().toString(36).slice(-3)}`, tipoSeletor: sInfo.tipo, seletor: sInfo.seletor, valor: String(el.value || ''), tag, texto: txt });
            };
            const anexar = (doc) => {
                if (!doc || docsGrav.has(doc) || typeof doc.addEventListener !== 'function') return;
                docsGrav.add(doc); this._docsGravador.push(doc);
                doc.addEventListener('click', this._onClickGravador, true);
                doc.addEventListener('change', this._onChangeGravador, true);
                try { Array.from(doc.querySelectorAll('iframe, frame')).forEach((f) => { try { if (f.contentDocument) anexar(f.contentDocument); } catch (_) { } }); } catch (_) { }
            };
            if (typeof document !== 'undefined') anexar(document);
            this._timerGravadorFrames = setInterval(() => { if (typeof document !== 'undefined') anexar(document); }, 800);
            this._atualizarBadgeGravador(0);
            return true;
        }

        _atualizarBadgeGravador(qtd) {
            if (typeof window === 'undefined' || window !== window.top || typeof document === 'undefined' || !document.body) return;
            let b = document.getElementById('jusgov-gravador-acoes-badge');
            if (!this._gravadorAtivo) { if (b) b.remove(); return; }
            if (!b) {
                b = document.createElement('div');
                b.id = 'jusgov-gravador-acoes-badge';
                b.setAttribute('data-jusgov-ignore', 'true');
                b.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#7f1d1d;color:#fff;border:2px solid #f87171;border-radius:999px;padding:6px 14px;font-family:sans-serif;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.45);';
                b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.pararGravadorAcoesPagina(); if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) chrome.storage.local.set({ jusgovAutomateGravadorAtivo: false }); });
                document.body.appendChild(b);
            }
            b.textContent = `🔴 Gravando ações (${Number(qtd) || 0}) - Clique aqui p/ parar`;
        }

        pararGravadorAcoesPagina() {
            this._gravadorAtivo = false;
            if (this._timerGravadorFrames) { clearInterval(this._timerGravadorFrames); this._timerGravadorFrames = null; }
            (this._docsGravador || []).forEach((d) => {
                try { if (this._onClickGravador) d.removeEventListener('click', this._onClickGravador, true); } catch (_) { }
                try { if (this._onChangeGravador) d.removeEventListener('change', this._onChangeGravador, true); } catch (_) { }
            });
            this._docsGravador = []; this._onClickGravador = null; this._onChangeGravador = null;
            this._atualizarBadgeGravador(0);
            return true;
        }

    }

    // Auto-bootstrap silencioso e tolerante a falhas em Content Scripts quando carregado no navegador
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.JusGovAutomateInstancia) {
        try {
            const barraResidualInit = document.getElementById('jusgov-automate-pje-barra');
            if (barraResidualInit) {
                try { barraResidualInit.remove(); } catch (_) { }
            }
            const inst = new JusGovModuloAutomate({ ativo: false });
            window.JusGovAutomateInstancia = inst;
            const iniciouComChromeRuntime = Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
            const controladorVidaAutomate = new AbortController();
            let timerVigiliaContexto = null;

            const desmontarSeContextoInvalido = () => {
                if (!iniciouComChromeRuntime) return false;
                if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) return false;
                if (timerVigiliaContexto) {
                    clearInterval(timerVigiliaContexto);
                    timerVigiliaContexto = null;
                }
                try { inst.abortarExecucao(); } catch (_) { }
                inst.fechadaNaAba = true;
                try {
                    if (typeof inst._limparOuvintesBarra === 'function') inst._limparOuvintesBarra();
                } catch (_) { }
                const barraOrfa = document.getElementById('jusgov-automate-pje-barra');
                if (barraOrfa && barraOrfa.__jusgovAutomateOwner === inst) {
                    barraOrfa.remove();
                }
                const dlgOrfao = document.getElementById('jusgov-automate-dialog-overlay');
                if (dlgOrfao) dlgOrfao.remove();
                try { controladorVidaAutomate.abort(); } catch (_) { }
                return true;
            };

            if (iniciouComChromeRuntime) {
                document.addEventListener('visibilitychange', desmontarSeContextoInvalido, { passive: true, signal: controladorVidaAutomate.signal });
                document.addEventListener('pointerdown', desmontarSeContextoInvalido, { capture: true, passive: true, signal: controladorVidaAutomate.signal });
                timerVigiliaContexto = setInterval(desmontarSeContextoInvalido, 2500);
            }

            const sincronizarAtivacaoStorage = () => {
                if (desmontarSeContextoInvalido()) return;
                if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) return;
                chrome.storage.sync.get(['automatePjeAtivo'], async (cfgSync) => {
                    const cfg = { ...(cfgSync || {}) };
                    try {
                        if (chrome.storage.session && typeof chrome.storage.session.get === 'function') {
                            const ses = await chrome.storage.session.get(['cacheConfigJusGov']);
                            if (ses && ses.cacheConfigJusGov && typeof ses.cacheConfigJusGov === 'object') {
                                Object.assign(cfg, ses.cacheConfigJusGov);
                            }
                        }
                    } catch (_) { }
                    try {
                        if (chrome.storage.local) {
                            const loc = await chrome.storage.local.get(['jusgovConfigSyncPendente', 'jusgovAutomateContextosCustom']);
                            if (loc && loc.jusgovConfigSyncPendente && typeof loc.jusgovConfigSyncPendente === 'object') {
                                Object.assign(cfg, loc.jusgovConfigSyncPendente);
                            }
                            if (loc && loc.jusgovAutomateContextosCustom && typeof loc.jusgovAutomateContextosCustom === 'object') {
                                inst.aplicarSobrescritasContextos(loc.jusgovAutomateContextosCustom);
                            }
                        }
                    } catch (_) { }
                    const aplicar = () => {
                        inst.definirAtivo(Boolean(cfg.automatePjeAtivo), { restaurarBarra: false });
                        if (cfg.automatePjeAtivo && typeof window !== 'undefined' && window === window.top && typeof inst.enviarComandoBackground === 'function') {
                            (async () => {
                                try {
                                    await inst.carregarDadosDeclarativos().catch(() => { });
                                    const ctxsComp = inst.listarContextosCompativeisComUrl();
                                    for (let ci = 0; ci < ctxsComp.length; ci++) {
                                        const cComp = ctxsComp[ci];
                                        const rAut = await inst.enviarComandoBackground('AUTOMATE_CONSULTAR_AUTORIZACAO_GUIA', {
                                            contextoId: cComp.id,
                                            escopoExecucao: cComp.escopoExecucao || 'global_browser',
                                            modoPartida: cComp.modoPartida || 'manual_guia'
                                        }).catch(() => null);
                                        if (rAut && rAut.autorizada) {
                                            inst._papelGuiaAutomate = rAut.papel || 'mestre';
                                            inst._tabMestreId = rAut.tabMestreId || 0;
                                            inst._profundidadeFilha = rAut.profundidade || 0;
                                            if (rAut.papel === 'filha') {
                                                inst._ehAbaFilhaCriadaNaAutomacao = true;
                                            }
                                            if (!inst.execucoesPorContexto[cComp.id] || !inst.execucoesPorContexto[cComp.id].ativo) {
                                                const modoAuto = (rAut.sessao && rAut.sessao.modo) || 'Silente';
                                                inst.iniciarAutomacaoContexto(cComp.id, modoAuto);
                                                inst.renderizarOuRemoverBarraControlePje(true);
                                            }
                                        }
                                    }
                                } catch (_) { }
                            })();
                        }
                        // Quando o iframe#frame-tarefa recarrega ao selecionar um 2o, 3o... processo na MESMA aba com Play ativo,
                        // consulta o window.top da MESMA aba (zero auto-start em abas paradas!) e aciona Topico-Sintese 1 vez.
                        if (cfg.automatePjeAtivo && typeof window !== 'undefined' && window !== window.top && /\/pje\/Processo\//i.test(String(window.location && window.location.href || ''))) {
                            try {
                                const topInst = window.top && window.top.JusGovAutomateInstancia;
                                const abaComPlayAtivo = Boolean(topInst && typeof topInst.possuiExecucaoAtiva === 'function' && topInst.possuiExecucaoAtiva() && !(typeof topInst.estaContextoPausado === 'function' && topInst.estaContextoPausado()));
                                if (abaComPlayAtivo) {
                                    inst.monitorAtivo = true;
                                    inst._monitorLocalPausado = false;
                                    setTimeout(() => { inst._executarTopicoSinteseUmaVez('').catch(() => { }); }, 250);
                                }
                            } catch (_) { }
                        }
                    };
                    if (document.body) {
                        aplicar();
                    } else {
                        document.addEventListener('DOMContentLoaded', aplicar, { once: true });
                    }
                });
            };

            sincronizarAtivacaoStorage();

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync' && changes.automatePjeAtivo !== undefined) {
                        inst.definirAtivo(Boolean(changes.automatePjeAtivo.newValue), { restaurarBarra: false });
                    } else if (area === 'local' && changes.jusgovAutomateMonitorSessao && window === window.top) {
                        inst._sincronizarAbaFilhaAutomacao(changes.jusgovAutomateMonitorSessao.newValue || null);
                    } else if (area === 'local' && (changes.jusgovAutomateObjetosUsuario || changes.jusgovAutomateComandosUsuario || changes.jusgovAutomateComandosOverrides || changes.jusgovAutomateContextosUsuario || changes.jusgovAutomateGlobaisUsuario || changes.jusgovAutomateVariaveisUsuario)) {
                        inst.carregarDadosDeclarativos().then(() => inst.renderizarOuRemoverBarraControlePje(true)).catch(() => { });
                    } else if (area === 'local' && (changes.jusgovConfigSyncPendente || changes.perfilAtivoId || changes.jusgovAutomateContextosCustom)) {
                        sincronizarAtivacaoStorage();
                    }
                });
            }

            if (typeof window !== 'undefined' && !window.__JUSGOV_CTRL_F12_STUDIO_LISTENER__) {
                window.__JUSGOV_CTRL_F12_STUDIO_LISTENER__ = true;
                window.addEventListener('keydown', (ev) => {
                    if (!ev) return;
                    const ehF12 = ev.key === 'F12' || ev.code === 'F12' || ev.keyCode === 123;
                    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ehF12) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                        const ctxAt = typeof inst.obterContextoAtivoParaUrl === 'function' ? inst.obterContextoAtivoParaUrl() : null;
                        const ctxId = (ctxAt && ctxAt.id) ? ctxAt.id : '';
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            chrome.runtime.sendMessage({ acao: 'AUTOMATE_ABRIR_STUDIO', contextoId: ctxId }, () => {
                                if (chrome.runtime) void chrome.runtime.lastError;
                            });
                        }
                    }
                }, true);
            }
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
                chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
                    if (!msg || typeof msg.acao !== 'string') return false;
                    if (msg.acao === 'atualizarEstadoModulo' && msg.automatePjeAtivo !== undefined) {
                        inst.definirAtivo(Boolean(msg.automatePjeAtivo), {
                            restaurarBarra: msg.restaurarBarra === true,
                            expandir: Boolean(msg.expandirBarra)
                        });
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, ativo: inst.estaAtivo() });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ABRIR_CONSOLE' && window === window.top) {
                        inst.fechadaNaAba = false;
                        inst.minimizado = false;
                        inst.consoleExpandido = true;
                        inst.renderizarOuRemoverBarraControlePje(true);
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, consoleAberto: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_RESTAURAR_BARRA' && window === window.top) {
                        inst.definirAtivo(true, { restaurarBarra: true, expandir: true });
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, barraVisivel: Boolean(inst.estaEfetivamenteAtivoNaUrl() && !inst.fechadaNaAba) });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ALTERNAR_BARRA' && window === window.top) {
                        const emExecAntes = Boolean(inst.monitorAtivo || (inst.motorFluxo && inst.motorFluxo.emExecucao));
                        const visivelAntes = Boolean((inst.estaEfetivamenteAtivoNaUrl() || emExecAntes) && !inst.fechadaNaAba);
                        if (visivelAntes) {
                            if (emExecAntes) {
                                inst.abortarExecucao();
                                if (typeof inst.atualizarStatusBarra === 'function') {
                                    inst.atualizarStatusBarra('Parado', 'Automação interrompida ao fechar barra pelo Popup');
                                }
                            }
                            inst.fechadaNaAba = true;
                            inst.renderizarOuRemoverBarraControlePje(true);
                        } else {
                            inst.definirAtivo(true, { restaurarBarra: true, expandir: true });
                        }
                        const emExecAgora = Boolean(inst.monitorAtivo || (inst.motorFluxo && inst.motorFluxo.emExecucao));
                        const visivelAgora = Boolean((inst.estaEfetivamenteAtivoNaUrl() || emExecAgora) && !inst.fechadaNaAba);
                        if (typeof sendResponse === 'function') {
                            sendResponse({
                                ok: true,
                                barraVisivel: visivelAgora,
                                fechadaNaAba: Boolean(inst.fechadaNaAba),
                                executando: emExecAgora
                            });
                        }
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_OBTER_ESTADO_BARRA' && window === window.top) {
                        if (typeof sendResponse === 'function') {
                            const temCtx = inst.temContextoCompativelNaUrl();
                            const barraVisivel = Boolean(temCtx && (inst.estaEfetivamenteAtivoNaUrl() || inst.possuiExecucaoAtiva() || inst._ehAbaFilhaCriadaNaAutomacao) && !inst.fechadaNaAba);
                            sendResponse({
                                ok: true,
                                ativo: inst.estaEfetivamenteAtivoNaUrl(),
                                temContextos: temCtx,
                                barraVisivel,
                                fechadaNaAba: Boolean(inst.fechadaNaAba),
                                minimizado: Boolean(inst.minimizado),
                                executando: inst.possuiExecucaoAtiva(),
                                pausado: inst.estaContextoPausado(),
                                contexto: inst.obterContextoAtivoParaUrl()
                            });
                        }
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_INSPECIONAR_OBJETO_AO_VIVO' && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            await inst.carregarDadosDeclarativos().catch(() => { });
                            const defObj = msg.definicaoObjeto && typeof msg.definicaoObjeto === 'object' ? msg.definicaoObjeto : null;
                            const urlAt = (typeof location !== 'undefined' && location.href) || '';
                            const titAt = (inst.seletores && inst.seletores.obterTituloPagina()) || String(document.title || '');
                            if (!defObj || !inst.seletores) {
                                return { ok: true, url: urlAt, titulo: titAt, encontrado: false, qtd: 0, propriedades: {} };
                            }
                            const els = inst.seletores.localizarTodosElementos(defObj, {});
                            const qtd = Array.isArray(els) ? els.length : 0;
                            const el0 = qtd > 0 ? els[0] : null;
                            const props = {};
                            props.exists = String(qtd > 0);
                            props.count = String(qtd);
                            props.pagetitle = titAt;
                            if (el0) {
                                const tagEl = (el0.tagName || '').toLowerCase();
                                props.tag = tagEl;
                                ['Text', 'Own Text', 'number', 'hasnumber', 'value', 'disabled', 'readOnly', 'checked', 'selected', 'hidden', 'id', 'class', 'name', 'role', 'type', 'title', 'aria-label', 'href', 'src', 'placeholder'].forEach((nomeP) => {
                                    try {
                                        const ehDomAttr = ['value', 'disabled', 'readOnly', 'checked', 'selected', 'hidden', 'id', 'class', 'name', 'role', 'type', 'title', 'aria-label', 'href', 'src', 'placeholder'].includes(nomeP);
                                        const existeNoEl = !ehDomAttr || (el0.hasAttribute && el0.hasAttribute(nomeP === 'readOnly' ? 'readonly' : nomeP)) || (nomeP in el0);
                                        if (existeNoEl) {
                                            const vP = inst.seletores.obterDetalheElemento(defObj, nomeP, {});
                                            props[nomeP] = (vP !== null && vP !== undefined) ? String(vP) : '';
                                        }
                                    } catch (_) { }
                                });
                                try {
                                    if (el0.attributes) {
                                        for (let ai = 0; ai < el0.attributes.length; ai++) {
                                            const at = el0.attributes[ai];
                                            if (at && at.name && props[at.name] === undefined) {
                                                props[at.name] = String(at.value || '');
                                            }
                                        }
                                    }
                                } catch (_) { }
                            }
                            const resultadosPorSeletor = [];
                            let idxVencedor = -1;
                            const listaSels = Array.isArray(defObj.seletores) ? defObj.seletores : [];
                            for (let si = 0; si < listaSels.length; si++) {
                                const sItem = listaSels[si];
                                let qSel = 0;
                                try {
                                    const defUnit = Object.assign({}, defObj, { seletores: [sItem] });
                                    const elsUnit = inst.seletores.localizarTodosElementos(defUnit, {});
                                    qSel = Array.isArray(elsUnit) ? elsUnit.length : 0;
                                } catch (_) { qSel = 0; }
                                const achouSel = qSel > 0;
                                if (achouSel && idxVencedor < 0) idxVencedor = si;
                                resultadosPorSeletor.push({
                                    idx: si,
                                    tipo: sItem && sItem.tipo,
                                    expressao: sItem && sItem.expressao,
                                    encontrado: achouSel,
                                    qtd: qSel,
                                    vencedor: idxVencedor === si
                                });
                            }
                            return { ok: true, url: urlAt, titulo: titAt, encontrado: qtd > 0, qtd, propriedades: props, resultadosPorSeletor, idxVencedor };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if ((msg.acao === 'AUTOMATE_OBTER_VARIAVEIS_VIVAS' || msg.acao === 'AUTOMATE_TESTAR_CONTEXTO_VIVO') && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            await inst.carregarDadosDeclarativos().catch(() => { });
                            const ctxIdAlvo = String(msg.contextoId || '').trim();
                            if (inst.motorFluxo) {
                                const ctxAnt = inst.motorFluxo.contextoAtivoId;
                                if (ctxIdAlvo) inst.motorFluxo.contextoAtivoId = ctxIdAlvo;
                                inst.motorFluxo.sincronizarVariaveisVinculadasDom('inspecao_studio', null, ctxIdAlvo ? { __contextoExecId: ctxIdAlvo } : {});
                                if (ctxIdAlvo && ctxAnt) inst.motorFluxo.contextoAtivoId = ctxAnt;
                            }
                            const urlAt = (typeof location !== 'undefined' && location.href) || '';
                            const titAt = (inst.seletores && inst.seletores.obterTituloPagina()) || String(document.title || '');
                            const subtelasAtivas = [];
                            const subtelasAtivasIds = new Set();
                            const mapaSubtelasCtx = new Map();
                            const objetosTestados = {};
                            let pertenceBaseCtx = true;
                            if (ctxIdAlvo) {
                                const todosCtx = typeof inst.listarTodosContextosDeclarados === 'function' ? inst.listarTodosContextosDeclarados() : [];
                                const ctxObj = todosCtx.find((c) => c && c.id === ctxIdAlvo);
                                if (ctxObj) {
                                    let camRel = urlAt;
                                    try { const uo = new URL(urlAt); camRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || ''); } catch (_) { }
                                    const bases = Array.isArray(ctxObj.urlsBase) ? ctxObj.urlsBase : [];
                                    const urlSemProtoLow = urlAt.replace(/^https?:/i, '').toLowerCase();
                                    pertenceBaseCtx = bases.length === 0 ? true : bases.some((b) => {
                                        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                                        if (!bl) return false;
                                        if (bl === '*' || bl === '<all_urls>' || bl === '*://*/*') return true;
                                        return bl.startsWith('//') ? urlSemProtoLow.startsWith(bl) : urlAt.toLowerCase().startsWith(bl);
                                    });
                                    if (Array.isArray(ctxObj.subtelas)) {
                                        ctxObj.subtelas.forEach((st) => {
                                            if (st && st.id) mapaSubtelasCtx.set(st.id, st);
                                            if (typeof inst._subtelaCorrespondePagina === 'function' && inst._subtelaCorrespondePagina(st, urlAt, camRel, titAt, pertenceBaseCtx, bases)) {
                                                subtelasAtivas.push(st.nome || st.id);
                                                if (st && st.id) subtelasAtivasIds.add(st.id);
                                            }
                                        });
                                    }
                                }
                                const ehTopFrame = (typeof window !== 'undefined' && window === window.top);
                                const subtelasAtivasAbaSet = new Set(Array.isArray(msg.subtelasAtivasAba) ? msg.subtelasAtivasAba : []);
                                const repoObjs = (inst.seletores && inst.seletores.repositorioObjetos) || {};
                                const mapaDefsCtx = {};
                                const repoCtxAtual = (ctxObj && ctxObj.repositorioObjetos && typeof ctxObj.repositorioObjetos === 'object') ? ctxObj.repositorioObjetos : {};
                                Object.keys(repoCtxAtual).forEach((idO) => {
                                    if (repoCtxAtual[idO]) mapaDefsCtx[idO] = repoCtxAtual[idO];
                                });
                                Object.keys(repoObjs).forEach((idO) => {
                                    const defR = repoObjs[idO];
                                    if (!defR || mapaDefsCtx[idO]) return;
                                    if (!defR.contextoId || defR.contextoId === ctxIdAlvo) mapaDefsCtx[idO] = defR;
                                });
                                Object.keys(mapaDefsCtx).forEach((idO) => {
                                    const defO = mapaDefsCtx[idO];
                                    if (!defO) return;
                                    const subIdO = String(defO.subtelaId || '').trim();
                                    if (subIdO && mapaSubtelasCtx.has(subIdO)) {
                                        const stDef = mapaSubtelasCtx.get(subIdO);
                                        const exigeIframe = Boolean(stDef && stDef.tipoContainer === 'iframe');
                                        const janelaAtiva = subtelasAtivasIds.has(subIdO) || subtelasAtivasAbaSet.has(subIdO);
                                        if ((exigeIframe && (!subtelasAtivasIds.has(subIdO) || ehTopFrame)) || (!exigeIframe && !janelaAtiva)) {
                                            objetosTestados[idO] = { encontrado: false, qtd: 0 };
                                            return;
                                        }
                                    } else if (!subIdO && !pertenceBaseCtx && !msg.abaPertenceContexto) {
                                        objetosTestados[idO] = { encontrado: false, qtd: 0 };
                                        return;
                                    }
                                    try {
                                        const els = (Array.isArray(defO.seletores) && defO.seletores.length > 0)
                                            ? inst.seletores.localizarTodosElementos(defO, {})
                                            : inst.seletores.localizarTodosElementos(idO, {});
                                        objetosTestados[idO] = { encontrado: els.length > 0, qtd: els.length };
                                    } catch (_) {
                                        objetosTestados[idO] = { encontrado: false, qtd: 0 };
                                    }
                                });
                            }
                            return {
                                ok: true,
                                url: urlAt,
                                titulo: titAt,
                                subtelasAtivas,
                                subtelasAtivasIds: Array.from(subtelasAtivasIds),
                                objetos: objetosTestados,
                                variaveis: inst.motorFluxo ? inst.motorFluxo.exportarEstadoVariaveis(ctxIdAlvo) : {},
                                errosVariaveis: (inst.motorFluxo && inst.motorFluxo._errosVinculosDom) ? Object.assign({}, inst.motorFluxo._errosVinculosDom) : {}
                            };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_OBTER_PAINEL_PAGINA' && window === window.top) {
                        (async () => {
                            if (!inst.dadosAutomate || !Array.isArray(inst.dadosAutomate.contextos)) {
                                await inst.carregarDadosDeclarativos().catch(() => { });
                            }
                            const ctxs = inst.listarContextosCompativeisComUrl();
                            const barraVisivel = Boolean(ctxs.length > 0 && (inst.estaEfetivamenteAtivoNaUrl() || inst.possuiExecucaoAtiva() || inst._ehAbaFilhaCriadaNaAutomacao) && !inst.fechadaNaAba);
                            const enriquecidos = [];
                            for (let i = 0; i < ctxs.length; i++) {
                                const c = ctxs[i];
                                const ex = inst.execucoesPorContexto[c.id] || null;
                                let guiasFilhas = { qtd: 0, resumos: [] };
                                if (ex && ex.ativo && typeof inst.enviarComandoBackground === 'function') {
                                    const rf = await inst.enviarComandoBackground('AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO', {
                                        rotasFilhas: c.rotasFilhas || [],
                                        urlsBase: c.urlsBase || []
                                    }).catch(() => null);
                                    if (rf && rf.sucesso) {
                                        guiasFilhas = { qtd: Number(rf.qtd) || 0, resumos: Array.isArray(rf.resumos) ? rf.resumos : [] };
                                    }
                                }
                                const telasCtx = (c.telasDialogo && typeof c.telasDialogo === 'object') ? c.telasDialogo : {};
                                const paramsInit = (c.parametrosInicializacao && typeof c.parametrosInicializacao === 'object') ? c.parametrosInicializacao : {};
                                const temTelaConfiguracao = Boolean(
                                    c.id === 'pje_trf1_1g' ||
                                    Object.keys(telasCtx).length > 0 ||
                                    Boolean(paramsInit.dialogoInicialId) ||
                                    (paramsInit.variaveisIniciais && Object.keys(paramsInit.variaveisIniciais).length > 0)
                                );
                                let infoAut = null;
                                let arvoreFilhas = [];
                                if (typeof inst.enviarComandoBackground === 'function') {
                                    infoAut = await inst.enviarComandoBackground('AUTOMATE_CONSULTAR_AUTORIZACAO_GUIA', {
                                        contextoId: c.id,
                                        escopoExecucao: c.escopoExecucao || 'global_browser',
                                        modoPartida: c.modoPartida || 'manual_guia'
                                    }).catch(() => null);
                                    if (infoAut && infoAut.tabMestreId) {
                                        const rArv = await inst.enviarComandoBackground('AUTOMATE_OBTER_ARVORE_GUIAS', { tabId: infoAut.tabMestreId }).catch(() => null);
                                        if (rArv && Array.isArray(rArv.descendentes)) arvoreFilhas = rArv.descendentes;
                                    }
                                }
                                enriquecidos.push({
                                    id: c.id,
                                    nome: c.nome,
                                    nomeCurto: c.nomeCurto,
                                    escopoExecucao: (infoAut && infoAut.escopoEfetivo) || c.escopoExecucao || 'global_browser',
                                    modoPartida: c.modoPartida || 'manual_guia',
                                    papelGuia: (infoAut && infoAut.papel) || (ex && ex.ativo ? 'mestre' : 'inativa_manual'),
                                    tabMestreId: (infoAut && infoAut.tabMestreId) || 0,
                                    profundidadeFilha: (infoAut && infoAut.profundidade) || 0,
                                    arvoreFilhas,
                                    ehSubtelaFilhaPassiva: Boolean(c.ehSubtelaFilhaPassiva),
                                    temTelaConfiguracao,
                                    ativo: Boolean((ex && ex.ativo) || (infoAut && infoAut.autorizada && (infoAut.papel === 'global_browser' || infoAut.papel === 'filha'))),
                                    pausado: Boolean((ex && ex.pausado) || (infoAut && infoAut.sessao && (infoAut.sessao.pausado || infoAut.sessao.estado === 'pausada'))),
                                    modo: (ex && ex.modo) || 'Silente',
                                    inicioTs: (ex && ex.inicioTs) || (infoAut && infoAut.sessao && infoAut.sessao.inicioTs) || 0,
                                    ciclos: Number((ex && ex.ciclos) || 0),
                                    ultimoAlvo: (ex && ex.ultimoAlvo) || inst._statusPrincipal || '',
                                    ultimoSubstatus: (ex && ex.ultimoSubstatus) || inst._substatus || '',
                                    guiasFilhasQtd: Math.max(guiasFilhas.qtd, arvoreFilhas.length),
                                    guiasFilhasResumos: guiasFilhas.resumos
                                });
                            }
                            return {
                                ok: true,
                                temContextos: ctxs.length > 0,
                                barraVisivel,
                                minimizado: Boolean(inst.minimizado),
                                ehAbaFilha: Boolean(inst._ehAbaFilhaCriadaNaAutomacao),
                                executandoAlgum: inst.possuiExecucaoAtiva(),
                                contextos: enriquecidos
                            };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PLAY_CONTEXTO' && window === window.top) {
                        (async () => {
                            if (!inst.estaAtivo()) inst.definirAtivo(true, { restaurarBarra: true, expandir: false });
                            inst._escopoForcadoSessao = msg.escopoExecucao || '';
                            inst._papelGuiaAutomate = msg.escopoExecucao === 'guia_mestre' ? 'mestre' : 'global_browser';
                            if (typeof inst.iniciarContextoComParametros === 'function') {
                                return await inst.iniciarContextoComParametros(msg.contextoId || '', { escopoExecucao: msg.escopoExecucao });
                            }
                            await inst.carregarDadosDeclarativos();
                            const ctxsDisp = inst.listarContextosCompativeisComUrl();
                            const idAlvoPlay = String(msg.contextoId || (ctxsDisp[0] && ctxsDisp[0].id) || '');
                            if (inst.motorFluxo && idAlvoPlay) inst.motorFluxo.contextoAtivoId = idAlvoPlay;
                            if (typeof inst._carregarParametrosStorage === 'function') await inst._carregarParametrosStorage(idAlvoPlay);
                            const modoSalvo = inst.motorFluxo ? String(inst.motorFluxo.obterVariavel('v_CFGSelecionar', 'Silente')) : 'Silente';
                            const ex = inst.iniciarAutomacaoContexto(idAlvoPlay, modoSalvo);
                            inst.atualizarStatusBarra(modoSalvo === 'Silente' ? 'Silente ●' : `${modoSalvo} ●`, `Modo ativo: ${modoSalvo} - aguardando seleção`);
                            inst.renderizarOuRemoverBarraControlePje(true);
                            return { ok: true, sucesso: true, estado: ex };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PAUSAR_CONTEXTO') {
                        if (window === window.top) {
                            const r = inst.pausarOuRetomarContexto(msg.contextoId || '', {
                                pausadoForcado: (typeof msg.pausadoForcado === 'boolean') ? msg.pausadoForcado : undefined,
                                origemBackground: Boolean(msg.origemBackground)
                            });
                            sendResponse(Object.assign({ ok: true, sucesso: true }, r));
                        } else {
                            const pausadoSub = (typeof msg.pausadoForcado === 'boolean') ? msg.pausadoForcado : !Boolean(inst._monitorLocalPausado);
                            inst._monitorLocalPausado = pausadoSub;
                            if (inst.espera && typeof inst.espera.definirPausado === 'function') {
                                inst.espera.definirPausado(pausadoSub);
                            }
                            sendResponse({ ok: true, sucesso: true, pausado: pausadoSub });
                        }
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_PARAR_CONTEXTO') {
                        if (window === window.top) {
                            inst.pararAutomacaoContexto(msg.contextoId || '', { origemBackground: Boolean(msg.origemBackground) });
                            if (!inst.possuiExecucaoAtiva()) {
                                inst.abortarExecucao();
                                inst.consoleExpandido = false;
                                inst.fechadaNaAba = true;
                                inst._ehAbaFilhaCriadaNaAutomacao = false;
                                inst._telemetriaSubframes = {};
                                if (typeof inst._pararTimerMiniConsole === 'function') inst._pararTimerMiniConsole();
                                inst.renderizarOuRemoverBarraControlePje(true);
                            }
                        } else {
                            inst.abortarExecucao();
                        }
                        sendResponse({ ok: true, sucesso: true, executandoAlgum: inst.possuiExecucaoAtiva() });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_DISPARAR_CICLO' && window === window.top) {
                        (async () => {
                            if (!inst.estaAtivo()) inst.definirAtivo(true, { restaurarBarra: true, expandir: false });
                            await inst.carregarDadosDeclarativos();
                            if (typeof inst._carregarParametrosStorage === 'function') {
                                await inst._carregarParametrosStorage();
                            }
                            const modoSalvo = inst.motorFluxo
                                ? String(inst.motorFluxo.obterVariavel('v_CFGSelecionar', 'Silente'))
                                : 'Silente';
                            if (typeof inst.iniciarMonitorAutomacao === 'function') {
                                inst.iniciarMonitorAutomacao(modoSalvo);
                            }
                            if (typeof inst.atualizarStatusBarra === 'function') {
                                inst.atualizarStatusBarra(
                                    modoSalvo === 'Silente' ? 'Silente ●' : `${modoSalvo} ●`,
                                    `Modo ativo: ${modoSalvo} - aguardando seleção`
                                );
                            }
                            inst.renderizarOuRemoverBarraControlePje(true);
                            return { sucesso: true, modo: modoSalvo, executando: true };
                        })().then((res) => sendResponse(res || { sucesso: true }))
                            .catch((err) => sendResponse({ sucesso: false, erro: String(err) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_ABRIR_CFG' && window === window.top) {
                        inst.abrirDialogoConfiguracao(msg.contextoId || '')
                            .then((res) => sendResponse(res || { confirmado: false }))
                            .catch((err) => sendResponse({ confirmado: false, erro: String(err) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PARAR' && window === window.top) {
                        if (typeof inst.pararMonitorAutomacao === 'function') inst.pararMonitorAutomacao();
                        inst.abortarExecucao();
                        inst.consoleExpandido = false;
                        inst.fechadaNaAba = true;
                        inst._ehAbaFilhaCriadaNaAutomacao = false;
                        inst._telemetriaSubframes = {};
                        if (typeof inst._pararTimerMiniConsole === 'function') inst._pararTimerMiniConsole();
                        inst.renderizarOuRemoverBarraControlePje(true);
                        sendResponse({ sucesso: true, executando: false });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_INICIAR_MONITOR') {
                        // Evita que window.top reinicie seu proprio monitor ao receber seu proprio broadcast
                        if (!(window === window.top && inst.monitorAtivo)) {
                            inst._iniciarMonitorLocalPje(msg);
                        }
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_EXECUTAR_TOPICO_SINTESE_UMA_VEZ') {
                        // Aceita se o iframe ja estava ativo OU se o window.top da MESMA aba esta com Play ativo e nao pausado
                        let abaAtivaNoTopo = Boolean(inst.monitorAtivo);
                        if (!abaAtivaNoTopo && typeof window !== 'undefined' && window !== window.top) {
                            try {
                                const topInst = window.top && window.top.JusGovAutomateInstancia;
                                abaAtivaNoTopo = Boolean(topInst && typeof topInst.possuiExecucaoAtiva === 'function' && topInst.possuiExecucaoAtiva() && !(typeof topInst.estaContextoPausado === 'function' && topInst.estaContextoPausado()));
                            } catch (_) { abaAtivaNoTopo = false; }
                        }
                        if (!abaAtivaNoTopo || inst._monitorLocalPausado) {
                            if (typeof sendResponse === 'function') sendResponse({ sucesso: false, motivo: 'NAO_ATIVO_OU_PAUSADO' });
                            return false;
                        }
                        inst.monitorAtivo = true;
                        const cnjMsg = String((msg && msg.cnj) || '');
                        inst._executarTopicoSinteseUmaVez(cnjMsg).catch(() => { });
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'JUSGOV_GRAVADOR_ACOES_INICIAR') {
                        inst.iniciarGravadorAcoesPagina();
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'JUSGOV_GRAVADOR_ACOES_PARAR') {
                        inst.pararGravadorAcoesPagina();
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_PARAR_MONITOR') {
                        inst._monitorLocalPausado = false;
                        if (inst.espera) {                            if (typeof inst.espera.definirPausado === 'function') inst.espera.definirPausado(false);
                            if (typeof inst.espera.definirAbortar === 'function') inst.espera.definirAbortar(true);
                        }
                        inst._pararMonitorLocalPje();
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_PAUSAR_MONITOR_LOCAL') {
                        inst._monitorLocalPausado = Boolean(msg.pausado);
                        if (inst.espera && typeof inst.espera.definirPausado === 'function') {
                            inst.espera.definirPausado(inst._monitorLocalPausado);
                        }
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_REGISTRAR_CICLO_EXEC' && window === window.top) {
                        Object.keys(inst.execucoesPorContexto || {}).forEach((k) => {
                            const ex = inst.execucoesPorContexto[k];
                            if (ex && ex.ativo && !ex.pausado) {
                                ex.ciclos = (Number(ex.ciclos) || 0) + 1;
                                if (msg.alvo) ex.ultimoAlvo = String(msg.alvo);
                            }
                        });
                        inst._persistirSessaoMonitorGlobal();
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_STATUS_BARRA' && window === window.top) {
                        if (typeof inst.atualizarStatusBarra === 'function') {
                            inst.atualizarStatusBarra(msg.statusObj || msg.texto, msg.detalhe || "");
                        }
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_TELEMETRIA_SUBFRAME' && window === window.top) {
                        const fid = String(msg.frameId || 'sub');
                        inst._telemetriaSubframes = inst._telemetriaSubframes || {};
                        inst._telemetriaSubframes[fid] = {
                            ts: Date.now(),
                            ativas: Array.isArray(msg.ativas) ? msg.ativas : []
                        };
                        if (msg.tarefa) inst._tarefaSubframe = String(msg.tarefa);
                        if (msg.processo) inst._processoSubframe = String(msg.processo);
                        if (msg.novoLog && typeof msg.novoLog === 'object') {
                            inst._logsSubframes = inst._logsSubframes || [];
                            inst._logsSubframes.push(msg.novoLog);
                            if (inst._logsSubframes.length > 150) inst._logsSubframes.shift();
                        }
                        if (typeof inst._agendarAtualizacaoMiniConsole === 'function') inst._agendarAtualizacaoMiniConsole();
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_EXECUTAR_SUBFLUXO_EXTERNO' && window === window.top) {
                        (async () => {
                            await inst.carregarDadosDeclarativos();
                            if (!inst.motorFluxo) return { sucesso: false, erro: 'MOTOR_INDISPONIVEL' };
                            const ret = await inst.motorFluxo.executarSubfluxoPorNome(
                                String(msg.subfluxo || ''),
                                (msg.argumentos && typeof msg.argumentos === 'object') ? msg.argumentos : {}
                            );
                            return { sucesso: true, retorno: ret };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ sucesso: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'JUSGOV_GRAVADOR_ACOES_INICIAR') {
                        if (!window.__jusgovGravadorAcoesAtivo) {
                            const gerarSeletor = (el) => {
                                if (!el || el.nodeType !== 1) return '';
                                if (el.id) return '#' + CSS.escape(el.id);
                                const nome = el.getAttribute('name');
                                if (nome) return el.tagName.toLowerCase() + '[name="' + nome.replace(/"/g, '\\"') + '"]';
                                const cls = Array.from(el.classList || []).filter((c) => c && !c.startsWith('ng-')).slice(0, 2);
                                return el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '');
                            };
                            const registrarPasso = (acaoRec, el, valorRec) => {
                                if (!el || (el.closest && el.closest('#jusgov-gravador-badge, #jusgov-automate-barra'))) return;
                                const seletor = gerarSeletor(el);
                                if (!seletor) return;
                                const tag = String(el.tagName || 'div').toLowerCase();
                                const txt = String(el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').trim().slice(0, 40);
                                const objId = 'rec_' + tag + '_' + Date.now().toString(36).slice(-4);
                                const item = { acao: acaoRec, objetoId: objId, seletor, tipoSeletor: 'CSS', valor: valorRec, tag, texto: txt, timestamp: Date.now() };
                                try {
                                    chrome.storage.local.get(['jusgovAutomateGravacaoPassos'], (st) => {
                                        const lista = Array.isArray(st && st.jusgovAutomateGravacaoPassos) ? st.jusgovAutomateGravacaoPassos : [];
                                        lista.push(item);
                                        chrome.storage.local.set({ jusgovAutomateGravacaoPassos: lista.slice(-100) });
                                    });
                                } catch (_) { }
                            };
                            const onClickRec = (ev) => {
                                const el = ev.target && ev.target.closest ? ev.target.closest('button, a, input, select, textarea, [role="button"], [onclick]') || ev.target : ev.target;
                                if (!el) return;
                                if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
                                    registrarPasso('CLICK_IF_UNCHECKED', el, el.checked);
                                } else if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && el.tagName !== 'SELECT') {
                                    registrarPasso('CLICK', el, '');
                                }
                            };
                            const onChangeRec = (ev) => {
                                const el = ev.target;
                                if (!el) return;
                                if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) return;
                                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
                                    registrarPasso('POPULATE_TEXT', el, String(el.value || ''));
                                }
                            };
                            document.addEventListener('click', onClickRec, true);
                            document.addEventListener('change', onChangeRec, true);
                            let badge = null;
                            if (window === window.top && document.body) {
                                badge = document.createElement('div');
                                badge.id = 'jusgov-gravador-badge';
                                Object.assign(badge.style, { position: 'fixed', top: '8px', right: '8px', zIndex: '2147483647', background: '#991b1b', color: '#fff', padding: '5px 10px', borderRadius: '999px', fontFamily: 'sans-serif', fontSize: '12px', fontWeight: '700', boxShadow: '0 4px 12px rgba(0,0,0,0.4)' });
                                badge.textContent = '🔴 Gravando ações para o Studio...';
                                document.body.appendChild(badge);
                            }
                            window.__jusgovGravadorAcoesAtivo = { onClickRec, onChangeRec, badge };
                        }
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true, gravando: true });
                        return false;
                    }
                    if (msg.acao === 'JUSGOV_GRAVADOR_ACOES_PARAR') {
                        const g = window.__jusgovGravadorAcoesAtivo;
                        if (g) {
                            document.removeEventListener('click', g.onClickRec, true);
                            document.removeEventListener('change', g.onChangeRec, true);
                            if (g.badge && g.badge.parentNode) g.badge.remove();
                            window.__jusgovGravadorAcoesAtivo = null;
                        }
                        if (typeof sendResponse === 'function') sendResponse({ sucesso: true, gravando: false });
                        return false;
                    }
                    return false;
                });
            }
        } catch (eInit) {
            window.JusGovAutomateInstancia = JusGovModuloAutomate.criarObjetoNuloAutomate();
        }
    }

        const _ext_JusGovModuloAutomate = [
        { g: 'JusGovAutomateContextos', p: './automate-contextos.js' },
        { g: 'JusGovAutomateBarraPje', p: './automate-barra-pje.js' }
    ];
    for (let i = 0; i < _ext_JusGovModuloAutomate.length; i++) {
        const it = _ext_JusGovModuloAutomate[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(JusGovModuloAutomate.prototype);
        }
    }

    Object.freeze(JusGovModuloAutomate.prototype);
    return JusGovModuloAutomate;
}));

