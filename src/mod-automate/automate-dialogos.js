/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-dialogos.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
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
 * ========================================================================== */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateDialogos = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ID_CONTAINER_DIALOGO = 'jusgov-automate-dialog-overlay';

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
    background: rgba(0, 0, 0, 0.42); display: flex; align-items: center; justify-content: center;
    padding: 6px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    font-size: 11px; line-height: 1.25; color: var(--dlg-fg);
}
.jg-dlg-card {
    background: var(--dlg-bg); color: var(--dlg-fg); border: 1px solid var(--dlg-border);
    border-radius: 6px; box-shadow: var(--dlg-shadow); width: min(372px, 95vw);
    max-height: min(92vh, calc(100vh - 12px)); display: flex; flex-direction: column;
    overflow: hidden; position: relative;
}
.jg-dlg-header {
    background: var(--dlg-surface); color: var(--dlg-fg); border-bottom: 1px solid var(--dlg-border);
    padding: 4px 8px; font-size: 11.5px; font-weight: 600; display: flex; align-items: center;
    justify-content: space-between; gap: 6px; cursor: move; user-select: none; flex-shrink: 0;
}
.jg-dlg-close {
    background: transparent; border: none; color: var(--dlg-muted); font-size: 15px;
    line-height: 1; padding: 1px 5px; border-radius: 4px; cursor: pointer;
}
.jg-dlg-close:hover { background: var(--dlg-btn-hover); color: var(--dlg-fg); }
.jg-dlg-body {
    padding: 6px 8px; overflow-y: auto; flex: 1 1 auto; display: flex;
    flex-direction: column; gap: 3px; background: var(--dlg-bg);
}
.jg-dlg-footer {
    padding: 5px 8px; background: var(--dlg-surface); border-top: 1px solid var(--dlg-border);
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
.jg-dlg-input:focus, .jg-dlg-select:focus, .jg-dlg-textarea:focus { border-color: var(--dlg-primary); }
.jg-dlg-btn {
    padding: 4px 10px; min-height: 25px; border-radius: 4px; border: 1px solid var(--dlg-border);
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
            styleEl.textContent = CSS_DIALOGO_COMPACTO_NATIVO;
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
            const botoesTipo = opcoes.botoes || 'OK';
            const padraoTimeout = opcoes.botaoPadraoTimeout || (botoesTipo === 'YesNo' ? 'Yes' : (botoesTipo === 'RetryCancel' ? 'Retry' : 'OK'));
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
                if (botoesTipo === 'YesNo') { criarBotao('Sim', 'Yes', true); criarBotao('Não', 'No', false); }
                else if (botoesTipo === 'RetryCancel') { criarBotao('Repetir', 'Retry', true); criarBotao('Cancelar', 'Cancel', false); }
                else { criarBotao('OK', 'OK', true); }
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
                const ui = this._criarOverlayBase(opcoes.titulo || 'Iniciar Tarefa Sequencial');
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
            const lista = Array.isArray(opcoes.listaOpcoes) ? opcoes.listaOpcoes : [];
            const escolhaDefault = opcoes.opcaoPadrao || (lista.length > 0 ? lista[0] : '');
            if (!this.documentoRaiz || !this.documentoRaiz.body) {
                return { ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: Math.max(0, lista.indexOf(escolhaDefault)) };
            }
            return new Promise((resolve) => {
                const ui = this._criarOverlayBase(opcoes.titulo || 'Movimentar Processo');
                if (!ui) { resolve({ ButtonPressed: 'OK', SelectedItem: escolhaDefault, SelectedIndex: 0 }); return; }
                const docModal = (ui.overlay && ui.overlay.ownerDocument) || this._obterDocumentoRaizUi() || document;
                const descricao = docModal.createElement('div');
                descricao.className = 'jg-dlg-sec'; descricao.textContent = opcoes.mensagem || 'Selecione o movimento:';
                const select = docModal.createElement('select');
                select.className = 'jg-dlg-select'; select.size = Math.min(11, Math.max(4, lista.length));
                lista.forEach((item, idx) => {
                    const opt = docModal.createElement('option');
                    opt.value = item; opt.textContent = item;
                    if (item === escolhaDefault || (idx === 0 && !escolhaDefault)) opt.selected = true;
                    select.appendChild(opt);
                });
                ui.corpo.append(descricao, select);
                const finalizar = (botao) => {
                    const itemSelecionado = select.value || escolhaDefault;
                    const idxSelecionado = Math.max(0, lista.indexOf(itemSelecionado));
                    this.fecharDialogoAtivo();
                    resolve({ ButtonPressed: botao, SelectedItem: itemSelecionado, SelectedIndex: idxSelecionado });
                };
                ui.btnFecharTopo.addEventListener('click', () => finalizar('Cancel'));
                select.addEventListener('dblclick', () => finalizar('OK'));
                const btnCancel = docModal.createElement('button');
                btnCancel.type = 'button'; btnCancel.className = 'jg-dlg-btn'; btnCancel.textContent = 'Cancelar';
                btnCancel.addEventListener('click', () => finalizar('Cancel'));
                const btnOk = docModal.createElement('button');
                btnOk.type = 'button'; btnOk.className = 'jg-dlg-btn jg-dlg-btn-primary'; btnOk.textContent = 'Executar Movimento';
                btnOk.addEventListener('click', () => finalizar('OK'));
                ui.rodape.append(btnCancel, btnOk);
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
                    { titulo: 'Manualmente (Sem Movimentar)', valor: 'Silente' },
                    { titulo: 'Manualmente (Movimentando)', valor: 'Manual' },
                    { titulo: 'Automaticamente (Primeiro Visível)', valor: 'Visivel' },
                    { titulo: 'Sequencial (desde o #º Processo)', valor: 'Sequencial' },
                    { titulo: 'Sequencial (Loop Contínuo)', valor: 'Loop' }
                ];
            const listaTp1 = (Array.isArray(opcoesSchema.etiquetasRemoverTp1) && opcoesSchema.etiquetasRemoverTp1.length > 0)
                ? opcoesSchema.etiquetasRemoverTp1
                : [
                    { titulo: 'Contestação; Réplica', valor: '.?A.? Contestação|.?A.? Réplica' },
                    { titulo: 'Convertido; Aditamento; Emenda', valor: '.?A.? Convertido|.?A.? Aditamento|.?A.? Emenda' },
                    { titulo: 'Análise Tutela', valor: 'Análise Tutela' },
                    { titulo: 'Aguardando Assinatura', valor: 'Aguardando Assinatura' }
                ];
            const listaTp2 = (Array.isArray(opcoesSchema.etiquetasRemoverTp2) && opcoesSchema.etiquetasRemoverTp2.length > 0)
                ? opcoesSchema.etiquetasRemoverTp2
                : [
                    { titulo: 'Citar; Intimar; Notificar', valor: 'Citar|Intimar|Notificar' },
                    { titulo: 'Concluir; Correções; Homologar; Após', valor: 'Concluir|Correções|Homologar|Proposta|Ap(o|ó)s' }
                ];
            const listaTp3 = (Array.isArray(opcoesSchema.etiquetasRemoverTp3) && opcoesSchema.etiquetasRemoverTp3.length > 0)
                ? opcoesSchema.etiquetasRemoverTp3
                : [
                    { titulo: 'Dist; Perito', valor: 'Dist\\.|Perit(o|a)' },
                    { titulo: 'Evoluir; Expedir; Minutar; Analisar', valor: 'Evoluir|Expedir|Minutar|Analisar' },
                    { titulo: 'Designar; Arquivar; Certificar; Remeter', valor: 'Designar|Arquivar|Certificar|Remeter|Reme(ç|c)a Necess(á|a)ria' },
                    { titulo: 'Pré Arquivamento (diversos)', valor: 'laudo|pauta|correç|pedido|prevenção|multirão|perícia|suspens|impugna' }
                ];
            const padraoTp1Str = listaTp1.map((x) => x.valor).join('|');
            const padraoTp2Str = listaTp2.map((x) => x.valor).join('|');
            const padraoTp3Str = listaTp3.map((x) => x.valor).join('|');
            const lerCfg = (chV, chSemV, defVal) => {
                if (valoresAtuais[chV] !== undefined) return valoresAtuais[chV];
                if (chSemV && valoresAtuais[chSemV] !== undefined) return valoresAtuais[chSemV];
                return defVal;
            };
            const nomeEtqEntrada = String(valoresAtuais.v_EtiquetaEntrada || 'Relatório').replace(/^-$|\$\{.*?\}/g, '').trim() || 'Entrada';
            const nomeEtqSaida = String(valoresAtuais.v_EtiquetaSaida || 'TMP').replace(/^-$|\$\{.*?\}/g, '').trim() || 'Saída';
            const padraoRetorno = {
                Selecionar: String(lerCfg('v_CFGSelecionar', 'Selecionar', 'Silente') || 'Silente'),
                PrimeiroPlano: Boolean(lerCfg('v_CFGPrimeiroPlano', 'PrimeiroPlano', true)),
                EtqtListaRemoverTp0Txt: String(lerCfg('v_CFGEtqtListaRemoverTp0Txt', 'EtqtListaRemoverTp0Txt', '\\[A\\] Decisão CNJ - Prazo Suspenso AGU')),
                EtqtListaRemoverTp1Lista: String(lerCfg('v_CFGEtqtListaRemoverTp1Lista', 'EtqtListaRemoverTp1Lista', padraoTp1Str)),
                EtqtListaRemoverTp2Lista: String(lerCfg('v_CFGEtqtListaRemoverTp2Lista', 'EtqtListaRemoverTp2Lista', padraoTp2Str)),
                EtqtListaRemoverTp3Lista: String(lerCfg('v_CFGEtqtListaRemoverTp3Lista', 'EtqtListaRemoverTp3Lista', padraoTp3Str)),
                EtqtListaIncluir1: String(lerCfg('v_CFGEtqtListaIncluir1', 'EtqtListaIncluir1', '')).replace(/^-$/, ''),
                EtqtListaIncluir2: String(lerCfg('v_CFGEtqtListaIncluir2', 'EtqtListaIncluir2', '')).replace(/^-$/, ''),
                EtiquetaEntrada: Boolean(lerCfg('v_CFGEtiquetaEntrada', 'EtiquetaEntrada', false)),
                EtiquetaSaida: Boolean(lerCfg('v_CFGEtiquetaSaida', 'EtiquetaSaida', true)),
                EtiquetaControleExcludente: Boolean(lerCfg('v_CFGEtiquetaControleExcludente', 'EtiquetaControleExcludente', false)),
                MarcarLidosDocsAutos: Boolean(lerCfg('v_CFGMarcarLidosDocsAutos', 'MarcarLidosDocsAutos', true)),
                PrazosEmAbertoVerf: Boolean(lerCfg('v_CFGPrazosEmAbertoVerf', 'PrazosEmAbertoVerf', false))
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
                const chkVerificarPrazos = criarCheckbox('Verificar prazos abertos', padraoRetorno.PrazosEmAbertoVerf, gridMarcas);
                const chkMarcarLidos = criarCheckbox('Marcar documentos como lidos ao abrir autos', padraoRetorno.MarcarLidosDocsAutos);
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
                        const wrap = docModal.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
                        const sp = docModal.createElement('span'); sp.className = 'jg-dlg-sec'; sp.textContent = cp.rotulo || cp.variavel;
                        wrap.appendChild(sp);
                        const grp = docModal.createElement('div'); grp.className = 'jg-dlg-grid2';
                        const selecionadosIni = Array.isArray(valIni) ? valIni.map(String) : String(valIni || '').split(/[|,]/).map((s) => s.trim()).filter(Boolean);
                        const checks = [];
                        (cp.opcoes || []).forEach((opTxt) => {
                            const lbl = docModal.createElement('label'); lbl.className = 'jg-dlg-chk';
                            const c = docModal.createElement('input'); c.type = 'checkbox'; c.value = opTxt;
                            c.checked = selecionadosIni.includes(String(opTxt));
                            const spC = docModal.createElement('span'); spC.textContent = opTxt;
                            lbl.append(c, spC); grp.appendChild(lbl); checks.push(c);
                        });
                        wrap.appendChild(grp); ui.corpo.appendChild(wrap);
                        controles.push({ variavel: cp.variavel, tipo: 'multiselect', els: checks });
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
                        else if (c.tipo === 'multiselect') res[c.variavel] = (c.els || []).filter((ch) => ch.checked).map((ch) => ch.value);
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
