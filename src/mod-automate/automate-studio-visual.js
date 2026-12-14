/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-visual.js
- Hash: c9f3be1d71b7b02c1abf52bf510f099e
- Sign: 1224874228fbdd6e25b1419f0ca4066e92feb1381fd98f0c94627dfa221c510a
- ============================================================================ */

/*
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

        /* ADR-084: Mapeia recursivamente cada passo/bloco do Fluxograma para o intervalo de linhas [linhaInicio..linhaFim] */
        static mapearLinhasPassos(listaPassos) {
            const mapa = new Map(); // JSON(caminho) -> { caminho, acao, linhaInicio, linhaFim }
            let linhaAtual = 1;

            const percorrer = (passos, caminhoBase) => {
                if (!Array.isArray(passos)) return;
                for (let i = 0; i < passos.length; i++) {
                    const p = passos[i];
                    if (!p || typeof p !== 'object') continue;
                    const cam = caminhoBase.concat([i]);
                    const ch = JSON.stringify(cam);
                    const tipo = String(p.acao || p.tipo || 'PASSO').toUpperCase();
                    const lIni = linhaAtual;

                    if (tipo === 'IF_CONDITION') {
                        linhaAtual++; /* linha do `if (...) {` */
                        percorrer(p.entao || p.passos || [], cam.concat(['entao']));
                        if (Array.isArray(p.senao) && p.senao.length > 0) {
                            linhaAtual++; /* `} else {` */
                            percorrer(p.senao, cam.concat(['senao']));
                        }
                        linhaAtual++; /* `}` */
                    } else if (tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH' || tipo === 'GROUP' || tipo === 'REGION') {
                        linhaAtual++;
                        percorrer(p.passos || [], cam.concat(['passos']));
                        linhaAtual++;
                    } else if (tipo === 'TRY_CATCH' || tipo === 'ERROR_BLOCK') {
                        linhaAtual++;
                        percorrer(p.tentar || p.passos || [], cam.concat(['tentar']));
                        if (Array.isArray(p.capturar) && p.capturar.length > 0) {
                            linhaAtual++;
                            percorrer(p.capturar, cam.concat(['capturar']));
                        }
                        linhaAtual++;
                    } else if (tipo === 'PARALLEL' || tipo === 'FALLBACK_CHAIN') {
                        linhaAtual++;
                        const ramos = Array.isArray(p.ramos) ? p.ramos : [];
                        for (let r = 0; r < ramos.length; r++) {
                            linhaAtual++;
                            percorrer(ramos[r], cam.concat(['ramo_' + r]));
                            linhaAtual++;
                        }
                        linhaAtual++;
                    } else if (tipo === 'COMMENT' && String(p.texto || '').includes('\n')) {
                        const qtd = String(p.texto || '').split(/\r?\n/).length;
                        linhaAtual += Math.max(1, qtd);
                    } else if (tipo === 'CODE_BLOCK' && String(p.codigo || '').includes('\n')) {
                        const qtd = String(p.codigo || '').split(/\r?\n/).length;
                        linhaAtual += Math.max(1, qtd + 2);
                    } else {
                        linhaAtual++;
                    }

                    const lFim = Math.max(lIni, linhaAtual - 1);
                    mapa.set(ch, { caminho: ch, acao: tipo, linhaInicio: lIni, linhaFim: lFim, profundidade: cam.length });
                }
            };

            percorrer(listaPassos, []);
            return mapa;
        }

        /* Resolve qual nó do Fluxograma corresponde com maior precisão (mais profundo/específico) à linha pausada */
        static resolverPassoParaLinha(mapaLinhas, linhaAlvo) {
            const ln = Number(linhaAlvo || 0);
            if (!mapaLinhas || !(mapaLinhas instanceof Map) || ln <= 0) return null;
            let melhor = null;
            mapaLinhas.forEach((info) => {
                if (!info) return;
                if (ln >= info.linhaInicio && ln <= info.linhaFim) {
                    const spanInfo = info.linhaFim - info.linhaInicio;
                    const spanMel = melhor ? (melhor.linhaFim - melhor.linhaInicio) : Infinity;
                    if (!melhor || spanInfo < spanMel || (spanInfo === spanMel && info.profundidade > melhor.profundidade)) {
                        melhor = info;
                    }
                }
            });
            return melhor;
        }

        /* ADR-085 (1b): Extrai todas as variáveis ($var, variavelDestino, condicao.variavel, etc.) referenciadas por um passo */
        static extrairVariaveisUsadasNoPasso(passo) {
            if (!passo || typeof passo !== 'object') return [];
            const vars = new Set();
            const addNm = (s) => {
                const limpo = String(s || '').trim().replace(/^\$/, '');
                if (limpo && /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(limpo)) vars.add(limpo);
            };
            ['variavel', 'variavelDestino', 'variavelErro', 'variavelItem', 'variavelIndice', 'varAlvo'].forEach((k) => {
                if (passo[k]) addNm(passo[k]);
            });
            if (passo.condicao && typeof passo.condicao === 'object') {
                if (passo.condicao.variavel) addNm(passo.condicao.variavel);
            }
            const rawStr = (() => { try { return JSON.stringify(passo); } catch (_) { return ''; } })();
            const rxSig = /\$([A-Za-z_][A-Za-z0-9_.-]*)/g;
            let m;
            while ((m = rxSig.exec(rawStr)) !== null) {
                if (m[1]) vars.add(m[1]);
            }
            return Array.from(vars).sort();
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

            /* ADR-017: Controles de contexto (Nome, URLs, Testar, Expandir, Orientacao e Online) foram unificados
             * no cabecalho compacto do Studio (_renderizarBarraTopoIde), liberando espaco vertical no palco. */
            const canvas = dom('div', {
                background: 'radial-gradient(#1e293b 1px, transparent 1px), #070d19',
                backgroundSize: '16px 16px',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '7px 8px'
            });
            if (!ide.mapaVisualAmpliado) ide.mapaVisualAmpliado = {};
            const orientacaoVertical = ide.mapaVisualOrientacao === 'vertical';
            const nivelDet = ide.nivelDetalheStudio || 'sintese';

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
                gap: '8px',
                alignItems: 'start'
            });

            const evsCtx = typeof ide.obterEventosContexto === 'function' ? ide.obterEventosContexto(ctx) : [];
            /* ADR-017: Hierarquia colapsada no inicio (visao ampla), expandindo rapidamente via switch global ou modo Detalhado */
            const padraoExp = Boolean(ide.tudoExpandidoStudio || nivelDet === 'detalhado');
            const col1Amp = ide.mapaVisualAmpliado.col1 !== undefined ? ide.mapaVisualAmpliado.col1 : padraoExp;
            const col2Amp = ide.mapaVisualAmpliado.col2 !== undefined ? ide.mapaVisualAmpliado.col2 : padraoExp;
            const col3Amp = ide.mapaVisualAmpliado.col3 !== undefined ? ide.mapaVisualAmpliado.col3 : padraoExp;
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
                    const iFrm = ide._inputIde('Seletor do iframe (CSS, opcional, ex: iframe#meuFrame)', rv.seletorFrame || '');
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
                            if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) {
                                inpExIn.addEventListener('input', () => {
                                    const rIn = window.JusGovAutomateStudioIntellisense.validarSeletorPorTipo(inpExIn.value, sTpIn.value);
                                    inpExIn.style.borderColor = rIn.ok ? '#38bdf8' : '#ef4444';
                                    if (!rIn.ok) inpExIn.title = '⚠ ' + rIn.erros[0];
                                });
                            }
                            const confirmarInline = async () => {
                                const exprN = inpExIn.value.trim();
                                if (!exprN) return;
                                if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) {
                                    const rIn = window.JusGovAutomateStudioIntellisense.validarSeletorPorTipo(exprN, sTpIn.value);
                                    if (!rIn.ok) { if (typeof ide.notificarCentral === 'function') ide.notificarCentral('erro', 'Seletor inválido: ' + rIn.erros[0], { origem: 'mapa_visual', codigo: 'CONTRATO_SELETOR' }); else { ide.avisoTexto = '⚠ Seletor inválido: ' + rIn.erros[0]; ide.avisoTipo = 'erro'; ide.renderizar(); } return; }
                                }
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
                        const uidCs = String(cs.id || cs.nome || 'rotina').replace(/\(\)\s*$/, '');
                        const cf = dom('span', { padding: '1px 5px', borderRadius: '3px', background: '#020617', border: '1px solid #4c1d95', color: '#d8b4fe', fontSize: '10px', fontFamily: 'Consolas, monospace', cursor: 'pointer' }, (cs.gatilho && cs.gatilho !== 'manual' ? '⚡ ' : '📜 ') + uidCs + '()');
                        cf.title = `${uidCs}()${cs.nome && cs.nome !== uidCs ? '\n' + cs.nome : ''}\nClique para editar`;
                        cf.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_comando', cs.id, uidCs + '()'); });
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
                        const co = dom('span', { padding: '1px 5px', borderRadius: '3px', background: bgO, border: brdO, color: corO, fontFamily: 'Consolas, monospace', fontSize: '9.5px', cursor: 'pointer' }, '@_' + String(idO).replace(/^@_?/, '') + sufO);
                        co.title = (temTeste && !oOk && !oStale ? 'Não encontrado na guia aberta · ' : '') + 'Clique para editar o objeto @_' + String(idO).replace(/^@_?/, '');
                        co.addEventListener('click', (ev) => { ev.stopPropagation(); ide.abrirItemEmAba('editor_objeto', idO, '@_' + String(idO).replace(/^@_?/, '')); });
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
            const mapaLinhasFluxo = JusGovOptionsAutomateVisual.mapearLinhasPassos(cmd && cmd.passos);
            this._mapaLinhasFluxoAtual = mapaLinhasFluxo;
            this._cmdIdFluxoAtual = String((cmd && cmd.id) || '');

            /* ADR-084 (1b): Banner ao vivo de Pausa do Depurador na aba Visual/Fluxograma */
            const fluxoPauseBanner = dom('div', {
                display: 'none', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                padding: '5px 9px', background: 'rgba(245,158,11,0.18)', border: '1px solid #f59e0b',
                borderLeft: '3px solid #f59e0b', borderRadius: '6px', fontSize: '11px',
                fontFamily: '"Bahnschrift Condensed","Arial Narrow",Consolas,sans-serif', color: '#fde68a'
            });
            fluxoPauseBanner.id = 'studioFluxoPausedBanner';
            const fluxoPauseTxt = dom('span', { fontWeight: '700', flex: '1', cursor: 'pointer' }, '');
            fluxoPauseTxt.addEventListener('click', () => {
                if (typeof ide._atualizarDestaqueFluxoLiveStudio === 'function') ide._atualizarDestaqueFluxoLiveStudio(true);
            });
            const fluxoPauseBtns = dom('div', { display: 'inline-flex', gap: '4px', flexShrink: '0' });
            fluxoPauseBtns.append(
                ide._btnIde('⏭ Linha', '#1d4ed8', '#ffffff', () => { if (ide._studioBus) ide._studioBus.send('Debugger.stepOver', {}).catch(() => { }); }),
                ide._btnIde('⬇ Entrar', '#1d4ed8', '#ffffff', () => { if (ide._studioBus) ide._studioBus.send('Debugger.stepInto', {}).catch(() => { }); }),
                ide._btnIde('▶ Cont.', '#059669', '#ffffff', () => { if (ide._studioBus) ide._studioBus.send('Debugger.resume', {}).catch(() => { }); })
            );
            fluxoPauseBanner.append(fluxoPauseTxt, fluxoPauseBtns);
            wrapper.appendChild(fluxoPauseBanner);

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
                { acao: 'TAB_READ', icone: '📖', nome: '+Ler Guia', cor: '#14b8a6', padrao: { acao: 'TAB_READ', padraoUrl: 'detalhe', objetoVerificar: Object.keys(objsCtx)[0] || '', regexExtrair: '', variavelDestino: 'v_ValorGuia' } },
                { acao: 'TAB_CHECK_MATCH', icone: '🗂️', nome: '+Checar Guia', cor: '#14b8a6', padrao: { acao: 'TAB_CHECK_MATCH', padraoUrl: 'detalhe', objetoVerificar: Object.keys(objsCtx)[0] || '', textoEsperado: '$v_Alvo', modoMatch: 'igual', variavelDestino: 'v_GuiaOk' } },
                { acao: 'TAB_ACTION_MATCH', icone: '⚡', nome: '+Agir Guia', cor: '#14b8a6', padrao: { acao: 'TAB_ACTION_MATCH', padraoUrl: 'detalhe', objetoVerificar: Object.keys(objsCtx)[0] || '', textoEsperado: '$v_Alvo', modoMatch: 'igual', acaoNaAba: 'clicar_e_fechar', objetoAcao: '', textoPreencher: '' } },
                { acao: 'TAB_VERIFY', icone: '✅', nome: '+Verificar Guia', cor: '#10b981', padrao: { acao: 'TAB_VERIFY', padraoUrl: '#Win_Detalhe', objetoVerificar: Object.keys(objsCtx)[0] || '', textoEsperado: '$v_Alvo', aguardarCargaMs: 8000, apenasFilhas: true, variavelDestino: 'v_VerifGuia' } },
                { acao: 'TAB_WAIT_LOADED', icone: '⏳', nome: '+Aguardar Guia', cor: '#14b8a6', padrao: { acao: 'TAB_WAIT_LOADED', padraoUrl: '#Win_Detalhe', timeoutMs: 10000, exigirNaoBranco: true, apenasFilhas: true } },
                { acao: 'TAB_CLOSE', icone: '✖️', nome: '+Fechar Guia', cor: '#f87171', padrao: { acao: 'TAB_CLOSE', padraoUrl: '#Win_Detalhe', apenasFilhas: true } },
                { acao: 'WEB_SMART_CLICK', icone: '🎯', nome: '+Clique Smart', cor: '#38bdf8', padrao: { acao: 'WEB_SMART_CLICK', objeto: Object.keys(objsCtx)[0] || 'Confirmar', strictUnique: true } },
                { acao: 'CONST_SET', icone: '💎', nome: '+Constante', cor: '#f472b6', padrao: { acao: 'CONST_SET', variavel: 'C_NOVA', valor: '' } },
                { acao: 'WAIT_MS', icone: '⏱️', nome: '+Pausa', cor: '#64748b', padrao: { acao: 'WAIT_MS', ms: 500 } },
                { acao: 'CALL_SUBFLOW', icone: '🧩', nome: '+Função ()', cor: '#6366f1', padrao: { acao: 'CALL_SUBFLOW', escopoChamada: 'interna', subfluxo: '' } },
                { acao: 'DOM_WATCH_OBJECT', icone: '👁️', nome: '+Observar @', cor: '#22d3ee', padrao: { acao: 'DOM_WATCH_OBJECT', objeto: Object.keys(objsCtx)[0] || '', variavel: 'v_Valor', propriedade: 'Text' } },
                { acao: 'CODE_BLOCK', icone: '🧩', nome: '+Code JS/TS', cor: '#38bdf8', padrao: { acao: 'CODE_BLOCK', codigo: '$res = "ok";' } },
                { acao: 'RETURN', icone: '↩️', nome: '+Return', cor: '#a78bfa', padrao: { acao: 'RETURN', valor: 'true' } },
                { acao: 'FALLBACK_CHAIN', icone: '🛟', nome: '+Failback', cor: '#f59e0b', padrao: { acao: 'FALLBACK_CHAIN', politica: 'erro_ou_vazio', ramos: [[], []] } },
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
            ide._studioFluxoLiveRef = { wrapper, palco, fluxoPauseBanner, fluxoPauseTxt, mapaLinhas: mapaLinhasFluxo, cmdId: String((cmd && cmd.id) || '') };
            if (ide._studioDebugPausaLive && typeof ide._atualizarDestaqueFluxoLiveStudio === 'function') {
                setTimeout(() => ide._atualizarDestaqueFluxoLiveStudio(false), 0);
            }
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

                let elNoVis = null;
                if (tipo === 'IF_CONDITION') {
                    elNoVis = this._renderizarNoCondicionalVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                } else if (tipo === 'LOOP_WHILE' || tipo === 'LOOP_FOREACH') {
                    elNoVis = this._renderizarNoLoopVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                } else if (tipo === 'TRY_CATCH' || tipo === 'ERROR_BLOCK') {
                    elNoVis = this._renderizarNoTryCatchVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                } else if (tipo === 'PARALLEL') {
                    elNoVis = this._renderizarNoParaleloVisual(passo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                } else if (tipo === 'GROUP' || tipo === 'REGION') {
                    elNoVis = this._renderizarNoGrupoVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                } else {
                    elNoVis = this._renderizarNoSimplesVisual(passo, tipo, idx, listaPassos, caminhoAtual, selecionado, cmdRaiz, objsCtx, ctx);
                }
                if (elNoVis) {
                    const infoLn = this._mapaLinhasFluxoAtual ? this._mapaLinhasFluxoAtual.get(chaveCaminho) : null;
                    const lnIni = infoLn ? infoLn.linhaInicio : (idx + 1);
                    const lnFim = infoLn ? infoLn.linhaFim : lnIni;
                    elNoVis.dataset.studioPassoLinha = String(lnIni);
                    elNoVis.dataset.studioPassoLinhaFim = String(lnFim);
                    elNoVis.dataset.studioPassoCaminho = chaveCaminho;
                    elNoVis.dataset.studioRotina = String((cmdRaiz && cmdRaiz.id) || '');
                    const varsPasso = JusGovOptionsAutomateVisual.extrairVariaveisUsadasNoPasso(passo);
                    if (varsPasso.length > 0) elNoVis.dataset.studioPassoVars = varsPasso.join(',');
                    /* Chip clicável de Breakpoint (`L#` / `🔴 L#`) no cabeçalho do nó visual */
                    const hdrAlvo = elNoVis.firstElementChild;
                    if (hdrAlvo && tipo !== 'COMMENT') {
                        const temBpNo = Boolean(ide._studioBreakpointsSet && ide._studioBreakpointsSet.has(lnIni));
                        const chipBp = document.createElement('button');
                        chipBp.type = 'button';
                        chipBp.className = 'studio-fluxo-bp-chip' + (temBpNo ? ' has-bp' : '');
                        chipBp.dataset.studioBpLinha = String(lnIni);
                        chipBp.textContent = (temBpNo ? '🔴 ' : '') + 'L' + lnIni;
                        chipBp.title = `Linha ${lnIni} — clique para ${temBpNo ? 'remover' : 'marcar'} breakpoint sincronizado`;
                        chipBp.addEventListener('click', (evBp) => {
                            evBp.stopPropagation();
                            if (typeof ide._alternarBreakpointStudio === 'function') ide._alternarBreakpointStudio(lnIni);
                        });
                        hdrAlvo.insertBefore(chipBp, hdrAlvo.firstChild);
                    }
                    trilha.appendChild(elNoVis);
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

        // =====================================================================
        // ARQ-33: EDITOR VISUAL DE STATECHARTS (FSM), INSPETOR AO VIVO DE SIGNALS
        //         E VALIDADOR INTERATIVO DE JSON SCHEMA NO STUDIO
        // =====================================================================
        renderizarPainelStatechartsESignals(ctx) {
            const ide = this.ide;
            if (!ctx || typeof ctx !== 'object') return dom('div', { color: '#94a3b8' }, 'Contexto indisponível.');

            /* Inicializa estruturas persistíveis e estado local de simulação sem poluir o runtime */
            if (!Array.isArray(ctx.statecharts)) {
                ctx.statecharts = [{
                    id: 'fsm_fluxo_principal',
                    inicial: 'ocioso',
                    estados: {
                        ocioso: { on: { INICIAR: 'preparando' } },
                        preparando: { on: { PRONTO: 'executando', ERRO: 'falha' } },
                        executando: { on: { CONCLUIR: 'concluido', FALHA: 'falha', PAUSAR: 'pausado' } },
                        pausado: { on: { RETOMAR: 'executando', PARAR: 'ocioso' } },
                        concluido: { on: { REINICIAR: 'ocioso' } },
                        falha: { on: { TENTAR_NOVAMENTE: 'preparando', REINICIAR: 'ocioso' } }
                    }
                }];
            }
            if (!ide._fsmSelecionadaIdx || ide._fsmSelecionadaIdx >= ctx.statecharts.length) {
                ide._fsmSelecionadaIdx = 0;
            }
            if (!ide._simuladorFsmStudio && typeof window !== 'undefined' && typeof window.JusGovMarcaStatechart === 'function') {
                ide._simuladorFsmStudio = new window.JusGovMarcaStatechart();
            }
            if (!ide._simuladorSignalsStudio && typeof window !== 'undefined' && typeof window.JusGovMarcaParadigmas === 'function') {
                ide._simuladorSignalsStudio = new window.JusGovMarcaParadigmas();
                ide._simuladorSignalsStudio.signals.criar('itemAtivo', 'REG-2026-0001');
                ide._simuladorSignalsStudio.signals.criar('etapaAtual', 'ocioso');
                ide._simuladorSignalsStudio.signals.computado('resumoAtivo', ['processoAtivo', 'etapaAtual'], (v) => `${v.processoAtivo || '-'} [${v.etapaAtual || '-'}]`);
            }

            const fsmAtual = ctx.statecharts[ide._fsmSelecionadaIdx] || ctx.statecharts[0];
            const sincronizarSimuladorFsm = () => {
                if (!ide._simuladorFsmStudio || !fsmAtual) return;
                if (!ide._simuladorFsmStudio.obterEstado(fsmAtual.id)) {
                    ide._simuladorFsmStudio.definir(fsmAtual.id, { inicial: fsmAtual.inicial, estados: fsmAtual.estados });
                }
            };
            sincronizarSimuladorFsm();

            const raiz = dom('div', { display: 'flex', flexDirection: 'column', gap: '12px' });

            /* Cabeçalho geral do módulo ARQ-33 */
            const topo = dom('div', {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px',
                padding: '8px 10px', borderRadius: '6px', background: '#0b172a', border: '1px solid #334155'
            });
            const titBox = dom('div', { display: 'flex', flexDirection: 'column', gap: '2px' });
            titBox.appendChild(dom('strong', { color: '#e2e8f0', fontSize: '13px' }, '🔀 Editor Visual de Statecharts (FSM), Signals Reativos (FRP) & JSON Schema'));
            titBox.appendChild(dom('span', { color: '#94a3b8', fontSize: '11px' }, 'Projete máquinas de estados previsíveis, acompanhe sinais ao vivo pelo barramento Observer e gere código padrão JavaScript OO.'));
            topo.appendChild(titBox);

            const acoesTopo = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
            acoesTopo.appendChild(ide._btnIde('+ Nova FSM', '#0f766e', '#ffffff', () => {
                const novoId = 'fsm_fluxo_' + (ctx.statecharts.length + 1);
                ctx.statecharts.push({
                    id: novoId,
                    inicial: 'inicial',
                    estados: { inicial: { on: { AVANCAR: 'ativo' } }, ativo: { on: { FINALIZAR: 'finalizado' } }, finalizado: { on: { REINICIAR: 'inicial' } } }
                });
                ide._fsmSelecionadaIdx = ctx.statecharts.length - 1;
                if (ide._simuladorFsmStudio) ide._simuladorFsmStudio.definir(novoId, ctx.statecharts[ide._fsmSelecionadaIdx]);
                ide.renderizar();
            }));
            acoesTopo.appendChild(ide._btnIde('🌐 Preset Protocolo Rede', '#1d4ed8', '#ffffff', () => {
                const idRede = 'fsm_protocolo_rede';
                const exIdx = ctx.statecharts.findIndex((m) => m && m.id === idRede);
                const defRede = {
                    id: idRede,
                    inicial: 'IDLE',
                    estados: {
                        IDLE: { on: { CONECTAR: 'CONNECTING', REQUISITAR: 'REQUESTING' } },
                        CONNECTING: { on: { CONECTADO: 'OPEN', FALHA: 'FAILED', FECHAR: 'CLOSED' } },
                        OPEN: { on: { REQUISITAR: 'REQUESTING', FECHAR: 'CLOSED', FALHA: 'FAILED' } },
                        REQUESTING: { on: { RESPOSTA: 'COMPLETED', TIMEOUT: 'FAILED', FALHA: 'FAILED', ABORTAR: 'CLOSED' } },
                        COMPLETED: { on: { REQUISITAR: 'REQUESTING', REINICIAR: 'IDLE', FECHAR: 'CLOSED' } },
                        FAILED: { on: { TENTAR_NOVAMENTE: 'REQUESTING', REINICIAR: 'IDLE', FECHAR: 'CLOSED' } },
                        CLOSED: { on: { REINICIAR: 'IDLE' } }
                    }
                };
                if (exIdx >= 0) { ctx.statecharts[exIdx] = defRede; ide._fsmSelecionadaIdx = exIdx; }
                else { ctx.statecharts.push(defRede); ide._fsmSelecionadaIdx = ctx.statecharts.length - 1; }
                if (ide._simuladorFsmStudio) ide._simuladorFsmStudio.definir(idRede, defRede);
                ide.avisoTexto = 'Preset FSM de Protocolo de Rede carregado.';
                ide.avisoTipo = 'ok';
                ide.renderizar();
            }));
            acoesTopo.appendChild(ide._btnIde('💾 Salvar Statecharts no Contexto', '#059669', '#ffffff', async () => {
                await ide.persistirTudo('Statecharts salvos no contexto "' + ctx.id + '".');
            }));
            topo.appendChild(acoesTopo);
            raiz.appendChild(topo);

            /* ================================================================
             * BLOCO 1: DIAGRAMA VISUAL SVG + EDITOR & SIMULADOR DE STATECHART
             * ================================================================ */
            const secFsm = dom('div', {
                display: 'flex', flexDirection: 'column', gap: '8px',
                padding: '10px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155'
            });

            /* Barra de seleção de máquina e ações */
            const barFsm = dom('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' });
            const esqFsm = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            ctx.statecharts.forEach((m, idxM) => {
                const ativaM = idxM === ide._fsmSelecionadaIdx;
                esqFsm.appendChild(ide._btnIde(m.id, ativaM ? '#4f46e5' : '#1e293b', ativaM ? '#ffffff' : '#cbd5e1', () => {
                    ide._fsmSelecionadaIdx = idxM;
                    if (ide._simuladorFsmStudio) ide._simuladorFsmStudio.definir(m.id, { inicial: m.inicial, estados: m.estados });
                    ide.renderizar();
                }));
            });
            barFsm.appendChild(esqFsm);

            const dirFsm = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
            dirFsm.appendChild(ide._btnIde('↺ Reiniciar Simulação', '#334155', '#e2e8f0', () => {
                if (ide._simuladorFsmStudio && fsmAtual) {
                    ide._simuladorFsmStudio.definir(fsmAtual.id, { inicial: fsmAtual.inicial, estados: fsmAtual.estados });
                }
                ide.renderizar();
            }));
            dirFsm.appendChild(ide._btnIde('📋 Copiar JavaScript OO', '#6d28d9', '#ffffff', async () => {
                const snippet = [
                    `await this.fsm.define(${JSON.stringify(fsmAtual.id)}, ${JSON.stringify({ inicial: fsmAtual.inicial, estados: fsmAtual.estados }, null, 2)});`,
                    `const estadoAtual = this.fsm.state(${JSON.stringify(fsmAtual.id)});`
                ].join('\n');
                try { await navigator.clipboard.writeText(snippet); } catch (_) { }
                ide.avisoTexto = 'Código JavaScript OO do Statechart copiado!';
                ide.avisoTipo = 'ok';
                ide.renderizar();
            }));
            barFsm.appendChild(dirFsm);
            secFsm.appendChild(barFsm);

            /* Renderização do Diagrama de Estados (SVG circular limpo sem dependências externas) */
            const nomesEstados = Object.keys(fsmAtual.estados || {});
            const estadoSimAtual = (ide._simuladorFsmStudio && ide._simuladorFsmStudio.obterEstado(fsmAtual.id)) || fsmAtual.inicial;
            const svgWrap = dom('div', { width: '100%', overflowX: 'auto', background: '#020617', border: '1px solid #1e293b', borderRadius: '6px', padding: '8px' });
            const svgNs = 'http://www.w3.org/2000/svg';
            const larguraSvg = Math.max(660, nomesEstados.length * 125);
            const alturaSvg = 230;
            const svg = document.createElementNS(svgNs, 'svg');
            svg.setAttribute('width', String(larguraSvg));
            svg.setAttribute('height', String(alturaSvg));
            svg.setAttribute('viewBox', `0 0 ${larguraSvg} ${alturaSvg}`);

            const defs = document.createElementNS(svgNs, 'defs');
            const marker = document.createElementNS(svgNs, 'marker');
            marker.setAttribute('id', 'jg-fsm-arrow');
            marker.setAttribute('markerWidth', '8');
            marker.setAttribute('markerHeight', '8');
            marker.setAttribute('refX', '7');
            marker.setAttribute('refY', '3');
            marker.setAttribute('orient', 'auto');
            const poly = document.createElementNS(svgNs, 'polygon');
            poly.setAttribute('points', '0 0, 8 3, 0 6');
            poly.setAttribute('fill', '#60a5fa');
            marker.appendChild(poly);
            defs.appendChild(marker);
            svg.appendChild(defs);

            const posicoes = new Map();
            const raioX = Math.max(190, (larguraSvg / 2) - 85);
            const raioY = 74;
            const cx = larguraSvg / 2;
            const cy = alturaSvg / 2;
            nomesEstados.forEach((est, idxE) => {
                const ang = (2 * Math.PI * idxE) / Math.max(1, nomesEstados.length) - Math.PI / 2;
                posicoes.set(est, {
                    x: Math.round(cx + raioX * Math.cos(ang)),
                    y: Math.round(cy + raioY * Math.sin(ang))
                });
            });

            /* Arestas de transição */
            nomesEstados.forEach((orig) => {
                const cfg = fsmAtual.estados[orig];
                const mapaOn = (cfg && cfg.on && typeof cfg.on === 'object') ? cfg.on : {};
                Object.keys(mapaOn).forEach((evNome) => {
                    const regra = mapaOn[evNome];
                    const dest = typeof regra === 'string' ? regra : String((regra && (regra.target || regra.destino)) || '');
                    const p1 = posicoes.get(orig);
                    const p2 = posicoes.get(dest);
                    if (!p1 || !p2) return;
                    const mx = (p1.x + p2.x) / 2;
                    const my = (p1.y + p2.y) / 2 - 14;
                    const path = document.createElementNS(svgNs, 'path');
                    path.setAttribute('d', `M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`);
                    path.setAttribute('fill', 'none');
                    path.setAttribute('stroke', orig === estadoSimAtual ? '#38bdf8' : '#475569');
                    path.setAttribute('stroke-width', orig === estadoSimAtual ? '2' : '1.2');
                    path.setAttribute('marker-end', 'url(#jg-fsm-arrow)');
                    svg.appendChild(path);

                    const lblEv = document.createElementNS(svgNs, 'text');
                    lblEv.setAttribute('x', String(Math.round(mx)));
                    lblEv.setAttribute('y', String(Math.round(my)));
                    lblEv.setAttribute('text-anchor', 'middle');
                    lblEv.setAttribute('fill', orig === estadoSimAtual ? '#fde68a' : '#94a3b8');
                    lblEv.setAttribute('font-size', '9.5');
                    lblEv.setAttribute('font-family', 'Consolas, monospace');
                    lblEv.textContent = evNome;
                    svg.appendChild(lblEv);
                });
            });

            /* Nós dos estados */
            nomesEstados.forEach((est) => {
                const p = posicoes.get(est);
                const ehAtual = est === estadoSimAtual;
                const ehInicial = est === fsmAtual.inicial;
                const rect = document.createElementNS(svgNs, 'rect');
                rect.setAttribute('x', String(p.x - 52));
                rect.setAttribute('y', String(p.y - 16));
                rect.setAttribute('width', '104');
                rect.setAttribute('height', '32');
                rect.setAttribute('rx', '8');
                rect.setAttribute('fill', ehAtual ? '#065f46' : '#1e293b');
                rect.setAttribute('stroke', ehAtual ? '#34d399' : (ehInicial ? '#60a5fa' : '#475569'));
                rect.setAttribute('stroke-width', ehAtual ? '2.5' : '1.4');
                svg.appendChild(rect);

                const txtEst = document.createElementNS(svgNs, 'text');
                txtEst.setAttribute('x', String(p.x));
                txtEst.setAttribute('y', String(p.y + 4));
                txtEst.setAttribute('text-anchor', 'middle');
                txtEst.setAttribute('fill', ehAtual ? '#ecfdf5' : '#e2e8f0');
                txtEst.setAttribute('font-size', '11');
                txtEst.setAttribute('font-weight', ehAtual ? '700' : '600');
                txtEst.setAttribute('font-family', 'Inter, system-ui, sans-serif');
                txtEst.textContent = (ehInicial ? '▶ ' : '') + est.slice(0, 14);
                svg.appendChild(txtEst);
            });
            svgWrap.appendChild(svg);
            secFsm.appendChild(svgWrap);

            /* Simulador interativo + edição rápida de estados e transições */
            const gridFsm = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' });

            const boxSim = dom('div', { padding: '8px', borderRadius: '6px', background: '#020617', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '6px' });
            boxSim.appendChild(dom('div', { fontSize: '11.5px', fontWeight: '700', color: '#34d399' }, `▶ Simulador ao Vivo — Estado Atual: ${estadoSimAtual}`));
            const cfgAt = (fsmAtual.estados && fsmAtual.estados[estadoSimAtual]) || {};
            const eventosDisp = Object.keys((cfgAt && cfgAt.on) || {});
            const faixaEvs = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px' });
            if (eventosDisp.length === 0) {
                faixaEvs.appendChild(dom('span', { color: '#64748b', fontSize: '11px', fontStyle: 'italic' }, 'Estado final sem transições de saída.'));
            } else {
                eventosDisp.forEach((evN) => {
                    const destAlvo = typeof cfgAt.on[evN] === 'string' ? cfgAt.on[evN] : (cfgAt.on[evN].target || '');
                    faixaEvs.appendChild(ide._btnIde(`${evN} → ${destAlvo}`, '#0284c7', '#ffffff', async () => {
                        if (ide._simuladorFsmStudio) {
                            await ide._simuladorFsmStudio.transicionar(fsmAtual.id, evN);
                            if (ide._simuladorSignalsStudio) {
                                ide._simuladorSignalsStudio.signals.definir('etapaAtual', ide._simuladorFsmStudio.obterEstado(fsmAtual.id));
                            }
                        }
                        ide.renderizar();
                    }));
                });
            }
            boxSim.appendChild(faixaEvs);
            const histFsm = (ide._simuladorFsmStudio && ide._simuladorFsmStudio.obterHistorico(fsmAtual.id)) || [];
            const boxHist = dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#94a3b8', maxHeight: '85px', overflowY: 'auto', borderTop: '1px dashed #1e293b', paddingTop: '4px' });
            histFsm.slice(-6).reverse().forEach((h) => {
                boxHist.appendChild(dom('div', null, `${h.de || '∅'} --[${h.evento}]--> ${h.para}`));
            });
            boxSim.appendChild(boxHist);
            gridFsm.appendChild(boxSim);

            const boxEditFsm = dom('div', { padding: '8px', borderRadius: '6px', background: '#020617', border: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '6px' });
            boxEditFsm.appendChild(dom('div', { fontSize: '11.5px', fontWeight: '700', color: '#93c5fd' }, '✏️ Adicionar Estado ou Transição'));
            const rAddEst = dom('div', { display: 'flex', gap: '4px' });
            const inpNovoEst = dom('input', { flex: '1', padding: '4px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#0f172a', color: '#f8fafc', fontSize: '11px' });
            inpNovoEst.placeholder = 'Novo estado (ex.: validando)';
            if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) window.JusGovAutomateStudioIntellisense.anexarContratoCampo(inpNovoEst, 'uid');
            rAddEst.append(inpNovoEst, ide._btnIde('+ Estado', '#0f766e', '#ffffff', () => {
                const nm = String(inpNovoEst.value || '').trim().replace(/\s+/g, '_');
                if (!nm) return;
                if (!fsmAtual.estados[nm]) fsmAtual.estados[nm] = { on: {} };
                if (ide._simuladorFsmStudio) ide._simuladorFsmStudio.definir(fsmAtual.id, { inicial: fsmAtual.inicial, estados: fsmAtual.estados });
                ide.renderizar();
            }));
            boxEditFsm.appendChild(rAddEst);

            const rAddTr = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '4px' });
            const sOrig = dom('select', { padding: '4px', borderRadius: '4px', border: '1px solid #334155', background: '#0f172a', color: '#f8fafc', fontSize: '11px' });
            const sDest = dom('select', { padding: '4px', borderRadius: '4px', border: '1px solid #334155', background: '#0f172a', color: '#f8fafc', fontSize: '11px' });
            nomesEstados.forEach((ne) => {
                const o1 = document.createElement('option'); o1.value = ne; o1.textContent = ne; sOrig.appendChild(o1);
                const o2 = document.createElement('option'); o2.value = ne; o2.textContent = ne; sDest.appendChild(o2);
            });
            const inpEv = dom('input', { padding: '4px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#0f172a', color: '#f8fafc', fontSize: '11px' });
            inpEv.placeholder = 'EVENTO';
            rAddTr.append(sOrig, inpEv, sDest, ide._btnIde('+ Ligar', '#2563eb', '#ffffff', () => {
                const evNm = String(inpEv.value || '').trim().toUpperCase().replace(/\s+/g, '_');
                if (!evNm || !sOrig.value || !sDest.value) return;
                if (!fsmAtual.estados[sOrig.value]) fsmAtual.estados[sOrig.value] = { on: {} };
                if (!fsmAtual.estados[sOrig.value].on) fsmAtual.estados[sOrig.value].on = {};
                fsmAtual.estados[sOrig.value].on[evNm] = sDest.value;
                if (ide._simuladorFsmStudio) ide._simuladorFsmStudio.definir(fsmAtual.id, { inicial: fsmAtual.inicial, estados: fsmAtual.estados });
                ide.renderizar();
            }));
            boxEditFsm.appendChild(rAddTr);
            gridFsm.appendChild(boxEditFsm);
            secFsm.appendChild(gridFsm);
            raiz.appendChild(secFsm);

            /* ================================================================
             * BLOCO 2: INSPETOR AO VIVO DE SIGNALS (FRP) + TELEMETRIA OBSERVER
             * ================================================================ */
            const gridInferior = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' });

            const secSig = dom('div', {
                display: 'flex', flexDirection: 'column', gap: '8px',
                padding: '10px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155'
            });
            secSig.appendChild(dom('strong', { color: '#c4b5fd', fontSize: '12px' }, '⚡ Inspetor Ao Vivo de Signals (FRP) & Telemetria Observer'));

            const snapSig = ide._simuladorSignalsStudio ? ide._simuladorSignalsStudio.signals.exportarSnapshot() : {};
            const listaSig = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px', background: '#020617', padding: '8px', borderRadius: '6px', border: '1px solid #1e293b' });
            Object.keys(snapSig).forEach((k) => {
                const info = snapSig[k];
                const lnS = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontFamily: 'Consolas, monospace', fontSize: '11px', padding: '3px 5px', borderRadius: '4px', background: '#0f172a' });
                const esqS = dom('span', { color: info.computado ? '#fde68a' : '#7dd3fc' }, `${info.computado ? '∑' : '●'} ${k} (v${info.versao})`);
                const dirS = dom('span', { color: '#e2e8f0' }, JSON.stringify(info.valor));
                lnS.append(esqS, dirS);
                listaSig.appendChild(lnS);
            });
            secSig.appendChild(listaSig);

            const rAddSig = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '4px' });
            const inpSigNm = dom('input', { padding: '4px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11px' });
            inpSigNm.placeholder = 'Signal (ex.: itemAtivo)';
            if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) window.JusGovAutomateStudioIntellisense.anexarContratoCampo(inpSigNm, 'sigilo_var');
            const inpSigVl = dom('input', { padding: '4px 6px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11px' });
            inpSigVl.placeholder = 'Novo valor';
            rAddSig.append(inpSigNm, inpSigVl, ide._btnIde('Emitir', '#7c3aed', '#ffffff', () => {
                const nm = String(inpSigNm.value || '').trim();
                if (!nm || !ide._simuladorSignalsStudio) return;
                ide._simuladorSignalsStudio.signals.definir(nm, inpSigVl.value);
                ide.renderizar();
            }));
            secSig.appendChild(rAddSig);

            /* Feed ao vivo da porta Observer do Monitoramento Global */
            const estMon = ide._estadoMonitorGlobalStudio || {};
            const feedTel = Array.isArray(estMon.telemetria) ? estMon.telemetria : [];
            const boxObs = dom('div', { fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#94a3b8', background: '#020617', padding: '6px 8px', borderRadius: '6px', border: '1px solid #1e293b', maxHeight: '115px', overflowY: 'auto' });
            const wdtEst = (estMon.watchdog && estMon.watchdog.estadoGeral) ? estMon.watchdog.estadoGeral : 'conectado';
            boxObs.appendChild(dom('div', { color: '#34d399', marginBottom: '4px' }, `📡 Barramento Observer Studio: ${ide._portaObserverStudio ? 'Ativo' : 'Standby'} · Watchdog: ${wdtEst} · Eventos: ${feedTel.length}`));
            if (feedTel.length === 0) {
                boxObs.appendChild(dom('div', { fontStyle: 'italic' }, 'Aguardando eventos ao vivo do Monitoramento Global...'));
            } else {
                feedTel.slice(-6).reverse().forEach((evT) => {
                    boxObs.appendChild(dom('div', null, `[${new Date(evT.ts || Date.now()).toLocaleTimeString()}] ${evT.tipo || 'evento'}: ${JSON.stringify(evT.registro || evT).slice(0, 90)}`));
                });
            }
            secSig.appendChild(boxObs);
            gridInferior.appendChild(secSig);

            /* ================================================================
             * BLOCO 3: VALIDADOR INTERATIVO DE JSON SCHEMA (AUTÔMATO ESTRUTURADO)
             * ================================================================ */
            const secSch = dom('div', {
                display: 'flex', flexDirection: 'column', gap: '8px',
                padding: '10px', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155'
            });
            secSch.appendChild(dom('strong', { color: '#fde68a', fontSize: '12px' }, '📐 Validador Estrutural JSON Schema (Autômato)'));

            if (!ide._rascunhoJsonSchemaDados) {
                ide._rascunhoJsonSchemaDados = JSON.stringify({ processo: '1013104-88.2026.4.01.4002', prioridade: 1 }, null, 2);
            }
            if (!ide._rascunhoJsonSchemaRegra) {
                ide._rascunhoJsonSchemaRegra = JSON.stringify({
                    type: 'object',
                    required: ['id'],
                    properties: {
                        processo: { type: 'string', pattern: '^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$' },
                        prioridade: { type: 'integer', minimum: 1, maximum: 5 }
                    }
                }, null, 2);
            }

            const taDados = dom('textarea', { width: '100%', minHeight: '72px', padding: '6px', borderRadius: '5px', border: '1px solid #334155', background: '#020617', color: '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '10.5px', boxSizing: 'border-box' });
                const IntVis = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                if (IntVis && typeof IntVis.anexarContratoCampo === 'function') IntVis.anexarContratoCampo(taDados, 'json');
            taDados.value = ide._rascunhoJsonSchemaDados;
            taDados.addEventListener('input', () => { ide._rascunhoJsonSchemaDados = taDados.value; });

            const taRegra = dom('textarea', { width: '100%', minHeight: '88px', padding: '6px', borderRadius: '5px', border: '1px solid #334155', background: '#020617', color: '#fde68a', fontFamily: 'Consolas, monospace', fontSize: '10.5px', boxSizing: 'border-box' });
                if (IntVis && typeof IntVis.anexarContratoCampo === 'function') IntVis.anexarContratoCampo(taRegra, 'json');
            taRegra.value = ide._rascunhoJsonSchemaRegra;
            taRegra.addEventListener('input', () => { ide._rascunhoJsonSchemaRegra = taRegra.value; });

            const outSchema = dom('div', { padding: '6px 8px', borderRadius: '5px', background: '#020617', border: '1px solid #1e293b', fontSize: '11px', fontFamily: 'Consolas, monospace', color: '#94a3b8' }, 'Clique em "Validar Agora" para testar o autômato JSON Schema.');

            const barSch = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
            barSch.appendChild(ide._btnIde('✓ Validar Agora', '#059669', '#ffffff', () => {
                try {
                    const dObj = JSON.parse(taDados.value);
                    const sObj = JSON.parse(taRegra.value);
                    const FsmCls = (typeof window !== 'undefined' && window.JusGovMarcaStatechart) || null;
                    const resV = (FsmCls && typeof FsmCls.validarJsonSchema === 'function')
                        ? FsmCls.validarJsonSchema(dObj, sObj)
                        : { valido: false, erros: [{ caminho: '$', mensagem: 'Módulo de autômato não carregado.' }] };
                    if (resV.valido) {
                        outSchema.style.color = '#86efac';
                        outSchema.style.borderColor = '#16a34a';
                        outSchema.textContent = '✓ Válido conforme o JSON Schema informado.';
                    } else {
                        outSchema.style.color = '#fca5a5';
                        outSchema.style.borderColor = '#dc2626';
                        outSchema.textContent = resV.erros.map((e) => `⛔ ${e.caminho}: ${e.mensagem}`).join(' | ');
                    }
                } catch (errJ) {
                    outSchema.style.color = '#fca5a5';
                    outSchema.style.borderColor = '#dc2626';
                    outSchema.textContent = '⛔ JSON inválido: ' + String(errJ.message || errJ);
                }
            }));
            barSch.appendChild(ide._btnIde('📋 Copiar JavaScript OO', '#6d28d9', '#ffffff', async () => {
                const sn = `const validacao = this.schema.validate(dados, ${taRegra.value.trim()});`;
                try { await navigator.clipboard.writeText(sn); } catch (_) { }
                ide.avisoTexto = 'Snippet JavaScript OO de JSON Schema copiado!';
                ide.avisoTipo = 'ok';
                ide.renderizar();
            }));

            secSch.append(taDados, taRegra, barSch, outSchema);
            gridInferior.appendChild(secSch);
            raiz.appendChild(gridInferior);

            return raiz;
        }
    }
    if (typeof window !== 'undefined') {
        window.JusGovOptionsAutomateVisual = JusGovOptionsAutomateVisual;
    }
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_visual";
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
            origem: "src/mod-automate/automate-studio-visual.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
