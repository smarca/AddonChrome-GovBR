/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-monitor-painel-ui.js
- Hash: 71a89ac0e949ff1c3e8ad5a3cb2a640f
- Sign: b8ec0e498d99d1973506f2625311c13809de107d9ab5fa7b67779f20e7464496
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-monitor-painel-ui.js
 * - Classe Exportada: JusGovAutomateMonitorPainelUi (UMD/IIFE)
 * - Responsabilidade: Renderizador compartilhado (100% DRY) do corpo do Monitor de Automação,
 *   reutilizado igualmente pelo mini-console da página (`automate-barra-status.js`) e pelo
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
        root.JusGovKernelMonitorPainelUi = root.JusGovAutomateMonitorPainelUi = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const _comEnviarRuntime = (payload, cb) => {
        const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicador) || null;
        if (com && typeof com.enviarRuntimeSegura === 'function') return com.enviarRuntimeSegura('monitor', payload, cb);
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            return chrome.runtime.sendMessage(payload, (r) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (typeof cb === 'function') cb(r); });
        }
        if (typeof cb === 'function') cb(null);
    };
    const NULL_MONITOR_PAINEL = Object.freeze({
        temSelecaoAtivaNoContainer: () => false,
        renderizarCorpoMonitor: () => ({ linhaFilhas: null }),
        renderizarInspetorVariaveis: () => ({ totalVisiveis: 0, totalGeral: 0, alteradas: 0 }),
        destruir: () => true
    });

    /* Rotina auxiliar: formatar hora curta */
    function formatarHoraCurta(ts) {
        const dt = new Date(Number(ts) || Date.now());
        return String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0') + ':' + String(dt.getSeconds()).padStart(2, '0');
    }

    /* Rotina auxiliar: formatar duracao seg */
    function formatarDuracaoSeg(segRaw) {
        const seg = Math.max(0, Math.floor(Number(segRaw) || 0));
        return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
    }

    /* Rotina auxiliar: copiar texto seguro */
    function copiarTextoSeguro(texto) {
        const s = String(texto || '');
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                return navigator.clipboard.writeText(s).then(() => true).catch(() => false);
            }
        } catch (_) { }
        return Promise.resolve(false);
    }

    /* Classe JusGovAutomateMonitorPainelUi: encapsula a logica e o estado de jus gov automate monitor painel ui */
    class JusGovAutomateMonitorPainelUi {
        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() { return Object.freeze({ temSelecaoAtivaNoContainer: () => false, renderizarInspetorVariaveis: () => ({ totalVisiveis: 0, totalGeral: 0, alteradas: 0 }), renderizarCorpoMonitor: () => {}, destruir: () => true }); }
        /* Verifica condicao ou integridade: tem selecao ativa no container */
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
                btnAbrirStPE.textContent = String((acoes && acoes.rotuloAbrirEditor) || '🛠 Abrir Editor');
                btnAbrirStPE.style.cssText = 'background:#b91c1c;color:#ffffff;border:1px solid #f87171;border-radius:4px;padding:1px 6px;font-size:9.5px;font-weight:700;cursor:pointer;';
                btnAbrirStPE.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const fnAbrir = (acoes && (acoes.aoAbrirEditor || acoes.aoAbrirStudio));
                    if (typeof fnAbrir === 'function') {
                        fnAbrir(ctxId);
                    } else if (acoes && acoes.acaoAbrirEditor && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({ acao: acoes.acaoAbrirEditor, contextoId: ctxId }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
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

            /* 4) Subtelas & Rotas de Entrada colapsavel (UX-105) */
            const bxSub = doc.createElement('details');
            const estadoInicialSub = acoes.subtelasAberto !== false;
            bxSub.open = estadoInicialSub;
            bxSub.style.cssText = `background:#0f172a;border:1px solid #1e293b;border-radius:${radBloco};padding:${padBloco};display:flex;flex-direction:column;gap:${ehColado ? '1px' : (ehUltra ? '1.5px' : '3px')};font-size:${ehUltra ? '9.5px' : '10px'};`;
            const titSub = doc.createElement('summary');
            titSub.style.cssText = 'color:#38bdf8;font-size:9.5px;font-weight:700;letter-spacing:0.2px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;list-style:none;';
            titSub.textContent = `🌐 SUBTELAS & ROTAS DE ENTRADA (${subtelasOrd.length} identificada${subtelasOrd.length === 1 ? '' : 's'})`;
            /* MON-11: Ignora o evento toggle sintetico disparado na montagem inicial do <details open> */
            if (typeof acoes.aoAlternarSubtelas === 'function') {
                let ultimoEstadoSub = estadoInicialSub;
                bxSub.addEventListener('toggle', () => {
                    if (bxSub.open === ultimoEstadoSub) return;
                    ultimoEstadoSub = bxSub.open;
                    acoes.aoAlternarSubtelas(bxSub.open);
                });
            }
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

            /* UX-105: Omite do Console entradas redundantes que apenas repetem a linha/passo atual ja exibida no codigo */
            const logsSemRuidoCodigo = logs.filter((lg) => {
                if (!lg) return false;
                const sf = String(lg.subfluxo || '').toLowerCase();
                const ms = String(lg.mensagem || '').trim();
                if (/^(?:set_status|debug_step|executing_node|passo_atual)$/i.test(sf)) return false;
                if (/^(?:▶\s*L\d+|L\d+\s*[:·]|Executando linha\s+\d+)/i.test(ms)) return false;
                return true;
            });
            const filtroLogsRaw = String(acoes.filtroLogs || '').trim().toLowerCase();
            const logsVisiveis = filtroLogsRaw
                ? logsSemRuidoCodigo.filter((lg) => {
                    const txtL = `${lg.subfluxo || ''} ${lg.mensagem || ''}`.toLowerCase();
                    const toks = filtroLogsRaw.split(/[\s,;|]+/).filter(Boolean);
                    const pos = toks.filter((t) => !t.startsWith('-') || t.length === 1);
                    const neg = toks.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
                    if (neg.some((n) => txtL.includes(n))) return false;
                    return pos.length === 0 || pos.some((p) => txtL.includes(p));
                })
                : logsSemRuidoCodigo;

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
                const textoCopia = logsVisiveis.slice(-50).map((lg) => `[${formatarHoraCurta(lg.timestamp)}] ${lg.subfluxo ? lg.subfluxo + ': ' : ''}${lg.mensagem || ''}`).join('\n');
                const ok = await copiarTextoSeguro(textoCopia);
                if (ok) { btnC.textContent = ehUltra ? '✓' : '✓ Copiado'; setTimeout(() => { if (btnC.isConnected) btnC.textContent = ehUltra ? '📋' : '📋 Copiar'; }, 1200); }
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
                /* FEAT-157: Ultimas 50 linhas selecionaveis + cor da data por severidade (branco=normal, vermelho=erro, amarelo=aviso) */
                logsVisiveis.slice(-50).forEach((lg) => {
                    const hh = formatarHoraCurta(lg.timestamp);
                    const msgStr = String(lg.mensagem || '');
                    const subStr = String(lg.subfluxo || '');
                    const sevNorm = String(lg.severidade || '').toLowerCase();
                    const ehErro = sevNorm === 'erro' || /erro|falha|bloquead|quebra|abort|⛔|❌/i.test(subStr + ' ' + msgStr);
                    const ehAviso = !ehErro && (sevNorm === 'aviso' || /aviso|alerta|suspens|retry|tentativa|adiad|⚠/i.test(subStr + ' ' + msgStr));
                    const corData = ehErro ? '#ef4444' : (ehAviso ? '#facc15' : '#f8fafc');
                    const corLn = ehErro ? '#fca5a5' : (ehAviso ? '#fde68a' : (/✓|conclu[ií]do/i.test(msgStr) ? '#86efac' : (/▶|iniciando|↳/i.test(msgStr) ? '#7dd3fc' : '#cbd5e1')));
                    const ln = doc.createElement('div');
                    ln.dataset.severidade = ehErro ? 'erro' : (ehAviso ? 'aviso' : 'normal');
                    ln.style.cssText = `color:${corLn};font-size:${ehUltra ? '9.5px' : '10px'};line-height:${ehColado ? (ehUltra ? '1.12' : '1.18') : (ehUltra ? '1.18' : '1.28')};word-break:break-word;padding:${ehColado ? '0 1px' : (ehUltra ? '0.5px 2px' : '1px 3px')};border-radius:3px;font-family:"Bahnschrift Condensed","Arial Narrow","Roboto Condensed",Consolas,sans-serif;font-stretch:condensed;user-select:text !important;-webkit-user-select:text !important;cursor:text;`;
                    const spData = doc.createElement('span');
                    spData.className = 'jg-log-ts';
                    spData.style.cssText = `color:${corData};font-weight:700;margin-right:4px;user-select:text !important;-webkit-user-select:text !important;`;
                    spData.textContent = `[${hh}]`;
                    const spCorpo = doc.createElement('span');
                    spCorpo.style.cssText = 'user-select:text !important;-webkit-user-select:text !important;';
                    spCorpo.textContent = `${subStr ? subStr + ': ' : ''}${msgStr}`;
                    ln.append(spData, spCorpo);
                    bxLog.appendChild(ln);
                });
            }
            if (acoes.consoleHost && acoes.consoleHost.nodeType === 1) {
                const cHost = acoes.consoleHost;
                /* UI-02 / UI-04: Preserva selecao de texto ativa no console e respeita congelamento sem pausar subtelas/status do Monitor */
                const selAtivaNoConsole = JusGovAutomateMonitorPainelUi.temSelecaoAtivaNoContainer(cHost);
                const pularRenderConsole = Boolean(
                    selAtivaNoConsole || (logPausado && !acoes.forcarRenderConsole && cHost.querySelector('.jusgov-monitor-log-box'))
                );
                if (!pularRenderConsole) {
                    const prevScrollC = cHost.scrollTop;
                    const seguirFim = (typeof acoes.consoleAncoradoNoFim === 'boolean')
                        ? acoes.consoleAncoradoNoFim
                        : ((cHost.scrollHeight - cHost.scrollTop - cHost.clientHeight) <= 18);
                    while (cHost.firstChild) cHost.removeChild(cHost.firstChild);
                    cHost.appendChild(bxLog);
                    if (acoes.consoleQtdEl) acoes.consoleQtdEl.textContent = String(logsVisiveis.length);
                    if (seguirFim) cHost.scrollTop = cHost.scrollHeight;
                    else cHost.scrollTop = prevScrollC;
                }
            } else {
                corpo.appendChild(bxLog);
            }
            corpo.scrollTop = scrollTopAnt;
            return { linhaFilhas };
        }

        /* ENG-01: Contrato NULL_OBJECT do painel de monitoramento */
        static get NULL_OBJECT() { return NULL_MONITOR_PAINEL; }

        /* ENG-00: Delega o Inspetor de Variáveis ao submódulo dedicado JusGovKernelInspetorVarsUi */
        static renderizarInspetorVariaveis(listaEl, dadosEscopos, estadoUi = {}, opcoes = {}) {
            const g = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : null);
            const insp = g && g.JusGovKernelInspetorVarsUi;
            if (insp && typeof insp.renderizarInspetorVariaveis === 'function') {
                return insp.renderizarInspetorVariaveis(listaEl, dadosEscopos, estadoUi, opcoes);
            }
            return { totalVisiveis: 0, totalGeral: 0, alteradas: 0 };
        }
        /* ADR-237 (ROOT-38): Contrato de descarte determinístico do painel de monitoramento */
        static destruir() { return true; }
        destruir() { return true; }
    }

    return JusGovAutomateMonitorPainelUi;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_monitor_painel_ui';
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
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), ehBugProprio: !(detalhes && detalhes.ehBugProprio === false), mensagem: msg, motivo: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && rootRes.JusGovInstanciaHealthCentral._destruido !== true && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    if (ehAbort && rootRes.JusGovInstanciaWatchdogParalelo && typeof rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido === 'function') rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido(MOD_ID, msg, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-monitor-painel-ui.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));