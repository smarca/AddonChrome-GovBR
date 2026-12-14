/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-arvore.js
- Hash: d331f73b8d9d60ee73b78194df30186a
- Sign: c58d87c088201821c02926516ea10ad050f4f517c31f01dc15db0e7a34b4772d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-arvore.js
 * - Classe Exportada: JusGovStudioArvore (window.JusGovStudioArvore)
 * - Métodos Públicos: renderizarArvoreLateral(ctx)
 * - Responsabilidade: Árvore hierárquica lateral modernizada do Studio para tarefas simples
 *   ou complexas (switch Simples/Completo, guias visuais de indentação, fixação 📌 em todas as
 *   raízes, ação Duplicar ⧉, expansão/recolhimento integral, #Contexto interativo em Telas (#)
 *   e menu de botão direito contextual em 100% dos nós).
 * - Regras / Seções: ADR-022, ADR-028, ADR-031, ADR-034, ADR-037, ARQ-57
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioArvore = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Helper DOM integrado ao tradutor de tokens de tema claro/escuro do Studio */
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

    /* Clonagem segura de objetos de rascunho */
    function clonar(v) {
        return JSON.parse(JSON.stringify(v));
    }

    /* Classe dedicada à árvore de navegação hierárquica modernizada do Studio (ADR-037) */
    class JusGovStudioArvore {
        constructor(hostIde) {
            this.ide = hostIde;
        }

        _renderizarArvoreLateral(ctx) {
            const ide = this.ide;
            if (!ide.nosExpandidos || typeof ide.nosExpandidos !== 'object') ide.nosExpandidos = {};
            if (!ide.modoArvoreStudio) ide.modoArvoreStudio = 'completo'; // 'simples' | 'completo'
            /* ADR-108 / UX-93: Todas as opções sempre visíveis (botão Simples/Completo removido) */
            const modoSimples = false;

            const usarAlturaManual = Number.isFinite(ide.alturaManualPx) && ide.alturaManualPx >= 360;
            const nav = dom('div', {
                background: '#0b1120',
                borderRight: '1px solid #1e293b',
                padding: '6px',
                overflowY: usarAlturaManual ? 'auto' : 'visible',
                maxHeight: usarAlturaManual ? '100%' : 'none',
                fontFamily: 'Consolas, "Cascadia Code", monospace',
                fontSize: '11.5px',
                userSelect: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '1px'
            });

            const q = String(ide.buscaArvore || '').trim().toLowerCase();
            const cmds = ide.obterComandosContexto(ctx);
            const objs = ide.obterObjetosContexto(ctx);
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const idsStSet = new Set(subtelas.map((s) => s && s.id).filter(Boolean));
            const evsCtx = ide.obterEventosContexto(ctx);
            const pacoteVars = ide._obterPacoteVariaveisContexto(ctx);
            const idsMatrizes = Object.keys(pacoteVars.matrizes || {});

            const filtroCmd = (c) => !q || String(c.id || '').toLowerCase().includes(q) || String(c.nome || '').toLowerCase().includes(q) || String(c.nomePad || '').toLowerCase().includes(q);
            const filtroObj = (id) => !q || id.toLowerCase().includes(q) || String((objs[id] && (objs[id].descricao || objs[id].nomeOriginalPad)) || '').toLowerCase().includes(q);

            const cmdsFiltrados = cmds.filter(filtroCmd);
            const idsObjs = Object.keys(objs).sort().filter(filtroObj);

            /* Coleta TODAS as chaves reais de nós expansíveis para que ⊞ e ⊟ funcionem 100% na primeira vez */
            const todasChavesExpansiveis = ['subtelas', 'objetos', 'variaveis', 'eventos', 'comandos', 'dialogos', 'sub_obj___ctx__', 'sub_cmd___ctx__'];
            subtelas.forEach((s) => {
                if (s && s.id) {
                    todasChavesExpansiveis.push('sub_obj_' + s.id, 'sub_cmd_' + s.id);
                }
            });

            /* === ADR-108 / UX-93: Barra superior inteligente — sem Simples/Completo, sem ⊞/⊟ inaplicável e filtro auto-oculto sem scrollbar === */
            const barraFiltro = dom('div', { display: q ? 'flex' : 'none', gap: '3px', marginBottom: '4px', alignItems: 'center' });
            const inpTree = dom('input', {
                flex: '1', minWidth: '0', padding: '3.5px 6px', borderRadius: '5px',
                border: '1px solid #1e293b', background: '#020617', color: '#f8fafc',
                fontSize: '11px', fontFamily: 'Consolas, monospace'
            });
            inpTree.placeholder = '🔍 Filtrar árvore...';
            inpTree.value = ide.buscaArvore || '';
            inpTree.dataset.ideFocusId = 'busca-arvore';
            inpTree.addEventListener('input', () => { ide.buscaArvore = inpTree.value; ide.renderizar(); });
            barraFiltro.appendChild(inpTree);
            if (q) barraFiltro.appendChild(ide._microBtn('×', 'Limpar filtro da árvore', false, () => { ide.buscaArvore = ''; ide.renderizar(); }, '#fca5a5'));
            nav.appendChild(barraFiltro);
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => {
                    try {
                        if (!nav.isConnected) return;
                        barraFiltro.style.display = (Boolean(q) || (nav.scrollHeight > nav.clientHeight + 6)) ? 'flex' : 'none';
                    } catch (_) { }
                });
            }

            const audArv = (typeof ide.obterAuditoriaParserContexto === 'function') ? ide.obterAuditoriaParserContexto(ctx, false) : null;
            const mkBadgeAud = (cont) => {
                if (!cont || (cont.erros === 0 && cont.avisos === 0)) return null;
                const ehE = cont.erros > 0;
                const b = dom('span', {
                    padding: '0 4px', borderRadius: '999px', fontSize: '9px', fontWeight: '800',
                    background: ehE ? '#991b1b' : '#92400e', color: '#ffffff', lineHeight: '1.35'
                }, ehE ? `⛔${cont.erros}` : `⚠${cont.avisos}`);
                b.title = ehE ? `${cont.erros} erro(s) de parser neste grupo` : `${cont.avisos} aviso(s) neste grupo`;
                return b;
            };

            const mkMiniAcaoArvore = (txt, tip, cor, fn) => {
                const b = dom('button', {
                    border: 'none', background: 'transparent', color: cor || '#94a3b8',
                    padding: '0 3px', borderRadius: '3px', fontSize: '10px', fontWeight: '700',
                    cursor: 'pointer', lineHeight: '1.2'
                }, txt);
                b.type = 'button';
                b.title = tip;
                b.addEventListener('mouseenter', () => { b.style.background = '#334155'; b.style.color = '#f8fafc'; });
                b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; b.style.color = cor || '#94a3b8'; });
                b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
                return b;
            };

            const mkBtnFixarRaiz = (visaoAlvo, rotuloAlvo = '') => {
                if (typeof ide.obterAbaVisao !== 'function' || typeof ide.alternarFixacaoVisao !== 'function') return null;
                const aba = ide.obterAbaVisao(visaoAlvo, ctx);
                const fixada = Boolean(aba && (aba.fixada || aba.sujo));
                const suja = Boolean(aba && aba.sujo);
                const corPin = suja ? '#fbbf24' : (fixada ? '#38bdf8' : '#64748b');
                const dicaPin = suja
                    ? `${rotuloAlvo || 'Guia'}: alterações não salvas (fixada automaticamente)`
                    : (fixada
                        ? `Desafixar e fechar guia "${rotuloAlvo || 'selecionada'}"`
                        : `Fixar "${rotuloAlvo || 'esta seção'}" como guia paralela`);
                const bPin = mkMiniAcaoArvore(suja ? '📌●' : '📌', dicaPin, corPin, () => {
                    ide.alternarFixacaoVisao(visaoAlvo, { navegar: true });
                });
                bPin.style.opacity = fixada ? '1' : '0.55';
                return bPin;
            };

            const addSecaoArvore = (rotulo) => {
                nav.appendChild(dom('div', {
                    marginTop: '7px', paddingTop: '5px', borderTop: '1px solid #1e293b',
                    fontSize: '9px', fontWeight: '800', color: '#64748b', letterSpacing: '0.06em',
                    textTransform: 'uppercase', paddingLeft: '6px', marginBottom: '2px'
                }, rotulo));
            };

            const anexarContextMenuNo = (el, infoCtx) => {
                if (!el || !infoCtx) return;
                el.addEventListener('contextmenu', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (typeof ide._abrirMenuContextoStudio === 'function') {
                        ide._abrirMenuContextoStudio(ev, infoCtx);
                    }
                });
            };

            /* ADR-108 / UX-92: Trilho direito alinhado — voláteis à esquerda, fixos à direita: [Extras] [Alertas] [+ (16px)] [Qtd (26px)] [📌 (18px)] */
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
                const slotQtd = dom('span', { display: 'inline-block', width: '26px', textAlign: 'right', fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#64748b', flexShrink: '0' }, (qtd !== null && qtd !== undefined) ? String(qtd) : '');
                dir.appendChild(slotQtd);
                const slotPin = dom('span', { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '18px', flexShrink: '0' });
                if (elPin) slotPin.appendChild(elPin);
                dir.appendChild(slotPin);
                return dir;
            };

            const criarItemGrupoDireto = (chave, icone, titulo, qtd, selecionado, onAbrirPai, botoesDir = [], dica = '', ctxMenuInfo = null, corDestaque = '') => {
                const row = dom('div', {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px',
                    padding: '4px 6px', borderRadius: '5px', cursor: 'pointer',
                    color: corDestaque || (selecionado ? '#60a5fa' : '#cbd5e1'),
                    background: selecionado ? '#1e293b' : 'transparent',
                    borderLeft: corDestaque ? ('2px solid ' + corDestaque) : (selecionado ? '2px solid #38bdf8' : '2px solid transparent'),
                    fontWeight: '700', transition: 'background 0.12s ease'
                });
                if (dica) row.title = dica + ' · Botão direito para mais ações';
                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', overflow: 'hidden', flex: '1', minWidth: '0' });
                esq.appendChild(dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, icone + ' ' + titulo));
                row.append(esq, montarTrilhoDireitoArvore(qtd, botoesDir));
                row.addEventListener('mouseenter', () => { if (!selecionado) row.style.background = '#172033'; });
                row.addEventListener('mouseleave', () => { if (!selecionado) row.style.background = 'transparent'; });
                row.addEventListener('click', () => {
                    if (typeof onAbrirPai === 'function') onAbrirPai();
                    else ide.renderizar();
                });
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) {
                    row.addEventListener('dblclick', (ev) => {
                        ev.stopPropagation();
                        ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true });
                    });
                }
                anexarContextMenuNo(row, Object.assign({ origem: 'arvore', rotulo: titulo, chaveNo: chave, onAbrir: onAbrirPai }, ctxMenuInfo || {}));
                return { el: row, aberto: Boolean(q) };
            };

            /* Nó Pai sem ambiguidades: chevron expande/recolhe, clique abre visão, duplo clique fixa guia, botão direito abre menu contextual */
            const criarNoPai = (chave, icone, titulo, qtd, selecionado, onAbrirPai, nivel = 0, botoesDir = [], dica = '', ctxMenuInfo = null) => {
                if (ide.nosExpandidos[chave] === undefined) ide.nosExpandidos[chave] = (chave === 'subtelas' || chave === 'comandos');
                const aberto = q ? true : Boolean(ide.nosExpandidos[chave]);
                const row = dom('div', {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px',
                    padding: '3.5px 5px 3.5px ' + (5 + nivel * 11) + 'px',
                    borderRadius: '5px', cursor: 'pointer',
                    color: selecionado ? '#60a5fa' : '#cbd5e1',
                    background: selecionado ? '#1e293b' : 'transparent',
                    borderLeft: selecionado ? '2px solid #38bdf8' : (nivel > 0 ? '1px solid #1e293b' : '2px solid transparent'),
                    fontWeight: nivel === 0 ? '700' : '600',
                    transition: 'background 0.12s ease'
                });
                if (dica) row.title = dica + ' · Botão direito para mais ações';
                const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden', flex: '1', minWidth: '0' });
                const seta = dom('span', { width: '13px', textAlign: 'center', flexShrink: '0', color: '#94a3b8' }, aberto ? '▾' : '▸');
                seta.title = aberto ? 'Recolher grupo' : 'Expandir grupo';
                seta.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    ide.nosExpandidos[chave] = !ide.nosExpandidos[chave];
                    ide.renderizar();
                });
                esq.appendChild(seta);
                esq.appendChild(dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, icone + ' ' + titulo));

                const dir = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: '0' });
                dir.appendChild(dom('span', { fontSize: '9.5px', color: '#64748b', paddingRight: '2px' }, String(qtd)));
                botoesDir.forEach((b) => { if (b) dir.appendChild(b); });

                row.append(esq, dir);
                row.addEventListener('mouseenter', () => { if (!selecionado) row.style.background = '#172033'; });
                row.addEventListener('mouseleave', () => { if (!selecionado) row.style.background = 'transparent'; });
                row.addEventListener('click', () => {
                    ide.nosExpandidos[chave] = true;
                    if (typeof onAbrirPai === 'function') onAbrirPai();
                    else ide.renderizar();
                });
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) {
                    row.addEventListener('dblclick', (ev) => {
                        ev.stopPropagation();
                        ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true });
                    });
                }
                anexarContextMenuNo(row, Object.assign({ origem: 'arvore', rotulo: titulo, chaveNo: chave, onAbrir: onAbrirPai }, ctxMenuInfo || {}));
                return { el: row, aberto };
            };

            /* Nó Folha com clique para abrir/editar, duplo clique para fixar, ⧉ para duplicar e botão direito contextual */
            const criarFolha = (rotulo, selecionado, corPonto, nivel, onClick, onDuplicar = null, dica = '', botoesDir = [], ctxMenuInfo = null) => {
                const ehRaiz = Number(nivel || 0) === 0;
                const f = dom('div', {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px',
                    padding: ehRaiz ? '4px 6px' : ('3px 5px 3px ' + (15 + nivel * 11) + 'px'),
                    borderRadius: '5px', cursor: 'pointer',
                    color: ehRaiz ? (selecionado ? '#60a5fa' : '#cbd5e1') : (selecionado ? '#fbbf24' : '#94a3b8'),
                    background: selecionado ? '#1e293b' : 'transparent',
                    borderLeft: selecionado ? (ehRaiz ? '2px solid #38bdf8' : '2px solid #fbbf24') : (nivel > 0 ? '1px solid #1e293b' : '2px solid transparent'),
                    fontWeight: ehRaiz ? '700' : '400',
                    transition: 'background 0.12s ease'
                });
                const esq = dom('div', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1', minWidth: '0' });
                if (!ehRaiz) {
                    esq.appendChild(dom('span', { color: corPonto, marginRight: '5px', fontSize: '9px' }, '●'));
                }
                esq.appendChild(dom('span', null, rotulo));
                f.title = (dica || ('Clique para abrir: ' + rotulo)) + ' · Botão direito para mais ações';
                f.appendChild(esq);
                const btsFolha = (Array.isArray(botoesDir) ? botoesDir.slice() : []);
                if (typeof onDuplicar === 'function') {
                    btsFolha.push(mkMiniAcaoArvore('⧉', 'Duplicar / Criar novo usando este como base', '#64748b', onDuplicar));
                }
                const qtdFolha = (ctxMenuInfo && ctxMenuInfo.qtd !== undefined) ? ctxMenuInfo.qtd : null;
                if (nivel === 0 || btsFolha.length > 0 || qtdFolha !== null) {
                    f.appendChild(montarTrilhoDireitoArvore(qtdFolha, btsFolha));
                }
                f.addEventListener('mouseenter', () => { if (!selecionado) f.style.background = '#172033'; });
                f.addEventListener('mouseleave', () => { if (!selecionado) f.style.background = 'transparent'; });
                f.addEventListener('click', onClick);
                if (ctxMenuInfo && ctxMenuInfo.visaoFixar) {
                    f.addEventListener('dblclick', (ev) => {
                        ev.stopPropagation();
                        ide.fixarVisaoEmGuia(ctxMenuInfo.visaoFixar, { navegar: true });
                    });
                }
                anexarContextMenuNo(f, Object.assign({ origem: 'arvore', rotulo, onAbrir: onClick, onDuplicar }, ctxMenuInfo || {}));
                return f;
            };

            const contarSub = (subId) => {
                const ehRaiz = !subId;
                const qtdF = cmds.filter((c) => {
                    const s = String((c && c.subtelaId) || '');
                    return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId);
                }).length;
                const qtdO = idsObjs.filter((id) => {
                    const s = String((objs[id] && objs[id].subtelaId) || '');
                    return ehRaiz ? (!s || s === '__contexto__' || !idsStSet.has(s)) : (s === subId);
                }).length;
                return { qtdF, qtdO };
            };

            /* === 0. MAPA ARQUITETURAL === */
            nav.appendChild(criarFolha(
                '🗺️ Mapa Arquitetural',
                ide.visaoAtual.tipo === 'raiz_contexto',
                '#38bdf8', 0,
                () => ide.navegarPara({ tipo: 'raiz_contexto', filtroSubtela: 'TODAS' }),
                null,
                'Abrir o Mapa Arquitetural Visual do contexto',
                [],
                { tipoEntidade: 'mapa', visaoFixar: { tipo: 'raiz_contexto', filtroSubtela: 'TODAS' } }
            ));

            /* === 1. TELAS / JANELAS (#) — CORRIGIDO: #Contexto e cada Subtela abrem e filtram de verdade! === */
            const pSub = criarItemGrupoDireto(
                'subtelas', '🌐', 'Telas (#)', subtelas.length,
                ide.visaoAtual.tipo === 'subtelas' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS') && !ide.visaoAtual.itemId,
                () => {
                    ide.subtelasAmpliado = true;
                    ide.rascunhoNovaSubtela = null;
                    ide.rascunhoEdicaoSubtela = null;
                    ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null });
                },
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.subtelas),
                    mkBtnFixarRaiz({ tipo: 'subtelas', filtroSubtela: 'TODAS' }, 'Telas (#)'),
                    mkMiniAcaoArvore('+', 'Nova Tela / Janela (#)', '#38bdf8', () => {
                        ide.subtelasAmpliado = true;
                        ide.rascunhoEdicaoSubtela = null;
                        ide.rascunhoNovaSubtela = { nome: 'NovaTela', tipoContainer: 'janela', rotas: '*' };
                        ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null });
                    })
                ],
                'Clique para ver TODAS as Telas e Subtelas do contexto',
                {
                    tipoEntidade: 'grupo_telas',
                    visaoFixar: { tipo: 'subtelas', filtroSubtela: 'TODAS' },
                    acoesExtras: [
                        { rotulo: '➕ Nova Tela / Janela (#)', cor: '#38bdf8', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovaTela', tipoContainer: 'janela', rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); } },
                        { rotulo: '🪟 Novo Subframe (iframe)', cor: '#c084fc', fn: () => { ide.subtelasAmpliado = true; ide.rascunhoEdicaoSubtela = null; ide.rascunhoNovaSubtela = { nome: 'NovoFrame', tipoContainer: 'iframe', rotas: '*' }; ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null }); } }
                    ]
                }
            );
            nav.appendChild(pSub.el);

            if (pSub.aberto) {
                const ctRaiz = contarSub('');
                const visaoCtxTela = { tipo: 'subtelas', filtroSubtela: '__contexto__', itemId: null };
                nav.appendChild(criarFolha(
                    '🏛️ #Contexto · ' + ctRaiz.qtdF + '⚡ ' + ctRaiz.qtdO + '🧩',
                    ide.visaoAtual.tipo === 'subtelas' && ide.visaoAtual.filtroSubtela === '__contexto__',
                    '#38bdf8', 1,
                    () => {
                        ide.subtelasAmpliado = true;
                        ide.rascunhoNovaSubtela = null;
                        ide.rascunhoEdicaoSubtela = null;
                        ide.navegarPara(visaoCtxTela);
                    },
                    null,
                    `Janela Principal (#Contexto): ${ctRaiz.qtdF} comando(s) e ${ctRaiz.qtdO} objeto(s) diretos (${cmds.length}⚡ / ${idsObjs.length}🧩 no total do contexto). Clique para abrir e editar URLs Base.`,
                    [mkBtnFixarRaiz(visaoCtxTela, '#Contexto')],
                    {
                        tipoEntidade: 'tela_contexto',
                        idItem: ctx.id,
                        visaoFixar: visaoCtxTela,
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
                    const ctS = contarSub(st.id);
                    const icS = st.tipoContainer === 'iframe' ? '🪟 ' : '📍 ';
                    const rotSub = (nivel > 0 ? '↳ ' : '') + icS + '#' + (st.nome || st.id) + ' · ' + ctS.qtdF + '⚡ ' + ctS.qtdO + '🧩';
                    const visaoSt = { tipo: 'subtelas', filtroSubtela: st.id, itemId: st.id };
                    return criarFolha(
                        rotSub,
                        ide.visaoAtual.tipo === 'subtelas' && (ide.visaoAtual.itemId === st.id || ide.visaoAtual.filtroSubtela === st.id),
                        st.tipoContainer === 'iframe' ? '#c084fc' : '#38bdf8',
                        1 + nivel,
                        () => ide._abrirEdicaoSubtelaDireta(ctx, st),
                        () => ide._duplicarSubtelaComoBase(ctx, st),
                        'Clique para EDITAR a tela #' + (st.nome || st.id) + ' (rotas, título, iframe, estados)',
                        [],
                        {
                            tipoEntidade: 'subtela',
                            idItem: st.id,
                            visaoFixar: visaoSt,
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
                        if (pEf === paiId && !visStTree.has(st.id)) {
                            visStTree.add(st.id);
                            nav.appendChild(criarFolhaSubtela(st, nivel));
                            renderSubTree(st.id, nivel + 1);
                        }
                    });
                };
                renderSubTree('', 0);
                subtelas.forEach((st) => {
                    if (!visStTree.has(st.id)) nav.appendChild(criarFolhaSubtela(st, 0));
                });
            }

            /* === 2. OBJETOS (@) === */
            const pObj = criarItemGrupoDireto(
                'objetos', '🧩', 'Objetos (@)', idsObjs.length,
                ide.visaoAtual.tipo === 'objetos' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS'),
                () => ide.navegarPara({ tipo: 'objetos', filtroSubtela: 'TODAS' }),
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.objetos),
                    mkBtnFixarRaiz({ tipo: 'objetos', filtroSubtela: 'TODAS' }, 'Objetos (@)'),
                    mkMiniAcaoArvore('+', 'Novo Objeto DOM (@_)', '#93c5fd', () => ide._iniciarNovoObjeto(ctx))
                ],
                'Clique para ver TODOS os Objetos DOM (@) do contexto',
                {
                    tipoEntidade: 'grupo_objetos',
                    visaoFixar: { tipo: 'objetos', filtroSubtela: 'TODAS' },
                    acoesExtras: [
                        { rotulo: '🧩 + Novo Objeto DOM (@)', cor: '#7dd3fc', fn: () => ide._iniciarNovoObjeto(ctx) },
                        { rotulo: '🎯 Captura Avançada (Guias/Índices)', cor: '#5eead4', fn: () => ide._abrirModalCapturaAvancadaGuia(ctx) }
                    ]
                }
            );
            nav.appendChild(pObj.el);
            if (pObj.aberto) {
                const gruposSub = [{ id: '', nome: 'Contexto', icone: '🏛️' }].concat(
                    subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' }))
                );
                gruposSub.forEach((gs) => {
                    const daSub = idsObjs.filter((id) => {
                        const sId = String(objs[id].subtelaId || '');
                        return gs.id === '' ? (!sId || sId === '__contexto__' || !idsStSet.has(sId)) : (sId === gs.id);
                    });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_obj_' + (gs.id || '__ctx__');
                    const filtroAlvo = gs.id || '__contexto__';
                    const pSo = criarNoPai(
                        chSub, gs.icone, '#' + gs.nome, daSub.length,
                        ide.visaoAtual.tipo === 'objetos' && ide.visaoAtual.filtroSubtela === filtroAlvo,
                        () => ide.navegarPara({ tipo: 'objetos', filtroSubtela: filtroAlvo }),
                        1,
                        [mkMiniAcaoArvore('▤', 'Editar os ' + daSub.length + ' objetos de #' + gs.nome + ' em lote', '#fbbf24', () => {
                            ide.abrirEditorObjetosLote(filtroAlvo, daSub, gs.nome);
                        })],
                        'Clique para listar TODOS os ' + daSub.length + ' objetos de #' + gs.nome,
                        {
                            tipoEntidade: 'grupo_objetos_sub',
                            visaoFixar: { tipo: 'objetos', filtroSubtela: filtroAlvo },
                            acoesExtras: [
                                { rotulo: `▤ Editar ${daSub.length} objetos em Lote`, cor: '#fbbf24', fn: () => ide.abrirEditorObjetosLote(filtroAlvo, daSub, gs.nome) },
                                { rotulo: `➕ Novo Objeto em #${gs.nome}`, cor: '#34d399', fn: () => ide._iniciarNovoObjeto(ctx, gs.id) }
                            ]
                        }
                    );
                    nav.appendChild(pSo.el);
                    if (pSo.aberto) {
                        daSub.forEach((idObj) => {
                            const obOff = Boolean(objs[idObj].desabilitado || objs[idObj].desativado);
                            const nSels = ide.normalizarSeletores(objs[idObj]).length;
                            const diagObj = audArv && audArv.porObjeto && audArv.porObjeto[idObj];
                            const prefAudObj = diagObj && diagObj.erros > 0 ? '⛔ ' : (diagObj && diagObj.avisos > 0 ? '⚠ ' : '');
                            const rotObj = prefAudObj + (obOff ? '🚫 ' : '') + '@' + idObj + (nSels > 1 ? ' (×' + nSels + ')' : '');
                            nav.appendChild(criarFolha(
                                rotObj,
                                ide.visaoAtual.tipo === 'editor_objeto' && ide.visaoAtual.itemId === idObj,
                                (diagObj && diagObj.erros > 0) ? '#ef4444' : (obOff ? '#64748b' : (objs[idObj]._editado ? '#fbbf24' : '#38bdf8')),
                                2,
                                () => ide.abrirItemEmAba('editor_objeto', idObj, '@' + idObj),
                                () => ide._duplicarObjetoComoBase(ctx, idObj),
                                'Clique para EDITAR @' + idObj,
                                [],
                                {
                                    tipoEntidade: 'objeto',
                                    idItem: '@' + idObj,
                                    visaoFixar: { tipo: 'editor_objeto', itemId: idObj },
                                    acoesExtras: [
                                        { rotulo: `📋 Copiar referência "@${idObj}"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro('@' + idObj, `Copiado "@${idObj}"`) },
                                        { rotulo: `📋 Copiar "obj.${idObj}"`, cor: '#7dd3fc', fn: () => ide._copiarTextoSeguro('obj.' + idObj, `Copiado "obj.${idObj}"`) }
                                    ]
                                }
                            ));
                        });
                    }
                });
            }

            /* === 3. VARIÁVEIS ($), VÍNCULOS DOM, LOCAIS & MATRIZES — CORRIGIDO: + abre formulário de verdade! === */
            const totalLocaisArv = cmds.reduce((acc, c) => acc + (Array.isArray(c && c.variaveisLocais) ? c.variaveisLocais.length : 0), 0);
            const totalVarsGen = Object.keys(pacoteVars.escalares || {}).length + (pacoteVars.vinculosDom || []).length + idsMatrizes.length;
            const pVar = criarItemGrupoDireto(
                'variaveis', '🔢', 'Variáveis ($)', totalVarsGen,
                ide.visaoAtual.tipo === 'variaveis' && (!ide.abaVariaveisAtiva || ide.abaVariaveisAtiva === 'todas'),
                () => {
                    ide.matrizSelecionadaId = '';
                    ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' });
                },
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.variaveis),
                    mkBtnFixarRaiz({ tipo: 'variaveis', abaVariaveisAtiva: 'todas' }, 'Variáveis ($)'),
                    mkMiniAcaoArvore('+', 'Nova Variável ($)', '#a3e635', () => {
                        ide.rascunhoNovaVarEscalar = { nome: 'NovaVar', valor: '', tipo: 'string' };
                        ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' });
                    })
                ],
                'Clique para ver TODAS as Variáveis ($), Vínculos DOM, Locais, Matrizes e Semáforos',
                {
                    tipoEntidade: 'grupo_variaveis',
                    visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'todas' },
                    acoesExtras: [
                        { rotulo: '➕ Nova Variável Escalar ($)', cor: '#a3e635', fn: () => { ide.rascunhoNovaVarEscalar = { nome: 'NovaVar', valor: '', tipo: 'string' }; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' }); } },
                        { rotulo: '🎯 Novo Vínculo DOM', cor: '#22d3ee', fn: () => { ide.rascunhoNovoVinculoDom = { variavel: 'NovoVinculo', objeto: Object.keys(objs)[0] || '', indice: '1', propriedade: 'Text', eventos: 'auto', aoFalhar: 'zerar', aoMudarRotina: '', transformacoes: '', regex: '' }; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' }); } }
                    ]
                }
            );
            nav.appendChild(pVar.el);
            if (pVar.aberto) {
                const totalConstsArv = (ctx && ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? Object.keys(ctx.constantesContexto).length : 0;
                nav.appendChild(criarFolha(
                    '💎 Constantes (' + totalConstsArv + ')',
                    ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'constantes',
                    '#f472b6', 1,
                    () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'constantes' }),
                    null, 'Declarar e gerenciar constantes imutáveis (💎) deste contexto', [],
                    { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'constantes' } }
                ));
                nav.appendChild(criarFolha(
                    '📦 Escalares & Listas (' + Object.keys(pacoteVars.escalares || {}).length + ')',
                    ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'escalares',
                    '#a3e635', 1,
                    () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'escalares' }),
                    null, 'Ver todas as variáveis escalares e listas ($)', [],
                    { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'escalares' } }
                ));
                nav.appendChild(criarFolha(
                    '🎯 Vínculos Objeto/Evento (' + (pacoteVars.vinculosDom || []).length + ')',
                    ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'vinculos',
                    '#22d3ee', 1,
                    () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' }),
                    null, 'Ver todos os vínculos reativos Variável <-> @Objeto', [],
                    { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'vinculos' } }
                ));
                if (!modoSimples || totalLocaisArv > 0) {
                    nav.appendChild(criarFolha(
                        '🔒 Variáveis Locais (' + totalLocaisArv + ')',
                        ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'locais',
                        '#94a3b8', 1,
                        () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'locais' }),
                        null, 'Ver variáveis locais declaradas dentro das rotinas', [],
                        { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'locais' } }
                    ));
                }
                nav.appendChild(criarFolha(
                    '📊 Matrizes 2D (' + idsMatrizes.length + ')',
                    ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'matrizes' && !ide.matrizSelecionadaId,
                    '#2dd4bf', 1,
                    () => { ide.matrizSelecionadaId = ''; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'matrizes' }); },
                    null, 'Ver todas as Matrizes 2D do contexto', [],
                    { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'matrizes' } }
                ));
                idsMatrizes.forEach((idM) => {
                    nav.appendChild(criarFolha(
                        idM + ' [' + pacoteVars.matrizes[idM].length + ']',
                        ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'matrizes' && ide.matrizSelecionadaId === idM,
                        '#34d399', 2,
                        () => { ide.matrizSelecionadaId = idM; ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'matrizes', itemId: idM }); },
                        () => ide._duplicarMatrizComoBase(ctx, idM),
                        'Clique para EDITAR a matriz ' + idM, [],
                        { tipoEntidade: 'matriz', idItem: idM, visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'matrizes', itemId: idM } }
                    ));
                });
                if (!modoSimples || ((ctx.variaveisInternasSemaforo || []).length + (ctx.variaveisGlobaisAssociadas || []).length) > 0) {
                    nav.appendChild(criarFolha(
                        '🚦 Semáforos & Globais (' + ((ctx.variaveisInternasSemaforo || []).length + (ctx.variaveisGlobaisAssociadas || []).length) + ')',
                        ide.visaoAtual.tipo === 'variaveis' && ide.abaVariaveisAtiva === 'semaforos',
                        '#c084fc', 1,
                        () => ide.navegarPara({ tipo: 'variaveis', abaVariaveisAtiva: 'semaforos' }),
                        null, 'Gerenciar Semáforos e Variáveis Globais associadas', [],
                        { tipoEntidade: 'variaveis_sub', visaoFixar: { tipo: 'variaveis', abaVariaveisAtiva: 'semaforos' } }
                    ));
                }
            }

            /* === 4. EVENTOS (%) === */
            const pEvCat = criarItemGrupoDireto(
                'eventos', '🔔', 'Eventos (%)', evsCtx.length,
                ide.visaoAtual.tipo === 'eventos' && !ide.rascunhoEvento,
                () => {
                    ide.rascunhoEvento = null;
                    ide.navegarPara({ tipo: 'eventos', filtroSubtela: 'TODAS', itemId: null });
                },
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.eventos),
                    mkBtnFixarRaiz({ tipo: 'eventos' }, 'Eventos (%)'),
                    mkMiniAcaoArvore('+', 'Novo Evento (%)', '#34d399', () => {
                        const st0 = subtelas[0] ? subtelas[0].id : '';
                        ide.rascunhoEvento = {
                            _origId: '', id: 'NovoEvento', nome: '',
                            alvoTipo: st0 ? 'janela' : 'contexto', subtelaId: st0, objetoId: '',
                            tipoEvento: 'abertura', eventoPaiId: '', modoExecucao: 'sequencial', comandos: [], ativo: true
                        };
                        ide.navegarPara({ tipo: 'eventos', filtroSubtela: 'TODAS' });
                    })
                ],
                'Clique para listar TODOS os Eventos (%) do contexto',
                {
                    tipoEntidade: 'grupo_eventos',
                    visaoFixar: { tipo: 'eventos' },
                    acoesExtras: [
                        { rotulo: '🔔 + Novo Evento (%)', cor: '#34d399', fn: () => { const st0 = subtelas[0] ? subtelas[0].id : ''; ide.rascunhoEvento = { _origId: '', id: 'NovoEvento', nome: '', alvoTipo: st0 ? 'janela' : 'contexto', subtelaId: st0, objetoId: '', tipoEvento: 'abertura', eventoPaiId: '', modoExecucao: 'sequencial', comandos: [], ativo: true }; ide.navegarPara({ tipo: 'eventos', filtroSubtela: 'TODAS' }); } }
                    ]
                }
            );
            nav.appendChild(pEvCat.el);
            if (pEvCat.aberto && evsCtx.length > 0) {
                const idsEvSet = new Set(evsCtx.map((e) => e.id));
                const visitEvTree = new Set();
                const renderEvTree = (paiId, nivel) => {
                    evsCtx.forEach((ev) => {
                        const pEf = (ev.eventoPaiId && idsEvSet.has(ev.eventoPaiId) && ev.eventoPaiId !== ev.id) ? ev.eventoPaiId : '';
                        if (pEf === paiId && !visitEvTree.has(ev.id)) {
                            visitEvTree.add(ev.id);
                            const alvoTxt = ev.alvoTipo === 'objeto'
                                ? ('@' + (ev.objetoId || 'Obj'))
                                : (ev.alvoTipo === 'janela' ? ('#' + (ide._obterNomeJanelaSubtela(ctx, ev.subtelaId) || ev.subtelaId || 'Win')) : '#Contexto');
                            const diagEv = audArv && audArv.porEvento && audArv.porEvento[ev.id];
                            const prefAudEv = diagEv && diagEv.erros > 0 ? '⛔ ' : (diagEv && diagEv.avisos > 0 ? '⚠ ' : '');
                            const rotEv = (nivel > 0 ? '↳ ' : '') + prefAudEv + '%' + (ev.nome || ev.id) + ' (' + alvoTxt + ':' + (ev.tipoEvento || '') + ')';
                            nav.appendChild(criarFolha(
                                rotEv,
                                ide.visaoAtual.tipo === 'eventos' && ide.rascunhoEvento && ide.rascunhoEvento._origId === ev.id,
                                ev.ativo !== false ? '#34d399' : '#64748b',
                                1 + nivel,
                                () => {
                                    ide.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id });
                                    ide.navegarPara({ tipo: 'eventos', itemId: ev.id });
                                },
                                () => ide._duplicarEventoComoBase(ctx, ev),
                                'Clique para EDITAR o evento %' + (ev.nome || ev.id),
                                [],
                                {
                                    tipoEntidade: 'evento',
                                    idItem: '%' + (ev.nome || ev.id),
                                    visaoFixar: { tipo: 'eventos', itemId: ev.id },
                                    acoesExtras: [
                                        { rotulo: `📋 Copiar "%${ev.nome || ev.id}"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro('%' + (ev.nome || ev.id), `Copiado "%${ev.nome || ev.id}"`) }
                                    ]
                                }
                            ));
                            renderEvTree(ev.id, nivel + 1);
                        }
                    });
                };
                renderEvTree('', 0);
            }

            /* === 5. COMANDOS / FUNÇÕES () === */
            const pFlux = criarItemGrupoDireto(
                'comandos', '⚡', 'Comandos ()', cmdsFiltrados.length,
                ide.visaoAtual.tipo === 'comandos' && (!ide.visaoAtual.filtroSubtela || ide.visaoAtual.filtroSubtela === 'TODAS'),
                () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: 'TODAS' }),
                [
                    mkBadgeAud(audArv && audArv.porCategoria && audArv.porCategoria.comandos),
                    mkBtnFixarRaiz({ tipo: 'comandos', filtroSubtela: 'TODAS' }, 'Comandos ()'),
                    mkMiniAcaoArvore('+', 'Novo Comando / Função ()', '#c4b5fd', () => ide._iniciarNovoComando(ctx, 'manual'))
                ],
                'Clique para listar TODOS os Comandos e Funções () do contexto',
                {
                    tipoEntidade: 'grupo_comandos',
                    visaoFixar: { tipo: 'comandos', filtroSubtela: 'TODAS' },
                    acoesExtras: [
                        { rotulo: '⚡ + Novo Comando / Função ()', cor: '#818cf8', fn: () => ide._iniciarNovoComando(ctx, 'manual') }
                    ]
                }
            );
            nav.appendChild(pFlux.el);
            if (pFlux.aberto) {
                const gruposCmd = [{ id: '', nome: 'Contexto', icone: '🏛️' }].concat(
                    subtelas.map((s) => ({ id: s.id, nome: s.nome || s.id, icone: s.tipoContainer === 'iframe' ? '🪟' : '📍' }))
                );
                gruposCmd.forEach((gc) => {
                    const daSub = cmdsFiltrados.filter((c) => {
                        const sid = String((c && c.subtelaId) || '');
                        return gc.id === '' ? (!sid || sid === '__contexto__' || !idsStSet.has(sid)) : (sid === gc.id);
                    });
                    if (daSub.length === 0) return;
                    const chSub = 'sub_cmd_' + (gc.id || '__ctx__');
                    const filtroSubAlvo = gc.id || '__contexto__';
                    const pSc = criarNoPai(
                        chSub, gc.icone, '#' + gc.nome, daSub.length,
                        ide.visaoAtual.tipo === 'comandos' && ide.visaoAtual.filtroSubtela === filtroSubAlvo,
                        () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: filtroSubAlvo }),
                        1,
                        [],
                        'Clique para listar TODOS os ' + daSub.length + ' comandos de #' + gc.nome,
                        {
                            tipoEntidade: 'grupo_comandos_sub',
                            visaoFixar: { tipo: 'comandos', filtroSubtela: filtroSubAlvo },
                            acoesExtras: [
                                { rotulo: `⚡ + Novo Comando em #${gc.nome}`, cor: '#818cf8', fn: () => ide._iniciarNovoComando(ctx, 'manual') }
                            ]
                        }
                    );
                    nav.appendChild(pSc.el);
                    if (pSc.aberto) {
                        daSub.forEach((c) => {
                            const nPassos = Array.isArray(c.passos) ? c.passos.length : 0;
                            const diagCmd = audArv && audArv.porComando && audArv.porComando[c.id];
                            const prefAudCmd = diagCmd && diagCmd.erros > 0 ? '⛔ ' : (diagCmd && diagCmd.avisos > 0 ? '⚠ ' : '');
                            const fnBase = String(c.id || c.nomePad || c.nome).replace(/\(\)\s*$/, '');
                            const rotC = prefAudCmd + fnBase + '()' + (nPassos > 0 ? ' [' + nPassos + ']' : '');
                            nav.appendChild(criarFolha(
                                rotC,
                                ide.visaoAtual.tipo === 'editor_comando' && ide.visaoAtual.itemId === c.id,
                                (diagCmd && diagCmd.erros > 0) ? '#ef4444' : ((diagCmd && diagCmd.avisos > 0) ? '#f59e0b' : (c._editado ? '#fbbf24' : '#818cf8')),
                                2,
                                () => ide.abrirItemEmAba('editor_comando', c.id, fnBase),
                                () => ide._duplicarComandoComoBase(ctx, c),
                                ((c.nome && c.nome !== fnBase ? (c.nome + ' — ') : '') + (c.descricao || ('Clique para EDITAR ' + fnBase + '()'))),
                                [],
                                {
                                    tipoEntidade: 'comando',
                                    idItem: fnBase + '()',
                                    visaoFixar: { tipo: 'editor_comando', itemId: c.id },
                                    acoesExtras: [
                                        { rotulo: `💻 Abrir no Editor de Código`, cor: '#7dd3fc', fn: () => { ide.modoEditorComando = 'codigo'; ide.abrirItemEmAba('editor_comando', c.id, fnBase); } },
                                        { rotulo: `🔀 Abrir no Fluxograma Visual`, cor: '#c4b5fd', fn: () => { ide.modoEditorComando = 'visual'; ide.abrirItemEmAba('editor_comando', c.id, fnBase); } },
                                        { rotulo: `📋 Copiar chamada "${fnBase}()"`, cor: '#6ee7b7', fn: () => ide._copiarTextoSeguro(fnBase + '()', `Copiado "${fnBase}()"`) }
                                    ]
                                }
                            ));
                        });
                    }
                });
            }

            /* === 6. PROJETO & RECURSOS === */
            addSecaoArvore('Projeto & Recursos');

            const telasDlg = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const idsDlgs = Object.keys(telasDlg);
            const chamDlgs = ide._coletarDialogosChamadosRotinas(ctx);
            const criarNovoDialogoRapido = async () => {
                if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
                const novoId = 'dlg_' + Date.now().toString(36).slice(-4);
                ctx.telasDialogo[novoId] = {
                    id: novoId, titulo: 'Novo Diálogo (' + novoId + ')', compacta: true,
                    botoes: ['OK', 'Cancelar'],
                    campos: [{ variavel: 'v_Opcao', tipo: 'text', rotulo: 'Valor', opcoes: [], grupo: 'Geral' }]
                };
                ide.dialogoSelecionadoId = novoId;
                ide.nosExpandidos.dialogos = true;
                await ide._salvarTelasDialogoContexto(ctx, 'Diálogo "' + novoId + '" criado.');
                ide.navegarPara({ tipo: 'dialogos', itemId: novoId, dialogoSelecionadoId: novoId });
            };
            const pDlg = criarItemGrupoDireto(
                'dialogos', '💬', 'Diálogos', idsDlgs.length + chamDlgs.length,
                ide.visaoAtual.tipo === 'dialogos' && !ide.dialogoSelecionadoId,
                () => {
                    ide.dialogoSelecionadoId = '';
                    ide.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: '' });
                },
                [
                    mkBtnFixarRaiz({ tipo: 'dialogos', dialogoSelecionadoId: '' }, 'Diálogos'),
                    mkMiniAcaoArvore('+', 'Novo Diálogo', '#f472b6', criarNovoDialogoRapido)
                ],
                'Clique para ver TODOS os Diálogos do contexto',
                {
                    tipoEntidade: 'grupo_dialogos',
                    visaoFixar: { tipo: 'dialogos', dialogoSelecionadoId: '' },
                    acoesExtras: [{ rotulo: '💬 + Novo Diálogo', cor: '#f472b6', fn: criarNovoDialogoRapido }]
                }
            );
            nav.appendChild(pDlg.el);
            if (pDlg.aberto) {
                idsDlgs.forEach((idD) => {
                    const defD = telasDlg[idD] || {};
                    nav.appendChild(criarFolha(
                        (defD.titulo || idD) + ' [' + idD + ']',
                        ide.visaoAtual.tipo === 'dialogos' && ide.dialogoSelecionadoId === idD,
                        '#f472b6', 1,
                        () => {
                            ide.dialogoSelecionadoId = idD;
                            ide.navegarPara({ tipo: 'dialogos', itemId: idD, dialogoSelecionadoId: idD });
                        },
                        () => ide._duplicarDialogoComoBase(ctx, idD),
                        'Clique para EDITAR o diálogo ' + idD,
                        [],
                        {
                            tipoEntidade: 'dialogo',
                            idItem: idD,
                            visaoFixar: { tipo: 'dialogos', itemId: idD, dialogoSelecionadoId: idD }
                        }
                    ));
                });
                nav.appendChild(criarFolha(
                    '📋 Chamadas em Execução (' + chamDlgs.length + ')',
                    ide.visaoAtual.tipo === 'dialogos' && !ide.dialogoSelecionadoId,
                    '#fbbf24', 1,
                    () => {
                        ide.dialogoSelecionadoId = '';
                        ide.navegarPara({ tipo: 'dialogos', dialogoSelecionadoId: '' });
                    },
                    null, 'Ver todas as chamadas dialog.* nas rotinas', [],
                    { tipoEntidade: 'dialogos_chamadas', visaoFixar: { tipo: 'dialogos', dialogoSelecionadoId: '' } }
                ));
            }

            const paramsInitCtx = (ctx && ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {};
            const qtdParamsInit = Object.keys(paramsInitCtx.variaveisIniciais || {}).length;
            nav.appendChild(criarFolha(
                '🎛️ Parâmetros Iniciais',
                ide.visaoAtual.tipo === 'parametros_iniciais',
                '#38bdf8', 0,
                () => ide.navegarPara({ tipo: 'parametros_iniciais' }),
                null, 'Configurar parâmetros iniciais do contexto',
                [mkBtnFixarRaiz({ tipo: 'parametros_iniciais' }, 'Parâmetros')],
                { tipoEntidade: 'parametros', qtd: qtdParamsInit > 0 ? qtdParamsInit : null, visaoFixar: { tipo: 'parametros_iniciais' } }
            ));

            nav.appendChild(criarFolha(
                '⚙️ Configurações',
                ide.visaoAtual.tipo === 'configuracoes_ctx',
                '#fbbf24', 0,
                () => ide.navegarPara({ tipo: 'configuracoes_ctx' }),
                null, 'Abrir configurações do contexto',
                [mkBtnFixarRaiz({ tipo: 'configuracoes_ctx' }, 'Configurações')],
                { tipoEntidade: 'configuracoes', visaoFixar: { tipo: 'configuracoes_ctx' } }
            ));

            /* === 7. ENGENHARIA, COMPILADOR & DEBUG (+ `💡 Erros` condicional, visível sempre que houver qualquer problema) === */
            const diagAgrupArv = (typeof ide._agruparProblemasAuditoriaContexto === 'function')
                ? ide._agruparProblemasAuditoriaContexto(ctx, false)
                : { totalErros: 0, totalAvisos: 0, totalGeral: 0, categoriasComProblemas: [] };
            const temProblemasDiag = diagAgrupArv.totalGeral > 0;

            if (!modoSimples || temProblemasDiag) {
                addSecaoArvore('Engenharia & Debug');

                /* ADR-091 / UX-81: Item `💡 Erros` aparece SOMENTE quando existir pelo menos 1 erro/aviso abaixo dele */
                if (temProblemasDiag) {
                    const corErrNo = diagAgrupArv.totalErros > 0 ? '#f87171' : '#fbbf24';
                    const pErr = criarItemGrupoDireto(
                        'eng_erros',
                        '💡',
                        'Erros',
                        diagAgrupArv.totalGeral,
                        ide.visaoAtual.tipo === 'erros_auditoria' && (!ide.filtroCategoriaErros || ide.filtroCategoriaErros === 'todas'),
                        () => {
                            ide.filtroCategoriaErros = 'todas';
                            ide.navegarPara({ tipo: 'erros_auditoria' });
                        },
                        [
                            mkBadgeAud({ erros: diagAgrupArv.totalErros, avisos: diagAgrupArv.totalAvisos }),
                            mkBtnFixarRaiz({ tipo: 'erros_auditoria' }, 'Erros')
                        ],
                        `${diagAgrupArv.totalErros} erro(s) e ${diagAgrupArv.totalAvisos} aviso(s) agrupados — clique para abrir o diagnóstico completo com instruções de correção`,
                        { tipoEntidade: 'erros_auditoria', visaoFixar: { tipo: 'erros_auditoria' } }
                    );
                    if (pErr && pErr.el) {
                        pErr.el.style.color = corErrNo;
                        pErr.el.style.borderLeft = '2px solid ' + corErrNo;
                    }
                    nav.appendChild(pErr.el);
                    if (pErr.aberto) {
                        diagAgrupArv.categoriasComProblemas.forEach((grpE) => {
                            const qErrG = grpE.itens.filter((x) => x.severidade !== 'aviso').length;
                            const qAvG = grpE.itens.length - qErrG;
                            const sufixoG = qErrG > 0 ? `${qErrG}⛔${qAvG > 0 ? ' ' + qAvG + '⚠' : ''}` : `${qAvG}⚠`;
                            nav.appendChild(criarFolha(
                                `${grpE.icone} ${grpE.titulo} (${sufixoG})`,
                                ide.visaoAtual.tipo === 'erros_auditoria' && ide.filtroCategoriaErros === grpE.id,
                                qErrG > 0 ? '#fca5a5' : '#fde68a',
                                1,
                                () => {
                                    ide.filtroCategoriaErros = grpE.id;
                                    ide.navegarPara({ tipo: 'erros_auditoria' });
                                },
                                null,
                                `Filtrar ${grpE.itens.length} diagnóstico(s) em ${grpE.titulo}`,
                                [],
                                { tipoEntidade: 'erros_auditoria_cat', visaoFixar: { tipo: 'erros_auditoria' } }
                            ));
                        });
                    }
                }
            }

            if (!modoSimples) {

                const qtdFsmCtx = (ctx && Array.isArray(ctx.statecharts)) ? ctx.statecharts.length : 0;
                nav.appendChild(criarFolha(
                    '🔀 Statecharts & Signals',
                    ide.visaoAtual.tipo === 'statecharts_signals',
                    '#c4b5fd', 0,
                    () => ide.navegarPara({ tipo: 'statecharts_signals' }),
                    null, 'Abrir painel de Statecharts e Signals',
                    [mkBtnFixarRaiz({ tipo: 'statecharts_signals' }, 'Statecharts')],
                    { tipoEntidade: 'statecharts', qtd: qtdFsmCtx > 0 ? qtdFsmCtx : null, visaoFixar: { tipo: 'statecharts_signals' } }
                ));

                nav.appendChild(criarFolha(
                    '🧬 IR/AST, WIT & Runtime',
                    ide.visaoAtual.tipo === 'pipeline_compilador',
                    '#34d399', 0,
                    () => ide.navegarPara({ tipo: 'pipeline_compilador' }),
                    null, 'Pipeline de 7 etapas, Autômatos, IR Tipada Nível 2, Motor Híbrido (Modo 1/2), Depurador Ao Vivo e Paralelismo Mestre-Escravo',
                    [mkBtnFixarRaiz({ tipo: 'pipeline_compilador' }, 'IR/AST, WIT & Runtime')],
                    { tipoEntidade: 'pipeline', visaoFixar: { tipo: 'pipeline_compilador' } }
                ));

                nav.appendChild(criarFolha(
                    '⏪ Time-Travel & Traces',
                    ide.visaoAtual.tipo === 'timetravel_traces',
                    '#38bdf8', 0,
                    () => ide.navegarPara({ tipo: 'timetravel_traces' }),
                    null, 'Depuração temporal, linha do tempo de latência, failbacks e Auto-Cura em 1 clique',
                    [mkBtnFixarRaiz({ tipo: 'timetravel_traces' }, 'Time-Travel')],
                    { tipoEntidade: 'timetravel', visaoFixar: { tipo: 'timetravel_traces' } }
                ));

                /* Ramo 1: Camadas da Linguagem Marca (todos os 7 niveis ate runtime e pos-runtime) */
                const pCam = criarItemGrupoDireto(
                    'eng_camadas_linguagem',
                    '🏗️',
                    'Camadas da Linguagem',
                    7,
                    ide.visaoAtual.tipo === 'eng_camadas_linguagem' && !ide.filtroCamadaEng,
                    () => {
                        ide.filtroCamadaEng = '';
                        ide.navegarPara({ tipo: 'eng_camadas_linguagem' });
                    },
                    [mkBtnFixarRaiz({ tipo: 'eng_camadas_linguagem' }, 'Camadas')],
                    'Auditoria ao vivo dos 7 níveis/camadas da linguagem Marca até o runtime e pós-runtime',
                    { tipoEntidade: 'eng_camadas_linguagem', visaoFixar: { tipo: 'eng_camadas_linguagem' } }
                );
                nav.appendChild(pCam.el);
                if (pCam.aberto) {
                    const camadasLista = [
                        { id: '0_specs', titulo: '0. Specs & JSON Canônico', cor: '#94a3b8' },
                        { id: '1_parser', titulo: '1. Lexer / Normalizador / Parser', cor: '#60a5fa' },
                        { id: '2_ir_ast', titulo: '2. Semântico / IR / Transpilador / AST', cor: '#34d399' },
                        { id: '3_wit', titulo: '3. Contratos WIT / WebIDL', cor: '#a78bfa' },
                        { id: '4_motor', titulo: '4. Runtime - Motor de Fluxo', cor: '#fbbf24' },
                        { id: '5_reativo', titulo: '5. Runtime - Observador & Pipes', cor: '#f472b6' },
                        { id: '6_pos_runtime', titulo: '6. Pós-Runtime - IPC & Studio', cor: '#38bdf8' }
                    ];
                    camadasLista.forEach((cam) => {
                        nav.appendChild(criarFolha(
                            cam.titulo,
                            ide.visaoAtual.tipo === 'eng_camadas_linguagem' && ide.filtroCamadaEng === cam.id,
                            cam.cor,
                            1,
                            () => {
                                ide.filtroCamadaEng = cam.id;
                                ide.navegarPara({ tipo: 'eng_camadas_linguagem' });
                            },
                            null,
                            `Inspecionar status atual de ${cam.titulo}`,
                            [],
                            { tipoEntidade: 'eng_camada_item', visaoFixar: { tipo: 'eng_camadas_linguagem' } }
                        ));
                    });
                }

                /* Ramo 2: Modulos do Sistema (Health, Watchdog, Comunicacao IPC, Observer, Monitor) */
                const pMod = criarItemGrupoDireto(
                    'eng_modulos_sistema',
                    '🛡️',
                    'Módulos do Sistema',
                    5,
                    ide.visaoAtual.tipo === 'eng_modulos_sistema' && !ide.filtroModuloSist,
                    () => {
                        ide.filtroModuloSist = '';
                        ide.navegarPara({ tipo: 'eng_modulos_sistema' });
                    },
                    [mkBtnFixarRaiz({ tipo: 'eng_modulos_sistema' }, 'Módulos')],
                    'Status online de Health, Watchdog, Comunicação IPC, Observer e Monitor Global',
                    { tipoEntidade: 'eng_modulos_sistema', visaoFixar: { tipo: 'eng_modulos_sistema' } }
                );
                nav.appendChild(pMod.el);
                if (pMod.aberto) {
                    const modulosLista = [
                        { id: 'health', titulo: '❤️ Health Central', cor: '#f87171' },
                        { id: 'watchdog', titulo: '🐕 Watchdog Paralelo', cor: '#fbbf24' },
                        { id: 'comunicacao', titulo: '📡 Comunicação & IPC', cor: '#38bdf8' },
                        { id: 'observer', titulo: '👁️ Barramento Observer', cor: '#c084fc' },
                        { id: 'monitor', titulo: '📊 Monitor Global', cor: '#34d399' }
                    ];
                    modulosLista.forEach((mod) => {
                        nav.appendChild(criarFolha(
                            mod.titulo,
                            ide.visaoAtual.tipo === 'eng_modulos_sistema' && ide.filtroModuloSist === mod.id,
                            mod.cor,
                            1,
                            () => {
                                ide.filtroModuloSist = mod.id;
                                ide.navegarPara({ tipo: 'eng_modulos_sistema' });
                            },
                            null,
                            `Consultar status online de ${mod.titulo}`,
                            [],
                            { tipoEntidade: 'eng_modulo_item', visaoFixar: { tipo: 'eng_modulos_sistema' } }
                        ));
                    });
                }
            }

            return nav;
        }

        renderizarArvoreLateral(ctx) {
            return this._renderizarArvoreLateral(ctx);
        }
    }

    return JusGovStudioArvore;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_arvore";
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
            origem: "src/mod-automate/automate-studio-arvore.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
