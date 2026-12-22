/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-politica-selecao.js
- Hash: 6591f4c25d2ce5cb15e223ea92bcebe2
- Sign: 376c4d492f562677f9f2a9b50eb84e1fa9550d132d3e8a4667d1ca44e8898e73
- ============================================================================ */

/*
 * MÓDULO: MOD-COPIA - Política de Resolução de Expansão Base e Mudança Global de Seleção
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-politica-selecao.js
 * - Classe Exportada: CopiaPoliticaSelecao (window.JusGovCopiaPoliticaSelecao)
 * - Herança: extends BaseModulo (src/lib/lib-base-modulo.js)
 * - Null Object: JusGovCopiaPoliticaSelecao.NULL_OBJECT
 * - Métodos Públicos: resolverIndicesExpansaoBase(mapa, idxCursor, numCliques, opcoes),
 *     obterRangePalavraOuBlocoNoPonto(clientX, clientY), calcularAssinaturaSelecao(sel),
 *     tratarMudancaSelecaoGlobal(winAlvo)
 * - Regras / Seções: ENG-00 (Prioridade -1), ARQ-10 (Fase 2A - Seção 6.280), BUG-39, BUG-128
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovCopiaPoliticaSelecao = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const gGlobal = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : {});
    const BasePai = (typeof gGlobal.JusGovBaseModulo === 'function')
        ? gGlobal.JusGovBaseModulo
        : class {
            constructor() { }
            destruir() { return true; }
        };

    const NULL_POLITICA = Object.freeze({
        resolverIndicesExpansaoBase: () => null,
        obterRangePalavraOuBlocoNoPonto: () => null,
        calcularAssinaturaSelecao: () => '',
        tratarMudancaSelecaoGlobal: () => undefined
    });

    class CopiaPoliticaSelecao extends BasePai {
        #deps = {};
        #seqMutexGlobal = 0;
        #timerResetMutexGlobal = 0;

        constructor(deps = {}) {
            super('CopiaPoliticaSelecao');
            this.#deps = deps && typeof deps === 'object' ? deps : {};
        }

        static get NULL_OBJECT() {
            return NULL_POLITICA;
        }

        resolverIndicesExpansaoBase(mapa, idxCursor, numCliques = 1, opcoes = {}) {
            if (!mapa || typeof mapa.texto !== 'string' || typeof idxCursor !== 'number') return null;
            const d = this.#deps;
            const texto = mapa.texto;
            const apenasBlocoOuAtomica = Boolean(opcoes && opcoes.apenasBlocoOuAtomica);

            if (numCliques >= 3 && !apenasBlocoOuAtomica) {
                const resTriplo = d.resolverSelecaoTriploClique(mapa, idxCursor);
                return {
                    resultadoIndices: resTriplo,
                    ehBlocoCompostoSelecionado: false
                };
            }

            const charNoCursor = texto[idxCursor] || '';
            const charAnterior = idxCursor > 0 ? texto[idxCursor - 1] : '';
            const clicouEmEspaco = d.eEspacoBranco(charNoCursor) ||
                (d.eEspacoBranco(charAnterior) && !d.eAlfanumericoUnicode(charNoCursor));
            const clicouEmDelimitadorOuAspas = d.eDelimitadorPar(charNoCursor) || d.eDelimitadorPar(charAnterior) ||
                d.eCaractereAspas(charNoCursor) || d.eCaractereAspas(charAnterior);

            const expandirComoDuplo = !apenasBlocoOuAtomica && (
                numCliques === 2 ||
                (Boolean(opcoes && opcoes.ehAlt) && numCliques === 1 && (clicouEmEspaco || clicouEmDelimitadorOuAspas))
            );

            let resultadoIndices = null;
            let ehBlocoCompostoSelecionado = false;

            if (expandirComoDuplo) {
                const blocoCompostoPrevio = opcoes ? opcoes.blocoCompostoPrevio : null;
                if (clicouEmDelimitadorOuAspas || clicouEmEspaco) {
                    resultadoIndices = d.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, true);
                }
                if (!resultadoIndices && !blocoCompostoPrevio) {
                    resultadoIndices = d.tentarExpandirPadraoComposto(texto, idxCursor, true, true);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idxCursor);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirBlocoFormatadoDestaque(mapa, idxCursor);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, true);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.expandirSentencaCompletaAtePonto(texto, idxCursor) || d.expandirFraseAtePontuacaoEstagio3(texto, idxCursor);
                }
            } else if (!apenasBlocoOuAtomica && clicouEmDelimitadorOuAspas) {
                resultadoIndices = d.tentarExpandirPadraoComposto(texto, idxCursor, true, false);
                /* BUG-39: Se clicou exatamente no caractere delimitador/aspas (ex.: ')' ao final de citação),
                 * só mantém match composto se ele efetivamente cobrir idxCursor (ex.: '(61) 3300-1000');
                 * se o match composto terminou ANTES de idxCursor (dropou ')'), delega aos delimitadores simétricos. */
                if (
                    resultadoIndices &&
                    (d.eDelimitadorPar(charNoCursor) || d.eCaractereAspas(charNoCursor)) &&
                    !(resultadoIndices.inicio <= idxCursor && idxCursor < resultadoIndices.fim)
                ) {
                    resultadoIndices = null;
                }
                if (resultadoIndices) ehBlocoCompostoSelecionado = true;
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, false);
                }
            } else if (!apenasBlocoOuAtomica && clicouEmEspaco) {
                /* Regra de bloco: espaco logo apos ":" liga o rotulo ao que vem depois -> sentenca inteira */
                resultadoIndices = d.tentarExpandirSentencaPorDoisPontos(texto, idxCursor);
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirPadraoComposto(texto, idxCursor, true, false);
                    if (resultadoIndices) ehBlocoCompostoSelecionado = true;
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idxCursor);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirBlocoFormatadoDestaque(mapa, idxCursor);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, false);
                }
                if (!resultadoIndices) {
                    resultadoIndices = d.expandirFraseAtePontuacaoEstagio3(texto, idxCursor);
                }
            } else {
                resultadoIndices = d.tentarExpandirPadraoComposto(texto, idxCursor, false, false);
                if (resultadoIndices) ehBlocoCompostoSelecionado = true;
                if (!resultadoIndices) {
                    resultadoIndices = d.expandirUnidadeAtomicaEstagio1(texto, idxCursor);
                }
            }

            return {
                resultadoIndices,
                ehBlocoCompostoSelecionado
            };
        }

        obterRangePalavraOuBlocoNoPonto(clientX, clientY) {
            const d = this.#deps;
            const ponto = d.obterPontoDoClique(clientX, clientY);
            if (!ponto) return null;

            const mapa = d.construirMapaTextoBlocoComJanela(ponto.no, ponto.offset);
            if (!mapa) return null;

            const base = this.resolverIndicesExpansaoBase(mapa, mapa.idxCursor, 1, { apenasBlocoOuAtomica: true });
            const resultadoIndices = base ? base.resultadoIndices : null;
            if (!resultadoIndices) return null;

            const range = d.criarRangeDOMAPartirDeIndices(mapa, resultadoIndices.inicio, resultadoIndices.fim);
            if (!range) return null;

            return {
                range,
                mapa,
                inicio: resultadoIndices.inicio,
                fim: resultadoIndices.fim
            };
        }

        calcularAssinaturaSelecao(sel) {
            try {
                if (!sel || sel.isCollapsed || sel.rangeCount === 0) return '';
                const r = sel.getRangeAt(0);
                const txt = (sel.toString() || '').trim();
                if (!txt) return '';
                return `${r.startOffset}_${r.endOffset}_${txt}`;
            } catch (_) {
                return '';
            }
        }

        tratarMudancaSelecaoGlobal(winAlvo) {
            const d = this.#deps;
            const win = winAlvo || window;
            if (!win || typeof win.getSelection !== 'function') return;

            /* BUG-128 (Seção 6.258): Saída imediata O(1) durante colagem interna ou dentro de documento
             * iframe de editor rico (CKEditor body.cke_editable / designMode). */
            if (window.__JUSGOV_COLAGEM_INTERNA_ATIVA__ || (win && win.__JUSGOV_COLAGEM_INTERNA_ATIVA__)) return;
            const agoraSelGlobal = Date.now();
            if (window.__JUSGOV_ULTIMA_COLAGEM_MEIO_TS__ && (agoraSelGlobal - window.__JUSGOV_ULTIMA_COLAGEM_MEIO_TS__) < 450) return;
            if (win && win.__JUSGOV_ULTIMA_COLAGEM_MEIO_TS__ && (agoraSelGlobal - win.__JUSGOV_ULTIMA_COLAGEM_MEIO_TS__) < 450) return;
            const docAlvo = (win && win.document) ? win.document : (typeof document !== 'undefined' ? document : null);
            if (d.ehDocumentoEditorRicoIsolado(docAlvo)) return;

            if (document.activeElement) {
                const tagAtiva = document.activeElement.tagName;
                if (tagAtiva === 'IFRAME') return;
                if (tagAtiva === 'EMBED' && !d.isAreaLeituraOuPdfConteudo(document.activeElement)) return;
            }

            if (winAlvo && winAlvo !== window && winAlvo.__JUSGOV_MOTOR_SELECAO_ATIVO__) return;

            try {
                const selReset = win.getSelection();
                if (!selReset || selReset.rangeCount === 0 || selReset.isCollapsed) {
                    d.setEstado({ ultimoRangeAssinaturaGlobal: '' });
                }
            } catch (_) { }

            const est = d.getEstado();
            if (est.selecaoSendoAplicadaPeloAddon) return;
            if (typeof document !== 'undefined' && d.isSelecaoOuElementoEmCampoEditavel(document.activeElement)) return;
            if (docAlvo && docAlvo !== document && d.isSelecaoOuElementoEmCampoEditavel(docAlvo.activeElement)) return;

            let topWin = window;
            try { if (window.top && window.top.document) topWin = window.top; } catch (_) { }
            if (topWin.__JUSGOV_MUTEX_SELECAO_GLOBAL__) return;

            if (est.timerDebounceSelecaoGlobal) {
                clearTimeout(est.timerDebounceSelecaoGlobal);
            }
            const timer = setTimeout(async () => {
                d.setEstado({ timerDebounceSelecaoGlobal: null });
                const estAtual = d.getEstado();
                if (estAtual.selecaoSendoAplicadaPeloAddon) return;
                if (typeof document !== 'undefined' && d.isSelecaoOuElementoEmCampoEditavel(document.activeElement)) return;
                if (topWin.__JUSGOV_MUTEX_SELECAO_GLOBAL__) return;
                if (estAtual.isMousePressionado) return;
                if (!d.verificarUrlPermitida()) return;

                const sel = (win && typeof win.getSelection === 'function') ? win.getSelection() : window.getSelection();
                if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
                    d.setEstado({ ultimoRangeAssinaturaGlobal: '' });
                    return;
                }
                const textoSel = (sel.toString() || '').trim();
                if (textoSel.length === 0) return;

                const range = sel.getRangeAt(0);
                if (!range) return;

                if (d.isSelecaoOuElementoEmCampoEditavel(range) || d.isSelecaoOuElementoEmCampoEditavel(document.activeElement)) return;
                const ctx = d.classificarContextoElementoAlvo(range.commonAncestorContainer);
                if (ctx === 'CAMPO_SIMPLES_EDITAVEL' || ctx === 'EDITOR_MULTILINHA_EDITAVEL') return;

                if (d.isComponenteBotaoOuFormularioEstrito(range.commonAncestorContainer)) return;
                if (!estAtual.teclasPressionadasAtivas.has('alt') && d.isComponenteSelecaoOuDropdown(range.commonAncestorContainer)) return;
                if (d.isElementoInterativoClicavelDireto(range.commonAncestorContainer)) {
                    const resBlocoSel = d.localizarBlocoForenseAutoSelecionavelEmInterface(textoSel, 0, 1, true);
                    if (!resBlocoSel || resBlocoSel.inicio !== 0 || resBlocoSel.fim < textoSel.length) return;
                }

                const assinatura = `${range.startOffset}_${range.endOffset}_${textoSel}`;
                if (assinatura === estAtual.ultimoRangeAssinaturaGlobal) return;
                d.setEstado({ ultimoRangeAssinaturaGlobal: assinatura });

                if (textoSel === estAtual.ultimaSelecaoManualTexto && (Date.now() - estAtual.ultimoTimestampSelecaoManual) < 1500) return;
                d.setEstado({ ultimaSelecaoManualTexto: textoSel, ultimoTimestampSelecaoManual: Date.now() });

                const rangeClone = range.cloneRange();
                if (!estAtual.teclasPressionadasAtivas.has('alt') && !estAtual.teclasPressionadasAtivas.has('control')) {
                    if (!d.verificarProtecaoTamanhoMinimoInterface(textoSel, range.commonAncestorContainer, false)) return;
                }

                /* COP-15: Cancela timer anterior e protege liberacao do mutex global com sequencia monotonica */
                const seqMutexAtual = ++this.#seqMutexGlobal;
                if (this.#timerResetMutexGlobal) {
                    clearTimeout(this.#timerResetMutexGlobal);
                    this.#timerResetMutexGlobal = 0;
                }
                topWin.__JUSGOV_MUTEX_SELECAO_GLOBAL__ = true;
                d.setEstado({ selecaoSendoAplicadaPeloAddon: true });
                try {
                    await d.aplicarSelecaoECopiar(rangeClone, false, null, { eraArrasto: false });
                } finally {
                    this.#timerResetMutexGlobal = setTimeout(() => {
                        this.#timerResetMutexGlobal = 0;
                        if (seqMutexAtual === this.#seqMutexGlobal) {
                            d.setEstado({ selecaoSendoAplicadaPeloAddon: false });
                            topWin.__JUSGOV_MUTEX_SELECAO_GLOBAL__ = false;
                        }
                    }, 300);
                }
            }, 120);
            d.setEstado({ timerDebounceSelecaoGlobal: timer });
        }
    }

    Object.freeze(CopiaPoliticaSelecao.prototype);
    return Object.freeze(CopiaPoliticaSelecao);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_politica_selecao";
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
            origem: "src/mod-copia/copia-politica-selecao.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
