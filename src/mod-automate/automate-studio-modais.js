/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-modais.js
- Hash: 29e1d18e216884e1e0863e0263efc8ac
- Sign: 220612949e0dfc26e573f430d5d1d9d7eb893c46000af516a487fb796dc1baef
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-modais.js
 * - Classe Exportada: JusGovStudioModais (window.JusGovStudioModais)
 * - Métodos Públicos: abrirModalDiagnosticosCamada1, abrirModalEspecificacaoFormalJg, abrirModalPromptIaExterna
 * - Responsabilidade: Desacoplar do monólito automate-studio.js os modais de Diagnóstico do Compilador,
 *   Guia Marca (catálogo pesquisável 100% ROOT-40 e download de especificações) e Gerador de Prompt para IA Externa
 *   integrado a JusGovGeradorSpecIa + tradutor ativo na importação (ADR-202 / ROOT-40).
 * - Regras / Seções: ADR-028, ADR-189, ADR-201, ADR-202, ROOT-00, ROOT-22, ROOT-27, ROOT-29, ROOT-40, ENG-00.1.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioModais = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* ENG-00.1: Clonagem nativa Chromium 159+ via BaseModulo ou structuredClone */
    function clonar(v) {
        return (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.clonarSeguro === 'function')
            ? JusGovBaseModulo.clonarSeguro(v)
            : structuredClone(v);
    }

    /* Helper de criação DOM com tradução automática de tokens de tema nativo claro/escuro */
    function dom(tag, estilos, texto) {
        const e = document.createElement(tag);
        if (estilos) {
            const estNorm = (typeof window !== 'undefined' && window.JusGovLibUiTema && typeof window.JusGovLibUiTema.traduzirEstiloInlineStudio === 'function')
                ? window.JusGovLibUiTema.traduzirEstiloInlineStudio(estilos)
                : estilos;
            Object.assign(e.style, estNorm);
        }
        if (texto !== undefined && texto !== null) e.textContent = String(texto);
        return e;
    }

    const NULL_STUDIO_MODAIS = Object.freeze({
        abrirModalDiagnosticosCamada1: () => undefined,
        abrirModalEspecificacaoFormalJg: () => undefined,
        abrirModalPromptIaExterna: () => undefined,
        fecharTodosModais: () => 0,
        destruir: () => true
    });

    /* Classe dedicada aos modais auxiliares do Studio (Diagnósticos, Guia Marca e Prompt IA Externa) */
    class JusGovStudioModais {
        constructor(hostIde) {
            this.ide = hostIde;
            this._fechadoresAtivos = new Map();
        }

        static get NULL_OBJECT() { return NULL_STUDIO_MODAIS; }

        _registrarFechadorModal(chave, fnFechar) {
            const ant = this._fechadoresAtivos.get(chave);
            if (typeof ant === 'function') { try { ant(); } catch (_) { } }
            this._fechadoresAtivos.set(chave, fnFechar);
        }

        fecharTodosModais() {
            const qtd = this._fechadoresAtivos.size;
            Array.from(this._fechadoresAtivos.values()).forEach((fn) => { try { fn(); } catch (_) { } });
            this._fechadoresAtivos.clear();
            return qtd;
        }

        destruir() {
            this.fecharTodosModais();
            this.ide = null;
            return true;
        }

        abrirModalDiagnosticosCamada1(res, origemAcao = 'compilar') {
            const ide = this.ide;
            if (typeof document === 'undefined' || !res) return;
            const ant = document.getElementById('jusgov-studio-modal-diag-c1'); if (ant) ant.remove();
            const ov = document.createElement('div');
            ov.id = 'jusgov-studio-modal-diag-c1';
            ov.setAttribute('data-jusgov-ignore', 'true');
            ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(2,6,23,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
            const card = document.createElement('div');
            card.style.cssText = 'width:100%;max-width:820px;max-height:85vh;overflow:auto;background:#0f172a;color:#f8fafc;border:1px solid #eab308;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;font-family:Inter,system-ui,sans-serif;';
            const hdr = document.createElement('div');
            hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
            const tit = document.createElement('strong');
            const qtdOps = (res.unidadeIrAst && typeof res.unidadeIrAst.totalNos === 'number') ? res.unidadeIrAst.totalNos : 0;
            const qtdOtim = (res.unidadeIrAst && res.unidadeIrAst.otimizacao) ? Number(res.unidadeIrAst.otimizacao.removidos || 0) : 0;
            tit.textContent = `🔬 Compilador Marca (${origemAcao}) - Tokens: ${res.totalTokens || 0} · AST: ${(res.resumoAst && res.resumoAst.totalNos) || 0} · IR Nível 2: ${qtdOps} nós (-${qtdOtim} otim.)`;
            /* UX-108: Botao × pequeno padrao no canto superior direito + fechamento por Esc */
            const onEscDiag = (evEsc) => { if (evEsc && evEsc.key === 'Escape') { evEsc.preventDefault(); fecharDiag(); } };
            const fecharDiag = () => { document.removeEventListener('keydown', onEscDiag, true); ov.remove(); if (this._fechadoresAtivos.get('diag') === fecharDiag) this._fechadoresAtivos.delete('diag'); };
            this._registrarFechadorModal('diag', fecharDiag);
            document.addEventListener('keydown', onEscDiag, true);
            const btnX = document.createElement('button');
            btnX.type = 'button';
            btnX.textContent = '×';
            btnX.title = 'Fechar (Esc)';
            btnX.setAttribute('aria-label', 'Fechar');
            btnX.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
            btnX.addEventListener('click', fecharDiag);
            hdr.append(tit, btnX);
            card.appendChild(hdr);

            const todos = [
                ...(Array.isArray(res.erros) ? res.erros.map((e) => Object.assign({ severidade: 'erro' }, e)) : []),
                ...(Array.isArray(res.avisos) ? res.avisos.map((a) => Object.assign({ severidade: 'aviso' }, a)) : [])
            ];
            if (todos.length === 0) {
                const okDiv = document.createElement('div');
                okDiv.style.cssText = 'padding:10px;border-radius:6px;background:#052e16;color:#86efac;font-size:12px;';
                okDiv.textContent = '✓ Nenhum erro léxico, sintático, semântico ou de dependência encontrado.';
                card.appendChild(okDiv);
            } else {
                todos.forEach((it) => {
                    const row = document.createElement('div');
                    const ehErr = it.severidade === 'erro';
                    row.style.cssText = `padding:6px 8px;border-radius:5px;border:1px solid ${ehErr ? '#dc2626' : '#ca8a04'};background:${ehErr ? '#450a0a' : '#422006'};font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;`;
                    const txtBox = document.createElement('div');
                    txtBox.style.cssText = 'flex:1;min-width:220px;display:flex;flex-direction:column;gap:2px;';
                    const lnMain = document.createElement('div');
                    const locStr = it.alvoId ? ` · ${it.alvoTipo || 'item'}:${it.alvoId}` : '';
                    const linStr = it.linha ? ` · L${it.linha}` : '';
                    lnMain.textContent = `${ehErr ? '⛔' : '⚠'} [${String(it.fase || 'parser').toUpperCase()} · ${it.codigo || 'DIAG'}${locStr}${linStr}] ${it.mensagem || ''}`;
                    txtBox.appendChild(lnMain);
                    if (it.trecho) {
                        const trEl = document.createElement('code');
                        trEl.style.cssText = 'font-family:Consolas,monospace;font-size:10px;color:#cbd5e1;opacity:0.9;';
                        trEl.textContent = it.trecho;
                        txtBox.appendChild(trEl);
                    }
                    row.appendChild(txtBox);
                    if (it.alvoTipo && typeof ide.navegarParaApontamentoParser === 'function') {
                        const btnIr = document.createElement('button');
                        btnIr.type = 'button';
                        btnIr.textContent = '➜ Ir ao item';
                        btnIr.style.cssText = `padding:3px 8px;border-radius:4px;border:1px solid ${ehErr ? '#f87171' : '#fbbf24'};background:${ehErr ? '#991b1b' : '#92400e'};color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;`;
                        btnIr.addEventListener('click', () => {
                            fecharDiag();
                            ide.navegarParaApontamentoParser(it);
                        });
                        row.appendChild(btnIr);
                    }
                    card.appendChild(row);
                });
            }
            if (res.disassemblyIr) {
                const detIr = document.createElement('details');
                detIr.style.cssText = 'margin-top:6px;border:1px solid #334155;border-radius:6px;padding:6px 8px;background:#020617;';
                const sumIr = document.createElement('summary');
                sumIr.style.cssText = 'cursor:pointer;font-size:11.5px;font-weight:700;color:#7dd3fc;';
                sumIr.textContent = '🧬 Inspecionar IR Tipada Nível 2 / AST Normalizada';
                const preIr = document.createElement('pre');
                preIr.style.cssText = 'margin:6px 0 0;max-height:240px;overflow:auto;font-family:Consolas,monospace;font-size:10.5px;color:#cbd5e1;white-space:pre;';
                preIr.textContent = res.disassemblyIr;
                detIr.append(sumIr, preIr);
                card.appendChild(detIr);
            }
            ov.appendChild(card);
            ov.addEventListener('click', (e) => { if (e.target === ov) fecharDiag(); });
            (document.documentElement || document.body).appendChild(ov);
        }

        abrirModalEspecificacaoFormalJg() {
            const ide = this.ide;
            if (typeof document === 'undefined') return;
            const ant = document.getElementById('jusgov-studio-modal-spec-jg'); if (ant) ant.remove();

            /* ADR-229: Catálogo Canônico Vivo Marca v2.5 (100% do básico + máscaras obrigatórias + explorador de objetos/pais/filhos) */
            const StdMod = (typeof window !== 'undefined' && window.JusGovMarcaStdlibCryptoAmbiente) || null;
            const IntMod = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            const catLive = (StdMod && typeof StdMod.obterCatalogoAjudaLinguagem === 'function') ? StdMod.obterCatalogoAjudaLinguagem() : [];
            const mapaCats = new Map();
            catLive.forEach((it) => {
                if (!it) return;
                const catNm = it.categoria || 'Geral';
                if (!mapaCats.has(catNm)) mapaCats.set(catNm, { id: catNm, titulo: catNm, itens: [] });
                mapaCats.get(catNm).itens.push(it);
            });
            const secoesCatalogo = Array.from(mapaCats.values());
            const ctxAtSpec = (typeof ide.obterContextoAtual === 'function') ? ide.obterContextoAtual() : (ide.contextoAbertoId ? ide.obterContexto(ide.contextoAbertoId) : null);

            const montarTextoPlano = (catFiltro = 'TODAS', termoBusca = '') => {
                const q = String(termoBusca || '').trim().toLowerCase();
                const linhas = ['# Referência da Linguagem Marca', ''];
                secoesCatalogo.forEach((sec) => {
                    if (catFiltro !== 'TODAS' && sec.id !== catFiltro) return;
                    const filtrados = sec.itens.filter((it) => !q || `${it.rotulo} ${it.assinatura} ${it.mascara} ${it.resumo} ${it.detalhe} ${it.exemplo}`.toLowerCase().includes(q));
                    if (filtrados.length === 0) return;
                    linhas.push(`## ${sec.titulo}`);
                    filtrados.forEach((it) => {
                        linhas.push(`- \`${it.assinatura}\` [retorno: ${it.retorno || 'any'}]`);
                        if (it.mascara) linhas.push(`  Máscara: \`${String(it.mascara).replace(/\n/g, ' \\n ')}\``);
                        linhas.push(`  ${it.resumo} ${it.detalhe || ''}`);
                        if (it.exemplo) linhas.push(`  Exemplo: \`${String(it.exemplo).replace(/\n/g, ' | ')}\``);
                    });
                    linhas.push('');
                });
                return linhas.join('\n');
            };

            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-spec-jg'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '980px', maxHeight: '92vh', display: 'flex', flexDirection: 'column', gap: '8px', background: '#0f172a', border: '1px solid #8b5cf6', borderRadius: '10px', padding: '14px', color: '#f8fafc', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#e9d5ff', fontSize: '13.5px' }, `📘 Referência da Linguagem Marca (${catLive.length} itens)`));
            const btns = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });

            let catAtiva = 'TODAS';
            const barraFiltro = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const inpBusca = document.createElement('input');
            inpBusca.type = 'search';
            inpBusca.placeholder = 'Filtrar comando, operador ou função (ex.: IF, MATCH, web.smartClick)...';
            inpBusca.style.cssText = 'flex: 1; min-width: 220px; padding: 5px 9px; border-radius: 6px; border: 1px solid #334155; background: #020617; color: #f8fafc; font-size: 11.5px;';

            /* ADR-229: Seletor de Explorador Hierárquico (Objetos, Pais & Filhos) integrado ao Guia Marca */
            const selExpObj = dom('select', { padding: '5px 8px', borderRadius: '6px', border: '1px solid #0284c7', background: '#082f49', color: '#e0f2fe', fontSize: '11px', fontFamily: 'Consolas, monospace', maxWidth: '240px' });
            const op0Exp = document.createElement('option'); op0Exp.value = ''; op0Exp.textContent = '🔍 Inspecionar Objeto (Pais/Filhos)...'; selExpObj.appendChild(op0Exp);
            const alvosExp = ['obj', 'reflect', 'text', 'math', 'type', 'logic', 'list', 'flow', 'web', 'dom', 'ui', 'tab', 'window', 'date', 'calendar', 'db', 'prefs', 'file', 'dialog', 'trigger', 'crypto', 'mask', 'regex', '@_Objeto', '#_Janela', '##_Tabela', '@@_Dialogo'];
            if (ctxAtSpec) {
                Object.keys(ctxAtSpec.repositorioObjetos || ctxAtSpec.objetos || {}).forEach((o) => alvosExp.push('@_' + o));
                (Array.isArray(ctxAtSpec.subtelas) ? ctxAtSpec.subtelas : []).forEach((s) => { if (s && s.id) alvosExp.push('#_' + s.id); });
                Object.keys(ctxAtSpec.telasDialogo || {}).forEach((d) => alvosExp.push('@@_' + d));
            }
            Array.from(new Set(alvosExp)).forEach((alv) => { const op = document.createElement('option'); op.value = alv; op.textContent = alv; selExpObj.appendChild(op); });
            barraFiltro.append(inpBusca, selExpObj);

            const faixaCats = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            const listaVisual = dom('div', { flex: '1', minHeight: '360px', maxHeight: '56vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', padding: '8px', background: '#020617', border: '1px solid #334155', borderRadius: '6px' });

            const renderizarCatalogo = () => {
                listaVisual.textContent = '';
                const alvoSelExp = String(selExpObj.value || '').trim();
                if (alvoSelExp && IntMod && typeof IntMod.listarMembrosHierarquicos === 'function') {
                    const resH = IntMod.listarMembrosHierarquicos(alvoSelExp, ctxAtSpec, '');
                    listaVisual.appendChild(dom('div', { fontSize: '12px', fontWeight: '800', color: '#38bdf8', borderBottom: '1px solid #1e293b', paddingBottom: '4px' }, `🔍 Hierarquia de "${alvoSelExp}" (${(resH.itens || []).length} membro(s): Próprio, Pais & Filhos)`));
                    const porGrp = new Map();
                    (resH.itens || []).forEach((m) => { if (!porGrp.has(m.grupoRotulo)) porGrp.set(m.grupoRotulo, []); porGrp.get(m.grupoRotulo).push(m); });
                    porGrp.forEach((arrM, grpNm) => {
                        const blH = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
                        blH.appendChild(dom('div', { fontSize: '11px', fontWeight: '700', color: '#fde68a', marginTop: '4px' }, grpNm));
                        arrM.forEach((m) => {
                            const row = dom('div', { padding: '5px 7px', borderRadius: '5px', background: '#0f172a', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '2px' });
                            const hdr = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                            const bCopM = dom('button', { padding: '1px 5px', borderRadius: '4px', border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', fontSize: '10px', cursor: 'pointer' }, '📋');
                            bCopM.type = 'button'; bCopM.title = 'Copiar assinatura e máscara';
                            bCopM.addEventListener('click', () => this._copiarTextoComFeedback(`${m.assinatura}\nMáscara: ${m.mascara || ''}`, bCopM, '📋'));
                            const dirM = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
                            dirM.append(dom('span', { fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: '#1e293b', color: '#34d399', fontFamily: 'Consolas, monospace' }, `retorno: ${m.retorno}`), bCopM);
                            hdr.append(
                                dom('code', { color: '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '11px', fontWeight: '700' }, `${m.tipoMembro.toUpperCase()}: ${m.assinatura}`),
                                dirM
                            );
                            row.append(
                                hdr,
                                dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#a5f3fc' }, 'Máscara: ' + m.mascara),
                                dom('div', { fontSize: '11px', color: '#cbd5e1' }, m.resumo)
                            );
                            blH.appendChild(row);
                        });
                        listaVisual.appendChild(blH);
                    });
                    return;
                }
                const q = String(inpBusca.value || '').trim().toLowerCase();
                let totalEncontrados = 0;
                secoesCatalogo.forEach((sec) => {
                    if (catAtiva !== 'TODAS' && sec.id !== catAtiva) return;
                    const itens = sec.itens.filter((it) => !q || `${it.rotulo} ${it.assinatura} ${it.mascara} ${it.resumo} ${it.detalhe} ${it.exemplo}`.toLowerCase().includes(q));
                    if (itens.length === 0) return;
                    totalEncontrados += itens.length;
                    const bl = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
                    bl.appendChild(dom('div', { fontSize: '11.5px', fontWeight: '800', color: '#c4b5fd', borderBottom: '1px solid #1e293b', paddingBottom: '2px' }, `${sec.titulo} (${itens.length})`));
                    itens.forEach((it) => {
                        const row = dom('div', { padding: '6px 8px', borderRadius: '5px', background: '#0f172a', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '3px' });
                        const hdr = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                        const bCopIt = dom('button', { padding: '1px 5px', borderRadius: '4px', border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', fontSize: '10px', cursor: 'pointer' }, '📋');
                        bCopIt.type = 'button'; bCopIt.title = 'Copiar assinatura, máscara e exemplo';
                        bCopIt.addEventListener('click', () => {
                            const txtIt = [it.assinatura, it.mascara ? `Máscara: ${it.mascara}` : '', it.exemplo ? `Exemplo:\n${it.exemplo}` : ''].filter(Boolean).join('\n');
                            this._copiarTextoComFeedback(txtIt, bCopIt, '📋');
                        });
                        const dirIt = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
                        dirIt.append(dom('span', { fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: '#1e293b', color: '#fde68a', fontFamily: 'Consolas, monospace' }, `${it.tipoMembro || 'item'} · ${it.retorno || 'any'}`), bCopIt);
                        hdr.append(
                            dom('code', { color: '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '11px', fontWeight: '700' }, it.assinatura),
                            dirIt
                        );
                        row.append(hdr, dom('div', { fontSize: '11px', color: '#e2e8f0', lineHeight: '1.35' }, `${it.resumo} ${it.detalhe || ''}`));
                        if (it.mascara) row.append(dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#38bdf8', background: '#020617', padding: '3px 6px', borderRadius: '4px', whiteSpace: 'pre-wrap' }, 'Máscara: ' + it.mascara));
                        if (it.exemplo) row.append(dom('pre', { margin: '0', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#bbf7d0', background: '#020617', padding: '4px 6px', borderRadius: '4px', whiteSpace: 'pre-wrap' }, it.exemplo));
                        bl.appendChild(row);
                    });
                    listaVisual.appendChild(bl);
                });
                if (totalEncontrados === 0) {
                    listaVisual.appendChild(dom('div', { color: '#94a3b8', fontSize: '11.5px', fontStyle: 'italic', padding: '10px' }, 'Nenhum item encontrado para este filtro.'));
                }
            };
            selExpObj.addEventListener('change', renderizarCatalogo);

                        const botoesCat = [];
            [{ id: 'TODAS', titulo: 'Tudo' }].concat(secoesCatalogo).forEach((sc) => {
                const bc = dom('button', { padding: '3px 7px', borderRadius: '5px', border: '1px solid #334155', background: sc.id === 'TODAS' ? '#4c1d95' : '#0f172a', color: '#e2e8f0', fontSize: '10.5px', cursor: 'pointer' }, sc.titulo);
                bc.type = 'button';
                bc.addEventListener('click', () => {
                    catAtiva = sc.id;
                    botoesCat.forEach((x) => { x.el.style.background = (x.id === catAtiva) ? '#4c1d95' : '#0f172a'; });
                    renderizarCatalogo();
                });
                botoesCat.push({ id: sc.id, el: bc });
                faixaCats.appendChild(bc);
            });
            inpBusca.addEventListener('input', renderizarCatalogo);
            renderizarCatalogo();

            const baixarSpec = async (arqNome, rotulo) => {
                try {
                    const urlExt = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                        ? chrome.runtime.getURL('src/mod-automate/specs/' + arqNome)
                        : ('../mod-automate/specs/' + arqNome);
                    const r = await fetch(urlExt);
                    const conteudo = (r && r.ok) ? await r.text() : montarTextoPlano('TODAS', '');
                    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
                    const urlB = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = urlB; a.download = arqNome;
                    (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
                    setTimeout(() => URL.revokeObjectURL(urlB), 1000);
                    ide.avisoTexto = 'Download iniciado: ' + rotulo; ide.avisoTipo = 'ok'; ide.renderizar();
                } catch (_) {
                    ide.avisoTexto = 'Falha ao baixar ' + rotulo; ide.avisoTipo = 'erro'; ide.renderizar();
                }
            };
            btns.appendChild(ide._btnIde('⬇ Linguagem Marca', '#0f766e', '#ffffff', () => baixarSpec('17_ESPECIFICACAO_LINGUAGEM_MARCA.md', 'Linguagem Marca')));
            btns.appendChild(ide._btnIde('⬇ Formato .md', '#0369a1', '#ffffff', () => baixarSpec('18_ESPECIFICACAO_FORMATO_MD_MARCA.md', 'Formato .md')));
            btns.appendChild(ide._btnIde('⬇ Formato .json', '#1d4ed8', '#ffffff', () => baixarSpec('19_ESPECIFICACAO_FORMATO_JSON_MARCA.md', 'Formato .json')));
            btns.appendChild(ide._btnIde('⬇ Funções Pipe', '#0e7490', '#ffffff', () => baixarSpec('21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md', 'Funções Pipe')));

            const gerSpec = (typeof window !== 'undefined' && typeof window.JusGovGeradorSpecIa === 'function') ? new window.JusGovGeradorSpecIa() : null;
            let modoDefSpec = 'completo';
            const obterDefSpec = (m) => gerSpec
                ? gerSpec.exportarDefinicaoLinguagemIa({ modo: m })
                : 'DEFINICAO OFICIAL DA LINGUAGEM MARCA v2.5 (ROOT-00/27/29/39/40): Sintaxe en_US MAIUSCULO, BEGIN...END, EXPR, operadores positivos/negados (!~= !~/ !$= !^= !*=), metodos .has/.notHas, web.hasClass, LOCAL/GLOBAL/SHARED, ## Sub-Automacoes e - externa: true.';
            const obterGuiaCompletoIa = () => (gerSpec && typeof gerSpec.exportarGuiaCompletoMarkdownIa === 'function')
                ? gerSpec.exportarGuiaCompletoMarkdownIa(ctxAtSpec, { modo: modoDefSpec, incluirCatalogo: true, incluirTemplateMd: true })
                : (montarTextoPlano('TODAS', '') + '\n\n' + obterDefSpec(modoDefSpec));

            const wrapRegrasMarca = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px', background: '#020617', border: '1px solid #334155', borderRadius: '6px', padding: '6px 8px' });
            const topoRegras = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            topoRegras.appendChild(dom('span', { fontSize: '11px', fontWeight: '700', color: '#e9d5ff' }, '📐 Definição Canônica para IA'));
            const boxRegrasMarca = dom('pre', { margin: '0', maxHeight: '165px', overflowY: 'auto', padding: '6px 8px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '4px', color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10.5px', lineHeight: '1.38', whiteSpace: 'pre-wrap' }, obterDefSpec(modoDefSpec));
            const acoesRegras = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
            const btnModComp = dom('button', { padding: '2px 6px', borderRadius: '4px', border: '1px solid #6d28d9', background: '#4c1d95', color: '#f5f3ff', fontSize: '10px', cursor: 'pointer' }, '📚 Completa');
            const btnModEnx = dom('button', { padding: '2px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#0f172a', color: '#cbd5e1', fontSize: '10px', cursor: 'pointer' }, '⚡ Compacta');
            const atualizarModoDef = (nv) => {
                modoDefSpec = nv;
                btnModComp.style.background = nv === 'completo' ? '#4c1d95' : '#0f172a';
                btnModEnx.style.background = nv === 'compacto' ? '#4c1d95' : '#0f172a';
                boxRegrasMarca.textContent = obterDefSpec(nv);
            };
            btnModComp.type = 'button'; btnModComp.addEventListener('click', () => atualizarModoDef('completo'));
            btnModEnx.type = 'button'; btnModEnx.addEventListener('click', () => atualizarModoDef('compacto'));
            const btnCopDef = dom('button', { padding: '2px 6px', borderRadius: '4px', border: '1px solid #0284c7', background: '#082f49', color: '#e0f2fe', fontSize: '10px', cursor: 'pointer' }, '📋 Copiar Definição');
            btnCopDef.type = 'button'; btnCopDef.addEventListener('click', () => this._copiarTextoComFeedback(boxRegrasMarca.textContent || '', btnCopDef, '📋 Copiar Definição'));
            acoesRegras.append(btnModComp, btnModEnx, btnCopDef);
            topoRegras.appendChild(acoesRegras);
            wrapRegrasMarca.append(topoRegras, boxRegrasMarca);

            const onEscSpec = (evEsc) => { if (evEsc && evEsc.key === 'Escape') { evEsc.preventDefault(); fecharSpec(); } };
            const fecharSpec = () => { document.removeEventListener('keydown', onEscSpec, true); ov.remove(); if (this._fechadoresAtivos.get('spec') === fecharSpec) this._fechadoresAtivos.delete('spec'); };
            this._registrarFechadorModal('spec', fecharSpec);
            document.addEventListener('keydown', onEscSpec, true);
            btns.appendChild(ide._btnIde('📥 Compilar .md colado', '#059669', '#ffffff', () => {
                const ctxAt = (typeof ide.obterContextoAtual === 'function') ? ide.obterContextoAtual() : (ide.contextoAbertoId ? ide.obterContexto(ide.contextoAbertoId) : null);
                fecharSpec();
                if (ctxAt) ide.abrirModalPromptIaExterna(ctxAt, null);
                else { ide.avisoTexto = 'Abra ou selecione um contexto para compilar o .md colado.'; ide.avisoTipo = 'alerta'; ide.renderizar(); }
            }));
            btns.appendChild(ide._btnIde('📋 Copiar Filtro', '#475569', '#f8fafc', async () => {
                const alvoF = String(selExpObj.value || '').trim();
                let txtFiltro = '';
                if (alvoF && IntMod && typeof IntMod.listarMembrosHierarquicos === 'function') {
                    const rF = IntMod.listarMembrosHierarquicos(alvoF, ctxAtSpec, '');
                    txtFiltro = `# Hierarquia de ${alvoF}\n\n` + (rF.itens || []).map((m) => `- \`${m.assinatura}\` [retorno: ${m.retorno}] - ${m.resumo}\n  Máscara: \`${m.mascara}\``).join('\n');
                } else {
                    txtFiltro = montarTextoPlano(catAtiva, inpBusca.value || '');
                }
                await this._copiarTexto(txtFiltro);
                ide.avisoTexto = 'Filtro atual copiado!'; ide.avisoTipo = 'ok'; ide.renderizar();
            }));
            btns.appendChild(ide._btnIde('📋 Copiar Definição p/ IA', '#6d28d9', '#ffffff', async () => {
                await this._copiarTexto(obterGuiaCompletoIa());
                ide.avisoTexto = 'Definição completa + Catálogo copiados para IA!'; ide.avisoTipo = 'ok'; ide.renderizar();
            }));
            btns.appendChild(ide._btnIde('⬇ Guia IA (.md)', '#7c3aed', '#ffffff', () => {
                this._baixarMarkdown('Guia-Linguagem-Marca-IA.md', obterGuiaCompletoIa());
                ide.avisoTexto = 'Download iniciado: Guia completo para IA'; ide.avisoTipo = 'ok'; ide.renderizar();
            }));
            const btnXSpec = document.createElement('button');
            btnXSpec.type = 'button';
            btnXSpec.textContent = '×';
            btnXSpec.title = 'Fechar (Esc)';
            btnXSpec.setAttribute('aria-label', 'Fechar');
            btnXSpec.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
            btnXSpec.addEventListener('click', fecharSpec);
            btns.appendChild(btnXSpec);
            topo.appendChild(btns);
            card.append(topo, barraFiltro, faixaCats, listaVisual, wrapRegrasMarca);
            ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) fecharSpec(); });
            (document.documentElement || document.body).appendChild(ov);
        }

        async _copiarTexto(texto) {
            const val = String(texto || '');
            try {
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.copiarTextoNativo === 'function') {
                    await JusGovBaseModulo.copiarTextoNativo(val);
                    return true;
                }
                if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(val);
                    return true;
                }
            } catch (_) { }
            return false;
        }

        async _copiarTextoComFeedback(texto, btn, rotuloOriginal) {
            await this._copiarTexto(texto);
            if (!btn) return;
            btn.textContent = '✓';
            setTimeout(() => { try { btn.textContent = rotuloOriginal || '📋'; } catch (_) { } }, 1200);
        }

        _baixarMarkdown(nomeArquivo, conteudo) {
            try {
                const blob = new Blob([String(conteudo || '')], { type: 'text/markdown;charset=utf-8' });
                const urlB = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = urlB; a.download = String(nomeArquivo || 'guia-marca.md');
                (document.documentElement || document.body).appendChild(a);
                a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(urlB), 1000);
            } catch (_) { }
        }

        abrirModalPromptIaExterna(ctx, cmdOpcional) {
            const ide = this.ide;
            if (typeof document === 'undefined' || !ctx) return;
            const ant = document.getElementById('jusgov-studio-modal-ia'); if (ant) ant.remove();
            const parserMd = ide._obterParserMd();
            const pacV = (typeof ide._obterPacoteVariaveisContexto === 'function') ? ide._obterPacoteVariaveisContexto(ctx) : { escalares: {} };
            const pacoteCtx = {
                variaveisGlobaisPreDefinidas: ide.obterTodasGlobaisPreDefinidas(),
                variaveisPadrao: (pacV && pacV.escalares) || (ctx.estadoInicial && ctx.estadoInicial.variaveis) || {},
                contextos: [Object.assign({}, clonar(ctx), {
                    repositorioObjetos: ide.obterObjetosContexto(ctx),
                    comandosInternos: cmdOpcional ? [clonar(cmdOpcional)] : ide.obterComandosContexto(ctx)
                })]
            };
            const mdAtual = parserMd ? parserMd.serializarDadosParaMarkdown(pacoteCtx) : '';

            /* Parte 3.1 + ROOT-40: Delega geração do prompt ao GeradorSpecIa canônico quando disponível */
            const GerCls = (typeof window !== 'undefined' && typeof window.JusGovGeradorSpecIa === 'function') ? window.JusGovGeradorSpecIa : null;
            const cabBase = GerCls
                ? new GerCls().gerarPromptIa(ctx, { objetivo: cmdOpcional ? `Refatorar ou expandir a rotina ${cmdOpcional.id}() no contexto ${ctx.id}` : `Criar ou refatorar automação no contexto ${ctx.id}` })
                : [
                    'Você é especialista na linguagem Marca v2.5 (.md) da plataforma JusGovBR (Chrome MV3, Chromium 159+, Motor Único AST).',
                    'REGRAS OBRIGATÓRIAS (ADR-218..ADR-232 / ROOT-00 / ROOT-27 / ROOT-29 / ROOT-39 / ROOT-40):',
                    '1. Sintaxe Marca v2.5: instruções 100% em inglês MAIÚSCULO, EXPR em atribuições, blocos múltiplos com BEGIN...END (omitir em instrução única), FOR estilo C++, multi-parâmetros automáticos, expressões ${ expr }, zero {}, zero ; final e zero await. Pacotes .md são independentes (0.md, 1.md...) com tabela ## Sub-Automacoes (13 colunas) para Layers, partida/escopo/ciclo/concorrência e seleção individual de janelas/comandos/eventos.',
                    '2. Comentários: // texto (início ou inline - padrão IA externa), # texto (início) ou REM texto (início); espaço obrigatório após // e #; sigilos #_ / ##_ protegidos; OFF desativa linha/bloco.',
                    '3. Forma de objeto obrigatória (ROOT-40) + Introspecção: text.*, math.*, type.*, logic.*, list.*, obj.attrs/methods/members/parents/children/inspect (alias reflect.*), web.*, ui.*, dom.*, tab.*, date.*. Apenas Marca em ```marca (CSS em ```css); zero eval/new Function/URL remota.',
                    '4. Sigilos canônicos sem chaves: $_Contexto, $__Local, &_Constante, $$_Global, @_Objeto, #_Janela, %_Evento, @@_Dialogo, ##_Tabela, rotina().'
                ].join('\n');

            const cabGuia = [
                cabBase,
                '',
                'IMPORTAÇÃO INTELIGENTE: Por padrão o Studio faz MERGE PARCIAL (retorne apenas os trechos alterados em Marca ou um bloco diff -/+).',
                '',
                '--- CÓDIGO .MD ATUAL (' + (cmdOpcional ? ('Rotina: ' + cmdOpcional.id) : ('Contexto: ' + ctx.id)) + ') ---',
                mdAtual,
                '',
                '--- MEU PEDIDO PARA A IA ---',
                '[Descreva aqui o que deseja criar ou alterar]'
            ].join('\n');

            const ov = dom('div', { position: 'fixed', inset: '0', zIndex: '2147483646', background: 'rgba(2, 6, 23, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' });
            ov.id = 'jusgov-studio-modal-ia'; ov.setAttribute('data-jusgov-ignore', 'true');
            const card = dom('div', { width: '100%', maxWidth: '880px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '8px', background: '#0f172a', border: '1px solid #8b5cf6', borderRadius: '10px', padding: '14px', color: '#f8fafc', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#e9d5ff', fontSize: '13.5px' }, '🤖 Modelo Completo da Linguagem Marca (.md) p/ IA Externa'));
            const onEscIa = (evEsc) => { if (evEsc && evEsc.key === 'Escape') { evEsc.preventDefault(); fecharIa(); } };
            const fecharIa = () => { document.removeEventListener('keydown', onEscIa, true); ov.remove(); if (this._fechadoresAtivos.get('ia') === fecharIa) this._fechadoresAtivos.delete('ia'); };
            this._registrarFechadorModal('ia', fecharIa);
            document.addEventListener('keydown', onEscIa, true);
            const btns = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const txt = dom('textarea', { width: '100%', minHeight: '360px', flex: '1', padding: '10px', background: '#020617', color: '#fde68a', border: '1px solid #334155', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '11.5px', lineHeight: '1.4', boxSizing: 'border-box' });
            txt.value = cabGuia;

            /* Fix pré-existente: declara sobrescreverTudoIa e btnModoMerge */
            let sobrescreverTudoIa = false;
            const btnModoMerge = ide._btnIde('🔀 Merge Parcial', '#1e3a8a', '#bfdbfe', () => {
                sobrescreverTudoIa = !sobrescreverTudoIa;
                btnModoMerge.textContent = sobrescreverTudoIa ? '⚠ Sobrescrever Tudo' : '🔀 Merge Parcial';
                btnModoMerge.style.background = sobrescreverTudoIa ? '#7f1d1d' : '#1e3a8a';
                btnModoMerge.style.color = sobrescreverTudoIa ? '#fecaca' : '#bfdbfe';
            });
            btnModoMerge.title = 'Alternar entre mesclar apenas os trechos colados (padrão) ou sobrescrever todo o contexto';
            btns.appendChild(btnModoMerge);

            btns.appendChild(ide._btnIde('📋 Copiar p/ IA', '#6d28d9', '#ffffff', async () => {
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.copiarTextoNativo === 'function') {
                    await JusGovBaseModulo.copiarTextoNativo(txt.value);
                } else {
                    try { await navigator.clipboard.writeText(txt.value); } catch (_) { }
                }
                ide.avisoTexto = 'Prompt e código .md copiados!';
                ide.avisoTipo = 'ok';
                ide.renderizar();
            }));

            btns.appendChild(ide._btnIde('📥 Compilar / Aplicar', '#059669', '#ffffff', async () => {
                if (!parserMd) return;
                let bruto = txt.value.trim();
                const DiffCls = (typeof window !== 'undefined' && window.JusGovMarcaDiffPatcher) || null;
                const ehDiff = Boolean(DiffCls && DiffCls.ehFormatoDiff(bruto));
                const PmdCls = (typeof window !== 'undefined' && window.JusGovAutomateParserMd) || null;
                const normObj = (cod) => (PmdCls && typeof PmdCls.normalizarChamadasParaFormaObjeto === 'function') ? PmdCls.normalizarChamadasParaFormaObjeto(cod) : cod;
                const cerca = String.fromCharCode(96, 96, 96);
                let notaOp = '';

                if (cmdOpcional && !/^#\s*(?:Contexto|Classe):/im.test(bruto) && !/^##\s+(?:Metodo|Rotina)/im.test(bruto)) {
                    let codigoAlvo = bruto;
                    if (ehDiff && DiffCls) {
                        const codigoAtualRot = (typeof cmdOpcional.codigoFonteMarca === 'string' && cmdOpcional.codigoFonteMarca.trim())
                            ? cmdOpcional.codigoFonteMarca
                            : parserMd.serializarPassosParaMarca(cmdOpcional.passos || [], 0, cmdOpcional).join('\n');
                        const resD = DiffCls.aplicarDiff(codigoAtualRot, bruto);
                        if (!resD.aplicado) {
                            ide.avisoTexto = '⚠ Diff não localizou trechos correspondentes na rotina "' + cmdOpcional.id + '".';
                            ide.avisoTipo = 'erro'; ide.renderizar(); return;
                        }
                        codigoAlvo = resD.textoResultante;
                        notaOp = ' (' + resD.relatorio + ')';
                    }
                    const rxF = new RegExp('^' + cerca + '([a-z0-9+#_-]+)?\\s*\\r?\\n([\\s\\S]*?)' + cerca + '\\s*$', 'i');
                    const mFence = codigoAlvo.match(rxF);
                    const langDetect = (mFence && mFence[1]) || 'marca';
                    const limpoCod = mFence ? mFence[2] : codigoAlvo.replace(new RegExp('^' + cerca + '[a-z0-9+#_-]*\\s*', 'i'), '').replace(new RegExp(cerca + '\\s*$'), '');
                    const ehAppendIa = Boolean((!sobrescreverTudoIa && !ehDiff && Array.isArray(cmdOpcional.passos) && /^\s*\/\/\s*APPEND\b/i.test(limpoCod)));
                    const resCompIa = typeof parserMd.compilarCodigoMarcaComAst === 'function'
                        ? parserMd.compilarCodigoMarcaComAst(limpoCod, langDetect, { arquivo: (cmdOpcional.id || 'rotina') + '.marca' })
                        : { passos: parserMd.compilarBlocoJgParaPassos(normObj(limpoCod).split(/\r?\n/), langDetect), ast: null, codigoFonteMarca: normObj(limpoCod) };
                    const novosPassos = resCompIa.passos || [];
                    ide.empilharUndoComando(!ehAppendIa);
                    cmdOpcional.passos = ehAppendIa ? cmdOpcional.passos.concat(novosPassos) : novosPassos;
                    if (!ehAppendIa) { cmdOpcional.codigoFonteMarca = resCompIa.codigoFonteMarca || normObj(limpoCod); cmdOpcional.ast = resCompIa.ast || null; }
                    else { cmdOpcional.codigoFonteMarca = ''; cmdOpcional.ast = null; }
                    ide.marcarComandoSujo(); fecharIa();
                    ide.avisoTexto = 'Código compilado em "' + cmdOpcional.id + '"' + notaOp + '! Clique em Salvar (Ctrl+S).';
                    ide.avisoTipo = 'ok'; ide.renderizar(); return;
                }

                if (ehDiff && DiffCls) {
                    const resDMd = DiffCls.aplicarDiff(mdAtual, bruto);
                    if (!resDMd.aplicado) {
                        ide.avisoTexto = '⚠ Diff não casou no documento .md do contexto "' + ctx.id + '".';
                        ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    bruto = resDMd.textoResultante;
                    notaOp = ' (' + resDMd.relatorio + ')';
                } else if (!/^#\s*(?:Contexto|Classe):/im.test(bruto)) {
                    if (/^##\s+/m.test(bruto)) {
                        bruto = `# Contexto: ${ctx.id} - ${ctx.nome || ctx.id}\n\n` + bruto;
                    } else {
                        bruto = `# Contexto: ${ctx.id} - ${ctx.nome || ctx.id}\n\n## Metodo Primario: Cmd_IA_${Date.now().toString(36).slice(-4)} - Rotina IA\n- gatilho: manual\n\n${cerca}marca\n${normObj(bruto)}\n${cerca}\n`;
                    }
                }

                const resValComp = ide.executarValidacaoSintaxeStudio(bruto, 'compilar');
                const errosValIa = (resValComp && Array.isArray(resValComp.erros)) ? resValComp.erros : [];
                let compilado = null;
                try {
                    compilado = parserMd.compilarMarkdownParaDados(bruto);
                } catch (errCompIa) {
                    ide.avisoTexto = '⛔ Falha ao compilar Markdown da IA: ' + String((errCompIa && errCompIa.message) || errCompIa);
                    ide.avisoTipo = 'erro';
                    ide.renderizar();
                    return;
                }
                if (compilado && Array.isArray(compilado.contextos) && compilado.contextos.length > 0) {
                    const cNovo = compilado.contextos[0];
                    const modoAnexarFinal = !sobrescreverTudoIa;
                    if (typeof ide._mesclarGlobaisImportadas === 'function') ide._mesclarGlobaisImportadas(compilado.variaveisGlobaisPreDefinidas || [], [cNovo]);
                    ide._aplicarContextoImportado(cNovo, ctx.id, ctx.nome, ctx.urlsBase, modoAnexarFinal, false);
                    ide.cacheRascunhosCmd = {}; ide.cacheRascunhosObj = {};
                    fecharIa();
                    const msgBaseIa = (modoAnexarFinal ? 'Trechos mesclados' : 'Contexto sobrescrito integralmente') + ' em "' + ctx.id + '"' + notaOp;
                    if (errosValIa.length > 0) {
                        await ide.persistirTudo(msgBaseIa + ' (⚠ com ' + errosValIa.length + ' erro(s): ' + errosValIa.slice(0, 3).map((e) => `L${e.linha}: ${e.mensagem}`).join(' | ') + ')');
                        ide.avisoTipo = 'erro';
                        ide.renderizar();
                    } else {
                        await ide.persistirTudo(msgBaseIa + '!');
                    }
                } else {
                    ide.avisoTexto = errosValIa.length > 0
                        ? ('⛔ Erros impediram a compilação: ' + errosValIa.slice(0, 3).map((e) => `L${e.linha}: ${e.mensagem}`).join(' | '))
                        : '⚠ Nenhum contexto ou rotina reconhecível no texto colado.';
                    ide.avisoTipo = 'erro';
                    ide.renderizar();
                }
            }));

            const btnXIa = document.createElement('button');
            btnXIa.type = 'button';
            btnXIa.textContent = '×';
            btnXIa.title = 'Fechar (Esc)';
            btnXIa.setAttribute('aria-label', 'Fechar');
            btnXIa.style.cssText = 'width:22px;height:22px;min-width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:4px;color:#94a3b8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;';
            btnXIa.addEventListener('click', fecharIa);
            btns.appendChild(btnXIa);
            topo.appendChild(btns); card.appendChild(topo);
            const barOpIa = dom('div', { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', padding: '5px 8px', background: '#0b1120', border: '1px solid #334155', borderRadius: '6px', fontSize: '11px', color: '#e2e8f0' });
            const selModoIa = dom('select', { padding: '2px 6px', borderRadius: '4px', border: '1px solid #6d28d9', background: '#020617', color: '#e9d5ff', fontSize: '11px' });
            const oComp = document.createElement('option'); oComp.value = 'completo'; oComp.textContent = '📚 Definição Completa (Máximo Detalhe)';
            const oEnx = document.createElement('option'); oEnx.value = 'compacto'; oEnx.textContent = '⚡ Definição Compacta (Enxuta)';
            selModoIa.append(oComp, oEnx);
            const mkChkIa = (rot, checked) => {
                const lb = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' });
                const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = checked;
                lb.append(cb, document.createTextNode(rot));
                return { lb, cb };
            };
            const ckDef = mkChkIa('Definição da Linguagem', true);
            const ckCat = mkChkIa('Catálogo Completo', false);
            const ckMd = mkChkIa('Código .md Atual', true);
            const lblContIa = dom('span', { marginLeft: 'auto', fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#7dd3fc' }, '');
            const atualizarContIa = () => {
                const n = (txt.value || '').length;
                lblContIa.textContent = `${n} chars (~${Math.ceil(n / 4)} tokens)`;
            };
            const reconstruirPromptIa = () => {
                const marcador = '--- MEU PEDIDO PARA A IA ---';
                const atual = txt.value || '';
                const idxPed = atual.indexOf(marcador);
                const pedidoUser = idxPed >= 0 ? atual.slice(idxPed + marcador.length).trim() : '[Descreva aqui o que deseja criar ou alterar]';
                const partes = [];
                if (GerCls) {
                    partes.push(new GerCls().gerarPromptIa(ctx, {
                        objetivo: cmdOpcional ? `Refatorar ou expandir a rotina ${cmdOpcional.id}() no contexto ${ctx.id}` : `Criar ou refatorar automação no contexto ${ctx.id}`,
                        modo: selModoIa.value,
                        incluirDefinicao: ckDef.cb.checked,
                        incluirCatalogo: ckCat.cb.checked
                    }));
                } else {
                    partes.push(cabBase);
                }
                partes.push('', 'IMPORTAÇÃO INTELIGENTE: Por padrão o Studio faz MERGE PARCIAL (retorne apenas os trechos alterados em Marca ou um bloco diff -/+).');
                if (ckMd.cb.checked) {
                    partes.push('', '--- CÓDIGO .MD ATUAL (' + (cmdOpcional ? ('Rotina: ' + cmdOpcional.id) : ('Contexto: ' + ctx.id)) + ') ---', mdAtual);
                }
                partes.push('', marcador, pedidoUser || '[Descreva aqui o que deseja criar ou alterar]');
                txt.value = partes.join('\n');
                atualizarContIa();
            };
            selModoIa.addEventListener('change', reconstruirPromptIa);
            ckDef.cb.addEventListener('change', reconstruirPromptIa);
            ckCat.cb.addEventListener('change', reconstruirPromptIa);
            ckMd.cb.addEventListener('change', reconstruirPromptIa);
            txt.addEventListener('input', atualizarContIa);
            barOpIa.append(selModoIa, ckDef.lb, ckCat.lb, ckMd.lb, lblContIa);
            btns.insertBefore(ide._btnIde('⬇ Baixar Prompt', '#0369a1', '#ffffff', () => {
                this._baixarMarkdown(`Prompt-IA-Marca-${ctx.id}.md`, txt.value);
                ide.avisoTexto = 'Download do prompt iniciado!'; ide.avisoTipo = 'ok'; ide.renderizar();
            }), btnXIa);
            btns.insertBefore(ide._btnIde('📘 Guia Marca', '#4c1d95', '#e9d5ff', () => this.abrirModalEspecificacaoFormalJg()), btnXIa);
            atualizarContIa();
            card.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8' }, 'Configure o nível de detalhe, copie ou baixe o prompt para sua IA externa, ou cole a resposta aqui e clique em Compilar.'));
            card.append(barOpIa, txt); ov.appendChild(card); ov.addEventListener('click', (ev) => { if (ev.target === ov) fecharIa(); });
            (document.documentElement || document.body).appendChild(ov);
        }
    }

    return JusGovStudioModais;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_modais";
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
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/mod-automate/automate-studio-modais.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
