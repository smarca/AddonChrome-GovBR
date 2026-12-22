/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/editor_demo.js
- Hash: 4b11e6050ad9f45b86babcb0a7b75234
- Sign: 1e023e524c1570c44cfadcd2f7c1c1c42b860c3101bffc8ae9fd66063dff8d9f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/editor_demo.js
 * - Objeto Exportado: window.JusGovEditorDemo (congelado via Object.freeze) + window.JusGovFormatarConteudoClipboard
 * - Guarda de Idempotência: window.__JUSGOV_EDITOR_DEMO_CARREGADO__
 * - Métodos Públicos: formatarConteudoClipboard, converterHtmlParaMarkdown, converterMarkdownParaHtml, restaurarEditorHtmlPadrao, adicionarLinhaEntradaDemo, limparTodasLinhasDemo
 * - Regras / Seções: Seção 6.31 (placeholders editores ricos), Seção 6.64 (idempotência e blindagem), ADR-213 (escopo IIFE estrito sem vazamento global)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.__JUSGOV_EDITOR_DEMO_CARREGADO__) {
        return;
    }
    if (typeof window !== 'undefined') {
        window.__JUSGOV_EDITOR_DEMO_CARREGADO__ = true;
    }

    let modoAtual = 'rtf';
    let toolbarVisivel = false;

    const TEXTO_PADRAO_EDITOR_HTML = '<p>Trata-se de ação monitória proposta pela Caixa Econômica Federal contra <b>@@Autor@@</b>, visando a cobrança de débito oriundo de operação de Empréstimo Consignado, contratos nº ##### e #####.</p><p>Nome do réu <b>##Réu##</b>, telefone <u>(##)####-####</u>, manifesta-se nos autos conforme id ####### e id ###### fl. ##. Em síntese, na data <i>##/##/20##</i> manifesta-se que <u><i>[@@ato@@]</i></u>, postulando o valor de R$ <u>##.###,##</u>.</p><p>operação de Empréstimo Consignado, contratos nº ##### e #####.</p><p>[##TEXTO DA DECISÃO##]</p>';

    const SVG_SETA_BAIXO = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    const SVG_SETA_CIMA = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>';
    const SVG_CLIPBOARD_CORTADO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-2px;margin-right:5px;color:#f87171;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><line x1="2" y1="22" x2="22" y2="2"></line></svg>';

    const _edH = (typeof window !== 'undefined' && window.JusGovEditorDemoHelpers) || {};
    const formatarDataHoraAtual = _edH.formatarDataHoraAtual || (() => '');
    const escapeHtml = _edH.escapeHtml || ((s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
    const converterHtmlParaMarkdown = _edH.converterHtmlParaMarkdown || ((h) => String(h || ''));
    const converterMarkdownParaHtml = _edH.converterMarkdownParaHtml || ((m) => String(m || ''));

    function formatarTamanhoBytes(bytes) {
        if (typeof bytes !== 'number' || isNaN(bytes) || bytes <= 0) return '';
        if (bytes < 1024) return `; ${bytes} B`;
        if (bytes < 1024 * 1024) return `; ${(bytes / 1024).toFixed(1)} KB`;
        return `; ${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function injetarSimbolosQuebraParaVisor(valorBruto, tipoMime) {
        if (!valorBruto) return '';
        const tipo = String(tipoMime || '').toLowerCase();
        const ehHtml = tipo === 'text/html';
        const spanBr = '<span class="simbolo-quebra-br" style="color: #64748b; font-weight: bold; margin: 0 1px; user-select: none;" title="Quebra de linha &lt;br&gt;">↵</span>';
        const spanP = '<span class="simbolo-quebra-p" style="color: #818cf8; font-weight: bold; margin: 0 1px; user-select: none;" title="Parágrafo &lt;p&gt;">¶</span>';
        if (ehHtml) {
            let htmlEscapado = escapeHtml(valorBruto).replace(/&lt;br\s*\/?&gt;/gi, `&lt;br&gt;${spanBr}`);
            if (/&lt;\/p&gt;/i.test(htmlEscapado)) htmlEscapado = htmlEscapado.replace(/&lt;\/p&gt;/gi, `&lt;/p&gt;${spanP}`);
            else htmlEscapado = htmlEscapado.replace(/&lt;p(\s+[^&]*)?&gt;/gi, `&lt;p$1&gt;${spanP}`);
            return htmlEscapado;
        }
        return escapeHtml(valorBruto)
            .replace(/&lt;br\s*\/?&gt;/gi, `&lt;br&gt;${spanBr}`)
            .replace(/&lt;\/p&gt;/gi, `&lt;/p&gt;${spanP}`)
            .replace(/\r?\n/g, `${spanBr}\n`);
    }

    function formatarConteudoClipboard(origem) {
        if (origem === null || origem === undefined) {
            return { texto: '<vazio>', html: '<span class="clip-status-vazio">&lt;vazio&gt;</span>', status: 'vazio', totalLinhas: 0 };
        }
        function formatarLinhaClipboardInterno(clip) {
            const fonte = clip || (typeof window !== 'undefined' ? window.__JUSGOV_ULTIMO_CLIPBOARD__ : null);
            const txt = (fonte && (fonte.texto || fonte.html)) ? String(fonte.texto || fonte.html).trim() : '';
            if (txt.length > 0) {
                const tipo = (fonte && fonte.html) ? 'text/html' : 'text/plain';
                const dadosVisor = injetarSimbolosQuebraParaVisor(txt, tipo);
                return `<div class="clip-linha" style="margin-top: 6px; color: #d97706;"><span class="clip-linha-rotulo" style="color: #d97706; font-weight: bold;">INT:</span> <span class="clip-linha-colchete" style="color: #d97706;">[</span><span class="clip-linha-dados" style="color: #38bdf8; font-weight: 500;">${dadosVisor}</span><span class="clip-linha-colchete" style="color: #d97706;">]</span> <span style="font-size: 11px; opacity: 0.85;">(clipboard interno)</span></div>`;
            }
            return '<div class="clip-linha" style="margin-top: 6px; color: #d97706;"><span class="clip-linha-rotulo" style="color: #d97706; font-weight: bold;">INT:</span> <span class="clip-linha-dados" style="color: #d97706;">&lt;vazio&gt;</span> <span style="font-size: 11px; opacity: 0.85;">(clipboard interno)</span></div>';
        }
        if (typeof origem === 'object' && !Array.isArray(origem) && origem.negado === true) {
            return { texto: '<acesso a area de transferencia negado>', html: `<span class="clip-status-negado">${SVG_CLIPBOARD_CORTADO}&lt;acesso a área de transferência negado&gt;</span>${formatarLinhaClipboardInterno(origem.interno)}`, status: 'denied', totalLinhas: 2 };
        }
        if (typeof origem === 'object' && !Array.isArray(origem) && origem.erro) {
            const msgErro = String(origem.erro);
            return { texto: `<${msgErro}>`, html: `<span class="clip-status-negado">${SVG_CLIPBOARD_CORTADO}&lt;${escapeHtml(msgErro)}&gt;</span>${formatarLinhaClipboardInterno(origem.interno)}`, status: 'erro', totalLinhas: 2 };
        }
        if (typeof origem === 'string') {
            if (origem.length === 0) return { texto: '<vazio>', html: '<span class="clip-status-vazio">&lt;vazio&gt;</span>', status: 'vazio', totalLinhas: 0 };
            const origemLimpa = origem.replace(/([^\n\r])\r?\n([^\n\r])/g, '$1 $2').trim();
            const dadosVisor = injetarSimbolosQuebraParaVisor(origem.trim(), 'text/plain');
            return { texto: `TXT: [${origemLimpa}]`, html: `<div class="clip-linha"><span class="clip-linha-rotulo">TXT:</span> <span class="clip-linha-colchete">[</span><span class="clip-linha-dados">${dadosVisor}</span><span class="clip-linha-colchete">]</span></div>`, status: 'ok', totalLinhas: 1 };
        }

        let listaEntradas = [];
        if (typeof origem === 'object' && !Array.isArray(origem) && (origem.texto !== undefined || origem.html !== undefined)) {
            const temHtml = Boolean(origem.html && String(origem.html).trim().length > 0);
            if (temHtml) {
                const txt = origem.texto || (() => { try { const t = document.createElement('div'); t.innerHTML = origem.html; return t.textContent || t.innerText || ''; } catch (_) { return ''; } })();
                if (txt) listaEntradas.push({ type: 'text/plain', data: txt, isTextual: true });
                listaEntradas.push({ type: 'text/html', data: origem.html, isTextual: true });
                if (origem.rtf) listaEntradas.push({ type: 'text/rtf', data: origem.rtf, isTextual: true });
            } else if (origem.texto) {
                listaEntradas.push({ type: 'text/plain', data: origem.texto, isTextual: true });
            }
        } else if (Array.isArray(origem)) {
            listaEntradas = origem.slice();
        }
        listaEntradas = listaEntradas.filter((item) => item && (item.type || item.data !== undefined));
        if (listaEntradas.length === 0 || (listaEntradas.length === 1 && listaEntradas[0].isTextual !== false && !listaEntradas[0].data && !String(listaEntradas[0].type || '').startsWith('image/'))) {
            return { texto: '<vazio>', html: '<span class="clip-status-vazio">&lt;vazio&gt;</span>', status: 'vazio', totalLinhas: 0 };
        }

        const obterPesoPrioridade = (tipo) => {
            if (!tipo) return 99;
            const t = String(tipo).toLowerCase();
            if (t === 'text/plain') return 1;
            if (t === 'text/html') return 2;
            if (t === 'text/rtf' || t === 'application/rtf') return 3;
            if (t === 'text/uri-list') return 4;
            if (t.startsWith('text/')) return 5;
            if (t.startsWith('image/')) return 6;
            if (t.startsWith('audio/')) return 7;
            if (t.startsWith('video/')) return 8;
            return 9;
        };
        listaEntradas.sort((a, b) => obterPesoPrioridade(a.type) - obterPesoPrioridade(b.type));

        const linhasTexto = [], linhasHtml = [];
        for (const item of listaEntradas) {
            const tipo = String(item.type || 'text/plain');
            const ehImagem = tipo.startsWith('image/'), ehAudio = tipo.startsWith('audio/'), ehVideo = tipo.startsWith('video/');
            const ehNaoTextual = item.isTextual === false || ehImagem || ehAudio || ehVideo;
            let rotulo = 'TXT';
            if (tipo === 'text/html') rotulo = 'HTML';
            else if (tipo === 'text/rtf' || tipo === 'application/rtf') rotulo = 'RTF';
            else if (tipo === 'text/uri-list') rotulo = 'URI';
            else if (ehImagem) rotulo = `IMG (${tipo})`;
            else if (ehAudio) rotulo = `AUDIO (${tipo})`;
            else if (ehVideo) rotulo = `VIDEO (${tipo})`;
            else if (ehNaoTextual) rotulo = `BIN (${tipo})`;
            else if (tipo !== 'text/plain') rotulo = item.rotulo || tipo.toUpperCase();

            if (ehNaoTextual) {
                const infoTam = formatarTamanhoBytes(item.size);
                const descTexto = item.detalhe || `formato nao textual - incompativel com campos de texto${infoTam}`;
                const descHtml = item.detalhe ? escapeHtml(item.detalhe) : `formato não textual - incompatível com campos de texto${escapeHtml(infoTam)}`;
                linhasTexto.push(`${rotulo}: <visualizacao nao disponivel> (${descTexto})`);
                linhasHtml.push(`<div class="clip-linha"><span class="clip-linha-rotulo">${escapeHtml(rotulo)}:</span> <span class="clip-incompativel">&lt;visualização não disponível&gt; (${descHtml})</span></div>`);
            } else {
                const valorDado = item.data !== undefined && item.data !== null ? String(item.data) : '';
                const valorDadoTexto = tipo === 'text/plain' ? valorDado.replace(/([^\n\r])\r?\n([^\n\r])/g, '$1 $2').trim() : valorDado;
                const dadoVisor = injetarSimbolosQuebraParaVisor(valorDado, tipo);
                linhasTexto.push(`${rotulo}: [${valorDadoTexto}]`);
                linhasHtml.push(`<div class="clip-linha"><span class="clip-linha-rotulo">${escapeHtml(rotulo)}:</span> <span class="clip-linha-colchete">[</span><span class="clip-linha-dados">${dadoVisor}</span><span class="clip-linha-colchete">]</span></div>`);
            }
        }
        return { texto: linhasTexto.join('\n'), html: linhasHtml.join('\n'), status: 'ok', totalLinhas: listaEntradas.length };
    }

    function inicializarEditorDemo() {
        const editor = document.getElementById('editorHtmlOnlineDemo');
        if (!editor) return;
        const btnToggleToolbar = document.getElementById('btnToggleToolbarDemo');
        const toolbarPrincipal = document.getElementById('toolbarPrincipalDemo');
        const btnRestaurarTextarea = document.getElementById('btnRestaurarTextareaDemo');
        const textareaMinutas = document.getElementById('textareaMinutasDemo');
        const TEXTO_PADRAO_TEXTAREA = 'texto #tag/campo# texto #[tag/campo]# texto ##tag/campo## texto @@ tag/campo @@ texto ### tag/campo ## texto id ########## texto R$ $$$$$$$$ texto @@@@@@@@ texto.';
        const btnRestaurarEditorHtml = document.getElementById('btnRestaurarEditorHtmlDemo');
        const containerEditor = document.getElementById('containerEditorDemo');

        function sanitizarEspacosLimitesEditor() {
            while (editor.firstChild && editor.firstChild.nodeType === Node.TEXT_NODE && !editor.firstChild.textContent.trim()) editor.removeChild(editor.firstChild);
            while (editor.lastChild && editor.lastChild.nodeType === Node.TEXT_NODE && !editor.lastChild.textContent.trim()) editor.removeChild(editor.lastChild);
        }
        sanitizarEspacosLimitesEditor();

        if (btnRestaurarTextarea && textareaMinutas) {
            btnRestaurarTextarea.addEventListener('click', () => {
                textareaMinutas.value = TEXTO_PADRAO_TEXTAREA;
                textareaMinutas.focus();
                textareaMinutas.style.borderColor = '#10b981';
                setTimeout(() => { textareaMinutas.style.borderColor = ''; }, 600);
            });
        }
        if (btnRestaurarEditorHtml) {
            btnRestaurarEditorHtml.addEventListener('click', () => {
                editor.innerHTML = TEXTO_PADRAO_EDITOR_HTML;
                sanitizarEspacosLimitesEditor();
                editor.focus();
                if (containerEditor) { containerEditor.style.borderColor = '#10b981'; setTimeout(() => { containerEditor.style.borderColor = ''; }, 600); }
            });
        }
        if (btnToggleToolbar && toolbarPrincipal) {
            btnToggleToolbar.addEventListener('click', () => {
                toolbarVisivel = !toolbarVisivel;
                toolbarPrincipal.style.display = toolbarVisivel ? 'flex' : 'none';
                btnToggleToolbar.setAttribute('title', toolbarVisivel ? 'Recolher barra de ferramentas de edição' : 'Expandir barra de ferramentas de edição');
                btnToggleToolbar.innerHTML = toolbarVisivel ? SVG_SETA_CIMA : SVG_SETA_BAIXO;
            });
        }
        document.querySelectorAll('#containerEditorDemo .btn-tb').forEach((btn) => {
            const cmd = btn.getAttribute('data-cmd');
            if (!cmd) return;
            btn.addEventListener('mousedown', (e) => e.preventDefault());
            btn.addEventListener('click', () => {
                editor.focus();
                if (cmd === 'hiliteColor') {
                    try {
                        const valCor = document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor');
                        document.execCommand('hiliteColor', false, (valCor && (valCor.includes('254, 240, 138') || valCor.includes('255, 255, 0') || valCor.includes('yellow'))) ? 'inherit' : '#fef08a');
                    } catch (_) { try { document.execCommand('backColor', false, '#fef08a'); } catch (_e2) { } }
                } else {
                    if (cmd.startsWith('justify')) sanitizarEspacosLimitesEditor();
                    try { document.execCommand(cmd, false, null); } catch (_) { }
                }
            });
        });
    }

    function obterDataAtualPorExtenso() {
        const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
        const agora = new Date();
        return `${agora.getDate()} de ${meses[agora.getMonth()]} de ${agora.getFullYear()}`;
    }
    function obterDataAtualFormatada() {
        const a = new Date();
        return `${String(a.getDate()).padStart(2, '0')}/${String(a.getMonth() + 1).padStart(2, '0')}/${a.getFullYear()}`;
    }
    function formatarMascaraData(valor) {
        const d = (valor || '').replace(/\D/g, '').slice(0, 8);
        if (d.length <= 2) return d;
        if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
        return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    }
    function formatarMascaraCpfCnpj(valor) {
        const d = (valor || '').replace(/\D/g, '').slice(0, 14);
        if (d.length <= 11) {
            if (d.length <= 3) return d;
            if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
            if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
            return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
        }
        if (d.length <= 2) return d;
        if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
        if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
        if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
        return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
    }

    function aplicarMascarasLinha(linha) {
        if (!linha) return;
        const inputData = linha.querySelector('.input-data-mascara');
        const inputCpfCnpj = linha.querySelector('.input-cpf-cnpj');
        const inputTexto3 = linha.querySelector('.input-texto-tamanho3');
        if (inputData) inputData.addEventListener('input', () => { inputData.value = formatarMascaraData(inputData.value); });
        if (inputCpfCnpj) inputCpfCnpj.addEventListener('input', () => { inputCpfCnpj.value = formatarMascaraCpfCnpj(inputCpfCnpj.value); });
        if (inputTexto3) inputTexto3.addEventListener('input', () => { if (inputTexto3.value.length > 3) inputTexto3.value = inputTexto3.value.slice(0, 3); });
    }

    function adicionarLinhaEntradaDemo() {
        const containerLinhas = document.getElementById('containerLinhasEntradaDemo');
        if (!containerLinhas) return;
        const todasLinhas = containerLinhas.querySelectorAll('.linha-campos-entrada');
        if (todasLinhas.length === 0) return;
        const ultima = todasLinhas[todasLinhas.length - 1];
        const campos = ['.input-data-extenso', '.input-data-mascara', '.input-cpf-cnpj', '.input-texto-tamanho3'].map((s) => ultima.querySelector(s));
        if (campos.some((c) => !c || !c.value.trim())) {
            campos.forEach((inp) => { if (inp && !inp.value.trim()) { inp.style.borderColor = '#ef4444'; setTimeout(() => { inp.style.borderColor = ''; }, 700); } });
            return;
        }
        const novaLinha = document.createElement('div');
        novaLinha.className = 'linha-campos-entrada';
        novaLinha.style.cssText = 'display: flex; align-items: center; gap: 6px; flex-wrap: wrap;';
        const specs = [
            { cls: 'editable-demo input-data-extenso', st: 'flex: 2; min-width: 170px; padding: 6px 10px; font-family: inherit; font-size: 13px;', ph: '', ml: '', tit: '' },
            { cls: 'editable-demo input-data-mascara', st: 'flex: 1; min-width: 105px; max-width: 115px; padding: 6px 8px; font-family: inherit; font-size: 13px; text-align: center;', ph: 'DD/MM/AAAA', ml: '10', tit: 'Data no formato DD/MM/AAAA' },
            { cls: 'editable-demo input-cpf-cnpj', st: 'flex: 1.5; min-width: 155px; max-width: 175px; padding: 6px 10px; font-family: inherit; font-size: 13px;', ph: 'CPF ou CNPJ', ml: '18', tit: 'CPF (000.000.000-00) ou CNPJ (00.000.000/0000-00) automático' },
            { cls: 'editable-demo input-texto-tamanho3', st: 'width: 55px; padding: 6px 8px; font-family: inherit; font-size: 13px; text-align: center;', ph: 'UF', ml: '3', tit: 'Campo de texto de tamanho 3' }
        ];
        specs.forEach((sp) => {
            const inp = document.createElement('input');
            inp.type = 'text'; inp.className = sp.cls; inp.style.cssText = sp.st;
            inp.placeholder = sp.ph; inp.title = sp.tit;
            if (sp.ml) inp.maxLength = Number(sp.ml);
            novaLinha.appendChild(inp);
        });
        containerLinhas.appendChild(novaLinha);
        aplicarMascarasLinha(novaLinha);
        const novoExtenso = novaLinha.querySelector('.input-data-extenso');
        if (novoExtenso) novoExtenso.focus();
    }

    function limparTodasLinhasDemo() {
        const containerLinhas = document.getElementById('containerLinhasEntradaDemo');
        if (!containerLinhas) return;
        const todas = Array.from(containerLinhas.querySelectorAll('.linha-campos-entrada'));
        for (let i = 1; i < todas.length; i++) todas[i].remove();
        const p = containerLinhas.querySelector('.linha-campos-entrada');
        if (p) {
            const iE = p.querySelector('.input-data-extenso'), iD = p.querySelector('.input-data-mascara'), iC = p.querySelector('.input-cpf-cnpj'), iT = p.querySelector('.input-texto-tamanho3');
            if (iE) iE.value = obterDataAtualPorExtenso();
            if (iD) iD.value = obterDataAtualFormatada();
            if (iC) iC.value = '';
            if (iT) iT.value = '';
            const slot = p.querySelector('.slot-btn-adicionar'); if (slot) slot.remove();
            if (iE) iE.focus();
        }
    }

    function inicializarCamposEntradaDemo() {
        const containerLinhas = document.getElementById('containerLinhasEntradaDemo');
        if (!containerLinhas) return;
        const p = containerLinhas.querySelector('.linha-campos-entrada');
        if (p) {
            const iE = p.querySelector('.input-data-extenso'), iD = p.querySelector('.input-data-mascara'), iC = p.querySelector('.input-cpf-cnpj'), iT = p.querySelector('.input-texto-tamanho3');
            if (iE) iE.value = obterDataAtualPorExtenso();
            if (iD) iD.value = obterDataAtualFormatada();
            if (iC) iC.value = '';
            if (iT) iT.value = '';
            aplicarMascarasLinha(p);
        }
        const btnAdd = document.getElementById('btnAdicionarLinhaEntradaDemo');
        if (btnAdd) btnAdd.addEventListener('click', adicionarLinhaEntradaDemo);
        const btnClr = document.getElementById('btnLimparCamposEntradaDemo');
        if (btnClr) btnClr.addEventListener('click', limparTodasLinhasDemo);
    }

    function inicializarTudo() { inicializarEditorDemo(); inicializarCamposEntradaDemo(); }

    if (typeof window !== 'undefined') {
        window.JusGovFormatarConteudoClipboard = formatarConteudoClipboard;
        window.JusGovEditorDemo = Object.freeze({
            formatarConteudoClipboard, SVG_CLIPBOARD_CORTADO, converterHtmlParaMarkdown, converterMarkdownParaHtml,
            formatarDataHoraAtual, obterDataAtualPorExtenso, obterDataAtualFormatada, formatarMascaraData,
            formatarMascaraCpfCnpj, adicionarLinhaEntradaDemo, limparTodasLinhasDemo,
            restaurarEditorHtmlPadrao() {
                const ed = document.getElementById('editorHtmlOnlineDemo'), cont = document.getElementById('containerEditorDemo');
                if (ed) ed.innerHTML = TEXTO_PADRAO_EDITOR_HTML;
                if (cont) { cont.style.borderColor = '#10b981'; setTimeout(() => { cont.style.borderColor = ''; }, 600); }
            },
            obterTextoPadraoEditorHtml() { return TEXTO_PADRAO_EDITOR_HTML; },
            obterModoAtual() { return modoAtual; },
            obterToolbarVisivel() { return toolbarVisivel; }
        });
    }

    if (typeof window !== 'undefined' && typeof window.JusGovAguardarMontagemUI === 'function') window.JusGovAguardarMontagemUI(inicializarTudo);
    else if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicializarTudo);
    else if (typeof document !== 'undefined') inicializarTudo();
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'editor_demo';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/cfg/editor_demo.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
