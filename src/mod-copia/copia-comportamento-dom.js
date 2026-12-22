/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-comportamento-dom.js
- Hash: 9606a7024bcb3899ba29fc284ae70ec1
- Sign: 3217d452244ec849ba362aa74e396f36ccd3711490ff2ee4981b5b31dcbe3155
- ============================================================================ */

/*
 * CLASSE: ClassificadorComportamentoDOM
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-comportamento-dom.js
 * - Classe Exportada: ClassificadorComportamentoDOM (window.JusGovComportamentoDOM)
 * - Métodos Públicos: mapearTipoParaContextoAlvo, classificarContextoElementoAlvo, deveManterSelecaoAtivaNoDom, normalizarModoRetirarSelecao, isCampoDeTextoValido, isElementoInterfaceDeEditorRico, isElementoOuAncestralContentEditable, isEditorMultilinhaValido, isElementoEmCampoEditavel, isSelecaoOuElementoEmCampoEditavel, isElementoControlePdf, isCelulaTabelaDadosLeitura, isAreaLeituraOuPdfConteudo, isElementoInterativoOuUi, isElementoInterativoClicavelDireto, isComponenteSelecaoOuDropdown, isComponenteBotaoOuFormularioEstrito, isContextoDeSistemaOuUi, isElementoClaramenteDeInterface, isTelaSistemaEstritaParaDesselecao, garantirSelecaoForcadaEmElemento, isContainerComposto, obterObjetoInterativoParaSelecaoCompleta, isElementoOcultoNoDom, extrairTextoVisivelLimpoDeElemento, isLinkMultilinha, extrairLinhaClicadaDeLink, criarRangeTextoParaEtiquetaOuObjeto, resolverRangeAltEmInterface, extrairTextoLinkUmaLinha, localizarBlocoForenseAutoSelecionavelEmInterface, isBlocoVerificavel, isTextoCampoEstruturadoForense, verificarProtecaoTamanhoMinimoInterface
 * - Dependências Injetadas: RegrasEInspetorDOM, ValidadoresForenses, FiltrosHtml, GeometriaDOM, EstagioExpressoes
 * - Regras / Seções: Mapeamento Manual de Elementos e Modos de Comportamento (4 tipos: textual/interface/editavel/semiflexivel), BUG-14..16, Seções 6.6/6.7/6.20/6.31/6.39, ARQ-09 / FEAT-73
 *
 * FINALIDADE:
 * Classe POO dedicada exclusivamente à classificação contextual de elementos DOM nos
 * 4 modos de comportamento (Leitura, Interface, Editável, Semiflexível / Ignorar),
 * detecção multicamadas de campos editáveis, extração limpa de rótulos/links e
 * política de retenção ou desseleção da seleção no navegador.
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovComportamentoDOM) {
        return;
    }

    const SELETOR_BOTAO_EXCLUSAO = '[class*="desvincular"], [class*="icon-desvincular"], [class*="close"], [class*="remove"], [class*="delete"], [class*="excluir"], [title*="Excluir"], [title*="Remover"], [title*="Desvincular"], .fa-times, .fa-close, .fa-remove, mat-icon';

    /* Classe principal do módulo: ClassificadorComportamentoDOM */
    class ClassificadorComportamentoDOM {
        _p_deps;

        constructor(dependencias = {}) {
            this._p_deps = dependencias || {};
        }

        /* Método: p obter Estado */
        _p_obterEstado() {
            return (typeof this._p_deps.obterEstado === 'function') ? (this._p_deps.obterEstado() || {}) : {};
        }

        /* Método: normalizar Modo Retirar Selecao */
        normalizarModoRetirarSelecao(val) {
            const v = String(val || '').trim().toLowerCase();
            if (v === 'com_flash' || v === 'total' || v === 'interface' || v === 'nenhuma') return v;
            return 'total_exceto_arrasto';
        }

        /* Método: mapear Tipo Para Contexto Alvo */
        mapearTipoParaContextoAlvo(tipoRegra, alvoEl) {
            if (tipoRegra === 'ignorar' || tipoRegra === 'bloqueio') return 'IGNORAR';
            if (tipoRegra === 'interface') return 'LINK_CLICAVEL';
            if (tipoRegra === 'semiflexivel') return 'SEMIFLEXIVEL';
            if (tipoRegra === 'textual') return 'LEITURA_COMUM';
            if (tipoRegra === 'editavel') {
                const tag = (alvoEl && alvoEl.tagName) ? alvoEl.tagName.toUpperCase() : '';
                if (tag === 'INPUT') {
                    const tipoInput = (alvoEl.getAttribute('type') || alvoEl.type || 'text').toLowerCase();
                    const tiposNaoTexto = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image', 'range', 'color'];
                    if (!tiposNaoTexto.includes(tipoInput) && !alvoEl.readOnly && !alvoEl.disabled) {
                        return 'CAMPO_SIMPLES_EDITAVEL';
                    }
                }
                return 'EDITOR_MULTILINHA_EDITAVEL';
            }
            return null;
        }

        /* Método: classificar Contexto Elemento Alvo */
        classificarContextoElementoAlvo(el) {
            if (!el) return 'IGNORAR';
            const atual = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (atual && typeof atual.closest === 'function' && atual.closest('[data-jusgov-ignore]')) {
                return 'IGNORAR';
            }

            const inspetor = this._p_deps.regrasEInspetor;
            const regraUsuario = (atual && inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function')
                ? inspetor.obterClassificacaoRegraCustomizada(atual, true)
                : null;
            if (regraUsuario) {
                const ctxUsuario = this.mapearTipoParaContextoAlvo(regraUsuario, atual);
                if (ctxUsuario) return ctxUsuario;
            }

            if (atual) {
                const ehInputSeletorPaginaPdf = (atual.tagName === 'INPUT' && (
                    atual.id === 'pageSelector' ||
                    atual.getAttribute('aria-label') === 'Número da página' ||
                    (typeof atual.closest === 'function' && atual.closest('viewer-page-selector'))
                ));
                if (ehInputSeletorPaginaPdf) return 'CAMPO_SIMPLES_EDITAVEL';
            }

            if (atual && this.isElementoInterfaceDeEditorRico(atual)) {
                return 'LINK_CLICAVEL';
            }

            if (atual && this.isElementoEmCampoEditavel(atual)) {
                return this.mapearTipoParaContextoAlvo('editavel', atual);
            }

            const docOwner = (atual && atual.ownerDocument) ? atual.ownerDocument : document;
            if (docOwner && docOwner.body && (
                docOwner.body.isContentEditable ||
                docOwner.body.contentEditable === 'true' ||
                (docOwner.body.getAttribute && docOwner.body.getAttribute('contenteditable') === 'true') ||
                docOwner.designMode === 'on'
            )) {
                return 'EDITOR_MULTILINHA_EDITAVEL';
            }

            const tipoCascata = (inspetor && typeof inspetor.resolverTipoElementoPorPrioridade === 'function')
                ? inspetor.resolverTipoElementoPorPrioridade(el)
                : 'textual';
            return this.mapearTipoParaContextoAlvo(tipoCascata, atual) || 'LEITURA_COMUM';
        }

        /* Método: is Elemento Controle Pdf */
        isElementoControlePdf(el) {
            return el ? (this.classificarContextoElementoAlvo(el) === 'LINK_CLICAVEL') : false;
        }

        /* Método: is Celula Tabela Dados Leitura */
        isCelulaTabelaDadosLeitura(el) {
            if (!el) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base || typeof base.closest !== 'function') return false;
            const celula = base.closest('td, th, [role="cell"], [role="gridcell"], .rich-table-cell');
            if (!celula) return false;
            return this.classificarContextoElementoAlvo(base) === 'LEITURA_COMUM';
        }

        /* Método: is Area Leitura Ou Pdf Conteudo */
        isAreaLeituraOuPdfConteudo(el) {
            if (!el) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return false;
            const ctx = this.classificarContextoElementoAlvo(base);
            if (typeof document !== 'undefined' && document.contentType === 'application/pdf') {
                return ctx !== 'LINK_CLICAVEL' && ctx !== 'IGNORAR';
            }
            return ctx === 'LEITURA_COMUM';
        }

        /* Método: is Elemento Interativo Ou Ui */
        isElementoInterativoOuUi(el) {
            if (!el) return false;
            const ctx = this.classificarContextoElementoAlvo(el);
            return ctx === 'LINK_CLICAVEL' || ctx === 'SEMIFLEXIVEL';
        }

        /* Método: is Elemento Interativo Clicavel Direto */
        isElementoInterativoClicavelDireto(el) {
            return el ? (this.classificarContextoElementoAlvo(el) === 'LINK_CLICAVEL') : false;
        }

        /* Método: is Componente Selecao Ou Dropdown */
        isComponenteSelecaoOuDropdown(el) {
            return el ? (this.classificarContextoElementoAlvo(el) === 'LINK_CLICAVEL') : false;
        }

        /* Método: is Componente Botao Ou Formulario Estrito */
        isComponenteBotaoOuFormularioEstrito(el) {
            if (!el) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base || base.nodeType !== Node.ELEMENT_NODE) return false;
            const ctx = this.classificarContextoElementoAlvo(base);
            if (ctx !== 'LINK_CLICAVEL' && ctx !== 'CAMPO_SIMPLES_EDITAVEL') return false;
            return Boolean(base.closest && base.closest(
                'button, input, select, textarea, label, option, optgroup, summary, [role="button"], [role="combobox"], [role="switch"], [role="checkbox"], [role="radio"], [role="slider"], [role="spinbutton"], .btn, [class*="btn-"], .button, [class*="-button"], .mat-button, .mat-icon-button, .mat-raised-button, .mat-flat-button, .mat-stroked-button, .p-button, .ui-button'
            ));
        }

        isContextoDeSistemaOuUi(el) {
            if (!el) return false;
            const ctx = this.classificarContextoElementoAlvo(el);
            return ctx === 'LINK_CLICAVEL' || ctx === 'SEMIFLEXIVEL';
        }

        isElementoClaramenteDeInterface(el) {
            return el ? (this.classificarContextoElementoAlvo(el) === 'LINK_CLICAVEL') : false;
        }

        isTelaSistemaEstritaParaDesselecao(el) {
            if (!el) return false;
            const ctx = this.classificarContextoElementoAlvo(el);
            return ctx === 'LINK_CLICAVEL' || ctx === 'SEMIFLEXIVEL';
        }

        deveManterSelecaoAtivaNoDom(noOuElemento, eraArrasto = false) {
            const est = this._p_obterEstado();
            const modoRet = est.modoRetirarSelecao;
            const tempoFlash = est.tempoFlashBorderMs;
            if (modoRet === 'nenhuma') return true;
            if (modoRet === 'com_flash') return (tempoFlash === 0);
            if (modoRet === 'total') return false;
            if (!noOuElemento) return true;

            const inspetor = this._p_deps.regrasEInspetor;
            const regraUsuario = (inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function')
                ? inspetor.obterClassificacaoRegraCustomizada(noOuElemento, true)
                : null;
            if (regraUsuario) {
                const ctxUsuario = this.mapearTipoParaContextoAlvo(regraUsuario, noOuElemento);
                if (ctxUsuario) {
                    return (ctxUsuario !== 'LINK_CLICAVEL' && ctxUsuario !== 'SEMIFLEXIVEL' && ctxUsuario !== 'IGNORAR');
                }
            }
            const ctx = this.classificarContextoElementoAlvo(noOuElemento);
            if (ctx === 'LINK_CLICAVEL' || ctx === 'SEMIFLEXIVEL' || ctx === 'IGNORAR') {
                return false;
            }
            if (modoRet === 'total_exceto_arrasto') {
                return (eraArrasto === true);
            }
            return true;
        }

        isCampoDeTextoValido(target) {
            if (!target || target.nodeType !== Node.ELEMENT_NODE) return false;
            const tag = (target.tagName || '').toUpperCase();
            if (tag === 'INPUT') {
                const type = (target.getAttribute('type') || target.type || 'text').toLowerCase();
                const tiposNaoTexto = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image', 'range', 'color'];
                return !tiposNaoTexto.includes(type) && !target.readOnly && !target.disabled;
            }
            if (tag === 'TEXTAREA') {
                return !target.readOnly && !target.disabled;
            }
            return false;
        }

        isElementoInterfaceDeEditorRico(target) {
            if (!target) return false;
            const base = (target.nodeType === Node.TEXT_NODE) ? target.parentElement : target;
            if (!base || base.nodeType !== Node.ELEMENT_NODE) return false;
            const attrCe = (base.getAttribute && base.getAttribute('contenteditable') || '').toLowerCase();
            if (attrCe === 'true' || attrCe === 'plaintext-only') return false;
            const inspetor = this._p_deps.regrasEInspetor;
            return (inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function')
                ? (inspetor.obterClassificacaoRegraCustomizada(base) === 'interface')
                : false;
        }

        isElementoOuAncestralContentEditable(target) {
            if (!target) return false;
            try {
                const el = (target.nodeType === Node.TEXT_NODE) ? target.parentElement : target;
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
                if (this.isElementoInterfaceDeEditorRico(el)) return false;

                const inspetor = this._p_deps.regrasEInspetor;
                const regraUsuarioEditavel = (inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function')
                    ? inspetor.obterClassificacaoRegraCustomizada(el, true)
                    : null;
                if (regraUsuarioEditavel) {
                    return regraUsuarioEditavel === 'editavel';
                }

                const docOwner = el.ownerDocument || document;
                let atual = el;
                let profundidade = 0;

                while (atual && atual !== docOwner && profundidade < 35) {
                    profundidade++;
                    if (atual.nodeType === Node.ELEMENT_NODE) {
                        const attrCe = (atual.getAttribute('contenteditable') || '').toLowerCase();
                        if (attrCe === 'false') return false;
                        if (attrCe === 'true' || attrCe === 'plaintext-only' || atual.contentEditable === 'true' || atual.isContentEditable === true) {
                            return true;
                        }
                        const tagUpper = (atual.tagName || '').toUpperCase();
                        if (tagUpper === 'RICH-TEXTAREA') return true;
                        const role = (atual.getAttribute && atual.getAttribute('role')) || '';
                        if ((role === 'textbox' || role === 'searchbox') && atual.getAttribute('aria-readonly') !== 'true') {
                            return true;
                        }
                        const cls = (typeof atual.className === 'string') ? atual.className : '';
                        if (cls && /\b(cke_editable|ck-editor__editable|ck-content|mce-content-body|ql-editor|ProseMirror|editor-content-area|monaco-editor|CodeMirror)\b/i.test(cls)) {
                            if (
                                atual.isContentEditable || attrCe === 'true' || attrCe === '' ||
                                (docOwner.body && (docOwner.body.isContentEditable || (docOwner.body.getAttribute && docOwner.body.getAttribute('contenteditable') === 'true'))) ||
                                docOwner.designMode === 'on'
                            ) {
                                return true;
                            }
                        }
                    }
                    atual = atual.parentElement || (atual.getRootNode && atual.getRootNode().host) || null;
                }

                if (docOwner && (
                    docOwner.designMode === 'on' ||
                    (docOwner.body && (
                        docOwner.body.isContentEditable === true ||
                        docOwner.body.contentEditable === 'true' ||
                        (docOwner.body.getAttribute && docOwner.body.getAttribute('contenteditable') === 'true')
                    ))
                )) {
                    return true;
                }
                return false;
            } catch (_) {
                return false;
            }
        }

        isEditorMultilinhaValido(target) {
            if (!target) return false;
            try {
                const el = (target.nodeType === Node.TEXT_NODE) ? target.parentElement : target;
                if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
                if (this.isElementoInterfaceDeEditorRico(el)) return false;
                const tagUpper = (el.tagName || '').toUpperCase();
                if (tagUpper === 'TEXTAREA' || tagUpper === 'RICH-TEXTAREA') {
                    return !el.readOnly && !el.disabled;
                }
                if (this.isElementoOuAncestralContentEditable(el)) return true;
                if (typeof el.closest === 'function') {
                    const edTextarea = el.closest('textarea, rich-textarea');
                    if (edTextarea) return !edTextarea.readOnly && !edTextarea.disabled;
                }
                return false;
            } catch (_) {
                return false;
            }
        }

        isElementoEmCampoEditavel(node) {
            if (!node) return false;
            try {
                let el = (node.nodeType === Node.TEXT_NODE) ? node.parentElement : node;
                if (!el) return false;
                if (el.nodeType !== Node.ELEMENT_NODE) {
                    if (el.parentElement) el = el.parentElement;
                    else return false;
                }

                const inspetor = this._p_deps.regrasEInspetor;
                const regraUsuarioEditavel = (inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function')
                    ? inspetor.obterClassificacaoRegraCustomizada(el, true)
                    : null;
                if (regraUsuarioEditavel) {
                    return regraUsuarioEditavel === 'editavel';
                }

                const docOwner = el.ownerDocument || document;
                const tagDireta = (el.tagName || '').toUpperCase();
                if (tagDireta === 'TEXTAREA' || tagDireta === 'RICH-TEXTAREA') {
                    return (!el.readOnly && !el.disabled);
                }
                if (tagDireta === 'INPUT') {
                    const tipoInput = (el.getAttribute && el.getAttribute('type') || el.type || 'text').toLowerCase();
                    const tiposNaoTexto = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image', 'range', 'color'];
                    return (!tiposNaoTexto.includes(tipoInput) && !el.readOnly && !el.disabled);
                }

                const attrCeProprio = (el.getAttribute && el.getAttribute('contenteditable') || '').toLowerCase();
                const ehEditorDireto = el.isContentEditable || attrCeProprio === 'true' || attrCeProprio === 'plaintext-only' || (attrCeProprio === '' && el.hasAttribute && el.hasAttribute('contenteditable'));
                if (!ehEditorDireto && this.isElementoInterfaceDeEditorRico(el)) {
                    return false;
                }

                if (attrCeProprio !== 'false' && (!el.getAttribute || el.getAttribute('aria-readonly') !== 'true') && !el.readOnly && !el.disabled) {
                    if (inspetor && typeof inspetor.obterClassificacaoRegraCustomizada === 'function' && inspetor.obterClassificacaoRegraCustomizada(el) === 'editavel') {
                        return true;
                    }
                }

                const seletorEditavel = 'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="image"]):not([type="range"]):not([type="color"]):not([type="hidden"]), textarea, rich-textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"]:not([aria-readonly="true"]), [role="searchbox"]:not([aria-readonly="true"]), [data-slate-editor], [data-lexical-editor]';
                if (typeof el.closest === 'function') {
                    if ((typeof el.matches === 'function' && el.matches(seletorEditavel)) || el.closest(seletorEditavel)) {
                        return true;
                    }
                }

                if (el.isContentEditable || el.contentEditable === 'true' || el.contentEditable === 'plaintext-only') {
                    return true;
                }

                let atual = el;
                let profundidade = 0;
                while (atual && atual !== docOwner && profundidade < 35) {
                    profundidade++;
                    if (atual.nodeType === Node.ELEMENT_NODE) {
                        if (atual.isContentEditable || atual.contentEditable === 'true' || atual.contentEditable === 'plaintext-only') return true;
                        const attrCe = (atual.getAttribute && atual.getAttribute('contenteditable') || '').toLowerCase();
                        if (attrCe === 'true' || attrCe === 'plaintext-only' || (attrCe === '' && atual.hasAttribute && atual.hasAttribute('contenteditable'))) return true;
                        const role = atual.getAttribute && atual.getAttribute('role');
                        if ((role === 'textbox' || role === 'searchbox') && atual.getAttribute('aria-readonly') !== 'true') return true;
                        const tag = (atual.tagName || '').toUpperCase();
                        if (tag === 'TEXTAREA' || tag === 'RICH-TEXTAREA') return (!atual.readOnly && !atual.disabled);
                        if (tag === 'INPUT') {
                            const tipo = (atual.getAttribute('type') || atual.type || 'text').toLowerCase();
                            const tiposNaoTexto = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image', 'range', 'color'];
                            if (!tiposNaoTexto.includes(tipo) && !atual.readOnly && !atual.disabled) return true;
                        }
                        if (atual.classList && (
                            atual.classList.contains('ql-editor') || atual.classList.contains('ProseMirror') ||
                            atual.classList.contains('cke_editable') || atual.classList.contains('ck-editor__editable') ||
                            atual.classList.contains('ck-content') || atual.classList.contains('monaco-editor') ||
                            atual.classList.contains('CodeMirror') || atual.classList.contains('mce-content-body')
                        )) {
                            if (
                                atual.isContentEditable || attrCe === 'true' || attrCe === 'plaintext-only' ||
                                (atual.hasAttribute && atual.hasAttribute('contenteditable') && attrCe !== 'false') ||
                                (docOwner.body && (docOwner.body.isContentEditable || (docOwner.body.getAttribute && docOwner.body.getAttribute('contenteditable') === 'true'))) ||
                                docOwner.designMode === 'on'
                            ) {
                                return true;
                            }
                        }
                    }
                    atual = atual.parentElement || (atual.getRootNode && atual.getRootNode().host) || null;
                }

                if (docOwner && docOwner.activeElement && docOwner.activeElement !== docOwner.body && docOwner.activeElement !== docOwner.documentElement) {
                    const ativo = docOwner.activeElement;
                    if (el === ativo || (el.contains && el.contains(ativo))) {
                        const tagAtivo = (ativo.tagName || '').toUpperCase();
                        if (tagAtivo === 'TEXTAREA' || tagAtivo === 'RICH-TEXTAREA') return true;
                        if (tagAtivo === 'INPUT') {
                            const tipo = (ativo.getAttribute('type') || ativo.type || 'text').toLowerCase();
                            const tiposNaoTexto = ['button', 'submit', 'reset', 'checkbox', 'radio', 'hidden', 'file', 'image', 'range', 'color'];
                            if (!tiposNaoTexto.includes(tipo)) return true;
                        }
                        if (ativo.isContentEditable || ativo.contentEditable === 'true') return true;
                        if (ativo.getAttribute && (ativo.getAttribute('role') === 'textbox' || ativo.getAttribute('role') === 'searchbox')) return true;
                        if (typeof ativo.closest === 'function' && ativo.closest('[contenteditable]:not([contenteditable="false"]), .ql-editor, .ProseMirror, rich-textarea')) return true;
                    }
                }

                return false;
            } catch (_) {
                return false;
            }
        }

        isSelecaoOuElementoEmCampoEditavel(alvo) {
            if (!alvo) {
                if (typeof document !== 'undefined' && document.activeElement) {
                    const ativo = document.activeElement;
                    if (ativo && ativo !== document.body && ativo !== document.documentElement) {
                        return this.isElementoEmCampoEditavel(ativo);
                    }
                }
                return false;
            }

            if (typeof alvo.rangeCount === 'number') {
                if (alvo.rangeCount === 0) return false;
                try {
                    return this.isSelecaoOuElementoEmCampoEditavel(alvo.getRangeAt(0));
                } catch (_) {
                    return false;
                }
            }

            if (typeof alvo.commonAncestorContainer !== 'undefined') {
                if (this.isElementoEmCampoEditavel(alvo.commonAncestorContainer)) return true;
                if (alvo.startContainer && this.isElementoEmCampoEditavel(alvo.startContainer)) return true;
                if (alvo.endContainer && this.isElementoEmCampoEditavel(alvo.endContainer)) return true;
                if (typeof document !== 'undefined' && document.activeElement) {
                    const ativo = document.activeElement;
                    if (ativo && ativo !== document.body && ativo !== document.documentElement && this.isElementoEmCampoEditavel(ativo)) {
                        try {
                            const anc = alvo.commonAncestorContainer;
                            if (anc === ativo || (ativo.contains && ativo.contains(anc)) || (anc && anc.contains && anc.contains(ativo))) {
                                return true;
                            }
                        } catch (_) { }
                    }
                }
                return false;
            }

            if (this.isElementoEmCampoEditavel(alvo)) return true;

            if (typeof document !== 'undefined' && document.activeElement) {
                const ativo = document.activeElement;
                if (ativo && ativo !== document.body && ativo !== document.documentElement && this.isElementoEmCampoEditavel(ativo)) {
                    try {
                        if (alvo === ativo || (ativo.contains && ativo.contains(alvo)) || (alvo.contains && alvo.contains(ativo))) {
                            return true;
                        }
                    } catch (_) { }
                }
            }
            return false;
        }

        garantirSelecaoForcadaEmElemento(alvo) {
            if (!alvo || alvo.nodeType !== Node.ELEMENT_NODE) return;
            try {
                /* COP-09: Delega CSS de selecao forcada a BaseModulo.aplicarCssNativo (Constructable Stylesheets) */
                const idEstiloForcado = 'jusgov-estilo-selecao-forcada';
                const cssSelForc = '[data-jusgov-selecionavel="true"], [data-jusgov-selecionavel="true"] * { -webkit-user-select: text !important; user-select: text !important; -webkit-user-drag: none !important; }';
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.aplicarCssNativo === 'function') {
                    JusGovBaseModulo.aplicarCssNativo(document, cssSelForc, idEstiloForcado);
                } else {
                    const raizCss = document.head || document.documentElement;
                    if (raizCss && !document.getElementById(idEstiloForcado)) {
                        const st = document.createElement('style');
                        st.id = idEstiloForcado;
                        st.setAttribute('data-jusgov-ignore', 'true');
                        st.textContent = cssSelForc;
                        raizCss.appendChild(st);
                    }
                }
                const containerInterativo = (typeof alvo.closest === 'function')
                    ? (alvo.closest('button, input[type="button"], input[type="submit"], input[type="reset"], a, summary, label, th, td, nav, header, [role="tab"], [role="button"], [role="menuitem"], [role="option"], [role="switch"], [role="link"]') || alvo)
                    : alvo;
                containerInterativo.setAttribute('data-jusgov-selecionavel', 'true');
                const linkAncestral = (typeof alvo.closest === 'function') ? alvo.closest('a') : null;
                if (linkAncestral) linkAncestral.setAttribute('draggable', 'false');
            } catch (_) { }
        }

        isContainerComposto(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
            const tag = (el.tagName || '').toUpperCase();
            if (['BODY', 'HTML', 'MAIN', 'ARTICLE', 'SECTION', 'TABLE', 'TBODY', 'THEAD', 'TR', 'UL', 'OL', 'FORM', 'FIELDSET', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'P', 'PRE', 'BLOCKQUOTE'].includes(tag)) {
                return true;
            }
            const cls = (typeof el.className === 'string') ? el.className.toLowerCase() : '';
            if (cls && (
                cls.includes('card') || cls.includes('tarefa') || cls.includes('timeline') ||
                cls.includes('pje-task') || cls.includes('panel') || cls.includes('row') ||
                cls.includes('container') || cls.includes('list-group') || cls.includes('col-') ||
                cls.includes('dtpolo') || cls.includes('polo')
            )) {
                return true;
            }
            if (el.querySelector('table, tr, td, p, h1, h2, h3, h4, h5, h6, [class*="card"], [class*="tarefa"], [class*="timeline"], [class*="row"], [class*="col-"], [class*="dtPolo"], [class*="polo"]')) {
                return true;
            }
            const controles = Array.from(el.querySelectorAll('button, a, input, select, [role="button"], [class*="label-etiqueta"], [class*="badge"], [class*="chip"]'))
                .filter(c => !c.closest(SELETOR_BOTAO_EXCLUSAO));
            if (controles.length > 1) return true;
            const txt = (el.innerText || el.textContent || '').trim();
            return txt.length > 120;
        }

        obterObjetoInterativoParaSelecaoCompleta(alvo) {
            if (!alvo) return null;
            const elBase = alvo.nodeType === Node.ELEMENT_NODE ? alvo : alvo.parentElement;
            if (!elBase || typeof elBase.closest !== 'function') return null;

            const SELETOR_ETIQUETA_OU_BADGE = [
                '[class*="label-etiqueta"]', '[class*="label-info"]', '[class*="label-warning"]',
                '[class*="label-success"]', '[class*="label-danger"]', '[class*="label-primary"]',
                '[class*="label-default"]', '[class*="label-secondary"]', '[class*="badge"]',
                '[class*="chip"]', '[class*="tag"]', '[class*="pill"]', '[pmr-cor-padrao-etiqueta]',
                '[class*="etiqueta"]', '.label'
            ].join(', ');

            const containerEtiqueta = elBase.closest(SELETOR_ETIQUETA_OU_BADGE);
            if (containerEtiqueta) {
                if (elBase.closest(SELETOR_BOTAO_EXCLUSAO)) return null;
                if (elBase !== containerEtiqueta && (elBase.tagName === 'SPAN' || elBase.tagName === 'B' || elBase.tagName === 'STRONG' || elBase.tagName === 'EM')) {
                    return elBase;
                }
                const spans = Array.from(containerEtiqueta.querySelectorAll('span, b, strong, em'));
                const spanTexto = spans.find(sp => !sp.closest(SELETOR_BOTAO_EXCLUSAO) && (sp.innerText || sp.textContent || '').trim().length > 0);
                if (spanTexto) return spanTexto;
                if (!this.isContainerComposto(containerEtiqueta)) return containerEtiqueta;
            }

            const elSemantico = elBase.closest(
                'label, a[href], a, button, input[type="button"], input[type="submit"], input[type="reset"], summary, option, select, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"], [role="option"], [role="switch"], [role="link"], [role="treeitem"], [role="combobox"], [aria-haspopup], [aria-expanded], [class*="menu-item"], [class*="menuitem"], [class*="dropdown-item"], [class*="ui-selectonemenu-item"], [class*="select2-results__option"], li'
            );
            if (elSemantico && !this.isContainerComposto(elSemantico)) {
                if (elSemantico.tagName === 'LI') {
                    const parenteLista = elSemantico.closest('[role="listbox"], [role="menu"], ul, ol');
                    const ehItemInterativo = parenteLista && (
                        this.isElementoInterativoOuUi(parenteLista) ||
                        (elSemantico.className && (elSemantico.className.includes('item') || elSemantico.className.includes('option')))
                    );
                    if (ehItemInterativo) return elSemantico;
                } else {
                    return elSemantico;
                }
            }

            const docBaseInt = (elBase && elBase.ownerDocument) || (typeof document !== 'undefined' ? document : null);
            const winBaseInt = (docBaseInt && docBaseInt.defaultView) || (typeof window !== 'undefined' ? window : null);
            let atual = elBase;
            let profundidade = 0;
            while (atual && (!docBaseInt || (atual !== docBaseInt.body && atual !== docBaseInt.documentElement)) && profundidade < 2) {
                profundidade++;
                if (!this.isContainerComposto(atual)) {
                    const tagUpper = (atual.tagName || '').toUpperCase();
                    if (['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE', 'BLOCKQUOTE'].includes(tagUpper)) break;
                    const cls = (typeof atual.className === 'string') ? atual.className.toLowerCase() : '';
                    const temClasseBotao = cls && (
                        /\bbtn\b/.test(cls) || /\bbutton\b/.test(cls) || cls.includes('btn-') ||
                        cls.includes('ui-button') || cls.includes('mat-button') || cls.includes('toolbarbutton')
                    );
                    const temAcaoExplicita = atual.hasAttribute('onclick') || atual.hasAttribute('jsaction') ||
                        atual.hasAttribute('data-action') || atual.hasAttribute('ng-click');
                    if (temClasseBotao || temAcaoExplicita) {
                        try {
                            const st = (winBaseInt && typeof winBaseInt.getComputedStyle === 'function') ? winBaseInt.getComputedStyle(atual) : null;
                            if (st && st.cursor === 'pointer') {
                                const txt = (atual.innerText || atual.textContent || '').trim();
                                if (txt.length > 0 && txt.length <= 60 && !txt.includes('\n')) return atual;
                            }
                        } catch (_) { }
                    }
                }
                atual = atual.parentElement;
            }
            return null;
        }

        isTextoCampoEstruturadoForense(texto) {
            const validadores = this._p_deps.validadores;
            return validadores ? validadores.isTextoCampoEstruturadoForense(texto) : false;
        }

        verificarProtecaoTamanhoMinimoInterface(texto, elAlvo, temModificadorTeclado, minimoCustomizado = null) {
            const est = this._p_obterEstado();
            const validadores = this._p_deps.validadores;
            const minEfetivo = (typeof minimoCustomizado === 'number') ? minimoCustomizado : est.minimoCaracteresInterface;
            return validadores ? validadores.verificarProtecaoTamanhoMinimoInterface(texto, elAlvo, temModificadorTeclado, minEfetivo) : true;
        }

        localizarBlocoForenseAutoSelecionavelEmInterface(texto, idxCursor, numCliques = 1, combinarDataHoraNoCliqueUnico = false) {
            const validadores = this._p_deps.validadores;
            if (validadores && typeof validadores.localizarBlocoForenseAutoSelecionavelEmInterface === 'function') {
                return validadores.localizarBlocoForenseAutoSelecionavelEmInterface(texto, idxCursor, numCliques, combinarDataHoraNoCliqueUnico, this._p_deps.estagio2);
            }
            return null;
        }
    }

        const _ext_ClassificadorComportamentoDOM = [
        { g: 'JusGovCopiaComportamentoLinks', p: './copia-comportamento-links.js' }
    ];
    for (let i = 0; i < _ext_ClassificadorComportamentoDOM.length; i++) {
        const it = _ext_ClassificadorComportamentoDOM[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(ClassificadorComportamentoDOM.prototype);
        }
    }

    Object.freeze(ClassificadorComportamentoDOM.prototype);
    window.JusGovComportamentoDOM = Object.freeze(ClassificadorComportamentoDOM);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_comportamento_dom";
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
            origem: "src/mod-copia/copia-comportamento-dom.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
