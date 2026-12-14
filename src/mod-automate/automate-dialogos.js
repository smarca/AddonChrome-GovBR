/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-dialogos.js
- Hash: d026dc1d3eddd414c23720bc9ffd8567
- Sign: 700b8ee51fe546248b6e53dc6e093f3320b55ee29b1e35dc6d1db1db88b2461b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-dialogos.js
 *
 * @MAPA-IA
 * - Arquivo: src/mod-automate/automate-dialogos.js
 * - Modulo: mod-automate (Submodulo de Dialogos Modais Nativos HTML5 / Shadow DOM)
 * - Contexto: Content Script / ISOLATED World e Runners Headless V8
 * - Dependencias: Zero dependencias externas (usa Shadow DOM + tema nativo claro/escuro do navegador)
 * - Responsabilidade: Renderizar nativamente os dialogos declarativos interativos (`DialogoCFG`,
 *   `DialogoAção`, `DialogoStartTarefa`, `ShowMessageWithTimeout` e `exibirFormularioDeclarativoCompacto`),
 *   sempre ultra-compactos, blindados contra CSS/JS da pagina e com suporte a mock/headless.
 * - Isolamento: 100% independente; pode ser removido sem quebrar nenhum outro modulo.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateDialogos = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ID_CONTAINER_DIALOGO = 'jusgov-automate-dialog-overlay';
    let _cssExternoDialogoCache = '';
    /* Pré-carrega folha externa automate-dialogos.css com fallback seguro para ambientes headless */
    (function preCarregarCssExternoDialogo() {
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function' && typeof fetch === 'function') {
                fetch(chrome.runtime.getURL('src/mod-automate/automate-dialogos.css'))
                    .then((r) => (r && r.ok ? r.text() : ''))
                    .then((tx) => {
                        const limpo = String(tx || '').replace(/^\uFEFF/, '').replace(/^@charset[^;]+;\s*/i, '').trim();
                        if (limpo) _cssExternoDialogoCache = limpo;
                    })
                    .catch(() => { });
            }
        } catch (_) { }
    })();

    const CSS_DIALOGO_COMPACTO_NATIVO = `
:host, .jg-dlg-backdrop {
    color-scheme: light dark;
    --dlg-bg: #ffffff; --dlg-surface: #f8f9fa; --dlg-input: #ffffff;
    --dlg-fg: #202124; --dlg-muted: #5f6368; --dlg-border: #dadce0;
    --dlg-primary: #1a73e8; --dlg-primary-hover: #1557b0; --dlg-primary-fg: #ffffff;
    --dlg-btn-bg: #f1f3f4; --dlg-btn-hover: #e8eaed; --dlg-shadow: 0 10px 28px rgba(0,0,0,0.28);
}
@media (prefers-color-scheme: dark) {
    :host, .jg-dlg-backdrop {
        --dlg-bg: #292a2d; --dlg-surface: #202124; --dlg-input: #202124;
        --dlg-fg: #e8eaed; --dlg-muted: #9aa0a6; --dlg-border: #3c4043;
        --dlg-primary: #8ab4f8; --dlg-primary-hover: #aecbfa; --dlg-primary-fg: #202124;
        --dlg-btn-bg: #35363a; --dlg-btn-hover: #3c4043; --dlg-shadow: 0 12px 32px rgba(0,0,0,0.58);
    }
}
* { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--dlg-border) transparent; }
*::-webkit-scrollbar { width: 5px; height: 5px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb { background: var(--dlg-border); border-radius: 999px; }
*::-webkit-scrollbar-thumb:hover { background: var(--dlg-muted); }
*::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }
*::-webkit-scrollbar-corner { background: transparent; }
.jg-dlg-backdrop {
    position: fixed; inset: 0; width: 100vw; height: 100vh;
    background: rgba(2, 6, 23, 0.52); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center;
    padding: 6px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    font-size: 11px; line-height: 1.25; color: var(--dlg-fg);
}
.jg-dlg-card {
    background: var(--dlg-bg); color: var(--dlg-fg); border: 1px solid var(--dlg-border);
    border-radius: 10px; box-shadow: 0 16px 40px rgba(0,0,0,0.38); width: min(396px, 95vw);
    max-height: min(92vh, calc(100vh - 12px)); display: flex; flex-direction: column;
    overflow: hidden; position: relative;
}
.jg-dlg-header {
    background: var(--dlg-surface); color: var(--dlg-fg); border-bottom: 1px solid var(--dlg-border);
    padding: 8px 12px; font-size: 12.5px; font-weight: 700; display: flex; align-items: center;
    justify-content: space-between; gap: 6px; cursor: move; user-select: none; flex-shrink: 0;
}
.jg-dlg-close {
    background: transparent; border: none; color: var(--dlg-muted); font-size: 15px;
    line-height: 1; padding: 1px 5px; border-radius: 4px; cursor: pointer;
}
.jg-dlg-close:hover { background: var(--dlg-btn-hover); color: var(--dlg-fg); }
.jg-dlg-body {
    padding: 10px 12px; overflow-y: auto; flex: 1 1 auto; display: flex;
    flex-direction: column; gap: 3px; background: var(--dlg-bg);
}
.jg-dlg-footer {
    padding: 8px 12px; background: var(--dlg-surface); border-top: 1px solid var(--dlg-border);
    display: flex; justify-content: flex-end; gap: 6px; flex-shrink: 0;
}
.jg-dlg-sec { font-size: 10.5px; font-weight: 600; color: var(--dlg-muted); margin: 2px 0 1px 0; }
.jg-dlg-sep { height: 1px; background: var(--dlg-border); margin: 2px 0; flex-shrink: 0; }
.jg-dlg-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 8px; align-items: center; }
.jg-dlg-chk {
    display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 400;
    color: var(--dlg-fg); cursor: pointer; margin: 0; padding: 1px 0; line-height: 1.2;
    user-select: none; min-width: 0;
}
.jg-dlg-chk span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jg-dlg-chk input[type="checkbox"], .jg-dlg-chk input[type="radio"] {
    margin: 0; width: 12.5px; height: 12.5px; accent-color: var(--dlg-primary); cursor: pointer; flex-shrink: 0;
}
.jg-dlg-input, .jg-dlg-select, .jg-dlg-textarea {
    width: 100%; padding: 2.5px 6px; min-height: 23px; border: 1px solid var(--dlg-border);
    border-radius: 4px; background: var(--dlg-input); color: var(--dlg-fg);
    font-family: inherit; font-size: 11px; outline: none;
}
.jg-dlg-select { cursor: pointer; }
.jg-dlg-input:focus, .jg-dlg-select:focus, .jg-dlg-textarea:focus { border-color: var(--dlg-primary); box-shadow: 0 0 0 2px rgba(26, 115, 232, 0.22); }
.jg-dlg-btn {
    padding: 5px 12px; min-height: 28px; border-radius: 6px; transition: background 0.14s ease, border-color 0.14s ease; border: 1px solid var(--dlg-border);
    background: var(--dlg-btn-bg); color: var(--dlg-fg); font-family: inherit;
    font-size: 11px; font-weight: 500; text-transform: none; cursor: pointer;
}
.jg-dlg-btn:hover { background: var(--dlg-btn-hover); }
.jg-dlg-btn-primary {
    background: var(--dlg-primary); border-color: var(--dlg-primary);
    color: var(--dlg-primary-fg); font-weight: 600;
}
.jg-dlg-btn-primary:hover { background: var(--dlg-primary-hover); }
`;

    class JusGovAutomateDialogos {
        constructor(opcoes = {}) {
            this.manipuladorMock = (opcoes && typeof opcoes.manipuladorMock === 'function') ? opcoes.manipuladorMock : null;
            this.documentoRaiz = (opcoes && opcoes.documentoRaiz) ? opcoes.documentoRaiz : (typeof document !== 'undefined' ? document : null);
        }
        definirManipuladorMock(fn) { this.manipuladorMock = typeof fn === 'function' ? fn : null; }
        _obterDocumentoRaizUi() {
            const docBase = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!docBase) return null;
            if (typeof document !== 'undefined' && docBase !== document) return docBase;
            let w = typeof window !== 'undefined' ? window : docBase.defaultView;
            while (w && w !== w.top) {
                try { const p = w.parent; if (!p || !p.document || !p.document.body) break; w = p; } catch (_) { break; }
            }
            return (w && w.document && w.document.body) ? w.document : docBase;
        }
        fecharDialogoAtivo() {
            const docsLimpar = [];
            if (this.documentoRaiz) docsLimpar.push(this.documentoRaiz);
            const docUi = this._obterDocumentoRaizUi();
            if (docUi && !docsLimpar.includes(docUi)) docsLimpar.push(docUi);
            docsLimpar.forEach((docRef) => {
                try {
                    const existente = docRef.getElementById(ID_CONTAINER_DIALOGO);
                    if (existente) {
                        if (typeof existente.hidePopover === 'function') { try { existente.hidePopover(); } catch (_) { } }
                        if (existente.parentNode) existente.parentNode.removeChild(existente);
                    }
                } catch (_) { }
            });
        }
        _criarOverlayBase(titulo) {
            this.fecharDialogoAtivo();
            const doc = this._obterDocumentoRaizUi();
            if (!doc || !doc.body) return null;
            const overlay = doc.createElement('div');
            overlay.id = ID_CONTAINER_DIALOGO;
            overlay.setAttribute('data-jusgov-ignore', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
            overlay.style.cssText = 'position:fixed !important;inset:0 !important;margin:0 !important;padding:0 !important;width:100vw !important;height:100vh !important;border:none !important;background:transparent !important;z-index:2147483647 !important;isolation:isolate !important;';
            let raiz = overlay;
            if (typeof overlay.attachShadow === 'function') { try { raiz = overlay.attachShadow({ mode: 'open' }); } catch (_) { raiz = overlay; } }
            const styleEl = doc.createElement('style');
            styleEl.textContent = _cssExternoDialogoCache || CSS_DIALOGO_COMPACTO_NATIVO;
            raiz.appendChild(styleEl);
            const backdrop = doc.createElement('div');
            backdrop.className = 'jg-dlg-backdrop';
            backdrop.setAttribute('data-jusgov-ignore', 'true');
            const card = doc.createElement('div');
            card.className = 'jg-dlg-card';
            card.setAttribute('data-jusgov-ignore', 'true');
            card.setAttribute('data-densidade', 'compacto');
            ['mousedown', 'mouseup', 'pointerdown', 'click', 'focusin', 'keydown', 'keyup'].forEach((evNome) => {
                card.addEventListener(evNome, (ev) => { if (evNome === 'keydown' && ev.key === 'Escape') return; ev.stopPropagation(); });
            });
            const header = doc.createElement('div');
            header.className = 'jg-dlg-header';
            header.setAttribute('data-jusgov-ignore', 'true');
            const spanTitulo = doc.createElement('span');
            spanTitulo.textContent = titulo || 'Automação de Tarefas';
            const btnFecharTopo = doc.createElement('button');
            btnFecharTopo.type = 'button'; btnFecharTopo.className = 'jg-dlg-close'; btnFecharTopo.textContent = '×'; btnFecharTopo.title = 'Fechar (Esc)';
            header.append(spanTitulo, btnFecharTopo);
            let dxCard = 0, dyCard = 0;
            header.addEventListener('mousedown', (ev) => {
                if (ev.button !== 0 || ev.target === btnFecharTopo) return;
                ev.preventDefault();
                const sx = ev.clientX - dxCard, sy = ev.clientY - dyCard;
                const onMove = (em) => { dxCard = em.clientX - sx; dyCard = em.clientY - sy; card.style.transform = `translate(${Math.round(dxCard)}px, ${Math.round(dyCard)}px)`; };
                const onUp = () => { doc.removeEventListener('mousemove', onMove); doc.removeEventListener('mouseup', onUp); };
                doc.addEventListener('mousemove', onMove); doc.addEventListener('mouseup', onUp);
            });
            const corpo = doc.createElement('div'); corpo.className = 'jg-dlg-body'; corpo.setAttribute('data-jusgov-ignore', 'true');
            const rodape = doc.createElement('div'); rodape.className = 'jg-dlg-footer'; rodape.setAttribute('data-jusgov-ignore', 'true');
            card.append(header, corpo, rodape); backdrop.appendChild(card); raiz.appendChild(backdrop); doc.body.appendChild(overlay);
            if (typeof overlay.showPopover === 'function') {
                try { if (overlay.matches && overlay.matches(':popover-open')) overlay.hidePopover(); overlay.showPopover(); } catch (_) { }
            }
            return { overlay, raiz, backdrop, card, header, corpo, rodape, btnFecharTopo };
        }
        async exibirDialogoMensagemTimeout(opcoes = {}) {
            if (typeof this.manipuladorMock === 'function') {
                const respMock = await this.manipuladorMock('MENSAGEM_TIMEOUT', opcoes);
                if (respMock) return respMock;
            }
            const botoesRaw = String(opcoes.botoes || 'OK').trim();
            const botoesNorm = botoesRaw.replace(/\s*\|\s*/g, '|').toLowerCase();
            const ehYesNo = botoesNorm === 'yesno' || botoesNorm === 'yes|no' || botoesNorm === 'sim|nao' || botoesNorm === 'sim|não';
            const ehRetryCancel = botoesNorm === 'retrycancel' || botoesNorm === 'retry|cancel';
            const ehOkCancel = botoesNorm === 'okcancel' || botoesNorm === 'ok|cancel';
            const padraoTimeout = opcoes.botaoPadraoTimeout || (ehYesNo ? 'Yes' : (ehRetryCancel ? 'Retry' : 'OK'));
            if (!this.documentoRaiz || !this.documentoRaiz.body) return { ButtonPressed: padraoTimeout };
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Automação');
                if (!ui) { resolve({ ButtonPressed: padraoTimeout }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const pre = docModal.createElement('div');
                pre.style.cssText = 'white-space:pre-wrap;line-height:1.35;';
                pre.textContent = String(opcoes.mensagem || '');
                ui.corpo.appendChild(pre);
                let timerId = null;
                const finalizar = (botaoEscolhido) => {
                    if (timerId !== null) clearTimeout(timerId);
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botaoEscolhido });
                };
                ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                const criarBotao = (rotulo, valorRetorno, primario = false) => {
                    const btn = docModal.createElement('button');
                    btn.type = 'button'; btn.className = primario ? 'jg-dlg-btn jg-dlg-btn-primary' : 'jg-dlg-btn';
                    btn.textContent = rotulo;
                    btn.addEventListener('click', () => finalizar(valorRetorno));
                    ui.rodape.appendChild(btn);
                };
                if (ehYesNo) { criarBotao('Sim', 'Yes', true); criarBotao('Não', 'No', false); }
                else if (ehRetryCancel) { criarBotao('Repetir', 'Retry', true); criarBotao('Cancelar', 'Cancel', false); }
                else if (ehOkCancel) { criarBotao('OK', 'OK', true); criarBotao('Cancelar', 'Cancel', false); }
                else if (botoesRaw.includes('|')) {
                    botoesRaw.split('|').map((s) => s.trim()).filter(Boolean).forEach((bTxt, bIdx) => { criarBotao(bTxt, bTxt, bIdx === 0); });
                } else { criarBotao('OK', 'OK', true); }
                const segs = Number(opcoes.timeoutSegundos);
                if (!Number.isNaN(segs) && segs > 0) timerId = setTimeout(() => finalizar(padraoTimeout), segs * 1000);
            });
        }

        async exibirDialogoInputSequencial(opcoes = {}) {
            if (typeof this.manipuladorMock === 'function') {
                const respMock = await this.manipuladorMock('INPUT_SEQUENCIAL', opcoes);
                if (respMock) return respMock;
            }
            const valorInicial = String(opcoes.valorPadrao !== undefined ? opcoes.valorPadrao : '1');
            if (!this.documentoRaiz || !this.documentoRaiz.body) return { ButtonPressed: 'OK', UserInput: valorInicial };
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Execução Sequencial');
                if (!ui) { resolve({ ButtonPressed: 'OK', UserInput: valorInicial }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const lbl = docModal.createElement('div');
                lbl.className = 'jg-dlg-sec'; lbl.textContent = opcoes.mensagem || 'Iniciar pelo item:';
                const input = docModal.createElement('input');
                input.type = 'text'; input.className = 'jg-dlg-input'; input.value = valorInicial;
                ui.corpo.append(lbl, input);
                const finalizar = (botao) => { const val = input.value; this.fecharDialogoAtivo(); resolve({ ButtonPressed: botao, UserInput: val }); };
                ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); finalizar('OK'); } });
                const btnCancel = docModal.createElement('button');
                btnCancel.type = 'button'; btnCancel.className = 'jg-dlg-btn'; btnCancel.textContent = 'Cancelar';
                btnCancel.addEventListener('click', () => finalizar('Cancel'));
                const btnOk = docModal.createElement('button');
                btnOk.type = 'button'; btnOk.className = 'jg-dlg-btn jg-dlg-btn-primary'; btnOk.textContent = 'OK';
                btnOk.addEventListener('click', () => finalizar('OK'));
                ui.rodape.append(btnCancel, btnOk);
            });
        }

        async exibirDialogoSelecaoMovimento(opcoes = {}) {
            if (typeof this.manipuladorMock === 'function') {
                const respMock = await this.manipuladorMock('SELECAO_MOVIMENTO', opcoes);
                if (respMock) return respMock;
            }
            /* ADR-045 / UX-60: Aceita `listaOpcoes`, `itens` ou `opcoes` + busca instantânea e navegação completa por teclado */
            const lista = Array.isArray(opcoes.listaOpcoes)
                ? opcoes.listaOpcoes
                : (Array.isArray(opcoes.itens) ? opcoes.itens : (Array.isArray(opcoes.opcoes) ? opcoes.opcoes : []));
            const escolhaDefault = opcoes.opcaoPadrao || (lista.length > 0 ? lista[0] : '');
            if (!this.documentoRaiz || !this.documentoRaiz.body) {
                return { ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: Math.max(0, lista.indexOf(escolhaDefault)) };
            }
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Selecionar Ação');
                if (!ui) { resolve({ ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: 0 }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const descricao = docModal.createElement('div');
                descricao.className = 'jg-dlg-sec'; descricao.textContent = opcoes.mensagem || 'Selecione uma opção:';
                const inpBusca = docModal.createElement('input');
                inpBusca.type = 'text';
                inpBusca.className = 'jg-dlg-input';
                inpBusca.placeholder = 'Filtrar opções (↑↓ navegar · Enter confirmar · Esc cancelar)...';
                const select = docModal.createElement('select');
                select.className = 'jg-dlg-select'; select.size = Math.min(12, Math.max(5, lista.length));
                const popularSelect = (termo = '') => {
                    const q = String(termo || '').trim().toLowerCase();
                    const filtrados = q ? lista.filter((it) => String(it || '').toLowerCase().includes(q)) : lista;
                    select.innerHTML = '';
                    filtrados.forEach((item, idx) => {
                        const opt = docModal.createElement('option');
                        opt.value = item; opt.textContent = item;
                        if ((!q && item === escolhaDefault) || idx === 0) opt.selected = true;
                        select.appendChild(opt);
                    });
                };
                popularSelect('');
                ui.corpo.append(descricao, inpBusca, select);
                /* ADR-089 / UX-80: Botões configuráveis via schema/chamada (`buttons="⚙ Configurar:Configurar|↺ Reiniciar:Reiniciar|Executar:OK"`) e `acaoFechar` (`×` e `Esc`) */
                const parsearSpecsBotoes = (rawBts) => {
                    if (Array.isArray(rawBts) && rawBts.length > 0) {
                        return rawBts.map((b, idx) => (typeof b === 'string'
                            ? { rotulo: b, valor: b, primario: idx === rawBts.length - 1 }
                            : { rotulo: String(b.rotulo || b.label || b.valor || 'OK'), valor: String(b.valor || b.value || b.rotulo || 'OK'), primario: Boolean(b.primario), dica: String(b.dica || b.title || '') }));
                    }
                    const sB = String(rawBts || '').trim();
                    if (!sB) {
                        return [
                            { rotulo: 'Cancelar', valor: 'Cancel', primario: false, dica: 'Cancelar (Esc)' },
                            { rotulo: 'Executar', valor: 'OK', primario: true, dica: 'Confirmar seleção (Enter)' }
                        ];
                    }
                    const partes = sB.split('|').map((x) => x.trim()).filter(Boolean);
                    return partes.map((itemP, idx) => {
                        const ixSep = itemP.lastIndexOf(':');
                        const rot = ixSep > 0 ? itemP.slice(0, ixSep).trim() : itemP;
                        const val = ixSep > 0 ? itemP.slice(ixSep + 1).trim() : itemP;
                        const ehPrim = val === 'OK' || val.toLowerCase() === 'executar' || idx === partes.length - 1;
                        return { rotulo: rot, valor: val, primario: ehPrim, dica: rot };
                    });
                };
                const specsBotoes = parsearSpecsBotoes(opcoes.botoes || opcoes.buttons || '');
                const temBtnConfig = specsBotoes.some((b) => String(b.valor || '').toLowerCase() === 'configurar');
                const acaoFecharFinal = String(opcoes.acaoFechar || opcoes.onClose || (temBtnConfig ? 'Configurar' : 'Cancel'));
                const acaoConfirmarFinal = (specsBotoes.find((b) => b.primario) || { valor: 'OK' }).valor || 'OK';

                if (temBtnConfig) {
                    inpBusca.placeholder = 'Filtrar opções (↑↓ navegar · Enter executar · Esc configurar)...';
                    ui.btnFecharTopo.title = 'Configurar (Esc)';
                }

                let encerradoSel = false;
                const onEscDocModal = (evE) => {
                    if (evE && evE.key === 'Escape') {
                        evE.preventDefault();
                        evE.stopPropagation();
                        finalizar(acaoFecharFinal);
                    }
                };
                docModal.addEventListener('keydown', onEscDocModal, true);
                const finalizar = (botao) => {
                    if (encerradoSel) return;
                    encerradoSel = true;
                    try { docModal.removeEventListener('keydown', onEscDocModal, true); } catch (_) { }
                    const itemSelecionado = select.value || escolhaDefault;
                    const idxSelecionado = Math.max(0, lista.indexOf(itemSelecionado));
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botao, SelectedItem: itemSelecionado, SelectedIndex: idxSelecionado });
                };
                inpBusca.addEventListener('input', () => popularSelect(inpBusca.value));
                const tratarTecladoSel = (ev) => {
                    if (ev.key === 'Enter') { ev.preventDefault(); finalizar(acaoConfirmarFinal); }
                    else if (ev.key === 'Escape') { ev.preventDefault(); finalizar(acaoFecharFinal); }
                    else if (ev.key === 'ArrowDown' && ev.target === inpBusca) {
                        ev.preventDefault();
                        if (select.options.length > 0) select.selectedIndex = Math.min(select.options.length - 1, Math.max(0, select.selectedIndex + 1));
                    } else if (ev.key === 'ArrowUp' && ev.target === inpBusca) {
                        ev.preventDefault();
                        if (select.options.length > 0) select.selectedIndex = Math.max(0, select.selectedIndex - 1);
                    }
                };
                inpBusca.addEventListener('keydown', tratarTecladoSel);
                select.addEventListener('keydown', tratarTecladoSel);
                ui.btnFecharTopo.addEventListener('click', () => finalizar(acaoFecharFinal));
                select.addEventListener('dblclick', () => finalizar(acaoConfirmarFinal));

                specsBotoes.forEach((spB) => {
                    const bEl = docModal.createElement('button');
                    bEl.type = 'button';
                    bEl.className = spB.primario ? 'jg-dlg-btn jg-dlg-btn-primary' : 'jg-dlg-btn';
                    bEl.textContent = spB.rotulo;
                    if (spB.dica) bEl.title = spB.dica;
                    bEl.dataset.btnValor = spB.valor;
                    bEl.addEventListener('click', () => finalizar(spB.valor));
                    ui.rodape.appendChild(bEl);
                });
                try { setTimeout(() => { inpBusca.focus(); }, 20); } catch (_) { }
            });
        }
        async exibirDialogoConfiguracao(valoresAtuais = {}, opcoesSchema = {}) {
            if (typeof this.manipuladorMock === 'function') {
                const respMock = await this.manipuladorMock('DIALOGO_CFG', { valoresAtuais, opcoesSchema });
                if (respMock) return respMock;
            }
            const modosSelecao = (Array.isArray(opcoesSchema.modosSelecao) && opcoesSchema.modosSelecao.length > 0)
                ? opcoesSchema.modosSelecao
                : [
                    { titulo: 'Manualmente (Silente)', valor: 'Silente' },
                    { titulo: 'Manualmente (Movimentando)', valor: 'Manual' },
                    { titulo: 'Automaticamente (Primeiro Visível)', valor: 'Visivel' },
                    { titulo: 'Sequencial (a partir do item #)', valor: 'Sequencial' },
                    { titulo: 'Sequencial (Loop Contínuo)', valor: 'Loop' }
                ];
            /* ADR-045 / ROOT-21: Listas específicas vêm exclusivamente do schema do .md/.json (zero hardcode de domínio) */
            const listaTp1 = Array.isArray(opcoesSchema.etiquetasRemoverTp1) ? opcoesSchema.etiquetasRemoverTp1 : [];
            const listaTp2 = Array.isArray(opcoesSchema.etiquetasRemoverTp2) ? opcoesSchema.etiquetasRemoverTp2 : [];
            const listaTp3 = Array.isArray(opcoesSchema.etiquetasRemoverTp3) ? opcoesSchema.etiquetasRemoverTp3 : [];
            const padraoTp1Str = listaTp1.map((x) => x.valor).join('|');
            const padraoTp2Str = listaTp2.map((x) => x.valor).join('|');
            const padraoTp3Str = listaTp3.map((x) => x.valor).join('|');
            const lerCfg = (chV, chSemV, defVal) => {
                if (valoresAtuais[chV] !== undefined) return valoresAtuais[chV];
                if (chSemV && valoresAtuais[chSemV] !== undefined) return valoresAtuais[chSemV];
                return defVal;
            };
            const nomeEtqEntrada = String(opcoesSchema.rotuloEntrada || valoresAtuais.rotuloEntrada || '').replace(/^-$|\$\{.*?\}/g, '').trim() || 'Entrada';
            const nomeEtqSaida = String(opcoesSchema.rotuloSaida || valoresAtuais.rotuloSaida || '').replace(/^-$|\$\{.*?\}/g, '').trim() || 'Saída';
            const padraoRetorno = {
                Selecionar: String(lerCfg('Selecionar', 'Selecionar', 'Silente') || 'Silente'),
                PrimeiroPlano: Boolean(lerCfg('PrimeiroPlano', 'PrimeiroPlano', true)),
                EtqtListaRemoverTp0Txt: String(lerCfg('EtqtListaRemoverTp0Txt', 'EtqtListaRemoverTp0Txt', '')),
                EtqtListaRemoverTp1Lista: String(lerCfg('EtqtListaRemoverTp1Lista', 'EtqtListaRemoverTp1Lista', padraoTp1Str)),
                EtqtListaRemoverTp2Lista: String(lerCfg('EtqtListaRemoverTp2Lista', 'EtqtListaRemoverTp2Lista', padraoTp2Str)),
                EtqtListaRemoverTp3Lista: String(lerCfg('EtqtListaRemoverTp3Lista', 'EtqtListaRemoverTp3Lista', padraoTp3Str)),
                EtqtListaIncluir1: String(lerCfg('EtqtListaIncluir1', 'EtqtListaIncluir1', '')).replace(/^-$/, ''),
                EtqtListaIncluir2: String(lerCfg('EtqtListaIncluir2', 'EtqtListaIncluir2', '')).replace(/^-$/, ''),
                EtiquetaEntrada: Boolean(lerCfg('EtiquetaEntrada', 'EtiquetaEntrada', false)),
                EtiquetaSaida: Boolean(lerCfg('EtiquetaSaida', 'EtiquetaSaida', true)),
                EtiquetaControleExcludente: Boolean(lerCfg('EtiquetaControleExcludente', 'EtiquetaControleExcludente', false)),
                MarcarLidosDocsAutos: Boolean(lerCfg('MarcarLidosDocsAutos', 'MarcarLidosDocsAutos', true)),
                PrazosEmAbertoVerf: Boolean(lerCfg('PrazosEmAbertoVerf', 'PrazosEmAbertoVerf', false))
            };
            if (!this.documentoRaiz || !this.documentoRaiz.body) return { ButtonPressed: 'OK', valores: padraoRetorno };
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase('Parâmetros da Automação');
                if (!ui) { resolve({ ButtonPressed: 'OK', valores: padraoRetorno }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                ui.card.style.width = 'min(376px, 95vw)';
                const criarSeparador = () => { const hr = docModal.createElement('div'); hr.className = 'jg-dlg-sep'; ui.corpo.appendChild(hr); };
                const criarTituloSecao = (texto) => { const div = docModal.createElement('div'); div.className = 'jg-dlg-sec'; div.textContent = texto; ui.corpo.appendChild(div); return div; };
                const criarCheckbox = (texto, marcadoInicial, containerAlvo = ui.corpo) => {
                    const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk'; lbl.title = texto;
                    const chk = docModal.createElement('input'); chk.type = 'checkbox'; chk.checked = Boolean(marcadoInicial);
                    const sp = docModal.createElement('span'); sp.textContent = texto;
                    lbl.append(chk, sp); containerAlvo.appendChild(lbl); return chk;
                };
                const itemEstaMarcado = (valorItem, strSalva) => {
                    const s = String(strSalva || '');
                    if (!s) return false;
                    if (s.includes(valorItem)) return true;
                    const partes = String(valorItem).split(/[|;]/).map((p) => p.trim().replace(/^\\\./, '.')).filter(Boolean);
                    return partes.length > 0 && partes.every((pt) => s.includes(pt));
                };
                const rowModo = docModal.createElement('div');
                rowModo.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
                const lblModo = docModal.createElement('div'); lblModo.className = 'jg-dlg-sec'; lblModo.textContent = 'Como selecionar o processo?';
                const selSelecionar = docModal.createElement('select'); selSelecionar.className = 'jg-dlg-select';
                modosSelecao.forEach((op) => {
                    const opt = docModal.createElement('option'); opt.value = op.valor; opt.textContent = op.titulo;
                    if (String(op.valor) === String(padraoRetorno.Selecionar)) opt.selected = true;
                    selSelecionar.appendChild(opt);
                });
                rowModo.append(lblModo, selSelecionar); ui.corpo.appendChild(rowModo);
                const chkPrimeiroPlano = criarCheckbox('Escolher movimentação na janela principal', padraoRetorno.PrimeiroPlano);
                criarSeparador();
                criarTituloSecao('Remover Etiquetas - Tp0 (sempre):');
                const inpTp0 = docModal.createElement('input'); inpTp0.type = 'text'; inpTp0.className = 'jg-dlg-input'; inpTp0.value = padraoRetorno.EtqtListaRemoverTp0Txt;
                ui.corpo.appendChild(inpTp0);
                criarSeparador();
                criarTituloSecao('Remover Etiquetas - Tp1:');
                const gridTp1 = docModal.createElement('div'); gridTp1.className = 'jg-dlg-grid2'; ui.corpo.appendChild(gridTp1);
                const checksTp1 = listaTp1.map((item) => ({ valor: item.valor, chk: criarCheckbox(item.titulo, itemEstaMarcado(item.valor, padraoRetorno.EtqtListaRemoverTp1Lista), gridTp1) }));
                criarSeparador();
                criarTituloSecao('Remover Etiquetas - Tp2 e Tp3:');
                const gridTp23 = docModal.createElement('div'); gridTp23.className = 'jg-dlg-grid2'; ui.corpo.appendChild(gridTp23);
                const checksTp2 = listaTp2.map((item) => ({ valor: item.valor, chk: criarCheckbox(item.titulo, itemEstaMarcado(item.valor, padraoRetorno.EtqtListaRemoverTp2Lista), gridTp23) }));
                const checksTp3 = listaTp3.map((item) => ({ valor: item.valor, chk: criarCheckbox(item.titulo, itemEstaMarcado(item.valor, padraoRetorno.EtqtListaRemoverTp3Lista), gridTp23) }));
                criarSeparador();
                const rowInc = docModal.createElement('div'); rowInc.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:6px;align-items:center;';
                const chkIncluirInterrog = criarCheckbox('Incluir "?"', String(padraoRetorno.EtqtListaIncluir1 || '').includes('?'), rowInc);
                const inpIncluir2 = docModal.createElement('input'); inpIncluir2.type = 'text'; inpIncluir2.className = 'jg-dlg-input'; inpIncluir2.placeholder = 'Outras etiquetas p/ incluir (sep. por ;)'; inpIncluir2.value = padraoRetorno.EtqtListaIncluir2;
                rowInc.appendChild(inpIncluir2); ui.corpo.appendChild(rowInc);
                criarSeparador();
                criarTituloSecao('Marcas de Controle & Autos:');
                const gridMarcas = docModal.createElement('div'); gridMarcas.className = 'jg-dlg-grid2'; ui.corpo.appendChild(gridMarcas);
                const chkEntrada = criarCheckbox(`Entrada: ${nomeEtqEntrada}`, padraoRetorno.EtiquetaEntrada, gridMarcas);
                const chkSaida = criarCheckbox(`Saída: ${nomeEtqSaida}`, padraoRetorno.EtiquetaSaida, gridMarcas);
                const chkExcludentes = criarCheckbox('Entrada/Saída excludentes', padraoRetorno.EtiquetaControleExcludente, gridMarcas);
                const chkVerificarPrazos = criarCheckbox('Verificar pendências antes de avançar', padraoRetorno.PrazosEmAbertoVerf, gridMarcas);
                const chkMarcarLidos = criarCheckbox('Executar ação de limpeza ao fechar guia filha', padraoRetorno.MarcarLidosDocsAutos);
                ui.rodape.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
                const coletarValores = () => ({
                    Selecionar: selSelecionar.value,
                    PrimeiroPlano: chkPrimeiroPlano.checked,
                    EtqtListaRemoverTp0Txt: inpTp0.value,
                    EtqtListaRemoverTp1Lista: checksTp1.filter((x) => x.chk.checked).map((x) => x.valor).join('|'),
                    EtqtListaRemoverTp2Lista: checksTp2.filter((x) => x.chk.checked).map((x) => x.valor).join('|'),
                    EtqtListaRemoverTp3Lista: checksTp3.filter((x) => x.chk.checked).map((x) => x.valor).join('|'),
                    EtqtListaIncluir1: chkIncluirInterrog.checked ? '?' : '',
                    EtqtListaIncluir2: inpIncluir2.value,
                    EtiquetaEntrada: chkEntrada.checked,
                    EtiquetaSaida: chkSaida.checked,
                    EtiquetaControleExcludente: chkExcludentes.checked,
                    MarcarLidosDocsAutos: chkMarcarLidos.checked,
                    PrazosEmAbertoVerf: chkVerificarPrazos.checked
                });
                const aoTeclaEsc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); finalizar('Cancel'); } };
                let encerrado = false;
                const finalizar = (botao) => {
                    if (encerrado) return;
                    encerrado = true;
                    docModal.removeEventListener('keydown', aoTeclaEsc);
                    const valores = coletarValores();
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botao, botao, valores });
                };
                docModal.addEventListener('keydown', aoTeclaEsc);
                ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                const btnAutomatizar = docModal.createElement('button');
                btnAutomatizar.type = 'button'; btnAutomatizar.className = 'jg-dlg-btn jg-dlg-btn-primary';
                btnAutomatizar.textContent = '▶ Automatizar';
                btnAutomatizar.title = 'Salvar parâmetros e iniciar automação no modo selecionado acima';
                btnAutomatizar.addEventListener('click', () => finalizar('OK'));
                const btnSilente = docModal.createElement('button');
                btnSilente.type = 'button'; btnSilente.className = 'jg-dlg-btn';
                btnSilente.textContent = '⚡ Silente';
                btnSilente.title = 'Salvar parâmetros e iniciar em modo Silente (abre autos e etiquetas ao clicar no processo)';
                btnSilente.addEventListener('click', () => finalizar('Silente'));
                ui.rodape.append(btnAutomatizar, btnSilente);
            });
        }
        async exibirFormularioDeclarativoCompacto(defTela = {}, valoresAtuais = {}) {
            if (this.manipuladorMock) {
                return this.manipuladorMock('DIALOG_FORM', { tela: defTela, valoresAtuais });
            }
            return new Promise((resolve) => {
                const titulo = String(defTela.titulo || defTela.id || 'Parâmetros');
                const ui = this._criarOverlayBase(titulo);
                if (!ui) { resolve({ ButtonPressed: 'Cancel', valores: valoresAtuais }); return; }
                const docModal = ui.overlay.ownerDocument;
                ui.card.style.width = 'min(380px, 95vw)';
                const controles = [];
                let ultimoGrupo = '';
                (Array.isArray(defTela.campos) ? defTela.campos : []).forEach((cp) => {
                    if (cp.grupo && cp.grupo !== ultimoGrupo) {
                        ultimoGrupo = cp.grupo;
                        const sep = docModal.createElement('div');
                        sep.className = 'jg-dlg-sec';
                        sep.style.borderBottom = '1px solid var(--dlg-border)';
                        sep.style.paddingBottom = '1px';
                        sep.textContent = cp.grupo;
                        ui.corpo.appendChild(sep);
                    }
                    const valIni = valoresAtuais && valoresAtuais[cp.variavel] !== undefined ? valoresAtuais[cp.variavel] : '';
                    const tpCampo = String(cp.tipo || 'text').toLowerCase();
                    if (tpCampo === 'checkbox' || tpCampo === 'toggle' || tpCampo === 'switch') {
                        const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk';
                        const chk = docModal.createElement('input'); chk.type = 'checkbox'; chk.checked = Boolean(valIni === true || valIni === 'true' || valIni === 1);
                        const sp = docModal.createElement('span'); sp.textContent = cp.rotulo || cp.variavel;
                        lbl.append(chk, sp); ui.corpo.appendChild(lbl);
                        controles.push({ variavel: cp.variavel, tipo: 'checkbox', el: chk });
                    } else if (tpCampo === 'slider' || tpCampo === 'range') {
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
                        const listaFixos = Array.isArray(cp.opcoes) && cp.opcoes.length > 0 && !/^\s*-?\d+(?:\.\d+)?\s*\.\.\s*-?\d+/.test(String(cp.opcoes[0] || '')) ? cp.opcoes : null;
                        let minV = Number.isFinite(Number(cp.min)) ? Number(cp.min) : 0;
                        let maxV = Number.isFinite(Number(cp.max)) ? Number(cp.max) : 100;
                        let stepV = Number.isFinite(Number(cp.step)) && Number(cp.step) > 0 ? Number(cp.step) : 1;
                        if (!listaFixos && Array.isArray(cp.opcoes) && cp.opcoes[0]) {
                            const mRng = String(cp.opcoes[0]).match(/^\s*(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)(?:\s*:\s*(\d+(?:\.\d+)?))?\s*$/);
                            if (mRng) { minV = Number(mRng[1]); maxV = Number(mRng[2]); if (mRng[3]) stepV = Number(mRng[3]); }
                        }
                        const topoSl = docModal.createElement('div'); topoSl.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:var(--dlg-muted);';
                        const sp = docModal.createElement('span'); sp.textContent = cp.rotulo || cp.variavel;
                        const valBadge = docModal.createElement('strong'); valBadge.style.cssText = 'color:var(--dlg-primary);font-family:Consolas,monospace;';
                        const inp = docModal.createElement('input'); inp.type = 'range';
                        if (listaFixos) {
                            inp.min = '0'; inp.max = String(listaFixos.length - 1); inp.step = '1';
                            const idxIni = Math.max(0, listaFixos.findIndex((x) => String(x) === String(valIni)));
                            inp.value = String(idxIni); valBadge.textContent = String(listaFixos[idxIni] ?? '');
                            inp.addEventListener('input', () => { valBadge.textContent = String(listaFixos[Number(inp.value)] ?? ''); });
                        } else {
                            inp.min = String(minV); inp.max = String(maxV); inp.step = String(stepV);
                            const vNum = (valIni !== '' && Number.isFinite(Number(valIni))) ? Number(valIni) : minV;
                            inp.value = String(Math.max(minV, Math.min(maxV, vNum))); valBadge.textContent = inp.value;
                            inp.addEventListener('input', () => { valBadge.textContent = inp.value; });
                        }
                        inp.style.cssText = 'width:100%;accent-color:var(--dlg-primary);cursor:pointer;';
                        topoSl.append(sp, valBadge); wrap.append(topoSl, inp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'slider', el: inp, listaFixos });
                    } else if (tpCampo === 'radio') {
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        wrap.appendChild(sp);
                        const grp = docModal.createElement('div'); grp.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
                        const radios = []; const nomeGrp = 'jg_rad_' + cp.variavel + '_' + Date.now();
                        (cp.opcoes || []).forEach((opTxt, idxR) => {
                            const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk';
                            const r = docModal.createElement('input'); r.type = 'radio'; r.name = nomeGrp; r.value = opTxt;
                            if (String(valIni) === String(opTxt) || (!valIni && idxR === 0)) r.checked = true;
                            const spR = docModal.createElement('span'); spR.textContent = opTxt;
                            lbl.append(r, spR); grp.appendChild(lbl); radios.push(r);
                        });
                        wrap.appendChild(grp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'radio', els: radios });
                    } else if (tpCampo === 'multiselect' || tpCampo === 'checkbox_group') {
                        /* ADR-043 / ARQ-69: Multi-select completo (suporta "Rotulo => Valor", filtro rápido, Todos/Nenhum e retorno string/array) */
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
                        const topoMs = docModal.createElement('div'); topoMs.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        const btsMs = docModal.createElement('div'); btsMs.style.cssText = 'display:inline-flex;gap:4px;';
                        const mkMiniMs = (txt, fn) => {
                            const bm = docModal.createElement('button'); bm.type = 'button'; bm.textContent = txt;
                            bm.style.cssText = 'border:1px solid var(--dlg-border);background:transparent;color:var(--dlg-muted);border-radius:3px;padding:0 5px;font-size:9.5px;cursor:pointer;';
                            bm.addEventListener('click', fn);
                            return bm;
                        };
                        const rawValStr = Array.isArray(valIni) ? valIni.join('|') : String(valIni || '');
                        const eraArray = Array.isArray(valIni);
                        const sepSaida = String(cp.separador || '|');
                        const checks = [];
                        const labels = [];
                        const opcoesLista = Array.isArray(cp.opcoes) ? cp.opcoes : [];
                        btsMs.append(
                            mkMiniMs('Todos', () => { checks.forEach((c) => { c.checked = true; }); }),
                            mkMiniMs('Nenhum', () => { checks.forEach((c) => { c.checked = false; }); })
                        );
                        topoMs.append(sp, btsMs);
                        wrap.appendChild(topoMs);
                        if (opcoesLista.length >= 4) {
                            const inpFiltroMs = docModal.createElement('input');
                            inpFiltroMs.type = 'text';
                            inpFiltroMs.className = 'jg-dlg-input';
                            inpFiltroMs.placeholder = 'Filtrar opções...';
                            inpFiltroMs.style.fontSize = '10.5px';
                            inpFiltroMs.addEventListener('input', () => {
                                const qMs = inpFiltroMs.value.trim().toLowerCase();
                                labels.forEach(({ lbl, texto }) => { lbl.style.display = (!qMs || texto.toLowerCase().includes(qMs)) ? '' : 'none'; });
                            });
                            wrap.appendChild(inpFiltroMs);
                        }
                        const grp = docModal.createElement('div'); grp.className = 'jg-dlg-grid2';
                        opcoesLista.forEach((opRaw) => {
                            const sOp = String(opRaw || '').trim();
                            if (!sOp) return;
                            const idxSeta = sOp.indexOf('=>');
                            const rotOp = idxSeta >= 0 ? sOp.slice(0, idxSeta).trim() : sOp;
                            const valOp = idxSeta >= 0 ? sOp.slice(idxSeta + 2).trim() : sOp;
                            const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk'; lbl.title = valOp;
                            const c = docModal.createElement('input'); c.type = 'checkbox'; c.value = valOp;
                            const marcado = eraArray
                                ? valIni.map(String).includes(valOp)
                                : Boolean(rawValStr && (rawValStr.includes(valOp) || rawValStr.split(/[|;,]/).map((x) => x.trim()).includes(valOp)));
                            c.checked = marcado;
                            const spC = docModal.createElement('span'); spC.textContent = rotOp;
                            lbl.append(c, spC); grp.appendChild(lbl); checks.push(c); labels.push({ lbl, texto: rotOp + ' ' + valOp });
                        });
                        wrap.appendChild(grp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'multiselect', els: checks, retornarArray: eraArray, separador: sepSaida });
                    } else if (tpCampo === 'select') {
                        const row = docModal.createElement('div'); row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
                        const sp = docModal.createElement('span'); sp.style.cssText = 'font-size:11px;flex:1 1 auto;'; sp.textContent = cp.rotulo || cp.variavel;
                        const sel = docModal.createElement('select'); sel.className = 'jg-dlg-select'; sel.style.width = 'auto'; sel.style.minWidth = '140px';
                        (cp.opcoes || []).forEach((opTxt) => {
                            const o = docModal.createElement('option'); o.value = opTxt; o.textContent = opTxt;
                            if (String(valIni) === String(opTxt)) o.selected = true;
                            sel.appendChild(o);
                        });
                        row.append(sp, sel); ui.corpo.appendChild(row);
                        controles.push({ variavel: cp.variavel, tipo: 'select', el: sel });
                    } else if (tpCampo === 'textarea') {
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        const ta = docModal.createElement('textarea'); ta.className = 'jg-dlg-textarea'; ta.rows = 2; ta.value = String(valIni ?? '');
                        wrap.append(sp, ta); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'text', el: ta });
                    } else {
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        const inp = docModal.createElement('input'); inp.className = 'jg-dlg-input'; inp.type = tpCampo === 'date' ? 'date' : (tpCampo === 'number' ? 'number' : 'text'); inp.value = String(valIni ?? '');
                        wrap.append(sp, inp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: tpCampo === 'number' ? 'number' : 'text', el: inp });
                    }
                });
                const coletar = () => {
                    const res = {};
                    controles.forEach((c) => {
                        if (c.tipo === 'checkbox') res[c.variavel] = c.el.checked;
                        else if (c.tipo === 'slider') res[c.variavel] = c.listaFixos ? c.listaFixos[Number(c.el.value)] : Number(c.el.value);
                        else if (c.tipo === 'number') res[c.variavel] = c.el.value === '' ? '' : Number(c.el.value);
                        else if (c.tipo === 'radio') { const chkR = (c.els || []).find((r) => r.checked); res[c.variavel] = chkR ? chkR.value : ''; }
                        else if (c.tipo === 'multiselect') { const valsMs = (c.els || []).filter((ch) => ch.checked).map((ch) => ch.value); res[c.variavel] = c.retornarArray ? valsMs : valsMs.join(c.separador || '|'); }
                        else res[c.variavel] = c.el.value;
                    });
                    return res;
                };
                const aoEsc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); finalizar('Cancel'); } };
                let encerrado = false;
                const finalizar = (btn) => {
                    if (encerrado) return;
                    encerrado = true;
                    docModal.removeEventListener('keydown', aoEsc);
                    const vals = coletar();
                    this.fecharDialogoAtivo();
                    const confirmado = !/^(cancel|cancelar|voltar|fechar)$/i.test(String(btn || '').trim());
                    resolve({ ButtonPressed: btn, botao: btn, confirmado, valores: vals });
                };
                docModal.addEventListener('keydown', aoEsc);
                if (ui.btnFecharTopo) ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                (Array.isArray(defTela.botoes) && defTela.botoes.length > 0 ? defTela.botoes : ['OK', 'Cancel']).forEach((nomeBtn, idxB) => {
                    const b = docModal.createElement('button');
                    b.type = 'button'; b.className = idxB === 0 ? 'jg-dlg-btn jg-dlg-btn-primary' : 'jg-dlg-btn';
                    b.textContent = nomeBtn;
                    b.addEventListener('click', () => finalizar(nomeBtn));
                    ui.rodape.appendChild(b);
                });
            });
        }
    }

    return JusGovAutomateDialogos;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_dialogos";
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
            origem: "src/mod-automate/automate-dialogos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
