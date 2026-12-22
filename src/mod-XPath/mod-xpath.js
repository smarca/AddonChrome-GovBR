/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/mod-xpath.js
- Hash: e2887ceaa842624e247fef5a04fc1e81
- Sign: c66fd017a1e9785f37ceb297977a67647e6f91622ec4594ae77a1a55797e48d2
- ============================================================================ */

/*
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
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovModuloXPath = fabrica();
        /* Garante ouvinte ativo de captura em qualquer guia/iframe mesmo sem Copia Inteligente inicializada */
        if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.__JUSGOV_MODULO_XPATH_INST__ && typeof raiz.JusGovModuloXPath === 'function') {
            try { window.__JUSGOV_MODULO_XPATH_INST__ = new raiz.JusGovModuloXPath(); } catch (_) { }
        }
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
                /* Oculta imediatamente o overlay fixado ao pressionar qualquer nova tecla que nao seja modificadora pura nem PrintScreen */
                const k = String(e.key || '');
                const ehSoMod = (k === 'Control' || k === 'Alt' || k === 'Shift' || k === 'Meta' || k === 'PrintScreen');
                if (!ehSoMod && !ehCtrlAltShift && (this.#regrasEInspetor.temPainelInspetorVisivel() || this._ancoraInspetorCongelado)) {
                    this._ancoraInspetorCongelado = null;
                    try { if (typeof window !== 'undefined') window.__JUSGOV_INSPETOR_ANCORA__ = null; } catch (_) { }
                    this.#regrasEInspetor.ocultarInspetorTempoReal();
                    this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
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
                /* Frente 4: Ao soltar Ctrl+Alt+Shift o overlay permanece fixo (viabilizando PrintScreen),
                 * ocultando apenas mediante novo clique de mouse ou pressionamento de nova tecla. */
                if (this.#regrasEInspetor.temPainelInspetorVisivel() || this._ancoraInspetorCongelado) {
                    return false;
                }
            } catch (_) { }
            return false;
        }

        tratarMouseDownGlobal(e, deps = {}) {
            if (!e) return false;
            const ehAtalhoBotaoDireito = Boolean(e.button === 2 && e.ctrlKey && e.altKey && e.shiftKey);
            if (!ehAtalhoBotaoDireito) {
                /* Frente 4: Qualquer novo clique fecha o overlay congelado do inspetor */
                if (this.#regrasEInspetor.temPainelInspetorVisivel() || this._ancoraInspetorCongelado) {
                    this._ancoraInspetorCongelado = null;
                    try { if (typeof window !== 'undefined') window.__JUSGOV_INSPETOR_ANCORA__ = null; } catch (_) { }
                    this.#regrasEInspetor.ocultarInspetorTempoReal();
                    this.#regrasEInspetor.notificarOutrosFramesOcultarInspetor();
                }
                return false;
            }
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
            try { if (typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.registrarTrabalhoModulo) JusGovBaseModulo.registrarTrabalhoModulo('mod_xpath', 'captura_objeto'); } catch (_) { }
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
                        const tokXp = (window.JusGovComunicador && typeof window.JusGovComunicador.derivarSubchaveModulo === 'function') ? window.JusGovComunicador.derivarSubchaveModulo('xpath') : '';
                        const msgEncXp = { __jusgov: true, tipo: 'JUSGOV_ENCERRAR_CAPTURA_OBJETO', secToken: tokXp };
                        try { window.top.postMessage(msgEncXp, '*'); } catch (_) { }
                        try {
                            Array.from(document.querySelectorAll('iframe, frame')).forEach((fr) => {
                                try { if (fr.contentWindow) fr.contentWindow.postMessage(msgEncXp, '*'); } catch (_) { }
                            });
                        } catch (_) { }
                    }
                } catch (_) { }
            };
            const voltarParaAbaOrigem = () => {
                const tabOrig = Number((opcoes && opcoes.abaOrigemId) || 0);
                const winOrig = Number((opcoes && opcoes.janelaOrigemId) || 0);
                if (tabOrig && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', { acao: 'JUSGOV_FOCAR_ABA_ORIGEM', tabId: tabOrig, windowId: winOrig }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
                                if (chrome.runtime) void chrome.runtime.lastError;
                                const atuais = Array.isArray(r && r.regrasMapeamentoElementos) ? r.regrasMapeamentoElementos : [];
                                const pRegXp = chrome.storage.sync.set({ regrasMapeamentoElementos: atuais.concat(novasRegras || []) });
                                if (pRegXp && typeof pRegXp.catch === 'function') pRegXp.catch(() => { });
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
                    const tokXpEsp = (window.JusGovComunicador && typeof window.JusGovComunicador.derivarSubchaveModulo === 'function') ? window.JusGovComunicador.derivarSubchaveModulo('xpath') : '';
                    if (tokXpEsp && evMsg.data.secToken !== tokXpEsp) return;
                    if (typeof this._fnLimparCapturaAtiva === 'function') this._fnLimparCapturaAtiva(false);
                    try {
                        Array.from(document.querySelectorAll('iframe, frame')).forEach((fr) => {
                            try { if (fr.contentWindow) fr.contentWindow.postMessage({ __jusgov: true, tipo: 'JUSGOV_ENCERRAR_CAPTURA_OBJETO', secToken: tokXpEsp }, '*'); } catch (_) { }
                        });
                    } catch (_) { }
                });
            }
            if (!document.getElementById(idEstiloCursor)) {
                const stCur = document.createElement('style');
                stCur.id = idEstiloCursor;
                stCur.setAttribute('data-jusgov-ignore', 'true');
                stCur.textContent = '* { cursor: crosshair !important; }';
                (document.head || document.documentElement).appendChild(stCur);
            }
            if (document.documentElement) document.documentElement.style.cursor = 'crosshair';
            /* Banner discreto na raiz HTML (apenas frame topo) indicando que o Modo Captura esta ativo */
            if (typeof window !== 'undefined' && window === window.top && document.documentElement && !document.getElementById('jusgov-banner-modo-captura')) {
                try {
                    const bnCap = document.createElement('div');
                    bnCap.id = 'jusgov-banner-modo-captura';
                    bnCap.setAttribute('data-jusgov-ignore', 'true');
                    bnCap.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483647;background:rgba(15,23,42,0.95);color:#f8fafc;border:1.5px solid #10b981;border-radius:999px;padding:7px 16px;font:600 12px/1.3 "Segoe UI",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);display:flex;align-items:center;gap:10px;pointer-events:auto;';
                    const txtBn = document.createElement('span');
                    txtBn.textContent = '🎯 Modo Captura Ativo · Clique no elemento desejado (ESC para cancelar)';
                    const btnCancBn = document.createElement('button');
                    btnCancBn.type = 'button';
                    btnCancBn.textContent = 'Cancelar';
                    btnCancBn.style.cssText = 'background:#334155;color:#f8fafc;border:1px solid #475569;border-radius:999px;padding:2px 9px;font-size:11px;cursor:pointer;';
                    btnCancBn.addEventListener('click', (evC) => { evC.preventDefault(); evC.stopPropagation(); limparCaptura(true); voltarParaAbaOrigem(); });
                    bnCap.appendChild(txtBn);
                    bnCap.appendChild(btnCancBn);
                    document.documentElement.appendChild(bnCap);
                } catch (_) { }
            }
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
                if (msg && msg.acao === 'JUSGOV_INSPETOR_CICLAR_TEMAS') {
                    /* Frente 3: Reaproveita o minipopup do inspetor para destacar objetos afetados pelos temas */
                    try {
                        const objs = Array.isArray(msg.objetos) ? msg.objetos : [];
                        const idx = (this._idxCicloTema || 0) % Math.max(1, objs.length);
                        this._idxCicloTema = idx + 1;
                        const item = objs[idx];
                        if (item && item.seletorAplicado) {
                            const no = document.querySelector(item.seletorAplicado);
                            if (no) {
                                const rect = no.getBoundingClientRect();
                                const cx = Math.max(20, Math.round(rect.left + rect.width / 2));
                                const cy = Math.max(20, Math.round(rect.top + rect.height / 2));
                                this.#regrasEInspetor.atualizarInspetorTempoReal(cx, cy, no);
                            }
                        }
                        if (typeof sendResponse === 'function') sendResponse({ ok: true, indice: idx });
                    } catch (_) {
                        if (typeof sendResponse === 'function') sendResponse({ ok: false });
                    }
                    return true;
                }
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

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_xpath";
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
            origem: "src/mod-XPath/mod-xpath.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
