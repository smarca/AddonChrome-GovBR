/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/mod-automate.js
- Hash: f67b475a51f5395c03767351a3bfd4b2
- Sign: 3f06dcb20e718e0e97908b64173fff3ad369cda2d2af91280013ceff786d7f16
- ============================================================================ */

/*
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
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        /* ENG-03 (Idempotencia): evita sobrescrever a classe em re-injecoes sob demanda na mesma aba/frame */
        if (root && typeof root.JusGovModuloAutomate === 'function') return;
        root.JusGovModuloAutomate = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Schema minimo de seguranca caso `automate-dados.json` tenha sido removido do disco.
     */
    const SCHEMA_FALLBACK_VAZIO = Object.freeze({
        meta: { modulo: 'mod-automate', versaoSchema: '0.0.0-dev', nome: 'JusGovBR Automação de Tarefas - Motor Declarativo RPA' },
        contextosAutomacao: [],
        variaveisPadrao: {
            configuracao: {},
            constantes: {},
            estadoExecucao: {}
        },
        opcoesDialogoConfig: {},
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

            this.dadosAutomate = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(dadosIniciais);
            this.seletores = null;
            this.espera = null;
            this.dialogos = null;
            this.motorFluxo = null;
            this.minimizado = false;
            this.fechadaNaAba = false;
            this._ocultadaManualmenteNaAba = false;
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
            this._idFrameLocal = 'fr_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)));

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
         * Garante instancia local do observador reativo de objetos DOM (Zero-Polling).
         * @returns {Object|null}
         */
        _garantirObservadorReativo() {
            if (this._observadorReativoLocal) return this._observadorReativoLocal;
            const gRef = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);
            const ClsObs = gRef && gRef.JusGovObservadorObjetosReativo;
            if (typeof ClsObs !== 'function') return null;
            this._observadorReativoLocal = new ClsObs({
                seletores: this.seletores || null,
                aoAtualizarVariavel: (v, val, meta) => this._notificarVinculoAtualizado(v, val, '', meta),
                aoDispararRotina: (rot, meta) => this._notificarVinculoAtualizado('', null, rot, meta)
            });
            return this._observadorReativoLocal;
        }

        /**
         * Fallback nativo de envio ao Service Worker (Onda 1 / Dual-Plane): garante funcionamento
         * em subframes e antes do late-binding de automate-barra-status.js (sem bloquear instalacao da barra).
         */
        enviarComandoBackground(acao, payload = {}) {
            return new Promise((resolve) => {
                try {
                    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
                        resolve({ ok: false, sucesso: false, erro: 'runtime_indisponivel' });
                        return;
                    }
                    const envRt = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    envRt('automate', Object.assign({ acao: String(acao || '') }, (payload && typeof payload === 'object') ? payload : {}), (r) => {
                        if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, sucesso: false, erro: chrome.runtime.lastError.message }); return; }
                        resolve(r || { ok: false, sucesso: false });
                    });
                } catch (e) { resolve({ ok: false, sucesso: false, erro: String((e && e.message) || e) }); }
            });
        }

        /**
         * Envia atualizacao de vinculo DOM ou evento reativo para o Service Worker/Offscreen.
         */
        _notificarVinculoAtualizado(variavel, valor, evento = '', meta = {}) {
            try {
                if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
                ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', {
                    acao: 'HAL_BINDINGS_UPDATE',
                    contextoId: this._ctxObservacaoAtual || this.contextoAtivoId || '',
                    sessaoId: this._sessaoObservacaoAtual || '',
                    frameUrl: typeof location !== 'undefined' ? String(location.href || '') : '',
                    variavel: String(variavel || ''),
                    valor,
                    evento: String(evento || ''),
                    objeto: String((meta && meta.objeto) || ''),
                    motivo: String((meta && meta.motivo) || 'refresh'),
                    ts: Date.now()
                }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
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
                    this._ocultadaManualmenteNaAba = false;
                    this.fechadaNaAba = false;
                    if (opcoes.expandir === true) this.minimizado = false;
                } else if (!this._ocultadaManualmenteNaAba) {
                    this.fechadaNaAba = false;
                }
            if (typeof window !== 'undefined' && window === window.top) {
                this.carregarDadosDeclarativos().then(() => {
                    if (typeof this._sincronizarAbaFilhaAutomacao === 'function') this._sincronizarAbaFilhaAutomacao();
                    if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
                }).catch(() => { });
            }
            }
            /* Estabilizacao Base (Onda 1): guarda defensiva obrigatoria pois automate-barra-status.js e exclusivo do frame topo (allFrames: false) */
            if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
            return this.ativo;
        }

        /**
         * Retorna se o modulo de automacao esta habilitado.
         * @returns {boolean}
         */
        estaAtivo() {
            return Boolean(this.ativo);
        }

        /* ADR-213: Fallback base de transporte ao SW (disponível mesmo em subframes onde automate-barra-status.js não carrega) */
        async enviarComandoBackground(acao, payload = {}) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
                return { sucesso: false, motivo: 'RUNTIME_INDISPONIVEL' };
            }
            return new Promise((resolve) => {
                try {
                    const enviar = (typeof JusGovComunicador !== 'undefined' && typeof JusGovComunicador.enviarRuntimeSegura === 'function')
                        ? JusGovComunicador.enviarRuntimeSegura
                        : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    enviar('automate', Object.assign({ acao }, payload), (resposta) => {
                        if (chrome.runtime && chrome.runtime.lastError) resolve({ sucesso: false, erro: chrome.runtime.lastError.message });
                        else resolve(resposta || { sucesso: false });
                    });
                } catch (e) {
                    resolve({ sucesso: false, erro: String(e) });
                }
            });
        }

        /**
         * Interrompe qualquer espera, loop ou dialogo aberto pelo modulo.
         */
        abortarExecucao() {
            if (typeof this.pararMonitorAutomacao === 'function') {
                this.pararMonitorAutomacao();
            }
            if (this._hotkeysRegistrados) this._hotkeysRegistrados.clear();
            if (this._listenerHotkeyPagina && typeof document !== 'undefined') { try { document.removeEventListener('keydown', this._listenerHotkeyPagina, true); } catch (_) { } this._listenerHotkeyPagina = null; }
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
        /* BUG-196: Registra erros/quebras de parser na carga de pacotes .md sem lancar TypeError */
        _registrarQuebraParserExecucao(erroObj = {}) {
            try {
                if (!Array.isArray(this._errosParserAtivos)) this._errosParserAtivos = [];
                const item = {
                    codigo: String((erroObj && erroObj.codigo) || 'PARSER_ERRO'),
                    arquivo: String((erroObj && erroObj.arquivo) || 'pacote.md'),
                    linha: Number((erroObj && erroObj.linha) || 1),
                    mensagem: String((erroObj && (erroObj.mensagem || erroObj.erro)) || 'Erro ao interpretar automação').slice(0, 400),
                    ts: Date.now()
                };
                const chave = `${item.arquivo}|${item.linha}|${item.codigo}|${item.mensagem}`;
                if (!this._errosParserAtivos.some((e) => e && `${e.arquivo}|${e.linha}|${e.codigo}|${e.mensagem}` === chave)) {
                    this._errosParserAtivos.push(item);
                    if (this._errosParserAtivos.length > 60) this._errosParserAtivos.shift();
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', {
                        acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                        diagnostico: {
                            origem: 'mod_automate_parser',
                            codigo: item.codigo,
                            severidade: 'err',
                            syslogNivel: 3,
                            mensagem: `${item.arquivo} (L${item.linha}): ${item.mensagem}`,
                            ts: item.ts
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            } catch (_) { }
        }

        /* Rotina auxiliar: carregar dados declarativos */
        _garantirDialogos() {
            if (this.dialogos) return this.dialogos;
            const gRef = (typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : null));
            const ClsDlg = gRef && gRef.JusGovAutomateDialogos;
            if (typeof ClsDlg === 'function') { try { this.dialogos = new ClsDlg({ documentoRaiz: this.documentoRaiz || (typeof document !== 'undefined' ? document : null) }); } catch (_) { this.dialogos = null; } }
            return this.dialogos;
        }

        async carregarDadosDeclarativos(dadosCustom = null) {
            let dadosCarregados = dadosCustom;

            if (!dadosCarregados) {
                const globalRef = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);
                if (globalRef && globalRef.__JUSGOV_AUTOMATE_DADOS_PRELOAD__) {
                    dadosCarregados = globalRef.__JUSGOV_AUTOMATE_DADOS_PRELOAD__;
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        const ClsMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : null;
                        /* Estabilizacao Base (Dual-Plane 6 scripts): quando o parser MD nao esta na pagina, consulta contextos elegiveis direto no Coordenador Offscreen */
                        if (!ClsMd && typeof window !== 'undefined' && window === window.top) {
                            const respCoord = await new Promise((resolve) => {
                                ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_OBTER_PAINEL_PAGINA', url: (typeof location !== 'undefined' && location.href) || '' }, (r) => resolve(chrome.runtime.lastError ? null : r));
                            });
                            if (respCoord && respCoord.ok && Array.isArray(respCoord.contextos)) {
                                this._contextosPainelOffscreenCache = respCoord.contextos.slice();
                                dadosCarregados = { contextos: respCoord.contextos.slice(), variaveisGlobaisPreDefinidas: [], comandosInternos: [], repositorioObjetos: {}, variaveisPadrao: {}, algoritmosEsperaIteracao: {} };
                            }
                        }
                        const respPacs = (!dadosCarregados) ? await new Promise((resolve) => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (r) => resolve(chrome.runtime.lastError ? null : r));
                        }) : null;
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
                                    /* BUG-229: Contextos base ou desabilitados nao sobrescrevem o repositorio global de objetos/comandos ativos */
                                    const ehBaseOuDesab = Boolean(c.somenteBase || c.habilitado === false);
                                    if (!ehBaseOuDesab) {
                                        if (c.repositorioObjetos && typeof c.repositorioObjetos === 'object') Object.assign(mesclado.repositorioObjetos, c.repositorioObjetos);
                                        if (Array.isArray(c.comandosInternos)) mesclado.comandosInternos.push(...c.comandosInternos);
                                    }
                                });
                                const listaG = Array.isArray(pacObj.variaveisGlobaisPreDefinidas) ? pacObj.variaveisGlobaisPreDefinidas : (Array.isArray(pacObj.globais) ? pacObj.globais : []);
                                listaG.forEach((g) => {
                                    if (g && g.nome && !mesclado.variaveisGlobaisPreDefinidas.some((x) => x && x.nome === g.nome)) mesclado.variaveisGlobaisPreDefinidas.push(g);
                                });
                            };
                            respPacs.itens.filter((it) => it.tipo === 'json' && it.dados).forEach((it) => anexarPacote(it.dados));
                            if (ClsMd) {
                                const parser = new ClsMd();
                                if (!Array.isArray(this._errosParserAtivos)) this._errosParserAtivos = [];
                                const AudClsMd = (typeof self !== 'undefined' && self.JusGovMarcaAuditorParserProfundo) || (typeof window !== 'undefined' && window.JusGovMarcaAuditorParserProfundo) || null;
                                const audMd = AudClsMd ? new AudClsMd({ parserMd: parser }) : null;
                                const compsMdAud = [];
                                respPacs.itens.filter((it) => it.tipo === 'md' && it.texto).forEach((it) => {
                                    try {
                                        const comp = parser.compilarMarkdownParaDados(it.texto);
                                        anexarPacote(comp);
                                        compsMdAud.push({ arquivo: it.arquivo || 'pacote.md', comp });
                                        if (comp && comp.diagnosticoParser && Array.isArray(comp.diagnosticoParser.erros) && comp.diagnosticoParser.erros.length > 0) {
                                            comp.diagnosticoParser.erros.forEach((ep) => this._registrarQuebraParserExecucao(Object.assign({ arquivo: it.arquivo || 'pacote.md' }, ep)));
                                        }
                                    } catch (errMdLoad) {
                                        this._registrarQuebraParserExecucao({
                                            codigo: 'EXCECAO_CARGA_MD',
                                            arquivo: it.arquivo || 'pacote.md',
                                            linha: 1,
                                            mensagem: `Quebra crítica ao carregar "${it.arquivo || 'pacote.md'}": ${String((errMdLoad && errMdLoad.message) || errMdLoad)}`
                                        });
                                    }
                                });
                            }
                            /* FEAT-155 / ADR-183: Resolve heranca declarativa de contextos (- somenteBase: true -> - herda:) antes de auditar e expor ao motor */
                            if (mesclado.contextos.length > 0) {
                                const CtxClsH = (typeof self !== 'undefined' && self.JusGovAutomateContextos) || (typeof window !== 'undefined' && window.JusGovAutomateContextos) || null;
                                if (CtxClsH && typeof CtxClsH.resolverHerancaContextos === 'function') {
                                    CtxClsH.resolverHerancaContextos(mesclado.contextos);
                                    mesclado.contextos.forEach((cx) => {
                                        if (cx && !cx.somenteBase && cx.habilitado !== false && cx.repositorioObjetos) {
                                            Object.assign(mesclado.repositorioObjetos, cx.repositorioObjetos);
                                        }
                                    });
                                }
                            }
                            if (typeof ClsMd === 'function' && Array.isArray(mesclado.contextos)) {
                                const AudClsPos = (typeof self !== 'undefined' && self.JusGovMarcaAuditorParserProfundo) || (typeof window !== 'undefined' && window.JusGovMarcaAuditorParserProfundo) || null;
                                const audPos = AudClsPos ? new AudClsPos({ parserMd: new ClsMd() }) : null;
                                if (audPos) {
                                    mesclado.contextos.forEach((cx) => {
                                        /* BUG-229 / ADR-183: Nao audita contextos declarados como somenteBase ou desabilitados */
                                        if (!cx || cx.somenteBase || cx.habilitado === false) return;
                                        const repCx = audPos.auditarContextoCompleto(cx, { incluirRoundTrip: false });
                                        if (repCx && Array.isArray(repCx.erros) && repCx.erros.length > 0) {
                                            repCx.erros.forEach((ep) => this._registrarQuebraParserExecucao(Object.assign({ arquivo: cx.id || 'pacote.md' }, ep)));
                                        }
                                    });
                                }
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
                this.dadosAutomate = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(dadosCarregados);
                /* Frente 7: Verifica data de modificacao (data: DD/MM/AAAA HH:MM:SS) dos pacotes .md;
                 * se superior a ultima versao ativa, forca stop em tudo, cleanup de caches/overrides e reload */
                try {
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && Array.isArray(this.dadosAutomate.contextos)) {
                        const stDatas = await new Promise((resolve) => {
                            chrome.storage.local.get(['jusgovAutomateDatasPacotes'], (r) => resolve((r && r.jusgovAutomateDatasPacotes) || {}));
                        });
                        const novasDatas = Object.assign({}, stDatas);
                        let precisouResetarPorData = false;
                        const parseDtPac = (s) => {
                            const m = String(s || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
                            return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])).getTime() : 0;
                        };
                        for (const cPac of this.dadosAutomate.contextos) {
                            if (!cPac || !cPac.id || !cPac.dataModificacao) continue;
                            const tsNovo = parseDtPac(cPac.dataModificacao);
                            const tsAnt = parseDtPac(stDatas[cPac.id] || '');
                            if (tsNovo > 0 && tsAnt > 0 && tsNovo > tsAnt) {
                                precisouResetarPorData = true;
                            }
                            if (tsNovo > tsAnt) novasDatas[cPac.id] = cPac.dataModificacao;
                        }
                        /* Publica catalogo leve dos contextos para o monitor de automacoes ativas e 'dormindo' */
                        const catalogoMonitor = this.dadosAutomate.contextos
                            .filter((c) => c && c.id && c.id !== 'navegador_geral')
                            .map((c) => ({
                                id: c.id,
                                nome: c.nome || c.id,
                                habilitado: c.habilitado !== false,
                                escopoExecucao: c.escopoExecucao === 'apenas_principal' ? 'apenas_principal' : (c.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser'),
                                cicloMain: c.cicloMain === 'unica_vez' ? 'unica_vez' : 'loop_reativo',
                                modoPartida: c.modoPartida === 'auto_url' ? 'auto_url' : 'manual_guia',
                                urlsBase: Array.isArray(c.urlsBase) ? c.urlsBase : [],
                                dataModificacao: String(c.dataModificacao || '')
                            }));
                        chrome.storage.local.set({ jusgovAutomateCatalogoMonitor: catalogoMonitor }).catch?.(() => { });
                        if (precisouResetarPorData) {
                            try { this.pararMonitorAutomacao(); } catch (_) { }
                            try {
                                if (typeof this.enviarComandoBackground === 'function') {
                                    this.enviarComandoBackground('AUTOMATE_ENCERRAR_SESSAO', { escopo: 'todas' }).catch(() => { });
                                }
                            } catch (_) { }
                            await new Promise((resolve) => {
                                chrome.storage.local.set({
                                    jusgovAutomateDatasPacotes: novasDatas,
                                    jusgovAutomateComandosOverrides: {},
                                    jusgovAutomateMonitorSessao: null
                                }, resolve);
                            });
                        } else if (JSON.stringify(novasDatas) !== JSON.stringify(stDatas)) {
                            chrome.storage.local.set({ jusgovAutomateDatasPacotes: novasDatas }).catch?.(() => { });
                        }
                    }
                } catch (_) { }
                try {
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.get === 'function') {
                        const overridesBd = await new Promise((resolve) => {
                            chrome.storage.local.get(['jusgovAutomateObjetosUsuario', 'jusgovAutomateComandosUsuario', 'jusgovAutomateComandosOverrides', 'jusgovAutomateContextosUsuario', 'jusgovAutomateContextosOcultos', 'jusgovAutomateGlobaisUsuario', 'jusgovAutomateGlobaisOcultas', 'jusgovAutomateVariaveisUsuario'], (r) => resolve(r || {}));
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
                            if (!Array.isArray(this.dadosAutomate.variaveisGlobaisPreDefinidas)) this.dadosAutomate.variaveisGlobaisPreDefinidas = [];
                            overridesBd.jusgovAutomateGlobaisUsuario.forEach((gu) => {
                                if (!gu || !gu.nome) return;
                                const idxG = this.dadosAutomate.variaveisGlobaisPreDefinidas.findIndex((x) => x && String(x.nome || '').toLowerCase() === String(gu.nome).toLowerCase());
                                if (idxG >= 0) this.dadosAutomate.variaveisGlobaisPreDefinidas[idxG] = Object.assign({}, this.dadosAutomate.variaveisGlobaisPreDefinidas[idxG], gu);
                                else this.dadosAutomate.variaveisGlobaisPreDefinidas.push(gu);
                            });
                        }
                        if (Array.isArray(overridesBd.jusgovAutomateGlobaisOcultas) && overridesBd.jusgovAutomateGlobaisOcultas.length > 0) {
                            const ocG = new Set(overridesBd.jusgovAutomateGlobaisOcultas.map((x) => String(x || '').toLowerCase()));
                            if (Array.isArray(this.dadosAutomate.variaveisGlobaisPreDefinidas)) {
                                this.dadosAutomate.variaveisGlobaisPreDefinidas = this.dadosAutomate.variaveisGlobaisPreDefinidas.filter((g) => g && !ocG.has(String(g.nome || '').toLowerCase()));
                            }
                        }
                    }
                } catch (eMergeBd) { /* silencioso em headless/mock */ }
                if (this.contextosOverrides && Object.keys(this.contextosOverrides).length > 0 && typeof this.aplicarSobrescritasContextos === 'function') {
                    this.aplicarSobrescritasContextos(this.contextosOverrides);
                }
                const todosCtxsHidratar = []
                    .concat(Array.isArray(this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [])
                    .concat(Array.isArray(this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : []);
                if (todosCtxsHidratar.length > 0) {
                    if (!this.dadosAutomate.repositorioObjetos) this.dadosAutomate.repositorioObjetos = {};
                    if (!this.dadosAutomate.variaveisPadrao) this.dadosAutomate.variaveisPadrao = {};
                    todosCtxsHidratar.forEach((ctxItem) => {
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
            return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(this.dadosAutomate);
        }

        /**
         * Registra ou atualiza um objeto XPath/CSS/Composto no repositorio em memoria (API Pseudo-Editor).
         * @param {string} idObjeto
         * @param {Object} definicaoObjeto
         * @returns {boolean}
         */
        registrarObjetoUI(idObjeto, definicaoObjeto) {
            if (!idObjeto || !definicaoObjeto || typeof definicaoObjeto !== 'object') return false;
            if (!this.dadosAutomate.repositorioObjetos) {
                this.dadosAutomate.repositorioObjetos = {};
            }
            this.dadosAutomate.repositorioObjetos[idObjeto] = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(definicaoObjeto);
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
         * Inicia o monitoramento na aba inteira (incluindo iframe same-origin cross-origin via Background SW)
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

        /* Verifica condicao ou integridade: esta contexto pausado */
        estaContextoPausado(ctxId = '') {
            if (ctxId && this.execucoesPorContexto[ctxId]) {
                return Boolean(this.execucoesPorContexto[ctxId].pausado);
            }
            const ids = Object.keys(this.execucoesPorContexto || {});
            if (ids.length === 0) return Boolean(this._monitorLocalPausado);
            return ids.every((k) => this.execucoesPorContexto[k] && this.execucoesPorContexto[k].pausado);
        }

        /* Persistir Sessao Monitor Global mantendo consistencia do estado */
        _persistirSessaoMonitorGlobal() {
            if (typeof window === 'undefined' || window !== window.top || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            const ativoAlgum = this.possuiExecucaoAtiva();
            try {
                chrome.storage.local.set({
                    jusgovAutomateMonitorSessao: {
                        ativo: ativoAlgum,
                        modo: this.modoMonitor || 'Silente',
                        pausado: this.estaContextoPausado(),
                        contextosAtivos: ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(this.execucoesPorContexto || {}),
                        ultimoStatusGlobal: {
                            status: this._statusPrincipal || '',
                            substatus: this._substatus || '',
                            texto: this._statusBarraTexto || '',
                            detalhe: this._statusBarraDetalhe || ''
                        },
                        modoExecucao: String(this.modoMonitor || 'Silente'),
                        urlTopoAba: (typeof location !== 'undefined' && location.href) ? location.href : '',
                        tituloTopoAba: (typeof document !== 'undefined' && document.title) ? document.title : '',
                        variaveis: (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis() : {},
                        ts: Date.now()
                    }
                }).catch(() => { });
            } catch (_) { }
        }

        /* Sincronizar Aba Filha Automacao mantendo consistencia do estado */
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
                    /* ADR-075: Guias filhas exibem sempre a bolinha espelhando a guia Pai e apontando para o mesmo Painel Lateral */
                    this._ehAbaFilhaCriadaNaAutomacao = true;
                    if (!this._promovidaTitularGlobal) {
                        this._papelGuiaAutomate = 'filha';
                        this.fechadaNaAba = false;
                        this.minimizado = true;
                        this.consoleExpandido = false;
                    }
                    const stG = (sess && sess.ultimoStatusGlobal) || {};
                    if (stG.status || stG.substatus || stG.texto) {
                        this._statusPrincipal = stG.status || stG.texto || 'Ativo';
                        this._substatus = stG.substatus || 'Pronto ✓';
                        this._statusBarraTexto = (this._statusPrincipal && this._substatus)
                            ? `${this._statusPrincipal} · ${this._substatus}`
                            : (stG.texto || 'Ativo ✓');
                        this._statusBarraDetalhe = stG.detalhe || '';
                    } else if (!this._statusBarraTexto) {
                        const titFilha = String(document.title || '').trim();
                        this._statusPrincipal = titFilha ? titFilha.slice(0, 32) : 'Página Filha';
                        this._substatus = 'Aberta pela Automação ✓';
                        this._statusBarraTexto = `${this._statusPrincipal} · ${this._substatus}`;
                    }
                } else {
                    this._ehAbaFilhaCriadaNaAutomacao = false;
                    this.fechadaNaAba = true;
                }
                if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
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

        /* Executa rotina operacional: tratar telemetria motor local */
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

        /* Executa rotina operacional: iniciar automacao contexto */
        iniciarAutomacaoContexto(contextoId = '', modo = 'Silente') {
            const ctxsUrl = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idAlvo = String(contextoId || (ctxsUrl[0] && ctxsUrl[0].id) || '');
            const ctxDef = ctxsUrl.find((c) => c && c.id === idAlvo) || null;
            if (this.motorFluxo && idAlvo) {
                this.motorFluxo.contextoAtivoId = idAlvo;
                this.motorFluxo.definirVariavel('_Modo_Execucao', String(modo || 'Silente'));
                if (ctxDef && ctxDef.constantesContexto && typeof ctxDef.constantesContexto === 'object' && typeof this.motorFluxo.definirConstante === 'function') {
                    Object.keys(ctxDef.constantesContexto).forEach((kc) => {
                        const itC = ctxDef.constantesContexto[kc];
                        if (kc && itC !== undefined) this.motorFluxo.definirConstante(kc, itC.valor !== undefined ? itC.valor : itC, true);
                    });
                }
                /* UX-110: Aplica parametros individuais deste contexto (motor, auto-cura e idioma) na execucao paralela */
                if (ctxDef) {
                    if (this.motorFluxo._ponteVmPje && typeof this.motorFluxo._ponteVmPje.definirPreferencias === 'function') {
                        this.motorFluxo._ponteVmPje.definirPreferencias({
                            modoMotorVm: ctxDef.modoMotorVm === 'declarativo' ? 'declarativo' : 'modo1_interpretado',
                            autoCuraAtiva: ctxDef.autoCuraAtiva !== false
                        });
                    }
                    if (this.motorFluxo.seletores && typeof this.motorFluxo.seletores.definirAutoCuraAtiva === 'function') {
                        this.motorFluxo.seletores.definirAutoCuraAtiva(ctxDef.autoCuraAtiva !== false);
                    }
                }
            }
            const existente = this.execucoesPorContexto[idAlvo];
            if (existente && existente.ativo) {
                const modoAnterior = String(existente.modo || 'Silente');
                const novoModo = String(modo || modoAnterior || 'Silente');
                existente.modo = novoModo;
                this.modoMonitor = novoModo;
                if (existente.pausado) existente.pausado = false;
                this._persistirSessaoMonitorGlobal();
                /* ADR-093 / BUG-171: Ao reconfigurar (⚙ / botão direito na bolinha) com automação já ativa, propaga variáveis e novo modo para iframes cross-origin! */
                if (typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                    const varsSnap = (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function')
                        ? this.motorFluxo.exportarEstadoVariaveis(idAlvo)
                        : {};
                    this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                        subAcao: 'AUTOMATE_ATUALIZAR_VARIAVEIS',
                        payload: { contextoId: idAlvo, modo: novoModo, modoAnterior, variaveis: varsSnap }
                    }).catch(() => { });
                }
                if (typeof this.atualizarStatusBarra === 'function') this.atualizarStatusBarra(`${existente.modo} ●`, `Configuração aplicada (${existente.modo})`);
                if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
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

        /* Executa rotina operacional: pausar ou retomar contexto */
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
            if (typeof this.atualizarStatusBarra === 'function') this.atualizarStatusBarra(tudoPausado ? '⏸ Pausado' : `${this.modoMonitor || 'Silente'} ●`, tudoPausado ? 'Execução temporariamente pausada' : 'Execução retomada');
            if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
            return { pausado: tudoPausado };
        }

        /**
         * Frente 2/7: Encerra a automacao imediatamente e remove a minitaskbar da tela sem residuos visuais.
         */
        _removerMinitaskbarImediato() {
            try {
                if (typeof document !== 'undefined') {
                    const idsBarra = ['jusgov-automate-barra-status', 'jusgov-pje-barra-controle', 'jusgov-minibarra-automate'];
                    idsBarra.forEach((id) => {
                        const el = document.getElementById(id);
                        if (el) el.remove();
                    });
                }
                if (typeof this.renderizarOuRemoverBarraControlePje === 'function') {
                    if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
                }
            } catch (_) { }
        }

        /**
         * Frente 7: Registra e isola instancias multicontexto:
         * - Escopo 'global': instancia unica no navegador (migra minibarra se guia-mae fechar e houver filha ativa);
         * - Escopo 'local': 1 instancia independente e numerada por guia-mae, rastreando suas guias filhas e isolando guias manuais.
         */
        registrarInstanciaMulticontexto(contextoId, escopo = 'local', guiaMaeId = 0) {
            if (!this._instanciasMulticontexto) this._instanciasMulticontexto = new Map();
            const ehGlobal = String(escopo || 'local').toLowerCase() === 'global';
            const chave = ehGlobal ? `global::${contextoId}` : `local::${contextoId}::${guiaMaeId || 'atual'}`;
            if (this._instanciasMulticontexto.has(chave)) {
                return this._instanciasMulticontexto.get(chave);
            }
            const numeroSeq = Array.from(this._instanciasMulticontexto.values()).filter((i) => i.contextoId === contextoId).length + 1;
            const inst = {
                chave, contextoId, escopo: ehGlobal ? 'global' : 'local',
                numeroInstancia: numeroSeq, guiaMaeId: Number(guiaMaeId || 0),
                guiasFilhas: new Set(), iniciadaEm: Date.now()
            };
            this._instanciasMulticontexto.set(chave, inst);
            return inst;
        }

        /**
         * Frente 7: Verifica se uma nova versao do pacote possui data de modificacao mais recente
         * e executa stop + cleanup + reload automatico da automacao.
         */
        verificarAtualizacaoPorDataModificacao(contextoId, novaDataStr, dataAtualStr) {
            const parseDt = (s) => {
                const m = String(s || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
                return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])).getTime() : 0;
            };
            if (parseDt(novaDataStr) > parseDt(dataAtualStr)) {
                try { this.pararAutomacaoContexto(contextoId, { limparEstado: true, motivo: 'atualizacao_data_recente' }); } catch (_) { }
                try { this._removerMinitaskbarImediato(); } catch (_) { }
                return { recarregar: true, novaData: novaDataStr };
            }
            return { recarregar: false };
        }

        /* Executa rotina operacional: parar automacao contexto */
        pararAutomacaoContexto(contextoId = '', opcoes = {}) {
            this._removerMinitaskbarImediato();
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
                if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
            }
        }

        /* Executa rotina operacional: iniciar monitor automacao */
        iniciarMonitorAutomacao(modo = 'Silente', contextoIdOpcional = '') {
            const ctxsUrl = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idCtx = String(contextoIdOpcional || (ctxsUrl[0] && ctxsUrl[0].id) || '');
            const ctxCfgEncontrado = ctxsUrl.find((c) => c && c.id === idCtx) || ctxsUrl[0] || {};
            if (this.motorFluxo && idCtx) {
                this.motorFluxo.contextoAtivoId = idCtx;
                this.motorFluxo.definirVariavel('_Modo_Execucao', String(modo || 'Silente'));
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
            /* ADR-061: Jamais minimizar a barra automaticamente em cliques/eventos; respeita somente escolha manual do usuário */
            if (this._minimizadoManual === true) this.minimizado = true;
            else if (this._minimizadoManual === false) this.minimizado = false;
            this.modoMonitor = String(modo || 'Silente');
            const payload = {
                contextoId: idCtx,
                urlTopoAba: (typeof location !== 'undefined' && location.href) ? location.href : '',
                tituloTopoAba: (typeof document !== 'undefined' && document.title) ? document.title : '',
                sempreAtivo: Boolean(ctxCfgEncontrado && ctxCfgEncontrado.sempreAtivo),
                variaveis: (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : {},
                modo: this.modoMonitor,
                pausado: false,
                modoExecucao: String(this.modoMonitor || 'Silente')
            };
            this._persistirSessaoMonitorGlobal();
            this._iniciarMonitorLocalPje(payload);
            const ctxCfgAtivo = ctxsUrl.find((c) => c && c.id === idCtx) || ctxsUrl[0] || {};
            const escopoAtivo = this._escopoForcadoSessao || ctxCfgAtivo.escopoExecucao || 'global_browser';
            const partidaAtiva = ctxCfgAtivo.modoPartida || 'manual_guia';
            const ehGuiaFilhaLocal = Boolean(
                !this._promovidaTitularGlobal && (
                    this._papelGuiaAutomate === 'filha' ||
                    this._ehAbaFilhaCriadaNaAutomacao ||
                    (ctxCfgAtivo && ctxCfgAtivo.ehSubtelaFilhaPassiva)
                )
            );
            if (typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                /* Guia filha da automacao jamais se registra como sessao mae nem como outra tarefa global */
                if (!ehGuiaFilhaLocal) {
                    this.enviarComandoBackground('AUTOMATE_ATIVAR_SESSAO', {
                        contextoId: idCtx || 'padrao',
                        escopoExecucao: escopoAtivo,
                        modoPartida: partidaAtiva,
                        modo: this.modoMonitor,
                        papelGuia: this._papelGuiaAutomate || 'mestre',
                        ehSubtelaFilhaPassiva: false
                    }).catch(() => { });
                    this.enviarComandoBackground('AUTOMATE_TAREFA_GLOBAL_REGISTRAR', {
                        contextoId: idCtx || 'padrao',
                        escopoExecucao: escopoAtivo,
                        modoPartida: partidaAtiva,
                        modo: this.modoMonitor,
                        papelGuia: this._papelGuiaAutomate || 'mestre',
                        ehAbaFilha: false,
                        ehSubtelaFilhaPassiva: false,
                        urlOrigem: (typeof location !== 'undefined') ? location.href : ''
                    }).catch(() => { });
                }
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_INICIAR_MONITOR',
                    payload
                }).catch(() => { });
            }
            if (typeof this._publicarSnapshotParaSidePanelGlobal === 'function') this._publicarSnapshotParaSidePanelGlobal();
            if (typeof this._publicarEstadoBolinhaPai === 'function') this._publicarEstadoBolinhaPai();
        }

        /* Executa rotina operacional: parar monitor automacao */
        pararMonitorAutomacao() {
            this._removerMinitaskbarImediato();
            if (this._sessaoDebugRemoto) {
                const sDbgRef = this._sessaoDebugRemoto;
                this._sessaoDebugRemoto = null;
                try { if (sDbgRef.abortCtrl) sDbgRef.abortCtrl.abort(); } catch (_) { }
                try { if (sDbgRef.motor && typeof sDbgRef.motor.abortar === 'function') sDbgRef.motor.abortar(); } catch (_) { }
                try {
                    if (typeof this.enviarComandoBackground === 'function') {
                        this.enviarComandoBackground('AUTOMATE_DEBUG_EVENTO', { evento: 'STOPPED', contextoId: this.contextoAtivoId || '' }).catch(() => { });
                    }
                } catch (_) { }
            }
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
            this._espelhoPaiBolinha = null;
            this._ehAbaFilhaCriadaNaAutomacao = false;
            if (this._papelGuiaAutomate === 'filha') this._papelGuiaAutomate = '';
            this._telemetriaSubframes = {};
            if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
            this._persistirSessaoMonitorGlobal();
            const ativoUrlStop = (typeof this.estaEfetivamenteAtivoNaUrl === 'function') ? this.estaEfetivamenteAtivoNaUrl() : Boolean(this.ativo && Array.isArray(this._contextosPainelOffscreenCache) && this._contextosPainelOffscreenCache.length > 0);
            const manterPrincipalDisp = Boolean(!this._ocultadaManualmenteNaAba && ativoUrlStop);
            this.fechadaNaAba = !manterPrincipalDisp;
            if (typeof this._publicarEstadoBolinhaPai === 'function') {
                try { this._publicarEstadoBolinhaPai(null, false); } catch (_) { }
            }
            try {
                const docRm = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
                if (docRm) {
                    ['jusgov-automate-mini-console', 'jusgov-automate-dialog-overlay'].forEach((idRm) => {
                        const elRm = docRm.getElementById(idRm);
                        if (elRm) {
                            try { if (typeof elRm.hidePopover === 'function') elRm.hidePopover(); } catch (_) { }
                            if (elRm.parentNode) elRm.parentNode.removeChild(elRm);
                        }
                    });
                }
            } catch (_) { }
            if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(true);
            if (estavaAtivo && typeof window !== 'undefined' && window === window.top && typeof this.enviarComandoBackground === 'function') {
                this.enviarComandoBackground('AUTOMATE_TAREFA_GLOBAL_PARAR', {}).catch(() => { });
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_PARAR_MONITOR',
                    payload: {}
                }).catch(() => { });
            }
        }

        /**
         * Verifica se o documento atual possui o painel de tarefas do PJe (direto ou via iframe same-origin same-origin).
         * @private
         */
        /**
         * ADR-020: Retorna o documento raiz da guia ou o primeiro iframe same-origin ativo,
         * 100% genérico para qualquer site ou sistema web (zero seletores hardcoded).
         * @private
         */
        _obterDocumentoPainelPje() {
            const doc = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            return (doc && typeof doc.querySelector === 'function') ? doc : null;
        }

        /* Executa rotina operacional: notificar status barra topo */
        _notificarStatusBarraTopo(texto, detalhe = '') {
            if (typeof window !== 'undefined' && window === window.top) {
                if (typeof this.atualizarStatusBarra === 'function') this.atualizarStatusBarra(texto, detalhe);
                return;
            }
            if (typeof this.enviarComandoBackground === 'function') {
                this.enviarComandoBackground('AUTOMATE_BROADCAST_ABA', {
                    subAcao: 'AUTOMATE_ATUALIZAR_STATUS_BARRA',
                    payload: { texto, detalhe }
                }).catch(() => { });
            }
        }

        /**
         * ADR-020: Orquestrador 100% genérico e orientado a eventos (ZERO setInterval, ZERO referências
         * específicas de site). Todos os gatilhos, objetos e rotinas são lidos exclusivamente dos .md.
         * @private
         */
        /* ADR-044: Verifica se uma subtela específica corresponde diretamente ao frame atual (sem herdar falsamente urlTopo) */
        _subtelaCorrespondeAoFrameAtual(ctx, subtelaId) {
            if (!subtelaId) return (typeof window === 'undefined' || window === window.top);
            const st = ctx && Array.isArray(ctx.subtelas) ? ctx.subtelas.find((s) => s && s.id === subtelaId) : null;
            if (!st) return (typeof window === 'undefined' || window === window.top);
            const urlAt = (typeof location !== 'undefined' && location.href) ? location.href : '';
            const titAt = (typeof document !== 'undefined' && document.title) ? document.title : '';
            const ehTop = (typeof window === 'undefined' || window === window.top);
            const tipoSt = String(st.tipo || st.tipoContainer || 'janela').toLowerCase();
            if (tipoSt === 'iframe' && ehTop) return false;
            if (tipoSt === 'janela' && !ehTop) return false;
            let camRel = urlAt;
            try { const uo = new URL(urlAt); camRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || ''); } catch (_) { }
            const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
            return typeof this._subtelaCorrespondePagina === 'function'
                ? this._subtelaCorrespondePagina(st, urlAt, camRel, titAt, true, bases)
                : true;
        }

        /* Executa rotina operacional: iniciar monitor local pje */
        async _iniciarMonitorLocalPje(opcoes = {}) {
            this._pararMonitorLocalPje();
            if (!this.motorFluxo) return;
            if (!this.dadosAutomate || !Array.isArray(this.dadosAutomate.contextos) || this.dadosAutomate.contextos.length === 0) {
                await this.carregarDadosDeclarativos().catch(() => { });
            }
            this.monitorAtivo = true;
            this._monitorLocalPausado = Boolean(opcoes && opcoes.pausado);
            this.modoMonitor = String((opcoes && opcoes.modo) || this.modoMonitor || 'Silente');
            if (opcoes && opcoes.urlTopoAba) {
                this._urlTopoAba = String(opcoes.urlTopoAba);
                if (this.motorFluxo) this.motorFluxo._urlTopoAba = this._urlTopoAba;
            }
            if (opcoes && opcoes.tituloTopoAba) this._tituloTopoAba = String(opcoes.tituloTopoAba);
            if (opcoes && opcoes.contextoId) {
                this._contextoForcadoAbaId = String(opcoes.contextoId);
                if (this.motorFluxo) this.motorFluxo.contextoAtivoId = this._contextoForcadoAbaId;
            }
            /* ADR-044: Sincroniza imediatamente variáveis de sessão (escolhas do diálogo inicial do contexto) recebidas da guia-mãe */
            if (opcoes && opcoes.variaveis && typeof opcoes.variaveis === 'object' && typeof this.motorFluxo.importarEstadoVariaveis === 'function') {
                this.motorFluxo.importarEstadoVariaveis(opcoes.variaveis, false);
            }

            const ctxsCompLocal = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const idCtxLocal = String((opcoes && opcoes.contextoId) || (ctxsCompLocal[0] && ctxsCompLocal[0].id) || '');
            const ctxLocalDef = ctxsCompLocal.find((c) => c && c.id === idCtxLocal) || ctxsCompLocal[0] || null;

            /* Inicia motor de eventos declarativos + observadores reativos por objeto (zero polling) */
            this._iniciarMotorEventosGenerico();

            /* ADR-044 / ADR-045: Evita race condition quando um evento de abertura no .md já disparou 'main' neste frame */
            const temEventoAberturaMain = Boolean(
                ctxLocalDef && Array.isArray(ctxLocalDef.eventos) && ctxLocalDef.eventos.some((ev) => {
                    if (!ev || ev.ativo === false || String(ev.tipoEvento || '').toLowerCase() !== 'abertura') return false;
                    const cmdsEv = Array.isArray(ev.comandos) ? ev.comandos : String(ev.comandos || '').split(/[|,]/);
                    const chamaMain = cmdsEv.some((c) => String(c || '').trim().toLowerCase() === 'main');
                    if (!chamaMain) return false;
                    const stEv = ev.subtelaId || (ev.alvoTipo !== 'objeto' ? ev.alvoId : '') || '';
                    return this._subtelaCorrespondeAoFrameAtual(ctxLocalDef, stEv);
                })
            );
            /* FEAT-167: Ciclo Continuo Reativo Zero-CPU do main() (impulso por eventos + freio adaptativo anti-spinning) */
            const rotinaMain = (typeof this.motorFluxo._buscarSubfluxoCustomizadoBd === 'function')
                ? this.motorFluxo._buscarSubfluxoCustomizadoBd('main', idCtxLocal)
                : null;
            const frameCompativelMain = rotinaMain && this._subtelaCorrespondeAoFrameAtual(ctxLocalDef, rotinaMain.subtelaId || '');
            const mainJaEmCurso = Boolean(this.motorFluxo._comandosEmCurso && (this.motorFluxo._comandosEmCurso.has('main') || this.motorFluxo._comandosEmCurso.has('Main')));
            if (rotinaMain && frameCompativelMain && !this._loopOrquestradorEmCurso && !mainJaEmCurso) {
                const modoCicloMain = (ctxLocalDef && ctxLocalDef.cicloMain === 'unica_vez') ? 'unica_vez' : 'loop_reativo';
                if (!temEventoAberturaMain || modoCicloMain === 'loop_reativo') {
                    this._iniciarCicloReativoMain(idCtxLocal, modoCicloMain);
                }
            }
        }

        /* FEAT-167: Orquestrador de Ciclo Continuo Reativo Zero-CPU do main() */
        _acordarCicloMain(motivo = 'evento') {
            if (!this._cicloMainAtivo) return;
            this._cicloMainSinalPendente = String(motivo || 'evento');
            if (typeof this._cicloMainResolverEspera === 'function') {
                const fnRes = this._cicloMainResolverEspera;
                this._cicloMainResolverEspera = null;
                if (this._cicloMainTimerEspera) {
                    clearTimeout(this._cicloMainTimerEspera);
                    this._cicloMainTimerEspera = null;
                }
                try { fnRes(this._cicloMainSinalPendente); } catch (_) { }
            }
        }

        /* Executa rotina operacional: parar ciclo reativo main */
        _pararCicloReativoMain() {
            this._cicloMainAtivo = false;
            this._loopOrquestradorEmCurso = false;
            this._cicloMainSinalPendente = '';
            if (this._cicloMainTimerEspera) {
                clearTimeout(this._cicloMainTimerEspera);
                this._cicloMainTimerEspera = null;
            }
            if (typeof this._cicloMainResolverEspera === 'function') {
                const fnRes = this._cicloMainResolverEspera;
                this._cicloMainResolverEspera = null;
                try { fnRes('parar'); } catch (_) { }
            }
        }

        /* Executa rotina operacional: iniciar ciclo reativo main */
        _iniciarCicloReativoMain(idCtxLocal = '', modoCicloMain = 'loop_reativo') {
            this._pararCicloReativoMain();
            if (!this.motorFluxo || typeof this.motorFluxo.executarSubfluxoPorNome !== 'function') return;
            this._cicloMainAtivo = true;
            this._loopOrquestradorEmCurso = true;
            const ehLoopContinuo = modoCicloMain !== 'unica_vez';
            const aguardarProximoImpulso = (freioMinMs) => new Promise((resolve) => {
                if (!this._cicloMainAtivo || !this.monitorAtivo) { resolve('parar'); return; }
                const esperarImpulsoReal = () => {
                    if (!this._cicloMainAtivo || !this.monitorAtivo) { resolve('parar'); return; }
                    if (this._cicloMainSinalPendente) {
                        const mot = this._cicloMainSinalPendente;
                        this._cicloMainSinalPendente = '';
                        resolve(mot);
                        return;
                    }
                    this._cicloMainResolverEspera = resolve;
                    const oculto = typeof document !== 'undefined' && document.visibilityState === 'hidden';
                    this._cicloMainTimerEspera = setTimeout(() => {
                        this._cicloMainTimerEspera = null;
                        this._cicloMainResolverEspera = null;
                        resolve('vigilia');
                    }, oculto ? 30000 : 8000);
                };
                if (freioMinMs > 0) {
                    this._cicloMainTimerEspera = setTimeout(() => {
                        this._cicloMainTimerEspera = null;
                        esperarImpulsoReal();
                    }, freioMinMs);
                } else {
                    esperarImpulsoReal();
                }
            });

            (async () => {
                let iteracoesRapidasSeguidas = 0;
                try {
                    while (this._cicloMainAtivo && this.monitorAtivo) {
                        if (this._monitorLocalPausado || this.estaContextoPausado()) {
                            await aguardarProximoImpulso(400);
                            continue;
                        }
                        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                            await aguardarProximoImpulso(1000);
                            continue;
                        }
                        const t0 = Date.now();
                        this._cicloMainSinalPendente = '';
                        try {
                            await this.motorFluxo.executarSubfluxoPorNome('main', idCtxLocal ? { __contextoForcado: idCtxLocal } : {});
                        } catch (_) { }
                        if (!ehLoopContinuo || !this._cicloMainAtivo || !this.monitorAtivo) break;

                        const duracaoMs = Date.now() - t0;
                        if (duracaoMs < 120) {
                            iteracoesRapidasSeguidas = Math.min(6, iteracoesRapidasSeguidas + 1);
                        } else {
                            iteracoesRapidasSeguidas = 0;
                        }
                        const freioMs = iteracoesRapidasSeguidas > 0
                            ? Math.min(5000, 250 * Math.pow(2, iteracoesRapidasSeguidas - 1))
                            : 120;
                        await aguardarProximoImpulso(freioMs);
                    }
                } finally {
                    this._cicloMainAtivo = false;
                    this._loopOrquestradorEmCurso = false;
                }
            })();
        }

        /* Executa rotina operacional: iniciar motor eventos generico */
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
                const ehTopEv = (typeof window === 'undefined' || window === window.top);
                const tipoStEv = String(st.tipo || st.tipoContainer || 'janela').toLowerCase();
                if (tipoStEv === 'iframe' && ehTopEv) return false;
                if (tipoStEv === 'janela' && !ehTopEv) return false;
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
                        const chDedup = this.motorFluxo.interpolarTexto(String(ev.executarUmaVezPor), Object.assign({ __contextoExecId: ctx.id, _Url_Atual: urlAt }, extraVars)).trim();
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
                /* ENG-00.1 / NAT-06: Fast-path C++ nativo via BaseModulo.elementoVisivelNativo (checkVisibility) */
                let visivel = true;
                try {
                    if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.elementoVisivelNativo === 'function') {
                        visivel = JusGovBaseModulo.elementoVisivelNativo(el);
                    } else if (typeof el.checkVisibility === 'function') {
                        visivel = el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
                    } else {
                        const winEl = (el.ownerDocument && el.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                        if (winEl && typeof winEl.getComputedStyle === 'function') {
                            const st = winEl.getComputedStyle(el);
                            if (st.display === 'none' || st.visibility === 'hidden') visivel = false;
                        }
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
                    this._acordarCicloMain('mutacao_dom');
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
                if (ev.type === 'click' || ev.type === 'change' || ev.type === 'submit' || ev.type === 'keydown') this._acordarCicloMain(ev.type);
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
                        if (nomeWinEv === 'focus' || nomeWinEv === 'visibilitychange' || nomeWinEv === 'hashchange' || nomeWinEv === 'popstate') this._acordarCicloMain(nomeWinEv);
                        dispararEventosDeclarativos((ev, ctx) => ev.alvoTipo !== 'objeto' && ev.tipoEvento === tipoEvJan && (!ev.subtelaId || subtelaAtivaNoUrl(ctx, ev.subtelaId, urlAt, this._ultimoTituloEvento)), urlAt, { _Janela_Evento: nomeWinEv });
                    };
                    try {
                        alvoObj.addEventListener(nomeWinEv, fnW);
                        this._limpadoresEventosGen.push(() => { try { alvoObj.removeEventListener(nomeWinEv, fnW); } catch (_) { } });
                    } catch (_) { }
                };
                regWinEv('beforeunload', 'pre_fechamento', window);
                regWinEv('pagehide', 'fechamento', window);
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
            /* ADR-020: Polling de 650ms eliminado - transições 100% dirigidas por MutationObserver, eventos de navegação e observadores por objeto */
        }

        /* Executa rotina operacional: parar motor eventos generico */
        _pararMotorEventosGenerico() {
            if (this._timerEventosGen) { clearInterval(this._timerEventosGen); this._timerEventosGen = null; }
            if (this.motorFluxo && this.motorFluxo.observadorObjetos) { try { this.motorFluxo.observadorObjetos.limparTudo(); } catch (_) { } }
            if (Array.isArray(this._limpadoresEventosGen)) {
                this._limpadoresEventosGen.forEach((fn) => { try { fn(); } catch (_) { } });
                this._limpadoresEventosGen = [];
            }
        }

        /* Executa rotina operacional: parar monitor local pje */
        _pararMonitorLocalPje() {
            this._pararCicloReativoMain();
            this._pararMotorEventosGenerico();
            this.monitorAtivo = false;
            this._processandoNovoProc = false;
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
            this._idFrameLocal = 'fr_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)));
        }

        /* Rotina auxiliar: gerar seletor gravacao dom */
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

        /* Executa rotina operacional: iniciar gravador acoes pagina */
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
            /* ADR-020: Polling de 800ms do gravador substituído por MutationObserver sob demanda */
            if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.documentElement) {
                this._obsGravadorFrames = new MutationObserver(() => anexar(document));
                try { this._obsGravadorFrames.observe(document.documentElement, { childList: true, subtree: true }); } catch (_) { }
            }
            this._atualizarBadgeGravador(0);
            return true;
        }

        /* Atualizar Badge Gravador mantendo consistencia do estado */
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
                /* AUD-24: Injecao obrigatoria na raiz HTML */
                (document.documentElement || document.body).appendChild(b);
            }
            b.textContent = `🔴 Gravando ações (${Number(qtd) || 0}) - Clique aqui p/ parar`;
        }

        /* Executa rotina operacional: parar gravador acoes pagina */
        pararGravadorAcoesPagina() {
            this._gravadorAtivo = false;
            if (this._timerGravadorFrames) { clearInterval(this._timerGravadorFrames); this._timerGravadorFrames = null; }
            if (this._obsGravadorFrames) { try { this._obsGravadorFrames.disconnect(); } catch (_) { } this._obsGravadorFrames = null; }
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
                /* AUD-16: Destroi listeners/timers de SincronizacaoWeb ao desmontar aba orfa apos reload */
                const liberarRecursosPagina = () => {
                    try { if (inst.motorFluxo && inst.motorFluxo.sincronizacao && typeof inst.motorFluxo.sincronizacao.destruir === 'function') inst.motorFluxo.sincronizacao.destruir(); } catch (_) { }
                    try { if (inst._observadorReativoLocal && typeof inst._observadorReativoLocal.parar === 'function') inst._observadorReativoLocal.parar(); } catch (_) { }
                    try { if (window.JusGovInstanciaUiInjector && typeof window.JusGovInstanciaUiInjector.destruir === 'function') window.JusGovInstanciaUiInjector.destruir(); } catch (_) { }
                    try { if (typeof inst._limparOuvintesBarra === 'function') inst._limparOuvintesBarra(); } catch (_) { }
                };
                liberarRecursosPagina();
                inst.fechadaNaAba = true;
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
                window.addEventListener('focus', desmontarSeContextoInvalido, { passive: true, signal: controladorVidaAutomate.signal });
                window.addEventListener('pagehide', () => { if (!desmontarSeContextoInvalido()) { try { inst.abortarExecucao(); } catch (_) { } try { if (inst._observadorReativoLocal && typeof inst._observadorReativoLocal.parar === 'function') inst._observadorReativoLocal.parar(); } catch (_) { } try { if (window.JusGovInstanciaUiInjector && typeof window.JusGovInstanciaUiInjector.destruir === 'function') window.JusGovInstanciaUiInjector.destruir(); } catch (_) { } } }, { passive: true, signal: controladorVidaAutomate.signal });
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
                            const loc = await chrome.storage.local.get(['jusgovConfigSyncPendente', 'jusgovAutomateContextosCustom', 'jusgovAutomatePrefsPadrao']);
                            inst._usarApenasSidePanel = false;
                            if (window === window.top && !inst._ouvinteLogGlobalSpReg) {
                                inst._ouvinteLogGlobalSpReg = true;
                                window.addEventListener('jusgov:automate-log', () => {
                                    if (inst._sidePanelGlobalAberto && typeof inst._agendarAtualizacaoMiniConsole === 'function') {
                                        inst._agendarAtualizacaoMiniConsole();
                                    }
                                });
                                try {
                                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_SIDEPANEL_CONSULTAR_PRESENCA' }, (rP) => {
                                        if (chrome.runtime && chrome.runtime.lastError) return;
                                        if (rP && rP.aberto) {
                                            inst._sidePanelGlobalAberto = true;
                                            if (typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') inst._publicarSnapshotParaSidePanelGlobal();
                                        }
                                    });
                                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_SOLICITAR_ESPELHO_PAI' }, (rEspInit) => {
                                        if (chrome.runtime && chrome.runtime.lastError) return;
                                        if (rEspInit && rEspInit.ok && rEspInit.ehFilha && rEspInit.estadoPai && (rEspInit.estadoPai.executando === true || rEspInit.estadoPai.pausado === true)) {
                                            inst._espelhoPaiBolinha = rEspInit.estadoPai;
                                            inst._ehAbaFilhaCriadaNaAutomacao = true;
                                            inst._papelGuiaAutomate = 'filha';
                                            if (rEspInit.estadoPai.tabPaiId) inst._tabMestreId = Number(rEspInit.estadoPai.tabPaiId);
                                            inst.fechadaNaAba = false;
                                            inst.minimizado = true;
                                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                        }
                                    });
                                } catch (_) { }
                                if (chrome.storage && chrome.storage.onChanged) {
                                    chrome.storage.onChanged.addListener((ch, area) => {
                                        if (area === 'local' && ch && ch.jusgovAutomatePrefsPadrao && ch.jusgovAutomatePrefsPadrao.newValue) {
                                            inst._usarApenasSidePanel = false;
                                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                        }
                                    });
                                }
                            }
                            if (loc && loc.jusgovConfigSyncPendente && typeof loc.jusgovConfigSyncPendente === 'object') {
                                Object.assign(cfg, loc.jusgovConfigSyncPendente);
                            }
                            if (loc && loc.jusgovAutomateContextosCustom && typeof loc.jusgovAutomateContextosCustom === 'object' && typeof inst.aplicarSobrescritasContextos === 'function') {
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
                                    const ctxsLocalBoot = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                    const ctxsComp = ctxsLocalBoot.length > 0 ? ctxsLocalBoot : (Array.isArray(inst._contextosPainelOffscreenCache) ? inst._contextosPainelOffscreenCache : []);
                                    if (ctxsComp.length > 0 && !inst._ocultadaManualmenteNaAba) {
                                        inst.fechadaNaAba = false;
                                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                    }
                                    for (let ci = 0; ci < ctxsComp.length; ci++) {
                                        const cComp = ctxsComp[ci];
                                        const rAut = await inst.enviarComandoBackground('AUTOMATE_CONSULTAR_AUTORIZACAO_GUIA', {
                                            contextoId: cComp.id,
                                            escopoExecucao: cComp.escopoExecucao || 'guia_mestre',
                                            modoPartida: cComp.modoPartida || 'auto_url',
                                            ehSubtelaFilhaPassiva: Boolean(cComp.ehSubtelaFilhaPassiva)
                                        }).catch(() => null);
                                        if (rAut && rAut.autorizada) {
                                            const ehFilhaAut = Boolean(!inst._promovidaTitularGlobal && (rAut.papel === 'filha' || cComp.ehSubtelaFilhaPassiva));
                                            inst._papelGuiaAutomate = ehFilhaAut ? 'filha' : (rAut.papel || 'mestre');
                                            inst._tabMestreId = rAut.tabMestreId || 0;
                                            inst._profundidadeFilha = ehFilhaAut ? Math.max(1, Number(rAut.profundidade || 1)) : 0;
                                            if (ehFilhaAut) {
                                                /* ADR-075: Guia filha não inicia motor de mãe, mas exibe a bolinha espelhando 1:1 a guia Pai! */
                                                inst._ehAbaFilhaCriadaNaAutomacao = true;
                                                inst.fechadaNaAba = false;
                                                inst.minimizado = true;
                                                inst.consoleExpandido = false;
                                                inst.enviarComandoBackground('AUTOMATE_SOLICITAR_ESPELHO_PAI', { contextoId: cComp.id }).then((rEsp) => {
                                                    if (rEsp && rEsp.ok && rEsp.ehFilha && rEsp.estadoPai && (rEsp.estadoPai.executando === true || rEsp.estadoPai.pausado === true)) {
                                                        inst._espelhoPaiBolinha = rEsp.estadoPai;
                                                        if (rEsp.estadoPai.tabPaiId) inst._tabMestreId = Number(rEsp.estadoPai.tabPaiId);
                                                    } else {
                                                        inst._espelhoPaiBolinha = null;
                                                        inst._ehAbaFilhaCriadaNaAutomacao = false;
                                                        if (!cComp.ehSubtelaFilhaPassiva) inst._papelGuiaAutomate = '';
                                                    }
                                                    if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                                }).catch(() => { if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true); });
                                                continue;
                                            }
                                            if (!inst.execucoesPorContexto[cComp.id] || !inst.execucoesPorContexto[cComp.id].ativo) {
                                                const modoAuto = (rAut.sessao && rAut.sessao.modo) || 'Silente';
                                                inst.iniciarAutomacaoContexto(cComp.id, modoAuto);
                                                if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                            }
                                        }
                                    }
                                } catch (_) { }
                            })();
                        }
                        /* ADR-044: Auto-hidratação genérica de subframes cross-origin recém-navegados durante sessão ativa */
                        if (cfg.automatePjeAtivo && typeof window !== 'undefined' && window !== window.top && chrome.storage && chrome.storage.local) {
                            (async () => {
                                try {
                                    const stSub = await chrome.storage.local.get(['jusgovAutomateMonitorSessao']);
                                    const sessSub = stSub && stSub.jusgovAutomateMonitorSessao;
                                    if (!sessSub || !sessSub.ativo || sessSub.pausado || (Date.now() - Number(sessSub.ts || 0) >= 12 * 3600000)) return;
                                    await inst.carregarDadosDeclarativos().catch(() => { });
                                    if (sessSub.urlTopoAba) inst._urlTopoAba = String(sessSub.urlTopoAba);
                                    if (sessSub.tituloTopoAba) inst._tituloTopoAba = String(sessSub.tituloTopoAba);
                                    const ctxsSub = typeof inst.listarContextosCompativeisComUrl === 'function' ? inst.listarContextosCompativeisComUrl() : [];
                                    const ativosMap = (sessSub.contextosAtivos && typeof sessSub.contextosAtivos === 'object') ? sessSub.contextosAtivos : {};
                                    const ctxHit = ctxsSub.find((c) => c && ativosMap[c.id] && ativosMap[c.id].ativo && !ativosMap[c.id].pausado) || null;
                                    if (ctxHit && !inst.monitorAtivo) {
                                        await inst._iniciarMonitorLocalPje({
                                            contextoId: ctxHit.id,
                                            modo: (ativosMap[ctxHit.id] && ativosMap[ctxHit.id].modo) || sessSub.modo || 'Silente',
                                            pausado: false,
                                            urlTopoAba: sessSub.urlTopoAba || '',
                                            tituloTopoAba: sessSub.tituloTopoAba || '',
                                            variaveis: sessSub.variaveis || {}
                                        });
                                    }
                                } catch (_) { }
                            })();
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

            /* ARQ-93: Guarda idempotente contra registro duplicado de ouvintes em reinjecao retroativa ou paginas multi-iframe */
            const jaRegAutomate = (typeof window !== 'undefined' && window.__JUSGOV_AUTOMATE_LISTENERS_REGISTRADOS__ === true);
            if (typeof window !== 'undefined' && !jaRegAutomate) window.__JUSGOV_AUTOMATE_LISTENERS_REGISTRADOS__ = true;

            if (!jaRegAutomate && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync' && changes.automatePjeAtivo !== undefined) {
                        inst.definirAtivo(Boolean(changes.automatePjeAtivo.newValue), { restaurarBarra: false });
                    } else if (area === 'local' && changes.jusgovAutomateMonitorSessao && window === window.top) {
                        inst._sincronizarAbaFilhaAutomacao(changes.jusgovAutomateMonitorSessao.newValue || null);
                    } else if (area === 'local' && (changes.jusgovAutomateObjetosUsuario || changes.jusgovAutomateComandosUsuario || changes.jusgovAutomateComandosOverrides || changes.jusgovAutomateContextosUsuario || changes.jusgovAutomateGlobaisUsuario || changes.jusgovAutomateVariaveisUsuario)) {
                        inst.carregarDadosDeclarativos().then(() => { if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true); }).catch(() => { });
                    } else if (area === 'local' && (changes.jusgovConfigSyncPendente || changes.perfilAtivoId || changes.jusgovAutomateContextosCustom)) {
                        sincronizarAtivacaoStorage();
                    }
                });
            }

            if (typeof window !== 'undefined' && !window.__JUSGOV_CTRL_F12_STUDIO_LISTENER__) {
                window.__JUSGOV_CTRL_F12_STUDIO_LISTENER__ = true;
                window.addEventListener('keydown', (ev) => {
                    /* R3-04: Ignora repeticao de tecla e remove o ultimo keyCode obsoleto do projeto */
                    if (!ev || ev.repeat) return;
                    const ehF12 = ev.key === 'F12' || ev.code === 'F12';
                    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ehF12) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                        const ctxAt = typeof inst.obterContextoAtivoParaUrl === 'function' ? inst.obterContextoAtivoParaUrl() : null;
                        const ctxId = (ctxAt && ctxAt.id) ? ctxAt.id : '';
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_ABRIR_STUDIO', contextoId: ctxId }, () => {
                                if (chrome.runtime) void chrome.runtime.lastError;
                            });
                        }
                    }
                }, true);
            }
            if (!jaRegAutomate && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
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
                    /* ADR-060 / ARQ-92 / Parte 1.5 (ROOT-28): Depurador Remoto Ao Vivo na Aba Ativa (somente rota canônica AUTOMATE_DEBUG_RUN_AST) */
                    const acaoDbg = msg.acao || msg.type || '';
                    if (acaoDbg === 'AUTOMATE_DEBUG_RUN_AST' && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            try {
                                if (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor) {
                                    try { inst._sessaoDebugRemoto.motor.abortar(); } catch (_) { }
                                }
                                await inst.carregarDadosDeclarativos().catch(() => { });
                                const InterpCls = (typeof self !== 'undefined' && self.JusGovMarcaInterpretadorAst) || (typeof window !== 'undefined' && window.JusGovMarcaInterpretadorAst) || null;
                                const IrCls = (typeof self !== 'undefined' && self.JusGovMarcaIrAstNormalizada) || (typeof window !== 'undefined' && window.JusGovMarcaIrAstNormalizada) || null;
                                const ParCls = (typeof self !== 'undefined' && self.JusGovMarcaParser) || (typeof window !== 'undefined' && window.JusGovMarcaParser) || null;
                                const NormCls = (typeof self !== 'undefined' && self.JusGovMarcaNormalizadorSintaxe) || (typeof window !== 'undefined' && window.JusGovMarcaNormalizadorSintaxe) || null;
                                if (typeof InterpCls !== 'function') return { ok: false, erro: 'Interpretador AST indisponível nesta aba.' };

                                let unidadeAlvo = msg.unidadeIrAst || msg.ast || null;
                                let codigoOrigem = String(msg.codigoFonte || '');
                                let nomeRotinaDebug = String(msg.rotinaId || '');
                                if (!inst.motorFluxo && typeof inst._inicializarSubmodulos === 'function') {
                                    inst._inicializarSubmodulos();
                                }
                                /* ADR-066: Carrega rotinas completas do contexto (inclusive principal) e serializa mesmo antes do 1º Play */
                                if (!unidadeAlvo && !codigoOrigem && inst.dadosAutomate) {
                                    const ctxsComp = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                    const todosDecl = (typeof inst.listarTodosContextosDeclarados === 'function') ? inst.listarTodosContextosDeclarados() : (Array.isArray(inst.dadosAutomate.contextos) ? inst.dadosAutomate.contextos : []);
                                    const idCtxAlvo = msg.contextoId || (ctxsComp[0] && ctxsComp[0].id) || '';
                                    const ctxFull = todosDecl.find((c) => c && c.id === idCtxAlvo) || todosDecl[0] || null;
                                    const cmdsR = []
                                        .concat(ctxFull && Array.isArray(ctxFull.comandosInternos) ? ctxFull.comandosInternos : [])
                                        .concat(Array.isArray(inst.dadosAutomate.comandosInternos) ? inst.dadosAutomate.comandosInternos.filter((cm) => cm && (!cm.contextoId || cm.contextoId === idCtxAlvo)) : []);
                                    let cmdHit = null;
                                    if (msg.rotinaId && msg.rotinaId !== '__principal__') {
                                        cmdHit = cmdsR.find((c) => c && (c.id === msg.rotinaId || c.nome === msg.rotinaId));
                                    }
                                    if (!cmdHit) {
                                        cmdHit = cmdsR.find((c) => c && c.tipoRotina === 'primaria') || cmdsR[0] || null;
                                    }
                                    /* Play do Debug obedece a opcao de parametros iniciais (Perguntar vs Silente) */
                                    if (!msg.pularDialogo && msg.rotinaId !== '__codigo__' && ctxFull) {
                                        const pInitDbg = (ctxFull.parametrosInicializacao && typeof ctxFull.parametrosInicializacao === 'object') ? ctxFull.parametrosInicializacao : {};
                                        const modoPadraoDbg = String(pInitDbg.modoPadrao || 'Perguntar').toLowerCase();
                                        const temTelaDbg = Boolean(pInitDbg.dialogoInicialId || (ctxFull.telasDialogo && Object.keys(ctxFull.telasDialogo).length > 0) || ctxFull.temTelaConfiguracao);
                                        if (modoPadraoDbg === 'perguntar' && temTelaDbg && typeof inst.abrirDialogoConfiguracao === 'function') {
                                            const resCfgDbg = await inst.abrirDialogoConfiguracao(ctxFull.id || idCtxAlvo);
                                            if (resCfgDbg && (resCfgDbg.cancelado || resCfgDbg.ButtonPressed === 'Cancel')) {
                                                return { ok: false, cancelado: true, erro: 'Configuração inicial cancelada.' };
                                            }
                                        }
                                    }
                                    if (inst.motorFluxo && typeof inst.motorFluxo.marcarBaselinePosConfiguracao === 'function') {
                                        inst.motorFluxo.marcarBaselinePosConfiguracao();
                                    }
                                    const ClsPMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : null;
                                    const parserMd = (inst.motorFluxo && inst.motorFluxo._parserMd) || (ClsPMd ? new ClsPMd() : null);
                                    if (cmdHit) {
                                        nomeRotinaDebug = cmdHit.id || cmdHit.nome || 'rotina';
                                        if (typeof cmdHit.codigoFonteMarca === 'string' && cmdHit.codigoFonteMarca.trim()) codigoOrigem = cmdHit.codigoFonteMarca;
                                        else if (parserMd && typeof parserMd.serializarPassosParaMarca === 'function') codigoOrigem = parserMd.serializarPassosParaMarca(cmdHit.passos || [], 0, cmdHit).join('\n');
                                    }
                                }
                                /* ADR-080 (1a): Código JS moderno com Parser JS Local ESTree + Adaptador ESTree (classes, import/export, destructuring, rest/spread, templates) */
                                const ParJsEstreeCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaParserJsEstree === 'function') ? self.JusGovMarcaParserJsEstree : null;
                                const AdaptEstreeCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaAdaptadorEstree === 'function') ? self.JusGovMarcaAdaptadorEstree : null;
                                const ehDialetoJs = String(msg.dialeto || '').toLowerCase() === 'js' || String(msg.dialeto || '').toLowerCase() === 'javascript';
                                if (!unidadeAlvo && codigoOrigem && ehDialetoJs && ParJsEstreeCls && AdaptEstreeCls && typeof IrCls === 'function') {
                                    try {
                                        const astEstree = ParJsEstreeCls.parse(codigoOrigem, { sourceType: 'module' });
                                        const astCanon = AdaptEstreeCls.normalizar(astEstree);
                                        unidadeAlvo = new IrCls().construirUnidadeNormalizada(astCanon, { arquivo: msg.arquivo || 'debug_rapido.js', otimizar: false });
                                    } catch (eJsParse) {
                                        return { ok: false, erro: `JS ESTree: ${(eJsParse && eJsParse.message) || eJsParse}` };
                                    }
                                }
                                const ParPasCls = (typeof self !== 'undefined' && typeof self.JusGovMarcaParserPascal === 'function') ? self.JusGovMarcaParserPascal : null;
                                const ehDialetoPas = String(msg.dialeto || '').toLowerCase() === 'pascal' || String(msg.dialeto || '').toLowerCase() === 'pas';
                                if (!unidadeAlvo && codigoOrigem && ehDialetoPas && ParPasCls && AdaptEstreeCls && typeof IrCls === 'function') {
                                    try {
                                        const astPas = ParPasCls.parse(codigoOrigem);
                                        const astCanonPas = AdaptEstreeCls.normalizar(astPas);
                                        unidadeAlvo = new IrCls().construirUnidadeNormalizada(astCanonPas, { arquivo: msg.arquivo || 'debug_rapido.pas', otimizar: false });
                                    } catch (ePasParse) {
                                        return { ok: false, erro: `Pascal: ${(ePasParse && ePasParse.message) || ePasParse}` };
                                    }
                                }
                                if (!unidadeAlvo && codigoOrigem && typeof ParCls === 'function' && typeof IrCls === 'function') {
                                    let codExec = codigoOrigem;
                                    const dialLow = String(msg.dialeto || 'marca').trim().toLowerCase();
                                    /* ADR-234: Para Marca, ParCls.analisarCodigo() já aplica desugarMarcaPascal preservando linhas 1-para-1 (breakpoints exatos no SidePanel) */
                                    if (NormCls && dialLow && dialLow !== 'marca' && dialLow !== 'jg') {
                                        codExec = NormCls.normalizarLinhasParaCompilador(codExec.split(/\r?\n/), dialLow).linhas.join('\n');
                                    }
                                    const pr = new ParCls().analisarCodigo(codExec, { arquivo: msg.arquivo || 'debug_ao_vivo.marca' });
                                    if (pr && pr.erros && pr.erros.length > 0) return { ok: false, erro: `Erro de sintaxe (L${pr.erros[0].linha || 1}): ${pr.erros[0].mensagem}` };
                                    if (pr && pr.ast) {
                                        unidadeAlvo = new IrCls().construirUnidadeNormalizada(pr.ast, { arquivo: msg.arquivo || 'debug_ao_vivo.marca' });
                                    }
                                }
                                if (!unidadeAlvo) {
                                    const semParserMd = typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd !== 'function';
                                    const motivoAusencia = semParserMd
                                        ? 'Parser Markdown (JusGovAutomateParserMd) indisponível nesta aba - recarregue a extensão.'
                                        : (!codigoOrigem
                                            ? 'Nenhum contexto ou rotina disponível nesta guia. Selecione "✎ Código Rápido" e escreva um comando para depurar.'
                                            : 'Falha ao construir Unidade AST/IR para a rotina selecionada.');
                                    return { ok: false, erro: motivoAusencia };
                                }

                                const ponteAtiva = (inst.motorFluxo && inst.motorFluxo._ponteVmPje) || null;
                                if (ponteAtiva && typeof ponteAtiva.definirContextoAtivo === 'function') {
                                    const ctxsCompD = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                    const todosDeclD = (typeof inst.listarTodosContextosDeclarados === 'function') ? inst.listarTodosContextosDeclarados() : [];
                                    const idCtxD = msg.contextoId || (ctxsCompD[0] && ctxsCompD[0].id) || '';
                                    const ctxDbgAtivo = todosDeclD.find((c) => c && c.id === idCtxD) || todosDeclD[0] || null;
                                    if (ctxDbgAtivo) {
                                        const varsDbg = inst.motorFluxo ? inst.motorFluxo.variaveis : null;
                                        ponteAtiva.definirContextoAtivo(ctxDbgAtivo, { lerVariavel: (k) => (varsDbg ? varsDbg[k] : undefined), definirVariavel: (k, v) => { if (varsDbg) varsDbg[k] = v; } });
                                    }
                                }
                                const ehDbg = Boolean(msg.debugMode);
                                const modoFinal = String(msg.modoExecucao === 'declarativo' && !ehDbg ? 'declarativo' : 'modo1_interpretado');
                                /* ADR-082: Garante Content Bus persistente conectado via ChromePortBridge('studio-content:0') */
                                if (!inst._contentBus && typeof self !== 'undefined' && typeof self.JusGovStudioMessageBus === 'function') {
                                    inst._contentBus = new self.JusGovStudioMessageBus();
                                    if (typeof self.JusGovChromePortBridge === 'function') {
                                        inst._contentPortBridge = new self.JusGovChromePortBridge('studio-content:0');
                                        inst._contentBus.attachBridge(inst._contentPortBridge);
                                    }
                                    if (typeof self.JusGovDiagnosticService === 'function') {
                                        inst._diagnosticService = new self.JusGovDiagnosticService(inst._contentBus);
                                    }
                                }
                                /* DBG-09: Encerra e limpa qualquer sessao de depuracao anterior antes de iniciar nova (evita vazamento e eventos concorrentes) */
                                if (inst._sessaoDebugRemoto) {
                                    try { if (inst._sessaoDebugRemoto.motor && typeof inst._sessaoDebugRemoto.motor.abortar === 'function') inst._sessaoDebugRemoto.motor.abortar(); } catch (_) { }
                                    try { if (inst._sessaoDebugRemoto.abortCtrl && typeof inst._sessaoDebugRemoto.abortCtrl.abort === 'function') inst._sessaoDebugRemoto.abortCtrl.abort(); } catch (_) { }
                                    inst._sessaoDebugRemoto = null;
                                }
                                const delayPassoDbg = Math.max(0, Math.min(15000, Number(msg.passoDelayMs !== undefined ? msg.passoDelayMs : 1000) || 0));
                                const motorDbg = new InterpCls({ ponteWit: ponteAtiva, modoExecucao: modoFinal, debugMode: ehDbg, passoDelayMs: delayPassoDbg, modoVelocidadeDebug: msg.modoVelocidadeDebug === 'objeto' ? 'objeto' : 'todos', bus: inst._contentBus || null });
                                if (Array.isArray(msg.breakpoints)) msg.breakpoints.forEach((lnBp) => motorDbg.definirBreakpoint(Number(lnBp)));
                                const abortCtrl = typeof AbortController === 'function' ? new AbortController() : null;
                                inst._sessaoDebugRemoto = { motor: motorDbg, abortCtrl, iniciadoEm: Date.now() };

                                const cacheSubrotinasAst = new Map();
                                const resolverSubrotinaDebug = async (nomeFnAlvo) => {
                                    const nmL = String(nomeFnAlvo || '').trim().toLowerCase();
                                    if (!nmL || !inst.dadosAutomate) return null;
                                    if (cacheSubrotinasAst.has(nmL)) return cacheSubrotinasAst.get(nmL);
                                    const ctxsCompS = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                    const todosDeclS = (typeof inst.listarTodosContextosDeclarados === 'function') ? inst.listarTodosContextosDeclarados() : (Array.isArray(inst.dadosAutomate.contextos) ? inst.dadosAutomate.contextos : []);
                                    const idCtxS = msg.contextoId || (ctxsCompS[0] && ctxsCompS[0].id) || '';
                                    const ctxFullS = todosDeclS.find((c) => c && c.id === idCtxS) || todosDeclS[0] || null;
                                    const cmdsS = []
                                        .concat(ctxFullS && Array.isArray(ctxFullS.comandosInternos) ? ctxFullS.comandosInternos : [])
                                        .concat(Array.isArray(inst.dadosAutomate.comandosInternos) ? inst.dadosAutomate.comandosInternos.filter((cm) => cm && (!cm.contextoId || cm.contextoId === idCtxS)) : []);
                                    const cmdSub = cmdsS.find((c) => c && (String(c.id || '').toLowerCase() === nmL || String(c.nome || '').toLowerCase() === nmL));
                                    if (!cmdSub) { cacheSubrotinasAst.set(nmL, null); return null; }
                                    const ClsPMdS = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : null;
                                    const parserMdS = (inst.motorFluxo && inst.motorFluxo._parserMd) || (ClsPMdS ? new ClsPMdS() : null);
                                    if (typeof IrCls !== 'function') return null;
                                    let codSub = (typeof cmdSub.codigoFonteMarca === 'string' && cmdSub.codigoFonteMarca.trim()) ? cmdSub.codigoFonteMarca : '';
                                    if (!codSub && parserMdS && typeof parserMdS.serializarPassosParaMarca === 'function') codSub = parserMdS.serializarPassosParaMarca(cmdSub.passos || [], 0, cmdSub).join('\n');
                                    let astSub = (cmdSub.ast && typeof cmdSub.ast === 'object') ? cmdSub.ast : null;
                                    if (!astSub) {
                                        if (!codSub || typeof ParCls !== 'function') { cacheSubrotinasAst.set(nmL, null); return null; }
                                        const prSub = new ParCls().analisarCodigo(codSub, { arquivo: (cmdSub.id || nomeFnAlvo) + '.marca' });
                                        if (!prSub || (prSub.erros && prSub.erros.length > 0)) { cacheSubrotinasAst.set(nmL, null); return null; }
                                        astSub = prSub.ast;
                                    }
                                    const uniSub = new IrCls().construirUnidadeNormalizada(astSub, { arquivo: (cmdSub.id || nomeFnAlvo) + '.marca' });
                                    const spec = {
                                        nome: cmdSub.id || nomeFnAlvo,
                                        codigoFonte: codSub,
                                        unidadeIrAst: uniSub,
                                        parametrosEntrada: cmdSub.parametrosEntrada || '',
                                        variaveisLocais: Array.isArray(cmdSub.variaveisLocais) ? cmdSub.variaveisLocais : []
                                    };
                                    cacheSubrotinasAst.set(nmL, spec);
                                    return spec;
                                };

                                motorDbg.executarUnidade(unidadeAlvo, {
                                    contextoId: msg.contextoId || 'debug_ao_vivo',
                                    nomeRotinaRaiz: nomeRotinaDebug || 'main',
                                    modoExecucao: modoFinal,
                                    debugMode: ehDbg,
                                    iniciarPausado: ehDbg,
                                    execucaoContinua: msg.execucaoContinua !== false,
                                    passoDelayMs: delayPassoDbg,
                                    modoVelocidadeDebug: msg.modoVelocidadeDebug === 'objeto' ? 'objeto' : 'todos',
                                    notificarUiDebug: true,
                                    bus: inst._contentBus || null,
                                    codigoFonte: codigoOrigem,
                                    resolverSubrotina: resolverSubrotinaDebug,
                                    onStatus: (txtSt) => { if (typeof inst.atualizarStatusBarra === 'function') inst.atualizarStatusBarra('🐞 Debug', txtSt); },
                                    variaveisContexto: (() => {
                                        const baseV = Object.assign({}, (inst.motorFluxo && inst.motorFluxo.variaveis) || {}, msg.variaveisIniciais || {});
                                        const outCtx = {};
                                        Object.keys(baseV).forEach((k) => { if (!k.startsWith('__') && !/^g_/i.test(k)) outCtx[k] = baseV[k]; });
                                        return outCtx;
                                    })(),
                                    constantes: (() => {
                                        const outC = {};
                                        const ctxsAt = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                        const ctxAt0 = ctxsAt.find((c) => c && c.id === msg.contextoId) || ctxsAt[0] || null;
                                        const mapC = (ctxAt0 && ctxAt0.constantesContexto && typeof ctxAt0.constantesContexto === 'object') ? ctxAt0.constantesContexto : {};
                                        Object.keys(mapC).forEach((kc) => { if (kc && mapC[kc]) outC[kc] = mapC[kc].valor !== undefined ? mapC[kc].valor : mapC[kc]; });
                                        return outC;
                                    })(),
                                    /* AUD-34 / FEAT-156 + FEAT-155: Propaga Variaveis Funcao do contexto e Variaveis Locais da rotina raiz ao Depurador AST */
                                    variaveisFuncao: (() => {
                                        const ctxsAt = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                        const ctxAt0 = ctxsAt.find((c) => c && c.id === msg.contextoId) || ctxsAt[0] || null;
                                        return []
                                            .concat(ctxAt0 && Array.isArray(ctxAt0.variaveisFuncao) ? ctxAt0.variaveisFuncao : [])
                                            .concat(inst.dadosAutomate && Array.isArray(inst.dadosAutomate.variaveisFuncao) ? inst.dadosAutomate.variaveisFuncao : []);
                                    })(),
                                    variaveisLocais: (() => {
                                        const ctxsAt = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                        const ctxAt0 = ctxsAt.find((c) => c && c.id === msg.contextoId) || ctxsAt[0] || null;
                                        const cmdsAt = [].concat(ctxAt0 && Array.isArray(ctxAt0.comandosInternos) ? ctxAt0.comandosInternos : [])
                                            .concat(inst.dadosAutomate && Array.isArray(inst.dadosAutomate.comandosInternos) ? inst.dadosAutomate.comandosInternos : []);
                                        const nmRaizLow = String(nomeRotinaDebug || '').trim().toLowerCase();
                                        const cmdRaiz = nmRaizLow ? cmdsAt.find((c) => c && (String(c.id || '').toLowerCase() === nmRaizLow || String(c.nome || '').toLowerCase() === nmRaizLow)) : null;
                                        return (cmdRaiz && Array.isArray(cmdRaiz.variaveisLocais)) ? cmdRaiz.variaveisLocais : [];
                                    })(),
                                    variaveisGlobais: (() => {
                                        const outG = {};
                                        const baseV = (inst.motorFluxo && inst.motorFluxo.variaveis) || {};
                                        Object.keys(baseV).forEach((k) => { if (/^g_/i.test(k)) outG[k] = baseV[k]; });
                                        const preG = (inst.dadosAutomate && Array.isArray(inst.dadosAutomate.variaveisGlobaisPreDefinidas)) ? inst.dadosAutomate.variaveisGlobaisPreDefinidas : [];
                                        preG.forEach((g) => { if (g && g.nome && !Object.prototype.hasOwnProperty.call(outG, g.nome)) outG[g.nome] = g.valorPadrao !== undefined ? g.valorPadrao : ''; });
                                        return outG;
                                    })(),
                                    signal: abortCtrl ? abortCtrl.signal : null
                                }).catch(() => { }).finally(() => {
                                    if (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor === motorDbg) {
                                        inst._sessaoDebugRemoto = null;
                                    }
                                });
                                return { ok: true, iniciado: true, debugMode: ehDbg, modoExecucao: modoFinal, rotinaId: nomeRotinaDebug, codigoFonte: codigoOrigem };
                            } catch (eDbg) {
                                return { ok: false, erro: String((eDbg && eDbg.message) || eDbg) };
                            }
                        })().then((r) => { if (typeof sendResponse === 'function') sendResponse(r); });
                        return true;
                    }
                    if ((acaoDbg === 'DEBUG_STEP_NEXT' || acaoDbg === 'AUTOMATE_DEBUG_STEP_INTO' || acaoDbg === 'DEBUG_STEP_INTO') && window === window.top) {
                        const okS = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.avancarEntrando());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okS });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_NEXT_CALL' || acaoDbg === 'DEBUG_NEXT_CALL') && window === window.top) {
                        const okNc = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && typeof inst._sessaoDebugRemoto.motor.irParaProximoCall === 'function' && inst._sessaoDebugRemoto.motor.irParaProximoCall());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okNc });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_SET_VELOCIDADE_MODO' || acaoDbg === 'DEBUG_SET_VELOCIDADE_MODO') && window === window.top) {
                        const sDv = inst._sessaoDebugRemoto;
                        const mdV = (sDv && sDv.motor && typeof sDv.motor.definirModoVelocidadeDebug === 'function')
                            ? sDv.motor.definirModoVelocidadeDebug(msg.modoVelocidadeDebug)
                            : (msg.modoVelocidadeDebug === 'objeto' ? 'objeto' : 'todos');
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, modoVelocidadeDebug: mdV });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_STEP_OVER' || acaoDbg === 'DEBUG_STEP_OVER') && window === window.top) {
                        const okO = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.avancarLinhaInteira());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okO });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_STEP_OUT' || acaoDbg === 'DEBUG_STEP_OUT') && window === window.top) {
                        const okOut = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.sairDaFuncao());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okOut });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_STEP_BACK' || acaoDbg === 'DEBUG_STEP_BACK') && window === window.top) {
                        const okB = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.voltarUmPasso());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okB });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_REPEAT_STEP' || acaoDbg === 'DEBUG_REPEAT_STEP') && window === window.top) {
                        const okRep = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.repetirInstrucao());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okRep });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_PAUSE' || acaoDbg === 'DEBUG_PAUSE') && window === window.top) {
                        const okP = Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.pausar());
                        if (typeof sendResponse === 'function') sendResponse({ ok: okP });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_RESUME' || acaoDbg === 'DEBUG_RESUME') && window === window.top) {
                        const sD = inst._sessaoDebugRemoto;
                        if (sD && sD.motor) { sD.motor._modoDepuracao = false; sD.motor.retomar(); }
                        if (typeof sendResponse === 'function') sendResponse({ ok: Boolean(sD && sD.motor) });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_EVALUATE' || acaoDbg === 'DEBUG_EVALUATE') && window === window.top) {
                        const sD = inst._sessaoDebugRemoto;
                        if (!sD || !sD.motor || typeof sD.motor.avaliarExpressaoNoFrame !== 'function') {
                            if (typeof sendResponse === 'function') sendResponse({ ok: false, erro: 'Inicie o Debug (🐞 Início ou ▶ Play) para avaliar expressões no frame.' });
                            return false;
                        }
                        sD.motor.avaliarExpressaoNoFrame(String(msg.expr || ''), Number(msg.frameId || 0))
                            .then((rEv) => { if (typeof sendResponse === 'function') sendResponse(rEv); })
                            .catch((eEv) => { if (typeof sendResponse === 'function') sendResponse({ ok: false, erro: String((eEv && eEv.message) || eEv) }); });
                        return true;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_SET_DELAY' || acaoDbg === 'DEBUG_SET_DELAY') && window === window.top) {
                        const sD = inst._sessaoDebugRemoto;
                        const msNorm = (sD && sD.motor && typeof sD.motor.definirDelayPasso === 'function')
                            ? sD.motor.definirDelayPasso(msg.passoDelayMs)
                            : Math.max(0, Math.min(15000, Number(msg.passoDelayMs || 1000) || 0));
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, passoDelayMs: msNorm });
                        return false;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_SET_BREAKPOINTS' || acaoDbg === 'DEBUG_SET_BREAKPOINTS') && window === window.top) {
                        const sD = inst._sessaoDebugRemoto;
                        const bpsAt = (sD && sD.motor && typeof sD.motor.definirBreakpoints === 'function')
                            ? sD.motor.definirBreakpoints(Array.isArray(msg.breakpoints) ? msg.breakpoints : [])
                            : [];
                        if (typeof sendResponse === 'function') sendResponse({ ok: Boolean(sD && sD.motor), breakpoints: bpsAt });
                        return false;
                    }
                    if (acaoDbg === 'AUTOMATE_DEBUG_OBTER_CODIGO_ROTINA' && window === window.top) {
                        (async () => {
                            try {
                                if (!inst.dadosAutomate || !Array.isArray(inst.dadosAutomate.contextos) || inst.dadosAutomate.contextos.length === 0) {
                                    await inst.carregarDadosDeclarativos().catch(() => { });
                                }
                                const ctxsComp = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                const todosDecl = (typeof inst.listarTodosContextosDeclarados === 'function') ? inst.listarTodosContextosDeclarados() : [];
                                const idCtxAlvo = msg.contextoId || (ctxsComp[0] && ctxsComp[0].id) || '';
                                const ctxFull = todosDecl.find((c) => c && c.id === idCtxAlvo) || null;
                                if (!ctxFull) return { ok: false, codigoFonte: '', rotinaId: '' };
                                const cmdsR = []
                                    .concat(Array.isArray(ctxFull.comandosInternos) ? ctxFull.comandosInternos : [])
                                    .concat(Array.isArray(inst.dadosAutomate && inst.dadosAutomate.comandosInternos) ? inst.dadosAutomate.comandosInternos.filter((cm) => cm && (!cm.contextoId || cm.contextoId === idCtxAlvo)) : []);
                                let cmdHit = null;
                                if (msg.rotinaId && msg.rotinaId !== '__principal__') {
                                    cmdHit = cmdsR.find((c) => c && (c.id === msg.rotinaId || c.nome === msg.rotinaId));
                                }
                                if (!cmdHit) cmdHit = cmdsR.find((c) => c && c.tipoRotina === 'primaria') || cmdsR[0] || null;
                                const ClsPMd = (typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function') ? self.JusGovAutomateParserMd : null;
                                const parserMd = (inst.motorFluxo && inst.motorFluxo._parserMd) || (ClsPMd ? new ClsPMd() : null);
                                if (cmdHit) {
                                    const codFonteSp = (typeof cmdHit.codigoFonteMarca === 'string' && cmdHit.codigoFonteMarca.trim()) ? cmdHit.codigoFonteMarca : ((parserMd && typeof parserMd.serializarPassosParaMarca === 'function') ? parserMd.serializarPassosParaMarca(cmdHit.passos || [], 0, cmdHit).join('\n') : '');
                                    return { ok: true, rotinaId: cmdHit.id || cmdHit.nome || '', rotinaNome: cmdHit.nomePad || cmdHit.nome || cmdHit.id || '', codigoFonte: codFonteSp };
                                }
                                return { ok: false, codigoFonte: '', rotinaId: '' };
                            } catch (_) { return { ok: false, codigoFonte: '', rotinaId: '' }; }
                        })().then((r) => { if (typeof sendResponse === 'function') sendResponse(r); });
                        return true;
                    }
                    if ((acaoDbg === 'AUTOMATE_DEBUG_STOP' || acaoDbg === 'DEBUG_STOP') && window === window.top) {
                        const sD = inst._sessaoDebugRemoto;
                        if (sD) {
                            try { if (sD.abortCtrl) sD.abortCtrl.abort(); } catch (_) { }
                            try { if (sD.motor) sD.motor.abortar(); } catch (_) { }
                            inst._sessaoDebugRemoto = null;
                        }
                        if (msg.encerrarMonitorTambem || !inst.possuiExecucaoAtiva()) {
                            if (typeof inst.pararMonitorAutomacao === 'function') inst.pararMonitorAutomacao();
                            inst.abortarExecucao();
                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        }
                        if (typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') inst._publicarSnapshotParaSidePanelGlobal();
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, executandoAlgum: inst.possuiExecucaoAtiva() });
                        return false;
                    }
                    /* ADR-061 / ADR-068: Handlers genéricos do Painel Lateral (reaproveita snapshot canônico do mini-console + presença Zero-CPU) */
                    if (msg.acao === 'AUTOMATE_SIDEPANEL_PRESENCA_ALTERADA' && window === window.top) {
                        inst._sidePanelGlobalAberto = Boolean(msg.ativo);
                        if (inst._sidePanelGlobalAberto && typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') {
                            inst.carregarDadosDeclarativos().catch(() => { }).finally(() => {
                                if (typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') inst._publicarSnapshotParaSidePanelGlobal();
                            });
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, ativo: inst._sidePanelGlobalAberto });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_LIMPAR_LOGS_MONITOR' && window === window.top) {
                        if (inst.motorFluxo && Array.isArray(inst.motorFluxo.historicoLogs)) inst.motorFluxo.historicoLogs.length = 0;
                        if (Array.isArray(inst._logsSubframes)) inst._logsSubframes.length = 0;
                        if (typeof inst._agendarAtualizacaoMiniConsole === 'function') inst._agendarAtualizacaoMiniConsole();
                        if (inst._sidePanelGlobalAberto && typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') {
                            inst._publicarSnapshotParaSidePanelGlobal();
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL' && window === window.top) {
                        inst._sidePanelGlobalAberto = true;
                        (async () => {
                            if (!inst.dadosAutomate || !Array.isArray(inst.dadosAutomate.contextos) || inst.dadosAutomate.contextos.length === 0) {
                                await inst.carregarDadosDeclarativos().catch(() => { });
                            }
                            const snap = (typeof inst.extrairSnapshotPainelMonitor === 'function')
                                ? inst.extrairSnapshotPainelMonitor()
                                : { ok: false };
                            if (snap && snap.ok && typeof inst._atualizarGuiasFilhasAssincrono === 'function') {
                                inst._atualizarGuiasFilhasAssincrono(snap, null, true);
                            }
                            return snap;
                        })().then((r) => { if (typeof sendResponse === 'function') sendResponse(r); });
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PAUSAR_OU_RETOMAR_CONTEXTO' && window === window.top) {
                        if (typeof inst.pausarOuRetomarContexto === 'function') inst.pausarOuRetomarContexto(msg.contextoId || '');
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_PARAR_CONTEXTO' && window === window.top) {
                        if (typeof inst.pararContexto === 'function' && msg.contextoId) inst.pararContexto(msg.contextoId);
                        else if (typeof inst.abortarExecucao === 'function') inst.abortarExecucao();
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ABRIR_DIALOGO_CFG' && window === window.top) {
                        if (!inst.motorFluxo && typeof inst.enviarComandoBackground === 'function') {
                            inst.enviarComandoBackground('AUTOMATE_ABRIR_DIALOGO_CFG', { contextoId: msg.contextoId || '', url: (typeof location !== 'undefined' && location.href) || '' })
                                .then((r) => sendResponse(r || { ok: false }))
                                .catch((e) => sendResponse({ ok: false, erro: String(e) }));
                            return true;
                        }
                        if (typeof inst.abrirDialogoConfiguracao === 'function') inst.abrirDialogoConfiguracao();
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ESPELHAR_BOLINHA_FILHA' && window === window.top) {
                        const paiAtivoMsg = Boolean(msg.estadoPai && typeof msg.estadoPai === 'object' && (msg.estadoPai.executando === true || msg.estadoPai.pausado === true));
                        if (paiAtivoMsg && msg.limpar !== true) {
                            inst._espelhoPaiBolinha = msg.estadoPai;
                            inst._ehAbaFilhaCriadaNaAutomacao = true;
                            if (!inst._promovidaTitularGlobal) inst._papelGuiaAutomate = 'filha';
                            if (msg.estadoPai.tabPaiId) inst._tabMestreId = Number(msg.estadoPai.tabPaiId);
                            inst.fechadaNaAba = false;
                            inst.minimizado = true;
                            inst.consoleExpandido = false;
                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        } else {
                            inst._espelhoPaiBolinha = null;
                            inst._ehAbaFilhaCriadaNaAutomacao = false;
                            if (inst._papelGuiaAutomate === 'filha') inst._papelGuiaAutomate = '';
                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ABRIR_CONSOLE' && window === window.top) {
                        /* ADR-075: Mini-console em página removido; abre o Painel Lateral mirado na guia Pai */
                        const ctxsCon = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                        const espC = inst._espelhoPaiBolinha || null;
                        if (typeof inst.enviarComandoBackground === 'function') {
                            inst.enviarComandoBackground('AUTOMATE_ABRIR_SIDEPANEL', {
                                modoInicial: 'dividir',
                                contextoId: (espC && espC.contextoId) || (ctxsCon[0] && ctxsCon[0].id) || '',
                                tabPaiId: (espC && espC.tabPaiId) || inst._tabMestreId || 0,
                                ativarFamiliaCompleta: true
                            }).catch(() => { });
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, sidePanel: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ALTERNAR_BARRA' && window === window.top) {
                        /* UX-104: Bolinha de execução não pode mais ser ocultada manualmente */
                        inst._ocultadaManualmenteNaAba = false;
                        inst._usarApenasSidePanel = false;
                        inst.fechadaNaAba = false;
                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        const emExecAgora = Boolean(inst.monitorAtivo || (inst._estadoOffscreenCache && inst._estadoOffscreenCache.executando) || (inst.motorFluxo && inst.motorFluxo.emExecucao));
                        const ativoUrlAlt = (typeof inst.estaEfetivamenteAtivoNaUrl === 'function') ? inst.estaEfetivamenteAtivoNaUrl() : Boolean(inst.ativo && Array.isArray(inst._contextosPainelOffscreenCache) && inst._contextosPainelOffscreenCache.length > 0);
                        const visivelAgora = Boolean((ativoUrlAlt || emExecAgora) && !inst.fechadaNaAba);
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
                    if (msg.acao === 'AUTOMATE_DESTACAR_ELEMENTO_AO_VIVO' && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            await inst.carregarDadosDeclarativos().catch(() => { });
                            const defObj = msg.definicaoObjeto && typeof msg.definicaoObjeto === 'object' ? msg.definicaoObjeto : null;
                            const urlAt = (typeof location !== 'undefined' && location.href) || '';
                            const titAt = (inst.seletores && inst.seletores.obterTituloPagina()) || String(document.title || '');
                            if (!defObj || !inst.seletores) return { ok: true, url: urlAt, titulo: titAt, encontrado: false, qtd: 0 };
                            const varsTesteObj = (msg.variaveisTeste && typeof msg.variaveisTeste === 'object') ? msg.variaveisTeste : {};
                            const els = inst.seletores.localizarTodosElementos(defObj, varsTesteObj);
                            const qtd = Array.isArray(els) ? els.length : 0;
                            if (qtd === 0) return { ok: true, url: urlAt, titulo: titAt, encontrado: false, qtd: 0 };
                            const rotulo = String(msg.rotulo || (msg.objetoId ? ('@_' + String(msg.objetoId).replace(/^@_?/, '')) : 'Elemento'));
                            const duracaoMs = Math.max(800, Math.min(15000, Number(msg.duracaoMs) || 4000));
                            const acoesHal = (typeof self !== 'undefined' && self.JusGovInstanciaBrowserHalAcoes) || (typeof window !== 'undefined' && window.JusGovInstanciaBrowserHalAcoes) || null;
                            if (acoesHal && typeof acoesHal.destacarElementos === 'function') {
                                const rDest = acoesHal.destacarElementos(els, { rotulo, duracaoMs });
                                return { ok: Boolean(rDest && rDest.ok), url: urlAt, titulo: titAt, encontrado: true, qtd };
                            }
                            try {
                                if (els[0] && typeof els[0].scrollIntoView === 'function') els[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
                                els.slice(0, 30).forEach((no) => {
                                    const pO = no.style.outline, pS = no.style.boxShadow;
                                    no.style.outline = '3px solid #f59e0b';
                                    no.style.boxShadow = '0 0 0 4px rgba(250,204,21,0.75)';
                                    setTimeout(() => { try { no.style.outline = pO; no.style.boxShadow = pS; } catch (_) { } }, duracaoMs);
                                });
                            } catch (_) { }
                            return { ok: true, url: urlAt, titulo: titAt, encontrado: true, qtd };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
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
                            /* FEAT-158: Aceita variaveis manuais informadas no Studio para testar seletores condicionais */
                            const varsTesteObj = (msg.variaveisTeste && typeof msg.variaveisTeste === 'object') ? msg.variaveisTeste : {};
                            const els = inst.seletores.localizarTodosElementos(defObj, varsTesteObj);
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
                                            const vP = inst.seletores.obterDetalheElemento(defObj, nomeP, varsTesteObj);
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
                                    const elsUnit = inst.seletores.localizarTodosElementos(defUnit, varsTesteObj);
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
                    /* Helper Dual-Plane: avalia vinculos DOM com definicoes do Studio (sem motorFluxo na pagina) */
                    const avaliarVinculosDomAoVivo = (selMotor, vinculosDom, mapaDefsObjetos, variaveisBase) => {
                        const variaveis = {};
                        const errosVariaveis = {};
                        if (!selMotor || !Array.isArray(vinculosDom) || vinculosDom.length === 0) return { variaveis, errosVariaveis };
                        const varsObj = (variaveisBase && typeof variaveisBase === 'object') ? variaveisBase : {};
                        for (let i = 0; i < vinculosDom.length; i++) {
                            const b = vinculosDom[i];
                            if (!b || b.desabilitado || !b.variavel) continue;
                            const idObjLimpo = String(b.objeto || '').replace(/^@_?/, '').trim();
                            const prop = String(b.propriedade || 'Text').trim();
                            const propLow = prop.toLowerCase();
                            let valor = undefined;
                            try {
                                if (idObjLimpo === '__page__' || propLow === 'pagetitle') {
                                    valor = selMotor.obterTituloPagina();
                                } else {
                                    const defObj = (mapaDefsObjetos && mapaDefsObjetos[idObjLimpo]) ? mapaDefsObjetos[idObjLimpo] : null;
                                    if (mapaDefsObjetos && !defObj) continue;
                                    const alvo = defObj || idObjLimpo;
                                    const els = selMotor.localizarTodosElementos(alvo, varsObj);
                                    if (propLow === 'exists' || propLow === 'existe') valor = String(els.length > 0);
                                    else if (propLow === 'count' || propLow === 'quantidade') valor = String(els.length);
                                    else if (els.length === 0) {
                                        if (String(b.aoFalhar || '').toLowerCase() === 'erro') errosVariaveis[b.variavel] = 'Objeto não encontrado';
                                        continue;
                                    } else {
                                        const idxBruto = parseInt(String(b.indice || '1'), 10);
                                        const idxNum = Number.isNaN(idxBruto) || idxBruto === 0 ? 1 : idxBruto;
                                        const pos = idxNum < 0 ? (els.length + idxNum) : (idxNum - 1);
                                        if (pos < 0 || pos >= els.length) continue;
                                        if (pos === 0) valor = selMotor.obterDetalheElemento(alvo, prop, varsObj);
                                        else {
                                            const el = els[pos];
                                            if (propLow === 'own text' || propLow === 'owntext') valor = selMotor.extrairTextoElemento(el, true);
                                            else if (propLow === 'title') valor = selMotor.extrairTitleElemento(el);
                                            else if (propLow === 'text' || propLow === 'innertext' || propLow === 'textcontent') valor = selMotor.extrairTextoElemento(el, false);
                                            else if (propLow === 'number' || propLow === 'numero') valor = selMotor.extrairNumeroDeTexto(selMotor.extrairTextoElemento(el, false) || String(el.value || ''));
                                            else if (propLow === 'value') valor = el.value !== undefined ? String(el.value) : String(el.getAttribute('value') || '');
                                            else if (['checked', 'disabled', 'selected', 'readonly', 'hidden'].includes(propLow)) {
                                                const pr = propLow === 'readonly' ? 'readOnly' : propLow;
                                                valor = (pr in el) ? String(Boolean(el[pr])) : String(Boolean(el.hasAttribute(propLow)));
                                            } else {
                                                const vA = el.getAttribute ? el.getAttribute(prop) : null;
                                                valor = vA !== null && vA !== undefined ? String(vA) : (el[prop] !== undefined ? String(el[prop]) : '');
                                            }
                                        }
                                    }
                                }
                            } catch (eV) { errosVariaveis[b.variavel] = String((eV && eV.message) || eV); continue; }
                            if (valor !== null && valor !== undefined) {
                                let sVal = String(valor);
                                const rxStr = String(b.regex || '').trim();
                                if (rxStr && rxStr !== '-') {
                                    try { const m = sVal.match(new RegExp(rxStr, 'i')); sVal = m ? (m[1] !== undefined ? m[1] : m[0]) : ''; }
                                    catch (eRx) { errosVariaveis[b.variavel] = 'Regex inválida: ' + String((eRx && eRx.message) || eRx); continue; }
                                }
                                const transf = String(b.transformacoes || '').trim();
                                if (transf) {
                                    transf.split('|').forEach((et) => {
                                        const t = et.trim().toLowerCase();
                                        if (t === 'trim') sVal = sVal.trim();
                                        else if (t === 'compactar') sVal = sVal.replace(/\s+/g, ' ').trim();
                                        else if (t === 'upper' || t === 'maiusculas') sVal = sVal.toUpperCase();
                                        else if (t === 'lower' || t === 'minusculas') sVal = sVal.toLowerCase();
                                        else if (t === 'numeros') sVal = sVal.replace(/\D+/g, '');
                                    });
                                }
                                variaveis[b.variavel] = sVal;
                            }
                        }
                        return { variaveis, errosVariaveis };
                    };
                    /* UX-115 / ADR-179: Teste Online de Passo/Linha direto do Editor do Studio (objetos, variaveis, condicao e diagnostico completo) */
                    if (msg.acao === 'AUTOMATE_TESTAR_PASSO_ONLINE' && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            const tIni = Date.now();
                            await inst.carregarDadosDeclarativos().catch(() => { });
                            const ctxIdAlvo = String(msg.contextoId || '').trim();
                            const passoAlvo = (msg.passo && typeof msg.passo === 'object') ? msg.passo : {};
                            const objetosRef = Array.isArray(msg.objetosRef) ? msg.objetosRef : [];
                            const varsRef = Array.isArray(msg.varsRef) ? msg.varsRef : [];
                            const defsObjMsg = (msg.definicoesObjetos && typeof msg.definicoesObjetos === 'object') ? msg.definicoesObjetos : null;
                            const vincsMsg = Array.isArray(msg.vinculosDom) ? msg.vinculosDom : null;
                            const varsBaseMsg = (msg.variaveisBase && typeof msg.variaveisBase === 'object') ? msg.variaveisBase : {};
                            const urlAt = (typeof location !== 'undefined' && location.href) || '';
                            const titAt = (inst.seletores && typeof inst.seletores.obterTituloPagina === 'function' ? inst.seletores.obterTituloPagina() : '') || String((typeof document !== 'undefined' && document.title) || '');

                            if (inst.motorFluxo && ctxIdAlvo) {
                                const ctxAnt = inst.motorFluxo.contextoAtivoId;
                                inst.motorFluxo.contextoAtivoId = ctxIdAlvo;
                                try {
                                    inst.motorFluxo.sincronizarVariaveisVinculadasDom('teste_online_passo', null, { __contextoExecucaoId: ctxIdAlvo });
                                } catch (_) { }
                                if (ctxAnt) inst.motorFluxo.contextoAtivoId = ctxAnt;
                            }

                            /* 1) Avalia vinculos DOM enviados pelo Studio (Dual-Plane) e inspeciona objetos */
                            const detalhesObjetos = [];
                            const selMotor = inst.seletores || null;
                            const halInst = (typeof self !== 'undefined' && self.JusGovInstanciaBrowserHal) || (typeof window !== 'undefined' && window.JusGovInstanciaBrowserHal) || null;
                            const resDomPasso = (vincsMsg && selMotor) ? avaliarVinculosDomAoVivo(selMotor, vincsMsg, defsObjMsg, varsBaseMsg) : { variaveis: {}, errosVariaveis: {} };
                            const bagVars = Object.assign({}, varsBaseMsg, resDomPasso.variaveis, (inst.motorFluxo && inst.motorFluxo.variaveis) ? inst.motorFluxo.variaveis : {});
                            for (let i = 0; i < objetosRef.length; i++) {
                                const idObj = String(objetosRef[i] || '').replace(/^@_?/, '').trim();
                                if (!idObj) continue;
                                let encontrado = false, qtd = 0, visivel = false, texto = '', tag = '', erroObj = '';
                                try {
                                    const alvoDef = (defsObjMsg && defsObjMsg[idObj]) ? defsObjMsg[idObj] : idObj;
                                    let el = null;
                                    if (selMotor && typeof selMotor.localizarTodosElementos === 'function') {
                                        const els = selMotor.localizarTodosElementos(alvoDef, bagVars);
                                        if (Array.isArray(els) && els.length > 0) { qtd = els.length; el = els[0]; }
                                    }
                                    if (!el && halInst && typeof halInst.resolverElemento === 'function') {
                                        el = halInst.resolverElemento(alvoDef);
                                        if (el) qtd = 1;
                                    }
                                    if (el) {
                                        encontrado = true;
                                        tag = String(el.tagName || '').toLowerCase();
                                        texto = String(el.innerText !== undefined ? el.innerText : (el.textContent || el.value || '')).trim().slice(0, 120);
                                        if (typeof el.checkVisibility === 'function') {
                                            try { visivel = Boolean(el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); } catch (_) { visivel = true; }
                                        } else { visivel = true; }
                                    }
                                } catch (eO) { erroObj = String((eO && eO.message) || eO); }
                                detalhesObjetos.push({ id: idObj, encontrado, qtd, visivel, tag, texto, erro: erroObj });
                            }

                            /* 2) Leitura individual de cada Variavel referenciada na linha */
                            const detalhesVars = [];
                            const chavesBag = Object.keys(bagVars);
                            for (let i = 0; i < varsRef.length; i++) {
                                const rawV = String(varsRef[i] || '').trim();
                                if (!rawV) continue;
                                const nomeLimpo = rawV.replace(/^(?:\$\$_?|\$__?|\$_?|&_)/, '');
                                let valor = undefined;
                                if (Object.prototype.hasOwnProperty.call(bagVars, rawV)) valor = bagVars[rawV];
                                else if (Object.prototype.hasOwnProperty.call(bagVars, nomeLimpo)) valor = bagVars[nomeLimpo];
                                else {
                                    const nLow = nomeLimpo.toLowerCase();
                                    const chMatch = chavesBag.find((k) => k.replace(/^(?:\$\$_?|\$__?|\$_?|&_)/, '').toLowerCase() === nLow);
                                    if (chMatch) valor = bagVars[chMatch];
                                }
                                const existe = valor !== undefined;
                                const vazio = !existe || valor === null || String(valor).trim() === '';
                                detalhesVars.push({
                                    sigilo: rawV,
                                    nome: nomeLimpo,
                                    existe,
                                    vazio,
                                    tipo: existe ? (valor === null ? 'null' : typeof valor) : 'indefinida',
                                    valor: existe ? (typeof valor === 'object' ? JSON.stringify(valor).slice(0, 140) : String(valor).slice(0, 140)) : '(não definida)'
                                });
                            }

                            /* 3) Avaliacao segura do resultado da linha (somente leitura/condicao/espera/HAL, sem efeitos colaterais destrutivos) */
                            const ac = String(passoAlvo.acao || '').toUpperCase();
                            let resultadoLinha = null;
                            let erroLinha = '';
                            let modoExec = 'inspecao';
                            try {
                                if (ac === 'IF_CONDITION' || ac === 'LOOP_WHILE' || ac === 'LOOP_DO_WHILE') {
                                    if (inst.motorFluxo) {
                                        const exprC = String(passoAlvo.fx || (passoAlvo.condicao && passoAlvo.condicao.fx) || '').trim();
                                        if (exprC && typeof inst.motorFluxo.avaliarExpressaoSegura === 'function') {
                                            resultadoLinha = Boolean(inst.motorFluxo.avaliarExpressaoSegura(exprC, {}));
                                            modoExec = 'avaliacao_condicao';
                                        } else if (typeof inst.motorFluxo.avaliarCondicao === 'function') {
                                            resultadoLinha = Boolean(inst.motorFluxo.avaliarCondicao(passoAlvo.condicao || {}, {}));
                                            modoExec = 'avaliacao_condicao';
                                        }
                                    } else {
                                        modoExec = 'inspecao_vars_dual_plane';
                                        resultadoLinha = null;
                                    }
                                } else if (['AGUARDAR_ELEMENTOS', 'WAIT_ELEMENT', 'WAIT_NOT_ELEMENT', 'DOM_OBJECT_STATE'].includes(ac)) {
                                    const todosAchados = detalhesObjetos.length > 0 && detalhesObjetos.every((o) => o.encontrado);
                                    resultadoLinha = ac === 'WAIT_NOT_ELEMENT' ? !todosAchados : todosAchados;
                                    modoExec = 'checagem_dom';
                                } else if (['CLICK', 'POPULATE_TEXT', 'WEB_CLICK_FIRST_VISIBLE', 'WEB_CLICK_TEXT', 'WEB_SMART_CLICK', 'WEB_SMART_FILL'].includes(ac)) {
                                    const alvoOk = detalhesObjetos.length > 0 && detalhesObjetos[0].encontrado;
                                    resultadoLinha = alvoOk ? 'Pronto para executar (alvo localizado na página)' : 'Alvo não localizado nesta página/frame';
                                    if (!alvoOk && detalhesObjetos.length > 0) erroLinha = `Objeto "@_${detalhesObjetos[0].id}" não encontrado no DOM atual.`;
                                    modoExec = 'dry_run_seguro';
                                } else if (['DOM_EXTRACT_TABLE', 'DOM_SMART_SEARCH', 'DOM_ACQUIRE', 'DOM_TREE_NAV', 'DOM_RECT_GLOBAL'].includes(ac) && halInst) {
                                    const alvoH = detalhesObjetos.length > 0 ? detalhesObjetos[0].id : String(passoAlvo.objeto || passoAlvo.seletor || '');
                                    if (ac === 'DOM_EXTRACT_TABLE') resultadoLinha = halInst.extrairTabela(alvoH);
                                    else if (ac === 'DOM_SMART_SEARCH') resultadoLinha = halInst.buscarTextoInteligente(String(passoAlvo.texto || ''));
                                    else if (ac === 'DOM_RECT_GLOBAL') resultadoLinha = halInst.obterRetanguloGlobalLocal(alvoH);
                                    else if (ac === 'DOM_ACQUIRE') resultadoLinha = halInst.adquirirHandle(alvoH);
                                    else resultadoLinha = halInst.obterPai(alvoH);
                                    modoExec = 'hal_leitura';
                                } else {
                                    resultadoLinha = detalhesObjetos.length > 0
                                        ? (detalhesObjetos.every((o) => o.encontrado) ? 'Alvos localizados' : 'Algum alvo não encontrado')
                                        : 'Inspeção concluída';
                                }
                            } catch (eL) {
                                erroLinha = String((eL && eL.message) || eL);
                            }

                            return {
                                ok: !erroLinha,
                                duracaoMs: Date.now() - tIni,
                                url: urlAt,
                                titulo: titAt,
                                modoExec,
                                resultadoLinha,
                                erroLinha,
                                detalhesObjetos,
                                detalhesVars
                            };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erroLinha: String((e && e.message) || e) }));
                        return true;
                    }
                    if ((msg.acao === 'AUTOMATE_TESTAR_CONTEXTO_VIVO') && (msg.alvoFrameEspecifico || window === window.top)) {
                        (async () => {
                            await inst.carregarDadosDeclarativos().catch(() => { });
                            const ctxIdAlvo = String(msg.contextoId || '').trim();
                            const urlAt = (typeof location !== 'undefined' && location.href) || '';
                            const titAt = (inst.seletores && inst.seletores.obterTituloPagina()) || String(document.title || '');
                            const defsObjMsg = (msg.definicoesObjetos && typeof msg.definicoesObjetos === 'object') ? msg.definicoesObjetos : null;
                            const vincsMsg = Array.isArray(msg.vinculosDom) ? msg.vinculosDom : null;
                            const varsBaseMsg = (msg.variaveisBase && typeof msg.variaveisBase === 'object') ? msg.variaveisBase : {};
                            /* Caminho Dual-Plane prioritario: usa definicoes e subtelas ja resolvidas no Studio */
                            if (defsObjMsg) {
                                const objetosTestadosDp = {};
                                Object.keys(defsObjMsg).forEach((idO) => {
                                    const defO = defsObjMsg[idO];
                                    if (!defO || defO.desabilitado === true || defO.desativado === true) {
                                        objetosTestadosDp[idO] = { encontrado: false, qtd: 0 };
                                        return;
                                    }
                                    try {
                                        const els = inst.seletores ? inst.seletores.localizarTodosElementos(defO, varsBaseMsg) : [];
                                        objetosTestadosDp[idO] = { encontrado: els.length > 0, qtd: els.length };
                                    } catch (_) { objetosTestadosDp[idO] = { encontrado: false, qtd: 0 }; }
                                });
                                const resDomDp = avaliarVinculosDomAoVivo(inst.seletores, vincsMsg || [], defsObjMsg, varsBaseMsg);
                                return {
                                    ok: true, url: urlAt, titulo: titAt,
                                    subtelasAtivas: Array.isArray(msg.subtelasAtivasFrameNomes) ? msg.subtelasAtivasFrameNomes.slice() : [],
                                    subtelasAtivasIds: Array.isArray(msg.subtelasAtivasFrame) ? msg.subtelasAtivasFrame.slice() : [],
                                    objetos: objetosTestadosDp, variaveis: resDomDp.variaveis, errosVariaveis: resDomDp.errosVariaveis
                                };
                            }
                            if (inst.motorFluxo) {
                                const ctxAnt = inst.motorFluxo.contextoAtivoId;
                                if (ctxIdAlvo) inst.motorFluxo.contextoAtivoId = ctxIdAlvo;
                                inst.motorFluxo.sincronizarVariaveisVinculadasDom('inspecao_studio', null, ctxIdAlvo ? { __contextoExecId: ctxIdAlvo } : {});
                                if (ctxIdAlvo && ctxAnt) inst.motorFluxo.contextoAtivoId = ctxAnt;
                            }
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
                                    const doms = Array.isArray(ctxObj.dominios) ? ctxObj.dominios : [];
                                    const urlSemProtoLow = urlAt.replace(/^https?:/i, '').toLowerCase();
                                    let hostAt = '';
                                    try { hostAt = (new URL(urlAt)).hostname.toLowerCase(); } catch (_) { }
                                    const casarWildcard = (valor, padrao) => {
                                        if (typeof inst._casarPadraoFlexivel === 'function') {
                                            return Boolean(inst._casarPadraoFlexivel(valor, padrao).ok);
                                        }
                                        const esc = String(padrao || '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                                        return new RegExp('^' + esc + '$', 'i').test(String(valor || ''));
                                    };
                                    const bateBase = bases.some((b) => {
                                        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                                        if (!bl) return false;
                                        if (bl === '*' || bl === '<all_urls>' || bl === '*://*/*') return true;
                                        if (bl.includes('*')) {
                                            return bl.startsWith('//') ? casarWildcard(urlSemProtoLow, bl) : casarWildcard(urlAt.toLowerCase(), bl);
                                        }
                                        return bl.startsWith('//') ? urlSemProtoLow.startsWith(bl) : urlAt.toLowerCase().startsWith(bl);
                                    });
                                    const bateDom = Boolean(hostAt) && doms.some((d) => {
                                        const dl = String(d || '').trim().toLowerCase();
                                        if (!dl) return false;
                                        if (dl.startsWith('*.')) return hostAt === dl.slice(2) || hostAt.endsWith('.' + dl.slice(2));
                                        return dl.includes('*') ? casarWildcard(hostAt, dl) : (hostAt === dl || hostAt.endsWith('.' + dl));
                                    });
                                    pertenceBaseCtx = (bases.length === 0 && doms.length === 0)
                                        ? true
                                        : (bateBase || bateDom || Boolean(msg.abaPertenceContexto && typeof window !== 'undefined' && window === window.top));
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
                            if (!inst.dadosAutomate || !Array.isArray(inst.dadosAutomate.contextos) || inst.dadosAutomate.contextos.length === 0) {
                                await inst.carregarDadosDeclarativos().catch(() => { });
                            }
                            /* ADR-096 / BUG-174: Minipopup jamais deve listar contexto quebrado crítico ou sem rotinas executáveis */
                            const ctxsBrutos = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                            const ctxs = ctxsBrutos.filter((c) => {
                                if (!c || c._quebradoCritico === true || c.habilitado === false) return false;
                                const cmdsC = []
                                    .concat(Array.isArray(c.comandosInternos) ? c.comandosInternos : [])
                                    .concat(Array.isArray(inst.dadosAutomate && inst.dadosAutomate.comandosInternos)
                                        ? inst.dadosAutomate.comandosInternos.filter((cm) => cm && (!cm.contextoId || cm.contextoId === c.id))
                                        : []);
                                return cmdsC.length > 0;
                            });
                            const ativoUrlPn = (typeof inst.estaEfetivamenteAtivoNaUrl === 'function') ? inst.estaEfetivamenteAtivoNaUrl() : Boolean(inst.ativo && (ctxs.length > 0 || (Array.isArray(inst._contextosPainelOffscreenCache) && inst._contextosPainelOffscreenCache.length > 0)));
                            const barraVisivel = Boolean((ctxs.length > 0 || inst._espelhoPaiBolinha) && !inst._usarApenasSidePanel && (ativoUrlPn || inst.possuiExecucaoAtiva() || inst._ehAbaFilhaCriadaNaAutomacao || inst._espelhoPaiBolinha) && !inst.fechadaNaAba);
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
                                        modoPartida: c.modoPartida || 'manual_guia',
                                        ehSubtelaFilhaPassiva: Boolean(c.ehSubtelaFilhaPassiva)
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
                                    papelGuia: (!inst._promovidaTitularGlobal && (c.ehSubtelaFilhaPassiva || inst._ehAbaFilhaCriadaNaAutomacao || (infoAut && infoAut.papel === 'filha'))) ? 'filha' : ((infoAut && infoAut.papel) || (ex && ex.ativo ? 'mestre' : 'inativa_manual')),
                                    numeroInstancia: Number((infoAut && infoAut.numeroInstancia) || 1),
                                    dataModificacao: String(c.dataModificacao || ''),
                                    tabMestreId: (infoAut && infoAut.tabMestreId) || 0,
                                    profundidadeFilha: (infoAut && infoAut.profundidade) || 0,
                                    arvoreFilhas,
                                    ehSubtelaFilhaPassiva: Boolean(c.ehSubtelaFilhaPassiva),
                                    temTelaConfiguracao,
                                    modoPadrao: String(paramsInit.modoPadrao || 'Perguntar'),
                                    configuradoNaSessao: Boolean(inst._contextosConfigurados && inst._contextosConfigurados[c.id]),
                                    debugAtivo: Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor),
                                    debugPausado: Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.estaPausado()),
                                    ativo: Boolean((ex && ex.ativo) || (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor) || (infoAut && infoAut.autorizada && (infoAut.papel === 'global_browser' || infoAut.papel === 'filha'))),
                                    pausado: Boolean((ex && ex.pausado) || (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.estaPausado()) || (infoAut && infoAut.sessao && (infoAut.sessao.pausado || infoAut.sessao.estado === 'pausada'))),
                                    trabalhandoAtivo: Boolean(
                                        (inst.motorFluxo && (inst.motorFluxo.emExecucao || (Array.isArray(inst.motorFluxo._pilhaFluxosExecucao) && inst.motorFluxo._pilhaFluxosExecucao.length > 0))) ||
                                        (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && !inst._sessaoDebugRemoto.motor.estaPausado()) ||
                                        (typeof window !== 'undefined' && window.JusGovBaseModulo && !window.JusGovBaseModulo.obterAtividadeModulo('motor_fluxo', 8000).emIdle)
                                    ),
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
                                respondidoPeloContent: true,
                                parserDisponivel: typeof self !== 'undefined' && typeof self.JusGovAutomateParserMd === 'function',
                                temContextos: ctxs.length > 0,
                                barraVisivel,
                                minimizado: Boolean(inst.minimizado),
                                ehAbaFilha: Boolean(inst._ehAbaFilhaCriadaNaAutomacao),
                                executandoAlgum: Boolean(inst.possuiExecucaoAtiva() || (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor)),
                                debugAtivo: Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor),
                                debugPausado: Boolean(inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && inst._sessaoDebugRemoto.motor.estaPausado()),
                                contextos: enriquecidos
                            };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_NOTIFICAR_NAVEGACAO_CONTEXTO' && window === window.top) {
                        /* Adocao dinamica de guia manual que navega para dentro de URL gerenciada (apenas auto_url ou global ativa) */
                        (async () => {
                            try {
                                if (!inst.dadosAutomate || !Array.isArray(inst.dadosAutomate.contextos) || inst.dadosAutomate.contextos.length === 0) {
                                    await inst.carregarDadosDeclarativos().catch(() => { });
                                }
                                const ctxsNav = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                                if (ctxsNav.length === 0) {
                                    /* Navegou para fora de qualquer contexto gerenciado: limpa bolinha/estado sem deixar residuo */
                                    if (!inst.possuiExecucaoAtiva()) {
                                        inst._espelhoPaiBolinha = null;
                                        inst._ehAbaFilhaCriadaNaAutomacao = false;
                                        if (inst._papelGuiaAutomate === 'filha') inst._papelGuiaAutomate = '';
                                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                    }
                                    return { ok: true, adotada: false, foraDeContexto: true };
                                }
                                if (!inst._ocultadaManualmenteNaAba) {
                                    inst.fechadaNaAba = false;
                                    if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                }
                                let adotouAlgum = false;
                                for (const cNav of ctxsNav) {
                                    if (!cNav || !cNav.id) continue;
                                    const rAutNav = await inst.enviarComandoBackground('AUTOMATE_CONSULTAR_AUTORIZACAO_GUIA', {
                                        contextoId: cNav.id,
                                        escopoExecucao: cNav.escopoExecucao || 'global_browser',
                                        modoPartida: cNav.modoPartida || 'manual_guia',
                                        ehSubtelaFilhaPassiva: Boolean(cNav.ehSubtelaFilhaPassiva)
                                    }).catch(() => null);
                                    if (!rAutNav || !rAutNav.autorizada) continue;
                                    const ehFilhaNav = Boolean(!inst._promovidaTitularGlobal && (rAutNav.papel === 'filha' || cNav.ehSubtelaFilhaPassiva));
                                    inst._papelGuiaAutomate = ehFilhaNav ? 'filha' : (rAutNav.papel || 'mestre');
                                    inst._tabMestreId = rAutNav.tabMestreId || 0;
                                    inst._profundidadeFilha = ehFilhaNav ? Math.max(1, Number(rAutNav.profundidade || 1)) : 0;
                                    if (ehFilhaNav) {
                                        inst._ehAbaFilhaCriadaNaAutomacao = true;
                                        inst.fechadaNaAba = true;
                                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                        continue;
                                    }
                                    if (!inst.execucoesPorContexto[cNav.id] || !inst.execucoesPorContexto[cNav.id].ativo) {
                                        const modoAutoNav = (rAutNav.sessao && rAutNav.sessao.modo) || 'Silente';
                                        inst.iniciarAutomacaoContexto(cNav.id, modoAutoNav);
                                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                                        adotouAlgum = true;
                                    }
                                }
                                return { ok: true, adotada: adotouAlgum };
                            } catch (e) {
                                return { ok: false, erro: String(e) };
                            }
                        })().then((r) => sendResponse(r));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PROMOVER_TITULAR_GLOBAL' && window === window.top) {
                        /* Guia filha assume exibicao do ministatus apos fechamento da guia-mae em automacao Global */
                        inst._promovidaTitularGlobal = true;
                        inst._ehAbaFilhaCriadaNaAutomacao = false;
                        inst._papelGuiaAutomate = 'mestre';
                        inst.fechadaNaAba = false;
                        if (inst._minimizadoManual === true) inst.minimizado = true;
                        if (msg.contextoId) {
                            inst.execucoesPorContexto[msg.contextoId] = Object.assign({
                                ativo: true, pausado: false, modo: msg.modo || 'Silente', inicioTs: Date.now(), ciclos: 0
                            }, inst.execucoesPorContexto[msg.contextoId] || {});
                        }
                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        sendResponse({ ok: true, promovida: true });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_PLAY_CONTEXTO' && window === window.top) {
                        (async () => {
                            if (!inst.estaAtivo()) inst.definirAtivo(true, { restaurarBarra: true, expandir: false });
                            inst._escopoForcadoSessao = msg.escopoExecucao || '';
                            inst._papelGuiaAutomate = msg.escopoExecucao === 'guia_mestre' ? 'mestre' : 'global_browser';
                            if (!inst.motorFluxo && typeof inst.enviarComandoBackground === 'function') {
                                return await inst.enviarComandoBackground('AUTOMATE_PLAY_CONTEXTO', { contextoId: msg.contextoId || '', escopoExecucao: msg.escopoExecucao || '', pularDialogo: Boolean(msg.pularDialogo), url: (typeof location !== 'undefined' && location.href) || '' });
                            }
                            if (typeof inst.iniciarContextoComParametros === 'function') {
                                const rInit = await inst.iniciarContextoComParametros(msg.contextoId || '', {
                                    escopoExecucao: msg.escopoExecucao,
                                    pularDialogo: Boolean(msg.pularDialogo)
                                });
                                if (typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') inst._publicarSnapshotParaSidePanelGlobal();
                                if (typeof inst._publicarEstadoBolinhaPai === 'function') inst._publicarEstadoBolinhaPai();
                                return Object.assign({ ok: Boolean(rInit && rInit.confirmado !== false) }, rInit || {});
                            }
                            await inst.carregarDadosDeclarativos();
                            const ctxsDisp = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                            const idAlvoPlay = String(msg.contextoId || (ctxsDisp[0] && ctxsDisp[0].id) || '');
                            if (inst.motorFluxo && idAlvoPlay) inst.motorFluxo.contextoAtivoId = idAlvoPlay;
                            if (typeof inst._carregarParametrosStorage === 'function') await inst._carregarParametrosStorage(idAlvoPlay);
                            const modoSalvo = inst.motorFluxo ? String(inst.motorFluxo.obterVariavel('_Modo_Execucao', 'Silente')) : 'Silente';
                            const ex = inst.iniciarAutomacaoContexto(idAlvoPlay, modoSalvo);
                            if (typeof inst.atualizarStatusBarra === 'function') inst.atualizarStatusBarra(modoSalvo === 'Silente' ? 'Silente ●' : `${modoSalvo} ●`, `Modo ativo: ${modoSalvo} - aguardando seleção`);
                            if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                            return { ok: true, sucesso: true, estado: ex };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                        return true;
                    }
                    if (msg.acao === 'HAL_OBSERVAR_VINCULOS') {
                        const obs = typeof inst._garantirObservadorReativo === 'function' ? inst._garantirObservadorReativo() : null;
                        if (!obs) { sendResponse({ ok: false, erro: 'observador_reativo_indisponivel' }); return false; }
                        inst._ctxObservacaoAtual = String(msg.contextoId || inst.contextoAtivoId || '');
                        inst._sessaoObservacaoAtual = String(msg.sessaoId || '');
                        if (msg.limparAntes !== false && typeof obs.removerTodas === 'function') obs.removerTodas();
                        let qtdReg = 0;
                        const lista = [].concat(Array.isArray(msg.vinculos) ? msg.vinculos : [], Array.isArray(msg.estadosSubtela) ? msg.estadosSubtela : []);
                        const urlFrameAtual = typeof location !== 'undefined' ? String(location.href || '').toLowerCase() : '';
                        const ehIframeAtual = typeof window !== 'undefined' && window !== window.top;
                        const casaRotaSubtela = (st) => {
                            if (!st || typeof st !== 'object') return true;
                            const tpSt = String(st.tipo || st.tipoContainer || '').toLowerCase();
                            if (tpSt === 'iframe' && !ehIframeAtual) return false;
                            if (tpSt === 'janela' && ehIframeAtual) return false;
                            const testaP = (p) => { const s = String(p || '').trim().toLowerCase(); if (!s) return false; const rxS = '^' + s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'; try { return new RegExp(rxS, 'i').test(urlFrameAtual) || urlFrameAtual.includes(s.replace(/\*/g, '')); } catch (_) { return urlFrameAtual.includes(s.replace(/\*/g, '')); } };
                            if (Array.isArray(st.excluirRotas) && st.excluirRotas.some(testaP)) return false;
                            if (Array.isArray(st.rotas) && st.rotas.length > 0) return st.rotas.some(testaP);
                            return true;
                        };
                        for (let i = 0; i < lista.length; i++) {
                            const it = lista[i];
                            if (!it || it.desabilitado || (!it.objeto && !it.seletor)) continue;
                            if (it.subtela && !casaRotaSubtela(it.subtela)) continue;
                            obs.observarObjeto(it.objeto || it.seletor, {
                                variavel: it.variavel || '',
                                propriedade: it.propriedade || 'Text',
                                regex: it.regex || '',
                                evento: it.evento || '',
                                condicao: it.condicao || 'exists',
                                onEvento: (evOuInfo, infoOpc) => { const info = (infoOpc && typeof infoOpc === 'object') ? infoOpc : ((evOuInfo && typeof evOuInfo === 'object') ? evOuInfo : {}); const evNm = (typeof evOuInfo === 'string' && evOuInfo) ? evOuInfo : (it.evento || info.evento || ''); inst._notificarVinculoAtualizado(it.variavel || '', info.valor, evNm, info); }
                            });
                            qtdReg++;
                        }
                        sendResponse({ ok: true, registrados: qtdReg, frameUrl: typeof location !== 'undefined' ? String(location.href || '') : '' });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_SINCRONIZAR_ESTADO_OFFSCREEN' && window === window.top) {
                        const estOff = (msg.estado && typeof msg.estado === 'object') ? msg.estado : null;
                        inst._estadoOffscreenCache = estOff;
                        const ctxIdOff = estOff && estOff.contextoAtivoId ? String(estOff.contextoAtivoId) : '';
                        if (ctxIdOff && (!Array.isArray(inst._contextosPainelOffscreenCache) || inst._contextosPainelOffscreenCache.length === 0)) {
                            inst._contextosPainelOffscreenCache = [{ id: ctxIdOff, nome: String((estOff && estOff.contextoNome) || ctxIdOff) }];
                        }
                        const ativoOff = Boolean(estOff && (estOff.executando || estOff.pausado));
                        inst.monitorAtivo = ativoOff;
                        if (estOff && estOff.modo) inst.modoMonitor = String(estOff.modo);
                        if (ctxIdOff) {
                            if (ativoOff) inst.execucoesPorContexto[ctxIdOff] = Object.assign({ ativo: true, pausado: Boolean(estOff.pausado), modo: String(estOff.modo || 'Silente'), inicioTs: Date.now() }, inst.execucoesPorContexto[ctxIdOff] || {}, { ativo: true, pausado: Boolean(estOff.pausado) });
                            else delete inst.execucoesPorContexto[ctxIdOff];
                        }
                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') {
                            inst.renderizarOuRemoverBarraControlePje(true);
                        }
                        sendResponse({ ok: true });
                        return false;
                    }
                    if (msg.acao === 'HAL_LOCAL_EXEC') {
                        (async () => {
                            const gRef = (typeof self !== 'undefined' ? self : window);
                            const halAcoes = gRef.JusGovInstanciaBrowserHalAcoes || (typeof gRef.JusGovBrowserHalAcoes === 'function' ? (gRef.JusGovInstanciaBrowserHalAcoes = new gRef.JusGovBrowserHalAcoes()) : null);
                            const halDrv = gRef.JusGovInstanciaBrowserHal || (typeof gRef.JusGovBrowserHalDriver === 'function' ? (gRef.JusGovInstanciaBrowserHal = new gRef.JusGovBrowserHalDriver()) : null);
                            const opHal = String(msg.operacao || '').trim(), argsHal = Array.isArray(msg.args) ? msg.args : [];
                            if (opHal === 'http.pageFetch') {
                                const urlF = String(argsHal[0] || '').trim();
                                const opF = (argsHal[1] && typeof argsHal[1] === 'object') ? argsHal[1] : {};
                                if (!urlF || typeof fetch !== 'function') return { ok: false, encontrou: false, erro: 'fetch_indisponivel' };
                                const respF = await fetch(urlF, { method: String(opF.method || 'GET'), headers: opF.headers || undefined, body: opF.body !== undefined ? (typeof opF.body === 'string' ? opF.body : JSON.stringify(opF.body)) : undefined, credentials: opF.credentials || 'include', signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(Math.min(30000, Number(opF.timeoutMs) || 12000)) : undefined });
                                const ctF = (respF.headers && respF.headers.get) ? String(respF.headers.get('content-type') || '') : '';
                                const dataF = ctF.includes('application/json') ? await respF.json().catch(() => null) : await respF.text().catch(() => '');
                                return { ok: true, encontrou: respF.ok, resultado: { ok: respF.ok, status: respF.status, data: dataF } };
                            }
                            /* Parte 1.5 (ARQ-142 / ADR-181): Inspecao ao vivo de objeto via HAL_EXEC_FRAME (cross-origin + Shadow DOM + handleId) */
                            if (opHal === 'dom.inspectObject') {
                                const defObjHal = (argsHal[0] && typeof argsHal[0] === 'object') ? argsHal[0] : null;
                                const varsHalObj = (argsHal[1] && typeof argsHal[1] === 'object') ? argsHal[1] : {};
                                const urlHalAt = (typeof location !== 'undefined' && location.href) || '';
                                const titHalAt = (inst.seletores && typeof inst.seletores.obterTituloPagina === 'function' ? inst.seletores.obterTituloPagina() : '') || String((typeof document !== 'undefined' && document.title) || '');
                                if (!defObjHal || !inst.seletores) return { ok: true, encontrou: false, resultado: { ok: true, url: urlHalAt, titulo: titHalAt, encontrado: false, qtd: 0, propriedades: {}, resultadosPorSeletor: [], idxVencedor: -1 } };
                                const elsHal = inst.seletores.localizarTodosElementos(defObjHal, varsHalObj);
                                const qtdHal = Array.isArray(elsHal) ? elsHal.length : 0;
                                const elHal0 = qtdHal > 0 ? elsHal[0] : null;
                                const propsHal = { exists: String(qtdHal > 0), count: String(qtdHal), pagetitle: titHalAt };
                                if (elHal0) {
                                    propsHal.tag = (elHal0.tagName || '').toLowerCase();
                                    ['Text', 'Own Text', 'number', 'hasnumber', 'value', 'disabled', 'readOnly', 'checked', 'selected', 'hidden', 'id', 'class', 'name', 'role', 'type', 'title', 'aria-label', 'href', 'src', 'placeholder'].forEach((np) => {
                                        try {
                                            const ehAt = ['value', 'disabled', 'readOnly', 'checked', 'selected', 'hidden', 'id', 'class', 'name', 'role', 'type', 'title', 'aria-label', 'href', 'src', 'placeholder'].includes(np);
                                            if (!ehAt || (elHal0.hasAttribute && elHal0.hasAttribute(np === 'readOnly' ? 'readonly' : np)) || (np in elHal0)) {
                                                const vP = inst.seletores.obterDetalheElemento(defObjHal, np, varsHalObj);
                                                propsHal[np] = (vP !== null && vP !== undefined) ? String(vP) : '';
                                            }
                                        } catch (_) { }
                                    });
                                }
                                const resPorSel = [];
                                let idxVenc = -1;
                                const lstS = Array.isArray(defObjHal.seletores) ? defObjHal.seletores : [];
                                for (let si = 0; si < lstS.length; si++) {
                                    const sIt = lstS[si];
                                    let qS = 0;
                                    try { const eU = inst.seletores.localizarTodosElementos(Object.assign({}, defObjHal, { seletores: [sIt] }), varsHalObj); qS = Array.isArray(eU) ? eU.length : 0; } catch (_) { qS = 0; }
                                    if (qS > 0 && idxVenc < 0) idxVenc = si;
                                    resPorSel.push({ idx: si, tipo: sIt && sIt.tipo, expressao: sIt && sIt.expressao, encontrado: qS > 0, qtd: qS, vencedor: idxVenc === si });
                                }
                                const handleId = (elHal0 && halDrv && typeof halDrv.adquirirHandle === 'function') ? halDrv.adquirirHandle(elHal0) : '';
                                return { ok: true, encontrou: qtdHal > 0, resultado: { ok: true, url: urlHalAt, titulo: titHalAt, encontrado: qtdHal > 0, qtd: qtdHal, propriedades: propsHal, resultadosPorSeletor: resPorSel, idxVencedor: idxVenc, handleId } };
                            }
                                                        /* Leitura inteligente de variavel vinculada a DOM: aguarda pagina/iframe e objeto pai conforme timeoutMs (0 = imediato) */
                            if (opHal === 'dom.readBinding') {
                                const alvoB = argsHal[0], propB = String(argsHal[1] || 'Text'), rxB = String(argsHal[2] || ''), toB = Math.max(0, Number(argsHal[3] || 0));
                                if (toB > 0 && typeof document !== 'undefined' && document.readyState === 'loading') {
                                    await new Promise((resL) => { const tmL = setTimeout(resL, Math.min(toB, 4000)); document.addEventListener('DOMContentLoaded', () => { clearTimeout(tmL); resL(); }, { once: true }); });
                                }
                                let elB = halDrv ? halDrv.resolverElemento(alvoB) : null;
                                if (!elB && toB > 0 && halAcoes && typeof halAcoes.aguardarElemento === 'function') {
                                    await halAcoes.aguardarElemento(alvoB, toB);
                                    elB = halDrv ? halDrv.resolverElemento(alvoB) : null;
                                }
                                if (!elB) return { ok: true, encontrou: false, resultado: { disponivel: false, valor: '' } };
                                const obsB = typeof inst._garantirObservadorReativo === 'function' ? inst._garantirObservadorReativo() : null;
                                let valB = '';
                                if (obsB && typeof obsB._extrairValor === 'function') valB = obsB._extrairValor({ objeto: alvoB, propriedade: propB, regex: rxB }, elB);
                                else {
                                    valB = String(elB.innerText !== undefined ? elB.innerText : (elB.textContent || elB.value || '')).trim();
                                    if (rxB && valB) { try { const mb = valB.match(new RegExp(rxB, 'i')); valB = mb ? String(mb[1] !== undefined ? mb[1] : mb[0]) : ''; } catch (_) { } }
                                }
                                return { ok: true, encontrou: true, resultado: { disponivel: true, valor: valB } };
                            }
                            if (opHal === 'dom.watchObject' || opHal === 'dom.waitAndSync' || opHal === 'dom.refreshBindings' || opHal === 'dom.state' || opHal === 'dom.bind' || opHal === 'dom.on' || opHal === 'dom.unwatchObject' || opHal === 'dom.unwatchAll') {
                                const obs = typeof inst._garantirObservadorReativo === 'function' ? inst._garantirObservadorReativo() : null;
                                if (opHal === 'dom.watchObject' && obs) {
                                    const idW = obs.observarObjeto(argsHal[0], { variavel: String(argsHal[1] || ''), propriedade: String(argsHal[2] || 'Text'), regex: String(argsHal[3] || ''), aoMudarRotina: String(argsHal[4] || ''), evento: String(argsHal[4] || '') });
                                    return { ok: true, encontrou: Boolean(idW), resultado: idW };
                                }
                                if (opHal === 'dom.waitAndSync') {
                                    if (halAcoes && typeof halAcoes.aguardarElemento === 'function') await halAcoes.aguardarElemento(argsHal[0], Number(argsHal[3]) || 15000);
                                    const elW = halDrv ? halDrv.resolverElemento(argsHal[0]) : null;
                                    const propW = String(argsHal[2] || 'Text');
                                    let valW = '';
                                    if (elW) {
                                        if (obs && typeof obs._extrairValor === 'function') valW = obs._extrairValor({ objeto: argsHal[0], propriedade: propW, regex: '' }, elW);
                                        else if (propW.toLowerCase() === 'href') valW = String(elW.getAttribute ? (elW.getAttribute('href') || '') : (elW.href || '')).trim();
                                        else valW = String(elW.innerText !== undefined ? elW.innerText : (elW.textContent || elW.value || '')).trim();
                                    }
                                    if (elW && typeof inst._notificarVinculoAtualizado === 'function') inst._notificarVinculoAtualizado(String(argsHal[1] || ''), valW, '', { objeto: argsHal[0], motivo: 'waitAndSync' });
                                    return { ok: true, encontrou: Boolean(elW), resultado: valW };
                                }
                                if (opHal === 'dom.refreshBindings' && obs) {
                                    const alvoRb = argsHal[0] || '';
                                    /* Atualiza seletores re-interpolados (ex.: :eq($_ContadorProcSequencialX)) nos observadores ativos do objeto */
                                    if (alvoRb && typeof alvoRb === 'object' && alvoRb.id && obs._observacoes) {
                                        const idRbL = String(alvoRb.id).trim().toLowerCase();
                                        obs._observacoes.forEach((rg) => { if (rg && String(rg.objeto || '').trim().toLowerCase() === idRbL) rg.alvoObjeto = alvoRb; });
                                    }
                                    const qR = typeof obs.atualizarTodosVinculos === 'function' ? obs.atualizarTodosVinculos(alvoRb) : 0;
                                    /* Retorna tambem o mapa de valores atualizados para sincronizacao imediata no Offscreen */
                                    const valoresAt = {};
                                    if (obs._observacoes && typeof obs._observacoes.forEach === 'function') {
                                        obs._observacoes.forEach((rg) => { if (rg && rg.variavel && rg.estavaPresente && rg.ultimoValor !== undefined) valoresAt[rg.variavel] = rg.ultimoValor; });
                                    }
                                    return { ok: true, encontrou: Object.keys(valoresAt).length > 0, resultado: { qtd: qR, valores: valoresAt } };
                                }
                                if (opHal === 'dom.state') {
                                    const alvoSt = argsHal[0] || argsHal[1] || argsHal[2];
                                    const wMs = Number(argsHal[4]) || 0;
                                    if (wMs > 0 && halAcoes && typeof halAcoes.aguardarElemento === 'function') await halAcoes.aguardarElemento(alvoSt, wMs);
                                    const elSt = halDrv ? halDrv.resolverElemento(alvoSt) : null;
                                    const resSt = elSt ? { exists: true, visible: Boolean(elSt.offsetParent !== null || (elSt.getBoundingClientRect && elSt.getBoundingClientRect().width > 0)), text: String(elSt.innerText || elSt.textContent || '').trim(), value: elSt.value !== undefined ? String(elSt.value) : '' } : { exists: false, visible: false, text: '', value: '' };
                                    return { ok: true, encontrou: Boolean(elSt), resultado: resSt };
                                }
                                if ((opHal === 'dom.bind' || opHal === 'dom.on') && obs) {
                                    const cfgB = opHal === 'dom.bind'
                                        ? { variavel: String(argsHal[1] || ''), evento: String(argsHal[2] || ''), condicao: String(argsHal[3] || 'exists'), propriedade: String(argsHal[4] || 'Text') }
                                        : { evento: String(argsHal[1] || ''), condicao: String(argsHal[2] || 'exists'), variavel: String(argsHal[3] || '') };
                                    const idB = obs.observarObjeto(argsHal[0], cfgB);
                                    return { ok: true, encontrou: Boolean(idB), resultado: idB };
                                }
                                if (opHal === 'dom.unwatchObject' && obs) {
                                    return { ok: true, encontrou: true, resultado: obs.removerObservacao(String(argsHal[0] || '')) };
                                }
                                if (opHal === 'dom.unwatchAll' && obs) {
                                    return { ok: true, encontrou: true, resultado: obs.removerTodas() };
                                }
                            }
                            /* Parte 2.2 (ARQ-142 / ADR-187): Hotkeys declarativos na página (listener único keydown, zero polling) */
                            if (opHal === 'ui.registerHotkey' || opHal === 'ui.unregisterHotkey') {
                                const normCombo = (s) => String(s || '').toLowerCase().split('+').map((p) => p.trim()).filter(Boolean).sort().join('+');
                                const comboKey = normCombo(argsHal[0]);
                                if (!comboKey) return { ok: true, encontrou: false, resultado: false };
                                if (!inst._hotkeysRegistrados) inst._hotkeysRegistrados = new Map();
                                if (opHal === 'ui.unregisterHotkey') return { ok: true, encontrou: true, resultado: inst._hotkeysRegistrados.delete(comboKey) };
                                inst._hotkeysRegistrados.set(comboKey, { evento: String(argsHal[1] || comboKey), emInputs: Boolean(argsHal[2] && argsHal[2].emInputs) });
                                if (!inst._listenerHotkeyPagina && typeof document !== 'undefined') {
                                    inst._listenerHotkeyPagina = (ev) => {
                                        if (!inst._hotkeysRegistrados || inst._hotkeysRegistrados.size === 0) return;
                                        const partes = [];
                                        if (ev.ctrlKey) partes.push('ctrl'); if (ev.altKey) partes.push('alt'); if (ev.shiftKey) partes.push('shift'); if (ev.metaKey) partes.push('meta');
                                        const k = String(ev.key || '').toLowerCase();
                                        if (k && !['control', 'alt', 'shift', 'meta'].includes(k)) partes.push(k);
                                        const regH = inst._hotkeysRegistrados.get(partes.sort().join('+'));
                                        if (!regH) return;
                                        const tagAt = String((ev.target && ev.target.tagName) || '').toUpperCase();
                                        if (!regH.emInputs && (tagAt === 'INPUT' || tagAt === 'TEXTAREA' || tagAt === 'SELECT' || (ev.target && ev.target.isContentEditable))) return;
                                        try { ev.preventDefault(); } catch (_) { }
                                        if (typeof inst._notificarVinculoAtualizado === 'function') inst._notificarVinculoAtualizado('', comboKey, regH.evento, { motivo: 'hotkey' });
                                    };
                                    document.addEventListener('keydown', inst._listenerHotkeyPagina, true);
                                }
                                return { ok: true, encontrou: true, resultado: true };
                            }
                            /* Parte 2.1 (ARQ-142 / ADR-181): Despacho local 0ms de ui.* para JusGovUiInjector */
                            if (opHal.startsWith('ui.')) {
                                const uiInj = gRef.JusGovInstanciaUiInjector || (typeof gRef.JusGovUiInjector === 'function' ? (gRef.JusGovInstanciaUiInjector = new gRef.JusGovUiInjector()) : null);
                                if (uiInj && typeof uiInj.executarAcaoUi === 'function') {
                                    const resUi = await uiInj.executarAcaoUi(opHal, argsHal);
                                    const okUi = opHal === 'ui.mount'
                                        ? Boolean(resUi && resUi.ok !== false && resUi.montado !== false)
                                        : (opHal === 'ui.enhanceEach'
                                            ? Boolean(resUi && resUi.ok !== false)
                                            : Boolean(resUi && (resUi === true || (typeof resUi === 'object' && resUi.ok !== false))));
                                    return { ok: true, encontrou: okUi, resultado: resUi };
                                }
                                return { ok: false, encontrou: false, erro: 'ui_injector_indisponivel' };
                            }
                            if (halDrv && typeof halDrv[opHal] === 'function') {
                                const resDrv = await halDrv[opHal].apply(halDrv, argsHal);
                                let achouDrv = true;
                                if (opHal === 'contarElementos') achouDrv = Number(resDrv) > 0;
                                else if (opHal === 'testarSeletor') achouDrv = Boolean(resDrv && resDrv.quantidade > 0);
                                else if (opHal === 'extrairTabela' || opHal === 'aguardarRespostaRede' || opHal === 'aguardarMudancaRota' || opHal === 'aguardarRedeAposAcao') achouDrv = Boolean(resDrv && resDrv.ok);
                                else if (opHal === 'aguardarRedeOciosa' || opHal === 'adicionarClasse' || opHal === 'removerClasse' || opHal === 'definirEstilo' || opHal === 'removerEstilo' || opHal === 'moverAntesDe' || opHal === 'definirPropriedade' || opHal === 'garantirVisivel') achouDrv = Boolean(resDrv);
                                else if (opHal === 'obterAtributo' || opHal === 'obterPropriedade' || opHal === 'alternarClasse') achouDrv = Boolean(halDrv.resolverElemento(argsHal[0]));
                                else achouDrv = !(resDrv === null || resDrv === undefined || (Array.isArray(resDrv) && resDrv.length === 0));
                                return { ok: true, encontrou: achouDrv, resultado: resDrv };
                            }
                            if (halAcoes && typeof halAcoes.executarAcao === 'function') {
                                const resAc = await halAcoes.executarAcao(opHal, argsHal);
                                let achouAc = false;
                                if (opHal === 'web.notExists' || opHal === 'web.waitGone' || opHal === 'web.waitDisappear' || opHal === 'dom.waitGone') achouAc = !Boolean(resAc);
                                else if (opHal === 'web.isVisible' || opHal === 'web.isEnabled' || opHal === 'web.isObscured' || opHal === 'dom.isVisible' || opHal === 'dom.isEnabled' || opHal === 'dom.isSeen' || opHal === 'dom.metaGet' || opHal === 'web.dataset') achouAc = Boolean(halDrv && halDrv.resolverElemento(argsHal[0]));
                                else if (opHal === 'web.clickMatching') achouAc = Number(resAc) > 0;
                                else if (opHal === 'web.contains' || opHal === 'web.waitContent' || opHal === 'web.waitText' || opHal === 'dom.waitText') achouAc = Boolean(resAc);
                                else if (opHal === 'web.inFrame') achouAc = Boolean(resAc && resAc.ok);
                                else achouAc = !(resAc === false || resAc === null || resAc === undefined || resAc === '' || (Array.isArray(resAc) && resAc.length === 0));
                                return { ok: true, encontrou: achouAc, resultado: resAc };
                            }
                            return { ok: false, encontrou: false, erro: 'hal_local_indisponivel' };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, encontrou: false, erro: String((e && e.message) || e) }));
                        return true;
                    }
                    if (msg.acao === 'HAL_DIALOG_EXEC') {
                        if (window !== window.top) return false;
                        (async () => {
                            const dlgInst = typeof inst._garantirDialogos === 'function' ? inst._garantirDialogos() : inst.dialogos;
                            if (!dlgInst) return { ok: false, erro: 'dialogos_indisponivel' };
                            const tp = String(msg.tipoDialogo || '').toLowerCase(), p = (msg.payload && typeof msg.payload === 'object') ? msg.payload : {};
                            if (tp === 'form' || tp === 'date') return { ok: true, resultado: await dlgInst.exibirFormularioDeclarativoCompacto(p.defTela || {}, p.valoresAtuais || {}) };
                            if (tp === 'message' || tp === 'msgbox') return { ok: true, resultado: await dlgInst.exibirDialogoMensagemTimeout({ titulo: String(p.titulo || 'Automação'), mensagem: String(p.mensagem || ''), botoes: String(p.botoes || 'OK'), timeoutSegundos: Number(p.timeoutSegundos || 0), botaoPadraoTimeout: String(p.botaoPadraoTimeout || '') }) };
                            if (tp === 'input') return { ok: true, resultado: await dlgInst.exibirDialogoInputSequencial({ titulo: String(p.titulo || 'Entrada'), mensagem: String(p.mensagem || ''), valorPadrao: String(p.valorPadrao ?? ''), placeholder: String(p.placeholder || '') }) };
                            if (tp === 'select') return { ok: true, resultado: await dlgInst.exibirDialogoSelecaoMovimento({ titulo: String(p.titulo || 'Selecionar'), mensagem: String(p.mensagem || ''), itens: Array.isArray(p.itens) ? p.itens : [], botoes: p.botoes !== undefined ? p.botoes : '', onClose: String(p.onClose || '') }) };
                            return { ok: false, erro: 'tipo_dialogo_desconhecido' };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_INFRAME_LOCAL_EXEC') {
                        (async () => {
                            const gRef = (typeof self !== 'undefined' ? self : window);
                            const halDrv = gRef.JusGovInstanciaBrowserHal || (typeof gRef.JusGovBrowserHalDriver === 'function' ? (gRef.JusGovInstanciaBrowserHal = new gRef.JusGovBrowserHalDriver()) : null);
                            const halAc = gRef.JusGovInstanciaBrowserHalAcoes || (typeof gRef.JusGovBrowserHalAcoes === 'function' ? (gRef.JusGovInstanciaBrowserHalAcoes = new gRef.JusGovBrowserHalAcoes()) : null);
                            const elsLoc = halDrv ? halDrv.localizarTodos(String(msg.seletorInterno || ''), document) : [];
                            if (elsLoc.length === 0) return { ok: false, qtd: 0 };
                            const el0 = elsLoc[0], acF = String(msg.acaoFrame || 'query').toLowerCase();
                            let valRes = null;
                            if (acF === 'exists' || acF === 'existe') valRes = true;
                            else if ((acF === 'click' || acF === 'pointerclick') && halAc) valRes = await halAc.clicar(el0);
                            else if (acF === 'fill' && halAc) valRes = await halAc.digitar(el0, String(msg.valor || ''));
                            else if (acF === 'dispatch' && halAc) valRes = await halAc.executarAcao('web.dispatch', [el0, String(msg.tipoEvento || 'input'), msg.opcoes || {}]);
                            else if (acF === 'rect' && halDrv) valRes = halDrv.obterRetanguloLocal(el0);
                            else if (acF === 'dataset' && halAc) valRes = await halAc.executarAcao('web.dataset', [el0, msg.atributo !== 'Text' ? msg.atributo : '']);
                            else valRes = String(el0.innerText || el0.textContent || el0.value || '').trim();
                            return { ok: true, qtd: elsLoc.length, valor: valRes, frameUrl: String(location.href || '') };
                        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, qtd: 0, erro: String((e && e.message) || e) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PAUSAR_CONTEXTO') {
                        if (window === window.top) {
                            if (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor) {
                                const mDbgP = inst._sessaoDebugRemoto.motor;
                                const querPausar = (typeof msg.pausadoForcado === 'boolean') ? msg.pausadoForcado : !mDbgP.estaPausado();
                                if (querPausar) mDbgP.pausar(); else mDbgP.retomar();
                            }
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
                            if (inst._sessaoDebugRemoto) {
                                try { if (inst._sessaoDebugRemoto.abortCtrl) inst._sessaoDebugRemoto.abortCtrl.abort(); } catch (_) { }
                                try { if (inst._sessaoDebugRemoto.motor) inst._sessaoDebugRemoto.motor.abortar(); } catch (_) { }
                                inst._sessaoDebugRemoto = null;
                            }
                            inst.pararAutomacaoContexto(msg.contextoId || '', { origemBackground: Boolean(msg.origemBackground) });
                            if (typeof inst._publicarSnapshotParaSidePanelGlobal === 'function') inst._publicarSnapshotParaSidePanelGlobal();
                            if (typeof inst._publicarEstadoBolinhaPai === 'function') inst._publicarEstadoBolinhaPai();
                            if (!inst.possuiExecucaoAtiva()) {
                                inst.abortarExecucao();
                                inst.consoleExpandido = false;
                                inst._espelhoPaiBolinha = null;
                                inst._ehAbaFilhaCriadaNaAutomacao = false;
                                if (inst._papelGuiaAutomate === 'filha') inst._papelGuiaAutomate = '';
                                const ativoUrlSt1 = (typeof inst.estaEfetivamenteAtivoNaUrl === 'function') ? inst.estaEfetivamenteAtivoNaUrl() : Boolean(inst.ativo && Array.isArray(inst._contextosPainelOffscreenCache) && inst._contextosPainelOffscreenCache.length > 0);
                                inst.fechadaNaAba = Boolean(inst._ocultadaManualmenteNaAba || !ativoUrlSt1);
                                inst._telemetriaSubframes = {};
                                if (typeof inst._pararTimerMiniConsole === 'function') inst._pararTimerMiniConsole();
                                if (typeof inst._publicarEstadoBolinhaPai === 'function') inst._publicarEstadoBolinhaPai(null, false);
                                if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                            }
                        } else {
                            inst.abortarExecucao();
                        }
                        sendResponse({ ok: true, sucesso: true, executandoAlgum: inst.possuiExecucaoAtiva() });
                        return false;
                    }
                    if (msg.acao === 'AUTOMATE_ABRIR_CFG' && window === window.top) {
                        if (!inst.motorFluxo && typeof inst.enviarComandoBackground === 'function') {
                            inst.enviarComandoBackground('AUTOMATE_ABRIR_DIALOGO_CFG', { contextoId: msg.contextoId || '', url: (typeof location !== 'undefined' && location.href) || '' })
                                .then((r) => sendResponse(r || { confirmado: false }))
                                .catch((e) => sendResponse({ confirmado: false, erro: String(e) }));
                            return true;
                        }
                        if (typeof inst.abrirDialogoConfiguracao !== 'function') { sendResponse({ confirmado: false, erro: 'barra_indisponivel' }); return false; }
                        (typeof inst.abrirDialogoConfiguracao === 'function' ? inst.abrirDialogoConfiguracao(msg.contextoId || '') : Promise.resolve({ sucesso: false, erro: 'barra_indisponivel' }))
                            .then((res) => sendResponse(res || { confirmado: false }))
                            .catch((err) => sendResponse({ confirmado: false, erro: String(err) }));
                        return true;
                    }
                    if (msg.acao === 'AUTOMATE_PARAR' && window === window.top) {
                        if (typeof inst.pararMonitorAutomacao === 'function') inst.pararMonitorAutomacao();
                        inst.abortarExecucao();
                        inst.consoleExpandido = false;
                        inst._espelhoPaiBolinha = null;
                        inst._ehAbaFilhaCriadaNaAutomacao = false;
                        if (inst._papelGuiaAutomate === 'filha') inst._papelGuiaAutomate = '';
                        const ativoUrlSt2 = (typeof inst.estaEfetivamenteAtivoNaUrl === 'function') ? inst.estaEfetivamenteAtivoNaUrl() : Boolean(inst.ativo && Array.isArray(inst._contextosPainelOffscreenCache) && inst._contextosPainelOffscreenCache.length > 0);
                        inst.fechadaNaAba = Boolean(inst._ocultadaManualmenteNaAba || !ativoUrlSt2);
                        inst._telemetriaSubframes = {};
                        if (typeof inst._pararTimerMiniConsole === 'function') inst._pararTimerMiniConsole();
                        if (typeof inst._publicarEstadoBolinhaPai === 'function') inst._publicarEstadoBolinhaPai(null, false);
                        if (typeof inst.renderizarOuRemoverBarraControlePje === 'function') inst.renderizarOuRemoverBarraControlePje(true);
                        sendResponse({ sucesso: true, executando: false });
                        return false;
                    }
                    /* ADR-093 / BUG-171: Receptor de variáveis e modo atualizados ao vivo (ex.: reconfiguração via ⚙ ou bolinha no topo) */
                    if (msg.acao === 'AUTOMATE_ATUALIZAR_VARIAVEIS') {
                        const modoNovo = String(msg.modo || inst.modoMonitor || 'Silente');
                        const modoAnt = String(msg.modoAnterior || inst.modoMonitor || 'Silente');
                        inst.modoMonitor = modoNovo;
                        if (inst.motorFluxo && msg.variaveis && typeof msg.variaveis === 'object' && typeof inst.motorFluxo.importarEstadoVariaveis === 'function') {
                            inst.motorFluxo.importarEstadoVariaveis(msg.variaveis, false);
                        }
                        if (inst.motorFluxo && typeof inst.motorFluxo.definirVariavel === 'function') {
                            inst.motorFluxo.definirVariavel('_Modo_Execucao', modoNovo);
                        }
                        /* FEAT-167 / BUG-199: Acorda imediatamente o ciclo reativo do main() ou inicia-o com a politica cicloMain */
                        if (inst._cicloMainAtivo && typeof inst._acordarCicloMain === 'function') {
                            inst._acordarCicloMain('atualizar_variaveis');
                        } else if (!inst._loopOrquestradorEmCurso && inst.motorFluxo && typeof inst.motorFluxo._buscarSubfluxoCustomizadoBd === 'function') {
                            const ctxsL = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                            const idC = String(msg.contextoId || (ctxsL[0] && ctxsL[0].id) || '');
                            const ctxD = ctxsL.find((c) => c && c.id === idC) || ctxsL[0] || null;
                            const rotM = inst.motorFluxo._buscarSubfluxoCustomizadoBd('main', idC);
                            const mainEmCurso = Boolean(inst.motorFluxo._comandosEmCurso && (inst.motorFluxo._comandosEmCurso.has('main') || inst.motorFluxo._comandosEmCurso.has('Main')));
                            if (rotM && !mainEmCurso && inst._subtelaCorrespondeAoFrameAtual(ctxD, rotM.subtelaId || '')) {
                                const modoCmUpd = (ctxD && ctxD.cicloMain === 'unica_vez') ? 'unica_vez' : 'loop_reativo';
                                inst._iniciarCicloReativoMain(idC, modoCmUpd);
                            }
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, modo: modoNovo });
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
                    if ((msg.acao === 'AUTOMATE_ATUALIZAR_STATUS_BARRA') && window === window.top) {
                        if (typeof inst.atualizarStatusBarra === 'function') {
                            inst.atualizarStatusBarra(msg.statusObj || msg.texto || (msg.payload && msg.payload.texto) || '', msg.detalhe || (msg.payload && msg.payload.detalhe) || '');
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
                            if (window === window.top && (document.documentElement || document.body)) {
                                badge = document.createElement('div');
                                badge.id = 'jusgov-gravador-badge';
                                Object.assign(badge.style, { position: 'fixed', top: '8px', right: '8px', zIndex: '2147483647', background: '#991b1b', color: '#fff', padding: '5px 10px', borderRadius: '999px', fontFamily: 'sans-serif', fontSize: '12px', fontWeight: '700', boxShadow: '0 4px 12px rgba(0,0,0,0.4)' });
                                badge.textContent = '🔴 Gravando ações para o Studio...';
                                (document.documentElement || document.body).appendChild(badge);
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

                    /* ADR-081 / UX-72: Durante Debug/Painel Lateral aberto, ao passar o mouse com Ctrl+Alt+Shift
                     * sobre um objeto do contexto associado a variáveis, anexa um bloco ao vivo junto à caixa
                     * existente `#jusgov-inspetor-tempo-real` mostrando Objeto, Variáveis + Valores, Eventos e DOM! */
                    if (window === window.top && typeof document !== 'undefined' && !window.__JUSGOV_AUTOMATE_DEBUG_HOVER_INIT__) {
                        window.__JUSGOV_AUTOMATE_DEBUG_HOVER_INIT__ = true;
                        let ultimoElHoverDbg = null;
                        let ultimoTsHoverDbg = 0;

                        const removerBlocoDebugHover = () => {
                            const ex = document.getElementById('jusgov-automate-debug-vars-box');
                            if (ex && ex.parentNode) ex.parentNode.removeChild(ex);
                            const exF = document.getElementById('jusgov-automate-debug-vars-float');
                            if (exF && exF.parentNode) exF.parentNode.removeChild(exF);
                        };

                        const elementoCasaComObjetoCtx = (el, objDef) => {
                            if (!el || !objDef) return '';
                            const sels = [];
                            if (objDef.seletor) sels.push(String(objDef.seletor));
                            if (Array.isArray(objDef.seletores)) objDef.seletores.forEach((s) => { if (s) sels.push(String(typeof s === 'object' ? (s.seletor || s.valor || '') : s)); });
                            for (let i = 0; i < sels.length; i++) {
                                const sel = sels[i].trim();
                                if (!sel) continue;
                                try {
                                    if (sel.startsWith('/') || sel.startsWith('(')) {
                                        const xr = document.evaluate(sel, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                        for (let xi = 0; xi < Math.min(xr.snapshotLength, 12); xi++) {
                                            const nX = xr.snapshotItem(xi);
                                            if (nX === el || (nX && nX.contains && nX.contains(el))) return sel;
                                        }
                                    } else if ((el.matches && el.matches(sel)) || (el.closest && el.closest(sel))) {
                                        return sel;
                                    }
                                } catch (_) { }
                            }
                            return '';
                        };

                        const coletarAssociacoesObjetoDebug = (ctx, objId) => {
                            const varsSet = new Set();
                            const eventosList = [];
                            const rotinasSet = new Set();
                            const idEsc = String(objId || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            if (!idEsc || !ctx) return { vars: [], eventos: [], rotinas: [] };
                            const rxObj = new RegExp('@?' + idEsc + '\\b', 'i');
                            const rxVars = /\$([A-Za-z_][A-Za-z0-9_-]*)/g;

                            (Array.isArray(ctx.eventos) ? ctx.eventos : []).forEach((ev) => {
                                if (!ev) return;
                                const alvoEv = String(ev.objetoId || ev.alvoId || '');
                                if (alvoEv.toLowerCase() === String(objId).toLowerCase()) {
                                    eventosList.push(`${ev.id || 'Evento'} (${ev.tipoEvento || 'obs'} → ${Array.isArray(ev.comandos) ? ev.comandos.join(', ') : (ev.comandos || '')})`);
                                    let mEv;
                                    const txtEv = `${ev.executar1xPor || ''} ${ev.variavel || ''} ${ev.variavelDestino || ''}`;
                                    while ((mEv = rxVars.exec(txtEv)) !== null) varsSet.add(mEv[1]);
                                }
                            });

                            const cmds = []
                                .concat(Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : [])
                                .concat(Array.isArray(inst.dadosAutomate && inst.dadosAutomate.comandosInternos) ? inst.dadosAutomate.comandosInternos.filter((c) => c && c.contextoId === ctx.id) : []);
                            cmds.forEach((cmd) => {
                                if (!cmd) return;
                                const passos = Array.isArray(cmd.passos) ? cmd.passos : [];
                                let mencionou = false;
                                passos.forEach((p) => {
                                    const sP = typeof p === 'string' ? p : JSON.stringify(p || {});
                                    if (!rxObj.test(sP)) return;
                                    mencionou = true;
                                    let mv;
                                    rxVars.lastIndex = 0;
                                    while ((mv = rxVars.exec(sP)) !== null) varsSet.add(mv[1]);
                                });
                                if (mencionou) rotinasSet.add(cmd.nome || cmd.id || 'rotina');
                            });

                            return {
                                vars: Array.from(varsSet),
                                eventos: eventosList.slice(0, 4),
                                rotinas: Array.from(rotinasSet).slice(0, 5)
                            };
                        };

                        const atualizarBlocoDebugNoInspetor = (clientX, clientY, targetEl) => {
                            const debugAberto = Boolean(inst._sidePanelGlobalAberto || (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor));
                            if (!debugAberto) { removerBlocoDebugHover(); return; }

                            const elReal = (targetEl && targetEl.nodeType === 1 && !targetEl.closest('#jusgov-inspetor-tempo-real, #jusgov-automate-debug-vars-float'))
                                ? targetEl
                                : document.elementFromPoint(clientX, clientY);
                            if (!elReal || elReal.closest('#jusgov-inspetor-tempo-real, #jusgov-automate-debug-vars-float')) return;
                            const agora = Date.now();
                            if (elReal === ultimoElHoverDbg && (agora - ultimoTsHoverDbg) < 120) return;
                            ultimoElHoverDbg = elReal;
                            ultimoTsHoverDbg = agora;

                            const ctxs = (typeof inst.listarContextosCompativeisComUrl === 'function') ? inst.listarContextosCompativeisComUrl() : [];
                            const ctx0 = ctxs[0] || (typeof inst.obterContextoAtivoParaUrl === 'function' ? inst.obterContextoAtivoParaUrl() : null);
                            if (!ctx0) return;

                            const todosObjs = []
                                .concat(Array.isArray(ctx0.objetosDom) ? ctx0.objetosDom : [])
                                .concat(Array.isArray(ctx0.objetos) ? ctx0.objetos : []);
                            const casados = [];
                            const vistosObj = new Set();
                            todosObjs.forEach((o) => {
                                if (!o || !o.id || vistosObj.has(o.id)) return;
                                const selCasado = elementoCasaComObjetoCtx(elReal, o);
                                if (selCasado) {
                                    vistosObj.add(o.id);
                                    casados.push({ obj: o, seletor: selCasado, assoc: coletarAssociacoesObjetoDebug(ctx0, o.id) });
                                }
                            });

                            const varsMotor = (inst.motorFluxo && typeof inst.motorFluxo.exportarEstadoVariaveis === 'function')
                                ? inst.motorFluxo.exportarEstadoVariaveis(ctx0.id)
                                : {};
                            const varsAtuais = Object.assign({}, varsMotor || {});
                            if (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor && typeof inst._sessaoDebugRemoto.motor.obterCallStackSerializada === 'function') {
                                const stFrames = inst._sessaoDebugRemoto.motor.obterCallStackSerializada();
                                if (stFrames[0] && stFrames[0].locals) Object.assign(varsAtuais, stFrames[0].locals);
                            }

                            /* Monta card de Debug (Narrow ultra condensado) e acopla dentro de #jusgov-inspetor-tempo-real! */
                            const painelXPath = document.getElementById('jusgov-inspetor-tempo-real');
                            const box = document.createElement('div');
                            box.id = 'jusgov-automate-debug-vars-box';
                            box.setAttribute('data-jusgov-ignore', 'true');
                            box.style.cssText = 'margin-top:5px;padding:4px 6px;border-top:1px dashed #38bdf8;background:rgba(2,6,23,0.92);color:#e2e8f0;border-radius:4px;font-family:"Bahnschrift Condensed","Arial Narrow","Roboto Condensed",Consolas,sans-serif;font-stretch:condensed;font-size:10.5px;line-height:1.25;';

                            const hdr = document.createElement('div');
                            hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;color:#38bdf8;font-weight:700;margin-bottom:2px;';
                            const stDbg = (inst._sessaoDebugRemoto && inst._sessaoDebugRemoto.motor)
                                ? (inst._sessaoDebugRemoto.motor.estaPausado() ? '⏸ Debug Pausado' : '▶ Debug Rodando')
                                : (inst.possuiExecucaoAtiva() ? '⚡ Monitor Ativo' : '🐞 Debug Aberto');
                            hdr.textContent = `🐞 Automate · ${ctx0.nome || ctx0.id} (${stDbg})`;
                            box.appendChild(hdr);

                            if (casados.length === 0) {
                                const sem = document.createElement('div');
                                sem.style.cssText = 'color:#94a3b8;font-style:italic;';
                                const txtEl = String(elReal.value !== undefined && elReal.value !== '' ? elReal.value : (elReal.innerText || elReal.textContent || '')).trim().replace(/\s+/g, ' ').slice(0, 75);
                                sem.textContent = `Sem @Objeto mapeado neste elemento.${txtEl ? ' Texto: "' + txtEl + '"' : ''}`;
                                box.appendChild(sem);
                            } else {
                                casados.slice(0, 3).forEach((itemC) => {
                                    const sec = document.createElement('div');
                                    sec.style.cssText = 'margin-top:2px;padding-left:4px;border-left:2px solid #f59e0b;';
                                    const titO = document.createElement('div');
                                    titO.style.cssText = 'color:#fde68a;font-weight:700;';
                                    titO.textContent = `🎯 @${itemC.obj.id}${itemC.obj.descricao ? ' - ' + itemC.obj.descricao : ''}`;
                                    sec.appendChild(titO);

                                    if (itemC.assoc.vars.length > 0) {
                                        itemC.assoc.vars.slice(0, 8).forEach((vNm) => {
                                            const vRaw = Object.prototype.hasOwnProperty.call(varsAtuais, vNm) ? varsAtuais[vNm] : undefined;
                                            const vStr = vRaw === undefined ? '(indefinida)' : (vRaw === '' ? '∅ (vazio)' : (typeof vRaw === 'object' ? JSON.stringify(vRaw).slice(0, 80) : String(vRaw).slice(0, 80)));
                                            const lnV = document.createElement('div');
                                            lnV.style.cssText = 'color:#86efac;';
                                            lnV.textContent = `  📦 $${vNm} = ${vStr}`;
                                            sec.appendChild(lnV);
                                        });
                                    } else {
                                        const lnSv = document.createElement('div');
                                        lnSv.style.cssText = 'color:#94a3b8;';
                                        lnSv.textContent = '  (Sem variável vinculada diretamente a este @Objeto)';
                                        sec.appendChild(lnSv);
                                    }

                                    if (itemC.assoc.eventos.length > 0) {
                                        const lnEv = document.createElement('div');
                                        lnEv.style.cssText = 'color:#7dd3fc;';
                                        lnEv.textContent = `  🔔 Eventos: ${itemC.assoc.eventos.join(' | ')}`;
                                        sec.appendChild(lnEv);
                                    }
                                    if (itemC.assoc.rotinas.length > 0) {
                                        const lnRt = document.createElement('div');
                                        lnRt.style.cssText = 'color:#c084fc;';
                                        lnRt.textContent = `  ⚡ Usado em: ${itemC.assoc.rotinas.join(', ')}`;
                                        sec.appendChild(lnRt);
                                    }
                                    const txtLive = String(elReal.value !== undefined && elReal.value !== '' ? elReal.value : (elReal.innerText || elReal.textContent || '')).trim().replace(/\s+/g, ' ').slice(0, 80);
                                    const estDom = `${elReal.disabled ? 'disabled' : 'enabled'} · ${elReal.offsetParent ? 'visível' : 'oculto'}`;
                                    const lnDom = document.createElement('div');
                                    lnDom.style.cssText = 'color:#cbd5e1;';
                                    lnDom.textContent = `  🏷 DOM (${estDom})${txtLive ? ': "' + txtLive + '"' : ''}`;
                                    sec.appendChild(lnDom);
                                    box.appendChild(sec);
                                });
                            }

                            const antBox = document.getElementById('jusgov-automate-debug-vars-box');
                            if (antBox && antBox.parentNode) antBox.parentNode.removeChild(antBox);
                            const antF = document.getElementById('jusgov-automate-debug-vars-float');
                            if (antF && antF.parentNode) antF.parentNode.removeChild(antF);

                            if (painelXPath && painelXPath.style.display !== 'none') {
                                painelXPath.appendChild(box);
                            } else {
                                const flt = document.createElement('div');
                                flt.id = 'jusgov-automate-debug-vars-float';
                                flt.setAttribute('data-jusgov-ignore', 'true');
                                flt.style.cssText = `position:fixed !important;left:${Math.min((window.innerWidth || 1024) - 340, Math.max(8, clientX + 14))}px !important;top:${Math.min((window.innerHeight || 700) - 180, Math.max(8, clientY + 14))}px !important;max-width:330px !important;z-index:2147483647 !important;pointer-events:none !important;box-shadow:0 8px 24px rgba(0,0,0,0.55) !important;`;
                                flt.appendChild(box);
                                const raizFlt = document.documentElement || document.body;
                                if (raizFlt) raizFlt.appendChild(flt);
                            }
                        };

                        document.addEventListener('mousemove', (evM) => {
                            if (evM.ctrlKey && evM.altKey && evM.shiftKey) {
                                setTimeout(() => atualizarBlocoDebugNoInspetor(evM.clientX, evM.clientY, evM.target), 12);
                            }
                        }, { passive: true });
                        document.addEventListener('mousedown', (evD) => {
                            if (!(evD.button === 2 && evD.ctrlKey && evD.altKey && evD.shiftKey)) {
                                removerBlocoDebugHover();
                            }
                        }, { passive: true });
                        document.addEventListener('keydown', (evK) => {
                            const k = String(evK.key || '');
                            const ehMod = (k === 'Control' || k === 'Alt' || k === 'Shift' || k === 'Meta' || k === 'PrintScreen');
                            if (!ehMod && !(evK.ctrlKey && evK.altKey && evK.shiftKey)) removerBlocoDebugHover();
                        }, { passive: true });
                    }

            }
        } catch (eInit) {
            window.JusGovAutomateInstancia = JusGovModuloAutomate.criarObjetoNuloAutomate();
        }
    }

        const _ext_JusGovModuloAutomate = [
        { g: 'JusGovAutomateContextos', p: './automate-contextos.js' },
        { g: 'JusGovAutomateBarraPje', p: './automate-barra-status.js' }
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

    if (typeof window === 'undefined' || window !== window.top || typeof self.JusGovAutomateBarraPje === 'function') { Object.freeze(JusGovModuloAutomate.prototype); }
    return JusGovModuloAutomate;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_automate";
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
            origem: "src/mod-automate/mod-automate.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
