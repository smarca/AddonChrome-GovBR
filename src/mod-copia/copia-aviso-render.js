/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-aviso-render.js
- Hash: ea07cfef6306ac28d4bafba85b29b766
- Sign: 880ebbb131673b8cc1e74edfeb6a5c7ff047c31f963b57d78a4d66b26794c7d0
- ============================================================================ */

/*
 * MÓDULO: Cópia - Renderização Segura e Projeção Visual do Cartão de Alerta
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-aviso-render.js
 * - Classe Exportada: CopiaAvisoRender (self.JusGovCopiaAvisoRender) extends BaseModulo
 * - Métodos Públicos: _p_definirHtmlSeguroNoCartao, _p_definirTextoComQuebrasNoCartao, projetarAlertaVisual, registrarOuvinteInteracaoParaMiniTip, removerOuvinteInteracaoParaMiniTip, ocultarMiniTipGlobal, projetarMiniTipGlobal, static instalarEm(proto)
 * - Regras / Seções: ENG-00, ARQ-10 (Seção 6.259), FEAT-169 (ADR-204), ROOT-22
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovCopiaAvisoRender = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_AVISO_RENDER = Object.freeze({
        _p_definirHtmlSeguroNoCartao: () => undefined,
        _p_definirTextoComQuebrasNoCartao: () => undefined,
        projetarAlertaVisual: () => undefined,
        projetarMiniTipGlobal: () => undefined,
        ocultarMiniTipGlobal: () => undefined
    });

    class CopiaAvisoRender extends Base {
        constructor() {
            super('CopiaAvisoRender');
        }

        static get NULL_OBJECT() { return NULL_AVISO_RENDER; }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(CopiaAvisoRender.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(CopiaAvisoRender.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        _p_definirHtmlSeguroNoCartao(htmlBruto) {
            if (!this.elementoCartaoAviso) return;
            const bruto = String(htmlBruto || '');
            if (!bruto) {
                this.elementoCartaoAviso.textContent = '';
                return;
            }
            if (typeof DOMParser === 'function') {
                try {
                    const doc = new DOMParser().parseFromString(bruto, 'text/html');
                    if (doc && doc.body) {
                        const bloqueados = doc.body.querySelectorAll('script, style, iframe, object, embed, svg, math, link, meta');
                        for (let i = 0; i < bloqueados.length; i++) bloqueados[i].remove();
                        const todos = doc.body.querySelectorAll('*');
                        for (let i = 0; i < todos.length; i++) {
                            const attrs = todos[i].attributes;
                            for (let a = attrs.length - 1; a >= 0; a--) {
                                const nome = attrs[a].name.toLowerCase();
                                const val = String(attrs[a].value || '').trim().toLowerCase();
                                if (nome.startsWith('on') || ((nome === 'href' || nome === 'src' || nome === 'action') && val.startsWith('javascript:'))) {
                                    todos[i].removeAttribute(attrs[a].name);
                                }
                            }
                        }
                        const frag = document.createDocumentFragment();
                        while (doc.body.firstChild) {
                            frag.appendChild(document.adoptNode(doc.body.firstChild));
                        }
                        this.elementoCartaoAviso.replaceChildren(frag);
                        return;
                    }
                } catch (_) { }
            }
            this.elementoCartaoAviso.textContent = bruto;
        }

        _p_definirTextoComQuebrasNoCartao(texto) {
            if (!this.elementoCartaoAviso) return;
            const bruto = String(texto || '');
            if (!bruto.includes('\n')) {
                this.elementoCartaoAviso.textContent = bruto.startsWith('[') ? bruto : `[!] ${bruto}`;
                return;
            }
            const linhas = bruto.split(/\r?\n/);
            const frag = document.createDocumentFragment();
            for (let i = 0; i < linhas.length; i++) {
                if (i > 0) frag.appendChild(document.createElement('br'));
                frag.appendChild(document.createTextNode(linhas[i]));
            }
            this.elementoCartaoAviso.replaceChildren(frag);
        }

        projetarAlertaVisual(range, mensagemOuResultado, destacarSelecaoAmarela = true, pontoMouseOpcional = null) {
            const duracaoConferenciaMs = (typeof this.tempoConferenciaDocumentosMs === 'number')
                ? this.tempoConferenciaDocumentosMs
                : this.tempoExibicaoMs;
            if (duracaoConferenciaMs === 0) return;
            if (!range || typeof range.getBoundingClientRect !== 'function') return;

            let rect = range.getBoundingClientRect();
            if (!rect || (rect.width === 0 && rect.height === 0)) {
                try {
                    const rectsLista = typeof range.getClientRects === 'function' ? range.getClientRects() : null;
                    if (rectsLista && rectsLista.length > 0) rect = rectsLista[0];
                } catch (_) { }
            }
            if (!rect || (rect.width === 0 && rect.height === 0)) return;

            const ctxUi = this._p_obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            const docUi = ctxUi.docUi || document;
            const ox = ctxUi.offsetX;
            const oy = ctxUi.offsetY;

            const FOLGA_CONTORNO_FLASH = 1;
            let boxTop = rect.top + oy;
            let boxBottom = rect.bottom + oy;
            let boxLeft = rect.left + ox;
            let boxRight = rect.right + ox;
            let refLeftFirst = rect.left + ox;

            try {
                const clientRects = typeof range.getClientRects === 'function' ? range.getClientRects() : null;
                if (clientRects && clientRects.length > 0) {
                    let minT = Infinity, maxB = -Infinity, minL = Infinity, maxR = -Infinity;
                    for (let i = 0; i < clientRects.length; i++) {
                        const r = clientRects[i];
                        if (!r || (r.width < 0.5 && r.height < 0.5)) continue;
                        if (r.top < minT) { minT = r.top; refLeftFirst = r.left + ox; }
                        if (r.bottom > maxB) maxB = r.bottom;
                        if (r.left < minL) minL = r.left;
                        if (r.right > maxR) maxR = r.right;
                    }
                    if (Number.isFinite(minT) && Number.isFinite(maxB)) {
                        boxTop = minT + oy; boxBottom = maxB + oy; boxLeft = minL + ox; boxRight = maxR + ox;
                    }
                }
            } catch (_) { }

            try {
                const containerFlash = document.getElementById('jusgov-flash-contour-container');
                if (containerFlash && containerFlash.children && containerFlash.children.length > 0) {
                    for (let f = 0; f < containerFlash.children.length; f++) {
                        const elF = containerFlash.children[f];
                        if (elF && elF.tagName !== 'svg' && typeof elF.getBoundingClientRect === 'function') {
                            const rf = elF.getBoundingClientRect();
                            if (rf && rf.width > 0 && rf.height > 0) {
                                if (rf.top + oy < boxTop) boxTop = rf.top + oy;
                                if (rf.bottom + oy > boxBottom) boxBottom = rf.bottom + oy;
                                if (rf.left + ox < boxLeft) boxLeft = rf.left + ox;
                                if (rf.right + ox > boxRight) boxRight = rf.right + ox;
                            }
                        }
                    }
                }
            } catch (_) { }

            const limiteSuperiorProibido = boxTop - FOLGA_CONTORNO_FLASH;
            const limiteInferiorProibido = boxBottom + FOLGA_CONTORNO_FLASH;

            this.limparAlertaVisual();
            this.garantirEstruturaShadowPopover();
            if (!this.elementoCartaoAviso || !this.elementoDestaqueAmarelo) return;

            const ehWiki = Boolean(mensagemOuResultado && typeof mensagemOuResultado === 'object' && mensagemOuResultado.ehWiki);
            const ehFeriado = Boolean(mensagemOuResultado && mensagemOuResultado.ehFeriado);
            const ehFimDeSemana = Boolean(mensagemOuResultado && mensagemOuResultado.ehFimDeSemana);
            const ehGenericoCinza = Boolean(mensagemOuResultado && mensagemOuResultado.ehGenericoCinza);

            /* FEAT-169: Cor diferenciada (violeta suave) exclusivamente para datas que sejam feriado */
            if (ehGenericoCinza) {
                this.elementoCartaoAviso.style.background = '#f1f5f9';
                this.elementoCartaoAviso.style.border = '1px solid #94a3b8';
                this.elementoCartaoAviso.style.color = '#1e293b';
                this.elementoCartaoAviso.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.16)';
            } else if (ehWiki && ehFeriado) {
                this.elementoCartaoAviso.style.background = '#faf5ff';
                this.elementoCartaoAviso.style.border = '1px solid #a855f7';
                this.elementoCartaoAviso.style.color = '#581c87';
                this.elementoCartaoAviso.style.boxShadow = '0 4px 14px rgba(147, 51, 234, 0.24)';
            } else if (ehWiki && ehFimDeSemana) {
                this.elementoCartaoAviso.style.background = '#f0f9ff';
                this.elementoCartaoAviso.style.border = '1px solid #0284c7';
                this.elementoCartaoAviso.style.color = '#075985';
                this.elementoCartaoAviso.style.boxShadow = '0 4px 14px rgba(2, 132, 199, 0.22)';
            } else if (ehWiki) {
                this.elementoCartaoAviso.style.background = '#f0fdf4';
                this.elementoCartaoAviso.style.border = '1px solid #22c55e';
                this.elementoCartaoAviso.style.color = '#166534';
                this.elementoCartaoAviso.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.18)';
            } else {
                this.elementoCartaoAviso.style.background = '#fef08a';
                this.elementoCartaoAviso.style.border = '1px solid #f59e0b';
                this.elementoCartaoAviso.style.color = '#9a3412';
                this.elementoCartaoAviso.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.22)';
            }

            const raizStyleSel = document.head || document.documentElement;
            if (destacarSelecaoAmarela && !ehWiki && raizStyleSel) {
                const antStyleSel = document.getElementById('jusgov-style-selecao-amarela');
                if (antStyleSel && antStyleSel.parentNode) antStyleSel.remove();
                const styleEl = document.createElement('style');
                styleEl.id = 'jusgov-style-selecao-amarela';
                styleEl.setAttribute('data-jusgov-ignore', 'true');
                styleEl.textContent = '::selection { background-color: #fef08a !important; color: #9a3412 !important; }';
                raizStyleSel.appendChild(styleEl);
                this.estiloSelecaoInjetado = styleEl;

                this.elementoDestaqueAmarelo.style.top = `${rect.top + oy - 1}px`;
                this.elementoDestaqueAmarelo.style.left = `${rect.left + ox - 1}px`;
                this.elementoDestaqueAmarelo.style.width = `${rect.width + 2}px`;
                this.elementoDestaqueAmarelo.style.height = `${rect.height + 2}px`;
                this.elementoDestaqueAmarelo.style.display = 'block';
            }

            if (mensagemOuResultado && typeof mensagemOuResultado === 'object' && mensagemOuResultado.html) {
                this._p_definirHtmlSeguroNoCartao(mensagemOuResultado.html);
            } else if (typeof mensagemOuResultado === 'string') {
                this._p_definirTextoComQuebrasNoCartao(mensagemOuResultado);
            } else {
                this.elementoCartaoAviso.textContent = `[!] ${mensagemOuResultado}`;
            }

            this.elementoCartaoAviso.style.visibility = 'hidden';
            this.elementoCartaoAviso.style.top = '0px';
            this.elementoCartaoAviso.style.left = '0px';
            this.elementoCartaoAviso.style.display = 'block';

            if (this.hospedeiroShadow && typeof this.hospedeiroShadow.showPopover === 'function') {
                try { this.hospedeiroShadow.showPopover(); } catch (_) { }
            }

            const rectCartaoMedido = this.elementoCartaoAviso.getBoundingClientRect();
            const textoRico = this.elementoCartaoAviso.innerHTML || this.elementoCartaoAviso.textContent || '';
            const qtdLinhasEstimada = Math.max(1, (textoRico.match(/<div|<br|\n/gi) || []).length);
            const alturaFallback = Math.max(26, 14 + (qtdLinhasEstimada * 16));
            const alturaMedidaReal = (rectCartaoMedido && rectCartaoMedido.height > 0) ? Math.ceil(rectCartaoMedido.height) : (this.elementoCartaoAviso.offsetHeight || 0);
            const alturaCartao = alturaMedidaReal > 0 ? alturaMedidaReal : alturaFallback;
            const larguraMedidaReal = (rectCartaoMedido && rectCartaoMedido.width > 0) ? Math.ceil(rectCartaoMedido.width) : (this.elementoCartaoAviso.offsetWidth || 0);
            const larguraCartao = larguraMedidaReal > 0 ? Math.max(larguraMedidaReal, 180) : 230;

            const vw = Math.max(winUi.innerWidth || 0, docUi.documentElement ? docUi.documentElement.clientWidth : 0, 320);
            const vh = Math.max(winUi.innerHeight || 0, docUi.documentElement ? docUi.documentElement.clientHeight : 0, 240);
            const MARGEM_JANELA = 8;
            const DISTANCIA_SEGURANCA_ABAIXO = 4;
            const DISTANCIA_SEGURANCA_SUPERIOR = 2;

            const refLeft = Number.isFinite(refLeftFirst) ? refLeftFirst : (Number.isFinite(boxLeft) ? boxLeft : MARGEM_JANELA);
            const leftPos = Math.max(MARGEM_JANELA, Math.min(refLeft, vw - larguraCartao - MARGEM_JANELA));

            this.elementoCartaoAviso.style.left = `${Math.round(leftPos)}px`;
            const alturaFinalCartao = Math.max(alturaCartao, this.elementoCartaoAviso.offsetHeight || 0, Math.ceil(this.elementoCartaoAviso.getBoundingClientRect().height || 0));

            const candidatoAbaixo = limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO;
            const candidatoAcima = limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR;
            const espacoAcima = limiteSuperiorProibido - MARGEM_JANELA;
            const espacoAbaixo = vh - limiteInferiorProibido - MARGEM_JANELA;

            const preferenciaPosicao = this.posicaoAvisosValidacao || 'abaixo';
            let topPos;
            if (preferenciaPosicao === 'abaixo') {
                if (candidatoAbaixo + alturaFinalCartao <= vh - MARGEM_JANELA) topPos = candidatoAbaixo;
                else if (candidatoAcima >= MARGEM_JANELA) topPos = candidatoAcima;
                else if (espacoAbaixo >= espacoAcima) topPos = Math.max(limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO, Math.min(candidatoAbaixo, vh - alturaFinalCartao - MARGEM_JANELA));
                else topPos = Math.max(MARGEM_JANELA, Math.min(candidatoAcima, limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR));
            } else {
                if (candidatoAcima >= MARGEM_JANELA) topPos = candidatoAcima;
                else if (candidatoAbaixo + alturaFinalCartao <= vh - MARGEM_JANELA) topPos = candidatoAbaixo;
                else if (espacoAbaixo >= espacoAcima) topPos = Math.max(limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO, Math.min(candidatoAbaixo, vh - alturaFinalCartao - MARGEM_JANELA));
                else topPos = Math.max(MARGEM_JANELA, Math.min(candidatoAcima, limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR));
            }

            const cardBottom = topPos + alturaFinalCartao;
            const sobrepoeVerticalmente = (topPos < limiteInferiorProibido) && (cardBottom > limiteSuperiorProibido);
            const sobrepoeHorizontalmente = (leftPos < (boxRight + FOLGA_CONTORNO_FLASH)) && ((leftPos + larguraCartao) > (boxLeft - FOLGA_CONTORNO_FLASH));
            if (sobrepoeVerticalmente && sobrepoeHorizontalmente) {
                if (preferenciaPosicao === 'abaixo') {
                    topPos = (candidatoAbaixo + alturaFinalCartao <= vh - MARGEM_JANELA || espacoAbaixo >= espacoAcima)
                        ? limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO
                        : Math.max(2, limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR);
                } else {
                    topPos = (espacoAcima >= alturaFinalCartao || espacoAcima >= espacoAbaixo)
                        ? Math.max(2, limiteSuperiorProibido - alturaFinalCartao - DISTANCIA_SEGURANCA_SUPERIOR)
                        : limiteInferiorProibido + DISTANCIA_SEGURANCA_ABAIXO;
                }
            }

            this.elementoCartaoAviso.style.top = `${Math.round(topPos)}px`;
            this.elementoCartaoAviso.style.visibility = 'visible';

            this.rangeAtivoAlerta = (typeof range.cloneRange === 'function') ? range.cloneRange() : range;
            this.destacarSelecaoAmarelaAtiva = Boolean(destacarSelecaoAmarela && !ehWiki);
            this.avisoVisivel = true;
            this.timestampCriacaoAviso = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();

            this.registrarOuvinteScrollAlerta();

            if (duracaoConferenciaMs > 0) {
                this.removerOuvinteInteracaoParaAlerta();
                this.temporizadorAlerta = setTimeout(() => { this.limparAlertaVisual(); }, duracaoConferenciaMs);
            } else if (duracaoConferenciaMs === -1) {
                this.registrarOuvinteInteracaoParaAlerta();
            }
        }

        registrarOuvinteInteracaoParaMiniTip() {
            this.removerOuvinteInteracaoParaMiniTip();
            const timestampInicioMiniTip = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
            const CARENCIA_GATILHO_MS = 180;

            const tratarKeyDownMiniTip = (e) => {
                if (!e) return;
                const agora = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
                const tecla = (e.key || '').toLowerCase();
                if (tecla === 'insert' || e.code === 'Insert') return;
                if ((agora - timestampInicioMiniTip) < CARENCIA_GATILHO_MS && (tecla === 'escape' || tecla === 'esc' || e.code === 'Escape')) return;
                this.ocultarMiniTipGlobal();
            };

            const tratarKeyUpMiniTip = (e) => {
                if (!e) return;
                const agora = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
                if ((agora - timestampInicioMiniTip) < CARENCIA_GATILHO_MS) return;
                const tecla = (e.key || '').toLowerCase();
                if (tecla === 'control' || tecla === 'alt' || tecla === 'shift' || tecla === 'meta' || tecla === 'altgraph') this.ocultarMiniTipGlobal();
            };

            const tratarMouseDownMiniTip = () => { this.ocultarMiniTipGlobal(); };
            const tratarHoverMiniTip = () => { this.ocultarMiniTipGlobal(); };

            const ctxUi = this._p_obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            const docUi = ctxUi.docUi || document;
            const tratarMouseMoveGlobalMiniTip = (e) => {
                if (!e || !this.elementoMiniTipGlobal || this.elementoMiniTipGlobal.style.display === 'none') return;
                const r = this.elementoMiniTipGlobal.getBoundingClientRect();
                if (r && r.width > 0 && r.height > 0) {
                    const mesmoTop = (!e.view || e.view === winUi);
                    const evX = e.clientX + (mesmoTop ? 0 : ctxUi.offsetX);
                    const evY = e.clientY + (mesmoTop ? 0 : ctxUi.offsetY);
                    if (evX >= r.left && evX <= r.right && evY >= r.top && evY <= r.bottom) this.ocultarMiniTipGlobal();
                }
            };

            const opts = { capture: true, passive: true };
            window.addEventListener('keydown', tratarKeyDownMiniTip, opts);
            document.addEventListener('keydown', tratarKeyDownMiniTip, opts);
            window.addEventListener('keyup', tratarKeyUpMiniTip, opts);
            document.addEventListener('keyup', tratarKeyUpMiniTip, opts);
            window.addEventListener('mousedown', tratarMouseDownMiniTip, opts);
            document.addEventListener('mousedown', tratarMouseDownMiniTip, opts);
            window.addEventListener('mousemove', tratarMouseMoveGlobalMiniTip, opts);
            if (winUi !== window) {
                winUi.addEventListener('keydown', tratarKeyDownMiniTip, opts);
                winUi.addEventListener('keyup', tratarKeyUpMiniTip, opts);
                winUi.addEventListener('mousedown', tratarMouseDownMiniTip, opts);
                winUi.addEventListener('mousemove', tratarMouseMoveGlobalMiniTip, opts);
            }
            if (docUi !== document) {
                docUi.addEventListener('keydown', tratarKeyDownMiniTip, opts);
                docUi.addEventListener('keyup', tratarKeyUpMiniTip, opts);
                docUi.addEventListener('mousedown', tratarMouseDownMiniTip, opts);
            }
            if (this.elementoMiniTipGlobal) {
                this.elementoMiniTipGlobal.addEventListener('mouseenter', tratarHoverMiniTip, { passive: true });
                this.elementoMiniTipGlobal.addEventListener('mousemove', tratarHoverMiniTip, { passive: true });
            }

            this.limparOuvintesInteracaoMiniTip = () => {
                window.removeEventListener('keydown', tratarKeyDownMiniTip, opts);
                document.removeEventListener('keydown', tratarKeyDownMiniTip, opts);
                window.removeEventListener('keyup', tratarKeyUpMiniTip, opts);
                document.removeEventListener('keyup', tratarKeyUpMiniTip, opts);
                window.removeEventListener('mousedown', tratarMouseDownMiniTip, opts);
                document.removeEventListener('mousedown', tratarMouseDownMiniTip, opts);
                window.removeEventListener('mousemove', tratarMouseMoveGlobalMiniTip, opts);
                if (winUi !== window) {
                    winUi.removeEventListener('keydown', tratarKeyDownMiniTip, opts);
                    winUi.removeEventListener('keyup', tratarKeyUpMiniTip, opts);
                    winUi.removeEventListener('mousedown', tratarMouseDownMiniTip, opts);
                    winUi.removeEventListener('mousemove', tratarMouseMoveGlobalMiniTip, opts);
                }
                if (docUi !== document) {
                    docUi.removeEventListener('keydown', tratarKeyDownMiniTip, opts);
                    docUi.removeEventListener('keyup', tratarKeyUpMiniTip, opts);
                    docUi.removeEventListener('mousedown', tratarMouseDownMiniTip, opts);
                }
                if (this.elementoMiniTipGlobal) {
                    this.elementoMiniTipGlobal.removeEventListener('mouseenter', tratarHoverMiniTip);
                    this.elementoMiniTipGlobal.removeEventListener('mousemove', tratarHoverMiniTip);
                }
                this.limparOuvintesInteracaoMiniTip = null;
            };
        }

        removerOuvinteInteracaoParaMiniTip() {
            if (typeof this.limparOuvintesInteracaoMiniTip === 'function') this.limparOuvintesInteracaoMiniTip();
        }

        ocultarMiniTipGlobal() {
            try {
                const uiTela = this._p_obterUiTela();
                if (uiTela && typeof uiTela.ocultarNaTela === 'function') uiTela.ocultarNaTela();
            } catch (_) { }
            this.removerOuvinteInteracaoParaMiniTip();
            if (this.temporizadorMiniTip) { clearTimeout(this.temporizadorMiniTip); this.temporizadorMiniTip = null; }
            if (this.elementoMiniTipGlobal) this.elementoMiniTipGlobal.style.display = 'none';
            if (!this.elementoCartaoAviso || this.elementoCartaoAviso.style.display === 'none') {
                this.avisoVisivel = false;
                if (this.hospedeiroShadow && typeof this.hospedeiroShadow.hidePopover === 'function') {
                    try { this.hospedeiroShadow.hidePopover(); } catch (_) { }
                }
            }
        }

        projetarMiniTipGlobal(mensagem, corBorda = '#3b82f6', duracaoOpcionalMs = null) {
            if (this.tempoExibicaoMs === 0 && duracaoOpcionalMs === null) return;
            const duracaoEfetivaMs = (typeof duracaoOpcionalMs === 'number' && duracaoOpcionalMs > 0)
                ? duracaoOpcionalMs
                : ((typeof this.tempoExibicaoMs === 'number') ? this.tempoExibicaoMs : -1);

            const renderizarFallbackLocalMiniTip = () => {
                this.garantirEstruturaShadowPopover();
                if (!this.elementoMiniTipGlobal) return;
                this.removerOuvinteInteracaoParaMiniTip();
                if (this.temporizadorMiniTip) { clearTimeout(this.temporizadorMiniTip); this.temporizadorMiniTip = null; }
                this.elementoMiniTipGlobal.textContent = mensagem;
                this.elementoMiniTipGlobal.style.borderColor = corBorda;
                this.elementoMiniTipGlobal.style.display = 'block';
                if (this.hospedeiroShadow && typeof this.hospedeiroShadow.showPopover === 'function') {
                    try { this.hospedeiroShadow.showPopover(); } catch (_) { }
                }
                const agora = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
                this.avisoVisivel = true;
                this.timestampCriacaoAviso = agora;
                this.timestampCriacaoMiniTip = agora;
                if (duracaoEfetivaMs > 0) {
                    this.removerOuvinteInteracaoParaMiniTip();
                    this.temporizadorMiniTip = setTimeout(() => { this.ocultarMiniTipGlobal(); }, duracaoEfetivaMs);
                } else if (duracaoEfetivaMs === -1) {
                    this.registrarOuvinteInteracaoParaMiniTip();
                }
            };

            const ehHeadless = (typeof window !== 'undefined' && Boolean(window.__TESTE_HEADLESS__));
            const uiTela = !ehHeadless ? this._p_obterUiTela() : null;
            if (uiTela && typeof uiTela.exibirNaTela === 'function') {
                try {
                    const agoraTela = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
                    this.avisoVisivel = true;
                    this.timestampCriacaoAviso = agoraTela;
                    this.timestampCriacaoMiniTip = agoraTela;
                    const promTela = uiTela.exibirNaTela({ mensagem: String(mensagem || ''), corBorda, duracaoMs: duracaoEfetivaMs, posicao: 'topo_centro', owner: 'copia', moduloId: 'copia' });
                    if (promTela && typeof promTela.then === 'function') {
                        promTela.then((ok) => { if (ok === false) renderizarFallbackLocalMiniTip(); }).catch(() => { renderizarFallbackLocalMiniTip(); });
                    }
                    return;
                } catch (_) { }
            }
            renderizarFallbackLocalMiniTip();
        }
    }

    Object.freeze(CopiaAvisoRender.prototype);
    return Object.freeze(CopiaAvisoRender);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_aviso_render";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), ehBugProprio: !(detalhes && detalhes.ehBugProprio === false), mensagem: msg, motivo: msg, eventHash, eventoUid }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try { chrome.runtime.sendMessage(Object.assign({ acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO' }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/mod-copia/copia-aviso-render.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
