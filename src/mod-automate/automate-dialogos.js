/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-dialogos.js
- Hash: 0987c84262900f5466e078767de291de
- Sign: 6c9f53b1d15e58126490350961e9075b0c4d084b90f321dc83eb034b12603fab
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-dialogos.js
 * - Classe Exportada: JusGovAutomateDialogos (self.JusGovAutomateDialogos)
 * - Responsabilidade: Renderizar nativamente diálogos declarativos ultra-compactos em Shadow DOM
 *   fechado + Popover Top Layer (mensagem com timeout, input, seleção com filtro e teclado,
 *   formulário declarativo compacto com checkbox/slider/radio/multiselect/select/textarea/date),
 *   100% ENG-03 (zero innerHTML), ROOT-22 (NULL_OBJECT) e ROOT-38 (cleanup determinístico).
 * - Referências: ADR-043, ADR-045, ADR-089, ADR-181, ADR-206, ENG-03, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        if (root && typeof root.JusGovAutomateDialogos === 'function') return;
        root.JusGovAutomateDialogos = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ID_CONTAINER_DIALOGO = 'jusgov-automate-dialog-overlay';
    const _sheetsDialogoPorDoc = new WeakMap();

    const NULL_DIALOGOS = Object.freeze({
        definirManipuladorMock: () => { },
        fecharDialogoAtivo: () => { },
        exibirDialogoMensagemTimeout: async () => ({ ButtonPressed: 'OK' }),
        exibirDialogoInputSequencial: async (op = {}) => ({ ButtonPressed: 'OK', UserInput: String(op.valorPadrao ?? '') }),
        exibirDialogoSelecaoMovimento: async () => ({ ButtonPressed: 'Cancel', SelectedItem: '', SelectedIndex: -1 }),
        exibirDialogoConfiguracao: async (v = {}) => ({ ButtonPressed: 'Cancel', confirmado: false, valores: v }),
        exibirFormularioDeclarativoCompacto: async (_d = {}, v = {}) => ({ ButtonPressed: 'Cancel', confirmado: false, valores: v }),
        destruir: () => true
    });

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
.jg-dlg-close { width: 22px; height: 22px; min-width: 22px; padding: 0; display: inline-flex; align-items: center; justify-content: center; background: transparent; border: none; color: var(--dlg-muted); font-size: 14px; line-height: 1; border-radius: 4px; cursor: pointer; flex-shrink: 0; }
.jg-dlg-close:hover { background: var(--dlg-btn-hover); color: var(--dlg-fg); }
.jg-dlg-body { padding: 10px 12px; overflow-y: auto; flex: 1 1 auto; display: flex; flex-direction: column; gap: 3px; background: var(--dlg-bg); }
.jg-dlg-footer { padding: 8px 12px; background: var(--dlg-surface); border-top: 1px solid var(--dlg-border); display: flex; justify-content: flex-end; gap: 6px; flex-shrink: 0; }
.jg-dlg-sec { font-size: 10.5px; font-weight: 600; color: var(--dlg-muted); margin: 2px 0 1px 0; }
.jg-dlg-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 8px; align-items: center; }
.jg-dlg-chk { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 400; color: var(--dlg-fg); cursor: pointer; margin: 0; padding: 1px 0; line-height: 1.2; user-select: none; min-width: 0; }
.jg-dlg-chk span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jg-dlg-chk input[type="checkbox"], .jg-dlg-chk input[type="radio"] { margin: 0; width: 12.5px; height: 12.5px; accent-color: var(--dlg-primary); cursor: pointer; flex-shrink: 0; }
.jg-dlg-input, .jg-dlg-select, .jg-dlg-textarea { width: 100%; padding: 2.5px 6px; min-height: 23px; border: 1px solid var(--dlg-border); border-radius: 4px; background: var(--dlg-input); color: var(--dlg-fg); font-family: inherit; font-size: 11px; outline: none; }
.jg-dlg-select { cursor: pointer; }
.jg-dlg-input:focus, .jg-dlg-select:focus, .jg-dlg-textarea:focus { border-color: var(--dlg-primary); box-shadow: 0 0 0 2px rgba(26, 115, 232, 0.22); }
.jg-dlg-btn { padding: 5px 12px; min-height: 28px; border-radius: 6px; transition: background 0.14s ease, border-color 0.14s ease; border: 1px solid var(--dlg-border); background: var(--dlg-btn-bg); color: var(--dlg-fg); font-family: inherit; font-size: 11px; font-weight: 500; cursor: pointer; }
.jg-dlg-btn:hover { background: var(--dlg-btn-hover); }
.jg-dlg-btn-primary { background: var(--dlg-primary); border-color: var(--dlg-primary); color: var(--dlg-primary-fg); font-weight: 600; }
.jg-dlg-btn-primary:hover { background: var(--dlg-primary-hover); }
`;

    class JusGovAutomateDialogos {
        static get NULL_OBJECT() { return NULL_DIALOGOS; }

        constructor(opcoes = {}) {
            this.manipuladorMock = (opcoes && typeof opcoes.manipuladorMock === 'function') ? opcoes.manipuladorMock : null;
            this.documentoRaiz = (opcoes && opcoes.documentoRaiz) ? opcoes.documentoRaiz : (typeof document !== 'undefined' ? document : null);
            this._limpadoresAtivos = [];
        }

        definirManipuladorMock(fn) { this.manipuladorMock = typeof fn === 'function' ? fn : null; }

        _obterDocumentoRaizUi() {
            const docBase = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!docBase) return null;
            if (typeof document !== 'undefined' && docBase !== document) return docBase;
            let w = typeof window !== 'undefined' ? window : docBase.defaultView;
            while (w && w !== w.top) {
                try { const p = w.parent; if (!p || !p.document || !(p.document.documentElement || p.document.body)) break; w = p; } catch (_) { break; }
            }
            return (w && w.document && (w.document.documentElement || w.document.body)) ? w.document : docBase;
        }

        /* ADR-237: Cancela e resolve Promise de diálogo pendente antes de desmontar o DOM (evita fibra pendurada em destruir() ou sobreposição) */
        fecharDialogoAtivo() {
            if (typeof this._cancelarPendente === 'function') {
                const fnCanc = this._cancelarPendente;
                this._cancelarPendente = null;
                try { fnCanc(); } catch (_) { }
            }
            while (this._limpadoresAtivos.length > 0) {
                const fnL = this._limpadoresAtivos.pop();
                try { if (typeof fnL === 'function') fnL(); } catch (_) { }
            }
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

        destruir() {
            this.fecharDialogoAtivo();
            this.manipuladorMock = null;
            return true;
        }

        _criarOverlayBase(titulo) {
            this.fecharDialogoAtivo();
            const doc = this._obterDocumentoRaizUi();
            if (!doc || !(doc.documentElement || doc.body)) return null;
            const overlay = doc.createElement('div');
            overlay.id = ID_CONTAINER_DIALOGO;
            overlay.setAttribute('data-jusgov-ignore', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
            overlay.style.cssText = 'position:fixed !important;inset:0 !important;margin:0 !important;padding:0 !important;width:100vw !important;height:100vh !important;border:none !important;background:transparent !important;z-index:2147483647 !important;isolation:isolate !important;';
            let raiz = overlay;
            if (typeof overlay.attachShadow === 'function') { try { raiz = overlay.attachShadow({ mode: 'closed' }); } catch (_) { raiz = overlay; } }
            let aplicouSheetDlg = false;
            try {
                const CtorSheetDlg = (doc.defaultView && doc.defaultView.CSSStyleSheet) || (typeof CSSStyleSheet === 'function' ? CSSStyleSheet : null);
                if (typeof CtorSheetDlg === 'function' && raiz && Array.isArray(raiz.adoptedStyleSheets)) {
                    let entrySheet = _sheetsDialogoPorDoc.get(doc);
                    if (!entrySheet) {
                        const novaFolha = new CtorSheetDlg();
                        novaFolha.replaceSync(CSS_DIALOGO_COMPACTO_NATIVO);
                        entrySheet = { sheet: novaFolha };
                        _sheetsDialogoPorDoc.set(doc, entrySheet);
                    }
                    raiz.adoptedStyleSheets = [...raiz.adoptedStyleSheets, entrySheet.sheet];
                    aplicouSheetDlg = true;
                }
            } catch (_) { aplicouSheetDlg = false; }
            if (!aplicouSheetDlg) {
                const styleEl = doc.createElement('style');
                styleEl.textContent = CSS_DIALOGO_COMPACTO_NATIVO;
                raiz.appendChild(styleEl);
            }
            const backdrop = doc.createElement('div'); backdrop.className = 'jg-dlg-backdrop'; backdrop.setAttribute('data-jusgov-ignore', 'true');
            const card = doc.createElement('div'); card.className = 'jg-dlg-card'; card.setAttribute('data-jusgov-ignore', 'true'); card.setAttribute('data-densidade', 'compacto');
            ['mousedown', 'mouseup', 'pointerdown', 'click', 'focusin', 'keydown', 'keyup'].forEach((evNome) => {
                card.addEventListener(evNome, (ev) => { if (evNome === 'keydown' && ev.key === 'Escape') return; ev.stopPropagation(); });
            });
            const header = doc.createElement('div'); header.className = 'jg-dlg-header'; header.setAttribute('data-jusgov-ignore', 'true');
            const spanTitulo = doc.createElement('span'); spanTitulo.textContent = titulo || 'Automação de Tarefas';
            const btnFecharTopo = doc.createElement('button');
            btnFecharTopo.type = 'button'; btnFecharTopo.className = 'jg-dlg-close'; btnFecharTopo.textContent = '×'; btnFecharTopo.title = 'Fechar (Esc)'; btnFecharTopo.setAttribute('aria-label', 'Fechar');
            header.append(spanTitulo, btnFecharTopo);

            let dxCard = 0, dyCard = 0, onMoveAtivo = null, onUpAtivo = null;
            const limparDrag = () => {
                if (onMoveAtivo) { try { doc.removeEventListener('mousemove', onMoveAtivo); } catch (_) { } onMoveAtivo = null; }
                if (onUpAtivo) { try { doc.removeEventListener('mouseup', onUpAtivo); } catch (_) { } onUpAtivo = null; }
            };
            this._limpadoresAtivos.push(limparDrag);
            header.addEventListener('mousedown', (ev) => {
                if (ev.button !== 0 || ev.target === btnFecharTopo) return;
                ev.preventDefault();
                limparDrag();
                const sx = ev.clientX - dxCard, sy = ev.clientY - dyCard;
                onMoveAtivo = (em) => { dxCard = em.clientX - sx; dyCard = em.clientY - sy; card.style.transform = `translate(${Math.round(dxCard)}px, ${Math.round(dyCard)}px)`; };
                onUpAtivo = () => limparDrag();
                doc.addEventListener('mousemove', onMoveAtivo); doc.addEventListener('mouseup', onUpAtivo);
            });
            const corpo = doc.createElement('div'); corpo.className = 'jg-dlg-body'; corpo.setAttribute('data-jusgov-ignore', 'true');
            const rodape = doc.createElement('div'); rodape.className = 'jg-dlg-footer'; rodape.setAttribute('data-jusgov-ignore', 'true');
            card.append(header, corpo, rodape); backdrop.appendChild(card); raiz.appendChild(backdrop); (doc.documentElement || doc.body).appendChild(overlay);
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
            if (!this.documentoRaiz || !(this.documentoRaiz.body || this.documentoRaiz.documentElement)) return { ButtonPressed: padraoTimeout };
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Automação');
                if (!ui) { resolve({ ButtonPressed: padraoTimeout }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const pre = docModal.createElement('div');
                pre.style.cssText = 'white-space:pre-wrap;line-height:1.35;';
                pre.textContent = String(opcoes.mensagem || '');
                ui.corpo.appendChild(pre);
                let timerId = null, encerrado = false;
                const aoEsc = (ev) => { if (ev && ev.key === 'Escape') { ev.preventDefault(); finalizar('Cancel'); } };
                docModal.addEventListener('keydown', aoEsc, true);
                this._limpadoresAtivos.push(() => { if (timerId !== null) { clearTimeout(timerId); timerId = null; } try { docModal.removeEventListener('keydown', aoEsc, true); } catch (_) { } });
                const finalizar = (botaoEscolhido) => {
                    if (encerrado) return;
                    encerrado = true;
                    this._cancelarPendente = null;
                    if (timerId !== null) { clearTimeout(timerId); timerId = null; }
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botaoEscolhido });
                };
                this._cancelarPendente = () => finalizar('Cancel');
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
                else if (botoesRaw.includes('|')) { botoesRaw.split('|').map((s) => s.trim()).filter(Boolean).forEach((bTxt, bIdx) => criarBotao(bTxt, bTxt, bIdx === 0)); }
                else criarBotao('OK', 'OK', true);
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
            if (!this.documentoRaiz || !(this.documentoRaiz.body || this.documentoRaiz.documentElement)) return { ButtonPressed: 'OK', UserInput: valorInicial };
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Execução Sequencial');
                if (!ui) { resolve({ ButtonPressed: 'OK', UserInput: valorInicial }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const lbl = docModal.createElement('div'); lbl.className = 'jg-dlg-sec'; lbl.textContent = opcoes.mensagem || 'Iniciar pelo item:';
                const input = docModal.createElement('input');
                input.type = 'text'; input.className = 'jg-dlg-input'; input.value = valorInicial;
                if (opcoes.placeholder) input.placeholder = String(opcoes.placeholder);
                ui.corpo.append(lbl, input);
                let encerrado = false;
                const aoEsc = (ev) => { if (ev && ev.key === 'Escape') { ev.preventDefault(); finalizar('Cancel'); } };
                docModal.addEventListener('keydown', aoEsc, true);
                this._limpadoresAtivos.push(() => { try { docModal.removeEventListener('keydown', aoEsc, true); } catch (_) { } });
                const finalizar = (botao) => {
                    if (encerrado) return;
                    encerrado = true;
                    this._cancelarPendente = null;
                    const val = input.value;
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botao, UserInput: val });
                };
                this._cancelarPendente = () => finalizar('Cancel');
                ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); finalizar('OK'); } });
                const btnCancel = docModal.createElement('button'); btnCancel.type = 'button'; btnCancel.className = 'jg-dlg-btn'; btnCancel.textContent = 'Cancelar'; btnCancel.addEventListener('click', () => finalizar('Cancel'));
                const btnOk = docModal.createElement('button'); btnOk.type = 'button'; btnOk.className = 'jg-dlg-btn jg-dlg-btn-primary'; btnOk.textContent = 'OK'; btnOk.addEventListener('click', () => finalizar('OK'));
                ui.rodape.append(btnCancel, btnOk);
                try { setTimeout(() => { input.focus(); input.select(); }, 20); } catch (_) { }
            });
        }

        async exibirDialogoSelecaoMovimento(opcoes = {}) {
            if (typeof this.manipuladorMock === 'function') {
                const respMock = await this.manipuladorMock('SELECAO_MOVIMENTO', opcoes);
                if (respMock) return respMock;
            }
            const lista = Array.isArray(opcoes.listaOpcoes) ? opcoes.listaOpcoes : (Array.isArray(opcoes.itens) ? opcoes.itens : (Array.isArray(opcoes.opcoes) ? opcoes.opcoes : []));
            const escolhaDefault = opcoes.opcaoPadrao || (lista.length > 0 ? lista[0] : '');
            if (!this.documentoRaiz || !(this.documentoRaiz.body || this.documentoRaiz.documentElement)) {
                return { ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: Math.max(0, lista.indexOf(escolhaDefault)) };
            }
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Selecionar Ação');
                if (!ui) { resolve({ ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: 0 }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const descricao = docModal.createElement('div'); descricao.className = 'jg-dlg-sec'; descricao.textContent = opcoes.mensagem || 'Selecione uma opção:';
                const inpBusca = docModal.createElement('input'); inpBusca.type = 'text'; inpBusca.className = 'jg-dlg-input';
                inpBusca.placeholder = 'Filtrar opções (↑↓ navegar · Enter confirmar · Esc cancelar)...';
                const select = docModal.createElement('select'); select.className = 'jg-dlg-select'; select.size = Math.min(12, Math.max(5, lista.length));

                /* ENG-03: Zero innerHTML - usa replaceChildren() nativo */
                const popularSelect = (termo = '') => {
                    const q = String(termo || '').trim().toLowerCase();
                    const filtrados = q ? lista.filter((it) => String(it || '').toLowerCase().includes(q)) : lista;
                    const frag = docModal.createDocumentFragment();
                    filtrados.forEach((item, idx) => {
                        const opt = docModal.createElement('option');
                        opt.value = item; opt.textContent = item;
                        if ((!q && item === escolhaDefault) || idx === 0) opt.selected = true;
                        frag.appendChild(opt);
                    });
                    select.replaceChildren(frag);
                };
                popularSelect('');
                ui.corpo.append(descricao, inpBusca, select);

                const parsearSpecsBotoes = (rawBts) => {
                    if (Array.isArray(rawBts) && rawBts.length > 0) {
                        return rawBts.map((b, idx) => (typeof b === 'string'
                            ? { rotulo: b, valor: b, primario: idx === rawBts.length - 1 }
                            : { rotulo: String(b.rotulo || b.label || b.valor || 'OK'), valor: String(b.valor || b.value || b.rotulo || 'OK'), primario: Boolean(b.primario), dica: String(b.dica || b.title || '') }));
                    }
                    const sB = String(rawBts || '').trim();
                    if (!sB) return [{ rotulo: 'Cancelar', valor: 'Cancel', primario: false, dica: 'Cancelar (Esc)' }, { rotulo: 'Executar', valor: 'OK', primario: true, dica: 'Confirmar seleção (Enter)' }];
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

                if (temBtnConfig) { inpBusca.placeholder = 'Filtrar opções (↑↓ navegar · Enter executar · Esc configurar)...'; ui.btnFecharTopo.title = 'Configurar (Esc)'; }
                let encerradoSel = false;
                const onEscDocModal = (evE) => { if (evE && evE.key === 'Escape') { evE.preventDefault(); evE.stopPropagation(); finalizar(acaoFecharFinal); } };
                docModal.addEventListener('keydown', onEscDocModal, true);
                this._limpadoresAtivos.push(() => { try { docModal.removeEventListener('keydown', onEscDocModal, true); } catch (_) { } });
                const finalizar = (botao) => {
                    if (encerradoSel) return;
                    encerradoSel = true;
                    this._cancelarPendente = null;
                    const itemSelecionado = select.value || escolhaDefault;
                    const idxSelecionado = Math.max(0, lista.indexOf(itemSelecionado));
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botao, SelectedItem: itemSelecionado, SelectedIndex: idxSelecionado });
                };
                this._cancelarPendente = () => finalizar(acaoFecharFinal);
                inpBusca.addEventListener('input', () => popularSelect(inpBusca.value));
                const tratarTecladoSel = (ev) => {
                    if (ev.key === 'Enter') { ev.preventDefault(); finalizar(acaoConfirmarFinal); }
                    else if (ev.key === 'Escape') { ev.preventDefault(); finalizar(acaoFecharFinal); }
                    else if (ev.key === 'ArrowDown' && ev.target === inpBusca) { ev.preventDefault(); if (select.options.length > 0) select.selectedIndex = Math.min(select.options.length - 1, Math.max(0, select.selectedIndex + 1)); }
                    else if (ev.key === 'ArrowUp' && ev.target === inpBusca) { ev.preventDefault(); if (select.options.length > 0) select.selectedIndex = Math.max(0, select.selectedIndex - 1); }
                };
                inpBusca.addEventListener('keydown', tratarTecladoSel);
                select.addEventListener('keydown', tratarTecladoSel);
                ui.btnFecharTopo.addEventListener('click', () => finalizar(acaoFecharFinal));
                select.addEventListener('dblclick', () => finalizar(acaoConfirmarFinal));
                specsBotoes.forEach((spB) => {
                    const bEl = docModal.createElement('button');
                    bEl.type = 'button'; bEl.className = spB.primario ? 'jg-dlg-btn jg-dlg-btn-primary' : 'jg-dlg-btn';
                    bEl.textContent = spB.rotulo; if (spB.dica) bEl.title = spB.dica; bEl.dataset.btnValor = spB.valor;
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
            return this.exibirFormularioDeclarativoCompacto(opcoesSchema || {}, valoresAtuais || {});
        }

        async exibirFormularioDeclarativoCompacto(defTela = {}, valoresAtuais = {}) {
            if (this.manipuladorMock) return this.manipuladorMock('DIALOG_FORM', { tela: defTela, valoresAtuais });
            if (!this.documentoRaiz || !(this.documentoRaiz.body || this.documentoRaiz.documentElement)) {
                return { ButtonPressed: 'Cancel', botao: 'Cancel', confirmado: false, valores: valoresAtuais };
            }
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(String(defTela.titulo || defTela.id || 'Parâmetros'));
                if (!ui) { resolve({ ButtonPressed: 'Cancel', botao: 'Cancel', confirmado: false, valores: valoresAtuais }); return; }
                const docModal = ui.overlay.ownerDocument;
                ui.card.style.width = 'min(380px, 95vw)';
                const controles = []; let ultimoGrupo = '';
                (Array.isArray(defTela.campos) ? defTela.campos : []).forEach((cp) => {
                    if (cp.grupo && cp.grupo !== ultimoGrupo) {
                        ultimoGrupo = cp.grupo;
                        const sep = docModal.createElement('div'); sep.className = 'jg-dlg-sec';
                        sep.style.borderBottom = '1px solid var(--dlg-border)'; sep.style.paddingBottom = '1px'; sep.textContent = cp.grupo;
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
                        let minV = Number.isFinite(Number(cp.min)) ? Number(cp.min) : 0, maxV = Number.isFinite(Number(cp.max)) ? Number(cp.max) : 100, stepV = Number.isFinite(Number(cp.step)) && Number(cp.step) > 0 ? Number(cp.step) : 1;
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
                        const grp = docModal.createElement('div'); grp.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
                        const radios = [], nomeGrp = 'jg_rad_' + cp.variavel + '_' + Date.now();
                        (cp.opcoes || []).forEach((opTxt, idxR) => {
                            const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk';
                            const r = docModal.createElement('input'); r.type = 'radio'; r.name = nomeGrp; r.value = opTxt;
                            if (String(valIni) === String(opTxt) || (!valIni && idxR === 0)) r.checked = true;
                            const spR = docModal.createElement('span'); spR.textContent = opTxt;
                            lbl.append(r, spR); grp.appendChild(lbl); radios.push(r);
                        });
                        wrap.append(sp, grp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'radio', els: radios });
                    } else if (tpCampo === 'multiselect' || tpCampo === 'checkbox_group') {
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
                        const topoMs = docModal.createElement('div'); topoMs.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        const btsMs = docModal.createElement('div'); btsMs.style.cssText = 'display:inline-flex;gap:4px;';
                        const mkMiniMs = (txt, fn) => { const bm = docModal.createElement('button'); bm.type = 'button'; bm.textContent = txt; bm.style.cssText = 'border:1px solid var(--dlg-border);background:transparent;color:var(--dlg-muted);border-radius:3px;padding:0 5px;font-size:9.5px;cursor:pointer;'; bm.addEventListener('click', fn); return bm; };
                        const rawValStr = Array.isArray(valIni) ? valIni.join('|') : String(valIni || '');
                        const eraArray = Array.isArray(valIni), sepSaida = String(cp.separador || '|'), checks = [], labels = [], opcoesLista = Array.isArray(cp.opcoes) ? cp.opcoes : [];
                        btsMs.append(mkMiniMs('Todos', () => checks.forEach((c) => { c.checked = true; })), mkMiniMs('Nenhum', () => checks.forEach((c) => { c.checked = false; })));
                        topoMs.append(sp, btsMs); wrap.appendChild(topoMs);
                        if (opcoesLista.length >= 4) {
                            const inpFiltroMs = docModal.createElement('input'); inpFiltroMs.type = 'text'; inpFiltroMs.className = 'jg-dlg-input'; inpFiltroMs.placeholder = 'Filtrar opções...'; inpFiltroMs.style.fontSize = '10.5px';
                            inpFiltroMs.addEventListener('input', () => { const qMs = inpFiltroMs.value.trim().toLowerCase(); labels.forEach(({ lbl, texto }) => { lbl.style.display = (!qMs || texto.toLowerCase().includes(qMs)) ? '' : 'none'; }); });
                            wrap.appendChild(inpFiltroMs);
                        }
                        const grp = docModal.createElement('div'); grp.className = 'jg-dlg-grid2';
                        opcoesLista.forEach((opRaw) => {
                            const sOp = String(opRaw || '').trim(); if (!sOp) return;
                            const idxSeta = sOp.indexOf('=>'), rotOp = idxSeta >= 0 ? sOp.slice(0, idxSeta).trim() : sOp, valOp = idxSeta >= 0 ? sOp.slice(idxSeta + 2).trim() : sOp;
                            const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk'; lbl.title = valOp;
                            const c = docModal.createElement('input'); c.type = 'checkbox'; c.value = valOp;
                            c.checked = eraArray ? valIni.map(String).includes(valOp) : Boolean(rawValStr && (rawValStr.trim() === valOp || rawValStr.split(/[|;,]/).map((x) => x.trim()).includes(valOp)));
                            const spC = docModal.createElement('span'); spC.textContent = rotOp;
                            lbl.append(c, spC); grp.appendChild(lbl); checks.push(c); labels.push({ lbl, texto: rotOp + ' ' + valOp });
                        });
                        wrap.appendChild(grp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'multiselect', els: checks, retornarArray: eraArray, separador: sepSaida });
                    } else if (tpCampo === 'select') {
                        const row = docModal.createElement('div'); row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
                        const sp = docModal.createElement('span'); sp.style.cssText = 'font-size:11px;flex:1 1 auto;'; sp.textContent = cp.rotulo || cp.variavel;
                        const sel = docModal.createElement('select'); sel.className = 'jg-dlg-select'; sel.style.width = 'auto'; sel.style.minWidth = '140px';
                        (cp.opcoes || []).forEach((opTxt) => { const o = docModal.createElement('option'); o.value = opTxt; o.textContent = opTxt; if (String(valIni) === String(opTxt)) o.selected = true; sel.appendChild(o); });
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
                docModal.addEventListener('keydown', aoEsc, true);
                this._limpadoresAtivos.push(() => { try { docModal.removeEventListener('keydown', aoEsc, true); } catch (_) { } });
                const finalizar = (btn) => {
                    if (encerrado) return;
                    encerrado = true;
                    this._cancelarPendente = null;
                    const vals = coletar();
                    this.fecharDialogoAtivo();
                    const confirmado = !/^(cancel|cancelar|voltar|fechar)$/i.test(String(btn || '').trim());
                    resolve({ ButtonPressed: btn, botao: btn, confirmado, valores: vals });
                };
                this._cancelarPendente = () => finalizar('Cancel');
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
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'automate_dialogos';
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
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/automate-dialogos.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
