/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-timetravel.js
- Hash: 01021b1f0c20fbe9cdd5863a26590e3f
- Sign: 7f2d76fcbbd563420fe26d359e4206595122b713d5b0984b1dd9a9c98f0c59f7
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-timetravel.js
 * - Classe Exportada: JusGovStudioTimeTravel (window.JusGovStudioTimeTravel)
 * - Métodos Públicos: renderizarPainelTimeTravel(ctx), pararReproducao()
 * - Responsabilidade: Interface visual genérica de Depuração Temporal (Time-Travel Debugging),
 *   Linha do Tempo Waterfall de Latência por Span, Auditoria de Failbacks (P1..P4) e Aplicação
 *   em 1 Clique de Sugestões de Auto-Cura de Seletores no Studio.
 * - Regras / Seções: ADR-029, ARQ-30, ADR-028 (1 classe por arquivo, zero innerHTML)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioTimeTravel = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Helper de criação DOM integrado ao tradutor de temas claro/escuro do Studio */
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

    /* Formata valor de variável para exibição segura e compacta no inspetor temporal */
    function formatarValorSnapshot(val) {
        if (val === undefined) return 'undefined';
        if (val === null) return 'null';
        if (typeof val === 'string') return `"${val}"`;
        if (typeof val === 'number' || typeof val === 'boolean') return String(val);
        try {
            const j = JSON.stringify(val);
            return j.length > 140 ? (j.slice(0, 137) + '...') : j;
        } catch (_) {
            return String(val);
        }
    }

    /* Classe dedicada ao painel visual Time-Travel Debugging, Traces, Failbacks e Auto-Cura (ARQ-30) */
    class JusGovStudioTimeTravel {
        constructor(hostIde) {
            this.ide = hostIde;
            this._debuggerLocal = (typeof window !== 'undefined' && typeof window.JusGovAutomateReplayDebugger === 'function')
                ? new window.JusGovAutomateReplayDebugger()
                : null;
            this._listaTraces = [];
            this._traceSelecionadoId = '';
            this._traceCompleto = null;
            this._indicePassoAtual = 0;
            this._filtroStatus = 'todos';
            this._buscaTrace = '';
            this._buscaVariavel = '';
            this._alertasAutoCuraMonitor = [];
            this._timerPlay = null;
            this._reproduzindo = false;
            this._carregando = false;
            this._carregadoAoMenosUmaVez = false;
        }

        /* Interrompe reprodução automática do scrubber se ativa */
        pararReproducao() {
            if (this._timerPlay) {
                clearInterval(this._timerPlay);
                this._timerPlay = null;
            }
            this._reproduzindo = false;
        }

        /* Consulta traces no Service Worker (origem da extensão) com fallback para IndexedDB local */
        async _carregarDadosRemotosELocais(ctx) {
            if (this._carregando) return;
            this._carregando = true;
            try {
                const mapaResumos = new Map();
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const rSw = await new Promise((resolve) => {
                        try {
                            chrome.runtime.sendMessage({ acao: 'AUTOMATE_REPLAY_LISTAR_TRACES', filtroStatus: 'todos', limite: 40 }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                                resolve(resp || null);
                            });
                        } catch (_) { resolve(null); }
                    });
                    if (rSw && Array.isArray(rSw.traces)) {
                        rSw.traces.forEach((t) => { if (t && t.traceId) mapaResumos.set(t.traceId, t); });
                    }
                    const rSaude = await new Promise((resolve) => {
                        try {
                            chrome.runtime.sendMessage({ acao: 'AUTOMATE_MONITOR_OBTER_SAUDE' }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                                resolve(resp || null);
                            });
                        } catch (_) { resolve(null); }
                    });
                    const obsS = rSaude && rSaude.saude && rSaude.saude.observabilidade;
                    this._alertasAutoCuraMonitor = (obsS && Array.isArray(obsS.alertasAutoCura)) ? obsS.alertasAutoCura : [];
                }

                if (this._debuggerLocal) {
                    const locais = await this._debuggerLocal.listarTraces({ limite: 40 });
                    locais.forEach((t) => { if (t && t.traceId && !mapaResumos.has(t.traceId)) mapaResumos.set(t.traceId, t); });
                }

                this._listaTraces = Array.from(mapaResumos.values()).sort((a, b) => Number(b.tsInicio || 0) - Number(a.tsInicio || 0));
                if (!this._traceSelecionadoId && this._listaTraces.length > 0) {
                    const doCtx = ctx ? this._listaTraces.find((t) => t.contextoId === ctx.id) : null;
                    this._traceSelecionadoId = (doCtx || this._listaTraces[0]).traceId;
                }
                if (this._traceSelecionadoId) {
                    await this._carregarTraceCompleto(this._traceSelecionadoId);
                } else {
                    this._traceCompleto = null;
                }
            } finally {
                this._carregando = false;
                this._carregadoAoMenosUmaVez = true;
                if (this.ide && typeof this.ide.renderizar === 'function') this.ide.renderizar();
            }
        }

        /* Obtém trace integral por traceId (SW prioritário -> IndexedDB local) */
        async _carregarTraceCompleto(traceId) {
            if (!traceId) { this._traceCompleto = null; return null; }
            let tr = null;
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                const rSw = await new Promise((resolve) => {
                    try {
                        chrome.runtime.sendMessage({ acao: 'AUTOMATE_REPLAY_OBTER_TRACE', traceId }, (resp) => {
                            if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                            resolve(resp || null);
                        });
                    } catch (_) { resolve(null); }
                });
                if (rSw && rSw.trace) tr = rSw.trace;
            }
            if (!tr && this._debuggerLocal) {
                tr = await this._debuggerLocal.obterTrace(traceId);
            }
            this._traceCompleto = tr;
            const maxIdx = (tr && Array.isArray(tr.passos) && tr.passos.length > 0) ? (tr.passos.length - 1) : 0;
            if (this._indicePassoAtual > maxIdx) this._indicePassoAtual = maxIdx;
            return tr;
        }

        /* Aplica em 1 clique um seletor resiliente sugerido pela Auto-Cura diretamente no objeto do Studio */
        async _aplicarSugestaoAutoCuraEmUmClique(ctx, sugestao) {
            const ide = this.ide;
            if (!ide || !ctx || !sugestao || !sugestao.objetoId || !sugestao.seletorSugerido) return;
            const idObj = String(sugestao.objetoId).replace(/^@_?/, '').trim();
            const selNovo = String(sugestao.seletorSugerido).trim();
            if (!idObj || !selNovo) return;

            const objsCtx = ide.obterObjetosContexto(ctx) || {};
            const base = objsCtx[idObj] ? JSON.parse(JSON.stringify(objsCtx[idObj])) : {
                id: idObj, contextoId: ctx.id, subtelaId: '', tipo: 'CSS', seletor: selNovo, seletores: [], descricao: 'Atualizado via Auto-Cura'
            };
            const selsAtuais = typeof ide.normalizarSeletores === 'function'
                ? ide.normalizarSeletores(base)
                : (Array.isArray(base.seletores) ? base.seletores : (base.seletor ? [{ tipo: base.tipo || 'CSS', expressao: base.seletor }] : []));

            const tipoNovo = (selNovo.startsWith('/') || selNovo.startsWith('(')) ? 'XPATH' : 'CSS';
            const semDuplicado = selsAtuais.filter((s) => s && String(s.expressao || '').trim() !== selNovo);
            const novaLista = [{ tipo: tipoNovo, expressao: selNovo, desabilitado: false }].concat(semDuplicado);

            ide.objetosUsuario[idObj] = Object.assign({}, base, {
                contextoId: ctx.id,
                tipo: tipoNovo,
                seletor: selNovo,
                seletores: novaLista
            });
            delete ide.objetosUsuario[idObj]._id;
            delete ide.objetosUsuario[idObj]._origem;
            delete ide.objetosUsuario[idObj]._editado;
            if (ide.cacheRascunhosObj) delete ide.cacheRascunhosObj[idObj];

            sugestao._aplicado = true;
            await ide.persistirTudo(`Auto-Cura aplicada em 1 clique: @${idObj} promovido para "${selNovo}"!`);
        }

        /* Renderiza o painel completo de Time-Travel Debugging, Waterfall e Auto-Cura */
        renderizarPainelTimeTravel(ctx) {
            const ide = this.ide;
            if (!this._carregadoAoMenosUmaVez && !this._carregando) {
                this._carregarDadosRemotosELocais(ctx);
            }

            const wrap = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            /* 1) Cabeçalho e barra de ações */
            const topo = dom('div', {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
                padding: '6px 9px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '7px'
            });
            const esqT = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esqT.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '⏪ Time-Travel Debugging · Linha do Tempo de Traces & Failbacks'));
            esqT.appendChild(dom('span', { fontSize: '10.5px', color: '#94a3b8' }, `${this._listaTraces.length} trace(s) gravado(s)`));

            const dirT = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
            dirT.appendChild(ide._btnIde('↻ Atualizar', '#1e293b', '#e2e8f0', () => this._carregarDadosRemotosELocais(ctx)));
            dirT.appendChild(ide._btnIde('▶ Simular Trace', '#0284c7', '#ffffff', async () => {
                if (!this._debuggerLocal) return;
                const ctxEnriq = Object.assign({}, ctx, { repositorioObjetos: ide.obterObjetosContexto(ctx) });
                const demo = this._debuggerLocal.gerarTraceDemonstracao(ctxEnriq);
                await this._debuggerLocal.salvarTraceRecebido(demo);
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try { chrome.runtime.sendMessage({ acao: 'AUTOMATE_REPLAY_SALVAR_TRACE', trace: demo }, () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
                }
                this._traceSelecionadoId = demo.traceId;
                this._traceCompleto = demo;
                this._indicePassoAtual = 1;
                await this._carregarDadosRemotosELocais(ctx);
                ide.avisoTexto = 'Trace de demonstração gerado! Use o controle deslizante ou clique nas barras da linha do tempo.';
                ide.avisoTipo = 'ok';
                ide.renderizar();
            }));
            if (this._traceCompleto) {
                dirT.appendChild(ide._btnIde('⬇ Exportar Trace', '#334155', '#e2e8f0', () => {
                    const blob = new Blob([JSON.stringify(this._traceCompleto, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `trace-${this._traceCompleto.traceId}.json`;
                    document.body.appendChild(a); a.click(); document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                }));
            }
            dirT.appendChild(ide._btnIde('🗑️ Limpar', '#7f1d1d', '#fecaca', async () => {
                this.pararReproducao();
                if (this._debuggerLocal) await this._debuggerLocal.limparTraces('');
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    await new Promise((res) => {
                        try { chrome.runtime.sendMessage({ acao: 'AUTOMATE_REPLAY_LIMPAR' }, () => { if (chrome.runtime) void chrome.runtime.lastError; res(); }); } catch (_) { res(); }
                    });
                }
                this._listaTraces = [];
                this._traceSelecionadoId = '';
                this._traceCompleto = null;
                this._indicePassoAtual = 0;
                ide.renderizar();
            }));
            topo.append(esqT, dirT);
            wrap.appendChild(topo);

            /* 2) Faixa de filtros rápidos + estatísticas globais de failbacks */
            const barraFiltros = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            const grpPills = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            [
                ['todos', 'Todos'], ['sucesso', '✓ Sucesso'], ['failback', '🛟 Com Failback'],
                ['erro', '✗ Com Erro'], ['autocura', '🩹 Auto-Cura']
            ].forEach(([val, rot]) => {
                grpPills.appendChild(ide._btnIde(rot, this._filtroStatus === val ? '#2563eb' : '#1e293b', '#ffffff', () => {
                    this._filtroStatus = val;
                    ide.renderizar();
                }));
            });
            const inpBusca = dom('input', {
                padding: '3px 7px', borderRadius: '4px', border: '1px solid #334155',
                background: '#020617', color: '#f8fafc', fontSize: '11px', minWidth: '185px'
            });
            inpBusca.placeholder = '🔍 Filtrar rotina ou traceId...';
            inpBusca.value = this._buscaTrace;
            inpBusca.dataset.ideFocusId = 'busca-timetravel';
            inpBusca.addEventListener('input', () => { this._buscaTrace = inpBusca.value; ide.renderizar(); });
            barraFiltros.append(grpPills, inpBusca);
            wrap.appendChild(barraFiltros);

            /* 3) Grade Mestre-Detalhe: Lista de Traces (esq) + Depurador Temporal & Waterfall (dir) */
            const qTr = this._buscaTrace.trim().toLowerCase();
            const tracesVisiveis = this._listaTraces.filter((t) => {
                if (this._filtroStatus === 'erro' && t.status !== 'erro') return false;
                if (this._filtroStatus === 'sucesso' && t.status !== 'sucesso') return false;
                if (this._filtroStatus === 'failback' && !(t.totalFailbacks > 0)) return false;
                if (this._filtroStatus === 'autocura' && !(t.totalAutoCura > 0)) return false;
                if (!qTr) return true;
                return String(t.rotinaNome || '').toLowerCase().includes(qTr) ||
                    String(t.traceId || '').toLowerCase().includes(qTr) ||
                    String(t.contextoId || '').toLowerCase().includes(qTr);
            });

            const grade = dom('div', {
                display: 'grid',
                gridTemplateColumns: 'minmax(220px, 260px) minmax(420px, 1fr)',
                gap: '8px',
                alignItems: 'start'
            });

            /* Coluna Esquerda: Lista de Traces */
            const colLista = dom('div', {
                display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '560px', overflowY: 'auto',
                padding: '6px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '7px'
            });
            if (tracesVisiveis.length === 0) {
                colLista.appendChild(dom('div', { color: '#94a3b8', fontSize: '11px', padding: '12px 6px', textAlign: 'center' },
                    'Nenhum trace registrado para este filtro. Execute uma rotina ou clique em "▶ Simular Trace".'
                ));
            } else {
                tracesVisiveis.forEach((tr) => {
                    const sel = tr.traceId === this._traceSelecionadoId;
                    const corBorda = tr.status === 'erro' ? '#ef4444' : (tr.totalFailbacks > 0 ? '#f59e0b' : '#10b981');
                    const card = dom('div', {
                        padding: '6px 8px', borderRadius: '5px', cursor: 'pointer',
                        background: sel ? '#1e293b' : '#0f172a',
                        border: '1px solid ' + (sel ? '#38bdf8' : '#1e293b'),
                        borderLeft: '3px solid ' + corBorda,
                        display: 'flex', flexDirection: 'column', gap: '3px'
                    });
                    const lin1 = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' });
                    lin1.appendChild(dom('strong', { color: '#f8fafc', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, tr.rotinaNome || tr.rotinaId));
                    lin1.appendChild(dom('span', { color: '#94a3b8', fontSize: '9.5px', fontFamily: 'Consolas, monospace', flexShrink: '0' }, `${tr.duracaoTotalMs}ms`));

                    const lin2 = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', fontSize: '9.5px', color: '#94a3b8', fontFamily: 'Consolas, monospace' });
                    lin2.appendChild(dom('span', null, `${tr.totalPassos} passos`));
                    if (tr.totalFailbacks > 0) lin2.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700' }, `🛟 ${tr.totalFailbacks}`));
                    if (tr.totalAutoCura > 0) lin2.appendChild(dom('span', { color: '#38bdf8', fontWeight: '700' }, `🩹 ${tr.totalAutoCura}`));
                    const dtStr = tr.tsInicio ? new Date(tr.tsInicio).toLocaleTimeString('pt-BR') : '';
                    if (dtStr) lin2.appendChild(dom('span', { color: '#64748b' }, dtStr));

                    card.append(lin1, lin2);
                    card.addEventListener('click', async () => {
                        this.pararReproducao();
                        this._traceSelecionadoId = tr.traceId;
                        this._indicePassoAtual = 0;
                        await this._carregarTraceCompleto(tr.traceId);
                        ide.renderizar();
                    });
                    colLista.appendChild(card);
                });
            }
            grade.appendChild(colLista);

            /* Coluna Direita: Scrubber Time-Travel + Waterfall + Inspetor de Estado + Auto-Cura 1-Clique */
            const colDet = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '0' });
            const trAt = this._traceCompleto;

            if (!trAt) {
                colDet.appendChild(dom('div', {
                    padding: '24px 16px', background: '#0f172a', border: '1px dashed #334155',
                    borderRadius: '7px', textAlign: 'center', color: '#94a3b8', fontSize: '12px'
                }, 'Selecione um trace à esquerda (ou clique em "▶ Simular Trace") para inspecionar a linha do tempo de latência, failbacks e estado das variáveis passo a passo.'));
            } else {
                const passos = Array.isArray(trAt.passos) ? trAt.passos : [];
                const totalP = passos.length;
                const rec = this._debuggerLocal
                    ? this._debuggerLocal.reconstruirEstadoNoPasso(trAt, this._indicePassoAtual)
                    : { estado: trAt.estadoInicial || {}, diffAtual: {}, passoAtual: passos[this._indicePassoAtual] || null, indice: this._indicePassoAtual, totalPassos: totalP };
                const psAt = rec.passoAtual;

                /* 3A) Controles de Time-Travel Scrubber */
                const boxScrub = dom('div', {
                    padding: '8px 10px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '6px'
                });
                const linCab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
                linCab.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px', fontFamily: 'Consolas, monospace' },
                    `${trAt.rotinaNome || trAt.rotinaId} · ${trAt.traceId} (${trAt.duracaoTotalMs}ms)`));
                const grpNav = dom('div', { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' });
                grpNav.appendChild(ide._btnIde('⏮', '#1e293b', '#e2e8f0', () => { this.pararReproducao(); this._indicePassoAtual = 0; ide.renderizar(); }, rec.indice <= 0));
                grpNav.appendChild(ide._btnIde('◀ Anterior', '#1e293b', '#e2e8f0', () => { this.pararReproducao(); this._indicePassoAtual = Math.max(0, rec.indice - 1); ide.renderizar(); }, rec.indice <= 0));
                grpNav.appendChild(ide._btnIde(this._reproduzindo ? '⏸ Pausar' : '▶ Reproduzir', this._reproduzindo ? '#b45309' : '#059669', '#ffffff', () => {
                    if (this._reproduzindo) {
                        this.pararReproducao();
                        ide.renderizar();
                    } else if (totalP > 1) {
                        this._reproduzindo = true;
                        if (this._indicePassoAtual >= totalP - 1) this._indicePassoAtual = 0;
                        this._timerPlay = setInterval(() => {
                            if (this._indicePassoAtual < totalP - 1) {
                                this._indicePassoAtual++;
                                ide.renderizar();
                            } else {
                                this.pararReproducao();
                                ide.renderizar();
                            }
                        }, 650);
                        ide.renderizar();
                    }
                }, totalP <= 1));
                grpNav.appendChild(ide._btnIde('Próximo ▶', '#1e293b', '#e2e8f0', () => { this.pararReproducao(); this._indicePassoAtual = Math.min(totalP - 1, rec.indice + 1); ide.renderizar(); }, rec.indice >= totalP - 1));
                grpNav.appendChild(ide._btnIde('⏭', '#1e293b', '#e2e8f0', () => { this.pararReproducao(); this._indicePassoAtual = Math.max(0, totalP - 1); ide.renderizar(); }, rec.indice >= totalP - 1));
                linCab.appendChild(grpNav);
                boxScrub.appendChild(linCab);

                if (totalP > 0) {
                    const linSlider = dom('div', { display: 'flex', alignItems: 'center', gap: '8px' });
                    const slider = document.createElement('input');
                    slider.type = 'range';
                    slider.min = '0';
                    slider.max = String(Math.max(0, totalP - 1));
                    slider.value = String(rec.indice);
                    slider.style.cssText = 'flex:1;accent-color:#38bdf8;cursor:pointer;';
                    slider.addEventListener('input', () => {
                        this.pararReproducao();
                        this._indicePassoAtual = Number(slider.value) || 0;
                        ide.renderizar();
                    });
                    linSlider.append(
                        dom('span', { fontSize: '10.5px', color: '#fbbf24', fontWeight: '700', fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap' }, `Passo ${rec.indice + 1}/${totalP}`),
                        slider,
                        dom('span', { fontSize: '10.5px', color: '#94a3b8', fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap' }, psAt ? `+${psAt.offsetMs}ms · ${psAt.duracaoMs}ms` : '')
                    );
                    boxScrub.appendChild(linSlider);
                }

                if (psAt) {
                    const corSt = !psAt.ok ? '#ef4444' : (psAt.failback ? '#f59e0b' : (psAt.autoCura ? '#38bdf8' : '#10b981'));
                    const detPasso = dom('div', {
                        padding: '6px 8px', background: '#020617', border: '1px solid #1e293b',
                        borderLeft: '3px solid ' + corSt, borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '3px',
                        fontFamily: 'Consolas, monospace', fontSize: '11px'
                    });
                    detPasso.appendChild(dom('div', { color: '#f8fafc', fontWeight: '700' }, `[${psAt.acao}] ${psAt.resumo || ''}`));
                    if (psAt.erro) detPasso.appendChild(dom('div', { color: '#fca5a5' }, `✗ Erro: ${psAt.erro}`));
                    if (psAt.failback) {
                        detPasso.appendChild(dom('div', { color: '#fbbf24' },
                            `🛟 Failback acionado: ${psAt.failback.operacao || 'contingência'} → ${psAt.failback.nomeNivel || 'fallback'} (${psAt.failback.ultimoErro || 'recuperado'})`));
                    }
                    if (psAt.autoCura) {
                        detPasso.appendChild(dom('div', { color: '#38bdf8' },
                            `🩹 Auto-Cura (${psAt.autoCura.pontuacao || 0}%): @${psAt.autoCura.objetoId} → ${psAt.autoCura.seletorSugerido}`));
                    }
                    if (psAt.resultado !== undefined && psAt.resultado !== null) {
                        detPasso.appendChild(dom('div', { color: '#6ee7b7' }, `↳ Retorno: ${formatarValorSnapshot(psAt.resultado)}`));
                    }
                    boxScrub.appendChild(detPasso);
                }
                colDet.appendChild(boxScrub);

                /* 3B) Linha do Tempo Visual de Latência por Span (Waterfall) */
                const boxWf = dom('div', {
                    padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b',
                    borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '4px'
                });
                boxWf.appendChild(dom('strong', { color: '#e2e8f0', fontSize: '11.5px', marginBottom: '2px' }, '📊 Linha do Tempo de Latência por Span (clique em uma barra para viajar no tempo)'));
                const durBase = Math.max(1, Number(trAt.duracaoTotalMs || 1), ...passos.map((p) => Number(p.offsetMs || 0) + Number(p.duracaoMs || 0)));

                const listaWf = dom('div', { display: 'flex', flexDirection: 'column', gap: '3px', maxHeight: '210px', overflowY: 'auto' });
                passos.forEach((ps, idxP) => {
                    const ativo = idxP === rec.indice;
                    const leftPct = Math.min(95, Math.max(0, (Number(ps.offsetMs || 0) / durBase) * 100));
                    const widthPct = Math.min(100 - leftPct, Math.max(2, (Math.max(1, Number(ps.duracaoMs || 1)) / durBase) * 100));
                    const corBar = !ps.ok ? '#ef4444' : (ps.failback ? '#f59e0b' : (ps.autoCura ? '#38bdf8' : '#10b981'));

                    const rowWf = dom('div', {
                        display: 'grid', gridTemplateColumns: '155px 1fr 56px', gap: '6px', alignItems: 'center',
                        padding: '2.5px 5px', borderRadius: '4px', cursor: 'pointer',
                        background: ativo ? '#1e293b' : 'transparent',
                        border: '1px solid ' + (ativo ? '#38bdf8' : 'transparent')
                    });
                    const rotEsq = dom('span', {
                        fontSize: '10px', fontFamily: 'Consolas, monospace', color: ativo ? '#fbbf24' : '#cbd5e1',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                    }, `${idxP + 1}. ${ps.failback ? '🛟 ' : ''}${ps.autoCura ? '🩹 ' : ''}${ps.acao}`);
                    rotEsq.title = ps.resumo || ps.acao;

                    const trilho = dom('div', { position: 'relative', height: '12px', background: '#020617', borderRadius: '3px', overflow: 'hidden', border: '1px solid #1e293b' });
                    const barra = dom('div', {
                        position: 'absolute', top: '1px', bottom: '1px',
                        left: leftPct.toFixed(1) + '%', width: widthPct.toFixed(1) + '%',
                        background: corBar, borderRadius: '2px'
                    });
                    trilho.appendChild(barra);

                    const durLbl = dom('span', { fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#94a3b8', textAlign: 'right' }, `${ps.duracaoMs}ms`);
                    rowWf.append(rotEsq, trilho, durLbl);
                    rowWf.addEventListener('click', () => {
                        this.pararReproducao();
                        this._indicePassoAtual = idxP;
                        ide.renderizar();
                    });
                    listaWf.appendChild(rowWf);
                });
                boxWf.appendChild(listaWf);
                colDet.appendChild(boxWf);

                /* 3C) Inspetor Temporal de Variáveis (Diff no Passo Atual + Snapshot Completo no Instante t) */
                const gradeVars = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' });

                const boxDiff = dom('div', { padding: '8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '4px' });
                boxDiff.appendChild(dom('strong', { color: '#fbbf24', fontSize: '11px' }, `Δ Variáveis Alteradas no Passo ${rec.indice + 1}`));
                const ksDiff = Object.keys(rec.diffAtual || {});
                if (ksDiff.length === 0) {
                    boxDiff.appendChild(dom('span', { color: '#64748b', fontSize: '10.5px', fontStyle: 'italic' }, 'Nenhuma variável alterada neste passo.'));
                } else {
                    ksDiff.forEach((k) => {
                        const d = rec.diffAtual[k];
                        const lnD = dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', padding: '2px 4px', background: '#020617', borderRadius: '3px', overflowWrap: 'anywhere' });
                        lnD.appendChild(dom('span', { color: '#a3e635', fontWeight: '700' }, '$' + k + ': '));
                        lnD.appendChild(dom('span', { color: '#94a3b8' }, formatarValorSnapshot(d.antes) + ' → '));
                        lnD.appendChild(dom('span', { color: '#6ee7b7', fontWeight: '700' }, formatarValorSnapshot(d.depois)));
                        boxDiff.appendChild(lnD);
                    });
                }

                const boxSnap = dom('div', { padding: '8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '190px', overflowY: 'auto' });
                const cabSnap = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
                cabSnap.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11px' }, `📦 Estado Completo em t=${rec.indice + 1} (${Object.keys(rec.estado || {}).length})`));
                boxSnap.appendChild(cabSnap);
                const ksEst = Object.keys(rec.estado || {}).sort();
                if (ksEst.length === 0) {
                    boxSnap.appendChild(dom('span', { color: '#64748b', fontSize: '10.5px', fontStyle: 'italic' }, 'Sem variáveis registradas neste instante.'));
                } else {
                    ksEst.forEach((k) => {
                        const lnE = dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#cbd5e1', overflowWrap: 'anywhere' });
                        lnE.appendChild(dom('span', { color: '#a3e635' }, '$' + k + ' = '));
                        lnE.appendChild(dom('span', { color: '#e2e8f0' }, formatarValorSnapshot(rec.estado[k])));
                        boxSnap.appendChild(lnE);
                    });
                }
                gradeVars.append(boxDiff, boxSnap);
                colDet.appendChild(gradeVars);
            }

            /* 4) Painel de Sugestões de Auto-Cura em 1 Clique (Trace selecionado + Monitor Global) */
            const sugestoesMapa = new Map();
            const adicionarSug = (s) => {
                if (!s || !s.objetoId || !s.seletorSugerido) return;
                const ch = `${s.objetoId}::${s.seletorSugerido}`;
                if (!sugestoesMapa.has(ch)) sugestoesMapa.set(ch, s);
            };
            if (trAt && Array.isArray(trAt.sugestoesAutoCura)) trAt.sugestoesAutoCura.forEach(adicionarSug);
            this._alertasAutoCuraMonitor.forEach(adicionarSug);
            const sugestoes = Array.from(sugestoesMapa.values());

            const boxCura = dom('div', {
                padding: '8px 10px', background: '#0f172a', border: '1px solid #0284c7',
                borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '5px'
            });
            boxCura.appendChild(dom('strong', { color: '#7dd3fc', fontSize: '11.5px' }, `🩹 Sugestões de Auto-Cura de Seletores (${sugestoes.length})`));
            if (sugestoes.length === 0) {
                boxCura.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontStyle: 'italic' },
                    'Nenhuma sugestão pendente. Quando um seletor quebrar e for recuperado automaticamente, o botão de aplicação em 1 clique aparecerá aqui.'));
            } else {
                sugestoes.forEach((sug) => {
                    const rowC = dom('div', {
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
                        padding: '5px 7px', background: '#020617', border: '1px solid #1e293b', borderRadius: '5px'
                    });
                    const infoC = dom('div', { display: 'flex', flexDirection: 'column', gap: '2px', fontFamily: 'Consolas, monospace', fontSize: '10.5px', flex: '1', minWidth: '200px' });
                    infoC.appendChild(dom('span', { color: '#38bdf8', fontWeight: '700' }, `@${sug.objetoId} · confiança ${sug.pontuacao || 0}%`));
                    infoC.appendChild(dom('span', { color: '#fca5a5' }, `Anterior: ${sug.seletorOriginal || '(não informado)'}`));
                    infoC.appendChild(dom('span', { color: '#6ee7b7' }, `Sugerido: ${sug.seletorSugerido}`));
                    const btnAp = ide._btnIde(
                        sug._aplicado ? '✓ Aplicado' : '🩹 Aplicar Seletor em 1 Clique',
                        sug._aplicado ? '#334155' : '#059669',
                        '#ffffff',
                        () => this._aplicarSugestaoAutoCuraEmUmClique(ctx, sug),
                        Boolean(sug._aplicado)
                    );
                    rowC.append(infoC, btnAp);
                    boxCura.appendChild(rowC);
                });
            }
            colDet.appendChild(boxCura);

            grade.appendChild(colDet);
            wrap.appendChild(grade);
            return wrap;
        }
    }

    return JusGovStudioTimeTravel;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_timetravel";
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
            origem: "src/mod-automate/automate-studio-timetravel.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
