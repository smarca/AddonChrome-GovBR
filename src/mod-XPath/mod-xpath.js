/* ==========================================================================
 * ARQUIVO: src/mod-XPath/mod-xpath.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: MOD-XPATH - Fachada Global de Mapeamento Manual Avançado (XPath / CSS)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-XPath/mod-xpath.js
 * - Classe Exportada: ModuloXPath (window.JusGovModuloXPath)
 * - Null Objects: ModuloXPath.NULL_OBJECTS
 * - Métodos Públicos:
 *     obterRegrasEInspetor(), obterDialogo(), tratarMouseMoveGlobal(e),
 *     tratarMouseDownGlobal(e, deps), executarInspecaoECapturaSeletorUnico(el, deps),
 *     ocultarInspetorTempoReal(ignorarOrigemId), notificarOutrosFramesOcultarInspetor()
 * - Regras / Seções: ENG-00 (Prioridade -1), ENG-01 (Fachada + Null Object),
 *   ENG-02 (Módulo Independente src/mod-XPath/), FEAT-102 (Seção 6.260)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) MÓDULO GLOBAL INDEPENDENTE:
 *    Agrega `xpath-regras-inspetor.js` e `xpath-dialogo.js` em uma única fachada
 *    consumida externamente por `mod-copia` e qualquer outro módulo.
 * 2) PARIDADE ABSOLUTA ENTRE HOVER E CLIQUE (`Ctrl+Alt+Shift`):
 *    `tratarMouseDownGlobal(e, deps)` dispara no mesmo escopo global livre de
 *    `tratarMouseMoveGlobal(e)` (sem barreira de `verificarUrlPermitida()`), já no
 *    `mousedown`, usando o último elemento válido inspecionado caso o clique atinja
 *    o próprio cartão `#jusgov-inspetor-tempo-real`.
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovModuloXPath = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_REGRAS_INSPETOR = Object.freeze({
        carregarRegrasInternas: () => { },
        definirRegrasUsuario: () => { },
        obterRegrasUsuario: () => [],
        definirRegrasInternas: () => { },
        adicionarRegrasUsuario: () => [],
        limparCache: () => { },
        obterClassificacaoRegraCustomizada: () => null,
        obterDiagnosticoElemento: () => ({ tipo: 'textual', origem: 'padrao', resumo: '' }),
        ocultarInspetorTempoReal: () => { },
        notificarOutrosFramesOcultarInspetor: () => { },
        atualizarInspetorTempoReal: () => { },
        temPainelInspetorVisivel: () => false,
        obterIdFrameInspetor: () => 'null_frame',
        obterUltimoAlvoValidoInspecionado: () => null
    });

    const NULL_DIALOGO = Object.freeze({
        extrairCaminhoXPathAbsoluto: () => '',
        extrairCaminhoXPathRelativo: () => '',
        extrairSeletorCssSimplificado: () => '',
        extrairSeletorCssSimples: () => '',
        extrairSeletorCss2: () => '',
        fecharModal: () => { },
        abrirModal: () => { },
        executarInspecaoECapturaSeletorUnico: () => null
    });

    class ModuloXPath {
        #regrasEInspetor;
        #dialogo;

        constructor(opcoes = {}) {
            const g = (typeof window !== 'undefined') ? window : ((typeof self !== 'undefined') ? self : {});
            if (opcoes && opcoes.regrasEInspetor) {
                this.#regrasEInspetor = opcoes.regrasEInspetor;
            } else if (typeof g.JusGovRegrasEInspetor === 'function') {
                this.#regrasEInspetor = new g.JusGovRegrasEInspetor({
                    ehCampoEditavel: (opcoes && typeof opcoes.ehCampoEditavel === 'function') ? opcoes.ehCampoEditavel : (() => false)
                });
            } else {
                this.#regrasEInspetor = NULL_REGRAS_INSPETOR;
            }

            if (opcoes && opcoes.dialogo) {
                this.#dialogo = opcoes.dialogo;
            } else if (typeof g.JusGovDialogoMapeamentoRegra === 'function') {
                this.#dialogo = new g.JusGovDialogoMapeamentoRegra();
            } else {
                this.#dialogo = NULL_DIALOGO;
            }
            this._registrarOuvinteCapturaRuntime();
        }

        static get NULL_OBJECTS() {
            return Object.freeze({
                NULL_REGRAS_INSPETOR,
                NULL_DIALOGO
            });
        }

        obterRegrasEInspetor() {
            return this.#regrasEInspetor;
        }

        obterDialogo() {
            return this.#dialogo;
        }

        _resolverElementoRealPagina(docRef, x, y, candidatoInicial) {
            const ehInternoExt = (el) => Boolean(
                !el || el.nodeType !== 1 ||
                (typeof el.closest === 'function' && (
                    el.closest('#jusgov-modal-mapeamento-regra') ||
                    el.closest('#jusgov-inspetor-tempo-real') ||
                    el.closest('[data-jusgov-inspetor="true"]') ||
                    el.closest('[data-jusgov-ignore="true"]')
                ))
            );
            let el = (candidatoInicial && candidatoInicial.nodeType === 3) ? candidatoInicial.parentElement : candidatoInicial;
            if (el && !ehInternoExt(el)) return el;
            const doc = docRef || (typeof document !== 'undefined' ? document : null);
            if (doc && typeof doc.elementsFromPoint === 'function' && Number.isFinite(x) && Number.isFinite(y)) {
                try {
                    const pilha = doc.elementsFromPoint(x, y) || [];
                    for (let i = 0; i < pilha.length; i++) {
                        if (!ehInternoExt(pilha[i]) && pilha[i].tagName !== 'IFRAME' && pilha[i].tagName !== 'FRAME') {
                            return pilha[i];
                        }
                    }
                } catch (_) { }
            }
            return this.#regrasEInspetor.obterUltimoAlvoValidoInspecionado();
        }

        tratarTeclaModificadoraGlobal(e) {
            if (!e) return false;
            try {
                const ehCtrlAltShift = Boolean(e.ctrlKey && e.altKey && e.shiftKey);
                const ehCtrlShiftInsert = Boolean(e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 'Insert' || e.code === 'Insert'));
                if ((ehCtrlAltShift || ehCtrlShiftInsert) && this._ultMouse && this._ultMouse.alvo) {
                    const elValido = this._resolverElementoRealPagina(this._ultMouse.alvo.ownerDocument, this._ultMouse.x, this._ultMouse.y, this._ultMouse.alvo);
                    if (elValido) {
                        this._ancoraInspetorCongelado = { x: this._ultMouse.x, y: this._ultMouse.y };
                        this.#regrasEInspetor.atualizarInspetorTempoReal(this._ultMouse.x, this._ultMouse.y, elValido);
                        return true;
                    }
                }
            } catch (_) { }
            return false;
        }

        tratarMouseMoveGlobal(e) {
            if (!e) return false;
            try {
                const x = Number(e.clientX) || 0;
                const y = Number(e.clientY) || 0;
                this._ultMouse = { x, y, alvo: e.target || null };
                if (e.ctrlKey && e.altKey && e.shiftKey) {
                    this._ancoraInspetorCongelado = { x, y, ts: Date.now() };
                    const elAlvo = this._resolverElementoRealPagina(e.target && e.target.ownerDocument, x, y, e.target);
                    if (elAlvo) {
                        this.#regrasEInspetor.atualizarInspetorTempoReal(x, y, elAlvo);
                    }
                    return true;
                }
                const visLocal = this.#regrasEInspetor.temPainelInspetorVisivel();
                const ancGlobal = (typeof window !== 'undefined' && window.__JUSGOV_INSPETOR_ANCORA__) ? window.__JUSGOV_INSPETOR_ANCORA__ : null;
                const anc = this._ancoraInspetorCongelado || ancGlobal;
                if (visLocal) {
                    if (anc && Math.abs(x - anc.x) <= 12 && Math.abs(y - anc.y) <= 12) {
                        return false;
                    }
                    this._ancoraInspetorCongelado = null;
                    try { if (typeof window !== 'undefined') window.__JUSGOV_INSPETOR_ANCORA__ = null; } catch (_) { }
                    this.#regrasEInspetor.ocultarInspetorTempoReal();
                    this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                } else if (this._ancoraInspetorCongelado) {
                    const ancSub = this._ancoraInspetorCongelado;
                    if (Math.abs(x - ancSub.x) <= 12 && Math.abs(y - ancSub.y) <= 12) {
                        return false;
                    }
                    this._ancoraInspetorCongelado = null;
                    this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                }
            } catch (_) { }
            return false;
        }

        tratarMouseDownGlobal(e, deps = {}) {
            if (!e) return false;
            const ehAtalhoBotaoDireito = Boolean(e.button === 2 && e.ctrlKey && e.altKey && e.shiftKey);
            if (!ehAtalhoBotaoDireito) return false;
            try {
                const bruto = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
                if (bruto && typeof bruto.closest === 'function' && bruto.closest('#jusgov-modal-mapeamento-regra .jusgov-dmg-card')) {
                    return false;
                }
                if (e.__jusgovXPathAberto) return true;
                e.__jusgovXPathAberto = true;
                if (typeof window !== 'undefined') {
                    window.__jusgovUltimoModalXPathTs = Date.now();
                    try { if (window.top) window.top.__jusgovUltimoModalXPathTs = Date.now(); } catch (_) { }
                }
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }
                const docAlvo = (e.target && e.target.ownerDocument) || (typeof document !== 'undefined' ? document : null);
                if (docAlvo) {
                    const bloquearCtx = (evCtx) => {
                        evCtx.preventDefault();
                        evCtx.stopPropagation();
                    };
                    docAlvo.addEventListener('contextmenu', bloquearCtx, { capture: true, once: true });
                    setTimeout(() => { try { docAlvo.removeEventListener('contextmenu', bloquearCtx, true); } catch (_) { } }, 600);
                }
                const candidato = (deps && typeof deps.resolverAlvo === 'function') ? deps.resolverAlvo(e) : e.target;
                const salvo = this.#regrasEInspetor.obterUltimoAlvoValidoInspecionado();
                const alvo = this._resolverElementoRealPagina(docAlvo, e.clientX, e.clientY, candidato) || salvo;
                this._ancoraInspetorCongelado = null;
                this.#regrasEInspetor.ocultarInspetorTempoReal();
                this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                if (alvo) {
                    this.#dialogo.executarInspecaoECapturaSeletorUnico(alvo, deps);
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * FEAT-111: Ativa o Modo Captura de Objetos na página atual, abrindo a janela genérica
         * "Seletor de Objetos da Página (CSS / XPATH)" ao clicar no elemento desejado.
         */
        ativarModoCapturaObjeto(opcoes = {}, deps = {}) {
            if (typeof document === 'undefined' || !document.body) return false;
            const idEstiloCursor = 'jusgov-cursor-captura-style';
            let aoMoverCaptura = null;
            const limparCaptura = (propagarOutrosFrames = false) => {
                try {
                    const b = document.getElementById('jusgov-banner-modo-captura');
                    if (b) b.remove();
                    const stCur = document.getElementById(idEstiloCursor);
                    if (stCur) stCur.remove();
                    if (aoMoverCaptura) document.removeEventListener('mousemove', aoMoverCaptura, true);
                    document.removeEventListener('mousedown', aoClicarCaptura, true);
                    document.removeEventListener('keydown', aoTeclaCaptura, true);
                    this.#regrasEInspetor.ocultarInspetorTempoReal();
                    this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                    if (document.documentElement) document.documentElement.style.cursor = '';
                    if (document.body) document.body.style.cursor = '';
                    if (propagarOutrosFrames && typeof window !== 'undefined') {
                        try { window.top.postMessage({ __jusgov: true, tipo: 'JUSGOV_ENCERRAR_CAPTURA_OBJETO' }, '*'); } catch (_) { }
                        try {
                            Array.from(document.querySelectorAll('iframe, frame')).forEach((fr) => {
                                try { if (fr.contentWindow) fr.contentWindow.postMessage({ __jusgov: true, tipo: 'JUSGOV_ENCERRAR_CAPTURA_OBJETO' }, '*'); } catch (_) { }
                            });
                        } catch (_) { }
                    }
                } catch (_) { }
            };
            const voltarParaAbaOrigem = () => {
                const tabOrig = Number((opcoes && opcoes.abaOrigemId) || 0);
                const winOrig = Number((opcoes && opcoes.janelaOrigemId) || 0);
                if (tabOrig && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'JUSGOV_FOCAR_ABA_ORIGEM', tabId: tabOrig, windowId: winOrig }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            };
            const aoTeclaCaptura = (ev) => {
                if (ev && ev.key === 'Escape') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    limparCaptura(true);
                    voltarParaAbaOrigem();
                }
            };
            const aoClicarCaptura = (ev) => {
                if (!ev || ev.button !== 0) return;
                const alvo = ev.target && ev.target.nodeType === 3 ? ev.target.parentElement : ev.target;
                if (alvo && alvo.closest && alvo.closest('[data-jusgov-ignore="true"]')) return;
                ev.preventDefault();
                ev.stopPropagation();
                if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                limparCaptura(true);
                const modoDestino = String((opcoes && opcoes.modoDestino) || 'mapeamento');
                const depsCaptura = Object.assign({}, deps, {
                    modoDestino,
                    aoReselecionar: () => this.ativarModoCapturaObjeto(opcoes, deps),
                    aoCancelar: () => {
                        voltarParaAbaOrigem();
                    },
                    aoConfirmarObjeto: (payloadObj) => {
                        if (typeof opcoes.aoConfirmarObjeto === 'function') opcoes.aoConfirmarObjeto(payloadObj);
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            chrome.storage.local.set({
                                jusgovUltimoObjetoCapturado: Object.assign({ ts: Date.now(), modoDestino, contextoId: opcoes.contextoId || '', objetoId: opcoes.objetoId || '' }, payloadObj)
                            }).catch(() => { });
                        }
                        voltarParaAbaOrigem();
                    },
                    aoSalvarRegras: (novasRegras) => {
                        if (typeof deps.aoSalvarRegras === 'function') {
                            deps.aoSalvarRegras(novasRegras);
                        } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                            chrome.storage.sync.get(['regrasMapeamentoElementos'], (r) => {
                                const atuais = Array.isArray(r && r.regrasMapeamentoElementos) ? r.regrasMapeamentoElementos : [];
                                chrome.storage.sync.set({ regrasMapeamentoElementos: atuais.concat(novasRegras || []) });
                            });
                        }
                        voltarParaAbaOrigem();
                    }
                });
                if (alvo) this.#dialogo.executarInspecaoECapturaSeletorUnico(alvo, depsCaptura);
            };
            if (typeof this._fnLimparCapturaAtiva === 'function') {
                try { this._fnLimparCapturaAtiva(false); } catch (_) { }
            }
            this._fnLimparCapturaAtiva = limparCaptura;
            if (typeof window !== 'undefined' && !window.__JUSGOV_CAPTURA_MSG_LISTENER__) {
                window.__JUSGOV_CAPTURA_MSG_LISTENER__ = true;
                window.addEventListener('message', (evMsg) => {
                    if (!evMsg || !evMsg.data || evMsg.data.__jusgov !== true || evMsg.data.tipo !== 'JUSGOV_ENCERRAR_CAPTURA_OBJETO') return;
                    if (typeof this._fnLimparCapturaAtiva === 'function') this._fnLimparCapturaAtiva(false);
                    try {
                        Array.from(document.querySelectorAll('iframe, frame')).forEach((fr) => {
                            try { if (fr.contentWindow) fr.contentWindow.postMessage({ __jusgov: true, tipo: 'JUSGOV_ENCERRAR_CAPTURA_OBJETO' }, '*'); } catch (_) { }
                        });
                    } catch (_) { }
                });
            }
            if (!document.getElementById(idEstiloCursor)) {
                const stCur = document.createElement('style');
                stCur.id = idEstiloCursor;
                stCur.textContent = '* { cursor: crosshair !important; }';
                (document.head || document.documentElement).appendChild(stCur);
            }
            if (document.documentElement) document.documentElement.style.cursor = 'crosshair';
            if (document.body) document.body.style.cursor = 'crosshair';
            aoMoverCaptura = (ev) => {
                if (!ev) return;
                const x = Number(ev.clientX) || 0;
                const y = Number(ev.clientY) || 0;
                const elAlvo = this._resolverElementoRealPagina(ev.target && ev.target.ownerDocument, x, y, ev.target);
                if (elAlvo) {
                    this.#regrasEInspetor.atualizarInspetorTempoReal(x, y, elAlvo);
                }
            };
            document.addEventListener('mousemove', aoMoverCaptura, true);
            document.addEventListener('mousedown', aoClicarCaptura, true);
            document.addEventListener('keydown', aoTeclaCaptura, true);
            return true;
        }

        _registrarOuvinteCapturaRuntime() {
            if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage || typeof window === 'undefined' || window.__JUSGOV_XPATH_CAPTURA_LISTENER__) return;
            window.__JUSGOV_XPATH_CAPTURA_LISTENER__ = true;
            chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
                if (msg && msg.acao === 'JUSGOV_INICIAR_CAPTURA_OBJETO') {
                    const ok = this.ativarModoCapturaObjeto(msg);
                    if (typeof sendResponse === 'function') sendResponse({ ok });
                    return false;
                }
                return false;
            });
        }

        _tratarMouseDownLegado(e, deps = {}) {
            if (!e) return false;
            const ehAtalhoCliqueEsq = Boolean(e.button === 0 && e.ctrlKey && e.altKey && e.shiftKey);
            if (!ehAtalhoCliqueEsq) return false;
            try {
                if (e.__jusgovXPathAberto) return true;
                e.__jusgovXPathAberto = true;
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }

                let alvo = (deps && typeof deps.resolverAlvo === 'function') ? deps.resolverAlvo(e) : e.target;
                if (alvo && alvo.nodeType === 3) alvo = alvo.parentElement;
                const acertouInspetor = Boolean(
                    alvo && typeof alvo.closest === 'function' &&
                    (alvo.closest('#jusgov-inspetor-tempo-real') || alvo.closest('[data-jusgov-inspetor="true"]'))
                );
                if (acertouInspetor || !alvo) {
                    const salvo = this.#regrasEInspetor.obterUltimoAlvoValidoInspecionado();
                    if (salvo) alvo = salvo;
                }

                this.#regrasEInspetor.ocultarInspetorTempoReal();
                this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();

                if (alvo) {
                    this.#dialogo.executarInspecaoECapturaSeletorUnico(alvo, deps);
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        executarInspecaoECapturaSeletorUnico(el, deps = {}) {
            try {
                this.#regrasEInspetor.ocultarInspetorTempoReal();
                this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                return this.#dialogo.executarInspecaoECapturaSeletorUnico(el, deps);
            } catch (_) {
                return null;
            }
        }

        ocultarInspetorTempoReal(ignorarOrigemId = null) {
            return this.#regrasEInspetor.ocultarInspetorTempoReal(ignorarOrigemId);
        }

        notificarOutrosFramesOcultarInspetor() {
            return this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
        }
    }

    Object.freeze(ModuloXPath.prototype);
    return Object.freeze(ModuloXPath);
}));
