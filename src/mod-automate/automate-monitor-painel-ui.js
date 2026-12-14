/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-monitor-painel-ui.js
- Hash: 7dffb8d877c49ebbb061ad1ae6c058e9
- Sign: 09e27773567b3d12a2cb075277ba748b4d2b37203a7d3bd0c48e2ffd62973bc7
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-monitor-painel-ui.js
 * - Classe Exportada: JusGovAutomateMonitorPainelUi (UMD/IIFE)
 * - Responsabilidade: Renderizador compartilhado (100% DRY) do corpo do Monitor de Automação,
 *   reutilizado igualmente pelo mini-console da página (`automate-barra-pje.js`) e pelo
 *   Painel Lateral nativo (`src/cfg/sidepanel.js`), exibindo exatamente os mesmos 5 blocos:
 *   (1) Resumo compacto da guia-mãe (estado, duração, execuções, paralelas, locks, Seção/Item, Guias Filhas);
 *   (2) Alerta crítico de Quebra de Parser com botão "Corrigir no Studio";
 *   (3) Rotina & Instrução Atual (incluindo ramos paralelos simultâneos);
 *   (4) Subtelas & Rotas de Entrada hierárquicas -> Primários disponíveis -> Internos em execução;
 *   (5) Console Ao Vivo selecionável com botões Copiar, Congelar/Retomar e Limpar.
 * - Referências: ROOT-00 (Prioridade -99 CWS MV3), ROOT-21 (Neutralidade), ROOT-22 (Safe-Delete), ADR-068, ARQ-102.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateMonitorPainelUi = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
const _comEnviarRuntime = (msg, cb) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarRuntime === 'function') return com.enviarRuntime('ui_monitor_painel', msg, cb);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_monitor_painel', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    return (typeof cb === 'function') ? chrome.runtime.sendMessage(env, cb) : chrome.runtime.sendMessage(env);
};
const _comEnviarAba = (tabId, msg, a3, a4) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarAba === 'function') return com.enviarAba('ui_monitor_painel', tabId, msg, a3, a4);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_monitor_painel', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3, a4);
    if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3);
    return chrome.tabs.sendMessage(tabId, env);
};

    function formatarHoraCurta(ts) {
        const dt = new Date(Number(ts) || Date.now());
        return String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0') + ':' + String(dt.getSeconds()).padStart(2, '0');
    }

    function formatarDuracaoSeg(segRaw) {
        const seg = Math.max(0, Math.floor(Number(segRaw) || 0));
        return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
    }

    function copiarTextoSeguro(texto) {
        const s = String(texto || '');
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                return navigator.clipboard.writeText(s).then(() => true).catch(() => false);
            }
        } catch (_) { }
        return Promise.resolve(false);
    }

    class JusGovAutomateMonitorPainelUi {
        static get NULL_OBJECT() { return Object.freeze({ renderizarInspetorVariaveis: () => ({ totalVisiveis: 0, totalGeral: 0, alteradas: 0 }), renderizarCorpoMonitor: () => {} }); }
        static temSelecaoAtivaNoContainer(container) {
            try {
                if (!container || !container.ownerDocument) return false;
                const win = container.ownerDocument.defaultView || (typeof window !== 'undefined' ? window : null);
                if (!win || typeof win.getSelection !== 'function') return false;
                const sel = win.getSelection();
                if (!sel || sel.isCollapsed || !String(sel.toString() || '').trim()) return false;
                return container.contains(sel.anchorNode) || container.contains(sel.focusNode);
            } catch (_) {
                return false;
            }
        }

        /**
         * Renderiza integralmente os 5 blocos do Monitor de Automação no container alvo.
         * @param {HTMLElement} corpo
         * @param {Object} snap - Snapshot serializável produzido por `extrairSnapshotPainelMonitor()`
         * @param {Object} [acoes] - Callbacks opcionais: `{ aoAbrirStudio, aoAlternarCongelar, aoLimparLogs, logPausado }`
         */
        static renderizarCorpoMonitor(corpo, snap, acoes = {}) {
            if (!corpo || !corpo.ownerDocument) return { linhaFilhas: null };
            const doc = corpo.ownerDocument;
            const s = (snap && typeof snap === 'object') ? snap : {};
            const scrollTopAnt = corpo.scrollTop;

            while (corpo.firstChild) corpo.removeChild(corpo.firstChild);

            const ctxId = String(s.contextoId || 'padrao');
            const ctxNome = String(s.contextoNome || 'Contexto');
            const estaAtivoPainel = Boolean(s.executando);
            const estaPausadoPainel = Boolean(s.pausado);
            const sempreAtivo = Boolean(s.sempreAtivo);
            const dur = s.inicioTs ? formatarDuracaoSeg((Date.now() - Number(s.inicioTs)) / 1000) : (s.duracao || '00:00');
            const ciclos = Number(s.ciclos || 0);
            const paralelasQtd = Number(s.paralelasQtd || 0);
            const semQtd = Number(s.semQtd || 0);
            const secaoAtual = String(s.secaoAtual || '-').replace(/^-$/, '') || '-';
            const itemAtual = String(s.itemAtual || '-').replace(/^-$/, '') || '-';
            const modoMonitor = String(s.modo || 'Silente');
            const ativasTodas = Array.isArray(s.ativasTodas) ? s.ativasTodas : [];
            const errosParser = Array.isArray(s.errosParser) ? s.errosParser : [];
            const subtelasOrd = Array.isArray(s.subtelasOrd) ? s.subtelasOrd : [];
            const internosRodando = Array.isArray(s.internosRodando) ? s.internosRodando : [];
            const execAtual = (s.execAtual && typeof s.execAtual === 'object')
                ? s.execAtual
                : { pilha: [], paralelas: [], trilhaTexto: [], onde: '' };
            const logs = Array.isArray(s.logs) ? s.logs : [];
            const logPausado = Boolean(acoes.logPausado);
            const densidade = String(acoes.densidade || (doc.documentElement && doc.documentElement.getAttribute('data-densidade')) || 'compacto').toLowerCase();
            const ehUltra = densidade.startsWith('ultra');
            const ehColado = densidade.endsWith('_colado');
            const padBloco = ehColado ? '1px 2px' : (ehUltra ? '3px 5px' : '5px 7px');
            const gapBloco = ehColado ? '1px' : (ehUltra ? '1px' : '2px');
            const radBloco = ehColado ? '2px' : '4px';
            const fsBase = ehUltra ? '9.5px' : '10.5px';
            const fsTit = ehUltra ? '9px' : '9.5px';
            const indentSubPx = ehColado ? 8 : (ehUltra ? 10 : 14);

            /* 1) Resumo compacto da Tab Mãe */
            const blocoHier = doc.createElement('div');
            blocoHier.style.cssText = `background:#1e293b;border:1px solid #334155;border-radius:${radBloco};padding:${padBloco};display:flex;flex-direction:column;gap:${gapBloco};font-size:${fsBase};`;
            const addL = (txt, cor) => {
                const d = doc.createElement('div');
                d.style.cssText = `color:${cor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                d.title = txt;
                d.textContent = txt;
                blocoHier.appendChild(d);
                return d;
            };
            const tagEstado = estaAtivoPainel ? (estaPausadoPainel ? 'PAUSADO' : (sempreAtivo ? 'SEMPRE ATIVO' : 'RODANDO')) : 'PARADO';
            addL(`🏛️ ${ctxNome} [${tagEstado}] · ⏱ ${dur} · 📊 ${ciclos} exec. · ⚡ ${paralelasQtd} par. · 🚦 ${semQtd} lock`, '#f8fafc');
            addL(`🎯 Seção: ${secaoAtual}  |  📄 Item: ${itemAtual}`, '#fde68a');
            const linhaFilhas = addL(s.guiasFilhasTexto || '↳ 🗂️ Guias Filhas: 0 abertas', s.guiasFilhasCor || '#94a3b8');
            corpo.appendChild(blocoHier);

            /* 2) Aviso crítico de Quebra de Parser (com atalho direto para o Studio) */
            if (errosParser.length > 0) {
                const bxPE = doc.createElement('div');
                bxPE.style.cssText = 'background:#450a0a;border:1px solid #ef4444;border-radius:5px;padding:5px 7px;display:flex;flex-direction:column;gap:3px;';
                const topPE = doc.createElement('div');
                topPE.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;color:#fecaca;font-weight:700;font-size:10px;';
                topPE.textContent = `⛔ QUEBRA DE PARSER DETECTADA (${errosParser.length})`;
                const btnAbrirStPE = doc.createElement('button');
                btnAbrirStPE.type = 'button';
                btnAbrirStPE.textContent = '🛠 Corrigir no Studio';
                btnAbrirStPE.style.cssText = 'background:#b91c1c;color:#ffffff;border:1px solid #f87171;border-radius:4px;padding:1px 6px;font-size:9.5px;font-weight:700;cursor:pointer;';
                btnAbrirStPE.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    if (typeof acoes.aoAbrirStudio === 'function') {
                        acoes.aoAbrirStudio(ctxId);
                    } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_STUDIO', contextoId: ctxId }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                });
                topPE.appendChild(btnAbrirStPE);
                bxPE.appendChild(topPE);
                errosParser.slice(-4).forEach((ep) => {
                    const lnPE = doc.createElement('div');
                    lnPE.style.cssText = 'color:#fca5a5;font-family:Consolas,monospace;font-size:9.5px;white-space:normal;word-break:break-word;';
                    lnPE.textContent = `• [${ep.codigo || 'PARSER'}] ${ep.alvoNome || ep.alvoId || ep.arquivo || ''}${ep.linha ? (' L' + ep.linha) : ''}: ${ep.mensagem || ''}`;
                    bxPE.appendChild(lnPE);
                });
                corpo.appendChild(bxPE);
            }

            /* 3) Rotina(s) e Instrução(ões) em Execução Agora (incluindo ramos paralelos simultâneos) */
            const bxExecAgora = doc.createElement('div');
            bxExecAgora.style.cssText = `background:#0f172a;border:1px solid #0d9488;border-radius:${radBloco};padding:${padBloco};display:flex;flex-direction:column;gap:${gapBloco};`;
            const titExec = doc.createElement('div');
            titExec.style.cssText = `color:#2dd4bf;font-size:${fsTit};font-weight:700;display:flex;justify-content:space-between;`;
            titExec.textContent = `⚡ ROTINA & INSTRUÇÃO ATUAL (${ativasTodas.length > 0 ? ativasTodas.length + ' ativa(s)' : (estaAtivoPainel ? 'escutando eventos' : 'inativo')})`;
            bxExecAgora.appendChild(titExec);
            if (ativasTodas.length > 0) {
                ativasTodas.forEach((atv) => {
                    const lnAtv = doc.createElement('div');
                    lnAtv.style.cssText = `color:${atv.ehParalelo ? '#c4b5fd' : '#ecfeff'};font-family:Consolas,monospace;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                    const pRamo = atv.ramoRotulo ? `${atv.ramoRotulo} · ` : '';
                    const pEtapa = atv.caminhoPasso ? ` [${atv.caminhoPasso}]` : '';
                    const pInst = atv.instrucaoAtual ? ` -> ${atv.instrucaoAtual}` : '';
                    const txtCompleto = `${atv.ehParalelo ? '⇉ ' : '▶ '}${pRamo}${atv.rotinaNome || atv.rotinaId}${pEtapa}${pInst}`;
                    lnAtv.title = txtCompleto;
                    lnAtv.textContent = txtCompleto;
                    bxExecAgora.appendChild(lnAtv);
                });
            } else {
                const lnEsc = doc.createElement('div');
                lnEsc.style.cssText = `color:${estaAtivoPainel ? '#6ee7b7' : '#64748b'};font-size:9.5px;`;
                lnEsc.textContent = estaAtivoPainel
                    ? `🟢 Modo ${modoMonitor}${sempreAtivo ? ' (Sempre Ativo)' : ''} - aguardando evento ou interação na página...`
                    : '⏹ Automação parada.';
                bxExecAgora.appendChild(lnEsc);
            }
            corpo.appendChild(bxExecAgora);

            /* 4) Subtelas & Rotas de Entrada identificadas -> Primários disponíveis -> Internos em execução */
            const bxSub = doc.createElement('div');
            bxSub.style.cssText = `background:#0f172a;border:1px solid #1e293b;border-radius:${radBloco};padding:${padBloco};display:flex;flex-direction:column;gap:${ehColado ? '1px' : (ehUltra ? '1.5px' : '3px')};font-size:${ehUltra ? '9.5px' : '10px'};`;
            const titSub = doc.createElement('div');
            titSub.style.cssText = 'color:#38bdf8;font-size:9.5px;font-weight:700;letter-spacing:0.2px;display:flex;justify-content:space-between;align-items:center;';
            titSub.textContent = `🌐 SUBTELAS & ROTAS DE ENTRADA (${subtelasOrd.length} identificada${subtelasOrd.length === 1 ? '' : 's'})`;
            bxSub.appendChild(titSub);

            let internosExibidos = false;
            subtelasOrd.forEach((stItem) => {
                const nivel = Number(stItem.nivel || 0);
                const tipoTag = stItem.tipoTag || 'janela';
                const cardSt = doc.createElement('div');
                cardSt.style.cssText = `margin-left:${nivel * indentSubPx}px;border-left:2px solid ${nivel > 0 ? '#38bdf8' : '#0ea5e9'};padding-left:5px;display:flex;flex-direction:column;gap:1px;`;

                const lnSt = doc.createElement('div');
                lnSt.style.cssText = 'color:#e2e8f0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                lnSt.title = `${stItem.nome || stItem.id} (${tipoTag})${stItem.rotasStr ? '\nRotas: ' + stItem.rotasStr : ''}`;
                lnSt.textContent = `${nivel > 0 ? '↳ ' : '📌 '}${stItem.nome || stItem.id} [${tipoTag}]`;
                cardSt.appendChild(lnSt);

                const prims = Array.isArray(stItem.primarias) ? stItem.primarias : [];
                if (prims.length === 0) {
                    const lnVz = doc.createElement('div');
                    lnVz.style.cssText = 'color:#64748b;padding-left:10px;font-style:italic;';
                    lnVz.textContent = '↳ Nenhum fluxo primário nesta subtela';
                    cardSt.appendChild(lnVz);
                } else {
                    prims.forEach((cmd) => {
                        const rodandoEsta = Boolean(cmd.rodando);
                        const lnPrim = doc.createElement('div');
                        lnPrim.style.cssText = rodandoEsta
                            ? 'color:#2dd4bf;font-weight:700;padding-left:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(20,184,166,0.12);border-radius:3px;padding-right:4px;'
                            : 'color:#cbd5e1;padding-left:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                        const gat = cmd.gatilho ? ` [${cmd.gatilho}]` : '';
                        const etapa0 = cmd.etapa ? ` (${cmd.etapa})` : '';
                        lnPrim.title = `${cmd.nome || cmd.id}${gat}`;
                        lnPrim.textContent = `${rodandoEsta ? '● ⚡' : '↳ ⚡'} ${cmd.nome || cmd.id}${gat}${etapa0}`;
                        cardSt.appendChild(lnPrim);

                        if (rodandoEsta && internosRodando.length > 0) {
                            internosExibidos = true;
                            internosRodando.forEach((intItem, idxI) => {
                                const lnInt = doc.createElement('div');
                                lnInt.style.cssText = `color:#fbbf24;padding-left:${20 + idxI * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                                lnInt.textContent = `↳ 🔧 ${intItem.rotulo}${intItem.etapa ? ' [' + intItem.etapa + ']' : ''}`;
                                cardSt.appendChild(lnInt);
                            });
                        }
                    });
                }
                bxSub.appendChild(cardSt);
            });

            const pilhaEx = Array.isArray(execAtual.pilha) ? execAtual.pilha : [];
            const trilhaEx = Array.isArray(execAtual.trilhaTexto) ? execAtual.trilhaTexto : [];
            const parEx = Array.isArray(execAtual.paralelas) ? execAtual.paralelas : [];
            if (!internosExibidos && (pilhaEx.length > 0 || trilhaEx.length > 0 || parEx.length > 0)) {
                const bxAtv = doc.createElement('div');
                bxAtv.style.cssText = 'border-left:2px solid #f59e0b;padding-left:5px;margin-top:2px;display:flex;flex-direction:column;gap:1px;';
                const titAtv = doc.createElement('div');
                titAtv.style.cssText = 'color:#fbbf24;font-weight:700;';
                titAtv.textContent = '⚙ Em execução agora:';
                bxAtv.appendChild(titAtv);
                if (pilhaEx.length > 0) {
                    pilhaEx.forEach((fr, idxF) => {
                        const ln = doc.createElement('div');
                        ln.style.cssText = `color:#fde68a;padding-left:${8 + idxF * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                        ln.textContent = `↳ 🔧 ${fr.rotulo || fr.id}${fr.caminhoPasso ? ' [' + fr.caminhoPasso + ']' : ''}`;
                        bxAtv.appendChild(ln);
                    });
                } else if (trilhaEx.length > 0) {
                    trilhaEx.forEach((segTxt, idxS) => {
                        const ln = doc.createElement('div');
                        ln.style.cssText = `color:#fde68a;padding-left:${8 + idxS * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                        ln.textContent = `↳ 🔧 ${segTxt}`;
                        bxAtv.appendChild(ln);
                    });
                }
                parEx.forEach((par) => {
                    const ln = doc.createElement('div');
                    ln.style.cssText = 'color:#a78bfa;padding-left:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                    ln.textContent = `↳ ⚡ [paralelo] ${par.nome}`;
                    bxAtv.appendChild(ln);
                });
                bxSub.appendChild(bxAtv);
            }
            corpo.appendChild(bxSub);

            /* 5) Console Ao Vivo selecionável, sem ruído técnico SET_STATUS e com controles Copiar / Congelar / Limpar */
            const bxLog = doc.createElement('div');
            bxLog.className = 'jusgov-monitor-log-box';
            bxLog.style.cssText = `background:#020617;border:1px solid #1e293b;border-radius:${radBloco};padding:${padBloco};display:flex;flex-direction:column;gap:${gapBloco};flex:1 1 auto;user-select:text !important;-webkit-user-select:text !important;cursor:text;`;
            bxLog.addEventListener('mousedown', (ev) => { ev.stopPropagation(); });

            const filtroLogsRaw = String(acoes.filtroLogs || '').trim().toLowerCase();
            const logsVisiveis = filtroLogsRaw
                ? logs.filter((lg) => {
                    const txtL = `${lg.subfluxo || ''} ${lg.mensagem || ''}`.toLowerCase();
                    const toks = filtroLogsRaw.split(/[\s,;|]+/).filter(Boolean);
                    const pos = toks.filter((t) => !t.startsWith('-') || t.length === 1);
                    const neg = toks.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
                    if (neg.some((n) => txtL.includes(n))) return false;
                    return pos.length === 0 || pos.some((p) => txtL.includes(p));
                })
                : logs;

            const cabLog = doc.createElement('div');
            cabLog.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:4px;margin-bottom:${ehColado ? '1px' : '2px'};user-select:none !important;`;
            const titLog = doc.createElement('span');
            titLog.style.cssText = 'color:#94a3b8;font-size:9.5px;font-weight:700;font-family:"Bahnschrift Condensed","Arial Narrow","Roboto Condensed",sans-serif;font-stretch:condensed;';
            titLog.textContent = '📜 CONSOLE (' + (logsVisiveis.length !== logs.length ? `${logsVisiveis.length}/${logs.length}` : logs.length) + ')' + (logPausado ? ' · ⏸' : '');

            const acoesLog = doc.createElement('div');
            acoesLog.style.cssText = 'display:inline-flex;align-items:center;gap:4px;';
            const mkBtnLog = (txt, cor, tip, fn) => {
                const b = doc.createElement('button');
                b.type = 'button';
                b.textContent = txt;
                b.title = tip;
                b.style.cssText = `border:1px solid #334155;background:#0f172a;color:${cor};border-radius:3px;padding:1px 5px;font-size:9px;font-weight:700;cursor:pointer;line-height:1.2;`;
                b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(b); });
                return b;
            };
            acoesLog.appendChild(mkBtnLog(ehUltra ? '📋' : '📋 Copiar', '#7dd3fc', 'Copiar todas as linhas exibidas no console', async (btnC) => {
                const textoCopia = logs.map((lg) => `[${formatarHoraCurta(lg.timestamp)}] ${lg.subfluxo ? lg.subfluxo + ': ' : ''}${lg.mensagem || ''}`).join('\n');
                const ok = await copiarTextoSeguro(textoCopia);
                if (ok) { btnC.textContent = ehUltra ? '✓' : '✓ Copiado'; setTimeout(() => { btnC.textContent = ehUltra ? '📋' : '📋 Copiar'; }, 1200); }
            }));
            if (typeof acoes.aoAlternarCongelar === 'function') {
                acoesLog.appendChild(mkBtnLog(ehUltra ? (logPausado ? '▶' : '⏸') : (logPausado ? '▶ Retomar' : '⏸ Congelar'), logPausado ? '#4ade80' : '#fde68a', 'Congelar atualização do console para selecionar ou ler com calma', () => {
                    acoes.aoAlternarCongelar();
                }));
            }
            if (typeof acoes.aoLimparLogs === 'function') {
                acoesLog.appendChild(mkBtnLog('🧹', '#f87171', 'Limpar histórico exibido no console', () => {
                    acoes.aoLimparLogs();
                }));
            }
            cabLog.append(titLog, acoesLog);
            bxLog.appendChild(cabLog);

            if (logsVisiveis.length === 0) {
                const vz = doc.createElement('div');
                vz.style.cssText = 'color:#64748b;font-size:9.5px;font-family:"Bahnschrift Condensed","Arial Narrow","Roboto Condensed",sans-serif;';
                vz.textContent = logs.length === 0 ? 'Aguardando eventos da automação...' : 'Nenhum evento corresponde ao filtro.';
                bxLog.appendChild(vz);
            } else {
                logsVisiveis.forEach((lg) => {
                    const hh = formatarHoraCurta(lg.timestamp);
                    const msgStr = String(lg.mensagem || '');
                    const corLn = /erro|falha|bloquead/i.test(msgStr) ? '#fca5a5' : (/✓|conclu[ií]do/i.test(msgStr) ? '#86efac' : (/▶|iniciando/i.test(msgStr) ? '#7dd3fc' : '#cbd5e1'));
                    const ln = doc.createElement('div');
                    ln.style.cssText = `color:${corLn};font-size:${ehUltra ? '9.5px' : '10px'};line-height:${ehColado ? (ehUltra ? '1.12' : '1.18') : (ehUltra ? '1.18' : '1.28')};word-break:break-word;padding:${ehColado ? '0 1px' : (ehUltra ? '0.5px 2px' : '1px 3px')};border-radius:3px;font-family:"Bahnschrift Condensed","Arial Narrow","Roboto Condensed",Consolas,sans-serif;font-stretch:condensed;user-select:text !important;-webkit-user-select:text !important;cursor:text;`;
                    ln.textContent = `[${hh}] ${lg.subfluxo ? lg.subfluxo + ': ' : ''}${msgStr}`;
                    bxLog.appendChild(ln);
                });
            }
            corpo.appendChild(bxLog);
            corpo.scrollTop = scrollTopAnt;
            return { linhaFilhas };
        }

        /**
         * ADR-072 / UX-65: Renderiza o Inspetor de Variáveis Agrupado (Locais / Contexto / Globais)
         * com filtro múltiplo (termos separados por espaço, vírgula ou | + exclusão -termo),
         * ocultação automática de grupos vazios, destaque de alterações (Δ) e cópia em 1 clique.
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

            /* Parse de filtro múltiplo: positivos = OR, negativos (-termo) = AND NOT */
            const tokensRaw = filtroBruto ? filtroBruto.split(/[\s,;|]+/).map((x) => x.trim().toLowerCase()).filter(Boolean) : [];
            const termosPos = tokensRaw.filter((t) => !t.startsWith('-') || t.length === 1);
            const termosNeg = tokensRaw.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));

            const ehVazio = (v) => v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0);
            const formatarValorCurto = (v) => {
                if (v === null) return { texto: 'null', tipo: 'null', completo: 'null' };
                if (v === undefined) return { texto: 'undefined', tipo: 'null', completo: 'undefined' };
                if (typeof v === 'boolean') return { texto: v ? 'true' : 'false', tipo: 'bool', completo: String(v) };
                if (typeof v === 'number') return { texto: String(v), tipo: 'num', completo: String(v) };
                if (typeof v === 'string') {
                    if (!v) return { texto: '∅', tipo: 'empty', completo: '' };
                    const curto = v.length > 90 ? v.slice(0, 87) + '…' : v;
                    return { texto: curto, tipo: 'str', completo: v };
                }
                let sObj = '';
                try { sObj = JSON.stringify(v); } catch (_) { sObj = String(v); }
                const prefArr = Array.isArray(v) ? `[${v.length} it.] ` : '';
                const corpoPrev = prefArr + sObj;
                const curtoO = corpoPrev.length > 90 ? corpoPrev.slice(0, 87) + '…' : corpoPrev;
                return { texto: curtoO, tipo: 'obj', completo: sObj };
            };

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

            const criarLinhaVariavel = (it, grp, mostrarTagEscopo = false) => {
                const row = doc.createElement('div');
                row.className = 'sp-var-row' + (mostrarTagEscopo ? ' sp-var-row-flat' : '') + (it.diff ? ' is-changed' : '');
                const histTip = it.hist && it.hist.alteradoEmFmt
                    ? `\nÚltima mudança: ${it.hist.alteradoEmFmt} (${it.hist.qtdMudancas || 1}x)${it.hist.valorAnterior !== undefined ? ' · Antes: ' + String(it.hist.valorAnterior).slice(0, 60) : ''}`
                    : '';
                const sigGrp = grp.id === 'objetos' ? '@_' : (grp.id === 'globais' ? '$$_' : (grp.id === 'constantes' ? '&_' : '$_'));
                row.title = `[${grp.titulo}] ${sigGrp}${it.nome} = ${it.fmt.completo}${histTip}\nClique para copiar valor · Botão direito: mais ações`;
                if (mostrarTagEscopo) {
                    const tagEsc = doc.createElement('span');
                    tagEsc.className = 'sp-var-scope-tag';
                    tagEsc.textContent = grp.icone;
                    tagEsc.title = grp.titulo;
                    row.appendChild(tagEsc);
                }
                const spNm = doc.createElement('span');
                spNm.className = 'sp-var-name';
                spNm.textContent = (it.diff ? 'Δ ' : '') + sigGrp + it.nome;
                const spVal = doc.createElement('span');
                spVal.className = 'sp-var-val is-' + it.fmt.tipo;
                spVal.textContent = it.fmt.texto;
                row.append(spNm, spVal);
                row.addEventListener('click', () => {
                    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(it.fmt.completo); } catch (_) { }
                    row.classList.add('is-copied');
                    setTimeout(() => row.classList.remove('is-copied'), 450);
                });
                if (opcoes && typeof opcoes.aoContextoVariavel === 'function') {
                    row.addEventListener('contextmenu', (ev) => opcoes.aoContextoVariavel(ev, it, grp));
                }
                return row;
            };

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
                    todosPlanos.forEach((it) => listaEl.appendChild(criarLinhaVariavel(it, it.grp, true)));
                }
                listaEl.scrollTop = scrollAnt;
                return { totalVisiveis, totalGeral, alteradas: totalAlteradas };
            }

            gruposDef.forEach((grp) => {
                const chavesAll = Object.keys(grp.mapa).filter((k) => k && !k.startsWith('__')).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
                /* Regra: só exibe o grupo quando houver ao menos 1 variável naquele escopo! */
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

                /* Se há filtro ativo e o grupo não teve nenhum casamento, oculta o grupo para não poluir */
                if ((termosPos.length > 0 || termosNeg.length > 0 || ocultarVazias || apenasAlteradas) && itensFiltrados.length === 0) {
                    return;
                }

                if (ordemSort === 'za') {
                    itensFiltrados.sort((a, b) => b.nome.localeCompare(a.nome, 'pt-BR', { sensitivity: 'base' }));
                } else if (ordemSort === 'diff') {
                    itensFiltrados.sort((a, b) => ((b.diff ? 1 : 0) - (a.diff ? 1 : 0)) || ((b.hist ? b.hist.seqMudanca || 0 : 0) - (a.hist ? a.hist.seqMudanca || 0 : 0)) || a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
                } else if (ordemSort === 'recent') {
                    itensFiltrados.sort((a, b) => {
                        const ta = a.hist ? (Number(a.hist.alteradoEm || 0) * 10000 + Number(a.hist.seqMudanca || 0)) : 0;
                        const tb = b.hist ? (Number(b.hist.alteradoEm || 0) * 10000 + Number(b.hist.seqMudanca || 0)) : 0;
                        if (tb !== ta) return tb - ta;
                        return ((b.diff ? 1 : 0) - (a.diff ? 1 : 0)) || a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
                    });
                }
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

                        const colNm = doc.createElement('span');
                        colNm.className = 'sp-var-name';
                        const prefConst = grp.id === 'constantes' ? '💎 ' : '';
                        const tagTempo = (ordemSort === 'recent' && it.hist && it.hist.alteradoEmFmt) ? ` [${it.hist.alteradoEmFmt.slice(0, 8)}]` : '';
                        colNm.textContent = (it.diff ? 'Δ ' : prefConst) + '$' + it.nome + tagTempo;
                        const partesTip = [`$${it.nome} (${grp.titulo}${grp.id === 'constantes' ? ' · imutável' : ''})`];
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
                            copiarTextoSeguro('$' + it.nome);
                        });

                        const colVal = doc.createElement('span');
                        colVal.className = `sp-var-val sp-vt-${it.fmt.tipo}`;
                        colVal.textContent = it.fmt.texto;
                        colVal.title = (it.fmt.completo ? it.fmt.completo + '\n' : '(vazio)\n') + 'Clique para copiar valor';
                        colVal.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            copiarTextoSeguro(it.fmt.completo);
                            colVal.classList.add('sp-var-copied');
                            setTimeout(() => colVal.classList.remove('sp-var-copied'), 550);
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
                vz.textContent = totalGeral === 0
                    ? 'Nenhuma variável neste escopo.'
                    : 'Nenhuma variável corresponde aos filtros ativos.';
                listaEl.appendChild(vz);
            }

            listaEl.scrollTop = scrollAnt;
            return { totalVisiveis, totalGeral, alteradas: totalAlteradas };
        }
    }

    return JusGovAutomateMonitorPainelUi;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_monitor_painel_ui";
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
            origem: "src/mod-automate/automate-monitor-painel-ui.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
