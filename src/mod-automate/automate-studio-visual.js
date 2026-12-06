/**
 * ============================================================================
 * ARQUIVO: src/mod-automate/automate-studio-visual.js
 * PROJETO: JusGovBR - Copia Inteligente & PJe Turbo
 * AUTOR/CONTATO: smarca@gmail.com
 * ============================================================================
 * @MAPA-IA:
 * - Classe Exportada: JusGovOptionsAutomateVisual (window.JusGovOptionsAutomateVisual)
 * - Canal: 4. Beta (Isolado - fora de mod-debug ate promocao estavel)
 * - Responsabilidade: Camada de Interface Visual Avancada do Studio Integrado
 *   de Automacao (complementar a arvore hierarquica condensada):
 *   1) Fluxograma Visual Interativo de Algoritmos (nos conectados por setas
 *      com botao '+' entre passos, bifurcacoes IF Verdadeiro/Falso lado a lado,
 *      containers de repeticao LOOP com seta de retorno e paleta de blocos);
 *   2) Mapa Arquitetural Visual do Contexto (Pipeline Rotas -> Eventos -> DOM);
 *   3) Mapa Esquemático Visual de Objetos por Janela/Subtela.
 * ============================================================================
 */
(function () {
    'use strict';

    function dom(tag, estilos, texto) {
        const el = document.createElement(tag);
        if (estilos && typeof estilos === 'object') {
            const estNorm = (typeof window !== 'undefined' && window.JusGovLibUiTema && typeof window.JusGovLibUiTema.traduzirEstiloInlineStudio === 'function')
                ? window.JusGovLibUiTema.traduzirEstiloInlineStudio(estilos)
                : estilos;
            Object.assign(el.style, estNorm);
        }
        if (texto !== undefined && texto !== null) {
            el.textContent = String(texto);
        }
        return el;
    }

    class JusGovOptionsAutomateVisual {
        constructor(hostIde) {
            this.ide = hostIde;
        }

        // =====================================================================
        // 1. MAPA ARQUITETURAL VISUAL DO CONTEXTO (PIPELINE DE 3 COLUNAS)
        // =====================================================================
        renderizarMapaVisualContexto(ctx) {
            const ide = this.ide;
            const cmds = ide.obterComandosContexto(ctx);
            const objs = ide.obterObjetosContexto(ctx);
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const eventos = cmds.filter((c) => c.gatilho && c.gatilho !== 'manual');
            const subfluxos = cmds.filter((c) => !c.gatilho || c.gatilho === 'manual');

            const canvas = dom('div', {
                background: 'radial-gradient(#1e293b 1px, transparent 1px), #070d19',
                backgroundSize: '16px 16px',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '12px'
            });

            // Faixa de resumo visual das URLs Base
            const bannerSite = dom('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '8px 12px',
                marginBottom: '12px',
                background: 'linear-gradient(90deg, #0f172a 0%, #1e293b 100%)',
                border: '1px solid #3b82f6',
                borderRadius: '8px'
            });

            const esqBanner = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esqBanner.appendChild(dom('span', { fontSize: '16px' }, '🏛️'));
            esqBanner.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, ctx.nome || ctx.id));
            (ctx.urlsBase || []).forEach((u) => {
                esqBanner.appendChild(dom('code', {
                    padding: '2px 7px',
                    borderRadius: '4px',
                    background: '#020617',
                    border: '1px solid #1d4ed8',
                    color: '#60a5fa',
                    fontSize: '11px'
                }, u));
            });
            if (!ide.mapaVisualAmpliado) ide.mapaVisualAmpliado = {};
            const totalItensMapa = subtelas.length + cmds.length + Object.keys(objs).length;
            const ampAuto = totalItensMapa <= 24;
            const dirBanner = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            const tudoAmp = (ide.mapaVisualAmpliado.col1 ?? ampAuto) && (ide.mapaVisualAmpliado.col2 ?? ampAuto) && (ide.mapaVisualAmpliado.col3 ?? ampAuto);
            const rodandoTeste = Boolean(ide.testeContinuo && ide.testeContinuo.ativo && ide.testeContinuo.contextoId === ctx.id);
            const guiaAberta = !(ide.guiaAbertaPorCtx && ide.guiaAbertaPorCtx[ctx.id] === false);
            const btnTeste = ide._btnIde(
                rodandoTeste ? ('■ Parar (' + ide.testeContinuo.segundosRestantes + 's · #' + ide.testeContinuo.ciclos + ')') : '▶ Testar',
                rodandoTeste ? '#b91c1c' : '#059669',
                '#ffffff',
                () => { if (!guiaAberta && !rodandoTeste) return; ide.alternarTesteContinuoContexto(ctx); },
                !guiaAberta && !rodandoTeste
            );
            btnTeste.dataset.ideBtnTesteCont = '1';
            btnTeste.title = !guiaAberta && !rodandoTeste
                ? 'Nenhuma guia compatível aberta (abra o sistema para habilitar o Play de testes)'
                : (rodandoTeste ? 'Parar teste contínuo (5s)' : 'Iniciar teste contínuo nas guias abertas (a cada 5s)');
            dirBanner.appendChild(btnTeste);
            const btnCondensar = ide._btnIde(tudoAmp ? '⤡ Condensar' : '⤢ Ampliar', tudoAmp ? '#334155' : '#1d4ed8', '#ffffff', () => {
                const nv = !tudoAmp;
                ide.mapaVisualAmpliado = { col1: nv, col2: nv, col3: nv };
                ide.renderizar();
            });
            btnCondensar.title = tudoAmp ? 'Condensar detalhes do mapa' : 'Ampliar detalhes do mapa';
            dirBanner.appendChild(btnCondensar);
            const orientacaoVertical = ide.mapaVisualOrientacao === 'vertical';
            const btnOrientacao = ide._btnIde(orientacaoVertical ? '⇄ Horizontal' : '⇅ Vertical', orientacaoVertical ? '#1d4ed8' : '#334155', '#ffffff', () => {
                ide.mapaVisualOrientacao = orientacaoVertical ? 'horizontal' : 'vertical';
                ide.renderizar();
            });
            btnOrientacao.title = orientacaoVertical ? 'Organizar colunas horizontalmente (lado a lado)' : 'Organizar colunas verticalmente (uma abaixo da outra)';
            dirBanner.appendChild(btnOrientacao);
            const badgeConexao = ide._criarBadgeOnlineOffline
                ? ide._criarBadgeOnlineOffline(guiaAberta, 'Guia compatível aberta - validações e sugestões ao vivo ativas', 'Offline - clique para verificar guias abertas e tentar ficar Online', ctx)
                : dom('span', {
                    padding: '2px 7px',
                    borderRadius: '999px',
                    fontSize: '10.5px',
                    fontWeight: '700',
                    background: guiaAberta ? '#064e3b' : '#0f172a',
                    color: guiaAberta ? '#34d399' : '#94a3b8',
                    border: '1px solid ' + (guiaAberta ? '#059669' : '#334155')
                }, guiaAberta ? '● Online' : '○ Offline');
            dirBanner.appendChild(badgeConexao);
            bannerSite.appendChild(esqBanner);
            bannerSite.appendChild(dirBanner);
            canvas.appendChild(bannerSite);

            const estadoTeste = ide.estadoTesteVivo && ide.estadoTesteVivo[ctx.id];
            const temTeste = Boolean(estadoTeste && estadoTeste.ts);
            const subsAtivasTeste = new Set();
            if (temTeste && Array.isArray(estadoTeste.guias)) {
                estadoTeste.guias.forEach((g) => {
                    (g.subtelasAtivas || []).forEach((sn) => subsAtivasTeste.add(String(sn)));
                    (g.subtelasAtivasIds || []).forEach((sid) => subsAtivasTeste.add(String(sid)));
                });
            }
            if (estadoTeste) {
                const faixaAmb = dom('div', {
                    marginBottom: '10px',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    background: estadoTeste.guias.length > 0 ? 'var(--verde-fundo)' : 'var(--st-bg-sub)',
                    border: '1px solid ' + (estadoTeste.guias.length > 0 ? 'var(--verde-ativo)' : 'var(--st-border)'),
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    alignItems: 'center',
                    fontSize: '11px'
                });
                if (estadoTeste.guias.length === 0) {
                    faixaAmb.appendChild(dom('span', { color: '#fca5a5' }, '⚪ Nenhuma guia aberta compatível com este ambiente (' + ide._formatarDataHoraCurta(estadoTeste.ts) + ')'));
                } else {
                    estadoTeste.guias.forEach((g) => {
                        const subsTxt = g.subtelasAtivas && g.subtelasAtivas.length > 0 ? (' · Subtela: ' + g.subtelasAtivas.join(', ')) : '';
                        const spG = dom('span', { color: 'var(--verde-texto)', fontFamily: 'Consolas, monospace' }, '🟢 "' + g.titulo + '"' + subsTxt);
                        spG.title = g.url + '\nÚltima verificação: ' + ide._formatarDataHoraCurta(estadoTeste.ts);
                        faixaAmb.appendChild(spG);
                    });
                }
                canvas.appendChild(faixaAmb);
            }

            // Pipeline Visual em 3 Colunas (ordem de criacao): 1. TELAS -> 2. OBJETOS -> 3. COMANDOS
            const gradePipeline = dom('div', {
                display: 'grid',
                gridTemplateColumns: orientacaoVertical ? '1fr' : 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '12px',
                alignItems: 'start'
            });

            const evsCtx = typeof ide.obterEventosContexto === 'function' ? ide.obterEventosContexto(ctx) : [];
            const col1Amp = ide.mapaVisualAmpliado.col1 !== undefined ? ide.mapaVisualAmpliado.col1 : (subtelas.length <= 4 && Object.keys(objs).length <= 28);
            const col2Amp = ide.mapaVisualAmpliado.col2 !== undefined ? ide.mapaVisualAmpliado.col2 : (Object.keys(objs).length <= 16);
            const col3Amp = ide.mapaVisualAmpliado.col3 !== undefined ? ide.mapaVisualAmpliado.col3 : (eventos.length <= 5 && subfluxos.length <= 15);
            const col1Full = orientacaoVertical;
            const col2Full = orientacaoVertical;
            const col3Full = orientacaoVertical;

            // COLUNA 1: Telas (com pílulas clicáveis + botão '+' + Ampliar)
            const sugCacheAtual = (ide.sugestoesOnlineCache && ide.sugestoesOnlineCache[ctx.id]) || null;
            const colRotas = this._criarColunaVisual(
                '🌐 1. Telas',
                '#38bdf8',
                [{ texto: subtelas.length + ' rotas', dica: 'Gerenciar todas as telas, subtelas e rotas', onClick: () => ide.navegarPara({ tipo: 'subtelas' }) }],
                () => {
                    ide.rascunhoNovaSubtelaVisual = ide.rascunhoNovaSubtelaVisual ? null : { id: 'sub_' + Date.now().toString(36).slice(-3), nome: '', tipoContainer: 'janela', paiSubtelaId: '', seletorFrame: '', rotas: (sugCacheAtual && sugCacheAtual.urlsSugeridas && sugCacheAtual.urlsSugeridas[0]) || '*' };
                    if (ide.rascunhoNovaSubtelaVisual && typeof ide.consultarSugestoesOnlineSubtela === 'function') ide.consultarSugestoesOnlineSubtela(ctx, 'janela', '', true);
                    ide.renderizar();
                },
                'Adicionar nova Tela, Subtela ou Rota',
                () => { ide.mapaVisualAmpliado.col1 = !col1Amp; ide.renderizar(); },
                col1Amp
            );
            const mapaNomesVis = new Map(subtelas.map((s) => [s.id, s.nome || s.id]));
            if (ide.rascunhoNovaSubtelaVisual) {
                const rv = ide.rascunhoNovaSubtelaVisual;
                const tipoAt = rv.tipoContainer || 'janela';
                const paiAt = rv.paiSubtelaId || '';
                const sugKey = ctx.id + '::' + tipoAt + '::' + paiAt;
                const sug = (ide.sugestoesOnlineCache && ide.sugestoesOnlineCache[sugKey]) || null;
                const opPaisVis = [{ valor: '', rotulo: '-- Nenhuma (Tela Raiz) --' }].concat(
                    subtelas.map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))
                );
                const fBox = dom('div', { padding: '7px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '5px' });
                const iNm = ide._inputIde('UID (único, sem espaços)', rv.nome || '');
                const sPaiVis = ide._selectIde('Subtela Pai (opcional)', opPaisVis, paiAt);
                const sTp = ide._selectIde('Tipo', [{ valor: 'janela', rotulo: 'Janela / Guia' }, { valor: 'iframe', rotulo: 'Subframe (iframe)' }], tipoAt);
                const iRt = ide._inputIde('Rota / URL (*, /rota/* ou https://...)', rv.rotas || '*');
                const dlVisId = 'dlSugNovaSubVis';
                iRt.input.setAttribute('list', dlVisId);
                const dlVis = document.createElement('datalist'); dlVis.id = dlVisId;
                if (sug && Array.isArray(sug.itens)) {
                    sug.itens.forEach((it) => {
                        const op = document.createElement('option');
                        op.value = it.valor;
                        op.label = it.rotulo;
                        dlVis.appendChild(op);
                    });
                }
                iRt.wrap.appendChild(dlVis);
                iNm.input.addEventListener('input', () => { rv.nome = iNm.input.value; });
                iRt.input.addEventListener('input', () => { rv.rotas = iRt.input.value; });
                sPaiVis.select.addEventListener('change', () => {
                    rv.paiSubtelaId = sPaiVis.select.value;
                    if (typeof ide.consultarSugestoesOnlineSubtela === 'function') {
                        ide.consultarSugestoesOnlineSubtela(ctx, rv.tipoContainer || 'janela', rv.paiSubtelaId, true);
                    }
                });
                sTp.select.addEventListener('change', () => {
                    rv.tipoContainer = sTp.select.value;
                    if (typeof ide.consultarSugestoesOnlineSubtela === 'function') {
                        ide.consultarSugestoesOnlineSubtela(ctx, rv.tipoContainer, rv.paiSubtelaId || '', true);
                    }
                    ide.renderizar();
                });

                fBox.appendChild(iNm.wrap);
                fBox.appendChild(sPaiVis.wrap);
                fBox.appendChild(sTp.wrap);
                if (sug && Array.isArray(sug.itens) && sug.itens.length > 0) {
                    const opsSug = [{ valor: '', rotulo: tipoAt === 'iframe' ? '⚡ Selecionar frame aberto (' + sug.itens.length + ')...' : '⚡ Selecionar guia aberta (' + sug.itens.length + ')...' }].concat(sug.itens);
                    const sSug = ide._selectIde('Sugestões online (ou digite manualmente abaixo)', opsSug, '');
                    sSug.select.addEventListener('change', () => {
                        const valSel = sSug.select.value;
                        if (!valSel) return;
                        iRt.input.value = valSel;
                        rv.rotas = valSel;
                        sSug.select.value = '';
                        iRt.input.focus();
                        if (typeof iRt.input.setSelectionRange === 'function') {
                            try { iRt.input.setSelectionRange(valSel.length, valSel.length); } catch (_) { }
                        }
                    });
                    fBox.appendChild(sSug.wrap);
                }
                fBox.appendChild(iRt.wrap);
                if (tipoAt === 'iframe') {
                    const iFrm = ide._inputIde('Seletor do iframe (CSS, opcional, ex: iframe#ngFrame)', rv.seletorFrame || '');
                    iFrm.input.addEventListener('input', () => { rv.seletorFrame = iFrm.input.value; });
                    fBox.appendChild(iFrm.wrap);
                }
                const lnBt = dom('div', { display: 'flex', gap: '4px', justifyContent: 'flex-end', alignItems: 'center' });
                lnBt.appendChild(ide._btnIde('Salvar', '#059669', '#ffffff', async () => {
                    const uidVal = typeof ide._aplicarPrefixoUid === 'function' ? ide._aplicarPrefixoUid(iNm.input.value, 'Win_') : (typeof ide._sanitizarUid === 'function' ? ide._sanitizarUid(iNm.input.value) : iNm.input.value.trim().replace(/\s+/g, '_'));
                    const rotasArr = iRt.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                    if (!uidVal || rotasArr.length === 0) return;
                    if (subtelas.some((s) => s.id === uidVal)) {
                        ide.avisoTexto = 'UID "' + uidVal + '" já existe!'; ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    const nova = { id: uidVal, tipoContainer: sTp.select.value, nome: uidVal, paiSubtelaId: sPaiVis.select.value || undefined, rotas: rotasArr, estadosSubtela: [], subframesRegioes: [] };
                    if (nova.tipoContainer === 'iframe' && rv.seletorFrame && String(rv.seletorFrame).trim()) {
                        nova.seletorFrame = String(rv.seletorFrame).trim();
                    }
                    if (!nova.paiSubtelaId) delete nova.paiSubtelaId;
                    const idxCu = ide.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
                    const subAtualizadas = JSON.parse(JSON.stringify(subtelas)).concat([nova]);
                    if (idxCu >= 0) ide.contextosUsuario[idxCu].subtelas = subAtualizadas;
                    else ide.contextosUsuario.push({ id: ctx.id, subtelas: subAtualizadas });
                    ide.rascunhoNovaSubtelaVisual = null;
                    await ide.persistirTudo('Subtela "' + uidVal + '" adicionada!');
                }));
                lnBt.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoNovaSubtelaVisual = null; ide.renderizar(); }));
                fBox.appendChild(lnBt);
                colRotas.corpo.appendChild(fBox);
            }
            const idsSubSetCol1 = new Set(subtelas.map((s) => s.id));
            const objsRaizCol1 = Object.keys(objs).sort().filter((id) => {
                const sid = String((objs[id] && objs[id].subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetCol1.has(sid);
            });
            const cmdsRaizCol1 = cmds.filter((c) => {
                const sid = String((c && c.subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetCol1.has(sid);
            });
            const raizOk = temTeste && Array.isArray(estadoTeste.guias) && estadoTeste.guias.length > 0;
            const raizErro = temTeste && !raizOk;
            const cardRaizCol1 = dom('div', {
                padding: '7px 9px',
                background: raizErro ? 'rgba(69, 10, 10, 0.35)' : '#0f172a',
                border: '1px solid ' + (raizErro ? '#ef4444' : (raizOk ? '#10b981' : '#38bdf8')),
                borderRadius: '6px',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px'
            });
            const topoRaizCol1 = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px', flexWrap: 'wrap' });
            topoRaizCol1.appendChild(dom('strong', { color: raizErro ? '#fca5a5' : (raizOk ? '#6ee7b7' : '#38bdf8'), fontSize: '11px' }, '🏛️ Contexto (Janela Principal)'));
            cardRaizCol1.appendChild(topoRaizCol1);
            const badgesRaizCol1 = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
            const pFluxRaizCol1 = ide._pill(cmdsRaizCol1.length + ' fluxos', '#1e293b', '#a78bfa');
            pFluxRaizCol1.style.cursor = 'pointer';
            pFluxRaizCol1.title = 'Clique para ver os ' + cmdsRaizCol1.length + ' fluxos associados ao Contexto (Janela Principal)';
            pFluxRaizCol1.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'comandos', filtroSubtela: '__contexto__' }); });
            const pObjRaizCol1 = ide._pill(objsRaizCol1.length + ' objetos', '#1e293b', '#fcd34d');
            pObjRaizCol1.style.cursor = 'pointer';
            pObjRaizCol1.title = 'Clique para ver os ' + objsRaizCol1.length + ' objetos associados ao Contexto (Janela Principal)';
            pObjRaizCol1.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'objetos', filtroSubtela: '__contexto__' }); });
            badgesRaizCol1.appendChild(pFluxRaizCol1);
            badgesRaizCol1.appendChild(pObjRaizCol1);
            cardRaizCol1.appendChild(badgesRaizCol1);
            if (cmdsRaizCol1.length > 0 || objsRaizCol1.length > 0) {
                const listaRaizCol1 = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px', paddingTop: '3px', borderTop: '1px dashed #1e293b' });
                cmdsRaizCol1.forEach((c) => {
                    const pC = ide._pill('⚡ ' + (c.nome || c.id), '#1e1b4b', '#c4b5fd');
                    pC.style.cursor = 'pointer';
                    pC.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_comando', c.id, c.nome || c.id); });
                    listaRaizCol1.appendChild(pC);
                });
                objsRaizCol1.forEach((idO) => {
                    const hO = (temTeste && estadoTeste.historicoObjs) ? estadoTeste.historicoObjs[idO] : null;
                    const oOk = Boolean(hO && hO.status === 'ok' && hO.qtd > 0);
                    const oStale = Boolean(!oOk && hO && hO.status === 'stale');
                    const pO = temTeste
                        ? (oOk
                            ? ide._pill('@' + idO + ' ✓' + hO.qtd, '#064e3b', '#6ee7b7')
                            : (oStale ? ide._pill('@' + idO + ' ⏱' + hO.ultimoQtd, '#451a03', '#fbbf24') : ide._pill('@' + idO + ' ⚠ 0', '#450a0a', '#fca5a5')))
                        : ide._pill('@' + idO, '#020617', '#fde68a');
                    if (temTeste) {
                        pO.style.border = oOk ? '1px solid #10b981' : (oStale ? '1px dashed #d97706' : '1px solid #ef4444');
                        pO.title = oOk ? (hO.qtd + ' elemento(s) encontrado(s)') : (oStale ? 'Sem retorno agora' : ('Objeto @' + idO + ' não encontrado na guia aberta'));
                    }
                    pO.style.cursor = 'pointer';
                    pO.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_objeto', idO, idO); });
                    listaRaizCol1.appendChild(pO);
                });
                cardRaizCol1.appendChild(listaRaizCol1);
            }
            colRotas.corpo.appendChild(cardRaizCol1);

            const subsOrdVis = this.ordenarSubtelasHierarquia(subtelas);
            subsOrdVis.forEach(({ st, idxOriginal, nivel }) => {
                const rotasSt = (Array.isArray(st.rotas) ? st.rotas : []).map((x) => String(x || '').trim()).filter(Boolean);
                const titsSt = (Array.isArray(st.titulos) ? st.titulos : (st.tituloPadrao ? [st.tituloPadrao] : [])).map((x) => String(x || '').trim()).filter(Boolean);
                const card = this.criarCardSubtelaVisual({
                    ctx,
                    st,
                    nivel,
                    mapaNomes: mapaNomesVis,
                    cmds,
                    objs,
                    ampliado: col1Amp,
                    estadoTeste,
                    subsAtivasTeste,
                    clickNavega: false,
                    acoesExtra: [
                        ide._microBtn('✎', 'Editar rotas e configurações desta subtela', false, (ev) => {
                            ev.stopPropagation();
                            ide.rascunhoEdicaoSubtela = {
                                idx: idxOriginal,
                                nome: st.nome || st.id,
                                tipoContainer: st.tipoContainer || 'janela',
                                seletorFrame: st.seletorFrame || '',
                                paiSubtelaId: st.paiSubtelaId || '',
                                rotas: rotasSt.join(' | '),
                                titulos: titsSt.join(' | '),
                                variavelRetornoTitulo: st.variavelRetornoTitulo || ''
                            };
                            ide.navegarPara({ tipo: 'subtelas' });
                        }, '#38bdf8')
                    ]
                });
                colRotas.corpo.appendChild(card);
            });
            if (col1Full) colRotas.wrap.style.gridColumn = '1 / -1';
            gradePipeline.appendChild(colRotas.wrap);

            // COLUNA 2: Objetos (Wireframe por Tela/Subtela) (Edição 1 a 1, em Lote e botão '+')
            const colDom = this._criarColunaVisual(
                '🧩 2. Objetos',
                '#f59e0b',
                [{ texto: Object.keys(objs).length + ' elementos', dica: 'Clique para listar/editar todos os objetos', onClick: () => ide.navegarPara({ tipo: 'objetos' }) }],
                () => ide._iniciarNovoObjeto(ctx),
                'Adicionar novo Objeto DOM ao contexto',
                () => { ide.mapaVisualAmpliado.col2 = !col2Amp; ide.renderizar(); },
                col2Amp
            );
            const dicaWire = dom('div', { fontSize: '10px', color: '#94a3b8', padding: '2px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px' });
            dicaWire.appendChild(dom('span', null, '💡 Clique no título p/ lote · + cria no painel · Ctrl+Clique seleciona vários · Clique simples edita 1 a 1'));
            const selLote = Array.isArray(ide.objetosSelecionadosLote) ? ide.objetosSelecionadosLote.filter((id) => Boolean(objs[id])) : [];
            if (selLote.length > 0) {
                const barraSel = dom('div', { display: 'flex', gap: '4px', alignItems: 'center' });
                barraSel.appendChild(ide._microBtn('✎ Editar ' + selLote.length + ' selecionado(s)', 'Abrir editor em lote para os objetos marcados', false, () => {
                    ide.abrirEditorObjetosLote('SELECIONADOS', selLote.slice(), 'Seleção Manual (' + selLote.length + ' objs)');
                }, '#fcd34d'));
                barraSel.appendChild(ide._microBtn('×', 'Limpar seleção múltipla', false, () => {
                    ide.objetosSelecionadosLote = [];
                    ide.renderizar();
                }, '#fca5a5'));
                dicaWire.appendChild(barraSel);
            }
            colDom.corpo.appendChild(dicaWire);

            const idsSubSetCol3 = new Set(subtelas.map((s) => s.id));
            const gruposCol3 = [{
                id: '',
                nomeBase: '',
                nome: '🏛️ Contexto (Janela Principal)',
                ids: Object.keys(objs).sort().filter((id) => {
                    const sid = String((objs[id] && objs[id].subtelaId) || '');
                    return !sid || sid === '__contexto__' || !idsSubSetCol3.has(sid);
                })
            }].concat(subtelas.map((st) => ({
                id: st.id,
                nomeBase: st.nome || st.id,
                nome: (st.tipoContainer === 'iframe' ? '🪟 ' : '🗔 ') + (st.nome || st.id),
                ids: Object.keys(objs).sort().filter((id) => String((objs[id] && objs[id].subtelaId) || '') === st.id)
            })));
            gruposCol3.forEach((st) => {
                const idsDaSub = st.ids;
                if (idsDaSub.length === 0) return;
                const janOk = temTeste && (st.id === '' ? (Array.isArray(estadoTeste.guias) && estadoTeste.guias.length > 0) : (subsAtivasTeste.has(String(st.id)) || subsAtivasTeste.has(String(st.nomeBase || ''))));
                const janErro = temTeste && !janOk;
                const bgBarraJan = janErro ? '#450a0a' : '#1e293b';
                const corBarraJan = janErro ? '#fca5a5' : (janOk ? '#6ee7b7' : '#e2e8f0');
                const janela = dom('div', {
                    background: janErro ? 'rgba(69, 10, 10, 0.2)' : '#0f172a',
                    border: '1px solid ' + (janErro ? '#ef4444' : (janOk ? '#059669' : '#334155')),
                    borderRadius: '6px',
                    overflow: 'hidden'
                });
                const barraJanela = dom('div', {
                    padding: '4px 8px',
                    background: bgBarraJan,
                    borderBottom: '1px solid ' + (janErro ? '#991b1b' : (janOk ? '#065f46' : '#334155')),
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '10.5px',
                    fontWeight: '700',
                    color: corBarraJan,
                    cursor: 'pointer'
                });
                barraJanela.title = (janErro ? 'Janela/Subtela não aberta na guia atual · ' : '') + 'Clique no título para editar todos os ' + idsDaSub.length + ' objetos deste painel/janela ao mesmo tempo';
                barraJanela.addEventListener('mouseenter', () => { barraJanela.style.background = janErro ? '#7f1d1d' : '#27354d'; barraJanela.style.color = '#fcd34d'; });
                barraJanela.addEventListener('mouseleave', () => { barraJanela.style.background = bgBarraJan; barraJanela.style.color = corBarraJan; });
                barraJanela.addEventListener('click', () => {
                    if (typeof ide.abrirEditorObjetosLote === 'function') {
                        ide.abrirEditorObjetosLote(st.id || '__contexto__', idsDaSub, st.nome || st.id);
                    }
                });
                barraJanela.appendChild(dom('span', null, st.nome));
                const dirJan = dom('div', { display: 'flex', alignItems: 'center', gap: '5px' });
                dirJan.appendChild(dom('span', { color: '#f59e0b' }, '✎ ' + idsDaSub.length + ' objs'));

                dirJan.appendChild(ide._microBtn('+', 'Adicionar novo objeto DOM em ' + (st.nome || st.id), false, (ev) => {
                    ev.stopPropagation();
                    ide._iniciarNovoObjeto(ctx, st.id);
                }, '#34d399'));
                barraJanela.appendChild(dirJan);
                janela.appendChild(barraJanela);

                const pacVarsVis = typeof ide._obterPacoteVariaveisContexto === 'function' ? ide._obterPacoteVariaveisContexto(ctx) : { vinculosDom: [] };
                const vinculosPorObj = {};
                (pacVarsVis.vinculosDom || []).forEach((v) => {
                    if (!v || !v.objeto) return;
                    if (!vinculosPorObj[v.objeto]) vinculosPorObj[v.objeto] = [];
                    vinculosPorObj[v.objeto].push(v);
                });

                const nuvemChips = col2Amp
                    ? dom('div', { padding: '6px', display: 'grid', gridTemplateColumns: col2Full ? 'repeat(auto-fill, minmax(310px, 1fr))' : '1fr', gap: '4px' })
                    : dom('div', { padding: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' });
                idsDaSub.forEach((idObj) => {
                    const o = objs[idObj];
                    const marcadoLote = selLote.includes(idObj);
                    const sels = ide.normalizarSeletores(o);
                    const sel0 = sels[0] || { tipo: 'CSS', expressao: '' };
                    const varsObj = vinculosPorObj[idObj] || [];
                    const infoObjVivo = estadoTeste && estadoTeste.historicoObjs && estadoTeste.historicoObjs[idObj];
                    const objOk = temTeste && Boolean(infoObjVivo && infoObjVivo.status === 'ok' && infoObjVivo.qtd > 0);
                    const objStale = temTeste && !objOk && Boolean(infoObjVivo && infoObjVivo.status === 'stale');
                    const objErro = temTeste && !objOk && !objStale;
                    const bgChip = marcadoLote ? '#064e3b' : (objErro ? 'rgba(69, 10, 10, 0.35)' : (o._editado ? '#451a03' : '#020617'));
                    const bordaChip = marcadoLote ? '1px solid #34d399' : (objOk ? '1px solid #059669' : (objErro ? '1px solid #ef4444' : (objStale ? '1px dashed #d97706' : (o._editado ? '1px solid #f59e0b' : '1px solid #334155'))));
                    const corNomeObj = marcadoLote ? '#6ee7b7' : (objErro ? '#fca5a5' : (objOk ? '#6ee7b7' : (objStale ? '#fbbf24' : (o._editado ? '#fde68a' : '#7dd3fc'))));
                    const sufStatusCompacto = objOk ? (' ✓' + infoObjVivo.qtd) : (objErro ? ' ⚠ 0' : (objStale ? (' ⏱' + infoObjVivo.ultimoQtd) : ''));
                    const chip = col2Amp
                        ? dom('div', {
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                            padding: '4px 7px',
                            borderRadius: '4px',
                            background: bgChip,
                            border: bordaChip,
                            fontFamily: 'Consolas, monospace',
                            fontSize: '10.5px',
                            cursor: 'pointer'
                        })
                        : dom('span', {
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: bgChip,
                            border: bordaChip,
                            color: corNomeObj,
                            fontFamily: 'Consolas, monospace',
                            fontSize: '10.5px',
                            cursor: 'pointer'
                        }, (marcadoLote ? '✓ @' : '@') + idObj + sufStatusCompacto + (varsObj.length > 0 ? ' · 🔗' + varsObj.length : ''));
                    if (col2Amp) {
                        const editandoEste = ide.objEditInline && ide.objEditInline.id === idObj;
                        if (editandoEste) {
                            const edO = ide.objEditInline;
                            const linEd = dom('div', { display: 'grid', gridTemplateColumns: '64px minmax(90px, 1fr) auto', gap: '4px', alignItems: 'center' });
                            linEd.addEventListener('click', (ev) => ev.stopPropagation());
                            const sTpIn = document.createElement('select');
                            Object.assign(sTpIn.style, { padding: '2px', borderRadius: '3px', background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', fontSize: '10px' });
                            ['CSS', 'XPATH', 'TEXTO'].forEach((t) => { const op = dom('option', null, t); op.value = t; if (t === String(edO.tipo || 'CSS').toUpperCase()) op.selected = true; sTpIn.appendChild(op); });
                            sTpIn.addEventListener('change', () => { edO.tipo = sTpIn.value; });
                            const inpExIn = document.createElement('input');
                            inpExIn.type = 'text';
                            inpExIn.value = edO.expressao || '';
                            Object.assign(inpExIn.style, { padding: '2px 5px', borderRadius: '3px', background: '#0f172a', color: '#a7f3d0', border: '1px solid #38bdf8', fontSize: '10px', fontFamily: 'Consolas, monospace' });
                            inpExIn.addEventListener('input', () => { edO.expressao = inpExIn.value; });
                            const confirmarInline = async () => {
                                const exprN = inpExIn.value.trim();
                                if (!exprN) return;
                                const tipoN = sTpIn.value.toLowerCase();
                                const baseObj = JSON.parse(JSON.stringify(o));
                                delete baseObj._origem; delete baseObj._editado;
                                baseObj.contextoId = baseObj.contextoId || ctx.id;
                                baseObj.seletor = exprN;
                                baseObj.tipo = tipoN;
                                baseObj.seletores = Array.isArray(baseObj.seletores) && baseObj.seletores.length > 0 ? baseObj.seletores : [{ tipo: tipoN, expressao: exprN }];
                                baseObj.seletores[0] = Object.assign({}, baseObj.seletores[0] || {}, { tipo: tipoN, expressao: exprN });
                                ide.objetosUsuario[idObj] = baseObj;
                                ide.objEditInline = null;
                                await ide.persistirTudo('Seletor de "@' + idObj + '" atualizado!');
                            };
                            inpExIn.addEventListener('keydown', (kev) => {
                                if (kev.key === 'Enter') { kev.preventDefault(); confirmarInline(); }
                                else if (kev.key === 'Escape') { kev.preventDefault(); ide.objEditInline = null; ide.renderizar(); }
                            });
                            requestAnimationFrame(() => { try { inpExIn.focus(); } catch (_) { } });
                            const acIn = dom('div', { display: 'flex', gap: '2px' });
                            acIn.appendChild(ide._microBtn('✓', 'Confirmar edição direta', false, async (ev) => {
                                ev.stopPropagation();
                                await confirmarInline();
                            }, '#34d399'));
                            acIn.appendChild(ide._microBtn('✕', 'Cancelar edição', false, (ev) => {
                                ev.stopPropagation();
                                ide.objEditInline = null;
                                ide.renderizar();
                            }, '#fca5a5'));
                            linEd.appendChild(sTpIn); linEd.appendChild(inpExIn); linEd.appendChild(acIn);
                            chip.appendChild(linEd);
                        } else {
                            const linhaPrin = dom('div', { display: 'grid', gridTemplateColumns: 'auto 44px minmax(70px, 1fr) auto auto', alignItems: 'center', gap: '5px' });
                            linhaPrin.appendChild(dom('strong', { color: corNomeObj, whiteSpace: 'nowrap' }, (marcadoLote ? '✓ @' : '@') + idObj));
                            linhaPrin.appendChild(dom('span', { color: '#94a3b8', fontSize: '9.5px', textAlign: 'center', background: '#0f172a', borderRadius: '3px', padding: '1px 3px' }, sel0.tipo));
                            linhaPrin.appendChild(dom('span', { color: objErro ? '#fca5a5' : '#a7f3d0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '10px' }, sel0.expressao || '(vazio)'));
                            if (objOk) {
                                const bOk = dom('span', { color: '#34d399', fontSize: '9.5px', fontWeight: '700' }, '✓' + infoObjVivo.qtd);
                                bOk.title = infoObjVivo.qtd + ' elemento(s) encontrado(s) na guia aberta';
                                linhaPrin.appendChild(bOk);
                            } else if (objStale) {
                                const bSt = dom('span', { color: '#fbbf24', fontSize: '9.5px', borderBottom: '1px dashed #d97706' }, '⏱' + infoObjVivo.ultimoQtd);
                                bSt.title = 'Não encontrado agora · Último retorno (' + infoObjVivo.ultimoQtd + ') em ' + ide._formatarDataHoraCurta(infoObjVivo.ultimoTs);
                                linhaPrin.appendChild(bSt);
                            } else if (objErro) {
                                const bEr = dom('span', { color: '#fca5a5', fontSize: '9.5px', fontWeight: '700' }, '✕ 0');
                                bEr.title = 'Objeto não encontrado na guia aberta';
                                linhaPrin.appendChild(bEr);
                            } else {
                                linhaPrin.appendChild(dom('span'));
                            }
                            linhaPrin.appendChild(ide._microBtn('✎', 'Edição rápida do seletor (✓/✕)', false, (ev) => {
                                ev.stopPropagation();
                                ide.objEditInline = { id: idObj, tipo: sel0.tipo || 'CSS', expressao: sel0.expressao || '' };
                                ide.renderizar();
                            }, '#38bdf8'));
                            chip.appendChild(linhaPrin);
                        }
                        if (varsObj.length > 0) {
                            const linhaVars = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', paddingTop: '3px', borderTop: '1px dashed #1e293b' });
                            varsObj.forEach((v) => {
                                const detalheV = (v.propriedade || 'Text') + (v.transformacoes ? ' ✂ ' + v.transformacoes : '') + (v.regex ? ' /' + v.regex + '/' : '');
                                const erroSintaxeV = typeof ide._validarAcoesStringVinculo === 'function' ? ide._validarAcoesStringVinculo(v.transformacoes, v.regex) : null;
                                const infoV = estadoTeste && estadoTeste.historicoVars && estadoTeste.historicoVars[v.variavel];
                                const ehErroV = Boolean(erroSintaxeV || (infoV && infoV.status === 'erro'));
                                let resTxt = '';
                                let corV = '#22d3ee';
                                let bordaV = '1px solid #164e63';
                                let bgV = '#0f172a';
                                let tipV = 'Clique para editar a variável associada ' + v.variavel;
                                if (ehErroV) {
                                    resTxt = ' ⚠ Erro';
                                    corV = '#fca5a5';
                                    bordaV = '1px solid #ef4444';
                                    bgV = 'rgba(69, 10, 10, 0.45)';
                                    const msgErrV = [erroSintaxeV, (infoV && infoV.status === 'erro' && infoV.erro) ? String(infoV.erro) : ''].filter(Boolean).join(' | ');
                                    tipV = (msgErrV ? (msgErrV + '\n') : '') + tipV;
                                } else if (infoV && infoV.status === 'ok') {
                                    resTxt = infoV.atual === null ? ' = null' : (infoV.atual === '' ? ' = "" (vazio)' : (' = ' + JSON.stringify(infoV.atual)));
                                    corV = (infoV.atual === null || infoV.atual === '') ? '#94a3b8' : '#6ee7b7';
                                    bordaV = '1px solid #059669';
                                    tipV = 'Atualizado em ' + ide._formatarDataHoraCurta(infoV.ultimoTs || estadoTeste.ts) + '\n' + tipV;
                                } else if (infoV && infoV.status === 'stale') {
                                    resTxt = ' ⏱ ' + JSON.stringify(infoV.ultimoValido);
                                    corV = '#fbbf24';
                                    bordaV = '1px dashed #d97706';
                                    tipV = 'Sem retorno agora · Último retorno em ' + ide._formatarDataHoraCurta(infoV.ultimoTs) + '\n' + tipV;
                                }
                                const pillV = dom('div', {
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    background: bgV,
                                    border: bordaV,
                                    color: corV,
                                    fontSize: '10px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    flexDirection: 'column',
                                    gap: '1px'
                                });
                                pillV.appendChild(dom('span', { fontWeight: '700' }, '🔗 ' + v.variavel + resTxt));
                                pillV.appendChild(dom('span', {
                                    fontFamily: '"Arial Narrow", Arial, sans-serif',
                                    fontSize: '8.5px',
                                    color: ehErroV ? '#fecaca' : '#94a3b8',
                                    lineHeight: '1.1'
                                }, detalheV));
                                pillV.title = tipV;
                                pillV.addEventListener('click', (ev) => {
                                    ev.stopPropagation();
                                    ide.abaVariaveisAtiva = 'vinculos';
                                    ide.rascunhoNovoVinculoDom = JSON.parse(JSON.stringify(v));
                                    ide.navegarPara({ tipo: 'variaveis' });
                                });
                                linhaVars.appendChild(pillV);
                            });
                            chip.appendChild(linhaVars);
                        }
                    }
                    const infoVarsTip = varsObj.length > 0 ? ('\nVariáveis: ' + varsObj.map((v) => v.variavel).join(', ')) : '';
                    chip.title = (o.descricao || o.nomeOriginalPad || idObj) + infoVarsTip + '\n(Clique: editar 1 a 1 | Ctrl+Clique: selecionar múltiplos)\n' + sels.map((s) => '[' + s.tipo + '] ' + s.expressao).join('\n');
                    chip.addEventListener('click', (ev) => {
                        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) {
                            ev.preventDefault();
                            ev.stopPropagation();
                            if (!Array.isArray(ide.objetosSelecionadosLote)) ide.objetosSelecionadosLote = [];
                            const ix = ide.objetosSelecionadosLote.indexOf(idObj);
                            if (ix >= 0) ide.objetosSelecionadosLote.splice(ix, 1);
                            else ide.objetosSelecionadosLote.push(idObj);
                            ide.renderizar();
                            return;
                        }
                        ide.abrirItemEmAba('editor_objeto', idObj, idObj);
                    });
                    nuvemChips.appendChild(chip);
                });
                janela.appendChild(nuvemChips); colDom.corpo.appendChild(janela);
            });
            if (col2Full) colDom.wrap.style.gridColumn = '1 / -1';
            gradePipeline.appendChild(colDom.wrap);

            // COLUNA 3: Comandos (Rotinas & Eventos) (com badges clicáveis + botão '+')
            const colEventos = this._criarColunaVisual(
                '⚡ 3. Comandos',
                '#34d399',
                [
                    { texto: subfluxos.length + eventos.length + ' comandos', cor: '#c084fc', dica: 'Clique para listar/editar todos os comandos', onClick: () => ide.navegarPara({ tipo: 'comandos' }) },
                    { texto: evsCtx.length + ' eventos', cor: '#34d399', dica: 'Clique para gerenciar Eventos associados a Telas e Objetos', onClick: () => ide.navegarPara({ tipo: 'eventos' }) }
                ],
                () => ide._iniciarNovoComando(ctx, 'manual'),
                'Adicionar novo Comando (Função / Procedimento)',
                () => { ide.mapaVisualAmpliado.col3 = !col3Amp; ide.renderizar(); },
                col3Amp
            );
            eventos.forEach((ev) => {
                const card = dom('div', {
                    padding: '8px 10px',
                    background: '#0f172a',
                    border: '1px solid #1e293b',
                    borderLeft: '3px solid ' + (ev.ativo !== false ? '#34d399' : '#64748b'),
                    borderRadius: '6px',
                    cursor: 'pointer'
                });
                card.addEventListener('click', () => ide.abrirItemEmAba('editor_comando', ev.id, ev.nome || ev.id));

                const cab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
                cab.appendChild(dom('strong', { color: '#f8fafc', fontSize: '11.5px' }, (ev.ativo !== false ? '🟢 ' : '⚪ ') + (ev.nome || ev.id)));
                const btnToggle = ide._microBtn(ev.ativo !== false ? 'ON' : 'OFF', 'Alternar ativação imediata do evento', false, async (e) => {
                    e.stopPropagation();
                    await ide.alternarAtivoComandoRapido(ctx, ev);
                }, ev.ativo !== false ? '#34d399' : '#94a3b8');
                cab.appendChild(btnToggle);
                card.appendChild(cab);

                card.appendChild(dom('div', { fontSize: '10.5px', color: '#94a3b8', marginTop: '3px', fontFamily: 'Consolas, monospace' },
                    'Gatilho: ' + ev.gatilho + '  •  ' + ide.contarPassosTotais(ev.passos) + ' nós'));
                if (col3Amp && Array.isArray(ev.passos) && ev.passos.length > 0) {
                    const linNos = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px', marginTop: '5px', paddingTop: '4px', borderTop: '1px dashed #1e293b' });
                    ev.passos.slice(0, 10).forEach((p, idxP) => {
                        const ac = String((p && p.acao) || 'STEP').toUpperCase();
                        const meta = ide.obterMetaAcao(ac);
                        const res = (p && (p.subfluxo || p.objeto || p.variavel || p.substatus)) ? String(p.subfluxo || p.objeto || p.variavel || p.substatus).slice(0, 16) : '';
                        const chN = dom('span', { padding: '1px 5px', borderRadius: '3px', background: '#020617', border: '1px solid #334155', color: meta.cor || '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '9.5px', cursor: 'pointer' }, meta.tag + (res ? ':' + res : ''));
                        chN.title = 'Clique para editar nó #' + (idxP + 1) + ' (' + ac + ')';
                        chN.addEventListener('click', (e) => {
                            e.stopPropagation();
                            ide.abrirItemEmAba('editor_comando', ev.id, ev.nome || ev.id);
                            ide.caminhoLinhaSelecionada = [idxP];
                            ide.caminhoLinhaEditando = [idxP];
                            ide.renderizar();
                        });
                        linNos.appendChild(chN);
                    });
                    card.appendChild(linNos);
                }
                colEventos.corpo.appendChild(card);
            });
            if (col3Amp && subfluxos.length > 0) {
                const boxSubs = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '6px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px' });
                boxSubs.appendChild(dom('div', { width: '100%', fontSize: '10px', color: '#c084fc', fontWeight: '700' }, '📜 Comandos (' + subfluxos.length + ' - clique para editar):'));
                subfluxos.forEach((sb) => {
                    const chS = dom('span', { padding: '2px 6px', borderRadius: '4px', background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0', fontSize: '10px', cursor: 'pointer' }, (sb.nome || sb.id).slice(0, 28) + ' (' + ide.contarPassosTotais(sb.passos) + ')');
                    chS.title = 'Editar sub-rotina "' + (sb.nome || sb.id) + '"';
                    chS.addEventListener('click', () => ide.abrirItemEmAba('editor_comando', sb.id, sb.nome || sb.id));
                    boxSubs.appendChild(chS);
                });
                colEventos.corpo.appendChild(boxSubs);
            }

            if (col3Amp && evsCtx.length > 0) {
                const boxEvs = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '6px', background: '#0b1120', border: '1px solid #065f46', borderRadius: '6px' });
                boxEvs.appendChild(dom('div', { width: '100%', fontSize: '10px', color: '#34d399', fontWeight: '700' }, '🔔 Eventos Associados (' + evsCtx.length + '):'));
                evsCtx.forEach((evC) => {
                    const chE = dom('span', { padding: '2px 6px', borderRadius: '4px', background: '#0f172a', border: '1px solid #1e293b', color: evC.ativo !== false ? '#6ee7b7' : '#64748b', fontSize: '10px', cursor: 'pointer' }, (evC.nome || evC.id) + ' [' + (evC.tipoEvento || evC.gatilho || '') + ']');
                    chE.title = 'Gerenciar evento "' + (evC.nome || evC.id) + '"';
                    chE.addEventListener('click', () => { ide.rascunhoEvento = JSON.parse(JSON.stringify(evC)); ide.navegarPara({ tipo: 'eventos' }); });
                    boxEvs.appendChild(chE);
                });
                colEventos.corpo.appendChild(boxEvs);
            }
            const btnVerTodosFluxos = dom('button', {
                width: '100%',
                padding: '6px',
                marginTop: '4px',
                borderRadius: '5px',
                border: '1px dashed #475569',
                background: 'rgba(30, 41, 59, 0.5)',
                color: '#cbd5e1',
                fontSize: '11px',
                fontWeight: '600',
                cursor: 'pointer'
            }, '📜 Explorar todos os Comandos do Contexto ➔');
            btnVerTodosFluxos.type = 'button';
            btnVerTodosFluxos.addEventListener('click', () => ide.navegarPara({ tipo: 'comandos' }));
            colEventos.corpo.appendChild(btnVerTodosFluxos);
            if (col3Full) colEventos.wrap.style.gridColumn = '1 / -1';
            gradePipeline.appendChild(colEventos.wrap);

            canvas.appendChild(gradePipeline);
            return canvas;
        }

        _criarColunaVisual(titulo, corDestaque, badgesOuTxt, onAdicionar = null, dicaAdicionar = 'Adicionar novo', onAmpliar = null, ampliado = false) {
            const wrap = dom('div', {
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid #1e293b',
                borderTop: '3px solid ' + corDestaque,
                borderRadius: '8px',
                padding: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
            });
            const cab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            const listaBadges = Array.isArray(badgesOuTxt) ? badgesOuTxt : [{ texto: String(badgesOuTxt || ''), cor: corDestaque }];
            const acaoTitulo = listaBadges.find((b) => b && typeof b.onClick === 'function');
            const titEl = dom('strong', { color: '#f8fafc', fontSize: '12px', cursor: acaoTitulo ? 'pointer' : 'default', transition: 'color 0.15s' }, titulo);
            if (acaoTitulo) {
                titEl.title = acaoTitulo.dica || ('Clique para abrir e editar: ' + titulo);
                titEl.addEventListener('mouseenter', () => { titEl.style.color = corDestaque; });
                titEl.addEventListener('mouseleave', () => { titEl.style.color = '#f8fafc'; });
                titEl.addEventListener('click', (ev) => { ev.stopPropagation(); acaoTitulo.onClick(ev); });
            }
            cab.appendChild(titEl);
            const dirCab = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' });
            listaBadges.forEach((b) => {
                const p = this.ide._pill(b.texto, '#020617', b.cor || corDestaque);
                if (typeof b.onClick === 'function') {
                    p.style.cursor = 'pointer';
                    if (b.dica) p.title = b.dica;
                    p.addEventListener('click', (ev) => { ev.stopPropagation(); b.onClick(ev); });
                }
                dirCab.appendChild(p);
            });
            if (typeof onAdicionar === 'function') {
                const btnPlus = this.ide._microBtn('+', dicaAdicionar, false, (ev) => { ev.stopPropagation(); onAdicionar(ev); }, corDestaque);
                btnPlus.style.fontWeight = '700';
                btnPlus.style.padding = '1px 7px';
                dirCab.appendChild(btnPlus);
            }
            cab.appendChild(dirCab);
            wrap.appendChild(cab);

            const corpo = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });
            wrap.appendChild(corpo);
            return { wrap, corpo };
        }

        ordenarSubtelasHierarquia(subtelas) {
            const lista = Array.isArray(subtelas) ? subtelas : [];
            const comIdx = lista.map((s, idx) => ({ st: s, idxOriginal: idx }));
            const mapaIds = new Set(lista.map((s) => s.id));
            const ordenadas = [];
            const visitados = new Set();
            const percorrer = (paiId, nivel) => {
                comIdx.forEach((item) => {
                    const s = item.st;
                    const pEf = (s.paiSubtelaId && mapaIds.has(s.paiSubtelaId) && s.paiSubtelaId !== s.id) ? s.paiSubtelaId : '';
                    if (pEf === paiId && !visitados.has(s.id)) {
                        visitados.add(s.id);
                        ordenadas.push({ st: s, idxOriginal: item.idxOriginal, nivel });
                        percorrer(s.id, nivel + 1);
                    }
                });
            };
            percorrer('', 0);
            comIdx.forEach((item) => { if (!visitados.has(item.st.id)) ordenadas.push({ st: item.st, idxOriginal: item.idxOriginal, nivel: 0 }); });
            return ordenadas;
        }

        criarCardSubtelaVisual(opts) {
            const ide = this.ide;
            const { ctx, st, nivel = 0, mapaNomes, cmds = [], objs = {}, ampliado = false, estadoTeste = null, subsAtivasTeste = null, acoesExtra = [], metaRotasExtra = null, corpoExtra = null, clickNavega = true } = opts;
            const cmdsSub = cmds.filter((c) => c.subtelaId === st.id);
            const idsObjSub = Object.keys(objs).sort().filter((k) => String((objs[k] && objs[k].subtelaId) || '') === st.id);
            const temTeste = Boolean(estadoTeste && estadoTeste.ts);
            const subAtiva = temTeste && Boolean(subsAtivasTeste && (subsAtivasTeste.has(String(st.id)) || subsAtivasTeste.has(String(st.nome || ''))));
            const subErro = temTeste && !subAtiva;
            const corBordaEsq = subErro ? '#ef4444' : (subAtiva ? '#10b981' : (st.tipoContainer === 'iframe' ? '#818cf8' : (nivel > 0 ? '#0ea5e9' : '#38bdf8')));
            const corBordaCard = subErro ? '#991b1b' : (subAtiva ? '#065f46' : '#1e293b');

            const card = dom('div', {
                padding: '8px 10px',
                marginLeft: (nivel * 16) + 'px',
                background: subErro ? 'rgba(69, 10, 10, 0.35)' : '#0f172a',
                border: '1px solid ' + corBordaCard,
                borderLeft: '3px solid ' + corBordaEsq,
                borderRadius: '6px',
                cursor: clickNavega ? 'pointer' : 'default'
            });
            if (subErro) card.title = 'Subtela "' + (st.nome || st.id) + '" não encontrada / não aberta no teste atual';
            card.addEventListener('mouseenter', () => { card.style.borderColor = subErro ? '#ef4444' : (subAtiva ? '#10b981' : '#38bdf8'); card.style.borderLeftColor = corBordaEsq; });
            card.addEventListener('mouseleave', () => { card.style.borderColor = corBordaCard; card.style.borderLeftColor = corBordaEsq; });
            if (clickNavega) {
                card.addEventListener('click', () => ide.navegarPara({ tipo: 'comandos', filtroSubtela: st.id }));
            }

            const cabSt = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            const pref = (nivel > 0 ? '↳ ' : (st.tipoContainer === 'iframe' ? '🪟 ' : '📍 '));
            const nomePai = st.paiSubtelaId && mapaNomes ? (' (' + (mapaNomes.get(st.paiSubtelaId) || st.paiSubtelaId) + ')') : '';
            cabSt.appendChild(dom('div', { fontWeight: '700', color: subErro ? '#fca5a5' : (subAtiva ? '#6ee7b7' : '#f8fafc'), fontSize: '12px' }, pref + (st.nome || st.id) + nomePai));
            const acoesSt = dom('div', { display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' });
            acoesExtra.forEach((btn) => { if (btn) acoesSt.appendChild(btn); });
            cabSt.appendChild(acoesSt);
            card.appendChild(cabSt);

            if (st.tipoContainer === 'iframe' && st.seletorFrame) {
                card.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#a5b4fc', marginTop: '3px' }, '🪟 Frame: ' + st.seletorFrame));
            }
            if (metaRotasExtra) {
                card.appendChild(metaRotasExtra);
            } else {
                const rotaTxt = (st.rotas || [])[0] || '';
                if (rotaTxt) card.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#38bdf8', marginTop: '3px', wordBreak: 'break-all' }, rotaTxt));
            }

            const meta = dom('div', { display: 'flex', gap: '6px', marginTop: '6px', alignItems: 'center', flexWrap: 'wrap' });
            const pillFlux = ide._pill(cmdsSub.length + ' fluxos', '#1e293b', '#c084fc');
            pillFlux.style.cursor = 'pointer';
            pillFlux.title = 'Clique para ver os ' + cmdsSub.length + ' fluxos desta subtela';
            pillFlux.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'comandos', filtroSubtela: st.id }); });
            const pillObj = ide._pill(idsObjSub.length + ' objetos', '#1e293b', '#60a5fa');
            pillObj.style.cursor = 'pointer';
            pillObj.title = 'Clique para ver os ' + idsObjSub.length + ' objetos desta subtela';
            pillObj.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'objetos', filtroSubtela: st.id }); });
            meta.appendChild(pillFlux);
            meta.appendChild(pillObj);
            card.appendChild(meta);

            if (ampliado && (cmdsSub.length > 0 || idsObjSub.length > 0)) {
                const boxDet = dom('div', { marginTop: '6px', paddingTop: '5px', borderTop: '1px dashed #1e293b', display: 'flex', flexDirection: 'column', gap: '4px' });
                if (cmdsSub.length > 0) {
                    const linF = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px' });
                    cmdsSub.forEach((cs) => {
                        const cf = dom('span', { padding: '1px 5px', borderRadius: '3px', background: '#020617', border: '1px solid #4c1d95', color: '#d8b4fe', fontSize: '10px', cursor: 'pointer' }, (cs.gatilho && cs.gatilho !== 'manual' ? '⚡ ' : '📜 ') + (cs.nome || cs.id).slice(0, 26));
                        cf.title = 'Clique para editar o fluxo "' + (cs.nome || cs.id) + '"';
                        cf.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_comando', cs.id, cs.nome || cs.id); });
                        linF.appendChild(cf);
                    });
                    boxDet.appendChild(linF);
                }
                if (idsObjSub.length > 0) {
                    const linO = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '3px' });
                    idsObjSub.forEach((idO) => {
                        const hO = (temTeste && estadoTeste.historicoObjs) ? estadoTeste.historicoObjs[idO] : null;
                        const oOk = Boolean(hO && hO.status === 'ok' && hO.qtd > 0);
                        const oStale = Boolean(!oOk && hO && hO.status === 'stale');
                        const bgO = temTeste ? (oOk ? '#064e3b' : (oStale ? '#451a03' : '#450a0a')) : '#020617';
                        const brdO = temTeste ? (oOk ? '1px solid #10b981' : (oStale ? '1px dashed #d97706' : '1px solid #ef4444')) : '1px solid #1e3a8a';
                        const corO = temTeste ? (oOk ? '#6ee7b7' : (oStale ? '#fbbf24' : '#fca5a5')) : '#93c5fd';
                        const sufO = temTeste ? (oOk ? (' ✓' + hO.qtd) : (oStale ? (' ⏱' + hO.ultimoQtd) : ' ⚠')) : '';
                        const co = dom('span', { padding: '1px 5px', borderRadius: '3px', background: bgO, border: brdO, color: corO, fontFamily: 'Consolas, monospace', fontSize: '9.5px', cursor: 'pointer' }, '@' + idO + sufO);
                        co.title = (temTeste && !oOk && !oStale ? 'Não encontrado na guia aberta · ' : '') + 'Clique para editar o objeto @' + idO;
                        co.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_objeto', idO, idO); });
                        linO.appendChild(co);
                    });
                    boxDet.appendChild(linO);
                }
                card.appendChild(boxDet);
            }
            if (corpoExtra) card.appendChild(corpoExtra);
            return card;
        }

        // =====================================================================
        // 2. CANVAS DE FLUXOGRAMA VISUAL DE ALGORITMOS (NODE / FLOWCHART BUILDER)
        // =====================================================================
        renderizarFluxogramaComando(cmd, objsCtx, ctx) {
            const ide = this.ide;
            const wrapper = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            // Paleta Visual de Blocos Rápidos (Toolbox)
            const paleta = dom('div', {
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 8px',
                background: '#0b1120',
                border: '1px solid #334155',
                borderRadius: '6px'
            });
            paleta.appendChild(dom('span', { fontSize: '10.5px', fontWeight: '700', color: '#94a3b8', marginRight: '4px' }, '🧰 PALETA DE NÓS:'));

            const blocosPaleta = [
                { acao: 'SET_STATUS', icone: '📡', nome: '+Status', cor: '#10b981', padrao: { acao: 'SET_STATUS', substatus: 'Processando...' } },
                { acao: 'CLICK', icone: '🖱️', nome: '+Clique', cor: '#3b82f6', padrao: { acao: 'CLICK', objeto: Object.keys(objsCtx)[0] || '' } },
                { acao: 'POPULATE_TEXT', icone: '✏️', nome: '+Texto', cor: '#eab308', padrao: { acao: 'POPULATE_TEXT', objeto: Object.keys(objsCtx)[0] || '', texto: '' } },
                { acao: 'GET_ELEMENT_DETAIL', icone: '🔍', nome: '+Ler DOM', cor: '#06b6d4', padrao: { acao: 'GET_ELEMENT_DETAIL', objeto: Object.keys(objsCtx)[0] || '', atributo: 'Own Text', variavelDestino: 'estado.sessao.valor' } },
                { acao: 'IF_CONDITION', icone: '🔀', nome: '+Se / Senão', cor: '#a855f7', padrao: { acao: 'IF_CONDITION', condicao: { operador: 'truthy', variavel: 'v_Condicao' }, entao: [], senao: [] } },
                { acao: 'LOOP_WHILE', icone: '🔁', nome: '+Loop', cor: '#f97316', padrao: { acao: 'LOOP_WHILE', maxIteracoes: 3, condicao: { operador: 'falsy', variavel: 'v_Pronto' }, passos: [] } },
                { acao: 'TAB_CHECK_MATCH', icone: '🗂️', nome: '+Checar Guia', cor: '#14b8a6', padrao: { acao: 'TAB_CHECK_MATCH', padraoUrl: 'listAutosDigitais.seam', objetoVerificar: 'autosNProc', textoEsperado: '${_Processo_Agora_Tarefa_N}', modoMatch: 'igual', variavelDestino: 'v_AutosConfirmado' } },
                { acao: 'TAB_ACTION_MATCH', icone: '⚡', nome: '+Agir Guia', cor: '#14b8a6', padrao: { acao: 'TAB_ACTION_MATCH', padraoUrl: 'listAutosDigitais.seam', objetoVerificar: 'autosNProc', textoEsperado: '${_Processo_Agora_Tarefa_N}', modoMatch: 'igual', acaoNaAba: 'preencher', objetoAcao: 'autosPesquisa', textoPreencher: '${_Processo_Agora_Tarefa_N}' } },
                { acao: 'WAIT_MS', icone: '⏱️', nome: '+Pausa', cor: '#64748b', padrao: { acao: 'WAIT_MS', ms: 500 } },
                { acao: 'CALL_SUBFLOW', icone: '🧩', nome: '+Sub (Int/Ext)', cor: '#6366f1', padrao: { acao: 'CALL_SUBFLOW', escopoChamada: 'interna', subfluxo: 'Checkagem' } },
                { acao: 'RETURN', icone: '↩️', nome: '+Return', cor: '#a78bfa', padrao: { acao: 'RETURN', valor: 'true' } },
                { acao: 'TRY_CATCH', icone: '🛡️', nome: '+Try/Catch', cor: '#10b981', padrao: { acao: 'TRY_CATCH', variavelErro: 'v_Erro', tentar: [], capturar: [] } },
                { acao: 'PARALLEL', icone: '⚡', nome: '+Paralelo', cor: '#f59e0b', padrao: { acao: 'PARALLEL', modo: 'allSettled', timeoutRamoMs: 15000, ramos: [[], []] } }
            ];

            blocosPaleta.forEach((b) => {
                const chip = dom('button', {
                    padding: '3px 7px',
                    borderRadius: '5px',
                    border: '1px solid ' + b.cor,
                    background: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '10.5px',
                    fontWeight: '600',
                    cursor: 'pointer'
                }, b.icone + ' ' + b.nome);
                chip.type = 'button';
                chip.title = 'Adicionar nó ' + b.acao + ' ao fluxo';
                chip.addEventListener('click', () => {
                    ide.empilharUndoComando();
                    cmd.passos.push( JSON.parse(JSON.stringify(b.padrao)) );
                    ide.caminhoLinhaEditando = JSON.stringify([cmd.passos.length - 1]);
                    ide.marcarComandoSujo();
                    ide.renderizar();
                });
                paleta.appendChild(chip);
            });
            wrapper.appendChild(paleta);

            // Canvas Pontilhado do Fluxograma
            const palco = dom('div', {
                background: 'radial-gradient(#1e293b 1px, transparent 1px), #050914',
                backgroundSize: '18px 18px',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '16px 12px',
                overflowX: 'auto',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center'
            });

            // Nó Inicial (Gatilho / Start)
            const noInicio = dom('div', {
                padding: '5px 16px',
                borderRadius: '999px',
                background: 'linear-gradient(90deg, #065f46, #047857)',
                border: '2px solid #34d399',
                color: '#ecfdf5',
                fontWeight: '700',
                fontSize: '11.5px',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)'
            }, '▶ INÍCIO · ' + (cmd.gatilho || 'manual') + ' @ ' + (cmd.subtelaId || 'contexto'));
            palco.appendChild(noInicio);

            // Seta + Botao inserir no indice 0
            palco.appendChild(this._renderizarSetaComInserir(cmd.passos, 0, []));

            // Sequencia Recursiva de Nos Visuais
            palco.appendChild(this._renderizarSequenciaNosVisuais(cmd.passos, [], cmd, objsCtx, ctx));

            // Nó Final (End)
            const noFim = dom('div', {
                padding: '4px 14px',
                borderRadius: '999px',
                background: '#1e293b',
                border: '1px solid #475569',
                color: '#94a3b8',
                fontWeight: '700',
                fontSize: '10.5px'
            }, '⏹ FIM DO FLUXO');
            palco.appendChild(noFim);

            wrapper.appendChild(palco);
            return wrapper;
        }

        _renderizarSetaComInserir(listaAlvo, indiceInsercao, caminhoBase) {
            const ide = this.ide;
            const wrap = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                margin: '0'
            });
            wrap.appendChild(dom('div', { width: '1.5px', height: '4px', background: '#475569' }));

            const btnAdd = dom('button', {
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                border: '1px solid #475569',
                background: '#0f172a',
                color: '#94a3b8',
                fontSize: '9.5px',
                lineHeight: '12px',
                padding: '0',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }, '+');
            btnAdd.type = 'button';
            btnAdd.title = 'Inserir novo passo aqui';
            btnAdd.addEventListener('mouseenter', () => { btnAdd.style.borderColor = '#38bdf8'; btnAdd.style.color = '#38bdf8'; });
            btnAdd.addEventListener('mouseleave', () => { btnAdd.style.borderColor = '#475569'; btnAdd.style.color = '#94a3b8'; });
            btnAdd.addEventListener('click', () => {
                ide.empilharUndoComando();
                listaAlvo.splice(indiceInsercao, 0, { acao: 'CLICK', objeto: '' });
                ide.caminhoLinhaEditando = JSON.stringify(caminhoBase.concat([indiceInsercao]));
                ide.marcarComandoSujo();
                ide.renderizar();
            });
            wrap.appendChild(btnAdd);

            wrap.appendChild(dom('div', { width: '1.5px', height: '4px', background: '#475569' }));
            wrap.appendChild(dom('div', { color: '#475569', fontSize: '7px', lineHeight: '6px', marginBottom: '1px' }, '▼'));
            return wrap;
        }

        _renderizarSequenciaNosVisuais(listaPassos, caminhoBase, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            const trilha = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%'
            });

            if (!Array.isArray(listaPassos) || listaPassos.length === 0) {
                trilha.appendChild(dom('div', {
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px dashed #334155',
                    color: '#64748b',
                    fontSize: '11px',
                    marginBottom: '6px'
                }, '(Bloco vazio - clique no + acima para adicionar)'));
                return trilha;
            }

            listaPassos.forEach((passo, idx) => {
                const caminhoAtual = caminhoBase.concat([idx]);
                const chaveCaminho = JSON.stringify(caminhoAtual);
                const selecionado = ide.caminhoLinhaEditando === chaveCaminho;
                const tipo = String(passo.acao || passo.tipo || 'PASSO').toUpperCase();

                if (tipo === 'IF_CONDITION') {
                    trilha.appendChild(this._renderizarNoCondicionalVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                } else if (tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH') {
                    trilha.appendChild(this._renderizarNoLoopVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                } else if (tipo === 'TRY_CATCH' || tipo === 'ERROR_BLOCK') {
                    trilha.appendChild(this._renderizarNoTryCatchVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                } else if (tipo === 'PARALLEL') {
                    trilha.appendChild(this._renderizarNoParaleloVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                } else if (tipo === 'GROUP' || tipo === 'REGION') {
                    trilha.appendChild(this._renderizarNoGrupoVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                } else {
                    trilha.appendChild(this._renderizarNoSimplesVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx));
                }

                const ehBlocoContainer = (tipo === 'IF_CONDITION' || tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'TRY_CATCH' || tipo === 'ERROR_BLOCK' || tipo === 'PARALLEL' || tipo === 'GROUP' || tipo === 'REGION');
                // Para blocos simples, mostra o inspetor logo abaixo do card; blocos container exibem o inspetor internamente apos o cabecalho
                if (selecionado && !ehBlocoContainer) {
                    const wrapInsp = dom('div', { width: '100%', maxWidth: '580px', marginTop: '4px' });
                    wrapInsp.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx));
                    trilha.appendChild(wrapInsp);
                }

                // Seta para o proximo passo
                trilha.appendChild(this._renderizarSetaComInserir(listaPassos, idx + 1, caminhoBase));
            });

            return trilha;
        }

        _renderizarNoSimplesVisual(passo, tipo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            const meta = ide.obterMetaAcao(tipo);

            const desabObj = typeof ide._obterObjetosDesabilitadosDaLinha === 'function' ? ide._obterObjetosDesabilitadosDaLinha(passo, objsCtx).length > 0 : false;
            if (tipo === 'COMMENT') {
                const txtC = String(passo.texto || '');
                const ehBlocoC = passo.modo === 'bloco' || txtC.includes('\n');
                const stripC = dom('div', {
                    width: '100%', maxWidth: '540px', padding: '2px 8px', borderRadius: '4px',
                    background: selecionado ? '#1e293b' : 'rgba(15, 23, 42, 0.7)',
                    border: selecionado ? '1px solid #38bdf8' : '1px dashed #334155',
                    color: '#64748b', fontFamily: 'Consolas, monospace', fontSize: '10px', fontStyle: 'italic',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', cursor: 'pointer'
                });
                stripC.title = txtC;
                stripC.addEventListener('click', (ev) => {
                    if (ev.target && ev.target.closest('button')) return;
                    const ch = JSON.stringify(caminhoAtual);
                    ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                    ide.renderizar();
                });
                const prevC = ehBlocoC ? `/* ${txtC.split('\n')[0].slice(0, 72)}${txtC.includes('\n') ? ' ... */' : ' */'}` : `// ${txtC.slice(0, 84)}`;
                stripC.appendChild(dom('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, prevC));
                stripC.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
                return stripC;
            }

            const card = dom('div', {
                width: '100%',
                maxWidth: '540px',
                background: selecionado ? '#1e293b' : '#0f172a',
                border: (selecionado ? '1.5px solid #38bdf8' : '1px solid #334155'),
                borderLeft: '3px solid ' + meta.cor,
                borderRadius: '5px',
                padding: '2px 7px',
                boxShadow: selecionado ? '0 0 0 1px rgba(56, 189, 248, 0.3)' : 'none',
                opacity: (passo.desativado || passo.desabilitado || desabObj) ? '0.45' : '1',
                cursor: 'pointer'
            });
            card.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                const ch = JSON.stringify(caminhoAtual);
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                ide.renderizar();
            });

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '5px', minHeight: '20px' });
            const tit = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0', flex: '1', overflow: 'hidden' });
            tit.appendChild(dom('span', {
                padding: '0 4px',
                borderRadius: '3px',
                background: '#020617',
                color: meta.cor,
                fontFamily: 'Consolas, monospace',
                fontWeight: '700',
                fontSize: '9.5px',
                flexShrink: '0'
            }, meta.icone + ' ' + meta.tag));
            if (passo.comentario) {
                const badgeComent = dom('span', {
                    fontSize: '9.5px', color: '#64748b', fontStyle: 'italic', flexShrink: '0', cursor: 'help'
                }, '💬');
                badgeComent.title = '// ' + String(passo.comentario);
                tit.appendChild(badgeComent);
            }
            topo.appendChild(tit);
            topo.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            card.appendChild(topo);

            const corpo = dom('div', {                marginTop: '4px',
                fontFamily: 'Consolas, monospace',
                fontSize: '11px',
                color: '#f8fafc',
                wordBreak: 'break-word'
            });
            corpo.appendChild(ide._formatarExpressaoLinha(passo, tipo, ctx, objsCtx));
            card.appendChild(corpo);

            return card;
        }

        _renderizarNoCondicionalVisual(passo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            if (!Array.isArray(passo.entao)) passo.entao = [];
            if (!Array.isArray(passo.senao)) passo.senao = [];

            const desabObjIf = typeof ide._obterObjetosDesabilitadosDaLinha === 'function' ? ide._obterObjetosDesabilitadosDaLinha(passo, objsCtx).length > 0 : false;
            const containerIf = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
                maxWidth: '780px',
                padding: '8px',
                borderRadius: '8px',
                border: '1px dashed #7e22ce',
                background: 'rgba(88, 28, 135, 0.08)',
                opacity: (passo.desativado || passo.desabilitado || desabObjIf) ? '0.45' : '1'
            });

            // Cabecalho de Decisao (Diamante estilizado)
            const cabDecisao = dom('div', {
                width: '100%',
                maxWidth: '440px',
                padding: '6px 10px',
                borderRadius: '8px',
                background: selecionado ? '#3b0764' : '#1e1b4b',
                border: selecionado ? '2px solid #e879f9' : '1px solid #a855f7',
                cursor: 'pointer'
            });
            cabDecisao.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                const ch = JSON.stringify(caminhoAtual);
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                ide.renderizar();
            });

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            topo.appendChild(dom('strong', { color: '#e879f9', fontSize: '11.5px', fontFamily: 'Consolas, monospace' }, '🔀 DECISÃO (SE / SENÃO)'));
            topo.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            cabDecisao.appendChild(topo);

            const expr = dom('div', { marginTop: '4px', fontFamily: 'Consolas, monospace', fontSize: '11px' });            expr.appendChild(ide._formatarExpressaoLinha(passo, 'IF_CONDITION', ctx, objsCtx));
            cabDecisao.appendChild(expr);
            containerIf.appendChild(cabDecisao);
            if (selecionado) { const wi = dom('div', { width: '100%', maxWidth: '640px', margin: '6px 0' }); wi.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx)); containerIf.appendChild(wi); }

            // Duas Colunas Paralelas Lado a Lado: VERDADEIRO (ENTAO) | FALSO (SENAO)
            const gradeRamos = dom('div', {
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                width: '100%',
                marginTop: '10px'
            });

            // Ramo ENTAO (Verde)
            const colEntao = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '8px 6px',
                borderRadius: '6px',
                background: 'rgba(6, 78, 59, 0.16)',
                border: '1px solid rgba(52, 211, 153, 0.35)'
            });
            colEntao.appendChild(dom('div', { fontSize: '10.5px', fontWeight: '800', color: '#34d399', marginBottom: '4px' }, '✓ VERDADEIRO (ENTÃO)'));
            colEntao.appendChild(this._renderizarSetaComInserir(passo.entao, 0, caminhoAtual.concat(['entao'])));
            colEntao.appendChild(this._renderizarSequenciaNosVisuais(passo.entao, caminhoAtual.concat(['entao']), cmdRaiz, objsCtx, ctx));
            gradeRamos.appendChild(colEntao);

            // Ramo SENAO (Coral)
            const colSenao = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '8px 6px',
                borderRadius: '6px',
                background: 'rgba(127, 29, 29, 0.14)',
                border: '1px solid rgba(248, 113, 113, 0.35)'
            });
            colSenao.appendChild(dom('div', { fontSize: '10.5px', fontWeight: '800', color: '#f87171', marginBottom: '4px' }, '✗ FALSO (SENÃO)'));
            colSenao.appendChild(this._renderizarSetaComInserir(passo.senao, 0, caminhoAtual.concat(['senao'])));
            colSenao.appendChild(this._renderizarSequenciaNosVisuais(passo.senao, caminhoAtual.concat(['senao']), cmdRaiz, objsCtx, ctx));
            gradeRamos.appendChild(colSenao);

            containerIf.appendChild(gradeRamos);
            return containerIf;
        }

        _renderizarNoLoopVisual(passo, tipo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            if (!Array.isArray(passo.passos)) passo.passos = [];

            const containerLoop = dom('div', {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
                maxWidth: '560px',
                padding: '10px',
                borderRadius: '8px',
                border: '2px dashed #ea580c',
                background: 'rgba(154, 52, 18, 0.10)',
                opacity: passo.desativado ? '0.45' : '1'
            });

            const cabLoop = dom('div', {
                width: '100%',
                padding: '6px 10px',
                borderRadius: '6px',
                background: selecionado ? '#431407' : '#271306',
                border: selecionado ? '2px solid #fb923c' : '1px solid #ea580c',
                cursor: 'pointer'
            });
            cabLoop.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                const ch = JSON.stringify(caminhoAtual);
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                ide.renderizar();
            });

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            topo.appendChild(dom('strong', { color: '#fb923c', fontSize: '11.5px', fontFamily: 'Consolas, monospace' },
                '🔁 LAÇO DE REPETIÇÃO (' + (tipo === 'LOOP_WHILE' ? 'ENQUANTO · máx ' + (passo.maxIteracoes || 10) + 'x' : 'PARA CADA') + ')'));
            topo.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            cabLoop.appendChild(topo);

            const expr = dom('div', { marginTop: '4px', fontFamily: 'Consolas, monospace', fontSize: '11px' });            expr.appendChild(ide._formatarExpressaoLinha(passo, tipo, ctx, objsCtx));
            cabLoop.appendChild(expr);
            containerLoop.appendChild(cabLoop);
            if (selecionado) { const wi = dom('div', { width: '100%', maxWidth: '640px', margin: '6px 0' }); wi.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx)); containerLoop.appendChild(wi); }

            containerLoop.appendChild(this._renderizarSetaComInserir(passo.passos, 0, caminhoAtual.concat(['passos'])));
            containerLoop.appendChild(this._renderizarSequenciaNosVisuais(passo.passos, caminhoAtual.concat(['passos']), cmdRaiz, objsCtx, ctx));
            containerLoop.appendChild(dom('div', { fontSize: '10.5px', color: '#fb923c', fontWeight: '700', marginTop: '2px' }, '↺ Repete enquanto condição for verdadeira'));

            return containerLoop;
        }

        _renderizarNoGrupoVisual(passo, tipo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            if (!Array.isArray(passo.passos)) passo.passos = [];
            if (!ide._blocosColapsados) ide._blocosColapsados = {};
            const chBloco = JSON.stringify(caminhoAtual);
            const colapsado = Boolean(ide._blocosColapsados[chBloco]);
            const box = dom('div', {
                display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: '620px',
                padding: '4px 6px', borderRadius: '6px', border: '1px dashed #64748b', background: 'rgba(30, 41, 59, 0.35)',
                opacity: (passo.desativado || passo.desabilitado) ? '0.45' : '1'
            });
            const cab = dom('div', {
                width: '100%', padding: '3px 8px', borderRadius: '5px',
                background: selecionado ? '#1e293b' : '#0f172a',
                border: selecionado ? '1.5px solid #38bdf8' : '1px solid #475569',
                cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px'
            });
            cab.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === chBloco) ? null : chBloco;
                ide.renderizar();
            });
            const esq = dom('div', { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
            const btnCol = dom('button', { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '10px', padding: '0 2px' }, colapsado ? '▸' : '▾');
            btnCol.type = 'button';
            btnCol.title = colapsado ? 'Expandir bloco' : 'Recolher bloco';
            btnCol.addEventListener('click', (ev) => {
                ev.stopPropagation();
                ide._blocosColapsados[chBloco] = !colapsado;
                ide.renderizar();
            });
            esq.appendChild(btnCol);
            esq.appendChild(dom('strong', { color: '#cbd5e1', fontSize: '10.5px', fontFamily: 'Consolas, monospace' },
                `📦 ${passo.nome || 'Bloco'} (${passo.passos.length})`));
            if (passo.comentario) {
                const cBadge = dom('span', { fontSize: '9.5px', color: '#64748b', fontStyle: 'italic' }, '💬');
                cBadge.title = '// ' + String(passo.comentario);
                esq.appendChild(cBadge);
            }
            cab.appendChild(esq);
            cab.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            box.appendChild(cab);
            if (selecionado) {
                const wi = dom('div', { width: '100%', maxWidth: '580px', margin: '4px 0' });
                wi.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx));
                box.appendChild(wi);
            }
            if (!colapsado) {
                box.appendChild(this._renderizarSetaComInserir(passo.passos, 0, caminhoAtual.concat(['passos'])));
                box.appendChild(this._renderizarSequenciaNosVisuais(passo.passos, caminhoAtual.concat(['passos']), cmdRaiz, objsCtx, ctx));
            }
            return box;
        }

        _renderizarNoTryCatchVisual(passo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            if (!Array.isArray(passo.tentar)) passo.tentar = [];
            if (!Array.isArray(passo.capturar)) passo.capturar = [];
            const box = dom('div', {
                display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: '780px',
                padding: '8px', borderRadius: '8px', border: '1px dashed #10b981', background: 'rgba(6, 78, 59, 0.10)',
                opacity: passo.desativado ? '0.45' : '1'
            });
            const cab = dom('div', {
                width: '100%', maxWidth: '460px', padding: '6px 10px', borderRadius: '8px',
                background: selecionado ? '#064e3b' : '#022c22', border: selecionado ? '2px solid #34d399' : '1px solid #10b981', cursor: 'pointer'
            });
            cab.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                const ch = JSON.stringify(caminhoAtual);
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                ide.renderizar();
            });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            topo.appendChild(dom('strong', { color: '#6ee7b7', fontSize: '11.5px', fontFamily: 'Consolas, monospace' }, '🛡️ BLOCO PROTEGIDO (TRY / CATCH)'));
            topo.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            cab.appendChild(topo);
            box.appendChild(cab);
            if (selecionado) { const wi = dom('div', { width: '100%', maxWidth: '640px', margin: '6px 0' }); wi.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx)); box.appendChild(wi); }
            const grade = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%', marginTop: '10px' });
            const cTry = dom('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 6px', borderRadius: '6px', background: 'rgba(6, 78, 59, 0.16)', border: '1px solid rgba(52, 211, 153, 0.35)' });
            cTry.appendChild(dom('div', { fontSize: '10.5px', fontWeight: '800', color: '#34d399', marginBottom: '4px' }, '🛡️ TENTAR (TRY)'));
            cTry.appendChild(this._renderizarSetaComInserir(passo.tentar, 0, caminhoAtual.concat(['tentar'])));
            cTry.appendChild(this._renderizarSequenciaNosVisuais(passo.tentar, caminhoAtual.concat(['tentar']), cmdRaiz, objsCtx, ctx));

            const cCatch = dom('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 6px', borderRadius: '6px', background: 'rgba(120, 53, 15, 0.18)', border: '1px solid rgba(251, 191, 36, 0.38)' });
            cCatch.appendChild(dom('div', { fontSize: '10.5px', fontWeight: '800', color: '#fbbf24', marginBottom: '4px' }, '⚠ CAPTURAR ERRO (' + (passo.variavelErro || 'v_Erro') + ')'));
            cCatch.appendChild(this._renderizarSetaComInserir(passo.capturar, 0, caminhoAtual.concat(['capturar'])));
            cCatch.appendChild(this._renderizarSequenciaNosVisuais(passo.capturar, caminhoAtual.concat(['capturar']), cmdRaiz, objsCtx, ctx));

            grade.appendChild(cTry); grade.appendChild(cCatch);
            box.appendChild(grade);
            return box;
        }

        _renderizarNoParaleloVisual(passo, idx, listaPai, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            if (!Array.isArray(passo.ramos) || passo.ramos.length === 0) passo.ramos = [[], []];
            const box = dom('div', {
                display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: '860px',
                padding: '8px', borderRadius: '8px', border: '2px dashed #f59e0b', background: 'rgba(120, 53, 15, 0.10)',
                opacity: passo.desativado ? '0.45' : '1'
            });
            const cab = dom('div', {
                width: '100%', maxWidth: '480px', padding: '6px 10px', borderRadius: '8px',
                background: selecionado ? '#78350f' : '#451a03', border: selecionado ? '2px solid #fcd34d' : '1px solid #f59e0b', cursor: 'pointer'
            });
            cab.addEventListener('click', (ev) => {
                if (ev.target && ev.target.closest('button')) return;
                const ch = JSON.stringify(caminhoAtual);
                ide.caminhoLinhaEditando = (ide.caminhoLinhaEditando === ch) ? null : ch;
                ide.renderizar();
            });
            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            topo.appendChild(dom('strong', { color: '#fcd34d', fontSize: '11.5px', fontFamily: 'Consolas, monospace' }, '⚡ EXECUÇÃO PARALELA (' + passo.ramos.length + ' ramos · ' + (passo.modo || 'allSettled') + ')'));
            const acoesTopo = dom('div', { display: 'flex', gap: '3px' });
            acoesTopo.appendChild(ide._microBtn('+Ramo', 'Adicionar ramo paralelo', false, () => {
                ide.empilharUndoComando();
                passo.ramos.push([]);
                ide.marcarComandoSujo();
                ide.renderizar();
            }, '#fcd34d'));
            acoesTopo.appendChild(this._barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx));
            topo.appendChild(acoesTopo);
            cab.appendChild(topo);
            box.appendChild(cab);
            if (selecionado) { const wi = dom('div', { width: '100%', maxWidth: '640px', margin: '6px 0' }); wi.appendChild(ide._renderizarInspetorLinha(passo, objsCtx, ctx)); box.appendChild(wi); }
            const grade = dom('div', {
                display: 'grid',
                gridTemplateColumns: 'repeat(' + Math.max(1, passo.ramos.length) + ', minmax(200px, 1fr))',
                gap: '10px', width: '100%', marginTop: '10px'
            });
            passo.ramos.forEach((ramo, iR) => {
                if (!Array.isArray(ramo)) passo.ramos[iR] = [];
                const col = dom('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 6px', borderRadius: '6px', background: 'rgba(30, 41, 59, 0.55)', border: '1px solid rgba(245, 158, 11, 0.35)' });
                const cabR = dom('div', { display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginBottom: '4px' });
                cabR.appendChild(dom('span', { fontSize: '10.5px', fontWeight: '800', color: '#fcd34d' }, '⚡ RAMO #' + (iR + 1)));
                if (passo.ramos.length > 1) {
                    cabR.appendChild(ide._microBtn('×', 'Remover este ramo', false, () => {
                        ide.empilharUndoComando();
                        passo.ramos.splice(iR, 1);
                        ide.marcarComandoSujo();
                        ide.renderizar();
                    }, '#fca5a5'));
                }
                col.appendChild(cabR);
                col.appendChild(this._renderizarSetaComInserir(passo.ramos[iR], 0, caminhoAtual.concat(['ramos', iR])));
                col.appendChild(this._renderizarSequenciaNosVisuais(passo.ramos[iR], caminhoAtual.concat(['ramos', iR]), cmdRaiz, objsCtx, ctx));
                grade.appendChild(col);
            });
            box.appendChild(grade);
            return box;
        }

        _barraBotoesNoVisual(passo, idx, listaPai, caminhoAtual, cmdRaiz, objsCtx, ctx) {
            const ide = this.ide;
            const estaOff = Boolean(passo.desabilitado || passo.desativado);
            const g = dom('div', { display: 'flex', gap: '3px', alignItems: 'center' });
            g.appendChild(ide._microBtn(estaOff ? '🚫' : '✓', estaOff ? 'Reabilitar instrução (remover off)' : 'Desabilitar instrução sem apagar (off)', false, (ev) => {
                ev.stopPropagation();
                ide.empilharUndoComando();
                passo.desabilitado = !estaOff;
                delete passo.desativado;
                ide.marcarComandoSujo();
                ide.renderizar();
            }, estaOff ? '#94a3b8' : '#34d399'));
            g.appendChild(ide._microBtn('⋮', 'Ações do nó (ou clique com botão direito)', false, (ev) => {
                ev.stopPropagation();
                if (typeof ide.abrirMenuContextoPasso === 'function') {
                    const r = ev.currentTarget.getBoundingClientRect();
                    ide.abrirMenuContextoPasso(r.left, r.bottom + 2, passo, listaPai, idx, caminhoAtual.slice(0, -1), caminhoAtual, cmdRaiz, objsCtx, ctx);
                }
            }, '#cbd5e1'));
            setTimeout(() => {
                const cardPai = g.parentElement && g.parentElement.parentElement;
                if (cardPai && !cardPai.__jgCtxBound && typeof ide.abrirMenuContextoPasso === 'function') {
                    cardPai.__jgCtxBound = true;
                    cardPai.addEventListener('contextmenu', (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        ide.abrirMenuContextoPasso(ev.clientX, ev.clientY, passo, listaPai, idx, caminhoAtual.slice(0, -1), caminhoAtual, cmdRaiz, objsCtx, ctx);
                    });
                }
            }, 0);
            return g;
        }
    }
    if (typeof window !== 'undefined') {
        window.JusGovOptionsAutomateVisual = JusGovOptionsAutomateVisual;
    }
})();