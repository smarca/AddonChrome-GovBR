/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/lib-seletor-dialogo.js
- Hash: b0c1bc5034f30d55fa24964cd63cbe43
- Sign: 941021a536b9f787e9ef07665831103d91cf927875c55f8b69cc1ed5fb200952
- ============================================================================ */

/*
 * MÓDULO: MOD-XPATH - Mapeamento Manual Avançado Global (Diálogo & Extração de Seletores)
 *
 * @MAPA-IA:
 * - Arquivo: src/lib-seletor/lib-seletor-dialogo.js
 * - Classe Exportada: DialogoMapeamentoRegra (window.JusGovDialogoMapeamentoRegra)
 * - Métodos Públicos: extrairCaminhoXPathAbsoluto(el), extrairCaminhoXPathRelativo(el),
 *   extrairSeletorCssSimplificado(el), extrairSeletorCssSimples(el), extrairSeletorCss2(el),
 *   construirTrilhaElementos(el), formatarTagDetalhada(el), gerarSugestoesSeletor(tipoSeletor, baseEl, valorPadrao, seletores),
 *   contarCorrespondenciasRegra(expressao, tipoSeletor), isRegraMuitoCurta(expressao), fecharModal(), abrirModal(baseEl, seletoresExtraidos, deps),
 *   executarInspecaoECapturaSeletorUnico(el, deps)
 * - Regras / Seções: Seção 6.132 (PACOTE-REFAT-COPIA / URGENTE-02), Seção 6.131 (XPath/CSS)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        const exp = fabrica();
        raiz.JusGovLibSeletorDialogo = exp;
        raiz.JusGovDialogoMapeamentoRegra = exp;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class DialogoMapeamentoRegra {
        _p_modalAberto = null;

        _obterDocumentoRaizUi() {
            const docLocal = typeof document !== 'undefined' ? document : null;
            if (!docLocal) return null;
            let w = typeof window !== 'undefined' ? window : docLocal.defaultView;
            while (w && w !== w.top) {
                try {
                    const p = w.parent;
                    if (!p || !p.document || !(p.document.documentElement || p.document.body)) break;
                    w = p;
                } catch (_) {
                    break;
                }
            }
            /* UI-15: Prioriza documentElement na raiz HTML sem exigir body */
            return (w && w.document && (w.document.documentElement || w.document.body)) ? w.document : docLocal;
        }

        _criarFolhaEstiloIsolada(docTarget = null) {
            const docRef = docTarget || this._obterDocumentoRaizUi() || document;
            const st = docRef.createElement('style');
            st.id = 'jusgov-estilo-dialogo-mapeamento';
            st.textContent = [
                '#jusgov-modal-mapeamento-regra { --dmg-bg: #ffffff; --dmg-surface: #f1f3f4; --dmg-input: #ffffff; --dmg-fg: #202124; --dmg-muted: #5f6368; --dmg-border: #dadce0; --dmg-primary: #1a73e8; position: fixed !important; inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 8px !important; border: none !important; outline: none !important; z-index: 2147483647 !important; isolation: isolate !important; pointer-events: auto !important; display: flex !important; align-items: center !important; justify-content: center !important; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important; font-size: 13px !important; line-height: 1.35 !important; letter-spacing: normal !important; text-align: left !important; color: var(--dmg-fg) !important; zoom: 1 !important; transform: none !important; color-scheme: light dark !important; }',
                '@media (prefers-color-scheme: dark) { #jusgov-modal-mapeamento-regra { --dmg-bg: #202124; --dmg-surface: #292a2d; --dmg-input: #171717; --dmg-fg: #e8eaed; --dmg-muted: #9aa0a6; --dmg-border: #3c4043; --dmg-primary: #8ab4f8; } }',
                '#jusgov-modal-mapeamento-regra:popover-open { position: fixed !important; inset: 0 !important; margin: 0 !important; z-index: 2147483647 !important; display: flex !important; }',
                '#jusgov-modal-mapeamento-regra *, #jusgov-modal-mapeamento-regra *::before, #jusgov-modal-mapeamento-regra *::after { box-sizing: border-box !important; text-transform: none !important; text-shadow: none !important; float: none !important; }',
                '#jusgov-modal-mapeamento-regra *:not([data-jusgov-ignore="true"]):not(option):not(style) { display: none !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-card { width: min(96vw, 840px) !important; max-width: calc(100vw - 16px) !important; max-height: calc(100vh - 16px) !important; margin: 0 !important; padding: 10px 14px !important; background: #0f172a !important; color: #f8fafc !important; border: 1px solid #334155 !important; border-radius: 12px !important; font-size: 13px !important; line-height: 1.35 !important; display: flex !important; flex-direction: column !important; gap: 6px !important; }',
                '#jusgov-modal-mapeamento-regra h3 { margin: 0 !important; padding: 0 !important; background: transparent !important; border: none !important; font-size: 13px !important; font-weight: 700 !important; line-height: 1.3 !important; color: #38bdf8 !important; }',
                '#jusgov-modal-mapeamento-regra label { width: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; background: transparent !important; border: none !important; color: #cbd5e1 !important; display: inline-block !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-chk { appearance: checkbox !important; -webkit-appearance: checkbox !important; width: 14px !important; height: 14px !important; min-width: 14px !important; min-height: 14px !important; max-width: 14px !important; max-height: 14px !important; margin: 2px 0 0 0 !important; padding: 0 !important; background: transparent !important; border: none !important; display: inline-block !important; flex: 0 0 auto !important; box-shadow: none !important; opacity: 1 !important; visibility: visible !important; position: static !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-textarea { appearance: none !important; width: 100% !important; min-width: 0 !important; max-width: 100% !important; min-height: 24px !important; max-height: 112px !important; resize: vertical !important; margin: 0 !important; padding: 2px 6px !important; color: #f8fafc !important; background: #0f172a !important; border: 1px solid #475569 !important; box-shadow: none !important; border-radius: 4px !important; display: block !important; opacity: 1 !important; visibility: visible !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-input { appearance: none !important; width: 100% !important; min-width: 0 !important; max-width: 100% !important; height: 28px !important; min-height: 28px !important; max-height: 36px !important; margin: 0 !important; padding: 4px 8px !important; font-size: 12px !important; line-height: 1.3 !important; color: #f8fafc !important; background: #1e293b !important; border: 1px solid #475569 !important; border-radius: 6px !important; box-shadow: none !important; display: block !important; opacity: 1 !important; visibility: visible !important; }',
                '#jusgov-modal-mapeamento-regra select.jusgov-dmg-select { appearance: menulist !important; -webkit-appearance: menulist !important; -moz-appearance: menulist !important; display: block !important; visibility: visible !important; opacity: 1 !important; position: static !important; clip: auto !important; clip-path: none !important; pointer-events: auto !important; width: 100% !important; height: 28px !important; min-height: 28px !important; max-height: 32px !important; margin: 0 !important; padding: 3px 8px !important; font-size: 12px !important; line-height: 1.25 !important; color: #f8fafc !important; background: #1e293b !important; background-color: #1e293b !important; border: 1px solid #475569 !important; border-radius: 6px !important; box-shadow: none !important; color-scheme: dark !important; }',
                '#jusgov-modal-mapeamento-regra select.jusgov-dmg-select-sm { appearance: menulist !important; -webkit-appearance: menulist !important; -moz-appearance: menulist !important; display: inline-block !important; visibility: visible !important; opacity: 1 !important; position: static !important; clip: auto !important; clip-path: none !important; pointer-events: auto !important; width: auto !important; min-width: 150px !important; max-width: 340px !important; flex: 0 1 auto !important; height: 22px !important; min-height: 22px !important; max-height: 24px !important; margin: 0 !important; padding: 1px 6px !important; font-size: 11.5px !important; line-height: 1.2 !important; color: #e2e8f0 !important; background: #0f172a !important; background-color: #0f172a !important; border: 1px solid #475569 !important; border-radius: 4px !important; box-shadow: none !important; color-scheme: dark !important; }',
                '#jusgov-modal-mapeamento-regra select option { background: #0f172a !important; background-color: #0f172a !important; color: #f8fafc !important; font-size: 12px !important; padding: 2px 6px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn { appearance: none !important; background-image: none !important; min-height: 0 !important; min-width: 0 !important; width: auto !important; height: auto !important; margin: 0 !important; box-shadow: none !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; white-space: nowrap !important; font-family: inherit !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-pri { padding: 6px 16px !important; font-size: 12px !important; font-weight: 600 !important; line-height: 1.2 !important; background: #0284c7 !important; color: #ffffff !important; border: 1px solid #0369a1 !important; border-radius: 6px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-sec { padding: 6px 14px !important; font-size: 12px !important; font-weight: 500 !important; line-height: 1.2 !important; background: #1e293b !important; color: #cbd5e1 !important; border: 1px solid #475569 !important; border-radius: 6px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-warn { padding: 6px 12px !important; font-size: 12px !important; font-weight: 500 !important; line-height: 1.2 !important; background: #1e293b !important; color: #fbbf24 !important; border: 1px solid #d97706 !important; border-radius: 6px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-test { padding: 3px 8px !important; font-size: 11px !important; font-weight: 500 !important; line-height: 1.2 !important; background: #1e293b !important; color: #38bdf8 !important; border: 1px solid #0284c7 !important; border-radius: 5px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-close { padding: 2px 6px !important; font-size: 18px !important; line-height: 1 !important; background: transparent !important; color: #94a3b8 !important; border: none !important; border-radius: 4px !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-nav { width: 58px !important; height: 18px !important; padding: 0 4px !important; font-size: 11px !important; line-height: 1 !important; }',
                '#jusgov-modal-mapeamento-regra .jusgov-dmg-btn-tag { padding: 0 3px !important; font-size: 12px !important; line-height: 1.2 !important; }',
                '#jusgov-modal-mapeamento-regra, #jusgov-modal-mapeamento-regra * { scrollbar-width: thin !important; scrollbar-color: var(--dmg-border, #475569) transparent !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar { width: 5px !important; height: 5px !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar-track { background: transparent !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar-thumb { background: var(--dmg-border, #475569) !important; border-radius: 999px !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar-thumb:hover { background: var(--dmg-muted, #94a3b8) !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }',
                '#jusgov-modal-mapeamento-regra ::-webkit-scrollbar-corner { background: transparent !important; }'
            ].join('\n');
            return st;
        }

        /**
         * Infere o modo comportamental mais provável para orientar o usuário com 1 clique sem forçar seleção prévia.
         * @param {Element|null} el
         * @param {Object|null} diagAtual
         * @returns {{ modo: string, rotulo: string }|null}
         */
        _sugerirModoComportamentalPorElemento(el, diagAtual = null) {
            try {
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return null;
                const tag = this._obterTagSegura(el);
                if (tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable) {
                    return { modo: 'editavel', rotulo: 'Editável' };
                }
                const role = String((el.getAttribute && el.getAttribute('role')) || '').toLowerCase();
                if (tag === 'button' || tag === 'a' || tag === 'nav' || role === 'button' || role === 'tab' || role === 'menuitem') {
                    return { modo: 'interface', rotulo: 'Interface' };
                }
                const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt.length >= 60) {
                    return { modo: 'textual', rotulo: 'Textual' };
                }
                if (diagAtual && diagAtual.tipo === 'interface') {
                    return { modo: 'semiflexivel', rotulo: 'Semiflexível' };
                }
                return { modo: 'interface', rotulo: 'Interface' };
            } catch (_) {
                return null;
            }
        }

        fecharModal() {
            if (this._p_modalAberto) {
                try {
                    if (typeof this._p_modalAberto._restaurarVisibilidadeModal === 'function') {
                        this._p_modalAberto._restaurarVisibilidadeModal();
                    }
                    if (typeof this._p_modalAberto._limparOuvintesModal === 'function') {
                        this._p_modalAberto._limparOuvintesModal();
                    }
                    if (typeof this._p_modalAberto.hidePopover === 'function') {
                        this._p_modalAberto.hidePopover();
                    }
                    this._p_modalAberto.remove();
                } catch (_) { }
                this._p_modalAberto = null;
            }
            const docsLimpar = [];
            if (typeof document !== 'undefined') docsLimpar.push(document);
            const docUi = this._obterDocumentoRaizUi();
            if (docUi && !docsLimpar.includes(docUi)) docsLimpar.push(docUi);
            docsLimpar.forEach((docRef) => {
                try {
                    const antigo = docRef.getElementById('jusgov-modal-mapeamento-regra');
                    if (antigo) {
                        if (typeof antigo._limparOuvintesModal === 'function') antigo._limparOuvintesModal();
                        if (typeof antigo.hidePopover === 'function') antigo.hidePopover();
                        antigo.remove();
                    }
                } catch (_) { }
            });
        }

        abrirModal(baseEl, seletoresExtraidos, deps = {}) {
            if (!baseEl || typeof document === 'undefined' || !document.body) return null;
            const docUi = this._obterDocumentoRaizUi() || document;
            const docAlvoBase = (baseEl && baseEl.ownerDocument) || document;
            const criarEl = (tag) => {
                const el = docUi.createElement(tag);
                el.setAttribute('data-jusgov-ignore', 'true');
                if (tag === 'select') {
                    el.setAttribute('data-no-chosen', 'true');
                    el.setAttribute('data-select2-ignore', 'true');
                }
                return el;
            };
            this.fecharModal();
            try {
            const safeDeps = (deps && typeof deps === 'object') ? deps : {};

            const seletores = seletoresExtraidos || {
                cssSimples: this.extrairSeletorCssSimples(baseEl),
                xpathRel: this.extrairCaminhoXPathRelativo(baseEl),
                xpathAbs: this.extrairCaminhoXPathAbsoluto(baseEl),
                xpathAbsLocal: typeof this.extrairCaminhoXPathAbsolutoLocal === 'function' ? this.extrairCaminhoXPathAbsolutoLocal(baseEl) : '',
                xpathNormal: typeof this.extrairCaminhoXPathNormal === 'function' ? this.extrairCaminhoXPathNormal(baseEl) : '',
                seletorCss: this.extrairSeletorCssSimplificado(baseEl),
                seletorCss2: this.extrairSeletorCss2(baseEl)
            };

            const overlay = criarEl('div');
            overlay.id = 'jusgov-modal-mapeamento-regra';
            overlay.setAttribute('data-jusgov-ignore', 'true');
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                overlay.setAttribute('popover', 'manual');
            }
            overlay.style.cssText = 'position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; margin: 0 !important; background: rgba(15, 23, 42, 0.8); backdrop-filter: blur(4px); transition: background 0.2s ease, backdrop-filter 0.2s ease; z-index: 2147483647 !important; isolation: isolate !important; display: flex !important; align-items: center; justify-content: center; padding: 8px !important; box-sizing: border-box !important; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

            const card = criarEl('div');
            card.className = 'jusgov-dmg-card';
            card.setAttribute('data-jusgov-ignore', 'true');
            card.style.cssText = 'background: #0f172a; border: 1px solid #334155; border-radius: 12px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.6), 0 8px 10px -6px rgba(0, 0, 0, 0.6); transition: opacity 0.2s ease; width: min(96vw, 840px); max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; color: #f8fafc; display: flex; flex-direction: column; gap: 6px; padding: 10px 14px; box-sizing: border-box;';

            const cabecalho = criarEl('div');
            cabecalho.style.cssText = 'display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid var(--dmg-border, #334155); padding-bottom: 4px; gap: 10px; cursor: move; user-select: none;';
            (() => {
                let dragAtivo = false, startX = 0, startY = 0, offX = 0, offY = 0;
                cabecalho.addEventListener('mousedown', (ev) => {
                    if (ev.button !== 0) return;
                    const tg = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
                    if (tg === 'button' || tg === 'input' || tg === 'select' || tg === 'textarea') return;
                    dragAtivo = true; startX = ev.clientX - offX; startY = ev.clientY - offY;
                });
                docUi.addEventListener('mousemove', (ev) => {
                    if (!dragAtivo) return;
                    offX = ev.clientX - startX; offY = ev.clientY - startY;
                    card.style.transform = `translate(${offX}px, ${offY}px)`;
                });
                docUi.addEventListener('mouseup', () => { dragAtivo = false; });
            })();

            const infoCab = criarEl('div');
            infoCab.style.cssText = 'flex: 1; min-width: 0;';
            const titulo = criarEl('h3');
            titulo.style.cssText = 'margin: 0; font-size: 12.5px; font-weight: 700; color: #38bdf8; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;';
            const spanTituloTxt = criarEl('span');
            const modoDestNorm = String(safeDeps.modoDestino || '').toLowerCase();
            const ehModoEstiloTema = modoDestNorm === 'estilo_tema';
            const ehModoCapturaObjeto = modoDestNorm === 'captura_objeto' || ehModoEstiloTema;
            spanTituloTxt.textContent = '⚙️ Seletor de Objetos da Página (CSS / XPATH)';
            titulo.appendChild(spanTituloTxt);

            let diagAtualCaptura = null;
            if (typeof safeDeps.obterDiagnosticoElemento === 'function') {
                try {
                    diagAtualCaptura = safeDeps.obterDiagnosticoElemento(baseEl);
                    if (!ehModoCapturaObjeto && diagAtualCaptura && diagAtualCaptura.tipo && /usu[aá]rio/i.test(String(diagAtualCaptura.origem || ''))) {
                        const mapaCoresAtual = {
                            interface: { rot: 'Interface', cor: '#fbbf24' },
                            semiflexivel: { rot: 'SemiFlexível', cor: '#38bdf8' },
                            textual: { rot: 'Textual', cor: '#34d399' },
                            editavel: { rot: 'Editável', cor: '#c084fc' }
                        };
                        const infoAtual = mapaCoresAtual[diagAtualCaptura.tipo] || { rot: diagAtualCaptura.tipo, cor: '#cbd5e1' };
                        const badgeDiag = criarEl('span');
                        badgeDiag.style.cssText = `font-size: 10px; font-weight: 600; color: ${infoAtual.cor}; background: #1e293b; border: 1px solid #334155; padding: 1px 6px; border-radius: 999px;`;
                        badgeDiag.textContent = `Atual: ${infoAtual.rot}${diagAtualCaptura.origem ? ' (' + diagAtualCaptura.origem + ')' : ''}`;
                        if (diagAtualCaptura.detalhe) badgeDiag.title = diagAtualCaptura.detalhe;
                        titulo.appendChild(badgeDiag);
                    }
                } catch (_) { }
            }

            const tagNome = this._obterTagSegura(baseEl) || 'element';
            const idInfo = (typeof baseEl.id === 'string' && baseEl.id.trim()) ? `#${baseEl.id.trim()}` : '';

            /* Trilha hierárquica completa preservada para permitir subir (Pai), descer (Filho) e restaurar ao início */
            const elInicialModal = safeDeps._elementoInicial || baseEl;
            const trilhaMemorizada = Array.isArray(safeDeps._trilhaOriginal) && safeDeps._trilhaOriginal.some(item => item && item.el === baseEl)
                ? safeDeps._trilhaOriginal
                : this.construirTrilhaElementos(baseEl);
            const indiceAtual = Math.max(0, trilhaMemorizada.findIndex(item => item && item.el === baseEl));
            const depsComTrilha = { ...safeDeps, _trilhaOriginal: trilhaMemorizada, _elementoInicial: elInicialModal };
            let obterEstadoPreservadoNavegacao = () => ({});

            const fonteCondensada = `'Arial Narrow','Roboto Condensed','Bahnschrift Condensed','Liberation Sans Narrow',sans-serif`;

            const descAlvo = criarEl('div');
            descAlvo.style.cssText = `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;letter-spacing:-0.02em;color:#94a3b8;margin-top:4px;display:flex;align-items:center;gap:0;flex-wrap:wrap;width:100%;line-height:1.25;`;
            const lblAlvo = criarEl('span');
            lblAlvo.style.cssText = 'font-weight:700;color:#cbd5e1;margin-right:4px;white-space:nowrap;';
            lblAlvo.textContent = 'Elemento clicado:';
            descAlvo.appendChild(lblAlvo);

            trilhaMemorizada.forEach((passo, idx) => {
                try {
                    if (!passo || !passo.el) return;
                    const ehAtual = idx === indiceAtual;
                    const ehDescendente = idx > indiceAtual;

                    const sep = criarEl('span');
                    sep.textContent = '/';
                    sep.style.cssText = `font-family:${fonteCondensada};color:${ehDescendente ? '#475569' : '#64748b'};padding:0;margin:0;`;
                    descAlvo.appendChild(sep);

                    const detPasso = this.formatarTagDetalhada(passo.el);
                    const txtPasso = String((passo.el && (passo.el.innerText || passo.el.textContent || '')) || '').replace(/\s+/g, ' ').trim();
                    const qtdFilhos = (passo.el && passo.el.children) ? passo.el.children.length : 0;
                    let tooltipDet = detPasso.completo || `<${passo.tag}>`;
                    if (txtPasso) tooltipDet += `\nTexto: "${txtPasso.slice(0, 70)}${txtPasso.length > 70 ? '…' : ''}"`;
                    tooltipDet += `\nFilhos: ${qtdFilhos} | XPath: ${passo.segmentoXPath}`;

                    const btnPassoTag = criarEl('button');
                    btnPassoTag.type = 'button';
                    btnPassoTag.className = 'jusgov-dmg-btn jusgov-dmg-btn-tag';
                    btnPassoTag.textContent = passo.tag;
                    btnPassoTag.title = tooltipDet;
                    btnPassoTag.style.cssText = ehAtual
                        ? `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;letter-spacing:-0.02em;font-weight:700;color:#0f172a;background:#38bdf8;border:1px solid #7dd3fc;padding:0 3px;margin:0;border-radius:3px;cursor:pointer;line-height:1.2;`
                        : (ehDescendente
                            ? `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;letter-spacing:-0.02em;color:#64748b;background:transparent;border:1px dashed #334155;padding:0 2px;margin:0;border-radius:3px;cursor:pointer;line-height:1.2;`
                            : `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;letter-spacing:-0.02em;color:#38bdf8;background:#1e293b;border:1px solid #334155;padding:0 3px;margin:0;border-radius:3px;cursor:pointer;line-height:1.2;`);
                    btnPassoTag.addEventListener('click', () => {
                        this.executarInspecaoECapturaSeletorUnico(passo.el, {
                            ...depsComTrilha,
                            ...obterEstadoPreservadoNavegacao(),
                            _modoNavegacaoTrilha: 'preservar'
                        });
                    });
                    descAlvo.appendChild(btnPassoTag);
                } catch (_) { }
            });

            let inputCssSimplesRef = null;
            let chkCssSimplesRef = null;
            let selCssSimplesRef = null;
            const caixasOpcoes = [];
            const referenciasLinhas = {};

            const aplicarNoCssSimples = (novoValor) => {
                if (!novoValor || !inputCssSimplesRef) return;
                caixasOpcoes.forEach((c) => {
                    if (c.chk !== chkCssSimplesRef) c.chk.checked = false;
                });
                if (chkCssSimplesRef) {
                    chkCssSimplesRef.disabled = false;
                    chkCssSimplesRef.checked = true;
                }
                inputCssSimplesRef.value = novoValor;
                inputCssSimplesRef.dispatchEvent(new Event('input'));
                if (selCssSimplesRef) {
                    const optMatch = Array.from(selCssSimplesRef.options).find(o => o.value === novoValor);
                    if (optMatch) optMatch.selected = true;
                }
            };

            if (idInfo) {
                const chipId = criarEl('button');
                chipId.type = 'button';
                chipId.className = 'jusgov-dmg-btn';
                chipId.textContent = idInfo;
                chipId.title = `Usar "${idInfo}" em CSS (Simples)`;
                chipId.style.cssText = 'font-family: monospace; font-size: 11.5px; color: #34d399; background: #1e293b; border: 1px solid #334155; padding: 1px 6px; border-radius: 4px; cursor: pointer; margin-left: 4px;';
                chipId.addEventListener('click', () => aplicarNoCssSimples(idInfo));
                descAlvo.appendChild(chipId);
            }

            /* Linha 1.5: Text e Own Text (se diferentes), altura inicial 1.2 linhas */
            const txtFullEl = String((baseEl && (baseEl.innerText || baseEl.textContent)) || '').replace(/\s+/g, ' ').trim();
            const ownTxtEl = (typeof this._extrairOwnText === 'function') ? this._extrairOwnText(baseEl) : '';
            let descTextoEl = null;
            if (txtFullEl || ownTxtEl) {
                descTextoEl = criarEl('div');
                const mostrarAmbosTxt = Boolean(ownTxtEl && ownTxtEl !== txtFullEl);
                descTextoEl.style.cssText = mostrarAmbosTxt
                    ? `font-family:${fonteCondensada};font-size:12px;color:#94a3b8;margin-top:4px;display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;`
                    : `font-family:${fonteCondensada};font-size:12px;color:#94a3b8;margin-top:4px;display:flex;align-items:flex-start;gap:6px;width:100%;`;
                const montarCaixaTxt = (rot, val) => {
                    const wrap = criarEl('div');
                    wrap.style.cssText = 'display:flex;align-items:flex-start;gap:5px;flex:1;min-width:0;';
                    const lb = criarEl('span');
                    lb.style.cssText = 'font-weight:600;color:#cbd5e1;flex-shrink:0;padding-top:3px;white-space:nowrap;';
                    lb.textContent = rot;
                    const ta = criarEl('textarea');
                    ta.className = 'jusgov-dmg-text-info';
                    ta.readOnly = true;
                    ta.rows = 1;
                    ta.value = val;
                    ta.title = val;
                    ta.style.cssText = `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;line-height:1.2;color:#e2e8f0;background:#0f172a;border:1px solid #475569;padding:2px 6px;border-radius:4px;flex:1;min-width:0;min-height:22px;height:22px;max-height:112px;overflow-y:auto;resize:vertical;box-sizing:border-box;`;
                    wrap.appendChild(lb);
                    wrap.appendChild(ta);
                    return wrap;
                };
                descTextoEl.appendChild(montarCaixaTxt('Text:', txtFullEl || ownTxtEl));
                if (mostrarAmbosTxt) descTextoEl.appendChild(montarCaixaTxt('Own Text:', ownTxtEl));
            }

            /* Linha 2: Campo Selecionado (2.2 linhas iniciais com resize vertical e scroll) + Pai/Filho empilhados à direita */
            const detalheAtual = this.formatarTagDetalhada(baseEl);
            const textoDetalheInicial = detalheAtual.completo || `<${tagNome}>`;
            const descDetalheEl = criarEl('div');
            descDetalheEl.style.cssText = `font-family:${fonteCondensada};font-stretch:condensed;font-size:12px;color:#94a3b8;margin-top:4px;display:flex;align-items:flex-start;gap:6px;width:100%;`;
            const lblDetalhe = criarEl('span');
            lblDetalhe.style.cssText = 'font-weight:600;color:#cbd5e1;flex-shrink:0;padding-top:4px;';
            lblDetalhe.textContent = 'Selecionado:';
            const codeDetalhe = criarEl('textarea');
            codeDetalhe.className = 'jusgov-dmg-textarea';
            codeDetalhe.readOnly = true;
            codeDetalhe.rows = 2;
            codeDetalhe.value = textoDetalheInicial;
            codeDetalhe.textContent = textoDetalheInicial;
            codeDetalhe.title = textoDetalheInicial;
            codeDetalhe.style.cssText = `font-family:${fonteCondensada};font-stretch:condensed;font-size:12.5px;letter-spacing:-0.015em;line-height:1.3;color:#a5f3fc;background:#0f172a;border:1px solid #475569;padding:3px 6px;border-radius:4px;flex:1;min-width:0;min-height:43px;height:43px;max-height:112px;overflow-y:auto;scrollbar-width:thin;resize:vertical;box-sizing:border-box;`;

            const boxNavPaiFilho = criarEl('div');
            boxNavPaiFilho.style.cssText = `display:flex;flex-direction:column;gap:2px;flex-shrink:0;font-family:${fonteCondensada};`;

            const temPaiNavegavel = (indiceAtual > 0) || Boolean(baseEl.parentElement && baseEl.parentElement !== docAlvoBase.documentElement);
            const btnPai = criarEl('button');
            btnPai.type = 'button';
            btnPai.className = 'jusgov-dmg-btn jusgov-dmg-btn-nav';
            btnPai.textContent = '↑ Pai';
            if (temPaiNavegavel) {
                const alvoPai = indiceAtual > 0 ? trilhaMemorizada[indiceAtual - 1].el : baseEl.parentElement;
                const tagPaiSafe = this._obterTagSegura(alvoPai) || 'el';
                btnPai.title = `Subir para ${this.formatarTagDetalhada(alvoPai).completo || '<' + tagPaiSafe + '>'}`;
                btnPai.style.cssText = `width:58px;height:18px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;font-family:${fonteCondensada};font-stretch:condensed;font-size:11px;font-weight:700;color:#fbbf24;background:#1e293b;border:1px solid #d97706;padding:0 4px;border-radius:3px;cursor:pointer;line-height:1;`;
                btnPai.addEventListener('click', () => {
                    this.executarInspecaoECapturaSeletorUnico(alvoPai, {
                        ...depsComTrilha,
                        ...obterEstadoPreservadoNavegacao(),
                        _modoNavegacaoTrilha: 'preservar'
                    });
                });
            } else {
                btnPai.disabled = true;
                btnPai.title = 'Sem elemento pai navegável';
                btnPai.style.cssText = `width:58px;height:18px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;font-family:${fonteCondensada};font-stretch:condensed;font-size:11px;font-weight:700;color:#64748b;background:#1e293b;border:1px solid #334155;padding:0 4px;border-radius:3px;cursor:not-allowed;opacity:0.4;line-height:1;`;
            }

            const temFilhoNavegavel = (indiceAtual < trilhaMemorizada.length - 1);
            const btnFilho = criarEl('button');
            btnFilho.type = 'button';
            btnFilho.className = 'jusgov-dmg-btn jusgov-dmg-btn-nav';
            btnFilho.textContent = '↓ Filho';
            if (temFilhoNavegavel) {
                const alvoFilho = trilhaMemorizada[indiceAtual + 1].el;
                const tagFilhoSafe = this._obterTagSegura(alvoFilho) || 'el';
                btnFilho.title = `Descer para ${this.formatarTagDetalhada(alvoFilho).completo || '<' + tagFilhoSafe + '>'}`;
                btnFilho.style.cssText = `width:58px;height:18px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;font-family:${fonteCondensada};font-stretch:condensed;font-size:11px;font-weight:700;color:#34d399;background:#1e293b;border:1px solid #059669;padding:0 4px;border-radius:3px;cursor:pointer;line-height:1;`;
                btnFilho.addEventListener('click', () => {
                    this.executarInspecaoECapturaSeletorUnico(alvoFilho, {
                        ...depsComTrilha,
                        ...obterEstadoPreservadoNavegacao(),
                        _modoNavegacaoTrilha: 'preservar'
                    });
                });
            } else {
                btnFilho.disabled = true;
                btnFilho.title = 'Sem elemento filho na trilha atual';
                btnFilho.style.cssText = `width:58px;height:18px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;font-family:${fonteCondensada};font-stretch:condensed;font-size:11px;font-weight:700;color:#64748b;background:#1e293b;border:1px solid #334155;padding:0 4px;border-radius:3px;cursor:not-allowed;opacity:0.4;line-height:1;`;
            }

            boxNavPaiFilho.appendChild(btnPai);
            boxNavPaiFilho.appendChild(btnFilho);

            descDetalheEl.appendChild(lblDetalhe);
            descDetalheEl.appendChild(codeDetalhe);
            descDetalheEl.appendChild(boxNavPaiFilho);

            infoCab.appendChild(titulo);
            infoCab.appendChild(descAlvo);
            if (descTextoEl) infoCab.appendChild(descTextoEl);
            infoCab.appendChild(descDetalheEl);

            const btnFechar = criarEl('button');
            btnFechar.type = 'button';
            btnFechar.className = 'jusgov-dmg-btn jusgov-dmg-btn-close';
            /* UX-108: Padrao unico × pequeno no canto superior direito */
            btnFechar.textContent = '×';
            btnFechar.title = 'Fechar (Esc)';
            btnFechar.setAttribute('aria-label', 'Fechar');
            btnFechar.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
            btnFechar.addEventListener('click', () => { this.fecharModal(); if (typeof safeDeps.aoCancelar === 'function') safeDeps.aoCancelar(); });

            const selGuiaDlg = criarEl('select');
            selGuiaDlg.style.cssText = 'display: none; max-width: 190px; padding: 2px 5px; font-size: 10.5px; background: #1e293b; color: #93c5fd; border: 1px solid #334155; border-radius: 4px; cursor: pointer; align-self: flex-start;';
            selGuiaDlg.title = 'Mudar de guia aberta para inspecionar/capturar em outra aba';
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', { acao: 'JUSGOV_LISTAR_GUIAS_SELETOR' }, (resp) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (!resp || !resp.ok || !Array.isArray(resp.guias) || resp.guias.length <= 1) return;
                        const op0 = criarEl('option');
                        op0.value = '';
                        op0.textContent = '🗂️ Trocar guia (' + resp.guias.length + ')...';
                        selGuiaDlg.appendChild(op0);
                        resp.guias.forEach((g) => {
                            const op = criarEl('option');
                            op.value = g.id + '::' + (g.windowId || 0);
                            op.textContent = (g.active ? '● ' : '') + String(g.title || g.url).slice(0, 36);
                            selGuiaDlg.appendChild(op);
                        });
                        selGuiaDlg.style.display = 'inline-block';
                        selGuiaDlg.addEventListener('mousedown', (ev) => { ev.stopPropagation(); });
                        selGuiaDlg.addEventListener('click', (ev) => { ev.stopPropagation(); });
                        selGuiaDlg.addEventListener('change', (ev) => {
                            if (ev) ev.stopPropagation();
                            const val = selGuiaDlg.value;
                            if (!val) return;
                            const [tIdStr, wIdStr] = val.split('::');
                            selGuiaDlg.value = '';
                            const payloadCap = {
                                acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO',
                                modoDestino: safeDeps.modoDestino || 'mapeamento',
                                contextoId: safeDeps.contextoId || '',
                                objetoId: safeDeps.objetoId || '',
                                abaOrigemId: safeDeps.abaOrigemId || 0,
                                janelaOrigemId: safeDeps.janelaOrigemId || 0
                            };
                            this.fecharModal();
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', {
                                acao: 'JUSGOV_TROCAR_GUIA_SELETOR',
                                tabId: Number(tIdStr),
                                windowId: Number(wIdStr),
                                iniciarCapturaPayload: payloadCap
                            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        });
                    });
                }
            } catch (_) { }

            cabecalho.appendChild(infoCab);
            cabecalho.appendChild(selGuiaDlg);
            cabecalho.appendChild(btnFechar);
            card.appendChild(cabecalho);

            const normalizarExpr = typeof safeDeps.normalizarExpressaoAtributoCss === 'function'
                ? safeDeps.normalizarExpressaoAtributoCss
                : (v) => v;

            const secSeletores = criarEl('div');
            secSeletores.style.cssText = 'display: flex; flex-direction: column; gap: 4px;';

            const lblSecSeletores = criarEl('label');
            lblSecSeletores.style.cssText = 'font-size: 12px; font-weight: 600; color: #cbd5e1;';
            lblSecSeletores.textContent = 'Selecione até 1 seletor (CSS ou XPath) + Text (opcional, operação AND), ou somente Text:';
            secSeletores.appendChild(lblSecSeletores);

            const txtBaseDlg = String((baseEl && (baseEl.innerText || baseEl.textContent || baseEl.value || (baseEl.getAttribute && (baseEl.getAttribute('title') || baseEl.getAttribute('aria-label'))))) || '').replace(/\s+/g, ' ').trim().slice(0, 80);
            const listaTipos = [
                { tipoSeletor: 'CSS (Simples)', valor: seletores.cssSimples, padrao: true },
                { tipoSeletor: 'CSS (Hierárquico)', valor: seletores.seletorCss, padrao: !seletores.cssSimples },
                { tipoSeletor: 'CSS (Estrutural)', valor: seletores.seletorCss2 || seletores.seletorCss, padrao: false },
                { tipoSeletor: 'XPath (Simplificado)', valor: seletores.xpathRel, padrao: false },
                { tipoSeletor: 'XPath (Completo)', valor: seletores.xpathAbs, padrao: false },
                { tipoSeletor: 'Text', valor: txtBaseDlg, padrao: false }
            ];
            const snapshotInicialTipos = listaTipos.map((t) => ({
                valor: t.valor || '',
                padraoChecked: Boolean(t.padrao && t.valor)
            }));

            const painelAlertaCurto = criarEl('div');
            painelAlertaCurto.style.cssText = 'font-size: 11px; color: #fbbf24; background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); padding: 6px 8px; border-radius: 6px; display: none; line-height: 1.35;';
            painelAlertaCurto.textContent = '⚠️ Alerta: Regras genéricas como /html ou /html/body afetam a página inteira. Salve somente se intencional.';

            let lblCorrespondenciasRef = null;
            let btnTestarDestaqueRef = null;
            let btnRestaurarInicioRef = null;
            let btnSalvarRef = null;
            let selectModoRef = null;
            let selectEstiloRef = null;
            let chkFilhosRef = null;
            let chkContinuarRef = null;
            let inputObsRef = null;
            let chipSugestaoModoRef = null;

            const avaliarDirtyModal = () => {
                if (elInicialModal && baseEl !== elInicialModal) return true;
                if (safeDeps._modoNavegacaoTrilha && safeDeps._modoNavegacaoTrilha !== 'padrao') return true;
                for (let idx = 0; idx < caixasOpcoes.length; idx++) {
                    const snap = snapshotInicialTipos[idx];
                    const ref = caixasOpcoes[idx];
                    if (!snap || !ref) continue;
                    if (Boolean(ref.chk.checked) !== snap.padraoChecked) return true;
                    if (String(ref.item.valor || '') !== String(snap.valor || '')) return true;
                }
                if (selectModoRef && selectModoRef.value !== '') return true;
                if (chkFilhosRef && chkFilhosRef.checked !== true) return true;
                if (chkContinuarRef && chkContinuarRef.checked !== false) return true;
                if (inputObsRef && inputObsRef.value.trim() !== '') return true;
                return false;
            };

            const atualizarVisibilidadeAvisoCurto = () => {
                try {
                    const temCurtaSelecionada = caixasOpcoes.some(c => c.chk.checked && this.isRegraMuitoCurta(c.item.valor));
                    painelAlertaCurto.style.display = temCurtaSelecionada ? 'block' : 'none';

                    let totalMatchesGlobal = 0;
                    let marcadosValidosCount = 0;
                    const marcados = [];
                    caixasOpcoes.forEach((c) => {
                        const ref = referenciasLinhas[c.item.tipoSeletor];
                        const textoVal = String(c.item.valor || '').trim();
                        const exprNorm = (() => { try { return normalizarExpr(c.item.valor, c.item.tipoSeletor); } catch (_) { return c.item.valor; } })();
                        const exprValida = (!textoVal || typeof safeDeps.validarExpressaoSeletor !== 'function')
                            ? true
                            : Boolean(safeDeps.validarExpressaoSeletor(textoVal, c.item.tipoSeletor));
                        if (ref) {
                            if (ref.avisoCurta) {
                                ref.avisoCurta.style.display = (textoVal && this.isRegraMuitoCurta(textoVal)) ? 'inline-block' : 'none';
                            }
                            if (ref.linha) {
                                ref.linha.style.opacity = !textoVal ? '0.6' : '1';
                                ref.linha.style.borderColor = (c.chk.checked && textoVal)
                                    ? (exprValida ? '#0284c7' : '#ef4444')
                                    : '#334155';
                            }
                        }
                        if (c.chk.checked && textoVal) {
                            marcadosValidosCount += 1;
                            marcados.push({ expressao: exprNorm, tipoSeletor: c.item.tipoSeletor });
                        }
                    });

                    if (lblCorrespondenciasRef) {
                        if (marcados.length === 0) {
                            lblCorrespondenciasRef.textContent = '🎯 Marque ao menos 1 seletor';
                            lblCorrespondenciasRef.style.color = '#94a3b8';
                        } else {
                            const res = this.contarCorrespondenciasRegra(marcados, docAlvoBase);
                            totalMatchesGlobal = Number(res.total || 0);
                            if (res.invalida && res.total === 0) {
                                lblCorrespondenciasRef.textContent = '⚠️ Expressão inválida';
                                lblCorrespondenciasRef.style.color = '#f87171';
                            } else if (res.total === 0) {
                                lblCorrespondenciasRef.textContent = '⚠️ 0 correspondências na página';
                                lblCorrespondenciasRef.style.color = '#fbbf24';
                            } else if (res.total === 1) {
                                lblCorrespondenciasRef.textContent = '🎯 1 elemento (específico)';
                                lblCorrespondenciasRef.style.color = '#34d399';
                            } else {
                                lblCorrespondenciasRef.textContent = `🎯 ${res.total} elementos na página`;
                                lblCorrespondenciasRef.style.color = res.total > 15 ? '#fbbf24' : '#38bdf8';
                            }
                        }
                    }
                    if (btnTestarDestaqueRef) {
                        const podeTestar = (marcadosValidosCount > 0 && totalMatchesGlobal > 0);
                        btnTestarDestaqueRef.disabled = !podeTestar;
                        btnTestarDestaqueRef.style.opacity = podeTestar ? '1' : '0.45';
                        btnTestarDestaqueRef.style.cursor = podeTestar ? 'pointer' : 'not-allowed';
                    }
                    if (btnRestaurarInicioRef) {
                        btnRestaurarInicioRef.style.display = avaliarDirtyModal() ? 'inline-flex' : 'none';
                    }
                    if (chipSugestaoModoRef && selectModoRef) {
                        chipSugestaoModoRef.style.display = selectModoRef.value ? 'none' : 'inline-flex';
                    }
                    if (btnSalvarRef) {
                        const modoEscolhido = ehModoCapturaObjeto || Boolean(selectModoRef && selectModoRef.value) || Boolean(selectEstiloRef && selectEstiloRef.value);
                        if (!modoEscolhido) {
                            btnSalvarRef.textContent = marcadosValidosCount > 1 ? `📋 Copiar (${marcadosValidosCount})` : '📋 Copiar';
                            btnSalvarRef.style.opacity = marcadosValidosCount > 0 ? '1' : '0.68';
                        } else {
                            btnSalvarRef.textContent = ehModoCapturaObjeto ? 'Confirmar Objeto' : (marcadosValidosCount > 1 ? `Salvar ${marcadosValidosCount} Regras` : 'Salvar Regra');
                            btnSalvarRef.style.opacity = marcadosValidosCount > 0 ? '1' : '0.68';
                        }
                    }
                } catch (_) { }
            };

            listaTipos.forEach((item, i) => {
                const linha = criarEl('div');
                linha.style.cssText = 'display: flex; align-items: flex-start; gap: 6px; background: #1e293b; padding: 5px 8px; border-radius: 6px; border: 1px solid #334155; transition: border-color 0.15s ease, opacity 0.15s ease;';

                const chk = criarEl('input');
                chk.type = 'checkbox';
                chk.className = 'jusgov-dmg-chk';
                chk.id = `chk_tipo_seletor_${i}`;
                chk.style.cssText = 'margin-top: 2px; cursor: pointer;';
                chk.checked = Boolean(item.padrao && item.valor);
                chk.disabled = !item.valor;

                const rotuloCorpo = criarEl('div');
                rotuloCorpo.style.cssText = 'flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0;';

                const topoLinha = criarEl('div');
                topoLinha.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;';

                const badge = criarEl('span');
                badge.style.cssText = 'font-size: 11px; font-weight: 700; color: #38bdf8;';
                badge.textContent = item.tipoSeletor;

                topoLinha.appendChild(badge);

                let sugestoesLinha = [];
                try {
                    sugestoesLinha = this.gerarSugestoesSeletor(item.tipoSeletor, baseEl, item.valor, seletores);
                } catch (_) {
                    sugestoesLinha = [];
                }
                if (sugestoesLinha.length > 0 && !sugestoesLinha.some((s) => s.val === item.valor)) {
                    item.valor = sugestoesLinha[0].val;
                }
                let selSugestaoLinha = null;
                if (sugestoesLinha.length > 0) {
                    selSugestaoLinha = criarEl('select');
                    selSugestaoLinha.className = 'jusgov-dmg-select-sm';
                    selSugestaoLinha.style.cssText = 'font-size: 11.5px; background: #0f172a; color: #e2e8f0; border: 1px solid #475569; border-radius: 4px; padding: 1px 6px; cursor: pointer; max-width: 320px;';
                    sugestoesLinha.forEach((s) => {
                        const opt = criarEl('option');
                        opt.value = s.val;
                        opt.textContent = s.rotulo;
                        if (s.val === item.valor) opt.selected = true;
                        selSugestaoLinha.appendChild(opt);
                    });
                    topoLinha.appendChild(selSugestaoLinha);
                }

                const avisoCurta = criarEl('span');
                avisoCurta.style.cssText = 'font-size: 10px; color: #f59e0b; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); padding: 1px 4px; border-radius: 3px;';
                avisoCurta.textContent = '⚠️ Seletor curto (escopo global)';
                avisoCurta.style.display = this.isRegraMuitoCurta(item.valor) ? 'inline-block' : 'none';
                topoLinha.appendChild(avisoCurta);

                const inputExprModal = criarEl('textarea');
                inputExprModal.className = 'jusgov-dmg-textarea';
                inputExprModal.rows = 1;
                inputExprModal.style.cssText = `width: 100%; box-sizing: border-box; font-family: ${fonteCondensada}; font-stretch: condensed; font-size: 13px; letter-spacing: -0.015em; line-height: 1.3; color: #f8fafc; background: #0f172a; padding: 2px 6px; min-height: 24px; height: 24px; max-height: 112px; overflow-y: auto; scrollbar-width: thin; border-radius: 4px; border: 1px solid #475569; resize: vertical;`;
                inputExprModal.value = item.valor || '';
                inputExprModal.placeholder = '(Não disponível - digite manualmente se desejar)';
                const ehLinhaTexto = String(item.tipoSeletor || '').toLowerCase() === 'text';
                const selecionarApenasEsteTipo = (valorAtualizado) => {
                    const temTexto = Boolean(valorAtualizado && String(valorAtualizado).trim());
                    chk.disabled = !temTexto;
                    if (temTexto) {
                        if (!ehLinhaTexto) {
                            caixasOpcoes.forEach((c) => {
                                const cEhTxt = String(c.item && c.item.tipoSeletor || '').toLowerCase() === 'text';
                                if (c.chk !== chk && !cEhTxt) c.chk.checked = false;
                            });
                        }
                        chk.checked = true;
                    } else {
                        chk.checked = false;
                    }
                    atualizarVisibilidadeAvisoCurto();
                };
                chk.addEventListener('change', () => {
                    if (chk.checked && !ehLinhaTexto) {
                        caixasOpcoes.forEach((c) => {
                            const cEhTxt = String(c.item && c.item.tipoSeletor || '').toLowerCase() === 'text';
                            if (c.chk !== chk && !cEhTxt) c.chk.checked = false;
                        });
                    }
                    atualizarVisibilidadeAvisoCurto();
                });

                inputExprModal.addEventListener('input', () => {
                    item.valor = inputExprModal.value.trim();
                    selecionarApenasEsteTipo(item.valor);
                });

                if (selSugestaoLinha) {
                    let valorDropdownAnterior = selSugestaoLinha.value || '';
                    const aplicarDropdownParaLinha = (valEscolhido) => {
                        const v = String(valEscolhido || '');
                        valorDropdownAnterior = v;
                        item.valor = v;
                        inputExprModal.value = v;
                        selecionarApenasEsteTipo(v);
                    };
                    selSugestaoLinha.addEventListener('mousedown', (ev) => {
                        if (selSugestaoLinha.selectedIndex >= 0) {
                            valorDropdownAnterior = selSugestaoLinha.value || valorDropdownAnterior;
                        }
                        if (ev && ev.isTrusted === false) {
                            selSugestaoLinha.selectedIndex = -1;
                        }
                    });
                    selSugestaoLinha.addEventListener('blur', () => {
                        if (selSugestaoLinha.selectedIndex === -1 && valorDropdownAnterior) {
                            selSugestaoLinha.value = valorDropdownAnterior;
                        }
                    });
                    selSugestaoLinha.addEventListener('change', () => {
                        aplicarDropdownParaLinha(selSugestaoLinha.value);
                    });
                    selSugestaoLinha.addEventListener('click', () => {
                        if (selSugestaoLinha.options && selSugestaoLinha.options.length === 1 && selSugestaoLinha.value) {
                            aplicarDropdownParaLinha(selSugestaoLinha.value);
                        }
                    });
                }

                if (item.tipoSeletor === 'CSS (Simples)') {
                    inputCssSimplesRef = inputExprModal;
                    chkCssSimplesRef = chk;
                    selCssSimplesRef = selSugestaoLinha;
                }
                referenciasLinhas[item.tipoSeletor] = { linha, chk, item, inputExprModal, selSugestaoLinha, avisoCurta };

                rotuloCorpo.appendChild(topoLinha);
                rotuloCorpo.appendChild(inputExprModal);

                linha.appendChild(chk);
                linha.appendChild(rotuloCorpo);
                secSeletores.appendChild(linha);

                caixasOpcoes.push({ chk, item });
            });

            if (safeDeps._varianteSugestaoPorTipo && typeof safeDeps._varianteSugestaoPorTipo === 'object') {
                Object.keys(safeDeps._varianteSugestaoPorTipo).forEach((tipoChave) => {
                    const padraoRotulo = safeDeps._varianteSugestaoPorTipo[tipoChave];
                    const ref = referenciasLinhas[tipoChave];
                    if (!padraoRotulo || !ref || !ref.selSugestaoLinha) return;
                    const optPref = Array.from(ref.selSugestaoLinha.options).find(o => o.textContent && o.textContent.startsWith(padraoRotulo));
                    if (optPref && optPref.value) {
                        optPref.selected = true;
                        ref.item.valor = optPref.value;
                        ref.inputExprModal.value = optPref.value;
                        ref.chk.disabled = false;
                    }
                });
            }

            if (safeDeps._modoNavegacaoTrilha === 'generico') {
                Object.keys(referenciasLinhas).forEach((k) => {
                    referenciasLinhas[k].chk.checked = (k === 'CSS (Simples)');
                });
                aplicarNoCssSimples(tagNome);
            } else if (safeDeps._modoNavegacaoTrilha === 'especializado') {
                Object.keys(referenciasLinhas).forEach((k) => {
                    const ref = referenciasLinhas[k];
                    const ehXpComp = (k === 'XPath (Completo)');
                    ref.chk.checked = ehXpComp && Boolean(ref.item.valor);
                });
            } else if (Array.isArray(safeDeps._tiposMarcadosPreservados) && safeDeps._tiposMarcadosPreservados.length > 0) {
                const conjPreservado = new Set(safeDeps._tiposMarcadosPreservados);
                let algumAtivado = false;
                Object.keys(referenciasLinhas).forEach((k) => {
                    const ref = referenciasLinhas[k];
                    const marcar = conjPreservado.has(k) && Boolean(ref.item.valor);
                    ref.chk.checked = marcar;
                    if (marcar) algumAtivado = true;
                });
                if (!algumAtivado) {
                    const primeiroComValor = caixasOpcoes.find(c => Boolean(c.item.valor));
                    if (primeiroComValor) primeiroComValor.chk.checked = true;
                }
            }

            card.appendChild(secSeletores);
            card.appendChild(painelAlertaCurto);

            caixasOpcoes.forEach(c => c.chk.addEventListener('change', atualizarVisibilidadeAvisoCurto));
            atualizarVisibilidadeAvisoCurto();

            const secModo = criarEl('div');
            secModo.style.cssText = 'display: flex; flex-direction: column; gap: 3px;';

            const topoModo = criarEl('div');
            topoModo.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;';

            const lblModo = criarEl('label');
            lblModo.style.cssText = 'font-size: 11.5px; font-weight: 600; color: #cbd5e1;';
            lblModo.textContent = 'Modo Comportamental do Elemento:';
            topoModo.appendChild(lblModo);

            const selectModo = criarEl('select');
            selectModoRef = selectModo;
            selectModo.className = 'jusgov-dmg-select';
            selectModo.style.cssText = 'padding: 4px 8px; font-size: 12px; background: #1e293b; color: #f8fafc; border: 1px solid #475569; border-radius: 6px; cursor: pointer;';

            const optVazio = criarEl('option');
            optVazio.value = '';
            optVazio.textContent = '-- Selecione o modo comportamental (obrigatório) --';
            optVazio.selected = true;

            const optInterface = criarEl('option');
            optInterface.value = 'interface';
            optInterface.textContent = 'Interface (Desseleciona sem Alt; bloqueia cópia de texto simples)';

            const optSemiflexivel = criarEl('option');
            optSemiflexivel.value = 'semiflexivel';
            optSemiflexivel.textContent = 'Semiflexível (Cópia rápida com 1 clique restrita a máscaras forenses)';

            const optTextual = criarEl('option');
            optTextual.value = 'textual';
            optTextual.textContent = 'Textual (Modo leitura documental com seleção mantida no DOM)';

            const optEditavel = criarEl('option');
            optEditavel.value = 'editavel';
            optEditavel.textContent = 'Editável (Campos de digitação, textarea, datas e áreas de placeholders/minutas)';

            selectModo.appendChild(optVazio);
            selectModo.appendChild(optInterface);
            selectModo.appendChild(optSemiflexivel);
            selectModo.appendChild(optTextual);
            selectModo.appendChild(optEditavel);

            const secFilhos = criarEl('div');
            secFilhos.style.cssText = 'display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 11.5px; color: #cbd5e1;';

            const grupoFilhos = criarEl('div');
            grupoFilhos.style.cssText = 'display: flex; align-items: center; gap: 6px;';
            const chkFilhos = criarEl('input');
            chkFilhosRef = chkFilhos;
            chkFilhos.type = 'checkbox';
            chkFilhos.className = 'jusgov-dmg-chk';
            chkFilhos.id = 'chkModalMapeamentoFilhos';
            chkFilhos.checked = true;
            chkFilhos.style.cssText = 'cursor: pointer;';
            const lblFilhos = criarEl('label');
            lblFilhos.htmlFor = 'chkModalMapeamentoFilhos';
            lblFilhos.style.cssText = 'cursor: pointer; user-select: none;';
            lblFilhos.textContent = 'Aplicar regra também aos elementos filhos / descendentes';
            grupoFilhos.appendChild(chkFilhos);
            grupoFilhos.appendChild(lblFilhos);

            const grupoContinuar = criarEl('div');
            grupoContinuar.style.cssText = 'display: flex; align-items: center; gap: 6px;';
            const chkContinuar = criarEl('input');
            chkContinuarRef = chkContinuar;
            chkContinuar.type = 'checkbox';
            chkContinuar.className = 'jusgov-dmg-chk';
            chkContinuar.id = 'chkModalMapeamentoContinuar';
            chkContinuar.checked = false;
            chkContinuar.style.cssText = 'cursor: pointer;';
            const lblContinuar = criarEl('label');
            lblContinuar.htmlFor = 'chkModalMapeamentoContinuar';
            lblContinuar.style.cssText = 'cursor: pointer; user-select: none;';
            lblContinuar.title = 'Se marcado, permite que regras seguintes mais específicas também sejam avaliadas';
            lblContinuar.textContent = 'Continuar avaliando próximas regras';
            grupoContinuar.appendChild(chkContinuar);
            grupoContinuar.appendChild(lblContinuar);

            const sugestaoModo = this._sugerirModoComportamentalPorElemento(baseEl, diagAtualCaptura);
            if (sugestaoModo) {
                const chipSug = criarEl('button');
                chipSugestaoModoRef = chipSug;
                chipSug.type = 'button';
                chipSug.className = 'jusgov-dmg-btn';
                chipSug.style.cssText = 'display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; font-weight: 600; padding: 1px 7px; border-radius: 999px; background: rgba(56, 189, 248, 0.14); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.35); cursor: pointer; line-height: 1.3;';
                chipSug.textContent = `💡 Sugestão: ${sugestaoModo.rotulo} (Aplicar)`;
                chipSug.title = `Aplicar modo sugerido "${sugestaoModo.rotulo}" com 1 clique`;
                chipSug.addEventListener('click', () => {
                    selectModo.value = sugestaoModo.modo;
                    selectModo.dispatchEvent(new Event('change'));
                });
                topoModo.appendChild(chipSug);
            }

            selectModo.addEventListener('change', () => {
                if (selectModo.value) {
                    selectModo.style.setProperty('border-color', '#475569', 'important');
                    chkContinuar.checked = (selectModo.value === 'textual');
                }
                atualizarVisibilidadeAvisoCurto();
            });
            chkFilhos.addEventListener('change', atualizarVisibilidadeAvisoCurto);
            chkContinuar.addEventListener('change', atualizarVisibilidadeAvisoCurto);

            secModo.appendChild(topoModo);
            secModo.appendChild(selectModo);
            if (!ehModoCapturaObjeto) {
                card.appendChild(secModo);
                secFilhos.appendChild(grupoFilhos);
                secFilhos.appendChild(grupoContinuar);
                card.appendChild(secFilhos);
            }

            const secObs = criarEl('div');
            secObs.style.cssText = 'display: flex; flex-direction: column; gap: 3px;';

            const topoObs = criarEl('div');
            topoObs.style.cssText = 'display: flex; justify-content: space-between; align-items: center;';

            const lblObs = criarEl('label');
            lblObs.style.cssText = 'font-size: 11.5px; font-weight: 600; color: #cbd5e1;';
            lblObs.textContent = 'Observação (opcional, até 150 caracteres):';

            const contadorObs = criarEl('span');
            contadorObs.style.cssText = 'font-size: 11px; color: #64748b;';
            contadorObs.textContent = '0/150';

            topoObs.appendChild(lblObs);
            topoObs.appendChild(contadorObs);

            const inputObs = criarEl('input');
            inputObsRef = inputObs;
            inputObs.type = 'text';
            inputObs.className = 'jusgov-dmg-input';
            inputObs.maxLength = 150;
            inputObs.placeholder = 'Ex.: Painel Principal, Barra Superior, Tabela de Dados, etc.';
            inputObs.style.cssText = 'padding: 4px 8px; font-size: 12px; background: #1e293b; color: #f8fafc; border: 1px solid #475569; border-radius: 6px;';
            inputObs.addEventListener('input', () => {
                contadorObs.textContent = `${inputObs.value.length}/150`;
                atualizarVisibilidadeAvisoCurto();
            });

            secObs.appendChild(topoObs);
            secObs.appendChild(inputObs);

            /* FEAT-123: Auto-detecção de URL aplicável e Sistema para auto-inserção no catálogo */
            let urlPaginaAtual = '';
            let hostAtual = '';
            try {
                const wRef = (baseEl && baseEl.ownerDocument && baseEl.ownerDocument.defaultView) || (typeof window !== 'undefined' ? window : null);
                urlPaginaAtual = (wRef && wRef.location && wRef.location.href) ? wRef.location.href : '';
                hostAtual = (wRef && wRef.location && wRef.location.hostname) ? wRef.location.hostname.toLowerCase() : '';
                if ((!hostAtual || urlPaginaAtual === 'about:blank') && wRef && wRef.top && wRef.top.location) {
                    urlPaginaAtual = wRef.top.location.href || urlPaginaAtual;
                    hostAtual = (wRef.top.location.hostname || hostAtual).toLowerCase();
                }
            } catch (_) { }
            const detectarSistemaAuto = (u, h) => {
                const s = `${h} ${u}`.toLowerCase();
                const rs = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterRegrasSistema === 'function')
                    ? JusGovCfgDefaults.obterRegrasSistema()
                    : ((typeof globalThis !== 'undefined' && globalThis.__JUSGOV_REGRAS_SISTEMA_JSON__) ? globalThis.__JUSGOV_REGRAS_SISTEMA_JSON__ : null);
                const listaSis = (rs && Array.isArray(rs.sistemasJudiciais)) ? rs.sistemasJudiciais : [];
                for (let i = 0; i < listaSis.length; i++) {
                    const sis = listaSis[i];
                    if (!sis || !sis.padraoRegex) continue;
                    try {
                        if (new RegExp(String(sis.padraoRegex), 'i').test(s)) {
                            return {
                                id: sis.id || 'sistema',
                                nome: sis.nomeCompleto || sis.nome || sis.id,
                                padrao: h ? `//${h}/*` : (sis.padraoHostFallback || '*')
                            };
                        }
                    } catch (_) { }
                }
                return { id: hostAtual ? hostAtual.replace(/[^a-z0-9]+/g, '_') : 'global', nome: hostAtual || 'Web Genérica / Global', padrao: hostAtual ? `//${hostAtual}/*` : '*' };
            };
            const sisDetectado = detectarSistemaAuto(urlPaginaAtual, hostAtual);
            const secContextoUrl = criarEl('div');
            secContextoUrl.style.cssText = 'display: grid; grid-template-columns: 1fr 1.2fr; gap: 6px; margin-top: 2px;';
            const inputSistemaModal = criarEl('input');
            inputSistemaModal.type = 'text';
            inputSistemaModal.className = 'jusgov-dmg-input';
            inputSistemaModal.value = sisDetectado.nome;
            inputSistemaModal.placeholder = 'Contexto / Site (ex.: portal.empresa.com, Global)';
            inputSistemaModal.title = 'Descrição do sistema para auto-inserção no catálogo JSON';
            inputSistemaModal.style.cssText = 'padding: 3px 7px; font-size: 11px; background: #1e293b; color: #cbd5e1; border: 1px solid #334155; border-radius: 5px;';
            const inputUrlModal = criarEl('input');
            inputUrlModal.type = 'text';
            inputUrlModal.className = 'jusgov-dmg-input';
            inputUrlModal.value = sisDetectado.padrao;
            inputUrlModal.placeholder = 'URL aplicável (ex.: //dominio.com/*)';
            inputUrlModal.title = 'URLs aplicáveis separadas por vírgula (capturada automaticamente)';
            inputUrlModal.style.cssText = 'padding: 3px 7px; font-size: 11px; font-family: monospace; background: #1e293b; color: #7dd3fc; border: 1px solid #334155; border-radius: 5px;';
            secContextoUrl.appendChild(inputSistemaModal);
            secContextoUrl.appendChild(inputUrlModal);
            if (!ehModoCapturaObjeto) {
                card.appendChild(secObs);
                card.appendChild(secContextoUrl);
            }

            if (typeof safeDeps._modoComportamentalPreservado === 'string' && safeDeps._modoComportamentalPreservado) {
                selectModo.value = safeDeps._modoComportamentalPreservado;
            }
            if (typeof safeDeps._herdarFilhosPreservado === 'boolean') {
                chkFilhos.checked = safeDeps._herdarFilhosPreservado;
            }
            if (typeof safeDeps._continuarProximaPreservado === 'boolean') {
                chkContinuar.checked = safeDeps._continuarProximaPreservado;
            }
            if (typeof safeDeps._observacaoPreservada === 'string' && safeDeps._observacaoPreservada) {
                inputObs.value = safeDeps._observacaoPreservada;
                contadorObs.textContent = `${inputObs.value.length}/150`;
            }

            obterEstadoPreservadoNavegacao = () => {
                const tiposMarcados = caixasOpcoes.filter(c => c.chk.checked).map(c => c.item.tipoSeletor);
                const variantes = {};
                Object.keys(referenciasLinhas).forEach((k) => {
                    const sel = referenciasLinhas[k].selSugestaoLinha;
                    if (sel && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
                        const txtOpt = String(sel.options[sel.selectedIndex].textContent || '').replace(/\s*\[[^\]]+\]\s*$/, '').trim();
                        if (txtOpt.startsWith('Normal ') || txtOpt.startsWith('Recursivo ')) {
                            variantes[k] = txtOpt.split('(')[0].trim();
                        }
                    }
                });
                return {
                    _tiposMarcadosPreservados: tiposMarcados,
                    _varianteSugestaoPorTipo: variantes,
                    _modoComportamentalPreservado: selectModo.value || '',
                    _estiloIdPreservado: (selectEstiloRef && selectEstiloRef.value) || '',
                    _herdarFilhosPreservado: Boolean(chkFilhos.checked),
                    _continuarProximaPreservado: Boolean(chkContinuar.checked),
                    _observacaoPreservada: inputObs.value || ''
                };
            };

            const rodape = criarEl('div');
            rodape.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; border-top: 1px solid #334155; padding-top: 6px; margin-top: 2px; flex-wrap: wrap;';

            const boxPreviewEspecialista = criarEl('div');
            boxPreviewEspecialista.style.cssText = 'display: flex; align-items: center; gap: 6px; margin-right: auto;';
            lblCorrespondenciasRef = criarEl('span');
            lblCorrespondenciasRef.style.cssText = 'font-size: 11px; font-weight: 600; color: #38bdf8;';
            const btnTestarDestaque = criarEl('button');
            btnTestarDestaqueRef = btnTestarDestaque;
            btnTestarDestaque.type = 'button';
            btnTestarDestaque.className = 'jusgov-dmg-btn jusgov-dmg-btn-test';
            btnTestarDestaque.textContent = '👁️ Testar';
            btnTestarDestaque.title = 'Deixa o diálogo translúcido até você clicar ou pressionar uma tecla comum (exceto Ctrl, Alt, Shift) para visualizar os elementos destacados na página';
            btnTestarDestaque.style.cssText = 'padding: 3px 8px; font-size: 11px; background: #1e293b; color: #38bdf8; border: 1px solid #0284c7; border-radius: 5px; cursor: pointer;';

            let emModoTesteVisibilidade = false;
            let ignorarProximoClickOverlayTeste = false;
            let timerLimparIgnorarClick = null;
            let removerOuvintesTeste = null;
            let restaurarEstilosAlvos = [];
            const TECLAS_MODIFICADORAS_TESTE = new Set(['control', 'alt', 'altgraph', 'shift', 'meta', 'os']);

            const limparOuvintesTeste = () => {
                if (typeof removerOuvintesTeste === 'function') {
                    try { removerOuvintesTeste(); } catch (_) { }
                    removerOuvintesTeste = null;
                }
            };

            const restaurarVisibilidadeModal = () => {
                emModoTesteVisibilidade = false;
                limparOuvintesTeste();
                try {
                    overlay.style.background = 'rgba(15, 23, 42, 0.8)';
                    overlay.style.backdropFilter = 'blur(4px)';
                    card.style.opacity = '1';
                    card.style.pointerEvents = 'auto';
                } catch (_) { }
                restaurarEstilosAlvos.forEach((fn) => {
                    try { fn(); } catch (_) { }
                });
                restaurarEstilosAlvos = [];
            };

            btnTestarDestaque.addEventListener('click', (evClickBtn) => {
                try {
                    evClickBtn.stopPropagation();
                    restaurarVisibilidadeModal();
                    const marcados = caixasOpcoes
                        .filter(c => c.chk.checked && c.item.valor && c.item.valor.trim())
                        .map(c => ({
                            expressao: (() => { try { return normalizarExpr(c.item.valor, c.item.tipoSeletor); } catch (_) { return c.item.valor; } })(),
                            tipoSeletor: c.item.tipoSeletor
                        }));
                    const docAlvo = (baseEl && baseEl.ownerDocument) || document;
                    const res = this.contarCorrespondenciasRegra(marcados, docAlvo);
                    const alvosFlash = (res && Array.isArray(res.nos)) ? res.nos.slice(0, 25) : [];

                    if (alvosFlash.length > 0) {
                        overlay.style.background = 'rgba(15, 23, 42, 0.08)';
                        overlay.style.backdropFilter = 'none';
                        card.style.opacity = '0.12';
                        card.style.pointerEvents = 'none';
                        emModoTesteVisibilidade = true;

                        const alvosDocs = Array.from(new Set([document, docUi, docAlvo].filter(Boolean)));
                        const aoPressionarMouseTeste = (evMouse) => {
                            if (!emModoTesteVisibilidade) return;
                            ignorarProximoClickOverlayTeste = true;
                            if (timerLimparIgnorarClick) clearTimeout(timerLimparIgnorarClick);
                            timerLimparIgnorarClick = setTimeout(() => {
                                ignorarProximoClickOverlayTeste = false;
                                timerLimparIgnorarClick = null;
                            }, 150);
                            evMouse.preventDefault();
                            evMouse.stopPropagation();
                            restaurarVisibilidadeModal();
                        };
                        const aoClicarTeste = (evClick) => {
                            if (!emModoTesteVisibilidade) return;
                            evClick.preventDefault();
                            evClick.stopPropagation();
                            restaurarVisibilidadeModal();
                        };
                        const aoPressionarTeclaTeste = (evKey) => {
                            if (!emModoTesteVisibilidade) return;
                            const tecla = String(evKey.key || '').toLowerCase();
                            if (TECLAS_MODIFICADORAS_TESTE.has(tecla)) return;
                            evKey.preventDefault();
                            evKey.stopPropagation();
                            restaurarVisibilidadeModal();
                        };

                        alvosDocs.forEach((docItem) => {
                            docItem.addEventListener('mousedown', aoPressionarMouseTeste, true);
                            docItem.addEventListener('click', aoClicarTeste, true);
                            docItem.addEventListener('keydown', aoPressionarTeclaTeste, true);
                        });
                        removerOuvintesTeste = () => {
                            alvosDocs.forEach((docItem) => {
                                docItem.removeEventListener('mousedown', aoPressionarMouseTeste, true);
                                docItem.removeEventListener('click', aoClicarTeste, true);
                                docItem.removeEventListener('keydown', aoPressionarTeclaTeste, true);
                            });
                        };
                    }

                    const docsAnimados = new Set();
                    alvosFlash.forEach((no) => {
                        if (!no || !no.style) return;
                        try {
                            const docNo = no.ownerDocument || docAlvo || document;
                            if (docNo && !docsAnimados.has(docNo)) {
                                docsAnimados.add(docNo);
                                if (!docNo.getElementById('jusgov-testar-blink-style')) {
                                    const stBlink = docNo.createElement('style');
                                    stBlink.id = 'jusgov-testar-blink-style';
                                    stBlink.textContent = '@keyframes jusgov-testar-amarelo-fade{0%,100%{outline-color:rgba(245,158,11,0.18);box-shadow:0 0 0 2px rgba(245,158,11,0.12)}50%{outline-color:#facc15;box-shadow:0 0 0 4px rgba(250,204,21,0.88)}} .jusgov-testar-amarelo-pulso{animation:jusgov-testar-amarelo-fade 1.15s ease-in-out infinite !important;}';
                                    (docNo.head || docNo.documentElement).appendChild(stBlink);
                                    restaurarEstilosAlvos.push(() => { if (stBlink && stBlink.parentNode) stBlink.remove(); });
                                }
                            }
                            const prevOutline = no.style.outline;
                            const prevOffset = no.style.outlineOffset;
                            const prevShadow = no.style.boxShadow;
                            const tagNo = (no.tagName || '').toLowerCase();
                            const ehRaizDoc = (tagNo === 'body' || tagNo === 'html');
                            no.style.outline = '2px solid #f59e0b';
                            no.style.outlineOffset = ehRaizDoc ? '-2px' : '1px';
                            no.style.boxShadow = ehRaizDoc ? 'inset 0 0 0 3px rgba(245, 158, 11, 0.55)' : '0 0 0 3px rgba(245, 158, 11, 0.45)';
                            if (no.classList) no.classList.add('jusgov-testar-amarelo-pulso');
                            restaurarEstilosAlvos.push(() => {
                                if (no.classList) no.classList.remove('jusgov-testar-amarelo-pulso');
                                if (!no.style) return;
                                no.style.outline = prevOutline;
                                no.style.outlineOffset = prevOffset;
                                no.style.boxShadow = prevShadow;
                            });
                        } catch (_) { }
                    });

                    if (typeof safeDeps.projetarMiniTip === 'function') {
                        safeDeps.projetarMiniTip(
                            res.total > 0 ? `👁️ ${res.total} elemento(s) destacado(s)` : '⚠️ Nenhum elemento corresponde na página',
                            res.total > 0 ? '#f59e0b' : '#ef4444'
                        );
                    } else if (docAlvo) {
                        atualizarVisibilidadeAvisoCurto();
                    }
                } catch (_) {
                    restaurarVisibilidadeModal();
                }
            });
            overlay._restaurarVisibilidadeModal = restaurarVisibilidadeModal;
            boxPreviewEspecialista.appendChild(lblCorrespondenciasRef);
            boxPreviewEspecialista.appendChild(btnTestarDestaque);
            rodape.appendChild(boxPreviewEspecialista);
            atualizarVisibilidadeAvisoCurto();

            const btnRestaurarInicio = criarEl('button');
            btnRestaurarInicioRef = btnRestaurarInicio;
            btnRestaurarInicio.type = 'button';
            btnRestaurarInicio.className = 'jusgov-dmg-btn jusgov-dmg-btn-warn';
            btnRestaurarInicio.style.cssText = 'padding: 6px 12px; font-size: 12px; background: #1e293b; color: #fbbf24; border: 1px solid #d97706; border-radius: 6px; cursor: pointer; display: none; align-items: center; gap: 4px;';
            btnRestaurarInicio.textContent = '↺ Início';
            btnRestaurarInicio.title = 'Retornar o elemento selecionado e todos os campos da tela ao estado inicial de abertura';
            btnRestaurarInicio.addEventListener('click', () => {
                try {
                    restaurarVisibilidadeModal();
                    if (elInicialModal && baseEl !== elInicialModal) {
                        this.executarInspecaoECapturaSeletorUnico(elInicialModal, {
                            ...safeDeps,
                            _trilhaOriginal: undefined,
                            _elementoInicial: elInicialModal,
                            _tiposMarcadosPreservados: undefined,
                            _varianteSugestaoPorTipo: undefined,
                            _modoComportamentalPreservado: undefined,
                            _herdarFilhosPreservado: undefined,
                            _continuarProximaPreservado: undefined,
                            _observacaoPreservada: undefined,
                            _modoNavegacaoTrilha: 'padrao'
                        });
                        return;
                    }
                    listaTipos.forEach((it, idx) => {
                        const snap = snapshotInicialTipos[idx];
                        const ref = referenciasLinhas[it.tipoSeletor];
                        if (!snap || !ref) return;
                        it.valor = snap.valor;
                        ref.inputExprModal.value = snap.valor;
                        ref.inputExprModal.style.height = '24px';
                        ref.chk.disabled = !snap.valor;
                        ref.chk.checked = Boolean(snap.padraoChecked && snap.valor);
                        if (ref.selSugestaoLinha) {
                            const opt = Array.from(ref.selSugestaoLinha.options).find(o => o.value === snap.valor);
                            if (opt) opt.selected = true;
                        }
                    });
                    codeDetalhe.style.height = '38px';
                    selectModo.value = '';
                    selectModo.style.setProperty('border-color', '#475569', 'important');
                    chkFilhos.checked = true;
                    chkContinuar.checked = false;
                    inputObs.value = '';
                    contadorObs.textContent = '0/150';
                    atualizarVisibilidadeAvisoCurto();
                } catch (_) { }
            });

            const btnCancelar = criarEl('button');
            btnCancelar.type = 'button';
            btnCancelar.className = 'jusgov-dmg-btn jusgov-dmg-btn-sec';
            btnCancelar.style.cssText = 'padding: 6px 14px; font-size: 12px; background: #1e293b; color: #cbd5e1; border: 1px solid #475569; border-radius: 6px; cursor: pointer;';
            btnCancelar.textContent = 'Cancelar';
            btnCancelar.addEventListener('click', () => { this.fecharModal(); if (typeof safeDeps.aoCancelar === 'function') safeDeps.aoCancelar(); });

            const btnSalvar = criarEl('button');
            btnSalvarRef = btnSalvar;
            btnSalvar.type = 'button';
            btnSalvar.className = 'jusgov-dmg-btn jusgov-dmg-btn-pri';
            btnSalvar.style.cssText = 'padding: 6px 16px; font-size: 12px; font-weight: 600; background: #0284c7; color: #ffffff; border: 1px solid #0369a1; border-radius: 6px; cursor: pointer;';
            btnSalvar.textContent = 'Salvar Regra';

            btnSalvar.addEventListener('click', () => {
                try {
                    const selecionados = caixasOpcoes.filter(c => c.chk.checked && c.item.valor && c.item.valor.trim());
                    if (selecionados.length === 0) {
                        if (typeof safeDeps.projetarMiniTip === 'function') {
                            safeDeps.projetarMiniTip('⚠️ Selecione ao menos um tipo de pesquisa com expressão válida.', '#f59e0b');
                        }
                        return;
                    }

                    if (!ehModoCapturaObjeto && !selectModo.value && !(selectEstiloRef && selectEstiloRef.value)) {
                        const textoCopiar = selecionados.map((s) => s.item.valor.trim()).filter(Boolean).join('; ');
                        try {
                            if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                                navigator.clipboard.writeText(textoCopiar).catch(() => { });
                            }
                        } catch (_) { }
                        const txtAnt = btnSalvar.textContent;
                        btnSalvar.textContent = '✓ Copiado!';
                        setTimeout(() => { try { btnSalvar.textContent = txtAnt; } catch (_) { } }, 1800);
                        if (typeof safeDeps.projetarMiniTip === 'function') {
                            safeDeps.projetarMiniTip('📋 Copiado para a área de transferência!', '#10b981');
                        }
                        return;
                    }

                    if (typeof safeDeps.validarExpressaoSeletor === 'function') {
                        const invalido = selecionados.find(s => !safeDeps.validarExpressaoSeletor(s.item.valor, s.item.tipoSeletor));
                        if (invalido) {
                            if (typeof safeDeps.projetarMiniTip === 'function') {
                                safeDeps.projetarMiniTip(`⚠️ Expressão inválida em "${invalido.item.tipoSeletor}".`, '#ef4444');
                            }
                            return;
                        }
                    }

                    const normalizar = normalizarExpr;
                    let obsFinal = (inputObs.value || '').trim();
                    if (!obsFinal) {
                        const dtObs = new Date();
                        const pad2 = (n) => String(n).padStart(2, '0');
                        const dataHoraObs = `${pad2(dtObs.getDate())}/${pad2(dtObs.getMonth() + 1)}/${dtObs.getFullYear()} ${pad2(dtObs.getHours())}:${pad2(dtObs.getMinutes())}:${pad2(dtObs.getSeconds())}`;
                        const tagSelObs = String((codeDetalhe && (codeDetalhe.value || codeDetalhe.textContent)) || `<${tagNome}>`).replace(/\s+/g, ' ').trim();
                        obsFinal = `${dataHoraObs}-${tagSelObs}`;
                    }
                    obsFinal = obsFinal.substring(0, 150);

                    if (ehModoCapturaObjeto) {
                        const selEstrut = selecionados.find((s) => String(s.item.tipoSeletor || '').toLowerCase() !== 'text');
                        const selTexto = selecionados.find((s) => String(s.item.tipoSeletor || '').toLowerCase() === 'text');
                        const seletoresCapturados = [];
                        if (selEstrut) {
                            const objSel = {
                                tipo: selEstrut.item.tipoSeletor.toLowerCase().includes('xpath') ? 'XPATH' : 'CSS',
                                expressao: normalizar(selEstrut.item.valor, selEstrut.item.tipoSeletor)
                            };
                            if (selTexto) {
                                objSel.textoFiltro = normalizar(selTexto.item.valor, selTexto.item.tipoSeletor);
                                objSel.combinacao = 'AND';
                            }
                            seletoresCapturados.push(objSel);
                        } else if (selTexto) {
                            seletoresCapturados.push({
                                tipo: 'TEXT',
                                expressao: normalizar(selTexto.item.valor, selTexto.item.tipoSeletor)
                            });
                        }
                        const urlPagAtual = (typeof window !== 'undefined' && window.location) ? String(window.location.href || '') : '';
                        const camPagAtual = (typeof window !== 'undefined' && window.location)
                            ? (String(window.location.pathname || '/') + String(window.location.search || '') + String(window.location.hash || ''))
                            : '';
                        const tituloPagAtual = (typeof document !== 'undefined' && document.title) ? String(document.title || '').trim() : '';
                        const obsDigitada = String((inputObs && inputObs.value) || '').trim();
                        const payloadObjeto = {
                            seletores: seletoresCapturados,
                            tag: tagNome,
                            descricao: obsDigitada || tituloPagAtual || detalheAtual.completo || `<${tagNome}>`,
                            obsUsuario: obsDigitada,
                            tituloPagina: tituloPagAtual,
                            urlPagina: urlPagAtual,
                            caminhoPagina: camPagAtual,
                            estiloId: (selectEstiloRef && selectEstiloRef.value) ? selectEstiloRef.value : ''
                        };
                        if (typeof safeDeps.aoConfirmarObjeto === 'function') {
                            safeDeps.aoConfirmarObjeto(payloadObjeto);
                        }
                        restaurarVisibilidadeModal();
                        this.fecharModal();
                        return;
                    }

                    const urlsModalArr = String((inputUrlModal && inputUrlModal.value) || '*').split(',').map((u) => u.trim()).filter(Boolean);
                    const sisNomeFinal = String((inputSistemaModal && inputSistemaModal.value) || sisDetectado.nome || 'Global').trim();
                    const novasRegras = selecionados.map(s => ({
                        id: 'regra_' + Date.now() + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36))),
                        tipoSeletor: s.item.tipoSeletor.toLowerCase().includes('xpath') ? 'XPATH' : 'CSS',
                        expressao: normalizar(s.item.valor, s.item.tipoSeletor),
                        tipo: selectModo.value,
                        sistemaId: sisDetectado.id,
                        sistema: sisNomeFinal,
                        urlsAplicaveis: urlsModalArr.length > 0 ? urlsModalArr : ['*'],
                        observacao: obsFinal,
                        herdarFilhos: chkFilhos.checked,
                        ativo: true,
                        continuarProxima: chkContinuar.checked
                    }));

                    if (typeof safeDeps.aoSalvarRegras === 'function') {
                        safeDeps.aoSalvarRegras(novasRegras);
                    }

                    if (typeof safeDeps.copiarTexto === 'function') {
                        try {
                            const promCopia = safeDeps.copiarTexto(selecionados[0].item.valor);
                            if (promCopia && typeof promCopia.catch === 'function') promCopia.catch(() => { });
                        } catch (_) { }
                    }

                    restaurarVisibilidadeModal();
                    this.fecharModal();

                    if (typeof safeDeps.projetarMiniTip === 'function') {
                        const msg = novasRegras.length === 1
                            ? `✓ Regra salva: ${novasRegras[0].tipoSeletor} (${selectModo.value})`
                            : `✓ ${novasRegras.length} regras salvas (${selectModo.value})`;
                        safeDeps.projetarMiniTip(msg, '#10b981');
                    }
                } catch (_) {
                    if (typeof safeDeps.projetarMiniTip === 'function') {
                        try { safeDeps.projetarMiniTip('⚠️ Erro ao salvar regra manual. Verifique a expressão informada.', '#ef4444'); } catch (__) { }
                    }
                }
            });

            const boxAcoesRodape = criarEl('div');
            boxAcoesRodape.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; margin-left: auto;';
            if (typeof safeDeps.aoReselecionar === 'function') {
                const btnOutro = criarEl('button');
                btnOutro.type = 'button';
                btnOutro.className = 'jusgov-dmg-btn jusgov-dmg-btn-warn';
                btnOutro.style.cssText = 'padding: 6px 12px; font-size: 12px; background: #1e293b; color: #fbbf24; border: 1px solid #d97706; border-radius: 6px; cursor: pointer;';
                btnOutro.textContent = '🎯 Selecionar Outro';
                btnOutro.addEventListener('click', () => {
                    restaurarVisibilidadeModal();
                    this.fecharModal();
                    safeDeps.aoReselecionar();
                });
                boxAcoesRodape.appendChild(btnOutro);
            }
            boxAcoesRodape.appendChild(btnRestaurarInicio);
            boxAcoesRodape.appendChild(btnCancelar);
            boxAcoesRodape.appendChild(btnSalvar);
            rodape.appendChild(boxAcoesRodape);
            card.appendChild(rodape);
            overlay.appendChild(card);
            overlay.appendChild(this._criarFolhaEstiloIsolada(docUi));
            atualizarVisibilidadeAvisoCurto();

            overlay.addEventListener('click', (ev) => {
                if (ignorarProximoClickOverlayTeste || emModoTesteVisibilidade) {
                    ignorarProximoClickOverlayTeste = false;
                    if (timerLimparIgnorarClick) {
                        clearTimeout(timerLimparIgnorarClick);
                        timerLimparIgnorarClick = null;
                    }
                    restaurarVisibilidadeModal();
                    ev.stopPropagation();
                    return;
                }
                if (ev.target === overlay) {
                    restaurarVisibilidadeModal();
                }
            });

            ['mousedown', 'mouseup', 'click', 'focusin'].forEach((evNome) => {
                card.addEventListener(evNome, (ev) => {
                    ev.stopPropagation();
                });
            });

            let obsBlindagemSelect = null;
            const blindarSelectsContraPagina = () => {
                try {
                    card.querySelectorAll('*:not([data-jusgov-ignore="true"]):not(option):not(style)').forEach((intruso) => {
                        try { intruso.remove(); } catch (_) { }
                    });
                    card.querySelectorAll('select.jusgov-dmg-select, select.jusgov-dmg-select-sm').forEach((sel) => {
                        if (sel.hasAttribute('aria-hidden')) sel.removeAttribute('aria-hidden');
                        if (sel.tabIndex < 0) sel.tabIndex = 0;
                        if (sel.style.display === 'none' || sel.style.visibility === 'hidden' || sel.style.opacity === '0') {
                            sel.style.setProperty('display', sel.classList.contains('jusgov-dmg-select-sm') ? 'inline-block' : 'block', 'important');
                            sel.style.setProperty('visibility', 'visible', 'important');
                            sel.style.setProperty('opacity', '1', 'important');
                        }
                    });
                } catch (_) { }
            };
            if (typeof MutationObserver !== 'undefined') {
                obsBlindagemSelect = new MutationObserver(blindarSelectsContraPagina);
                obsBlindagemSelect.observe(card, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'aria-hidden', 'tabindex'] });
            }

            const docsEsc = Array.from(new Set([docUi, document, docAlvoBase].filter(Boolean)));
            const removerOuvinteEsc = () => {
                if (obsBlindagemSelect) {
                    try { obsBlindagemSelect.disconnect(); } catch (_) { }
                    obsBlindagemSelect = null;
                }
                docsEsc.forEach((d) => {
                    try { d.removeEventListener('keydown', ouvinteEsc); } catch (_) { }
                });
            };
            const ouvinteEsc = (ev) => {
                if (!overlay.isConnected) {
                    removerOuvinteEsc();
                    return;
                }
                if (ev.key === 'Escape') {
                    if (emModoTesteVisibilidade) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        restaurarVisibilidadeModal();
                        return;
                    }
                    restaurarVisibilidadeModal();
                    this.fecharModal();
                    removerOuvinteEsc();
                }
            };
            overlay._limparOuvintesModal = removerOuvinteEsc;
            docsEsc.forEach((d) => {
                try { d.addEventListener('keydown', ouvinteEsc); } catch (_) { }
            });

            /* UI-15: Injecao obrigatoria na raiz HTML (documentElement) */
            (docUi.documentElement || docUi.body).appendChild(overlay);
            if (typeof overlay.showPopover === 'function') {
                try {
                    if (overlay.matches && overlay.matches(':popover-open')) {
                        overlay.hidePopover();
                    }
                    overlay.showPopover();
                } catch (_) { }
            }
            this._p_modalAberto = overlay;
            return overlay;
            } catch (_) {
                this.fecharModal();
                if (deps && typeof deps.projetarMiniTip === 'function') {
                    try { deps.projetarMiniTip('⚠️ Não foi possível abrir o diálogo de mapeamento para este elemento.', '#ef4444'); } catch (__) { }
                }
                return null;
            }
        }

        executarInspecaoECapturaSeletorUnico(el, deps = {}) {
            try {
                if (!el) return null;
                const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
                if (!base || (typeof base.closest === 'function' && (base.closest('#jusgov-modal-mapeamento-regra') || base.closest('#jusgov-inspetor-tempo-real') || base.closest('[data-jusgov-ignore="true"]') || base.closest('[data-jusgov-inspetor="true"]')))) return null;

                const cssSimples = this.extrairSeletorCssSimples(base);
                const xpathRel = this.extrairCaminhoXPathRelativo(base);
                const xpathAbs = this.extrairCaminhoXPathAbsoluto(base);
                const xpathAbsLocal = typeof this.extrairCaminhoXPathAbsolutoLocal === 'function' ? this.extrairCaminhoXPathAbsolutoLocal(base) : '';
                const xpathNormal = typeof this.extrairCaminhoXPathNormal === 'function' ? this.extrairCaminhoXPathNormal(base) : '';
                const seletorCss = this.extrairSeletorCssSimplificado(base);
                const seletorCss2 = this.extrairSeletorCss2(base);

                const seletorPreferencial = (xpathRel && xpathRel.startsWith('//*[@id='))
                    ? xpathRel
                    : (seletorCss || xpathRel || xpathAbs);

                if (deps && typeof deps.dispararFlashBorderVisual === 'function') {
                    try {
                        const rng = document.createRange();
                        rng.selectNode(base);
                        deps.dispararFlashBorderVisual(rng, 800, '#0284c7');
                    } catch (_) { }
                }

                this.abrirModal(base, {
                    cssSimples,
                    xpathRel,
                    xpathAbs,
                    xpathAbsLocal,
                    xpathNormal,
                    seletorCss,
                    seletorCss2,
                    preferencial: seletorPreferencial
                }, deps);

                return {
                    xpathRelativo: xpathRel,
                    xpathAbsoluto: xpathAbs,
                    seletorCss,
                    seletorCss2,
                    preferencial: seletorPreferencial
                };
            } catch (_) {
                this.fecharModal();
                return null;
            }
        }
    }

        const _ext_DialogoMapeamentoRegra = [
        { g: 'JusGovLibSeletorExtratores', p: './lib-seletor-extratores.js' },
        { g: 'JusGovXPathExtratores', p: './lib-seletor-extratores.js' }
    ];
    for (let i = 0; i < _ext_DialogoMapeamentoRegra.length; i++) {
        const it = _ext_DialogoMapeamentoRegra[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(DialogoMapeamentoRegra.prototype);
        }
    }

    Object.freeze(DialogoMapeamentoRegra.prototype);
    return Object.freeze(DialogoMapeamentoRegra);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_seletor_dialogo";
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
            origem: "src/lib-seletor/lib-seletor-dialogo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
