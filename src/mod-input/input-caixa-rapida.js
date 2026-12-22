/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Teclado e Mouse
- Origem: src/mod-input/input-caixa-rapida.js
- Hash: e91b7af67ece6991ee75019fe2608408
- Sign: 01200e7055f62996684a8aa6d217f089bcdde7be607b1ec0b29ff3db7a7344ae
- ============================================================================ */

/*
 * MÓDULO: Grupo 3 - TECLADO/MOUSE: Navegação por Teclado e Entrada Rápida
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-input/input-caixa-rapida.js
 * - Classe Exportada: CaixaEntradaRapida (window.JusGovCaixaEntradaRapida)
 * - Métodos Públicos: registrarPosicaoMouse(e), tratarEventoTeclado(e), abrirCaixa(posicao), fecharCaixa(), confirmar(), get/set ativo
 * - Atalho de Disparo: Ins + Ins ou Ctrl + Insert + Insert (duplo acionamento rápido em janela <= 400ms)
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.72 (FEAT-08), Seção 6.64 (blindagem POO)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Fornecer uma Caixa de Entrada Rápida Flutuante, arrastável e de altíssima conveniência
 *    para digitação manual de dados (números de processo, datas, valores ou observações)
 *    em telas, imagens digitalizadas de autos ou PDFs embutidos sem camada OCR.
 *    Ao confirmar (Enter ou botão OK), grava imediatamente o texto digitado na Área de Transferência
 *    do sistema operacional e alimenta o histórico de dois slots com backup.
 * 2) CONTRATO POO E ENCAPSULAMENTO:
 *    Instancia a classe CaixaEntradaRapida com campos privados (#) e métodos de ciclo de vida
 *    DOM limpos, com drag-and-drop nativo na barra de título e auto-foco com seleção de texto.
 * 3) GESTÃO DE ESTADO E POSICIONAMENTO PROXI-MOUSE:
 *    Posiciona-se preferencialmente abaixo do cursor do mouse (com clamp nas bordas da viewport)
 *    ou no centro da janela caso o mouse esteja fora da área visível.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovCaixaEntradaRapida = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class CaixaEntradaRapida {
        #ativo = true;
        #ultimoInsertTimestamp = 0;
        #janelaTempoMs = 550;
        #elementoDialogo = null;
        #ultimoTextoDigitado = '';
        #posicaoMouse = { x: 0, y: 0 };
        #emArrasto = false;
        #arrastoOffset = { x: 0, y: 0 };
        #abortControllerArrasto = null;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=true]
         * @param {number} [opcoes.janelaTempoMs=400]
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.ativo === 'boolean') {
                this.#ativo = opcoes.ativo;
            }
            if (typeof opcoes.janelaTempoMs === 'number' && opcoes.janelaTempoMs > 0) {
                this.#janelaTempoMs = opcoes.janelaTempoMs;
            }
        }

        get ativo() {
            return this.#ativo;
        }

        set ativo(v) {
            this.#ativo = Boolean(v);
            if (!this.#ativo) {
                this.fecharCaixa();
            }
        }

        get isAberta() {
            return Boolean(this.#elementoDialogo && this.#elementoDialogo.isConnected);
        }

        #obterContextoRaizUi() {
            const docLocal = typeof document !== 'undefined' ? document : null;
            const winLocal = typeof window !== 'undefined' ? window : null;
            let w = winLocal;
            let ox = 0;
            let oy = 0;
            while (w && w !== w.top) {
                try {
                    const pDoc = w.parent && w.parent.document;
                    const fe = w.frameElement;
                    if (!pDoc || !pDoc.body || !fe) break;
                    const r = fe.getBoundingClientRect();
                    ox += r.left;
                    oy += r.top;
                    w = w.parent;
                } catch (_) {
                    break;
                }
            }
            /* UI-14: Aceita documentElement sem exigir body (consistente com injecao na raiz HTML) */
            const docUi = (w && w.document && (w.document.documentElement || w.document.body)) ? w.document : docLocal;
            const winUi = w || winLocal;
            return { docUi, winUi, offsetX: ox, offsetY: oy };
        }

        get ultimoTextoDigitado() {
            return this.#ultimoTextoDigitado;
        }

        /**
         * Registra as coordenadas atuais do cursor do mouse na viewport
         * @param {MouseEvent} e
         */
        registrarPosicaoMouse(e) {
            if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
                this.#posicaoMouse.x = e.clientX;
                this.#posicaoMouse.y = e.clientY;
            }
        }

        /**
         * Trata evento keydown global interceptando duplo Insert rápido (Ins + Ins ou Ctrl + Ins + Ins)
         * Blindado contra disparo duplicado entre múltiplos listeners (BUG-32) e contra repetição automática.
         * @param {KeyboardEvent} e
         * @returns {boolean} True se a caixa foi acionada
         */
        tratarEventoTeclado(e) {
            if (!this.#ativo || !e) return false;
            if (e.repeat === true) return false;

            const ehInsert = (
                e.key === 'Insert' ||
                e.code === 'Insert' ||
                (e.code === 'Numpad0' && (e.key === 'Insert' || e.key === 'Unidentified'))
            );
            if (!ehInsert) return false;

            /* Guarda de evento único (BUG-32): se o mesmo objeto KeyboardEvent passar por dois listeners
             * (ex: mod-input.js e copia-selecionar.js), evita contar 1 pressão física como 2 toques. */
            if (e.__jusgovInsertProcessado) {
                return Boolean(e.__jusgovInsertAtivouCaixa);
            }
            try {
                e.__jusgovInsertProcessado = true;
            } catch (_) { }

            // Se for duplo acionamento de Insert (puro simples ou com Ctrl, sem Alt, Shift ou Meta)
            if (!e.altKey && !e.shiftKey && !e.metaKey) {
                const agora = Date.now();
                const delta = agora - this.#ultimoInsertTimestamp;
                if (this.#ultimoInsertTimestamp > 0 && delta >= 0 && delta <= this.#janelaTempoMs) {
                    // Duplo acionamento detectado!
                    try {
                        e.__jusgovInsertAtivouCaixa = true;
                        e.preventDefault();
                        e.stopPropagation();
                    } catch (_) {}
                    this.#ultimoInsertTimestamp = 0;
                    this.abrirCaixa();
                    return true;
                }
                this.#ultimoInsertTimestamp = agora;
            }

            return false;
        }

        /**
         * Abre a Caixa de Entrada Rápida Flutuante (Singleton estrito no DOM - BUG-32)
         * @param {Object} [posicaoCustomizada=null] - { x, y } opcional
         */
        abrirCaixa(posicaoCustomizada = null) {
            if (!this.#ativo) return;

            const doc = typeof document !== 'undefined' ? document : null;
            if (!doc || !(doc.documentElement || doc.body)) return;

            const ctxUi = this.#obterContextoRaizUi();
            const docTop = ctxUi.docUi || doc;

            const todosExistentes = Array.from(doc.querySelectorAll('.jusgov-dialog-input-rapido'));
            if (docTop !== doc) {
                try {
                    const topExistentes = Array.from(docTop.querySelectorAll('.jusgov-dialog-input-rapido'));
                    for (const el of topExistentes) {
                        if (!todosExistentes.includes(el)) todosExistentes.push(el);
                    }
                } catch (_) { }
            }

            if (!this.isAberta && todosExistentes.length > 0) {
                for (const elOrfao of todosExistentes) {
                    try {
                        if (typeof elOrfao.hidePopover === 'function') elOrfao.hidePopover();
                        elOrfao.remove();
                    } catch (_) { }
                }
            } else if (this.isAberta) {
                if (this.#elementoDialogo) {
                    const inpExistente = this.#elementoDialogo.querySelector('textarea, input');
                    if (inpExistente) {
                        inpExistente.focus();
                        inpExistente.select();
                    }
                }
                return;
            }

            // 1. Criar container do diálogo flutuante no documento HTML raiz
            const dialog = docTop.createElement('div');
            dialog.className = 'jusgov-dialog-input-rapido';
            dialog.setAttribute('data-jusgov-ignore', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                dialog.setAttribute('popover', 'manual');
            }
            /* UI-14: Detecta tema escuro do navegador para evitar ofuscamento no modo escuro */
            const ehEscuroDlg = Boolean(ctxUi.winUi && typeof ctxUi.winUi.matchMedia === 'function' && ctxUi.winUi.matchMedia('(prefers-color-scheme: dark)').matches);
            const corBgDlg = ehEscuroDlg ? '#1e293b' : '#ffffff';
            const corBordaDlg = ehEscuroDlg ? '#475569' : '#94a3b8';
            const corTxtDica = ehEscuroDlg ? '#cbd5e1' : '#64748b';
            const corInpBg = ehEscuroDlg ? '#0f172a' : '#f8fafc';
            const corInpBgFocus = ehEscuroDlg ? '#020617' : '#ffffff';
            const corInpFg = ehEscuroDlg ? '#f8fafc' : '#0f172a';
            const corInpBorda = ehEscuroDlg ? '#475569' : '#cbd5e1';
            const corValBg = ehEscuroDlg ? '#0f172a' : '#f8fafc';
            const corValBorda = ehEscuroDlg ? '#334155' : '#e2e8f0';

            dialog.style.cssText = [
                'position: fixed !important',
                'right: auto !important',
                'bottom: auto !important',
                'margin: 0 !important',
                'padding: 0 !important',
                'transform: none !important',
                'z-index: 2147483647 !important',
                'isolation: isolate !important',
                'width: 390px !important',
                'max-width: calc(100vw - 20px) !important',
                'height: auto !important',
                'color-scheme: light dark !important',
                `background: ${corBgDlg} !important`,
                `border: 1px solid ${corBordaDlg} !important`,
                'border-radius: 8px !important',
                'box-shadow: 0 12px 32px rgba(15, 23, 42, 0.38) !important',
                'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important',
                'box-sizing: border-box !important',
                'user-select: none !important',
                'overflow: hidden !important',
                'display: flex !important',
                'flex-direction: column !important',
                'transition: box-shadow 0.2s ease !important'
            ].join('; ');

            // 2. Barra de Título arrastável
            const header = docTop.createElement('div');
            header.className = 'jusgov-dialog-header';
            header.style.cssText = [
                'background: #0f172a',
                'color: #f8fafc',
                'padding: 8px 12px',
                'display: flex',
                'justify-content: space-between',
                'align-items: center',
                'cursor: move',
                'font-size: 13px',
                'font-weight: 600',
                'letter-spacing: 0.3px',
                'border-bottom: 1px solid #1e293b'
            ].join('; ');

            const titulo = docTop.createElement('span');
            titulo.textContent = 'Entrada Rápida de Texto (Ins+Ins)';
            header.appendChild(titulo);

            const btnFechar = docTop.createElement('button');
            btnFechar.type = 'button';
            /* UX-108: Botao × pequeno padrao no canto superior direito */
            btnFechar.textContent = '×';
            btnFechar.title = 'Fechar (Esc)';
            btnFechar.setAttribute('aria-label', 'Fechar');
            btnFechar.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;outline:none;transition:color 0.15s ease;';
            btnFechar.onmouseover = () => { btnFechar.style.color = '#ef4444'; };
            btnFechar.onmouseout = () => { btnFechar.style.color = '#94a3b8'; };
            btnFechar.onclick = (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                this.fecharCaixa();
            };
            header.appendChild(btnFechar);
            dialog.appendChild(header);

            // 3. Corpo com Campo de Digitação
            const body = docTop.createElement('div');
            body.style.cssText = `padding: 12px; background: ${corBgDlg}; display: flex; flex-direction: column; gap: 8px;`;

            const labelDica = docTop.createElement('div');
            labelDica.textContent = 'Digite ou cole manualmente para enviar à Área de Transferência:';
            labelDica.style.cssText = `font-size: 11px; color: ${corTxtDica}; line-height: 1.3; font-weight: 500;`;
            body.appendChild(labelDica);

            const inputTexto = docTop.createElement('textarea');
            inputTexto.rows = 2;
            inputTexto.className = 'jusgov-input-rapido-campo';
            inputTexto.placeholder = 'Ex.: 9012345-67.2026.4.01.4002, 31/12/1069... (Ctrl+Enter ou Shift+Enter: quebra linha)';
            inputTexto.value = this.#ultimoTextoDigitado || '';
            inputTexto.style.cssText = [
                'width: 100%',
                'min-height: 42px',
                'max-height: 180px',
                'resize: vertical',
                'box-sizing: border-box',
                'padding: 8px 10px',
                'font-family: inherit',
                'font-size: 14px',
                'line-height: 1.35',
                `color: ${corInpFg}`,
                `background: ${corInpBg}`,
                `border: 1.5px solid ${corInpBorda}`,
                'border-radius: 6px',
                'outline: none',
                'user-select: text',
                'transition: border-color 0.15s ease, background-color 0.15s ease'
            ].join('; ');
            inputTexto.onfocus = () => {
                inputTexto.style.borderColor = '#38bdf8';
                inputTexto.style.backgroundColor = corInpBgFocus;
            };
            inputTexto.onblur = () => {
                inputTexto.style.borderColor = corInpBorda;
                inputTexto.style.backgroundColor = corInpBg;
            };
            body.appendChild(inputTexto);

            // 3.1 Painel de Checagem e Validação Matemática Online (Seção 6.143 / FEAT-33)
            const painelValidacaoOnline = docTop.createElement('div');
            painelValidacaoOnline.className = 'jusgov-input-rapido-validacao';
            painelValidacaoOnline.style.cssText = [
                'display: none',
                'font-size: 11.5px',
                'line-height: 1.4',
                'padding: 7px 10px',
                'border-radius: 6px',
                `border: 1px solid ${corValBorda}`,
                `background: ${corValBg}`,
                `color: ${corInpFg}`,
                'color: #334155',
                'word-break: break-word'
            ].join('; ');
            body.appendChild(painelValidacaoOnline);

            const atualizarValidacaoOnline = () => {
                const txt = (inputTexto.value || '').trim();
                if (!txt) {
                    painelValidacaoOnline.style.display = 'none';
                    painelValidacaoOnline.textContent = '';
                    return;
                }
                const ValidadorCtor = (typeof window !== 'undefined' && window.JusGovAvisoFlutuante) ? window.JusGovAvisoFlutuante : null;
                if (!ValidadorCtor) {
                    painelValidacaoOnline.style.display = 'none';
                    return;
                }
                if (typeof window !== 'undefined' && !window.__jusgovValidadorCaixaRapida) {
                    try { window.__jusgovValidadorCaixaRapida = new ValidadorCtor(); } catch (_) { }
                }
                const instVal = (typeof window !== 'undefined') ? window.__jusgovValidadorCaixaRapida : null;
                if (!instVal || typeof instVal.auditarEAlerta !== 'function') {
                    painelValidacaoOnline.style.display = 'none';
                    return;
                }
                const res = instVal.auditarEAlerta(txt, null);
                if (!res || (!res.msg && !res.ehWiki && res.valido)) {
                    painelValidacaoOnline.style.display = 'block';
                    painelValidacaoOnline.style.background = '#f8fafc';
                    painelValidacaoOnline.style.borderColor = '#e2e8f0';
                    painelValidacaoOnline.style.color = '#475569';
                    painelValidacaoOnline.textContent = `Texto livre (${txt.length} caractere${txt.length === 1 ? '' : 's'})`;
                    return;
                }
                painelValidacaoOnline.style.display = 'block';
                if (!res.valido) {
                    painelValidacaoOnline.style.background = '#fef2f2';
                    painelValidacaoOnline.style.borderColor = '#fecaca';
                    painelValidacaoOnline.style.color = '#991b1b';
                } else {
                    painelValidacaoOnline.style.background = '#f0fdf4';
                    painelValidacaoOnline.style.borderColor = '#bbf7d0';
                    painelValidacaoOnline.style.color = '#166534';
                }
                const textoLimpo = String(res.msg || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                painelValidacaoOnline.textContent = textoLimpo || (res.valido ? 'Bloco estruturado válido' : 'Estrutura inválida');
            };
            inputTexto.addEventListener('input', atualizarValidacaoOnline);
            atualizarValidacaoOnline();

            // 4. Rodapé com Botões de Ação
            const footer = docTop.createElement('div');
            footer.style.cssText = 'display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px;';

            const btnCancelar = docTop.createElement('button');
            btnCancelar.type = 'button';
            btnCancelar.textContent = 'Cancelar';
            btnCancelar.style.cssText = [
                'background: #f1f5f9',
                'color: #475569',
                'border: 1px solid #cbd5e1',
                'border-radius: 5px',
                'padding: 6px 14px',
                'font-size: 12px',
                'font-weight: 600',
                'cursor: pointer',
                'outline: none',
                'transition: background-color 0.15s ease'
            ].join('; ');
            btnCancelar.onmouseover = () => { btnCancelar.style.backgroundColor = '#e2e8f0'; };
            btnCancelar.onmouseout = () => { btnCancelar.style.backgroundColor = '#f1f5f9'; };
            btnCancelar.onclick = () => this.fecharCaixa();
            footer.appendChild(btnCancelar);

            const btnConfirmar = docTop.createElement('button');
            btnConfirmar.type = 'button';
            btnConfirmar.textContent = 'Copiar (Enter)';
            btnConfirmar.style.cssText = [
                'background: #2563eb',
                'color: #ffffff',
                'border: 1px solid #1d4ed8',
                'border-radius: 5px',
                'padding: 6px 16px',
                'font-size: 12px',
                'font-weight: 600',
                'cursor: pointer',
                'outline: none',
                'box-shadow: 0 1px 3px rgba(37, 99, 235, 0.3)',
                'transition: background-color 0.15s ease'
            ].join('; ');
            btnConfirmar.onmouseover = () => { btnConfirmar.style.backgroundColor = '#1d4ed8'; };
            btnConfirmar.onmouseout = () => { btnConfirmar.style.backgroundColor = '#2563eb'; };
            btnConfirmar.onclick = () => this.confirmar();
            footer.appendChild(btnConfirmar);

            body.appendChild(footer);
            dialog.appendChild(body);

            // 5. Interceptação de Teclado no Diálogo (Enter confirma; Ctrl+Enter / Shift+Enter quebra linha; Escape fecha)
            dialog.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') {
                    if (ev.ctrlKey || ev.shiftKey) {
                        ev.stopPropagation();
                        /* UI-14: Verifica activeElement em docTop tambem (dialogo montado no topo ao abrir de dentro de iframes PJe) */
                        if (ev.ctrlKey && !ev.shiftKey && (docTop.activeElement === inputTexto || document.activeElement === inputTexto)) {
                            ev.preventDefault();
                            const ini = inputTexto.selectionStart ?? inputTexto.value.length;
                            const fim = inputTexto.selectionEnd ?? inputTexto.value.length;
                            inputTexto.value = inputTexto.value.slice(0, ini) + '\n' + inputTexto.value.slice(fim);
                            inputTexto.selectionStart = inputTexto.selectionEnd = ini + 1;
                            inputTexto.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                        return;
                    }
                    ev.preventDefault();
                    ev.stopPropagation();
                    this.confirmar();
                } else if (ev.key === 'Escape') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    this.fecharCaixa();
                }
            }, { capture: true });

            // 6. Arrastabilidade (Draggable) via Header
            this.#configurarArrastabilidade(header, dialog);

            // 7. Inserir no elemento raiz da tela toda (documentElement) e promover à Top Layer
            (docTop.documentElement || docTop.body).appendChild(dialog);
            if (typeof dialog.showPopover === 'function') {
                try {
                    if (dialog.matches && dialog.matches(':popover-open')) dialog.hidePopover();
                    dialog.showPopover();
                } catch (_) { }
            }
            this.#elementoDialogo = dialog;

            // 8. Posicionamento inteligente (Proxi-Mouse com clamp ou centro da tela)
            this.#posicionarDialogo(dialog, posicaoCustomizada);

            // 9. Foco e seleção inicial
            setTimeout(() => {
                try {
                    inputTexto.focus();
                    if (inputTexto.value) {
                        inputTexto.select();
                    }
                } catch (_) {}
            }, 30);
        }

        /**
         * Posiciona a caixa flutuante perto do mouse ou centralizada na viewport
         * @param {HTMLElement} dialog
         * @param {Object} [posCustom=null]
         */
        #posicionarDialogo(dialog, posCustom = null) {
            const ctxUi = this.#obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            const docUi = ctxUi.docUi || document;
            const vw = Math.max(winUi.innerWidth || 0, docUi.documentElement ? docUi.documentElement.clientWidth : 0, 400);
            const vh = Math.max(winUi.innerHeight || 0, docUi.documentElement ? docUi.documentElement.clientHeight : 0, 300);
            const rectReal = dialog.getBoundingClientRect ? dialog.getBoundingClientRect() : null;
            const largura = Math.max(260, Math.round((rectReal && rectReal.width) || 390));
            const altura = Math.max(120, Math.round((rectReal && rectReal.height) || 160));

            let targetX;
            let targetY;

            const mouseXTop = this.#posicaoMouse.x > 0 ? (this.#posicaoMouse.x + ctxUi.offsetX) : 0;
            const mouseYTop = this.#posicaoMouse.y > 0 ? (this.#posicaoMouse.y + ctxUi.offsetY) : 0;

            if (posCustom && typeof posCustom.x === 'number' && typeof posCustom.y === 'number') {
                targetX = posCustom.x + ctxUi.offsetX;
                targetY = posCustom.y + ctxUi.offsetY;
            } else if (mouseXTop > 0 && mouseYTop > 0 && mouseXTop <= vw && mouseYTop <= vh) {
                // Proxi-Mouse: na posição do cursor
                targetX = mouseXTop - 20;
                targetY = mouseYTop + 16;
            } else {
                // Fallback: Centro da tela
                targetX = Math.round((vw - largura) / 2);
                targetY = Math.round((vh - altura) / 2);
            }

            // Clamp lateral e vertical na tela toda
            const finalX = Math.max(10, Math.min(targetX, vw - largura - 10));
            const finalY = Math.max(10, Math.min(targetY, vh - altura - 10));

            dialog.style.setProperty('left', `${Math.round(finalX)}px`, 'important');
            dialog.style.setProperty('top', `${Math.round(finalY)}px`, 'important');
        }

        /**
         * Configura o comportamento de arrastar (drag and drop) na barra de título
         * @param {HTMLElement} header
         * @param {HTMLElement} dialog
         */
        #configurarArrastabilidade(header, dialog) {
            const ctxUi = this.#obterContextoRaizUi();
            const winUi = ctxUi.winUi || window;
            if (!ctxUi.docUi) return;

            header.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                if (e.target && e.target.tagName === 'BUTTON') return;

                this.#emArrasto = true;
                const rect = dialog.getBoundingClientRect();
                this.#arrastoOffset.x = e.clientX - rect.left;
                this.#arrastoOffset.y = e.clientY - rect.top;

                if (this.#abortControllerArrasto) {
                    this.#abortControllerArrasto.abort();
                }
                this.#abortControllerArrasto = new AbortController();
                const signal = this.#abortControllerArrasto.signal;

                const aoMover = (ev) => {
                    if (!this.#emArrasto) return;
                    ev.preventDefault();
                    /* CI-04: Usa setProperty(..., 'important') para sobrescrever o posicionamento inicial e compensa coordenadas de iframe */
                    const mesmoTop = (!ev.view || ev.view === winUi);
                    const evX = ev.clientX + (mesmoTop ? 0 : ctxUi.offsetX);
                    const evY = ev.clientY + (mesmoTop ? 0 : ctxUi.offsetY);
                    const vw = Math.max(winUi.innerWidth || 0, 400);
                    const vh = Math.max(winUi.innerHeight || 0, 300);
                    const novaX = evX - this.#arrastoOffset.x;
                    const novaY = evY - this.#arrastoOffset.y;
                    const clampX = Math.max(6, Math.min(novaX, vw - dialog.offsetWidth - 6));
                    const clampY = Math.max(6, Math.min(novaY, vh - dialog.offsetHeight - 6));
                    dialog.style.setProperty('left', `${Math.round(clampX)}px`, 'important');
                    dialog.style.setProperty('top', `${Math.round(clampY)}px`, 'important');
                };

                const aoSoltar = () => {
                    this.#emArrasto = false;
                    if (this.#abortControllerArrasto) {
                        this.#abortControllerArrasto.abort();
                        this.#abortControllerArrasto = null;
                    }
                };

                winUi.addEventListener('mousemove', aoMover, { capture: true, signal });
                winUi.addEventListener('mouseup', aoSoltar, { capture: true, signal });
                if (winUi !== window) {
                    window.addEventListener('mousemove', aoMover, { capture: true, signal });
                    window.addEventListener('mouseup', aoSoltar, { capture: true, signal });
                }
            });
        }

        /**
         * Confirma o texto digitado, gravando no Clipboard e disparando aviso visual
         */
        confirmar() {
            if (!this.isAberta) return;

            const input = this.#elementoDialogo.querySelector('textarea, input');
            const textoBruto = input ? input.value : '';
            const textoLimpo = textoBruto.trim();

            if (textoLimpo.length > 0) {
                this.#ultimoTextoDigitado = textoLimpo;

                // 1. Salvar nos slots internos com backup (Slot 1 atual, Slot 2 anterior) - BLIND-01 (Seção 6.104)
                let salvouInterno = true;
                try {
                    if (typeof window !== 'undefined') {
                        if (window.JusGovMotorSelecaoTeste && typeof window.JusGovMotorSelecaoTeste.salvarClipboardInternoComBackup === 'function') {
                            salvouInterno = Boolean(window.JusGovMotorSelecaoTeste.salvarClipboardInternoComBackup({ texto: textoLimpo, html: '', formatado: false }));
                        } else {
                            const payload = { texto: textoLimpo, html: '', formatado: false, timestamp: Date.now() };
                            if (window.__JUSGOV_ULTIMO_CLIPBOARD__ && window.__JUSGOV_ULTIMO_CLIPBOARD__.texto !== textoLimpo) {
                                window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__ = window.__JUSGOV_ULTIMO_CLIPBOARD__;
                            }
                            window.__JUSGOV_ULTIMO_CLIPBOARD__ = payload;
                            window.__JUSGOV_HISTORICO_CLIPBOARD__ = window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__
                                ? [window.__JUSGOV_ULTIMO_CLIPBOARD__, window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__]
                                : [window.__JUSGOV_ULTIMO_CLIPBOARD__];
                        }
                    }
                } catch (_) {
                    salvouInterno = false;
                }

                // 2. CI-04 / ADR-109: Grava sincrono via execCommand('copy') com bandeira cross-world (zero Permissions-Policy e zero eco MAIN), usando Clipboard API somente como fallback
                if (salvouInterno) {
                    const docDlg = (this.#elementoDialogo && this.#elementoDialogo.ownerDocument) || (typeof document !== 'undefined' ? document : null);
                    const winDlg = (docDlg && docDlg.defaultView) || (typeof window !== 'undefined' ? window : null);
                    const copiarComBandeiraDom = (docAlvo, txt) => {
                        const raizDocAlvo = docAlvo && (docAlvo.documentElement || docAlvo.body);
                        if (!raizDocAlvo) return false;
                        const ta = docAlvo.createElement('textarea');
                        ta.value = txt;
                        ta.setAttribute('readonly', '');
                        ta.setAttribute('data-jusgov-ignore', 'true');
                        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
                        if (typeof window !== 'undefined') window.__JUSGOV_COPIA_PROGRAMATICA_ATIVA__ = true;
                        if (docAlvo.documentElement) docAlvo.documentElement.setAttribute('data-jusgov-copia-programatica', '1');
                        try {
                            raizDocAlvo.appendChild(ta);
                            ta.focus();
                            ta.select();
                            return Boolean(typeof docAlvo.execCommand === 'function' && docAlvo.execCommand('copy'));
                        } catch (_) {
                            return false;
                        } finally {
                            if (ta.parentNode) ta.remove();
                            if (typeof window !== 'undefined') window.__JUSGOV_COPIA_PROGRAMATICA_ATIVA__ = false;
                            if (docAlvo.documentElement) docAlvo.documentElement.removeAttribute('data-jusgov-copia-programatica');
                        }
                    };
                    const copiouSync = copiarComBandeiraDom(docDlg, textoLimpo);
                    if (!copiouSync) {
                        try {
                            const clipApi = (winDlg && winDlg.navigator && winDlg.navigator.clipboard) || (typeof navigator !== 'undefined' && navigator.clipboard);
                            if (clipApi && typeof clipApi.writeText === 'function') {
                                clipApi.writeText(textoLimpo).catch(() => { });
                            }
                        } catch (_) { }
                    }
                }

                // 3. Disparar Mini-Tip visual de confirmação proxi-mouse
                try {
                    if (typeof window !== 'undefined' && window.JusGovAvisoFlutuanteInstancia && typeof window.JusGovAvisoFlutuanteInstancia.projetarMiniTipGlobal === 'function') {
                        window.JusGovAvisoFlutuanteInstancia.projetarMiniTipGlobal(`Copiado: ${textoLimpo.substring(0, 36)}${textoLimpo.length > 36 ? '...' : ''}`, '#22c55e', 2500);
                    }
                } catch (_) {}
            }

            this.fecharCaixa();
        }

        /**
         * Fecha e remove a caixa do DOM
         */
        fecharCaixa() {
            if (this.#abortControllerArrasto) {
                this.#abortControllerArrasto.abort();
                this.#abortControllerArrasto = null;
            }
            if (this.#elementoDialogo) {
                try {
                    if (typeof this.#elementoDialogo.hidePopover === 'function') this.#elementoDialogo.hidePopover();
                    this.#elementoDialogo.remove();
                } catch (_) {}
                this.#elementoDialogo = null;
            }
            this.#emArrasto = false;
        }
    }

    Object.freeze(CaixaEntradaRapida.prototype);
    return Object.freeze(CaixaEntradaRapida);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "input_caixa_rapida";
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
            origem: "src/mod-input/input-caixa-rapida.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
