/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Core
- Origem: src/mod-kernel/kernel-inspetor-vars-ui.js
- Hash: 051c54daccc958e669f49d93c8634539
- Sign: e0ee43edee8dd6ac492e089041244dc690f878be4af9a5ac711d4f75f14a4a2b
- ============================================================================ */

/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-inspetor-vars-ui.js
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-inspetor-vars-ui.js
 * - Classe Exportada: JusGovKernelInspetorVarsUi (UMD/IIFE)
 * - Responsabilidade: Renderizador dedicado do Inspetor de Variáveis (modos Plano e Agrupado)
 *   com filtro múltiplo, destaque de alterações (Δ), cópia em 1 clique e sigilos canônicos
 *   ROOT-29 (@_, $$_, &_, $__, $_) em ambos os modos de visualização.
 * - Referências: ENG-00 (<= 500 L), ROOT-29, ROOT-33, ADR-072, UX-65, ADR-121.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovKernelInspetorVarsUi = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_INSPETOR = Object.freeze({
        renderizarInspetorVariaveis: () => ({ totalVisiveis: 0, totalGeral: 0, alteradas: 0 }),
        formatarSigiloCanonico: (_g, n) => ({ sigilo: '$_', nomeLimpo: String(n || ''), exibicao: '$_' + String(n || '') }),
        destruir: () => true
    });

    /* Rotina auxiliar: copia texto para a área de transferência com fallback seguro */
    function copiarTextoSeguro(texto) {
        const s = String(texto || '');
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            return navigator.clipboard.writeText(s).catch(() => false);
        }
        return Promise.resolve(false);
    }

    /* A7 / ROOT-29: Mapeamento canônico de sigilos por escopo sem triplo sublinhado */
    function formatarSigiloCanonico(grupoId, nomeRaw) {
        const g = String(grupoId || '');
        const sigilo = g === 'objetos' ? '@_' : (g === 'globais' ? '$$_' : (g === 'constantes' ? '&_' : (g === 'locais' ? '$__' : '$_')));
        const raw = String(nomeRaw || '');
        const nomeLimpo = (g === 'locais' && raw.startsWith('_')) ? raw.replace(/^_+/, '') : raw;
        return { sigilo, nomeLimpo, exibicao: sigilo + nomeLimpo };
    }

    /* Formata preview compacto de valores de variáveis para exibição na tabela */
    function formatarValorCurto(v) {
        if (v === null) return { texto: 'null', tipo: 'null', completo: 'null' };
        if (v === undefined) return { texto: 'undefined', tipo: 'null', completo: 'undefined' };
        if (typeof v === 'boolean') return { texto: v ? 'true' : 'false', tipo: 'bool', completo: String(v) };
        if (typeof v === 'number') return { texto: String(v), tipo: 'num', completo: String(v) };
        if (typeof v === 'string') {
            if (!v) return { texto: '∅', tipo: 'empty', completo: '' };
            return { texto: v.length > 90 ? v.slice(0, 87) + '…' : v, tipo: 'str', completo: v };
        }
        let sObj = '';
        try { sObj = JSON.stringify(v); } catch (_) { sObj = String(v); }
        const corpoPrev = (Array.isArray(v) ? `[${v.length} it.] ` : '') + sObj;
        return { texto: corpoPrev.length > 90 ? corpoPrev.slice(0, 87) + '…' : corpoPrev, tipo: 'obj', completo: sObj };
    }

    /* Classe JusGovKernelInspetorVarsUi: renderizador modular do Inspetor de Variáveis */
    class JusGovKernelInspetorVarsUi {
        static get NULL_OBJECT() { return NULL_INSPETOR; }
        static formatarSigiloCanonico(grupoId, nomeRaw) { return formatarSigiloCanonico(grupoId, nomeRaw); }

        /**
         * ADR-072 / UX-65 / A7: Renderiza o Inspetor de Variáveis (Plano ou Agrupado)
         * com filtro múltiplo (+ OR / - AND NOT), destaque de alterações e sigilos canônicos.
         */
        static renderizarInspetorVariaveis(listaEl, dadosEscopos, estadoUi = {}, opcoes = {}) {
            if (!listaEl || !listaEl.ownerDocument) return { totalVisiveis: 0, totalGeral: 0, alteradas: 0 };
            const doc = listaEl.ownerDocument;
            const escopos = (dadosEscopos && typeof dadosEscopos === 'object') ? dadosEscopos : { globais: {}, contexto: {}, locais: {} };
            const filtroBruto = String((estadoUi && estadoUi.filtro) || '').trim();
            const ocultarVazias = Boolean(estadoUi && estadoUi.ocultarVazias);
            const apenasAlteradas = Boolean(estadoUi && estadoUi.apenasAlteradas);
            const ordemSort = String((estadoUi && estadoUi.ordem) || 'az').toLowerCase();
            const agrupado = (estadoUi && estadoUi.agrupado !== undefined) ? Boolean(estadoUi.agrupado) : true;
            const gruposFechados = (estadoUi && estadoUi.gruposFechados instanceof Set) ? estadoUi.gruposFechados : new Set(['locais']);
            const alteradasMap = (opcoes && opcoes.alteradasMap instanceof Map) ? opcoes.alteradasMap : new Map();
            const historicoMudancasMap = (opcoes && opcoes.historicoMudancasMap instanceof Map) ? opcoes.historicoMudancasMap : new Map();

            const tokensRaw = filtroBruto ? filtroBruto.split(/[\s,;|]+/).map((x) => x.trim().toLowerCase()).filter(Boolean) : [];
            const termosPos = tokensRaw.filter((t) => !t.startsWith('-') || t.length === 1);
            const termosNeg = tokensRaw.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
            const ehVazio = (v) => v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0);

            const gruposDef = [
                { id: 'locais', icone: '🔒', titulo: 'Locais', cor: '#fbbf24', mapa: (escopos.locais && typeof escopos.locais === 'object') ? escopos.locais : {} },
                { id: 'constantes', icone: '💎', titulo: 'Constantes', cor: '#f472b6', mapa: (escopos.constantes && typeof escopos.constantes === 'object') ? escopos.constantes : {} },
                { id: 'contexto', icone: '📌', titulo: 'Contexto', cor: '#38bdf8', mapa: (escopos.contexto && typeof escopos.contexto === 'object') ? escopos.contexto : {} },
                { id: 'globais', icone: '🌐', titulo: 'Globais', cor: '#c084fc', mapa: (escopos.globais && typeof escopos.globais === 'object') ? escopos.globais : {} },
                { id: 'objetos', icone: '🧩', titulo: 'Objetos', cor: '#60a5fa', mapa: (escopos.objetos && typeof escopos.objetos === 'object') ? escopos.objetos : {} },
                { id: 'ambiente', icone: '🌿', titulo: 'Ambiente', cor: '#34d399', mapa: (escopos.ambiente && typeof escopos.ambiente === 'object') ? escopos.ambiente : {} }
            ];

            const scrollAnt = listaEl.scrollTop;
            while (listaEl.firstChild) listaEl.removeChild(listaEl.firstChild);

            let totalGeral = 0;
            let totalVisiveis = 0;
            let totalAlteradas = 0;

            const ordenarItens = (lista) => {
                if (ordemSort === 'za') {
                    lista.sort((a, b) => b.nome.localeCompare(a.nome, 'pt-BR', { sensitivity: 'base' }));
                } else if (ordemSort === 'diff') {
                    lista.sort((a, b) => ((b.diff ? 1 : 0) - (a.diff ? 1 : 0)) || ((b.hist ? b.hist.seqMudanca || 0 : 0) - (a.hist ? a.hist.seqMudanca || 0 : 0)) || a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
                } else if (ordemSort === 'recent') {
                    lista.sort((a, b) => {
                        const ta = a.hist ? (Number(a.hist.alteradoEm || 0) * 10000 + Number(a.hist.seqMudanca || 0)) : 0;
                        const tb = b.hist ? (Number(b.hist.alteradoEm || 0) * 10000 + Number(b.hist.seqMudanca || 0)) : 0;
                        if (tb !== ta) return tb - ta;
                        return ((b.diff ? 1 : 0) - (a.diff ? 1 : 0)) || a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
                    });
                } else {
                    lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
                }
            };

            if (!agrupado) {
                const todosPlanos = [];
                gruposDef.forEach((grp) => {
                    const chavesAll = Object.keys(grp.mapa).filter((k) => k && !k.startsWith('__'));
                    totalGeral += chavesAll.length;
                    chavesAll.forEach((k) => {
                        const val = grp.mapa[k];
                        const chaveDiff = `${grp.id}:${k}`;
                        const infoDiff = alteradasMap.get(chaveDiff) || alteradasMap.get(k) || null;
                        if (infoDiff) totalAlteradas++;
                        if (ocultarVazias && ehVazio(val) && !infoDiff) return;
                        if (apenasAlteradas && !infoDiff) return;
                        const fmt = formatarValorCurto(val);
                        const alvoBusca = (k + ' ' + fmt.completo + ' ' + grp.titulo).toLowerCase();
                        if (termosNeg.length > 0 && termosNeg.some((tn) => alvoBusca.includes(tn))) return;
                        if (termosPos.length > 0 && !termosPos.some((tp) => alvoBusca.includes(tp))) return;
                        const infoHist = historicoMudancasMap.get(chaveDiff) || historicoMudancasMap.get(k) || null;
                        todosPlanos.push({ nome: k, valor: val, fmt, diff: infoDiff, hist: infoHist, grp });
                    });
                });
                ordenarItens(todosPlanos);
                totalVisiveis = todosPlanos.length;
                if (todosPlanos.length === 0) {
                    const vPl = doc.createElement('div');
                    vPl.className = 'sp-empty';
                    vPl.textContent = totalGeral === 0 ? 'Nenhuma variável carregada.' : 'Nenhuma variável corresponde ao filtro.';
                    listaEl.appendChild(vPl);
                } else {
                    todosPlanos.forEach((it) => {
                        const row = doc.createElement('div');
                        row.className = 'sp-var-row sp-var-row-flat' + (it.diff ? ' is-changed' : '');
                        const sig = formatarSigiloCanonico(it.grp.id, it.nome);
                        const histTip = it.hist && it.hist.alteradoEmFmt
                            ? `\nÚltima mudança: ${it.hist.alteradoEmFmt} (${it.hist.qtdMudancas || 1}x)${it.hist.valorAnterior !== undefined ? ' · Antes: ' + String(it.hist.valorAnterior).slice(0, 60) : ''}`
                            : '';
                        row.title = `[${it.grp.titulo}] ${sig.exibicao} = ${it.fmt.completo}${histTip}\nClique para copiar valor · Botão direito: mais ações`;
                        const tagEsc = doc.createElement('span');
                        tagEsc.className = 'sp-var-scope-tag';
                        tagEsc.textContent = it.grp.icone;
                        tagEsc.title = it.grp.titulo;
                        const spNm = doc.createElement('span');
                        spNm.className = 'sp-var-name';
                        spNm.textContent = (it.diff ? 'Δ ' : '') + sig.exibicao;
                        const spVal = doc.createElement('span');
                        spVal.className = 'sp-var-val is-' + it.fmt.tipo;
                        spVal.textContent = it.fmt.texto;
                        row.append(tagEsc, spNm, spVal);
                        row.addEventListener('click', () => {
                            copiarTextoSeguro(it.fmt.completo).catch(() => { });
                            row.classList.add('is-copied');
                            setTimeout(() => { if (row.isConnected) row.classList.remove('is-copied'); }, 450);
                        });
                        if (opcoes && typeof opcoes.aoContextoVariavel === 'function') {
                            row.addEventListener('contextmenu', (ev) => opcoes.aoContextoVariavel(ev, it, it.grp));
                        }
                        listaEl.appendChild(row);
                    });
                }
                listaEl.scrollTop = scrollAnt;
                return { totalVisiveis, totalGeral, alteradas: totalAlteradas };
            }

            gruposDef.forEach((grp) => {
                const chavesAll = Object.keys(grp.mapa).filter((k) => k && !k.startsWith('__')).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
                if (chavesAll.length === 0) return;
                totalGeral += chavesAll.length;

                const itensFiltrados = [];
                chavesAll.forEach((k) => {
                    const val = grp.mapa[k];
                    const chaveDiff = `${grp.id}:${k}`;
                    const infoDiff = alteradasMap.get(chaveDiff) || alteradasMap.get(k) || null;
                    if (infoDiff) totalAlteradas++;
                    if (ocultarVazias && ehVazio(val) && !infoDiff) return;
                    if (apenasAlteradas && !infoDiff) return;
                    const fmt = formatarValorCurto(val);
                    const alvoBusca = (k + ' ' + fmt.completo).toLowerCase();
                    if (termosNeg.length > 0 && termosNeg.some((tn) => alvoBusca.includes(tn))) return;
                    if (termosPos.length > 0 && !termosPos.some((tp) => alvoBusca.includes(tp))) return;
                    const infoHist = historicoMudancasMap.get(chaveDiff) || historicoMudancasMap.get(k) || null;
                    itensFiltrados.push({ nome: k, valor: val, fmt, diff: infoDiff, hist: infoHist });
                });

                if ((termosPos.length > 0 || termosNeg.length > 0 || ocultarVazias || apenasAlteradas) && itensFiltrados.length === 0) return;
                ordenarItens(itensFiltrados);
                totalVisiveis += itensFiltrados.length;
                const fechado = gruposFechados.has(grp.id);

                const secG = doc.createElement('div');
                secG.className = 'sp-var-group';
                secG.dataset.grupoEscopo = grp.id;

                const hdrG = doc.createElement('div');
                hdrG.className = 'sp-var-group-hdr';
                hdrG.style.borderLeftColor = grp.cor;
                hdrG.title = `Clique para ${fechado ? 'expandir' : 'recolher'} ${grp.titulo}`;
                hdrG.addEventListener('click', () => {
                    if (gruposFechados.has(grp.id)) gruposFechados.delete(grp.id);
                    else gruposFechados.add(grp.id);
                    if (typeof opcoes.aoAlternarGrupo === 'function') opcoes.aoAlternarGrupo(grp.id);
                });

                const spTit = doc.createElement('span');
                spTit.style.color = grp.cor;
                spTit.textContent = `${fechado ? '▸' : '▾'} ${grp.icone} ${grp.titulo}`;
                const spCnt = doc.createElement('span');
                spCnt.className = 'sp-var-group-cnt';
                spCnt.textContent = (itensFiltrados.length !== chavesAll.length) ? `${itensFiltrados.length}/${chavesAll.length}` : String(chavesAll.length);
                hdrG.append(spTit, spCnt);
                secG.appendChild(hdrG);

                if (!fechado) {
                    const bodyG = doc.createElement('div');
                    bodyG.className = 'sp-var-group-body';
                    itensFiltrados.forEach((it) => {
                        const row = doc.createElement('div');
                        row.className = 'sp-var-row' + (it.diff ? ' sp-var-changed' : '');
                        row.dataset.varNome = it.nome;
                        row.dataset.varEscopo = grp.id;
                        if (typeof opcoes.aoContextoVariavel === 'function') {
                            row.addEventListener('contextmenu', (evCtx) => {
                                evCtx.preventDefault();
                                evCtx.stopPropagation();
                                opcoes.aoContextoVariavel(evCtx, it, grp);
                            });
                        }

                        /* A7 / ROOT-29: Usa sigilo canônico (@_, $$_, &_, $__, $_) também no modo agrupado */
                        const sig = formatarSigiloCanonico(grp.id, it.nome);
                        const colNm = doc.createElement('span');
                        colNm.className = 'sp-var-name';
                        const prefConst = grp.id === 'constantes' ? '💎 ' : '';
                        const tagTempo = (ordemSort === 'recent' && it.hist && it.hist.alteradoEmFmt) ? ` [${it.hist.alteradoEmFmt.slice(0, 8)}]` : '';
                        colNm.textContent = (it.diff ? 'Δ ' : prefConst) + sig.exibicao + tagTempo;
                        const partesTip = [`${sig.exibicao} (${grp.titulo}${grp.id === 'constantes' ? ' · imutável' : ''})`];
                        if (it.diff) {
                            partesTip.push(`Alterada agora! Antes: ${it.diff.antes} → Agora: ${it.fmt.completo}`);
                        } else if (it.hist) {
                            partesTip.push(`Última mudança: ${it.hist.alteradoEmFmt || ''} (×${it.hist.qtdMudancas || 1})`);
                            if (it.hist.valorAnterior !== undefined) partesTip.push(`Valor anterior: ${it.hist.valorAnterior}`);
                        }
                        partesTip.push('Clique para copiar nome');
                        colNm.title = partesTip.join('\n');
                        colNm.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            copiarTextoSeguro(sig.exibicao);
                        });

                        const colVal = doc.createElement('span');
                        colVal.className = `sp-var-val sp-vt-${it.fmt.tipo}`;
                        colVal.textContent = it.fmt.texto;
                        colVal.title = (it.fmt.completo ? it.fmt.completo + '\n' : '(vazio)\n') + 'Clique para copiar valor';
                        colVal.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            copiarTextoSeguro(it.fmt.completo);
                            colVal.classList.add('sp-var-copied');
                            setTimeout(() => { if (colVal.isConnected) colVal.classList.remove('sp-var-copied'); }, 550);
                        });

                        row.append(colNm, colVal);
                        bodyG.appendChild(row);
                    });
                    secG.appendChild(bodyG);
                }
                listaEl.appendChild(secG);
            });

            if (totalVisiveis === 0) {
                const vz = doc.createElement('div');
                vz.className = 'sp-var-empty';
                vz.textContent = totalGeral === 0 ? 'Nenhuma variável neste escopo.' : 'Nenhuma variável corresponde aos filtros ativos.';
                listaEl.appendChild(vz);
            }

            listaEl.scrollTop = scrollAnt;
            return { totalVisiveis, totalGeral, alteradas: totalAlteradas };
        }

        /* Contrato de descarte determinístico */
        static destruir() { return true; }
        destruir() { return true; }
    }

    return JusGovKernelInspetorVarsUi;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_inspetor_vars_ui';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-inspetor-vars-ui.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));