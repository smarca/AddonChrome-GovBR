/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/mod-copia.js
- Hash: 0513c978c17c96b5e01be274f82f284a
- Sign: 6c7da703fe9653edeee6f31c842e08f9c59744552b1be3086b1e68737cc88c20
- ============================================================================ */

/*
 * CLASSE: ModuloCopia
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/mod-copia.js
 * - Classe Exportada: ModuloCopia (window.JusGovModuloCopia)
 * - Métodos Públicos: simularCliqueEmTexto(texto, idxZeroBased, numCliques, ehAlt), getters das instâncias POO agregadas (geometria, filtros, filtrosTexto, filtrosHtml, padroesCopia, visual, validadores, placeholders, estagio1..6, acumulador, validadorFlutuante) + static get NULL_OBJECTS
 * - Dependências Injetadas: GeometriaDOM, FiltrosTextoCopia, FiltrosHtmlProgressivos, FiltrosHtml, PadroesReconhecidosCopia, FeedbackVisual, ValidadoresForenses, PlaceholdersMinutas, EstagioUnidadeAtomica..EstagioTabelas, AcumuladorCopia, AvisoFlutuante
 * - Regras / Seções: Diretrizes ENG-01/ENG-02 (Fachada Agregadora mod-<módulo>.js + libs internas lib-<módulo>-*), ADR-004/006 (Null Objects c/ setters no-op), ARQ-09 / FEAT-73
 * 
 * FINALIDADE:
 * Main / Fachada Orquestradora do Módulo de Seleção e Cópia Inteligente:
 * - Instanciação e injeção de dependências das 11 classes especializadas POO em diretório plano:
 *   1. GeometriaDOM (`copia-geometria.js`)
 *   2. FiltrosHtml (`copia-filtros.js`)
 *   3. FeedbackVisual (`copia-visual.js`)
 *   4. ValidadoresForenses (`copia-validadores.js`)
 *   5. PlaceholdersMinutas (`copia-minutas.js`)
 *   6. EstagioUnidadeAtomica (`copia-estagio1.js`)
 *   7. EstagioExpressoes (`copia-estagio2.js`)
 *   8. EstagioSentencas (`copia-estagio3.js`)
 *   9. EstagioDelimitadores (`copia-estagio4.js`)
 *   10. EstagioParagrafos (`copia-estagio5.js`)
 *   11. EstagioTabelas (`copia-estagio6.js`)
 * - Resiliência e Tolerância a Falhas (Diretriz Root 16 / ADR-006):
 *   Uso combinado de Injeção de Dependência Opcional e o Padrão Null Object para garantir
 *   que caso qualquer arquivo/módulo seja excluído fisicamente ou desabilitado, o JavaScript
 *   não trave com "Cannot read properties of undefined" e execute com degradação graciosa.
 * 
 * - Isolamento de Fronteiras entre Módulos (Seção 6.47):
 *   Encapsula exclusivamente a inteligência léxica, geométrica, documental e visual de
 *   Seleção e Cópia (Grupo 2), sem acoplar ouvintes de periféricos de navegação (delegados
 *   ao Grupo 3 `mod-input`) nem APIs privilegiadas de abas/janelas (isoladas no Grupo 4
 *   `mod-navegador` / `background.js`).
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 13, 14, 15 e 16)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 2: Arquitetura Global e Seção 3: 6 Estágios)
 * - docs/03_BACKLOG_TAREFAS_E_FEATURES.md (Seções 6.47 e 6.49: Separação de Módulos e POO)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004 e ADR-006: Null Object Pattern)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovModuloCopia) {
        return;
    }

    /* ==========================================================================
     * PADRÃO NULL OBJECT (RESILIÊNCIA E TOLERÂNCIA A FALHAS - DIRETRIZ ROOT 16)
     * Objetos neutros seguros que evitam 'Cannot read properties of undefined'
     * caso qualquer classe filha ou arquivo seja excluído fisicamente ou desativado.
     * ========================================================================== */
    const NULL_GEOMETRIA = Object.freeze({
        obterBlocoAncestralContextual(no) {
            return (no && no.ownerDocument && no.ownerDocument.body) || (typeof document !== 'undefined' ? document.body : null);
        },
        obterPontoDoClique() { return null; },
        localizarPontoTextoDentroDeElemento() { return null; },
        construirMapaTextoBlocoComJanela() {
            return { bloco: null, texto: '', idxCursor: 0, deslocamentoJanela: 0, segmentos: [], tamanhoTotalBloco: 0 };
        },
        obterPontoDOMNoMapa() { return null; },
        criarRangeDOMAPartirDeIndices() { return null; }
    });

    const NULL_FILTROS = Object.freeze({
        get converterCabecalhoPjeAtivo() { return true; },
        set converterCabecalhoPjeAtivo(_) { },
        aplicarFiltro1DadosLixo(t) { return String(t || ''); },
        unificarLinhasComEspacamentoAntiTruncamento(t) { return String(t || '').trim(); },
        aplicarFiltro3InformacoesELinhas(t) { return String(t || '').trim(); },
        higienizarTextoParaCopia(t) { return String(t || '').trim(); },
        escaparTextoHtmlBasico(s) { return String(s || ''); },
        obterAncestralBlocoLinhaFormatacao(el) { return el; },
        extrairFormatosBasicosDoElementoVivo() { return { b: false, i: false, u: false, s: false, sup: false, sub: false }; },
        construirHtmlFormatacaoBasica() { return ''; },
        extrairTextoPuroSanitizado(origem) { return typeof origem === 'string' ? origem : (origem && origem.toString ? origem.toString() : ''); },
        limparPropriedadesWordEMso(h) { return String(h || ''); },
        sanitizarEstilosCssSempreSemFonte(s) { return String(s || ''); },
        preSanitizarDomBase() { return typeof document !== 'undefined' ? document.createElement('div') : null; },
        construirHtmlNivel1Basico() { return ''; },
        construirHtmlNivel2Intermediario() { return ''; },
        construirHtmlNivel3Avancado() { return ''; },
        construirHtmlNivel4Estendido() { return ''; },
        normalizarNivelFiltro() { return 'basico'; },
        converterNivelFiltroParaIndice() { return 1; },
        converterIndiceParaNivelFiltro() { return 'basico'; },
        aplicarFiltroHtmlPorNivel() { return ''; },
        envolverHtmlComResetDeCursorParaWord(c) { return String(c || ''); }
    });

    const NULL_VISUAL = Object.freeze({
        converterHexParaRgbaFlash() { return { hex: '#0d9488', rgba: 'rgba(13, 148, 136, 0.28)' }; },
        limparFlashBorderImediatamente() { },
        limparAvisosAuditoriaEWikiImediatamente() { },
        agendarRetiradaFlashAposDesselecao() { },
        calcularLinhasDoRange() { return []; },
        agruparLinhasEmBlocos() { return []; },
        dispararFlashBorderVisual() { },
        projetarMiniTipGlobal() { }
    });

    const NULL_VALIDADORES = Object.freeze({
        get validadorFlutuante() { return null; },
        set validadorFlutuante(_) { },
        isTextoCampoEstruturadoForense() { return false; },
        verificarProtecaoTamanhoMinimoInterface() { return true; },
        localizarBlocoForenseAutoSelecionavelEmInterface() { return null; }
    });

    const NULL_PLACEHOLDERS = Object.freeze({
        get modo() { return 'desabilitado'; },
        set modo(_) { },
        get ativo() { return false; },
        set ativo(_) { },
        definirModo() { },
        localizarCampoSimbolosSobCursor() { return null; },
        tratarCliqueEmEditorMultilinhaSemCopia() { return false; }
    });

    const NULL_ESTAGIO1 = Object.freeze({
        expandirUnidadeAtomicaEstagio1() { return null; },
        eAlfanumericoUnicode() { return false; },
        eSimboloRepetivel() { return false; }
    });

    const NULL_ESTAGIO2 = Object.freeze({
        tentarExpandirPadraoComposto() { return null; },
        extrairPalavraSobCursor() { return ''; },
        tentarExpandirBlocoMaiusculasComQuebraSuave() { return null; },
        tentarExpandirBlocoFormatadoDestaque() { return null; },
        linhaEhTodaMaiuscula() { return false; }
    });

    const NULL_ESTAGIO3 = Object.freeze({
        expandirFraseAtePontuacaoEstagio3() { return null; },
        expandirSentencaCompletaAtePonto() { return null; },
        tentarExpandirSentencaPorDoisPontos() { return null; }
    });

    const NULL_ESTAGIO4 = Object.freeze({
        tentarExpandirDelimitadoresSimetricos() { return null; }
    });

    const NULL_ESTAGIO5 = Object.freeze({
        delimitarParagrafoLocalizado() { return null; },
        resolverSelecaoTriploClique() { return null; }
    });

    const NULL_ESTAGIO6 = Object.freeze({
        get acumulador() { return null; },
        set acumulador(_) { },
        isCelulaTabelaDadosLeitura() { return false; },
        obterLinhaTabelaAncestral() { return null; },
        obterCelulaTabelaAncestral() { return null; },
        acumularSelecaoTabela() { return false; }
    });

    const NULL_PADROES_COPIA = Object.freeze({
        obterCatalogoPadroesCopia() { return []; },
        ehTextoBlocoMultiSegmento() { return false; },
        aplicarLimpezaNumericaComTravaAlfabetica() { return null; },
        identificarGrupoPadraoNoTexto() { return null; },
        verificarSeTextoEhBlocoOuPalavraUnica(t) { return Boolean(t && !/\s/.test(String(t).trim())); }
    });

    const NULL_FILTROS_TEXTO = Object.freeze({
        converterCabecalhoPjeAtivo: true,
        aplicarPreHigienizacaoTexto(t) { return String(t || ''); },
        aplicarFiltro1DadosLixo(t) { return String(t || ''); },
        unificarLinhasComEspacamentoAntiTruncamento(t) { return String(t || '').trim(); },
        aplicarFiltro3InformacoesELinhas(t) { return String(t || '').trim(); },
        aplicarPosLimpezaDefensiva(t) { return String(t || '').trim(); },
        higienizarTextoParaCopia(t) { return String(t || '').trim(); }
    });

    class ModuloCopia {
        #geometria;
        #filtrosTexto;
        #filtrosHtml;
        #filtros;
        #padroesCopia;
        #visual;
        #validadores;
        #placeholders;
        #estagio1;
        #estagio2;
        #estagio3;
        #estagio4;
        #estagio5;
        #estagio6;
        #acumulador;
        #validadorFlutuante;
        #comportamentoDom = null;
        #progressao = null;
        #copiar = null;
        #monitorDom = null;

        constructor(opcoes = {}) {
            const C_EXT = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};

            this.#geometria = opcoes.geometria || (typeof window !== 'undefined' && window.JusGovGeometriaDOM ? new window.JusGovGeometriaDOM() : NULL_GEOMETRIA);
            this.#filtrosTexto = opcoes.filtrosTexto || (typeof window !== 'undefined' && window.JusGovFiltrosTextoCopia ? new window.JusGovFiltrosTextoCopia() : NULL_FILTROS_TEXTO);
            this.#filtrosHtml = opcoes.filtrosHtml || (typeof window !== 'undefined' && window.JusGovFiltrosHtmlProgressivos ? new window.JusGovFiltrosHtmlProgressivos({ filtrosTexto: this.#filtrosTexto }) : NULL_FILTROS);
            this.#filtros = opcoes.filtros || (typeof window !== 'undefined' && window.JusGovFiltrosHtml ? new window.JusGovFiltrosHtml({ filtrosTexto: this.#filtrosTexto, filtrosHtml: this.#filtrosHtml }) : NULL_FILTROS);
            this.#padroesCopia = opcoes.padroesCopia || (typeof window !== 'undefined' && window.JusGovPadroesCopia ? new window.JusGovPadroesCopia(C_EXT) : NULL_PADROES_COPIA);
            this.#visual = opcoes.visual || (typeof window !== 'undefined' && window.JusGovFeedbackVisual ? new window.JusGovFeedbackVisual() : NULL_VISUAL);
            this.#validadorFlutuante = opcoes.validadorFlutuante || opcoes.avisoFlutuante ||
                (typeof window !== 'undefined' && window.JusGovValidadorAtivo) ||
                (typeof window !== 'undefined' && window.JusGovAvisoFlutuante ? new window.JusGovAvisoFlutuante() : null);
            this.#acumulador = opcoes.acumulador || (typeof window !== 'undefined' && window.JusGovAcumulador ? new window.JusGovAcumulador() : null);

            this.#validadores = opcoes.validadores || (typeof window !== 'undefined' && window.JusGovValidadoresForenses ? new window.JusGovValidadoresForenses(this.#validadorFlutuante) : NULL_VALIDADORES);
            this.#placeholders = opcoes.placeholders || (typeof window !== 'undefined' && window.JusGovPlaceholdersMinutas ? new window.JusGovPlaceholdersMinutas('placeholders') : NULL_PLACEHOLDERS);

            this.#estagio1 = opcoes.estagio1 || (typeof window !== 'undefined' && window.JusGovEstagioUnidadeAtomica ? new window.JusGovEstagioUnidadeAtomica(C_EXT) : NULL_ESTAGIO1);
            this.#estagio2 = opcoes.estagio2 || (typeof window !== 'undefined' && window.JusGovEstagioExpressoes ? new window.JusGovEstagioExpressoes(C_EXT) : NULL_ESTAGIO2);
            this.#estagio3 = opcoes.estagio3 || (typeof window !== 'undefined' && window.JusGovEstagioSentencas ? new window.JusGovEstagioSentencas(C_EXT) : NULL_ESTAGIO3);
            this.#estagio4 = opcoes.estagio4 || (typeof window !== 'undefined' && window.JusGovEstagioDelimitadores ? new window.JusGovEstagioDelimitadores(C_EXT) : NULL_ESTAGIO4);
            this.#estagio5 = opcoes.estagio5 || (typeof window !== 'undefined' && window.JusGovEstagioParagrafos ? new window.JusGovEstagioParagrafos(C_EXT) : NULL_ESTAGIO5);
            this.#estagio6 = opcoes.estagio6 || (typeof window !== 'undefined' && window.JusGovEstagioTabelas ? new window.JusGovEstagioTabelas(this.#acumulador) : NULL_ESTAGIO6);

            if (typeof window !== 'undefined') {
                window.JusGovEstagioUnidadeAtomicaInstancia = this.#estagio1;
                window.JusGovEstagioExpressoesInstancia = this.#estagio2;
                window.JusGovValidadorAtivo = this.#validadorFlutuante;
            }
        }

        static get NULL_OBJECTS() {
            return Object.freeze({
                geometria: NULL_GEOMETRIA,
                filtros: NULL_FILTROS,
                filtrosTexto: NULL_FILTROS_TEXTO,
                padroesCopia: NULL_PADROES_COPIA,
                visual: NULL_VISUAL,
                validadores: NULL_VALIDADORES,
                placeholders: NULL_PLACEHOLDERS,
                estagio1: NULL_ESTAGIO1,
                estagio2: NULL_ESTAGIO2,
                estagio3: NULL_ESTAGIO3,
                estagio4: NULL_ESTAGIO4,
                estagio5: NULL_ESTAGIO5,
                estagio6: NULL_ESTAGIO6
            });
        }

        get geometria() { return this.#geometria; }
        get filtros() { return this.#filtros; }
        get filtrosTexto() { return this.#filtrosTexto; }
        get filtrosHtml() { return this.#filtrosHtml; }
        get padroesCopia() { return this.#padroesCopia; }
        get visual() { return this.#visual; }
        get validadores() { return this.#validadores; }
        get placeholders() { return this.#placeholders; }
        get estagio1() { return this.#estagio1; }
        get estagio2() { return this.#estagio2; }
        get estagio3() { return this.#estagio3; }
        get estagio4() { return this.#estagio4; }
        get estagio5() { return this.#estagio5; }
        get estagio6() { return this.#estagio6; }
        get acumulador() { return this.#acumulador; }
        get validadorFlutuante() { return this.#validadorFlutuante; }
        get comportamentoDom() { return this.#comportamentoDom; }
        get progressao() { return this.#progressao; }
        get copiar() { return this.#copiar; }
        get monitorDom() { return this.#monitorDom; }

        /* ADR-134 / BUG-208.2: Sinaliza trabalho efetivo (nao-idle) da fachada mod-copia */
        registrarTrabalhoCopia(acao = 'copia_operacao', detalhe = '') {
            try {
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.registrarTrabalhoModulo === 'function') {
                    JusGovBaseModulo.registrarTrabalhoModulo('mod_copia', acao, detalhe);
                }
            } catch (_) { }
        }

        registrarSubmodulosRuntime(mapa = {}) {
            if (!mapa || typeof mapa !== 'object') return;
            if (mapa.comportamentoDom) this.#comportamentoDom = mapa.comportamentoDom;
            if (mapa.progressaoSelecao) this.#progressao = mapa.progressaoSelecao;
            if (mapa.gerenciadorCopia) this.#copiar = mapa.gerenciadorCopia;
            if (mapa.monitorDom) this.#monitorDom = mapa.monitorDom;
        }

        obterMotorIntegrado() {
            return (typeof window !== 'undefined')
                ? (window.JusGovCopiaSelecionar || window.JusGovMotorSelecaoTeste || null)
                : null;
        }

        /**
         * Simula o clique em texto puro avaliando os estágios de expansão contextual.
         */
        simularCliqueEmTexto(texto, idxZeroBased, numCliques = 1, ehAlt = false) {
            if (typeof texto !== 'string' || texto.length === 0) return '';
            if (idxZeroBased < 0 || idxZeroBased >= texto.length) return '';

            const mapaSimulado = {
                bloco: null,
                texto,
                idxCursor: idxZeroBased,
                deslocamentoJanela: 0,
                segmentos: [],
                tamanhoTotalBloco: texto.length
            };

            const motorBase = (typeof window !== 'undefined')
                ? (window.JusGovCopiaSelecionar || window.JusGovMotorSelecaoTeste)
                : null;
            if (motorBase && typeof motorBase.simularCliqueEmTexto === 'function') {
                return motorBase.simularCliqueEmTexto(texto, idxZeroBased, numCliques, ehAlt);
            }
            return '';
        }
    }

    Object.freeze(ModuloCopia.prototype);
    window.JusGovModuloCopia = Object.freeze(ModuloCopia);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_copia";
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
            origem: "src/mod-copia/mod-copia.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
