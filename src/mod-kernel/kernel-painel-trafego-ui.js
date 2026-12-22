/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-painel-trafego-ui.js
- Hash: 5c3325978926136a5f1deaf9292df730
- Sign: f3964273b9fbc3bd30daa31ff380b96c5b79bbd0376ab1de3939b86aafbfa2df
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-painel-trafego-ui.js
 * - Classe Exportada: JusGovKernelPainelTrafegoUi (self.JusGovKernelPainelTrafegoUi)
 * - Responsabilidade: Componente reutilizável de Tráfego Online entre Módulos (5 filtros:
 *   Origem, Destino, Prioridade, Tipo, Painel) e Tabela Online de Falhas & Avisos (Quando/Onde/Motivo + Limpar).
 * - Referências: ADR-247, ADR-248, ADR-249, ADR-250, ENG-00 (<= 500 L), ROOT-00, ROOT-16.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelPainelTrafegoUi = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const _mkEl = (tag, css, txt) => {
        const e = document.createElement(tag);
        if (css) e.style.cssText = css;
        if (txt !== undefined && txt !== null) e.textContent = String(txt);
        return e;
    };

    const _mkBtn = (rot, bg, fg, fn) => {
        const b = _mkEl('button', `padding:3px 8px;border:1px solid rgba(148,163,184,0.28);border-radius:5px;background:${bg};color:${fg};font-size:10.5px;font-weight:600;cursor:pointer;`, rot);
        b.type = 'button';
        if (typeof fn === 'function') b.addEventListener('click', fn);
        return b;
    };

    class JusGovKernelPainelTrafegoUi {
        static get NULL_OBJECT() { return Object.freeze({ montar: () => ({ atualizarDados: () => {}, renderTrafego: () => {}, syncDlq: () => {}, destruir: () => true }), destruir: () => true }); }
        static destruir() { return true; }

        static montar(wrap, deps = {}) {
            const filtros = deps.filtros || { origem: '', destino: '', prioridade: '', tipo: '', painel: 'ocultar' };
            if (!filtros.painel) filtros.painel = 'ocultar';
            const enviarSw = deps.enviarSw || (async () => null);
            const aoLimparDlq = deps.aoLimparDlq || (async () => {});
            const alertasExtras = Array.isArray(deps.alertasExtras) ? deps.alertasExtras : [];
            let trafegoSw = [];
            let metComSw = null;
            let dlqAlertas = [];
            let sigUlt = '';
            let desmontado = false;

            const hdrTr = _mkEl('div', 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:2px;');
            hdrTr.appendChild(_mkEl('h3', 'margin:0;font-size:12px;color:#93c5fd;', '📡 Tráfego Recente entre Módulos (Online · Últimas 50)'));
            const dirTr = _mkEl('div', 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;');
            const badgeQtd = _mkEl('span', 'font-size:10px;color:#94a3b8;font-family:Consolas,monospace;', '0 exibida(s)');
            const badgeScr = _mkEl('span', 'font-size:10px;color:#34d399;font-family:Consolas,monospace;', '⬇ Auto-scroll ativo (topo)');
            dirTr.append(badgeQtd, badgeScr);
            hdrTr.appendChild(dirTr);
            wrap.appendChild(hdrTr);

            const barF = _mkEl('div', 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 8px;background:#0f172a;border:1px solid #334155;border-radius:6px;');
            const mkSel = (rot, ops, ch) => {
                const lb = _mkEl('label', 'display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:#94a3b8;');
                lb.appendChild(document.createTextNode(rot + ':'));
                const s = _mkEl('select', 'padding:2px 6px;border-radius:4px;border:1px solid #334155;background:#020617;color:#e2e8f0;font-size:10.5px;max-width:170px;');
                ops.forEach(([v, t]) => { const o = _mkEl('option', '', t); o.value = v; if (filtros[ch] === v) o.selected = true; s.appendChild(o); });
                s.addEventListener('change', () => { filtros[ch] = s.value; sigUlt = ''; renderTrafego(); });
                lb.appendChild(s); barF.appendChild(lb); return s;
            };
            const selOrig = mkSel('Origem', [['', 'Todas as origens']], 'origem');
            const selDest = mkSel('Destino', [['', 'Todos os destinos']], 'destino');
            const selPrio = mkSel('Prioridade', [['', 'Todas'], ['critica', 'Crítica (P0)'], ['alta', 'Alta (P1)'], ['normal', 'Normal (P2)'], ['baixa', 'Baixa']], 'prioridade');
            const selTipo = mkSel('Tipo', [['', 'Todos'], ['erro', 'Erro'], ['aviso', 'Aviso'], ['debug', 'Debug'], ['triade', 'Tríade'], ['info', 'Info']], 'tipo');
            const selPainel = mkSel('Painel', [['ocultar', 'Ocultar este painel (padrão)'], ['incluir', 'Incluir tráfego deste painel'], ['somente', 'Somente este painel']], 'painel');
            selPainel.addEventListener('change', () => {
                enviarSw('AUTOMATE_COMUNICACAO_OBTER_TRAFEGO', { filtroPainel: filtros.painel }).then((rP) => {
                    if (desmontado || !wrap.isConnected || !rP || !rP.ok) return;
                    if (Array.isArray(rP.itens)) trafegoSw = rP.itens;
                    sigUlt = ''; renderTrafego();
                }).catch(() => { });
            });
            const btnLimparF = _mkBtn('✕ Limpar Filtros', '#1e293b', '#cbd5e1', () => {
                filtros.origem = ''; filtros.destino = ''; filtros.prioridade = ''; filtros.tipo = ''; filtros.painel = 'ocultar';
                selOrig.value = ''; selDest.value = ''; selPrio.value = ''; selTipo.value = ''; selPainel.value = 'ocultar';
                sigUlt = '';
                enviarSw('AUTOMATE_COMUNICACAO_OBTER_TRAFEGO', { filtroPainel: 'ocultar' }).then((rL) => {
                    if (desmontado) return;
                    if (wrap.isConnected && rL && rL.ok && Array.isArray(rL.itens)) trafegoSw = rL.itens;
                    renderTrafego();
                }).catch(() => { if (!desmontado) renderTrafego(); });
            });
            barF.appendChild(btnLimparF);
            wrap.appendChild(barF);

            const wrapScr = _mkEl('div', 'max-height:230px;overflow-y:auto;overflow-x:auto;background:#0f172a;border:1px solid #334155;border-radius:6px;');
            const tblTr = _mkEl('table', 'width:100%;border-collapse:collapse;font-size:10px;font-family:Consolas,monospace;line-height:1.25;');
            const theadTr = _mkEl('thead', 'position:sticky;top:0;background:#1e293b;z-index:2;');
            const trHtr = document.createElement('tr');
            ['Hora', 'Origem', 'Destino', 'Onde', 'Ação', 'Motivo / Detalhes', 'Tipo / Prio', 'Via / Canal'].forEach((c) => trHtr.appendChild(_mkEl('th', 'padding:3px 6px;color:#94a3b8;font-weight:600;text-align:left;border-bottom:1px solid #334155;white-space:nowrap;', c)));
            theadTr.appendChild(trHtr); tblTr.appendChild(theadTr);
            const tbodyTr = document.createElement('tbody'); tblTr.appendChild(tbodyTr);
            wrapScr.appendChild(tblTr); wrap.appendChild(wrapScr);
            wrapScr.addEventListener('scroll', () => {
                const top0 = wrapScr.scrollTop <= 4;
                badgeScr.textContent = top0 ? '⬇ Auto-scroll ativo (topo)' : '📌 Scroll pausado (volte ao 1º item)';
                badgeScr.style.color = top0 ? '#34d399' : '#fbbf24';
            });

            const secAl = _mkEl('div', 'display:none;flex-direction:column;gap:6px;margin-top:4px;');
            const hdrAl = _mkEl('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;');
            const titAl = _mkEl('h3', 'margin:0;font-size:12.5px;color:#fde68a;', '');
            const btnLimparAl = _mkBtn('🗑️ Limpar Histórico de Falhas', '#1e293b', '#cbd5e1', async () => {
                if (desmontado) return;
                const comUi = root && root.JusGovComunicador;
                if (comUi && typeof comUi.limparDlq === 'function') comUi.limparDlq();
                await enviarSw('AUTOMATE_COMUNICACAO_LIMPAR_DLQ');
                if (desmontado) return;
                if (metComSw) { metComSw.dlq = []; metComSw.dlqCount = 0; metComSw.emFalhaAtiva = false; metComSw.falhasAtivasAgora = 0; }
                syncDlq();
                await aoLimparDlq();
            });
            hdrAl.append(titAl, btnLimparAl); secAl.appendChild(hdrAl);
            const tblAl = _mkEl('table', 'width:100%;border-collapse:collapse;font-size:11px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;');
            const trHal = _mkEl('tr', 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;');
            ['Quando', 'Onde (Origem → Destino)', 'Tipo', 'Ação & Motivo Detalhado'].forEach((c) => trHal.appendChild(_mkEl('th', 'padding:5px 8px;color:#94a3b8;font-weight:600;', c)));
            const theadAl = document.createElement('thead'); theadAl.appendChild(trHal); tblAl.appendChild(theadAl);
            const tbodyAl = document.createElement('tbody'); tblAl.appendChild(tbodyAl);
            secAl.appendChild(tblAl); wrap.appendChild(secAl);

            const syncSel = (selEl, mapa, rotAll, valAt) => {
                const ks = Array.from(mapa.keys()).sort();
                const sig = ks.join('|');
                if (selEl.dataset.sigOps === sig) return;
                selEl.dataset.sigOps = sig;
                while (selEl.firstChild) selEl.removeChild(selEl.firstChild);
                const o0 = _mkEl('option', '', rotAll); o0.value = ''; selEl.appendChild(o0);
                ks.forEach((k) => { const o = _mkEl('option', '', mapa.get(k)); o.value = k; if (k === valAt) o.selected = true; selEl.appendChild(o); });
                if (valAt && !mapa.has(valAt)) { const oc = _mkEl('option', '', valAt); oc.value = valAt; oc.selected = true; selEl.appendChild(oc); }
            };

            const renderTrafego = () => {
                if (desmontado) return;
                const comUi = root && root.JusGovComunicador;
                const modoP = String(filtros.painel || 'ocultar');
                const locR = (comUi && Array.isArray(comUi.ultimasMensagens)) ? comUi.ultimasMensagens : [];
                const locP = (comUi && Array.isArray(comUi.ultimasMonitorInterno)) ? comUi.ultimasMonitorInterno : [];
                const locais = modoP === 'somente' ? locP : (modoP === 'incluir' ? locR.concat(locP) : locR);
                const porUid = new Map();
                /* Detecta qual painel esta aberto para ocultar por padrao todo trafego gerado por ele mesmo */
                const urlPainelAt = (typeof location !== 'undefined' && location.href) ? String(location.href).toLowerCase() : '';
                const nomePainelAt = urlPainelAt.includes('options.html') ? 'Opções'
                    : (urlPainelAt.includes('sidepanel.html') ? 'Painel Lateral'
                        : (urlPainelAt.includes('popup.html') ? 'Popup'
                            : (urlPainelAt.includes('automate-studio.html') ? 'Studio' : '')));
                const ehDoProprioPainel = (m) => Boolean(m && (m.monitorInterno || (nomePainelAt && (m.origemPainelUi || m.onde === nomePainelAt) && String(m.onde || '').startsWith(nomePainelAt))));
                const add = (m) => {
                    if (!m) return;
                    const doPainel = ehDoProprioPainel(m);
                    if (modoP === 'ocultar' && doPainel) return;
                    if (modoP === 'somente' && !doPainel) return;
                    const ch = m.eventoUid || `${m.ts}|${m.owner}|${m.acao}`;
                    if (!porUid.has(ch)) porUid.set(ch, m);
                };
                (Array.isArray(trafegoSw) ? trafegoSw : []).forEach(add);
                locais.forEach(add);
                const brutos = Array.from(porUid.values()).sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
                const origM = new Map(), destM = new Map();
                brutos.forEach((m) => {
                    const oId = String(m.owner || '').trim().toLowerCase();
                    if (oId) origM.set(oId, m.moduloNome ? `${String(m.moduloNome).split(' · ')[0]} (${oId})` : oId);
                    const dIds = Array.isArray(m.destinosIds) && m.destinosIds.length > 0 ? m.destinosIds : [String(m.destinoId || m.destino || '').trim().toLowerCase()];
                    const dPts = String(m.destino || '').split(/,\s*/);
                    dIds.forEach((dId, ix) => { const k = String(dId || '').trim().toLowerCase(); if (k && k !== 'comunicador' && !destM.has(k)) destM.set(k, (dPts[ix] || m.destino || k).trim()); });
                });
                syncSel(selOrig, origM, 'Todas as origens', filtros.origem);
                syncSel(selDest, destM, 'Todos os destinos', filtros.destino);
                const filt = brutos.filter((m) => {
                    if (filtros.origem && String(m.owner || '').toLowerCase() !== filtros.origem) return false;
                    if (filtros.destino) {
                        const dIds = Array.isArray(m.destinosIds) ? m.destinosIds : [String(m.destinoId || '').toLowerCase()];
                        if (!dIds.includes(filtros.destino) && !String(m.destino || '').toLowerCase().includes(filtros.destino)) return false;
                    }
                    if (filtros.prioridade && String(m.prioridade || 'normal').toLowerCase() !== filtros.prioridade) return false;
                    if (filtros.tipo && String(m.tipo || 'info').toLowerCase() !== filtros.tipo) return false;
                    return true;
                });
                const list = filt.slice(0, 50);
                badgeQtd.textContent = `${list.length} de ${brutos.length} mensagem(ns)`;
                const temF = Boolean(filtros.origem || filtros.destino || filtros.prioridade || filtros.tipo || modoP !== 'ocultar');
                btnLimparF.style.opacity = temF ? '1' : '0.45';
                const top3 = list.slice(0, 3).map((x) => `${x.eventoUid}:${x.ts}:${x.destino}`).join(',');
                const sig = `${filtros.origem}|${filtros.destino}|${filtros.prioridade}|${filtros.tipo}|${modoP}|${brutos.length}|${list.length}|${top3 || 'v'}`;
                if (sig === sigUlt) return;
                sigUlt = sig;
                const noTopo = wrapScr.scrollTop <= 4, prevT = wrapScr.scrollTop, prevH = wrapScr.scrollHeight;
                while (tbodyTr.firstChild) tbodyTr.removeChild(tbodyTr.firstChild);
                if (list.length === 0) {
                    const trV = document.createElement('tr');
                    const tdV = _mkEl('td', 'padding:6px 8px;color:#64748b;font-style:italic;', temF ? 'Nenhuma comunicação corresponde aos filtros.' : 'Aguardando tráfego online entre módulos.');
                    tdV.colSpan = 8; trV.appendChild(tdV); tbodyTr.appendChild(trV); return;
                }
                const corTp = { erro: '#f87171', aviso: '#fbbf24', debug: '#c084fc', triade: '#34d399', info: '#93c5fd' };
                const rotPr = { critica: 'P0', alta: 'P1', normal: 'P2', baixa: 'Baixa' };
                /* ROOT-33: Converte códigos internos de ação e canal para rótulos legíveis na interface */
                const formatarCanalUi = (cRaw) => String(cRaw || 'Canal Interno').replace(/Comunicador\s*·\s*IPC\s*Aba/gi, 'Canal de Aba').replace(/Comunicador\s*·\s*IPC/gi, 'Canal Interno').replace(/\bIPC\b/gi, 'Mensagens');
                const formatarAcaoUi = (aRaw) => {
                    const s = String(aRaw || '').trim();
                    if (!s) return '-';
                    if (!/^[A-Z0-9_]{4,}$/.test(s)) return s;
                    return s.toLowerCase().split('_').filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
                };
                list.forEach((m) => {
                    const tr = _mkEl('tr', 'border-bottom:1px solid #1e293b;');
                    const idEv = String(m.eventoUid || '-');
                    tr.title = `ID: ${idEv}`;
                    const hr = m.dataMicro ? String(m.dataMicro).slice(6) : new Date(m.ts || Date.now()).toLocaleTimeString('pt-BR');
                    const origTxt = m.moduloNome ? `${String(m.moduloNome).split(' · ')[0]} (${m.owner})` : String(m.owner || '-');
                    const destTxt = String(m.destino || 'Núcleo');
                    const ondeTxt = String(m.onde || (String(m.moduloNome || '').includes(' · ') ? String(m.moduloNome).split(' · ').slice(1).join(' · ') : '-'));
                    const acaoTxt = formatarAcaoUi(m.acao);
                    const motivoTxt = String(m.motivo || '-');
                    const tp = String(m.tipo || 'info').toLowerCase(), pr = String(m.prioridade || 'normal').toLowerCase();
                    const via = formatarCanalUi(m.canal) + (ehDoProprioPainel(m) ? ` [Painel · ${m.modoPainel === 'passivo' ? 'Passivo' : 'Ativo'}]` : '');
                    [hr, origTxt, destTxt, ondeTxt, acaoTxt, motivoTxt, `${tp.toUpperCase()} · ${rotPr[pr] || pr}`, via].forEach((v, ix) => {
                        const css = ix === 1 ? 'padding:2px 6px;font-weight:600;color:#e2e8f0;white-space:nowrap;'
                            : (ix === 2 ? 'padding:2px 6px;color:#f1f5f9;white-space:nowrap;'
                                : (ix === 3 ? 'padding:2px 6px;color:#fbbf24;white-space:nowrap;'
                                    : (ix === 5 ? 'padding:2px 6px;color:#cbd5e1;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
                                        : (ix === 6 ? `padding:2px 6px;font-weight:700;color:${corTp[tp] || '#93c5fd'};white-space:nowrap;`
                                            : (ix === 7 ? 'padding:2px 6px;color:#7dd3fc;white-space:nowrap;' : 'padding:2px 6px;color:#cbd5e1;white-space:nowrap;')))));
                        const td = _mkEl('td', css, v);
                        if (ix === 5 && motivoTxt && motivoTxt !== '-') td.title = motivoTxt;
                        tr.appendChild(td);
                    });
                    tbodyTr.appendChild(tr);
                });
                wrapScr.scrollTop = noTopo ? 0 : (prevT + Math.max(0, wrapScr.scrollHeight - prevH));
            };

            let sigAlertasUlt = '';
            const renderAlertas = () => {
                if (desmontado) return;
                const todos = dlqAlertas.concat(alertasExtras);
                const sigA = todos.length === 0 ? 'vazio' : todos.slice(0, 50).map((a) => `${a.quando}|${a.onde}|${a.tipo}|${a.msg}`).join('||');
                if (sigA === sigAlertasUlt) return;
                sigAlertasUlt = sigA;
                while (tbodyAl.firstChild) tbodyAl.removeChild(tbodyAl.firstChild);
                if (todos.length === 0) { secAl.style.display = 'none'; return; }
                secAl.style.display = 'flex';
                titAl.textContent = `⚠️ Falhas & Avisos Registrados (${todos.length} · mais recentes no topo)`;
                todos.slice(0, 50).forEach((al) => {
                    const tr = _mkEl('tr', 'border-bottom:1px solid #1e293b;');
                    [al.quando || al.local || 'agora', al.onde || al.modulo || 'Sistema', al.tipo, al.msg].forEach((val, ix) => {
                        const css = ix === 0 ? 'padding:5px 8px;color:#94a3b8;font-family:Consolas,monospace;white-space:nowrap;'
                            : (ix === 1 ? 'padding:5px 8px;font-weight:600;color:#f8fafc;' : (ix === 2 ? `padding:5px 8px;white-space:nowrap;color:${String(val).includes('Erro') ? '#f87171' : '#fbbf24'};` : 'padding:5px 8px;color:#cbd5e1;'));
                        tr.appendChild(_mkEl('td', css, val));
                    });
                    tbodyAl.appendChild(tr);
                });
            };

            const syncDlq = () => {
                const comUi = root && root.JusGovComunicador;
                const cmC = (comUi && typeof comUi.obterMetricas === 'function') ? comUi.obterMetricas() : null;
                const mapD = new Map();
                ((metComSw && Array.isArray(metComSw.dlq)) ? metComSw.dlq : []).concat((cmC && Array.isArray(cmC.dlq)) ? cmC.dlq : []).forEach((d) => {
                    if (!d) return;
                    const k = d.eventoUid || `${d.ts || d.dataMensagemIso}|${d.owner}|${d.acao}|${d.erro}`;
                    if (!mapD.has(k)) mapD.set(k, d);
                });
                dlqAlertas = Array.from(mapD.values()).sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0)).map((d) => ({
                    quando: d.dataMicro || (d.ts ? new Date(d.ts).toLocaleString('pt-BR') : (d.dataMensagemIso || 'agora')),
                    onde: d.local || `${d.moduloNome || d.owner || 'Módulo'} → ${d.destino || 'Destino'}`,
                    tipo: '❌ Erro (Comunicação)',
                    msg: `[${d.acao || 'msg'}] ${d.erro || 'falha'}`
                }));
                renderAlertas();
            };

            return {
                atualizarDados(itensSw, metSw) { if (desmontado) return; if (Array.isArray(itensSw)) trafegoSw = itensSw; if (metSw) metComSw = metSw; },
                renderTrafego() { if (!desmontado) renderTrafego(); },
                syncDlq() { if (!desmontado) syncDlq(); },
                destruir() { desmontado = true; trafegoSw = []; dlqAlertas = []; metComSw = null; sigUlt = ''; return true; }
            };
        }
    }

    return JusGovKernelPainelTrafegoUi;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_painel_trafego_ui';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-painel-trafego-ui.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
