/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-arvore.js
- Hash: 7d4ec3c8a82c99c7fa1eab210d695dae
- Sign: d20dafad2168f1310fba67a8ea1c67dabe44890af27be6e2ffc16bdfeae688bb
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-arvore.js
 * - Classe Exportada: JusGovStudioArvore (window.JusGovStudioArvore)
 * - Métodos Públicos: renderizarArvoreLateral(ctx), destruir()
 * - Responsabilidade: Árvore hierárquica lateral modernizada do Studio (guias visuais de indentação,
 *   fixação 📌 em todas as raízes, ação Duplicar ⧉, expansão/recolhimento integral, #Contexto
 *   interativo em Telas (#) e menu contextual), 100% UTF-8 limpo, ENG-00.1, ROOT-22 e ROOT-38.
 * - Referências: ADR-022, ADR-028, ADR-031, ADR-034, ADR-037, ADR-108, ADR-211, ARQ-57.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) { define([], fabrica); }
    else if (typeof module === 'object' && module.exports) { module.exports = fabrica(); }
    else { raiz.JusGovStudioArvore = fabrica(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_STUDIO_ARVORE = Object.freeze({
        renderizarArvoreLateral: () => null,
        destruir: () => true
    });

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

    function clonar(v) {
        if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.clonarSeguro === 'function') return JusGovBaseModulo.clonarSeguro(v);
        return structuredClone(v);
    }

    class JusGovStudioArvore {
        static get NULL_OBJECT() { return NULL_STUDIO_ARVORE; }

        constructor(hostIde) { this.ide = hostIde; }

        destruir() {
            this.ide = null;
            return true;
        }

        _renderizarArvoreLateral(ctx) {
            const ide = this.ide;
            if (!ide) return null;
            if (!ide.nosExpandidos || typeof ide.nosExpandidos !== 'object') ide.nosExpandidos = {};
            if (!ide.modoArvoreStudio) ide.modoArvoreStudio = 'completo';
            const modoSimples = false;

            const usarAlturaManual = Number.isFinite(ide.alturaManualPx) && ide.alturaManualPx >= 360;
            const nav = dom('div', {
                background: '#0b1120', borderRight: '1px solid #1e293b', padding: '6px',
                overflowY: usarAlturaManual ? 'auto' : 'visible', maxHeight: usarAlturaManual ? '100%' : 'none',
                fontFamily: 'Consolas, "Cascadia Code", monospace', fontSize: '11.5px', userSelect: 'none',
                display: 'flex', flexDirection: 'column', gap: '1px'
            });

            const q = String(ide.buscaArvore || '').trim().toLowerCase();
            const subAutosArv = Array.isArray(ctx && ctx.subAutomacoes) ? ctx.subAutomacoes.filter((s) => s && s.id) : [];
            if (ide.modoVisaoArvore !== 'layer') ide.modoVisaoArvore = 'contexto';
            const emVisaoLayer = ide.modoVisaoArvore === 'layer' && subAutosArv.length > 0;
            let layerAtivoArv = null;
            if (emVisaoLayer) {
                const candId = ide.layerArvoreSelecionadoId || (ide.visaoAtual && ide.visaoAtual.tipo === 'layers' && ide.visaoAtual.itemId) || '';
                layerAtivoArv = subAutosArv.find((s) => s.id === candId) || subAutosArv.find((s) => s.ativo !== false) || subAutosArv[0];
                if (layerAtivoArv) ide.layerArvoreSelecionadoId = layerAtivoArv.id;
            }

            const cmdsTodosArv = ide.obterComandosContexto(ctx);
            const objsTodosArv = ide.obterObjetosContexto(ctx);
            const subtelasTodasArv = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const evsTodosArv = ide.obterEventosContexto(ctx);
            const pacoteVarsBruto = ide._obterPacoteVariaveisContexto(ctx);

            let cmds = cmdsTodosArv;
            let objs = objsTodosArv;
            let subtelas = subtelasTodasArv;
            let evsCtx = evsTodosArv;
            let pacoteVars = pacoteVarsBruto;
            let mostrarRaizCtxSubtela = true;

            /* Na Visao do Layer, filtra janelas, objetos (pela janela), vinculos DOM, eventos e comandos conforme o Layer enxerga */
            if (emVisaoLayer && layerAtivoArv) {
                const stListaL = Array.isArray(layerAtivoArv.subtelas) ? layerAtivoArv.subtelas : [];
                const todosStL = stListaL.includes('*');
                if (!todosStL) {
                    const stSetL = new Set(stListaL.map((x) => String(x).trim()).filter(Boolean));
                    mostrarRaizCtxSubtela = stSetL.has('__contexto__');
                    subtelas = subtelasTodasArv.filter((st) => st && stSetL.has(st.id));
                    const objsL = {};
                    Object.keys(objsTodosArv).forEach((oId) => {
                        const ob = objsTodosArv[oId];
                        if (!ob) return;
                        const sObj = String(ob.subtelaId || '').trim();
                        if (sObj ? stSetL.has(sObj) : mostrarRaizCtxSubtela) objsL[oId] = ob;
                    });
                    objs = objsL;
                }
                const evListaL = Array.isArray(layerAtivoArv.eventos) ? layerAtivoArv.eventos : [];
                if (evListaL.includes('*')) evsCtx = evsTodosArv;
                else if (evListaL.length === 0) evsCtx = [];
                else {
                    const evSetL = new Set(evListaL.map((x) => String(x).toLowerCase()));
                    evsCtx = evsTodosArv.filter((ev) => ev && ev.id && evSetL.has(String(ev.id).toLowerCase()));
                }
                const cmdListaL = Array.isArray(layerAtivoArv.comandos) ? layerAtivoArv.comandos : [];
                if (!cmdListaL.includes('*')) {
                    const permCmdL = new Set(cmdListaL.map((x) => String(x).toLowerCase()));
                    if (layerAtivoArv.main) permCmdL.add(String(layerAtivoArv.main).toLowerCase());
                    evsCtx.forEach((ev) => {
                        if (ev && Array.isArray(ev.comandos)) ev.comandos.forEach((cid) => { if (cid) permCmdL.add(String(cid).toLowerCase()); });
                    });
                    let cresceuL = true, guardaL = 0;
                    while (cresceuL && guardaL++ < 12) {
                        cresceuL = false;
                        cmdsTodosArv.forEach((cm) => {
                            if (!cm || !cm.id || !permCmdL.has(String(cm.id).toLowerCase())) return;
                            const srcL = String(cm.codigoFonteMarca || '');
                            cmdsTodosArv.forEach((cand) => {
                                if (!cand || !cand.id || permCmdL.has(String(cand.id).toLowerCase())) return;
                                if (srcL.includes(cand.id + '(')) { permCmdL.add(String(cand.id).toLowerCase()); cresceuL = true; }
                            });
                        });
                    }
                    cmds = cmdsTodosArv.filter((cm) => cm && cm.id && permCmdL.has(String(cm.id).toLowerCase()));
                }
                const vincsFiltradosL = (pacoteVarsBruto.vinculosDom || []).filter((b) => {
                    if (!b) return false;
                    const oRef = String(b.objeto || '').replace(/^@_?/, '').trim();
                    return !oRef || oRef === '__page__' || Object.prototype.hasOwnProperty.call(objs, oRef);
                });
                pacoteVars = Object.assign({}, pacoteVarsBruto, { vinculosDom: vincsFiltradosL });
            }

            const idsStSet = new Set(subtelas.map((s) => s && s.id).filter(Boolean));
            const idsMatrizes = Object.keys(pacoteVars.matrizes || {});

            const filtroCmd = (c) => !q || String(c.id || '').toLowerCase().includes(q) || String(c.nome || '').toLowerCase().includes(q) || String(c.nomePad || '').toLowerCase().includes(q);
            const filtroObj = (id) => !q || id.toLowerCase().includes(q) || String((objs[id] && (objs[id].descricao || objs[id].nomeOriginalPad)) || '').toLowerCase().includes(q);
            const cmdsFiltrados = cmds.filter(filtroCmd);
            const idsObjs = Object.keys(objs).sort().filter(filtroObj);

            const todasChavesExpansiveis = ['subtelas', 'objetos', 'variaveis', 'eventos', 'comandos', 'dialogos', 'sub_obj___ctx__', 'sub_cmd___ctx__', 'eng_erros', 'eng_camadas_linguagem', 'eng_modulos_sistema'];
            subtelas.forEach((s) => { if (s && s.id) todasChavesExpansiveis.push('sub_obj_' + s.id, 'sub_cmd_' + s.id); });

            const barraFiltro = dom('div', { display: q ? 'flex' : 'none', gap: '3px', marginBottom: '4px', alignItems: 'center' });
            const inpTree = dom('input', { flex: '1', minWidth: '0', padding: '3.5px 6px', borderRadius: '5px', border: '1px solid #1e293b', background: '#020617', color: '#f8fafc', fontSize: '11px', fontFamily: 'Consolas, monospace' });
            inpTree.placeholder = '🔍 Filtrar árvore...';
            inpTree.value = ide.buscaArvore || '';
            inpTree.dataset.ideFocusId = 'busca-arvore';
            inpTree.addEventListener('input', () => { ide.buscaArvore = inpTree.value; ide.renderizar(); });
            barraFiltro.appendChild(inpTree);
            if (q) barraFiltro.appendChild(ide._microBtn('×', 'Limpar filtro da árvore', false, () => { ide.buscaArvore = ''; ide.renderizar(); }, '#fca5a5'));
            nav.appendChild(barraFiltro);
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => { try { if (!nav.isConnected) return; barraFiltro.style.display = (Boolean(q) || (nav.scrollHeight > nav.clientHeight + 6)) ? 'flex' : 'none'; } catch (_) { } });
            }

            const audArv = (typeof ide.obterAuditoriaParserContexto === 'function') ? ide.obterAuditoriaParserContexto(ctx, false) : null;
            const mkBadgeAud = (cont) => {
                if (!cont || (cont.erros === 0 && cont.avisos === 0)) return null;
                const ehE = cont.erros > 0;
                const b = dom('span', { padding: '0 4px', borderRadius: '999px', fontSize: '9px', fontWeight: '800', background: ehE ? '#991b1b' : '#92400e', color: '#ffffff', lineHeight: '1.35' }, ehE ? `⛔${cont.erros}` : `⚠${cont.avisos}`);
                b.title = ehE ? `${cont.erros} erro(s) de parser neste grupo` : `${cont.avisos} aviso(s) neste grupo`;
                return b;
            };

            const mkMiniAcaoArvore = (txt, tip, cor, fn) => {
                const b = dom('button', { border: 'none', background: 'transparent', color: cor || '#94a3b8', padding: '0 3px', borderRadius: '3px', fontSize: '10px', fontWeight: '700', cursor: 'pointer', lineHeight: '1.2' }, txt);
                b.type = 'button'; b.title = tip;
                b.addEventListener('mouseenter', () => { b.style.background = '#334155'; b.style.color = '#f8fafc'; });
                b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; b.style.color = cor || '#94a3b8'; });
                b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
                return b;
            };

            const mkBtnFixarRaiz = (visaoAlvo, rotuloAlvo = '') => {
                if (typeof ide.obterAbaVisao !== 'function' || typeof ide.alternarFixacaoVisao !== 'function') return null;
                const aba = ide.obterAbaVisao(visaoAlvo, ctx);
                const fixada = Boolean(aba && (aba.fixada || aba.sujo)), suja = Boolean(aba && aba.sujo);
                const corPin = suja ? '#fbbf24' : (fixada ? '#38bdf8' : '#64748b');
                const dicaPin = suja ? `${rotuloAlvo || 'Guia'}: alterações não salvas (fixada automaticamente)` : (fixada ? `Desafixar guia "${rotuloAlvo || 'selecionada'}"` : `Fixar "${rotuloAlvo || 'esta seção'}" como guia paralela`);
                const bPin = mkMiniAcaoArvore(suja ? '📌●' : '📌', dicaPin, corPin, () => ide.alternarFixacaoVisao(visaoAlvo, { navegar: true }));
                bPin.style.opacity = fixada ? '1' : '0.55';
                return bPin;
            };

            const addSecaoArvore = (rotulo) => nav.appendChild(dom('div', { marginTop: '7px', paddingTop: '5px', borderTop: '1px solid #1e293b', fontSize: '9px', fontWeight: '800', color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase', paddingLeft: '6px', marginBottom: '2px' }, rotulo));

            const anexarContextMenuNo = (el, infoCtx) => {
                if (!el || !infoCtx) return;
                el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (typeof ide._abrirMenuContextoStudio === 'function') ide._abrirMenuContextoStudio(ev, infoCtx); });
            };

            /* ADR-108 / ADR-211: Trilho direito alinhado com detecção limpa de '📌' */
            const montarTrilhoDireitoArvore = (qtd, botoesRaw = []) => {
                const dir = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: '0' });
                let elPin = null, elAdd = null;
                const elAlertas = [], elOutros = [];
                (Array.isArray(botoesRaw) ? botoesRaw : []).forEach((b) => {
                    if (!b) return;
                    const txtB = String(b.textContent || '').trim();
                    if (txtB.startsWith('📌')) elPin = b;
                    else if (txtB === '+') elAdd = b;
                    else if (txtB.startsWith('⛔') || txtB.startsWith('⚠')) elAlertas.push(b);
                    else elOutros.push(b);
                });
                elOutros.forEach((b) => dir.appendChild(b));
                elAlertas.forEach((b) => dir.appendChild(b));
                const slotAdd = dom('span', { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '16px', flexShrink: '0' });
                if (elAdd) slotAdd.appendChild(elAdd);
                dir.appendChild(slotAdd);
                dir.appendChild(dom('span', { display: 'inline-block', width: '26px', textAlign: 'right', fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#64748b', flexShrink: '0' }, (qtd !== null && qtd !== undefined) ? String(qtd) : ''));
                const slotPin = dom('span', { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '18px', flexShrink: '0' });
                if (elPin) slotPin.appendChild(elPin);
                dir.appendChild(slotPin);
                return dir;
            };

            const alturaUtilTela = (typeof window !== 'undefined' && window.innerHeight) ? Math.max(400, window.innerHeight - 140) : 600;
            const limiarArvoreUmaPaginaEMeia = Math.max(6, Math.floor((alturaUtilTela * 1.5) / 26));

            const criarItemGrupoDireto = (chave, icone, titulo, qtd, selecionado, onAbrirPai, botoesDir = [], dica = '', ctxMenuInfo = null, corDestaque = '') => {
                if (ide.nosExpandidos[chave] === undefined) ide.nosExpandidos[chave] = true;
                const expansivel = Boolean(q) || Number(qtd || 0) > limiarArvoreUmaPaginaEMeia;
                const aberto = q ? true : (expansivel && Boolean(ide.nosExpandidos[chave]));
                const row = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', padding: '4px 6px', borderRadius: '5px', cursor: 'pointer', color: corDestaque || (selecionado ? '#60a5fa' : '#cbd5e1'), background: selecionado ? '#1e293b' : 'transparent', borderLeft: corDestaque ? ('2px solid ' + corDestaque) : (selecionado ? '2px solid #38bdf8' : '2px solid transparent'), fontWeight: '700', transition: 'background 0.12s ease' });
                if (dica) row.title = dica + ' · Botão direito para mais ações';
                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden', flex: '1', minWidth: '0' });
                const setaG = expansivel ? dom('span', { width: '13px', textAlign: 'center', flexShrink: '0', color: '#94a3b8' }, aberto ? '▾' : '▸') : dom('span', { display: 'inline-block', width: '13px', flexShrink: '0' }, '');
                if (expansivel) { setaG.title = aberto ? 'Recolher ramo' : 'Expandir ramo'; setaG.addEventListener('click', (ev) => { ev.stopPropagation(); ide.nosExpandidos[chave] = !ide.nosExpandidos[chave]; ide.renderizar(); }); }
                esq.append(setaG, dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, icone + ' ' + titulo));
                row.append(esq, montarTrilhoDireitoArvore(qtd, botoesDir));
                row.addEventListener('mouseenter', () => { if (!selecionado) row.style.background = '#172033'; });
                row.addEventListener('mouseleave', () => { if (!selecionado) row.style.background = 'transparent'; });
                row.addEventListener('click', () => { if (typeof onAbrirPai === 'function') onAbrirPai(); else ide.renderizar(); });
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) row.addEventListener('dblclick', (ev) => { ev.stopPropagation(); ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true }); });
                anexarContextMenuNo(row, Object.assign({ origem: 'arvore', rotulo: titulo, chaveNo: chave, onAbrir: onAbrirPai }, ctxMenuInfo || {}));
                return { el: row, aberto };
            };

            const criarNoPai = (chave, icone, titulo, qtd, selecionado, onAbrirPai, nivel = 0, botoesDir = [], dica = '', ctxMenuInfo = null) => {
                if (ide.nosExpandidos[chave] === undefined) ide.nosExpandidos[chave] = true;
                const expansivel = Boolean(q) || Number(qtd || 0) > limiarArvoreUmaPaginaEMeia;
                const aberto = q ? true : (expansivel && Boolean(ide.nosExpandidos[chave]));
                const row = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', padding: '3.5px 5px 3.5px ' + (5 + nivel * 11) + 'px', borderRadius: '5px', cursor: 'pointer', color: selecionado ? '#60a5fa' : '#cbd5e1', background: selecionado ? '#1e293b' : 'transparent', borderLeft: selecionado ? '2px solid #38bdf8' : (nivel > 0 ? '1px solid #1e293b' : '2px solid transparent'), fontWeight: nivel === 0 ? '700' : '600', transition: 'background 0.12s ease' });
                if (dica) row.title = dica + ' · Botão direito para mais ações';
                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden', flex: '1', minWidth: '0' });
                const seta = expansivel ? dom('span', { width: '13px', textAlign: 'center', flexShrink: '0', color: '#94a3b8' }, aberto ? '▾' : '▸') : dom('span', { display: 'inline-block', width: '13px', flexShrink: '0' }, '');
                if (expansivel) { seta.title = aberto ? 'Recolher grupo' : 'Expandir grupo'; seta.addEventListener('click', (ev) => { ev.stopPropagation(); ide.nosExpandidos[chave] = !ide.nosExpandidos[chave]; ide.renderizar(); }); }
                esq.append(seta, dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, icone + ' ' + titulo));
                row.append(esq, montarTrilhoDireitoArvore(qtd, botoesDir));
                row.addEventListener('mouseenter', () => { if (!selecionado) row.style.background = '#172033'; });
                row.addEventListener('mouseleave', () => { if (!selecionado) row.style.background = 'transparent'; });
                row.addEventListener('click', () => { if (typeof onAbrirPai === 'function') onAbrirPai(); else ide.renderizar(); });
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) row.addEventListener('dblclick', (ev) => { ev.stopPropagation(); ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true }); });
                anexarContextMenuNo(row, Object.assign({ origem: 'arvore', rotulo: titulo, chaveNo: chave, onAbrir: onAbrirPai }, ctxMenuInfo || {}));
                return { el: row, aberto };
            };

            const criarFolha = (rotulo, selecionado, corPonto, nivel, onClick, onDuplicar = null, dica = '', botoesDir = [], ctxMenuInfo = null) => {
                const ehRaiz = Number(nivel || 0) === 0;
                const f = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', padding: ehRaiz ? '4px 6px' : ('3px 5px 3px ' + (15 + nivel * 11) + 'px'), borderRadius: '5px', cursor: 'pointer', color: ehRaiz ? (selecionado ? '#60a5fa' : '#cbd5e1') : (selecionado ? '#fbbf24' : '#94a3b8'), background: selecionado ? '#1e293b' : 'transparent', borderLeft: selecionado ? (ehRaiz ? '2px solid #38bdf8' : '2px solid #fbbf24') : (nivel > 0 ? '1px solid #1e293b' : '2px solid transparent'), fontWeight: ehRaiz ? '700' : '400', transition: 'background 0.12s ease' });
                const esq = dom('div', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1', minWidth: '0' });
                if (ehRaiz) esq.appendChild(dom('span', { display: 'inline-block', width: '13px', marginRight: '4px' }, ''));
                else esq.appendChild(dom('span', { color: corPonto, marginRight: '5px', fontSize: '9px' }, '●'));
                esq.appendChild(dom('span', null, rotulo));
                f.title = (dica || ('Clique para abrir: ' + rotulo)) + ' · Botão direito para mais ações';
                f.appendChild(esq);
                const btsFolha = Array.isArray(botoesDir) ? botoesDir.slice() : [];
                if (typeof onDuplicar === 'function') btsFolha.push(mkMiniAcaoArvore('⧉', 'Duplicar / Criar novo usando este como base', '#64748b', onDuplicar));
                const qtdFolha = (ctxMenuInfo && ctxMenuInfo.qtd !== undefined) ? ctxMenuInfo.qtd : null;
                if (nivel === 0 || btsFolha.length > 0 || qtdFolha !== null) f.appendChild(montarTrilhoDireitoArvore(qtdFolha, btsFolha));
                f.addEventListener('mouseenter', () => { if (!selecionado) f.style.background = '#172033'; });
                f.addEventListener('mouseleave', () => { if (!selecionado) f.style.background = 'transparent'; });
                f.addEventListener('click', onClick);
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) f.addEventListener('dblclick', (ev) => { ev.stopPropagation(); ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true }); });
                anexarContextMenuNo(f, Object.assign({ origem: 'arvore', rotulo, onAbrir: onClick, onDuplicar }, ctxMenuInfo || {}));
                return f;
            };

            const contarSub = (subId) => {
                const ehRaiz = !subId;
                return {
                    qtdF: cmds.filter((c) => { const s = String((c && c.subtelaId) || ''); return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId); }).length,
                    qtdO: idsObjs.filter((id) => { const s = String((objs[id] && objs[id].subtelaId) || ''); return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId); }).length
                };
            };

            /* Barra superior da Arvore: guias Contexto | Layer na esquerda e mini-icones ⊞ / ⊟ bem compactos na direita */
            const barArv = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', padding: '2px 3px 5px 3px', borderBottom: '1px solid #1e293b', marginBottom: '4px' });
            const grpTabsArv = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px', minWidth: '0' });
            const mkTabArv = (rot, dic, ativa, fn) => {
                const b = dom('button', {
                    background: ativa ? '#1e3a8a' : '#0f172a',
                    color: ativa ? '#e0f2fe' : '#94a3b8',
                    border: '1px solid ' + (ativa ? '#38bdf8' : '#1e293b'),
                    borderRadius: '4px', padding: '2px 6px', fontSize: '10px', cursor: 'pointer', fontWeight: ativa ? '700' : '600', whiteSpace: 'nowrap'
                }, rot);
                b.type = 'button'; b.title = dic; b.addEventListener('click', fn); return b;
            };
            grpTabsArv.appendChild(mkTabArv('📦 Contexto', 'Visão completa do Contexto (todos os itens compartilhados)', !emVisaoLayer, () => { ide.modoVisaoArvore = 'contexto'; ide.renderizar(); }));
            if (subAutosArv.length > 0) {
                grpTabsArv.appendChild(mkTabArv('🧩 Layer', 'Visão filtrada exatamente como o Layer selecionado enxerga', emVisaoLayer, () => { ide.modoVisaoArvore = 'layer'; ide.renderizar(); }));
            }
            barArv.appendChild(grpTabsArv);

            const grpMiniArv = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: '0' });
            const mkMiniIconArv = (ic, dic, bg, fg, fn) => {
                const b = dom('button', {
                    background: bg, color: fg, border: '1px solid #1e293b', borderRadius: '3px',
                    padding: '1px 4px', fontSize: '10.5px', lineHeight: '1.1', minWidth: '18px',
                    cursor: 'pointer', fontWeight: '700', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                }, ic);
                b.type = 'button'; b.title = dic; b.addEventListener('click', fn); return b;
            };
            grpMiniArv.appendChild(mkMiniIconArv('⊞', 'Expandir todos os ramos da árvore', '#0f172a', '#94a3b8', () => {
                todasChavesExpansiveis.forEach((k) => { ide.nosExpandidos[k] = true; });
                ide.renderizar();
            }));
            grpMiniArv.appendChild(mkMiniIconArv('⊟', 'Recolher todos os ramos da árvore', '#0f172a', '#94a3b8', () => {
                Object.keys(ide.nosExpandidos || {}).forEach((k) => { ide.nosExpandidos[k] = false; });
                ide.renderizar();
            }));
            const totProbTopo = (audArv && audArv.resumo) ? (Number(audArv.resumo.totalErros || 0) + Number(audArv.resumo.totalAvisos || 0)) : 0;
            if (totProbTopo > 0) grpMiniArv.appendChild(mkMiniIconArv(`💡${totProbTopo}`, 'Abrir diagnósticos do contexto', '#7f1d1d', '#fecaca', () => ide.navegarPara({ tipo: 'erros_auditoria' })));
            barArv.appendChild(grpMiniArv);
            nav.appendChild(barArv);

            /* Seletor da guia Visao do Layer (mostra exatamente como este Layer enxerga a base compartilhada) */
            if (emVisaoLayer && layerAtivoArv) {
                const offSelL = layerAtivoArv.ativo === false;
                const boxSelL = dom('div', {
                    padding: '5px 6px', marginBottom: '5px', borderRadius: '5px',
                    background: offSelL ? '#1e293b' : '#071b24',
                    border: '1px solid ' + (offSelL ? '#475569' : '#0d9488'),
                    display: 'flex', flexDirection: 'column', gap: '4px'
                });
                const linTopL = dom('div', { display: 'flex', alignItems: 'center', gap: '4px' });
                const selL = dom('select', {
                    flex: '1', minWidth: '0', padding: '3px 5px', borderRadius: '4px',
                    border: '1px solid #334155', background: '#020617',
                    color: offSelL ? '#94a3b8' : '#5eead4', fontSize: '11px', fontWeight: '700', fontFamily: 'Consolas, monospace'
                });
                subAutosArv.forEach((sa) => {
                    const op = dom('option', null, (sa.ativo === false ? '🚫 ' : '▶ ') + (sa.nome || sa.id));
                    op.value = sa.id;
                    if (sa.id === layerAtivoArv.id) op.selected = true;
                    selL.appendChild(op);
                });
                selL.addEventListener('change', () => { ide.layerArvoreSelecionadoId = selL.value; ide.renderizar(); });
                linTopL.appendChild(selL);
                linTopL.appendChild(mkMiniIconArv('⚙', 'Configurar este Layer', '#0f172a', '#fbbf24', () => ide.navegarPara({ tipo: 'layers', itemId: layerAtivoArv.id })));
                boxSelL.appendChild(linTopL);
                const resumoL = (offSelL ? '🚫 Desab.' : '▶ Ativo') + ' · ' + ((layerAtivoArv.modoPartida === 'auto_url') ? '⚡ Auto' : '✋ Manual') + ' · ' + (layerAtivoArv.permitirConcorrencia === true ? '⚡ Conc.' : '🔒 Excl.');
                const notaL = dom('div', { fontSize: '9.5px', color: '#94a3b8', lineHeight: '1.3' }, resumoL + ' · Edições refletem em todos os Layers.');
                notaL.title = 'Itens exibidos são compartilhados com a base do contexto: renomear ou editar qualquer janela, objeto, variável, evento ou comando atualiza todos os Layers que o utilizam.';
                boxSelL.appendChild(notaL);
                nav.appendChild(boxSelL);
            }

            /* 0. MAPA ARQUITETURAL */
            nav.appendChild(criarFolha('🗺️ Mapa Arquitetural', ide.visaoAtual.tipo === 'raiz_contexto', '#38bdf8', 0, () => ide.navegarPara({ tipo: 'raiz_contexto', filtroSubtela: 'TODAS' }), null, 'Abrir o Mapa Arquitetural Visual do contexto', [], { tipoEntidade: 'mapa', visaoFixar: { tipo: 'raiz_contexto', filtroSubtela: 'TODAS' } }));

            /* 0.5. LAYERS / SUB-AUTOMACOES (exibido na visao Contexto) */
            if (!emVisaoLayer) {
                const criarNovaLayerArv = async () => {
                    if (!Array.isArray(ctx.subAutomacoes)) ctx.subAutomacoes = [];
                    const idL = 'layer_' + (ctx.subAutomacoes.length + 1);
                    const subsIniciais = subtelasTodasArv.map((s) => s.id);
                    ctx.subAutomacoes.push({
                        id: idL, nome: 'Nova Sub-Automação ' + (ctx.subAutomacoes.length + 1), grupo: 'Personalizado',
                        main: '', dialogoInicialId: '',
                        modoPartida: 'manual_guia', escopoExecucao: 'guia_mestre', cicloMain: 'loop_reativo',
                        permitirConcorrencia: false,
                        eventos: [], comandos: [], subtelas: subsIniciais, ativo: true
                    });
                    ide.nosExpandidos.layers = true;
                    await ide._salvarSubAutomacoesContexto(ctx, 'Layer "' + idL + '" criado.');
                    ide.navegarPara({ tipo: 'layers', itemId: idL });
                };
                const pLay = criarItemGrupoDireto(
                    'layers', '🧩', 'Layers (Sub-Automações)', subAutosArv.length,
                    ide.visaoAtual.tipo === 'layers' && !ide.visaoAtual.itemId,
                    () => ide.navegarPara({ tipo: 'layers', itemId: null }),
                    [
                        mkBtnFixarRaiz({ tipo: 'layers' }, 'Layers'),
                        mkMiniAcaoArvore('+', 'Novo Layer (Sub-Automação)', '#34d399', criarNovaLayerArv)
                    ],
                    'Gerenciar Sub-Automações (Layers) dentro deste arquivo',
                    { tipoEntidade: 'grupo_layers', visaoFixar: { tipo: 'layers' }, acoesExtras: [{ rotulo: '➕ Novo Layer (Sub-Automação)', cor: '#34d399', fn: criarNovaLayerArv }] }
                );
                nav.appendChild(pLay.el);
                if (pLay.aberto) {
                    subAutosArv.forEach((sa) => {
                        if (!sa || !sa.id) return;
                        const offL = sa.ativo === false;
                        const acoesLayCtx = [
                            { rotulo: '👁️ Abrir Visão do Layer na Árvore', cor: '#38bdf8', fn: () => { ide.modoVisaoArvore = 'layer'; ide.layerArvoreSelecionadoId = sa.id; ide.renderizar(); } },
                            { rotulo: offL ? '▶ Habilitar Layer' : '⏸ Desabilitar Layer', cor: offL ? '#34d399' : '#fbbf24', fn: () => { sa.ativo = offL; ide._salvarSubAutomacoesContexto(ctx, 'Layer "' + (sa.nome || sa.id) + '" ' + (offL ? 'habilitado' : 'desabilitado') + '.'); } }
                        ];
                        if (offL) acoesLayCtx.push({ rotulo: '🗑️ Deletar Layer', cor: '#f87171', fn: () => ide._deletarLayerSubAutomacao(ctx, sa.id) });
                        nav.appendChild(criarFolha(
                            (offL ? '🚫 ' : '▶ ') + (sa.nome || sa.id),
                            ide.visaoAtual.tipo === 'layers' && ide.visaoAtual.itemId === sa.id,
                            offL ? '#64748b' : '#34d399',
                            1,
                            () => ide.navegarPara({ tipo: 'layers', itemId: sa.id }),
                            null,
                            `Layer "${sa.id}" (${offL ? 'Desabilitado' : 'Ativo'}) · Main: ${sa.main || '-'}`,
                            [],
                            { tipoEntidade: 'layer', idItem: sa.id, visaoFixar: { tipo: 'layers', itemId: sa.id }, acoesExtras: acoesLayCtx }
                        ));
                    });
                }
            }

            /* 1. TELAS / JANELAS (#) */
            const pSub = criarItemGrupoDireto(
                'subtelas', '🌐', 'Telas (#)', subtelas.length,
                ide.visaoAtual.tipo === 'subtelas' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS') && !ide.visaoAtual.itemId,
                () => { ide.subtelasAmpliado = true; ide.rascunhoNovaSubtela = null; ide.rascunhoEdicaoSubtela = null; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); },
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.subtelas),
                    mkBtnFixarRaiz({ tipo: 'subtelas', filtroSubtela: 'TODAS' }, 'Telas (#)'),
                    mkMiniAcaoArvore('+', 'Nova Tela / Janela (#)', '#38bdf8', () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovaTela', tipoContainer: 'janela', rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); })
                ],
                'Clique para ver TODAS as Telas e Subtelas do contexto',
                {
                    tipoEntidade: 'grupo_telas', visaoFixar: { tipo: 'subtelas', filtroSubtela: 'TODAS' },
                    acoesExtras: [
                        { rotulo: '➕ Nova Tela / Janela (#)', cor: '#38bdf8', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovaTela', tipoContainer: 'janela', rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); } },
                        { rotulo: '🪟 Novo Subframe (iframe)', cor: '#c084fc', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovoFrame', tipoContainer: 'iframe', rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); } }
                    ]
                }
            );
            nav.appendChild(pSub.el);

            if (pSub.aberto) {
                const ctRaiz = contarSub(''), visaoCtxTela = { tipo: 'subtelas', filtroSubtela: '__contexto__', itemId: null };
                if (mostrarRaizCtxSubtela) nav.appendChild(criarFolha(
                    '🏛️ #Contexto · ' + ctRaiz.qtdF + '⚡ ' + ctRaiz.qtdO + '🧩',
                    ide.visaoAtual.tipo === 'subtelas' && ide.visaoAtual.filtroSubtela === '__contexto__', '#38bdf8', 1,
                    () => { ide.subtelasAmpliado = true; ide.rascunhoNovaSubtela = null; ide.rascunhoEdicaoSubtela = null; ide.navegarPara(visaoCtxTela); },
                    null, `Janela Principal (#Contexto): ${ctRaiz.qtdF} comando(s) e ${ctRaiz.qtdO} objeto(s) diretos (${cmds.length}⚡ / ${idsObjs.length}🧩 no total do contexto). Clique para abrir e editar URLs Base.`,
                    [mkBtnFixarRaiz(visaoCtxTela, '#Contexto')],
                    {
                        tipoEntidade: 'tela_contexto', idItem: ctx.id, visaoFixar: visaoCtxTela,
                        acoesExtras: [
                            { rotulo: '⚙️ Editar Configurações do Contexto', cor: '#fbbf24', fn: () => ide.navegarPara({ tipo: 'configuracoes_ctx' }) },
                            { rotulo: '🧩 Novo Objeto no #Contexto', cor: '#7dd3fc', fn: () => ide._iniciarNovoObjeto(ctx, '') },
                            { rotulo: '⚡ Novo Comando no #Contexto', cor: '#93c5fd', fn: () => ide._iniciarNovoComando(ctx, 'manual') },
                            { rotulo: '🪟 Novo Subframe na Janela Principal', cor: '#c084fc', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovoFrame', tipoContainer: 'iframe', paiSubtelaId: '', rotas: '*' }; ide.navegarPara(visaoCtxTela); } }
                        ]
                    }
                ));

                const visStTree = new Set();
                const criarFolhaSubtela = (st, nivel) => {
                    const ctS = contarSub(st.id), icS = st.tipoContainer === 'iframe' ? '🪟 ' : '📍 ';
                    const rotSub = (nivel > 0 ? '↳ ' : '') + icS + '#' + (st.nome || st.id) + ' · ' + ctS.qtdF + '⚡ ' + ctS.qtdO + '🧩';
                    return criarFolha(
                        rotSub, ide.visaoAtual.tipo === 'subtelas' && (ide.visaoAtual.itemId === st.id || ide.visaoAtual.filtroSubtela === st.id),
                        st.tipoContainer === 'iframe' ? '#c084fc' : '#38bdf8', 1 + nivel,
                        () => ide._abrirEdicaoSubtelaDireta(ctx, st), () => ide._duplicarSubtelaComoBase(ctx, st),
                        'Clique para EDITAR a tela #' + (st.nome || st.id) + ' (rotas, título, iframe, estados)', [],
                        {
                            tipoEntidade: 'subtela', idItem: st.id, visaoFixar: { tipo: 'subtelas', filtroSubtela: st.id, itemId: st.id },
                            acoesExtras: [
                                { rotulo: `🧩 Ver Objetos de #${st.nome || st.id} (${ctS.qtdO})`, cor: '#7dd3fc', fn: () => ide.navegarPara({ tipo: 'objetos', filtroSubtela: st.id }) },
                                { rotulo: `⚡ Ver Comandos de #${st.nome || st.id} (${ctS.qtdF})`, cor: '#a78bfa', fn: () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: st.id }) },
                                { rotulo: `➕ Novo Objeto em #${st.nome || st.id}`, cor: '#34d399', fn: () => ide._iniciarNovoObjeto(ctx, st.id) },
                                { rotulo: `↳+ Nova Subtela Filha de #${st.nome || st.id}`, cor: '#38bdf8', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: (st.nome || st.id) + '_Sub', tipoContainer: 'janela', paiSubtelaId: st.id, rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS' }); } }
                            ]
                        }
                    );
                };
                const renderSubTree = (paiId, nivel) => {
                    subtelas.forEach((st) => {
                        const pEf = (st.paiSubtelaId && idsStSet.has(st.paiSubtelaId) && st.paiSubtelaId !== st.id) ? st.paiSubtelaId : '';
                        if (pEf === paiId && !visStTree.has(st.id)) { visStTree.add(st.id); nav.appendChild(criarFolhaSubtela(st, nivel)); renderSubTree(st.id, nivel + 1); }
                    });
                };
                renderSubTree('', 0);
                subtelas.forEach((st) => { if (!visStTree.has(st.id)) nav.appendChild(criarFolhaSubtela(st, 0)); });
            }

            /* 2. OBJETOS (@) */
            const pObj = criarItemGrupoDireto(
                'objetos', '🧩', 'Objetos (@)', idsObjs.length,
                ide.visaoAtual.tipo === 'objetos' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS'),
                () => ide.navegarPara({ tipo: 'objetos', filtroSubtela: 'TODAS' }),
                [mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.objetos), mkBtnFixarRaiz({ tipo: 'objetos', filtroSubtela: 'TODAS' }, 'Objetos (@)'), mkMiniAcaoArvore('+', 'Novo Objeto DOM (@_)', '#93c5fd', () => ide._iniciarNovoObjeto(ctx))],
                'Clique para ver TODOS os Objetos DOM (@) do contexto',
                { tipoEntidade: 'grupo_objetos', visaoFixar: { tipo: 'objetos', filtroSubtela: 'TODAS' }, acoesExtras: [{ rotulo: '🧩 + Novo Objeto DOM (@)', cor: '#7dd3fc', fn: () => ide._iniciarNovoObjeto(ctx) }, { rotulo: '🎯 Captura Avançada (Guias/Índices)', cor: '#5eead4', fn: () => ide._abrirModalCapturaAvancadaGuia(ctx) }] }
            );
            nav.appendChild(pObj.el);
            if (pObj.aberto) {
                const gruposSub = [{ id: '', nome: 'Contexto', icone: '🏛️' }].concat(subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' })));
                gruposSub.forEach((gs) => {
                    const daSub = idsObjs.filter((id) => { const sId = String(objs[id].subtelaId || ''); return gs.id === '' ? (!sId || sId === '__contexto__' || !idsStSet.has(sId)) : (sId === gs.id); });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_obj_' + (gs.id || '__ctx__'), filtroAlvo = gs.id || '__contexto__';
                    const pSo = criarNoPai(chSub, gs.icone, '#' + gs.nome, daSub.length, ide.visaoAtual.tipo === 'objetos' && ide.visaoAtual.filtroSubtela === filtroAlvo, () => ide.navegarPara({ tipo: 'objetos', filtroSubtela: filtroAlvo }), 1, [mkMiniAcaoArvore('▤', 'Editar os ' + daSub.length + ' objetos de #' + gs.nome + ' em lote', '#fbbf24', () => ide.abrirEditorObjetosLote(filtroAlvo, daSub, gs.nome))], 'Clique para listar TODOS os ' + daSub.length + ' objetos de #' + gs.nome, { tipoEntidade: 'grupo_objetos_sub', visaoFixar: { tipo: 'objetos', filtroSubtela: filtroAlvo }, acoesExtras: [{ rotulo: `▤ Editar ${daSub.length} objetos em Lote`, cor: '#fbbf24', fn: () => ide.abrirEditorObjetosLote(filtroAlvo, daSub, gs.nome) }, { rotulo: `➕ Novo Objeto em #${gs.nome}`, cor: '#34d399', fn: () => ide._iniciarNovoObjeto(ctx, gs.id) }] });
                    nav.appendChild(pSo.el);
                    if (pSo.aberto) {
                        daSub.forEach((idObj) => {
                            const obOff = Boolean(objs[idObj].desabilitado || objs[idObj].desativado), nSels = ide.normalizarSeletores(objs[idObj]).length;
                            const diagObj = audArv && audArv.porObjeto && audArv.porObjeto[idObj];
                            const prefAudObj = diagObj && diagObj.erros > 0 ? '⛔ ' : (diagObj && diagObj.avisos > 0 ? '⚠ ' : '');
                            nav.appendChild(criarFolha(prefAudObj + (obOff ? '🚫 ' : '') + '@' + idObj + (nSels > 1 ? ' (×' + nSels + ')' : ''), ide.visaoAtual.tipo === 'editor_objeto' && ide.visaoAtual.itemId === idObj, (diagObj && diagObj.erros > 0) ? '#ef4444' : (obOff ? '#64748b' : (objs[idObj]._editado ? '#fbbf24' : '#38bdf8')), 2, () => ide.abrirItemEmAba('editor_objeto', idObj, '@' + idObj), () => ide._duplicarObjetoComoBase(ctx, idObj), 'Clique para EDITAR @' + idObj, [], { tipoEntidade: 'objeto', idItem: '@' + idObj, visaoFixar: { tipo: 'editor_objeto', itemId: idObj }, acoesExtras: [{ rotulo: `📋 Copiar referência "@${idObj}"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro('@' + idObj, `Copiado "@${idObj}"`) }] }));
                        });
                    }
                });
            }

            /* 3. VARIÁVEIS ($) */
            const totalLocaisArv = cmds.reduce((acc, c) => acc + (Array.isArray(c && c.variaveisLocais) ? c.variaveisLocais.length : 0), 0);
            const totalVarsGen = Object.keys(pacoteVars.escalares || {}).length + (pacoteVars.vinculosDom || []).length + idsMatrizes.length;
            const pVar = criarItemGrupoDireto(
                'variaveis', '🔢', 'Variáveis ($)', totalVarsGen,
                ide.visaoAtual.tipo === 'variaveis' && (!ide.abaVariaveisAtiva || ide.abaVariaveisAtiva === 'todas'),
                () => { ide.matrizSelecionadaId = ''; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' }); },
                [mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.variaveis), mkBtnFixarRaiz({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' }, 'Variáveis ($)'), mkMiniAcaoArvore('+', 'Nova Variável ($)', '#a3e635', () => { ide.rascunhoNovaVarEscalar = { nome: 'NovaVar', valor: '', tipo: 'string' }; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' }); })],
                'Clique para ver TODAS as Variáveis ($), Vínculos DOM, Locais, Matrizes e Semáforos',
                { tipoEntidade: 'grupo_variaveis', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'todas' }, acoesExtras: [{ rotulo: '➕ Nova Variável Escalar ($)', cor: '#a3e635', fn: () => { ide.rascunhoNovaVarEscalar = { nome: 'NovaVar', valor: '', tipo: 'string' }; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' }); } }, { rotulo: '🎯 Novo Vínculo DOM', cor: '#22d3ee', fn: () => { ide.rascunhoNovoVinculoDom = { variavel: 'NovoVinculo', objeto: Object.keys(objs)[0] || '', indice: '1', propriedade: 'Text', eventos: 'auto', aoFalhar: 'zerar', aoMudarRotina: '', transformacoes: '', regex: '' }; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' }); } }] }
            );
            nav.appendChild(pVar.el);
            if (pVar.aberto) {
                const totalConstsArv = (ctx && ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? Object.keys(ctx.constantesContexto).length : 0;
                const totalVarsFnArv = (ctx && Array.isArray(ctx.variaveisFuncao)) ? ctx.variaveisFuncao.filter((vf) => vf && vf.nome).length : 0;
                nav.appendChild(criarFolha('🎯 Vínculos Objeto/Evento (' + (pacoteVars.vinculosDom || []).length + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'vinculos', '#22d3ee', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' }), null, 'Ver todos os vínculos reativos Variável <-> @Objeto', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' } }));
                nav.appendChild(criarFolha('ƒ Variáveis Função (' + totalVarsFnArv + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'funcoes', '#38bdf8', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'funcoes' }), null, 'Ver variáveis de função avaliadas online', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'funcoes' } }));
                if (!modoSimples || ((ctx.variaveisInternasSemaforo || []).length + (ctx.variaveisGlobaisAssociadas || []).length) > 0) nav.appendChild(criarFolha('🚦 Semáforos & Globais (' + ((ctx.variaveisInternasSemaforo || []).length + (ctx.variaveisGlobaisAssociadas || []).length) + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'semaforos', '#c084fc', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'semaforos' }), null, 'Gerenciar Semáforos e Variáveis Globais associadas', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'semaforos' } }));
                nav.appendChild(criarFolha('💎 Constantes (' + totalConstsArv + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'constantes', '#f472b6', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'constantes' }), null, 'Declarar e gerenciar constantes imutáveis (💎) deste contexto', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'constantes' } }));
                nav.appendChild(criarFolha('📌 Variáveis Contexto (' + Object.keys(pacoteVars.escalares || {}).length + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'escalares', '#a3e635', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' }), null, 'Ver todas as variáveis escalares e listas ($)', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'escalares' } }));
                if (!modoSimples || totalLocaisArv > 0) nav.appendChild(criarFolha('🔒 Variáveis Locais (' + totalLocaisArv + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'locais', '#94a3b8', 1, () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'locais' }), null, 'Ver variáveis locais declaradas dentro das rotinas', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'locais' } }));
                nav.appendChild(criarFolha('📊 Matrizes 2D (' + idsMatrizes.length + ')', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'matrizes' && !ide.matrizSelecionadaId, '#2dd4bf', 1, () => { ide.matrizSelecionadaId = ''; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'matrizes' }); }, null, 'Ver todas as Matrizes 2D do contexto', [], { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'matrizes' } }));
                idsMatrizes.forEach((idM) => nav.appendChild(criarFolha(idM + ' [' + pacoteVars.matrizes[idM].length + ']', ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'matrizes' && ide.matrizSelecionadaId === idM, '#34d399', 2, () => { ide.matrizSelecionadaId = idM; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'matrizes', itemId: idM }); }, () => ide._duplicarMatrizComoBase(ctx, idM), 'Clique para EDITAR a matriz ' + idM, [], { tipoEntidade: 'matriz', idItem: idM, visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'matrizes', itemId: idM } })));
            }

            /* 4. EVENTOS (%) */
            const novoEv = () => { const st0 = subtelas[0] ? subtelas[0].id : ''; ide.rascunhoEvento = { _origId: '', id: 'NovoEvento', nome: '', alvoTipo: st0 ? 'janela' : 'contexto', subtelaId: st0, objetoId: '', tipoEvento: 'abertura', eventoPaiId: '', modoExecucao: 'sequencial', comandos: [], ativo: true }; ide.navegarPara({ tipo: 'eventos', filtroSubtela: 'TODAS' }); };
            const pEvCat = criarItemGrupoDireto('eventos', '🔔', 'Eventos (%)', evsCtx.length, ide.visaoAtual.tipo === 'eventos' && !ide.rascunhoEvento, () => { ide.rascunhoEvento = null; ide.navegarPara({ tipo: 'eventos', filtroSubtela: 'TODAS', itemId: null }); }, [mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.eventos), mkBtnFixarRaiz({ tipo: 'eventos' }, 'Eventos (%)'), mkMiniAcaoArvore('+', 'Novo Evento (%)', '#34d399', novoEv)], 'Clique para listar TODOS os Eventos (%) do contexto', { tipoEntidade: 'grupo_eventos', visaoFixar: { tipo: 'eventos' }, acoesExtras: [{ rotulo: '🔔 + Novo Evento (%)', cor: '#34d399', fn: novoEv }] });
            nav.appendChild(pEvCat.el);
            if (pEvCat.aberto && evsCtx.length > 0) {
                const idsEvSet = new Set(evsCtx.map((e) => e.id)), visitEvTree = new Set();
                const renderEvTree = (paiId, nivel) => {
                    evsCtx.forEach((ev) => {
                        const pEf = (ev.eventoPaiId && idsEvSet.has(ev.eventoPaiId) && ev.eventoPaiId !== ev.id) ? ev.eventoPaiId : '';
                        if (pEf === paiId && !visitEvTree.has(ev.id)) {
                            visitEvTree.add(ev.id);
                            const alvoTxt = ev.alvoTipo === 'objeto' ? ('@' + (ev.objetoId || 'Obj')) : (ev.alvoTipo === 'janela' ? ('#' + (ide._obterNomeJanelaSubtela(ctx, ev.subtelaId) || ev.subtelaId || 'Win')) : '#Contexto');
                            const diagEv = audArv && audArv.porEvento && audArv.porEvento[ev.id];
                            const prefAudEv = diagEv && diagEv.erros > 0 ? '⛔ ' : (diagEv && diagEv.avisos > 0 ? '⚠ ' : '');
                            nav.appendChild(criarFolha((nivel > 0 ? '↳ ' : '') + prefAudEv + '%' + (ev.nome || ev.id) + ' (' + alvoTxt + ':' + (ev.tipoEvento || '') + ')', ide.visaoAtual.tipo === 'eventos' && ide.rascunhoEvento && ide.rascunhoEvento._origId === ev.id, ev.ativo !== false ? '#34d399' : '#64748b', 1 + nivel, () => { ide.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id }); ide.navegarPara({ tipo: 'eventos', itemId: ev.id }); }, () => ide._duplicarEventoComoBase(ctx, ev), 'Clique para EDITAR o evento %' + (ev.nome || ev.id), [], { tipoEntidade: 'evento', idItem: '%' + (ev.nome || ev.id), visaoFixar: { tipo: 'eventos', itemId: ev.id }, acoesExtras: [{ rotulo: `📋 Copiar "%${ev.nome || ev.id}"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro('%' + (ev.nome || ev.id), `Copiado "%${ev.nome || ev.id}"`) }] }));
                            renderEvTree(ev.id, nivel + 1);
                        }
                    });
                };
                renderEvTree('', 0);
            }

            /* 5. COMANDOS / FUNÇÕES () */
            const pFlux = criarItemGrupoDireto('comandos', '⚡', 'Comandos ()', cmdsFiltrados.length, ide.visaoAtual.tipo === 'comandos' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS'), () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: 'TODAS' }), [mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.comandos), mkBtnFixarRaiz({ tipo: 'comandos', filtroSubtela: 'TODAS' }, 'Comandos ()'), mkMiniAcaoArvore('+', 'Novo Comando / Função ()', '#c4b5fd', () => ide._iniciarNovoComando(ctx, 'manual'))], 'Clique para listar TODOS os Comandos e Funções () do contexto', { tipoEntidade: 'grupo_comandos', visaoFixar: { tipo: 'comandos', filtroSubtela: 'TODAS' }, acoesExtras: [{ rotulo: '⚡ + Novo Comando / Função ()', cor: '#818cf8', fn: () => ide._iniciarNovoComando(ctx, 'manual') }] });
            nav.appendChild(pFlux.el);
            if (pFlux.aberto) {
                const gruposCmd = [{ id: '', nome: 'Contexto', icone: '🏛️' }].concat(subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' })));
                gruposCmd.forEach((gc) => {
                    const daSub = cmdsFiltrados.filter((c) => { const sid = String((c && c.subtelaId) || ''); return gc.id === '' ? (!sid || sid === '__contexto__' || !idsStSet.has(sid)) : (sid === gc.id); });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_cmd_' + (gc.id || '__ctx__'), filtroSubAlvo = gc.id || '__contexto__';
                    const pSc = criarNoPai(chSub, gc.icone, '#' + gc.nome, daSub.length, ide.visaoAtual.tipo === 'comandos' && ide.visaoAtual.filtroSubtela === filtroSubAlvo, () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: filtroSubAlvo }), 1, [], 'Clique para listar TODOS os ' + daSub.length + ' comandos de #' + gc.nome, { tipoEntidade: 'grupo_comandos_sub', visaoFixar: { tipo: 'comandos', filtroSubtela: filtroSubAlvo }, acoesExtras: [{ rotulo: `⚡ + Novo Comando em #${gc.nome}`, cor: '#818cf8', fn: () => ide._iniciarNovoComando(ctx, 'manual') }] });
                    nav.appendChild(pSc.el);
                    if (pSc.aberto) {
                        daSub.forEach((c) => {
                            const nPassos = Array.isArray(c.passos) ? c.passos.length : 0, diagCmd = audArv && audArv.porComando && audArv.porComando[c.id];
                            const prefAudCmd = diagCmd && diagCmd.erros > 0 ? '⛔ ' : (diagCmd && diagCmd.avisos > 0 ? '⚠ ' : '');
                            const fnBase = String(c.id || c.nomePad || c.nome).replace(/\(\)\s*$/, '');
                            const ehMainL = Boolean(emVisaoLayer && layerAtivoArv && layerAtivoArv.main && String(layerAtivoArv.main) === String(c.id));
                            nav.appendChild(criarFolha(prefAudCmd + (ehMainL ? '▶ ' : '') + fnBase + '()' + (nPassos > 0 ? ' [' + nPassos + ']' : ''), ide.visaoAtual.tipo === 'editor_comando' && ide.visaoAtual.itemId === c.id, (diagCmd && diagCmd.erros > 0) ? '#ef4444' : ((diagCmd && diagCmd.avisos > 0) ? '#f59e0b' : (c._editado ? '#fbbf24' : '#818cf8')), 2, () => ide.abrirItemEmAba('editor_comando', c.id, fnBase), () => ide._duplicarComandoComoBase(ctx, c), ((c.nome && c.nome !== fnBase ? (c.nome + ' - ') : '') + (c.descricao || ('Clique para EDITAR ' + fnBase + '()'))), [], { tipoEntidade: 'comando', idItem: fnBase + '()', visaoFixar: { tipo: 'editor_comando', itemId: c.id }, acoesExtras: [{ rotulo: '💻 Abrir no Editor de Código', cor: '#7dd3fc', fn: () => { ide.modoEditorComando = 'codigo'; ide.abrirItemEmAba('editor_comando', c.id, fnBase); } }, { rotulo: '🔀 Abrir no Fluxograma Visual', cor: '#c4b5fd', fn: () => { ide.modoEditorComando = 'fluxo'; ide.abrirItemEmAba('editor_comando', c.id, fnBase); } }, { rotulo: `📋 Copiar chamada "${fnBase}()"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro(fnBase + '()', `Copiado "${fnBase}()"`) }] }));
                        });
                    }
                });
            }

            /* 6. PROJETO & RECURSOS */
            addSecaoArvore('Projeto & Recursos');
            const telasDlgBruto = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const chamDlgsBruto = ide._coletarDialogosChamadosRotinas(ctx);
            const cmdsIdsVisSet = new Set(cmds.map((c) => c && c.id).filter(Boolean));
            const chamDlgs = emVisaoLayer ? chamDlgsBruto.filter((ch) => !ch || !ch.comandoId || cmdsIdsVisSet.has(ch.comandoId)) : chamDlgsBruto;
            let telasDlg = telasDlgBruto;
            if (emVisaoLayer && layerAtivoArv) {
                const dlgsVis = new Set();
                if (layerAtivoArv.dialogoInicialId && layerAtivoArv.dialogoInicialId !== '-') dlgsVis.add(layerAtivoArv.dialogoInicialId);
                else if (!layerAtivoArv.dialogoInicialId && ctx.parametrosInicializacao && ctx.parametrosInicializacao.dialogoInicialId) dlgsVis.add(ctx.parametrosInicializacao.dialogoInicialId);
                chamDlgs.forEach((ch) => { if (ch && ch.dialogoId) dlgsVis.add(ch.dialogoId); });
                cmds.forEach((cm) => {
                    const srcD = String((cm && cm.codigoFonteMarca) || '');
                    Object.keys(telasDlgBruto).forEach((idD) => { if (srcD.includes(idD)) dlgsVis.add(idD); });
                });
                telasDlg = {};
                Object.keys(telasDlgBruto).forEach((idD) => { if (dlgsVis.has(idD)) telasDlg[idD] = telasDlgBruto[idD]; });
            }
            const idsDlgs = Object.keys(telasDlg);
            const criarNovoDialogoRapido = async () => {
                if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
                const novoId = 'dlg_' + Date.now().toString(36).slice(-4);
                ctx.telasDialogo[novoId] = { id: novoId, titulo: 'Novo Diálogo (' + novoId + ')', compacta: true, botoes: ['OK', 'Cancelar'], campos: [{ variavel: 'Opcao', tipo: 'text', rotulo: 'Valor', opcoes: [], grupo: 'Geral' }] };
                ide.dialogoSelecionadoId = novoId; ide.nosExpandidos.dialogos = true;
                await ide._salvarTelasDialogoContexto(ctx, 'Diálogo "' + novoId + '" criado.');
                ide.navegarPara({ tipo: 'dialogos', itemId: novoId, dialogoSelecionadoId: novoId });
            };
            const pDlg = criarItemGrupoDireto('dialogos', '💬', 'Diálogos', idsDlgs.length + chamDlgs.length, ide.visaoAtual.tipo === 'dialogos' && !ide.dialogoSelecionadoId, () => { ide.dialogoSelecionadoId = ''; ide.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: '' }); }, [mkBtnFixarRaiz({ tipo: 'dialogos', dialogoSelecionadoId: '' }, 'Diálogos'), mkMiniAcaoArvore('+', 'Novo Diálogo', '#f472b6', criarNovoDialogoRapido)], 'Clique para ver TODOS os Diálogos do contexto', { tipoEntidade: 'grupo_dialogos', visaoFixar: { tipo: 'dialogos', dialogoSelecionadoId: '' }, acoesExtras: [{ rotulo: '💬 + Novo Diálogo', cor: '#f472b6', fn: criarNovoDialogoRapido }] });
            nav.appendChild(pDlg.el);
            if (pDlg.aberto) {
                idsDlgs.forEach((idD) => nav.appendChild(criarFolha(((telasDlg[idD] || {}).titulo || idD) + ' [' + idD + ']', ide.visaoAtual.tipo === 'dialogos' && ide.dialogoSelecionadoId === idD, '#f472b6', 1, () => { ide.dialogoSelecionadoId = idD; ide.navegarPara({ tipo: 'dialogos', itemId: idD, dialogoSelecionadoId: idD }); }, () => ide._duplicarDialogoComoBase(ctx, idD), 'Clique para EDITAR o diálogo ' + idD, [], { tipoEntidade: 'dialogo', idItem: idD, visaoFixar: { tipo: 'dialogos', itemId: idD, dialogoSelecionadoId: idD } })));
                nav.appendChild(criarFolha('📋 Chamadas em Execução (' + chamDlgs.length + ')', ide.visaoAtual.tipo === 'dialogos' && !ide.dialogoSelecionadoId, '#fbbf24', 1, () => { ide.dialogoSelecionadoId = ''; ide.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: '' }); }, null, 'Ver todas as chamadas dialog.* nas rotinas', [], { tipoEntidade: 'dialogos_chamadas', visaoFixar: { tipo: 'dialogos', dialogoSelecionadoId: '' } }));
            }

            const paramsInitCtx = (ctx && ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {};
            const qtdParamsInit = Object.keys(paramsInitCtx.variaveisIniciais || {}).length;
            nav.appendChild(criarFolha('🎛️ Parâmetros Iniciais', ide.visaoAtual.tipo === 'parametros_iniciais', '#38bdf8', 0, () => ide.navegarPara({ tipo: 'parametros_iniciais' }), null, 'Configurar parâmetros iniciais do contexto', [mkBtnFixarRaiz({ tipo: 'parametros_iniciais' }, 'Parâmetros')], { tipoEntidade: 'parametros', qtd: qtdParamsInit > 0 ? qtdParamsInit : null, visaoFixar: { tipo: 'parametros_iniciais' } }));
            nav.appendChild(criarFolha('⚙️ Configurações', ide.visaoAtual.tipo === 'configuracoes_ctx', '#fbbf24', 0, () => ide.navegarPara({ tipo: 'configuracoes_ctx' }), null, 'Abrir configurações do contexto', [mkBtnFixarRaiz({ tipo: 'configuracoes_ctx' }, 'Configurações')], { tipoEntidade: 'configuracoes', visaoFixar: { tipo: 'configuracoes_ctx' } }));

            /* 7. ENGENHARIA, COMPILADOR & DEBUG */
            const diagAgrupArv = (typeof ide._agruparProblemasAuditoriaContexto === 'function') ? ide._agruparProblemasAuditoriaContexto(ctx, false) : { totalErros: 0, totalAvisos: 0, totalGeral: 0, categoriasComProblemas: [] };
            const temProblemasDiag = diagAgrupArv.totalGeral > 0;
            if (!modoSimples || temProblemasDiag) {
                addSecaoArvore('Engenharia & Debug');
                if (temProblemasDiag) {
                    const corErrNo = diagAgrupArv.totalErros > 0 ? '#f87171' : '#fbbf24';
                    const pErr = criarItemGrupoDireto('eng_erros', '💡', 'Erros', diagAgrupArv.totalGeral, ide.visaoAtual.tipo === 'erros_auditoria' && (!ide.filtroCategoriaErros || ide.filtroCategoriaErros === 'todas'), () => { ide.filtroCategoriaErros = 'todas'; ide.navegarPara({ tipo: 'erros_auditoria' }); }, [mkBadgeAud({ erros: diagAgrupArv.totalErros, avisos: diagAgrupArv.totalAvisos }), mkBtnFixarRaiz({ tipo: 'erros_auditoria' }, 'Erros')], `${diagAgrupArv.totalErros} erro(s) e ${diagAgrupArv.totalAvisos} aviso(s) agrupados`, { tipoEntidade: 'erros_auditoria', visaoFixar: { tipo: 'erros_auditoria' } });
                    if (pErr && pErr.el) { pErr.el.style.color = corErrNo; pErr.el.style.borderLeft = '2px solid ' + corErrNo; }
                    nav.appendChild(pErr.el);
                    if (pErr.aberto) {
                        diagAgrupArv.categoriasComProblemas.forEach((grpE) => {
                            const qErrG = grpE.itens.filter((x) => x.severidade !== 'aviso').length, qAvG = grpE.itens.length - qErrG;
                            const sufixoG = qErrG > 0 ? `${qErrG}⛔${qAvG > 0 ? ' ' + qAvG + '⚠' : ''}` : `${qAvG}⚠`;
                            nav.appendChild(criarFolha(`${grpE.icone} ${grpE.titulo} (${sufixoG})`, ide.visaoAtual.tipo === 'erros_auditoria' && ide.filtroCategoriaErros === grpE.id, qErrG > 0 ? '#fca5a5' : '#fde68a', 1, () => { ide.filtroCategoriaErros = grpE.id; ide.navegarPara({ tipo: 'erros_auditoria' }); }, null, `Filtrar ${grpE.itens.length} diagnóstico(s) em ${grpE.titulo}`, [], { tipoEntidade: 'erros_auditoria_cat', visaoFixar: { tipo: 'erros_auditoria' } }));
                        });
                    }
                }
            }

            if (!modoSimples) {
                const qtdFsmCtx = (ctx && Array.isArray(ctx.statecharts)) ? ctx.statecharts.length : 0;
                if (qtdFsmCtx > 0 || ide.visaoAtual.tipo === 'statecharts_signals') nav.appendChild(criarFolha('🔀 Estados (FSM) & Reativo', ide.visaoAtual.tipo === 'statecharts_signals', '#c4b5fd', 0, () => ide.navegarPara({ tipo: 'statecharts_signals' }), null, 'Estados declarados (FSM), telemetria reativa e validação estrutural do contexto', [mkBtnFixarRaiz({ tipo: 'statecharts_signals' }, 'Estados (FSM)')], { tipoEntidade: 'statecharts', qtd: qtdFsmCtx > 0 ? qtdFsmCtx : null, visaoFixar: { tipo: 'statecharts_signals' } }));

                nav.appendChild(criarFolha('🧬 IR/AST, WIT & Runtime', ide.visaoAtual.tipo === 'pipeline_compilador', '#34d399', 0, () => ide.navegarPara({ tipo: 'pipeline_compilador' }), null, 'Pipeline de 7 etapas, Autômatos, IR Tipada Nível 2, Motor Único AST (IR/WIT), Depurador Ao Vivo e Paralelismo', [mkBtnFixarRaiz({ tipo: 'pipeline_compilador' }, 'IR/AST, WIT & Runtime')], { tipoEntidade: 'pipeline', visaoFixar: { tipo: 'pipeline_compilador' } }));

                const pCam = criarNoPai('eng_camadas_linguagem', '🏗️', 'Camadas da Linguagem', 7, ide.visaoAtual.tipo === 'eng_camadas_linguagem' && !ide.filtroCamadaEng, () => { ide.filtroCamadaEng = ''; ide.navegarPara({ tipo: 'eng_camadas_linguagem' }); }, 0, [mkBtnFixarRaiz({ tipo: 'eng_camadas_linguagem' }, 'Camadas')], 'Auditoria ao vivo dos 7 níveis/camadas da linguagem Marca até o runtime e pós-runtime', { tipoEntidade: 'eng_camadas_linguagem', visaoFixar: { tipo: 'eng_camadas_linguagem' } });
                nav.appendChild(pCam.el);
                if (pCam.aberto) {
                    [
                        { id: '0_specs', titulo: '0. Specs & JSON Canônico', cor: '#94a3b8' },
                        { id: '1_parser', titulo: '1. Lexer / Normalizador / Parser', cor: '#60a5fa' },
                        { id: '2_ir_ast', titulo: '2. Semântico / IR / Otimizador / AST', cor: '#34d399' },
                        { id: '3_wit', titulo: '3. Contratos WIT / WebIDL', cor: '#a78bfa' },
                        { id: '4_motor', titulo: '4. Runtime - Interpretador AST & BrowserHAL', cor: '#fbbf24' },
                        { id: '5_reativo', titulo: '5. Runtime - Observador & Pipes', cor: '#f472b6' },
                        { id: '6_pos_runtime', titulo: '6. Pós-Runtime - IPC & Studio', cor: '#38bdf8' }
                    ].forEach((cam) => nav.appendChild(criarFolha(cam.titulo, ide.visaoAtual.tipo === 'eng_camadas_linguagem' && ide.filtroCamadaEng === cam.id, cam.cor, 1, () => { ide.filtroCamadaEng = cam.id; ide.navegarPara({ tipo: 'eng_camadas_linguagem' }); }, null, `Inspecionar status atual de ${cam.titulo}`, [], { tipoEntidade: 'eng_camada_item', visaoFixar: { tipo: 'eng_camadas_linguagem' } })));
                }

                /* ADR-245: Módulos do Sistema e Histórico & Falhas são globais (movidos para fora do contexto, acessíveis na barra superior e na tela inicial do Studio) */
            }
            return nav;
        }

        renderizarArvoreLateral(ctx) { return this._renderizarArvoreLateral(ctx); }
    }

    return JusGovStudioArvore;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'automate_studio_arvore';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/automate-studio-arvore.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
