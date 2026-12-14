/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-pipeline.js
- Hash: 4e91dde32c8d9559c7b0e8ff51f1ba1e
- Sign: 9938b989346e2b271f3e52cd8ab336eba5f5248f64666bf1f3d70d9ffef6ddd3
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-pipeline.js
 * - Classe Exportada: JusGovStudioPipeline (window.JusGovStudioPipeline)
 * - Métodos Públicos: renderizarPainelPipeline(ctx), pararMonitorTempoReal()
 * - Responsabilidade: Interface visual completa da IDE para todas as etapas de TB-20:
 *   (1) Pipeline de 7 Etapas, Verificador Estático AST, Contratos WIT e Auto-Teste (96 cenários);
 *   (2) Autômatos (FSM), CFG (Blocos Básicos), SSA/DFG, Call Graph e AST Explorer Interativo;
 *   (3) IR Tipada / AST Normalizada, Especialização Truffle, Modo 1 AST / Modo 2 V8, Contratos WIT, Depurador Passo a Passo e REPL;
 *   (4) Profiler (Hot Spots), Inline Cache (Mono/Poli/Mega), Mestre-Escravo e Capacidades Chrome/Firefox;
 *   (5) Isolates/Hypervisor (Spawn/Pause/Resume/Snapshot/Capabilities) e Inspector JSON-RPC.
 * - Regras / Seções: ADR-035, ADR-036, ADR-040, ARQ-60, TB-20 (1 classe por arquivo, zero innerHTML)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioPipeline = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
const _comEnviarRuntime = (msg, cb) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarRuntime === 'function') return com.enviarRuntime('ui_studio_pipeline', msg, cb);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio_pipeline', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    return (typeof cb === 'function') ? chrome.runtime.sendMessage(env, cb) : chrome.runtime.sendMessage(env);
};
const _comEnviarAba = (tabId, msg, a3, a4) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarAba === 'function') return com.enviarAba('ui_studio_pipeline', tabId, msg, a3, a4);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_studio_pipeline', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3, a4);
    if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3);
    return chrome.tabs.sendMessage(tabId, env);
};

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

    /* Painel Unificado de Compilador, CFG/SSA/DFG, Autômatos, IR/AST Normalizada, Modo 1 AST / Modo 2 V8, WIT, Reatividade & Isolates (TB-20) */
    class JusGovStudioPipeline {
        constructor(hostIde) {
            this.ide = hostIde;
            this._pipeline = (typeof window !== 'undefined' && window.JusGovAutomatePipelineApi)
                ? window.JusGovAutomatePipelineApi
                : ((typeof window !== 'undefined' && typeof window.JusGovMarcaPipeline === 'function') ? new window.JusGovMarcaPipeline() : null);
            this._hypervisor = (typeof window !== 'undefined' && window.JusGovAutomateHypervisor)
                ? window.JusGovAutomateHypervisor
                : ((typeof window !== 'undefined' && typeof window.JusGovMarcaOrquestradorIsolates === 'function') ? new window.JusGovMarcaOrquestradorIsolates() : null);
            this._coordDemo = (typeof window !== 'undefined' && typeof window.JusGovCoordenadorMestreEscravo === 'function')
                ? new window.JusGovCoordenadorMestreEscravo({ contextoId: 'studio_local' })
                : null;
            this._abaAtiva = 'pipeline'; // 'pipeline' | 'automatos' | 'ir_ast' | 'profiler_paralelo' | 'isolates_inspector'
            this._subModoGrafo = 'fsm';  // 'fsm' | 'cfg' | 'ssa_dfg' | 'callgraph' | 'ast'
            this._ultimoRelatorio = null;
            this._rotinaSelecionadaId = '';
            this._automatoSelecionadoId = '';
            this._estadoSimuladoFsm = {};
            this._resultadoSandboxVm = null;
            this._indicePassoVm = 0;
            this._resultadoAutoteste = null;
            this._replExpressao = '';
            this._replHistorico = [];
            this._rpcComandoTexto = '{"method":"Runtime.listIsolates","params":{}}';
            this._rpcResposta = null;
            this._telemetriaRemota = { mestreEscravo: null, automatoEstado: null, eventosRecentes: [], atualizadoEm: 0 };
            this._monitorTempoRealAtivo = false;
            this._timerTempoReal = null;
            this._contextoMonitoradoId = '';
            /* ADR-060: Estado do Depurador Remoto Ao Vivo na Aba Ativa */
            this._debugRemoto = { ativo: false, pausado: false, tabId: null, status: 'Pronto', nodeId: '', nodeType: '', linha: 0, variaveis: {}, log: [] };
            this._registrarOuvinteDebugRemoto();
        }

        _registrarOuvinteDebugRemoto() {
            if (this._ouvinteDebugReg || typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return;
            this._ouvinteDebugReg = true;
            chrome.runtime.onMessage.addListener((msg) => {
                if (!msg || (msg.acao !== 'AUTOMATE_ENGINE_DEBUG_EVENT' && msg.type !== 'ENGINE_DEBUG_EVENT')) return;
                const st = this._debugRemoto;
                if (msg.state && typeof msg.state === 'object') st.variaveis = msg.state;
                if (msg.event === 'PAUSED_AT_NODE') {
                    st.ativo = true; st.pausado = true;
                    st.nodeId = msg.nodeId || ''; st.nodeType = msg.nodeType || ''; st.linha = msg.linha || 0;
                    st.status = `⏸ Pausado em [${st.nodeId}] (${st.nodeType}) L${st.linha}`;
                    st.log.unshift(st.status);
                } else if (msg.event === 'EXECUTING_NODE') {
                    st.ativo = true; st.pausado = false;
                    st.nodeId = msg.nodeId || ''; st.nodeType = msg.nodeType || ''; st.linha = msg.linha || 0;
                    st.status = `▶ Executando [${st.nodeId}] (${st.nodeType}) L${st.linha}`;
                    st.log.unshift(st.status);
                } else if (msg.event === 'FINISHED') {
                    st.ativo = false; st.pausado = false;
                    st.status = `✓ Concluído na aba ativa (${msg.passosExecutados || 0} passos · Retorno: ${JSON.stringify(msg.resultado)})`;
                    st.log.unshift(st.status);
                } else if (msg.event === 'ERROR') {
                    st.ativo = false; st.pausado = false;
                    st.status = `⛔ Erro na aba ativa: ${msg.erro || 'desconhecido'}`;
                    st.log.unshift(st.status);
                }
                if (st.log.length > 25) st.log.length = 25;
                if (this.ide && this.ide.visaoAtual && this.ide.visaoAtual.tipo === 'pipeline_compilador') {
                    this.ide.renderizar();
                }
            });
        }

        async _enviarComandoDebugAbaAtiva(payload) {
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                this._debugRemoto.status = '⛔ API chrome.tabs indisponível neste contexto.';
                return { ok: false };
            }
            let tabAlvoId = this._debugRemoto.tabId;
            if (!tabAlvoId || payload.acao === 'AUTOMATE_DEBUG_RUN_AST') {
                const abas = await chrome.tabs.query({ lastFocusedWindow: true }).catch(() => []);
                const alvo = (abas || []).find((t) => t && t.active && t.url && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('chrome://'))
                    || (abas || []).find((t) => t && t.url && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('chrome://'));
                if (!alvo || !alvo.id) {
                    this._debugRemoto.status = '⛔ Abra uma aba web alvo para executar/depurar ao vivo.';
                    return { ok: false };
                }
                tabAlvoId = alvo.id;
                this._debugRemoto.tabId = tabAlvoId;
            }
            return new Promise((resolve) => {
                try {
                    _comEnviarAba(tabAlvoId, payload, (r) => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            this._debugRemoto.status = '⛔ Content Script não respondeu na aba ativa (recarregue a página).';
                            resolve({ ok: false });
                            return;
                        }
                        resolve(r || { ok: true });
                    });
                } catch (_) { resolve({ ok: false }); }
            });
        }

        pararMonitorTempoReal() {
            if (this._timerTempoReal) {
                clearInterval(this._timerTempoReal);
                this._timerTempoReal = null;
            }
            this._monitorTempoRealAtivo = false;
        }

        async _atualizarTelemetriaRemota(ctxId) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            const resp = await new Promise((resolve) => {
                try {
                    _comEnviarRuntime({ acao: 'AUTOMATE_PIPELINE_OBTER_ESTADO', contextoId: ctxId || '' }, (r) => {
                        if (chrome.runtime && chrome.runtime.lastError) { resolve(null); return; }
                        resolve(r || null);
                    });
                } catch (_) { resolve(null); }
            });
            if (resp && resp.ok) {
                this._telemetriaRemota = {
                    mestreEscravo: resp.mestreEscravo || null,
                    automatoEstado: resp.automatoEstado || null,
                    eventosRecentes: Array.isArray(resp.eventosRecentes) ? resp.eventosRecentes : [],
                    atualizadoEm: resp.atualizadoEm || Date.now()
                };
            }
        }

        _executarAnalisePipeline(ctx) {
            if (!this._pipeline || !ctx) return null;
            const ide = this.ide;
            const pacV = ide._obterPacoteVariaveisContexto(ctx);
            const rel = this._pipeline.executarPipelineContexto(ctx, {
                comandos: ide.obterComandosContexto(ctx),
                objetos: ide.obterObjetosContexto(ctx),
                eventos: ide.obterEventosContexto(ctx),
                vinculosDom: pacV ? pacV.vinculosDom : []
            });
            this._ultimoRelatorio = rel;
            const idsRot = Object.keys(rel.porRotina || {});
            if (!this._rotinaSelecionadaId || !rel.porRotina[this._rotinaSelecionadaId]) {
                this._rotinaSelecionadaId = idsRot[0] || '';
            }
            if (rel.automatos && rel.automatos.length > 0 && (!this._automatoSelecionadoId || !rel.automatos.some((a) => a.id === this._automatoSelecionadoId))) {
                this._automatoSelecionadoId = rel.automatos[0].id;
            }
            return rel;
        }

        renderizarPainelPipeline(ctx) {
            const ide = this.ide;
            if (!this._ultimoRelatorio || this._ultimoRelatorio.contextoId !== ctx.id) {
                this._executarAnalisePipeline(ctx);
                this._atualizarTelemetriaRemota(ctx.id).then(() => {
                    if (ide.visaoAtual && ide.visaoAtual.tipo === 'pipeline_compilador') ide.renderizar();
                });
            }

            const rel = this._ultimoRelatorio;
            const wrap = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            /* 1) Cabeçalho principal */
            const topo = dom('div', {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
                padding: '6px 9px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '7px'
            });
            const esqT = dom('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            esqT.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '🧬 IR Tipada Nível 2 / AST Normalizada, Modo Híbrido, WIT & Isolates'));
            if (rel) {
                esqT.appendChild(dom('span', { fontSize: '10.5px', color: rel.ok ? '#34d399' : '#fca5a5', fontFamily: 'Consolas, monospace' },
                    `${rel.ok ? '✓ Íntegro' : '⛔ Pendências'} · ${rel.duracaoTotalMs}ms · ${rel.totalContratosWit || 0} WIT · ${rel.totalFormulasReativas || 0} Fx`));
            }

            const dirT = dom('div', { display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
            dirT.appendChild(ide._btnIde('🧪 Auto-Teste (116 Cenários)', '#7c3aed', '#ffffff', async () => {
                if (!this._pipeline || typeof this._pipeline.executarAutotestePipeline !== 'function') return;
                this._resultadoAutoteste = await this._pipeline.executarAutotestePipeline();
                this._abaAtiva = 'pipeline';
                ide.renderizar();
            }));
            dirT.appendChild(ide._btnIde('↻ Recompilar Tudo', '#0284c7', '#ffffff', async () => {
                this._executarAnalisePipeline(ctx);
                await this._atualizarTelemetriaRemota(ctx.id);
                ide.renderizar();
            }));
            dirT.appendChild(ide._btnIde(
                this._monitorTempoRealAtivo ? '🟢 Tempo Real: ON' : '⚪ Tempo Real: OFF',
                this._monitorTempoRealAtivo ? '#065f46' : '#1e293b',
                '#ffffff',
                () => {
                    if (this._monitorTempoRealAtivo) {
                        this.pararMonitorTempoReal();
                    } else {
                        this._monitorTempoRealAtivo = true;
                        this._contextoMonitoradoId = ctx.id;
                        this._timerTempoReal = setInterval(async () => {
                            if (!ide.visaoAtual || ide.visaoAtual.tipo !== 'pipeline_compilador') {
                                this.pararMonitorTempoReal();
                                return;
                            }
                            await this._atualizarTelemetriaRemota(this._contextoMonitoradoId);
                            ide.renderizar();
                        }, 1200);
                    }
                    ide.renderizar();
                }
            ));
            topo.append(esqT, dirT);
            wrap.appendChild(topo);

            if (!rel) {
                wrap.appendChild(dom('div', { padding: '12px', color: '#fca5a5' }, 'Biblioteca central JusGovMarcaPipeline não encontrada.'));
                return wrap;
            }

            /* 2) Faixa visual das 7 Etapas do Pipeline */
            const faixa7 = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: '5px' });
            const mapaAbaPorEtapa = {
                codificacao: 'pipeline', parser_unico: 'pipeline', semantico: 'pipeline',
                automatos: 'automatos', ir_otim: 'ir_ast', wit_verif: 'ir_ast', host_wasm: 'isolates_inspector', ir_ast: 'ir_ast', discrepancias: 'isolates_inspector'
            };
            (rel.resumoEtapas || []).forEach((et) => {
                const cardE = dom('div', {
                    padding: '5px 7px', borderRadius: '6px', cursor: 'pointer',
                    background: '#0b1120',
                    border: '1px solid ' + (et.ok ? '#1e293b' : '#dc2626'),
                    borderTop: '3px solid ' + (et.ok ? '#10b981' : '#ef4444'),
                    display: 'flex', flexDirection: 'column', gap: '2px'
                });
                cardE.addEventListener('click', () => { this._abaAtiva = mapaAbaPorEtapa[et.id] || 'pipeline'; ide.renderizar(); });
                cardE.appendChild(dom('div', { fontSize: '10px', fontWeight: '700', color: et.ok ? '#e2e8f0' : '#fca5a5' }, `${et.num}. ${et.nome}`));
                cardE.appendChild(dom('div', { fontSize: '9.5px', fontFamily: 'Consolas, monospace', color: et.ok ? '#38bdf8' : '#f87171' }, `${et.ok ? '✓' : '⛔'} ${et.metrica}`));
                faixa7.appendChild(cardE);
            });
            wrap.appendChild(faixa7);

            /* 3) Navegação entre as 5 sub-abas completas de TB-20 */
            const abasBar = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap', borderBottom: '1px solid #1e293b', paddingBottom: '6px' });
            [
                ['pipeline', `🔬 Pipeline & Verificador (${(rel.discrepancias || []).length})`],
                ['automatos', `🤖 Autômatos, CFG, SSA & AST (${(rel.automatos || []).length})`],
                ['ir_ast', `🧬 IR/AST, WIT & Runtime + REPL (${rel.totalOpcodes || 0} nós)`],
                ['profiler_paralelo', '📈 Profiler, Inline Cache & Paralelismo'],
                ['isolates_inspector', '🛡️ Isolates, Hypervisor & JSON-RPC'],
                ['central_observer', '📡 Central, Observer & Watchdog']
            ].forEach(([idA, rotA]) => {
                abasBar.appendChild(ide._btnIde(rotA, this._abaAtiva === idA ? '#2563eb' : '#1e293b', '#ffffff', () => {
                    this._abaAtiva = idA;
                    ide.renderizar();
                }));
            });
            wrap.appendChild(abasBar);

            /* 4) Conteúdo da sub-aba ativa */
            if (this._abaAtiva === 'pipeline') wrap.appendChild(this._renderizarAbaPipeline(ctx, rel));
            else if (this._abaAtiva === 'automatos') wrap.appendChild(this._renderizarAbaAutomatosCfgSsa(ctx, rel));
            else if (this._abaAtiva === 'ir_ast') wrap.appendChild(this._renderizarAbaIrAstMotorRepl(ctx, rel));
            else if (this._abaAtiva === 'profiler_paralelo') wrap.appendChild(this._renderizarAbaProfilerParalelo(ctx, rel));
            else if (this._abaAtiva === 'central_observer') wrap.appendChild(this._renderizarAbaCentralObserverWatchdog(ctx));
            else wrap.appendChild(this._renderizarAbaIsolatesInspector(ctx, rel));

            return wrap;
        }


        /* Sub-aba 6 (ADR-116): Central de Mensagens (Linux syslogd 0..7), Gestão do Observer, Auto-Watchdog e Circuit Breaker */
        _renderizarAbaCentralObserverWatchdog(ctx) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '10px' });
            if (this._filtroSyslogTipo === undefined) this._filtroSyslogTipo = 'debug';
            const MAPA_ORDEM_SYSLOG = { emerg: 0, alert: 1, crit: 2, err: 3, warning: 4, notice: 5, info: 6, debug: 7 };
            const filtroMaxNum = Object.prototype.hasOwnProperty.call(MAPA_ORDEM_SYSLOG, this._filtroSyslogTipo) ? MAPA_ORDEM_SYSLOG[this._filtroSyslogTipo] : 7;
            if (!this._topicosObserverAtivos) this._topicosObserverAtivos = new Set(['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog']);
            const saude = this._ultimaSaudeMonitorGlobal || null;

            const atualizarSaudeSw = async (acaoIpc = 'AUTOMATE_MONITOR_OBTER_SAUDE', extra = {}) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
                const resp = await new Promise((res) => {
                    _comEnviarRuntime(Object.assign({ acao: acaoIpc }, extra), (r) => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                        res(r || null);
                    });
                });
                if (resp && resp.saude) this._ultimaSaudeMonitorGlobal = resp.saude;
                ide.renderizar();
            };
            if (!saude && !this._carregandoSaudeCentral) {
                this._carregandoSaudeCentral = true;
                atualizarSaudeSw().finally(() => { this._carregandoSaudeCentral = false; });
            }

            /* 1) Barra de Ações da Central */
            const barTop = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', padding: '7px 9px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px' });
            barTop.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11.5px' }, '📡 Central de Mensagens (syslogd 0..7) & Observação'));
            const selSev = dom('select', { padding: '3px 6px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '10.5px' });
            [
                ['emerg', 'EMERG · Emergência (0)'], ['alert', 'ALERT · Alerta Crítico (1)'], ['crit', 'CRIT · Crítico (2)'],
                ['err', 'ERR · Erro (3)'], ['warning', 'WARNING · Aviso (4)'], ['notice', 'NOTICE · Notificação (5)'],
                ['info', 'INFO · Informativo (6)'], ['debug', 'DEBUG · Todos (0..7)']
            ].forEach(([tp, rt]) => {
                const o = document.createElement('option'); o.value = tp; o.textContent = 'Até: ' + rt;
                if (this._filtroSyslogTipo === tp) o.selected = true;
                selSev.appendChild(o);
            });
            selSev.onchange = () => { this._filtroSyslogTipo = selSev.value; ide.renderizar(); };
            barTop.append(
                selSev,
                ide._btnIde('↻ Atualizar Saúde', '#0284c7', '#ffffff', () => atualizarSaudeSw('AUTOMATE_MONITOR_OBTER_SAUDE')),
                ide._btnIde('⚡ Verificar Watchdog Agora', '#b45309', '#ffffff', () => atualizarSaudeSw('AUTOMATE_MONITOR_FORCAR_WATCHDOG')),
                ide._btnIde('🧹 Limpar Fila de Erros', '#334155', '#e2e8f0', () => atualizarSaudeSw('AUTOMATE_MONITOR_LIMPAR_FILA', { topico: 'erros' })),
                ide._btnIde('🔓 Resetar Circuit Breaker', '#065f46', '#ffffff', () => atualizarSaudeSw('AUTOMATE_MONITOR_RESETAR_CIRCUIT_BREAKER', { contextoId: (ctx && ctx.id) || '*' }))
            );
            box.appendChild(barTop);

            /* 2) Controle Dinâmico de Tópicos do Observer (Zero-CPU) */
            const boxObs = dom('div', { padding: '8px 10px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const statsObs = (saude && saude.observer) || {};
            boxObs.appendChild(dom('div', { fontSize: '11px', color: '#93c5fd', fontWeight: '700' },
                `🔌 Barramento Observer (JUSGOV_OBSERVER::studio) · Portas: ${statsObs.totalPortas || 0} · Erros na fila: ${statsObs.tamanhoFilaErros || 0} · Telemetria: ${statsObs.tamanhoFilaTelemetria || 0}`));
            const linTops = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' });
            ['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog'].forEach((tp) => {
                const lbl = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#e2e8f0', cursor: 'pointer' });
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = this._topicosObserverAtivos.has(tp);
                chk.onchange = () => {
                    if (chk.checked) this._topicosObserverAtivos.add(tp);
                    else this._topicosObserverAtivos.delete(tp);
                    if (ide._portaObserverStudio && typeof ide._portaObserverStudio.postMessage === 'function') {
                        try { ide._portaObserverStudio.postMessage({ acao: 'OBSERVER_ATUALIZAR_FILTRO', topicos: Array.from(this._topicosObserverAtivos) }); } catch (_) { }
                    }
                };
                lbl.append(chk, dom('span', null, tp));
                linTops.appendChild(lbl);
            });
            boxObs.appendChild(linTops);
            box.appendChild(boxObs);

            /* 3) Badges clicáveis de Severidade syslogd + Busca em tempo real */
            if (this._buscaCentral === undefined) this._buscaCentral = '';
            const contSev = (saude && saude.contagemPorSeveridade) || {};
            const coresSys = ['#dc2626', '#ea580c', '#ef4444', '#f87171', '#f59e0b', '#38bdf8', '#10b981', '#94a3b8'];
            const nomesSys = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];
            const barBadges = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center', padding: '6px 8px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px' });
            nomesSys.forEach((nmS, idxS) => {
                const qtdS = Number(contSev[nmS] || 0);
                const ativoS = this._filtroSyslogTipo === nmS;
                const bdg = dom('button', {
                    padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontFamily: 'Consolas, monospace', cursor: 'pointer',
                    background: ativoS ? coresSys[idxS] : '#0f172a',
                    color: ativoS ? '#020617' : coresSys[idxS],
                    border: '1px solid ' + coresSys[idxS], fontWeight: '700'
                }, `${nmS.toUpperCase()}:${qtdS}`);
                bdg.title = `Filtrar até ${nmS.toUpperCase()} (nível ${idxS})`;
                bdg.onclick = () => { this._filtroSyslogTipo = nmS; ide.renderizar(); };
                barBadges.appendChild(bdg);
            });
            const inpBuscaC = dom('input', { flex: '1', minWidth: '160px', padding: '3px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '10.5px' });
            inpBuscaC.placeholder = 'Filtrar por código, origem ou texto...';
            inpBuscaC.value = this._buscaCentral;
            inpBuscaC.oninput = () => { this._buscaCentral = inpBuscaC.value; ide.renderizar(); };
            barBadges.appendChild(inpBuscaC);
            box.appendChild(barBadges);

            /* 4) Inbox Consolidada da Central de Mensagens (syslogd 0..7) */
            const boxMsg = dom('div', { padding: '8px 10px', background: '#020617', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '260px', overflowY: 'auto' });
            const listaMsgs = [].concat(
                (saude && Array.isArray(saude.errosRecentes)) ? saude.errosRecentes : [],
                (ide._estadoMonitorGlobalStudio && Array.isArray(ide._estadoMonitorGlobalStudio.erros)) ? ide._estadoMonitorGlobalStudio.erros : []
            );
            const vistas = new Set();
            const qCentral = String(this._buscaCentral || '').trim().toLowerCase();
            const filtradas = listaMsgs.filter((m) => {
                if (!m || !m.mensagem) return false;
                const k = `${m.ts}|${m.codigo}|${m.mensagem}`;
                if (vistas.has(k)) return false;
                vistas.add(k);
                const nv = typeof m.syslogNivel === 'number' ? m.syslogNivel : (m.severidade === 'aviso' ? 4 : 3);
                if (nv > filtroMaxNum) return false;
                if (qCentral) {
                    const blobM = `${m.codigo || ''} ${m.origem || ''} ${m.mensagem || ''}`.toLowerCase();
                    if (!blobM.includes(qCentral)) return false;
                }
                return true;
            }).slice(-40).reverse();

            const hdrInbox = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' });
            hdrInbox.appendChild(dom('strong', { fontSize: '11px', color: '#fde68a' }, `📨 Mensagens e Diagnósticos (${filtradas.length} exibidos · filtro <= ${this._filtroSyslogTipo.toUpperCase()} (${filtroMaxNum}))`));
            hdrInbox.appendChild(ide._btnIde('📋 Copiar Relatório', '#1e293b', '#e2e8f0', () => {
                const txtRel = filtradas.map((m) => {
                    const nv = typeof m.syslogNivel === 'number' ? m.syslogNivel : 3;
                    const sig = m.syslogSigla || nomesSys[nv].toUpperCase();
                    return `[${new Date(m.ts || Date.now()).toLocaleTimeString('pt-BR')}] [${nv}:${sig}] [${m.codigo || 'DIAG'}] ${m.mensagem}${(m.ocorrencias > 1) ? ` (x${m.ocorrencias})` : ''}`;
                }).join('\n');
                try { navigator.clipboard.writeText(txtRel || 'Nenhum incidente no filtro atual.'); } catch (_) { }
            }));
            boxMsg.appendChild(hdrInbox);
            if (filtradas.length === 0) {
                boxMsg.appendChild(dom('div', { fontSize: '10.5px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum incidente registrado no filtro atual.'));
            } else {
                filtradas.forEach((m) => {
                    const nv = typeof m.syslogNivel === 'number' ? m.syslogNivel : 3;
                    const sig = m.syslogSigla || nomesSys[nv].toUpperCase() || 'ERR';
                    const rowM = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '4px 6px', borderRadius: '4px', background: '#0f172a', borderLeft: '3px solid ' + (coresSys[nv] || '#f87171'), fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                    const qtdTxt = (m.ocorrencias && m.ocorrencias > 1) ? ` (x${m.ocorrencias})` : '';
                    rowM.appendChild(dom('span', { color: '#e2e8f0' }, `[${nv}:${sig}] [${m.codigo || 'DIAG'}] ${m.mensagem}${qtdTxt}`));
                    if (nv >= 3 && m.codigo && !String(m.codigo).includes('ROOT00')) {
                        rowM.appendChild(ide._microBtn('🔇', 'Silenciar este código nesta sessão', false, () => atualizarSaudeSw('AUTOMATE_MONITOR_SILENCIAR_CODIGO', { codigo: m.codigo, silenciar: true }), '#94a3b8'));
                    }
                    boxMsg.appendChild(rowM);
                });
            }
            box.appendChild(boxMsg);

            /* 5) Resumo Watchdog, Circuit Breaker & Códigos Silenciados */
            const wdt = (saude && saude.watchdog) || {};
            const obsM = (saude && saude.observabilidade) || {};
            const listaSil = (saude && Array.isArray(saude.codigosSilenciados)) ? saude.codigosSilenciados : [];
            const boxWdt = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: '5px' });
            boxWdt.appendChild(dom('div', null, `🛡️ Watchdog: ${wdt.estadoGeral || 'saudavel'} · Alvos: ${wdt.totalAlvos || 0} · SLA: ${obsM.taxaSucessoPct ?? 100}% · P50: ${obsM.p50Ms ?? 0}ms · P95: ${obsM.p95Ms ?? 0}ms`));
            if (listaSil.length > 0) {
                const linSil = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' });
                linSil.appendChild(dom('span', { color: '#94a3b8' }, '🔇 Silenciados:'));
                listaSil.forEach((codS) => {
                    const chip = dom('button', { padding: '1px 6px', borderRadius: '4px', background: '#1e293b', color: '#fcd34d', border: '1px solid #475569', fontSize: '10px', cursor: 'pointer' }, `${codS} ×`);
                    chip.title = 'Clique para reativar este código';
                    chip.onclick = () => atualizarSaudeSw('AUTOMATE_MONITOR_SILENCIAR_CODIGO', { codigo: codS, silenciar: false });
                    linSil.appendChild(chip);
                });
                linSil.appendChild(ide._btnIde('🔊 Reativar Todos', '#334155', '#e2e8f0', () => atualizarSaudeSw('AUTOMATE_MONITOR_DESILENCIAR_TODOS')));
                boxWdt.appendChild(linSil);
            }
            box.appendChild(boxWdt);

            /* 6) Saúde e Controle do Offscreen Document Unificado (Zero-RAM) */
            const offSt = (saude && saude.offscreen) || {};
            const boxOff = dom('div', { padding: '8px 10px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#cbd5e1' });
            const pingInfo = offSt.ultimoPing && offSt.ultimoPing.ok ? ` · Ping OK (${Math.round((offSt.ultimoPing.uptimeMs || 0) / 1000)}s)` : '';
            boxOff.appendChild(dom('span', null, `🧩 Offscreen Unificado: módulos=[${(offSt.modulosAtivos || []).join(', ') || 'ocioso'}] · ativas=${offSt.tarefasEmAndamento || 0} · envios=${offSt.totalEnvios || 0} · erros=${offSt.totalErros || 0}${pingInfo}`));
            const grpOffBtn = dom('div', { display: 'flex', gap: '6px' });
            grpOffBtn.append(
                ide._btnIde('🏓 Ping Offscreen', '#0369a1', '#ffffff', () => atualizarSaudeSw('AUTOMATE_MONITOR_OFFSCREEN_PING')),
                ide._btnIde('⏹ Fechar Offscreen (Zero-RAM)', '#475569', '#f8fafc', () => atualizarSaudeSw('AUTOMATE_MONITOR_OFFSCREEN_FECHAR'))
            );
            boxOff.appendChild(grpOffBtn);
            box.appendChild(boxOff);

            /* 7) Watchdog Paralelo (Processos Críticos, Fechamentos Indevidos & Observador de Interface) */
            const wp = (saude && saude.watchdogParalelo) || {};
            const boxWp = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid ' + (wp.criticosCaidos > 0 ? '#ef4444' : '#334155'), borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '10.5px', fontFamily: 'Consolas, monospace', color: '#cbd5e1' });
            const hdrWp = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' });
            const uiObs = wp.observadorInterface || {};
            const qtdAbasUi = uiObs.abasObservadas ? Object.keys(uiObs.abasObservadas).length : 0;
            hdrWp.appendChild(dom('strong', { color: wp.criticosCaidos > 0 ? '#fca5a5' : '#34d399' },
                `⚡ Watchdog Paralelo: ${wp.estado || 'saudavel'} · Críticos: ${wp.totalProcessos || 0} · Ciclos: ${wp.totalCiclos || 0} · Recup.: ${wp.totalRecuperacoes || 0} · Obs. Interface: ${qtdAbasUi} aba(s)`));
            const grpWpBtn = dom('div', { display: 'flex', gap: '6px' });
            grpWpBtn.append(
                ide._btnIde('⚡ Auditar Paralelo Agora', '#7c3aed', '#ffffff', () => atualizarSaudeSw('AUTOMATE_WATCHDOG_PARALELO_VERIFICAR_AGORA')),
                ide._btnIde('🧹 Limpar Logs Indevidos', '#334155', '#e2e8f0', () => atualizarSaudeSw('AUTOMATE_WATCHDOG_PARALELO_LIMPAR_LOGS'))
            );
            hdrWp.appendChild(grpWpBtn);
            boxWp.appendChild(hdrWp);

            const procsWp = Array.isArray(wp.processos) ? wp.processos : [];
            if (procsWp.length > 0) {
                const linProcs = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '5px' });
                procsWp.forEach((pW) => {
                    const corP = pW.status === 'fechado_indevidamente' ? '#ef4444' : (pW.status === 'recuperado' ? '#f59e0b' : '#10b981');
                    linProcs.appendChild(dom('span', { padding: '2px 6px', borderRadius: '4px', background: '#020617', border: '1px solid ' + corP, color: corP, fontSize: '10px' },
                        `${pW.nuncaFechar ? '🔒' : '•'} ${pW.id}: ${pW.status} (${pW.silencioSeg || 0}s)`));
                });
                boxWp.appendChild(linProcs);
            }

            const fechList = Array.isArray(wp.fechamentosIndevidos) ? wp.fechamentosIndevidos.slice(-10).reverse() : [];
            if (fechList.length > 0) {
                boxWp.appendChild(dom('div', { color: '#fca5a5', fontWeight: '700' }, `⚠ Fechamentos Indevidos Registrados (${wp.totalFechamentosIndevidos || fechList.length}):`));
                fechList.forEach((fI) => {
                    boxWp.appendChild(dom('div', { padding: '3px 6px', borderRadius: '4px', background: '#450a0a', color: '#fecaca', fontSize: '10px' },
                        `[${new Date(fI.ts || Date.now()).toLocaleTimeString('pt-BR')}] ${fI.processoId} — ${fI.motivo}${fI.recuperado ? ' (recuperado)' : ''}`));
                });
            }
            box.appendChild(boxWp);

            /* 8) Inventário Online de Saúde de Todos os Módulos (Bugs Próprios separados de Erros Funcionais) */
            if (this._filtroGrupoModulo === undefined) this._filtroGrupoModulo = 'TODOS';
            if (this._apenasComBugProprio === undefined) this._apenasComBugProprio = false;
            const modsRaw = (saude && Array.isArray(saude.modulosOnline)) ? saude.modulosOnline : [];
            /* Enriquece com detecção online dos módulos carregados no contexto do Studio */
            const probeStudio = {
                central_mensagens: typeof window.JusGovAutomateStudioIntellisense === 'function',
                monitor_painel_ui: typeof window.JusGovAutomateMonitorPainelUi === 'function',
                pipeline_compilacao: typeof window.JusGovMarcaPipeline === 'function',
                interpretador_ast: typeof window.JusGovMarcaInterpretadorAst === 'function',
                pipe_engine: typeof window.JusGovMarcaPipeEngine === 'function',
                lib_ui_tela: typeof window.JusGovLibUiTela === 'function',
                signals_reativos: typeof window.JusGovMarcaSignalsReativos === 'function',
                automatos_statechart: typeof window.JusGovMarcaAutomatosStatechart === 'function',
                replay_debugger: typeof window.JusGovMarcaReplayDebugger === 'function',
                barramento_protocolo: typeof window.JusGovMarcaBarramentoProtocolo === 'function',
                ponte_wit_webidl: typeof window.JusGovMarcaPonteWitWebidl === 'function',
                observador_interface: typeof window.JusGovObservadorObjetosReativo === 'function'
            };
            const modsOnline = modsRaw.map((m) => {
                const stOk = Object.prototype.hasOwnProperty.call(probeStudio, m.id) ? probeStudio[m.id] : null;
                return Object.assign({}, m, {
                    funcional: stOk !== null ? (m.funcional || stOk) : m.funcional,
                    rodando: m.rodando || Boolean(stOk && (m.id === 'central_mensagens' || m.id === 'pipeline_compilacao' || m.id === 'pipe_engine' || m.id === 'lib_ui_tela'))
                });
            });

            const totalFunc = modsOnline.filter((m) => m.funcional).length;
            const totalRod = modsOnline.filter((m) => m.rodando).length;
            const totalComBug = modsOnline.filter((m) => (m.totalBugsProprios || 0) > 0).length;

            const boxMods = dom('div', { padding: '8px 10px', background: '#0b1120', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const hdrMods = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' });
            hdrMods.appendChild(dom('strong', { fontSize: '11px', color: '#38bdf8' },
                `🧩 Inventário Online de Módulos (${modsOnline.length}) · ✅ Funcionais: ${totalFunc} · 🟢 Rodando: ${totalRod} · 🐞 Com Bug Próprio: ${totalComBug}`));

            const hcRes = (saude && saude.healthCentral) || {};
            boxMods.appendChild(dom('div', { fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#a7f3d0', background: '#022c22', padding: '4px 7px', borderRadius: '4px', border: '1px solid #065f46' },
                `💚 Health Central (Ativo + Passivo · Watchdog do Watchdog): ${hcRes.estado || 'saudavel'} · Sondas ativas: ${hcRes.totalCiclosAtivos || 0} · Relatos passivos: ${hcRes.totalRelatosPassivos || 0} · Recup. Watchdogs: ${hcRes.totalRecuperacoesWatchdog || 0}`));
            const ctrlsMods = dom('div', { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
            const selGrp = dom('select', { padding: '2px 6px', borderRadius: '4px', background: '#020617', color: '#f8fafc', border: '1px solid #334155', fontSize: '10px' });
            ['TODOS', 'Observadores', 'Infraestrutura', 'Motores', 'Módulos'].forEach((g) => {
                const o = document.createElement('option'); o.value = g; o.textContent = 'Grupo: ' + g;
                if (this._filtroGrupoModulo === g) o.selected = true;
                selGrp.appendChild(o);
            });
            selGrp.onchange = () => { this._filtroGrupoModulo = selGrp.value; ide.renderizar(); };
            const lblBug = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#fca5a5', cursor: 'pointer' });
            const chkBug = document.createElement('input');
            chkBug.type = 'checkbox';
            chkBug.checked = Boolean(this._apenasComBugProprio);
            chkBug.onchange = () => { this._apenasComBugProprio = chkBug.checked; ide.renderizar(); };
            lblBug.append(chkBug, dom('span', null, 'Só com bug próprio'));
            ctrlsMods.append(selGrp, lblBug, ide._btnIde('🩺 Sondar Saúde Agora', '#059669', '#ffffff', () => atualizarSaudeSw('AUTOMATE_HEALTH_SONDAR_AGORA')));
            hdrMods.appendChild(ctrlsMods);
            boxMods.appendChild(hdrMods);

            const wrapTab = dom('div', { maxHeight: '260px', overflowY: 'auto', border: '1px solid #1e293b', borderRadius: '4px' });
            const tab = dom('table', { width: '100%', borderCollapse: 'collapse', fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#e2e8f0' });
            const thead = document.createElement('thead');
            const trH = dom('tr', { background: '#0f172a', color: '#94a3b8', textAlign: 'left', position: 'sticky', top: '0' });
            ['Módulo', 'Grupo', 'Funcional', 'Rodando', 'Bugs Próprios (Último)', 'Erros Funcionais'].forEach((colT) => {
                trH.appendChild(dom('th', { padding: '4px 6px', borderBottom: '1px solid #334155' }, colT));
            });
            thead.appendChild(trH);
            tab.appendChild(thead);

            const tbody = document.createElement('tbody');
            const listaFiltM = modsOnline.filter((m) => {
                if (this._filtroGrupoModulo !== 'TODOS' && m.grupo !== this._filtroGrupoModulo) return false;
                if (this._apenasComBugProprio && !(m.totalBugsProprios > 0)) return false;
                return true;
            });
            if (listaFiltM.length === 0) {
                const trV = document.createElement('tr');
                const tdV = dom('td', { padding: '6px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum módulo no filtro atual.');
                tdV.colSpan = 6;
                trV.appendChild(tdV);
                tbody.appendChild(trV);
            } else {
                listaFiltM.forEach((m) => {
                    const tr = dom('tr', { borderBottom: '1px solid #1e293b', background: m.totalBugsProprios > 0 ? 'rgba(127,29,29,0.22)' : 'transparent' });
                    const tdNm = dom('td', { padding: '3px 6px', fontWeight: '600', color: '#f8fafc' }, m.nome);
                    tdNm.title = `${m.id} (${m.arquivo || ''})`;
                    const tdGr = dom('td', { padding: '3px 6px', color: '#94a3b8' }, m.grupo);
                    const tdFn = dom('td', { padding: '3px 6px', color: m.funcional ? '#34d399' : '#f87171' }, m.funcional ? '✅ Sim' : '❌ Não');
                    const tdRd = dom('td', { padding: '3px 6px', color: m.rodando ? '#38bdf8' : '#64748b' }, m.rodando ? '🟢 Online' : '⚪ Ocioso');
                    const bugTsTxt = m.ultimoBugProprioTs ? new Date(m.ultimoBugProprioTs).toLocaleTimeString('pt-BR') : '—';
                    const tdBug = dom('td', { padding: '3px 6px', color: m.totalBugsProprios > 0 ? '#fca5a5' : '#64748b', fontWeight: m.totalBugsProprios > 0 ? '700' : '400' },
                        m.totalBugsProprios > 0 ? `🐞 ${m.totalBugsProprios} (${bugTsTxt})` : '0 (sem bugs)');
                    if (m.ultimoBugProprioMsg) tdBug.title = 'Último bug próprio: ' + m.ultimoBugProprioMsg;
                    const errFTs = m.ultimoErroFuncionalTs ? new Date(m.ultimoErroFuncionalTs).toLocaleTimeString('pt-BR') : '';
                    const tdEf = dom('td', { padding: '3px 6px', color: m.totalErrosFuncionais > 0 ? '#fcd34d' : '#64748b' },
                        m.totalErrosFuncionais > 0 ? `⚠ ${m.totalErrosFuncionais}${errFTs ? ` (${errFTs})` : ''}` : '0');
                    if (m.ultimoErroFuncionalMsg) tdEf.title = 'Último erro funcional/domínio (não é bug do módulo): ' + m.ultimoErroFuncionalMsg;
                    tr.append(tdNm, tdGr, tdFn, tdRd, tdBug, tdEf);
                    tbody.appendChild(tr);
                });
            }
            tab.appendChild(tbody);
            wrapTab.appendChild(tab);
            boxMods.appendChild(wrapTab);
            box.appendChild(boxMods);
            return box;
        }

        /* Sub-aba 1: Pipeline, Verificador Estático IR/AST, Discrepâncias e Auto-Teste */
        _renderizarAbaPipeline(ctx, rel) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            if (this._resultadoAutoteste) {
                const at = this._resultadoAutoteste;
                const bxAt = dom('div', {
                    padding: '7px 9px', borderRadius: '6px',
                    background: at.ok ? '#052e16' : '#450a0a',
                    border: '1px solid ' + (at.ok ? '#10b981' : '#ef4444'),
                    color: at.ok ? '#a7f3d0' : '#fecaca',
                    display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px', fontFamily: 'Consolas, monospace'
                });
                bxAt.appendChild(dom('strong', null, `🧪 Auto-Teste Real (IR/AST + Power Fx Reativo + Modo 1 AST / Modo 2 V8/Truffle + WIT + Isolates): ${at.aprovados}/${at.total} aprovados`));
                (at.resultados || []).forEach((r) => {
                    bxAt.appendChild(dom('div', { fontSize: '10px', color: r.ok ? '#86efac' : '#fca5a5' },
                        `${r.ok ? '✓' : '⛔'} ${r.nome} · esperado=${JSON.stringify(r.esperado)} obtido=${JSON.stringify(r.obtido)} (${r.opcodes || 0} nós IR, ${r.passosVm || 0} passos)${r.erro ? ' — ' + r.erro : ''}`));
                });
                box.appendChild(bxAt);
            }

            /* ADR-115: Card de Auditoria do Contrato Universal de Parâmetros em Todo o Studio */
            const IntAudPipe = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            if (IntAudPipe && typeof IntAudPipe.auditarContratoContexto === 'function' && ctx) {
                const audC = IntAudPipe.auditarContratoContexto(ctx);
                const bxCtr = dom('div', {
                    padding: '7px 10px', borderRadius: '6px',
                    background: audC.ok ? '#042f2e' : '#450a0a',
                    border: '1px solid ' + (audC.ok ? '#14b8a6' : '#ef4444'),
                    color: audC.ok ? '#99f6e4' : '#fecaca',
                    display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px'
                });
                bxCtr.appendChild(dom('strong', null, audC.ok
                    ? `🛡️ Contrato Universal de Parâmetros: 100% íntegro (${audC.totalVerificados} validações · 0 erros · ${audC.avisos.length} aviso(s))`
                    : `🛡️ Contrato Universal de Parâmetros: ${audC.erros.length} violação(ões) detectada(s) em ${audC.totalVerificados} verificações`));
                (audC.erros || []).slice(0, 10).forEach((eC) => {
                    const rE = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                    rE.appendChild(dom('span', null, `⚠ [${eC.local}.${eC.campo}] ${eC.mensagem}`));
                    if (eC.rotinaId) {
                        rE.appendChild(ide._btnIde('➜ Abrir', '#991b1b', '#ffffff', () => ide.abrirItemEmAba('editor_comando', eC.rotinaId, eC.rotinaId + '()')));
                    }
                    bxCtr.appendChild(rE);
                });
                box.appendChild(bxCtr);
            }

            if (rel.discrepancias.length === 0 && rel.errosParserExec.length === 0 && rel.errosCamada1.length === 0 && !rel.errosVerificadorCtx) {
                box.appendChild(dom('div', {
                    padding: '8px 10px', borderRadius: '6px', background: '#052e16', border: '1px solid #10b981',
                    color: '#86efac', fontSize: '11.5px', fontWeight: '600'
                }, `✓ Zero quebras de parser, zero discrepâncias e 100% aprovado pelo Verificador Estático Nível 2 em todas as ${rel.totalRotinas} rotinas (${rel.totalSlotsLocais || 0} slots O(1) · ${rel.totalContratosWit || 0} contratos WIT · ${rel.totalFormulasReativas || 0} fórmulas Fx).`));
            } else {
                const bxAlert = dom('div', {
                    padding: '8px 10px', borderRadius: '6px', background: '#450a0a', border: '1px solid #ef4444',
                    color: '#fecaca', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px'
                });
                bxAlert.appendChild(dom('strong', null, `⛔ Alertas (Parser Único: ${rel.errosParserExec.length} · Camada 1: ${rel.errosCamada1.length} · Verifier: ${rel.errosVerificadorCtx || 0} · Discrepâncias: ${rel.discrepancias.length})`));
                [...(rel.errosParserExec || []), ...(rel.errosCamada1 || []), ...(rel.discrepancias || [])].slice(0, 12).forEach((it) => {
                    const rowA = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                    const idCmdIr = it.rotinaId || it.alvoId;
                    const uidRotA = String(idCmdIr || it.rotinaNome || it.alvoNome || '').replace(/\(\)\s*$/, '');
                    rowA.appendChild(dom('span', null, `• [${it.codigo || it.tipo || 'DIAG'}] ${uidRotA ? uidRotA + '()' : ''} L${it.linha || 1}: ${it.mensagem || ''}`));
                    if (idCmdIr) {
                        rowA.appendChild(ide._btnIde('➜ Abrir', '#991b1b', '#ffffff', () => {
                            ide.modoEditorComando = (typeof ide.obterModoEditorIdealPorMonitor === 'function') ? ide.obterModoEditorIdealPorMonitor() : 'split';
                            ide.abrirItemEmAba('editor_comando', idCmdIr, uidRotA + '()');
                        }));
                    }
                    bxAlert.appendChild(rowA);
                });
                box.appendChild(bxAlert);
            }

            /* ADR-112 / UX-95: Grade padronizada em IR/AST, WIT & Runtime — 1ª coluna UID (), 2ª Descrição (baixa prioridade), demais colunas automáticas */
            const linhasPipe = Object.keys(rel.porRotina || {}).map((idR) => {
                const r = rel.porRotina[idR] || {};
                const uidR = String(idR || r.rotinaId || r.rotinaNome || 'rotina').replace(/\(\)\s*$/, '');
                const descR = (r.rotinaNome && r.rotinaNome !== uidR) ? String(r.rotinaNome) : '';
                const qtdOpsR = r.unidadeIrAst ? (Number(r.unidadeIrAst.totalNos) || (Array.isArray(r.unidadeIrAst.instrucoes) ? r.unidadeIrAst.instrucoes.length : 0)) : 0;
                const qtdSupR = (r.verificacaoIr && r.verificacaoIr.totalSuperinstructions) || 0;
                const cfgInfo = r.analiseCfgSsa ? `${r.analiseCfgSsa.cfg.totalBlocos}BB · ${r.analiseCfgSsa.totalPhis}φ` : '-';
                const verOk = !r.verificacaoIr || r.verificacaoIr.ok;
                const errsRot = [...(rel.errosParserExec || []), ...(rel.errosCamada1 || []), ...(rel.discrepancias || [])].filter((e) => (e.rotinaId || e.alvoId) === idR);
                const diagR = {
                    qtdErros: errsRot.length + (verOk ? 0 : ((r.verificacaoIr && Array.isArray(r.verificacaoIr.erros)) ? r.verificacaoIr.erros.length : 1)),
                    qtdAvisos: 0,
                    total: errsRot.length + (verOk ? 0 : 1),
                    simbolo: (errsRot.length > 0 || !verOk) ? '⛔' : '',
                    cor: '#ef4444',
                    tooltip: errsRot.slice(0, 6).map((e) => `⛔ L${e.linha || 1}: ${e.mensagem || ''}`).join('\n')
                };
                const tdAc = dom('div', { display: 'inline-flex', gap: '3px', alignItems: 'center' });
                tdAc.appendChild(ide._microBtn('CFG', 'Ver CFG/SSA desta rotina', false, (ev) => { ev.stopPropagation(); this._rotinaSelecionadaId = idR; this._subModoGrafo = 'cfg'; this._abaAtiva = 'automatos'; ide.renderizar(); }, '#5eead4'));
                tdAc.appendChild(ide._microBtn('IR', 'Ver IR/AST desta rotina', false, (ev) => { ev.stopPropagation(); this._rotinaSelecionadaId = idR; this._abaAtiva = 'ir_ast'; ide.renderizar(); }, '#c4b5fd'));
                tdAc.appendChild(ide._microBtn('✎', 'Abrir no editor (Split/Condensado conforme monitor)', false, (ev) => {
                    ev.stopPropagation();
                    ide.modoEditorComando = (typeof ide.obterModoEditorIdealPorMonitor === 'function') ? ide.obterModoEditorIdealPorMonitor() : 'split';
                    ide.abrirItemEmAba('editor_comando', idR, uidR + '()');
                }, '#38bdf8'));

                return {
                    chave: idR,
                    bg: '#1e293b', borda: '#334155', bordaEsq: diagR.total > 0 ? '#ef4444' : '#34d399',
                    diag: diagR,
                    tooltip: `${uidR}()${descR ? '\n' + descR : ''}${diagR.tooltip ? '\n' + diagR.tooltip : ''}`,
                    onClick: () => {
                        ide.modoEditorComando = (typeof ide.obterModoEditorIdealPorMonitor === 'function') ? ide.obterModoEditorIdealPorMonitor() : 'split';
                        ide.abrirItemEmAba('editor_comando', idR, uidR + '()');
                    },
                    celulas: {
                        diag: ide._criarBotaoDiagnosticoSimbolo(diagR, () => {
                            ide.modoEditorComando = (typeof ide.obterModoEditorIdealPorMonitor === 'function') ? ide.obterModoEditorIdealPorMonitor() : 'split';
                            ide.abrirItemEmAba('editor_comando', idR, uidR + '()');
                        }),
                        uid: dom('strong', { color: diagR.total > 0 ? '#fca5a5' : '#f8fafc', fontFamily: 'Consolas, monospace' }, uidR + '()'),
                        descricao: descR,
                        passos: dom('span', { color: '#38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, String(Array.isArray(r.passosExecutaveis) ? r.passosExecutaveis.length : 0)),
                        tokAst: dom('span', { color: '#94a3b8', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, `${r.tokensTotal || 0}/${(r.resumoAst && r.resumoAst.totalNos) || 0}`),
                        cfg: dom('span', { color: '#5eead4', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, cfgInfo),
                        ir: dom('span', { color: '#c4b5fd', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, `${qtdOpsR} nós${qtdSupR > 0 ? ` · ${qtdSupR}sl` : ''}`),
                        wit: dom('span', { color: '#7dd3fc', fontFamily: 'Consolas, monospace', fontSize: '10.5px' }, `${(r.verificacaoIr && r.verificacaoIr.totalContratosWit) || 0} WIT · ${(r.verificacaoIr && r.verificacaoIr.totalFormulasReativas) || 0} Fx`),
                        verif: dom('span', { color: verOk && errsRot.length === 0 ? '#34d399' : '#f87171', fontFamily: 'Consolas, monospace', fontSize: '10.5px', fontWeight: '700' }, verOk && errsRot.length === 0 ? '✓ Seguro' : `⛔ ${diagR.qtdErros}`),
                        acoes: tdAc
                    }
                };
            });
            box.appendChild(ide._renderizarGradeEntidadesPadronizada({
                itens: linhasPipe,
                mostrarCabecalho: true,
                colunas: [
                    { id: 'diag', titulo: '', largura: '22px' },
                    { id: 'uid', titulo: 'UID ()', minCh: 14, maxCh: 30, obrigatoria: true },
                    { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 80, peso: 1.3 },
                    { id: 'passos', titulo: 'Passos', minCh: 6, maxCh: 8, alinhamento: 'right', obrigatoria: true },
                    { id: 'tokAst', titulo: 'Tokens/AST', minCh: 9, maxCh: 14, obrigatoria: true },
                    { id: 'cfg', titulo: 'CFG/SSA', minCh: 9, maxCh: 14, obrigatoria: true },
                    { id: 'ir', titulo: 'IR/AST + Slots', minCh: 10, maxCh: 18, obrigatoria: true },
                    { id: 'wit', titulo: 'WIT/Fx', minCh: 10, maxCh: 16, obrigatoria: true },
                    { id: 'verif', titulo: 'Verificador', minCh: 9, maxCh: 12, obrigatoria: true },
                    { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                ]
            }));
            return box;
        }

        /* Sub-aba 2: Autômatos (FSM), CFG (Blocos Básicos), SSA & DFG, Call Graph e AST Explorer */
        _renderizarAbaAutomatosCfgSsa(ctx, rel) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            const barModo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            const grpSub = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            [
                ['fsm', `🤖 Autômatos (${(rel.automatos || []).length})`],
                ['cfg', '🔀 CFG (Blocos Básicos)'],
                ['ssa_dfg', '🧬 SSA & DFG (Variáveis)'],
                ['callgraph', `📞 Call Graph (${rel.callGraph ? rel.callGraph.totalArestas : 0})`],
                ['ast', '🌳 AST Explorer']
            ].forEach(([mId, mRot]) => {
                grpSub.appendChild(ide._btnIde(mRot, this._subModoGrafo === mId ? '#0284c7' : '#1e293b', '#ffffff', () => {
                    this._subModoGrafo = mId;
                    ide.renderizar();
                }));
            });
            barModo.appendChild(grpSub);

            if (this._subModoGrafo !== 'fsm' && this._subModoGrafo !== 'callgraph') {
                const selR = document.createElement('select');
                selR.style.cssText = 'padding:3px 7px;border-radius:4px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:11px;';
                Object.keys(rel.porRotina || {}).forEach((idR) => {
                    const rc = rel.porRotina[idR];
                    const o = document.createElement('option');
                    o.value = idR; o.textContent = rc.rotinaNome + '()';
                    if (idR === this._rotinaSelecionadaId) o.selected = true;
                    selR.appendChild(o);
                });
                selR.addEventListener('change', () => { this._rotinaSelecionadaId = selR.value; ide.renderizar(); });
                barModo.appendChild(selR);
            }
            box.appendChild(barModo);

            const rcAt = rel.porRotina[this._rotinaSelecionadaId];
            const anCfg = rcAt && rcAt.analiseCfgSsa;

            if (this._subModoGrafo === 'fsm') {
                const listaFsm = Array.isArray(rel.automatos) ? rel.automatos : [];
                if (listaFsm.length === 0) {
                    box.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Nenhum autômato identificado.'));
                    return box;
                }
                const fsm = listaFsm.find((f) => f.id === this._automatoSelecionadoId) || listaFsm[0];
                const estVivoSw = this._telemetriaRemota && this._telemetriaRemota.automatoEstado && this._telemetriaRemota.automatoEstado.estado;
                const estAtual = this._estadoSimuladoFsm[fsm.id] || estVivoSw || fsm.estadoInicial;

                const barF = dom('div', { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
                const selFsm = document.createElement('select');
                selFsm.style.cssText = 'padding:4px 8px;border-radius:4px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:11px;';
                listaFsm.forEach((f) => {
                    const o = document.createElement('option');
                    o.value = f.id; o.textContent = `${f.nome} [${f.origem}] (${f.estados.length} est · ${f.transicoes.length} trans)`;
                    if (f.id === fsm.id) o.selected = true;
                    selFsm.appendChild(o);
                });
                selFsm.addEventListener('change', () => { this._automatoSelecionadoId = selFsm.value; ide.renderizar(); });
                barF.append(selFsm, dom('span', { padding: '2px 8px', borderRadius: '999px', background: '#0c4a6e', border: '1px solid #38bdf8', color: '#e0f2fe', fontSize: '10.5px', fontFamily: 'Consolas, monospace', fontWeight: '700' }, `● Estado: ${estAtual}`),
                    ide._btnIde('↺ Reset', '#1e293b', '#cbd5e1', () => { this._estadoSimuladoFsm[fsm.id] = fsm.estadoInicial; ide.renderizar(); }));
                box.appendChild(barF);

                const gridEst = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '5px', padding: '7px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px' });
                const corTipo = { inicial: '#38bdf8', primario: '#10b981', paralelo: '#f59e0b', erro: '#ef4444', final: '#a78bfa', normal: '#64748b' };
                fsm.estados.forEach((est) => {
                    const ativo = String(est.id).toLowerCase() === String(estAtual).toLowerCase();
                    const saidas = fsm.transicoes.filter((t) => t.de === est.id);
                    const cE = dom('div', {
                        padding: '5px 7px', borderRadius: '5px', cursor: 'pointer',
                        background: ativo ? '#1e3a8a' : '#0f172a',
                        border: '1px solid ' + (ativo ? '#38bdf8' : '#1e293b'),
                        borderLeft: '3px solid ' + (corTipo[est.tipo] || '#64748b')
                    });
                    cE.addEventListener('click', () => { this._estadoSimuladoFsm[fsm.id] = est.id; ide.renderizar(); });
                    cE.appendChild(dom('div', { color: ativo ? '#ffffff' : '#e2e8f0', fontSize: '10.5px', fontWeight: '700', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, (ativo ? '▶ ' : '') + est.rotulo));
                    cE.appendChild(dom('div', { color: '#94a3b8', fontSize: '9.5px', fontFamily: 'Consolas, monospace' }, `${est.tipo} · ${saidas.length} saída(s)`));
                    gridEst.appendChild(cE);
                });
                box.appendChild(gridEst);

                const transDoEst = fsm.transicoes.filter((t) => String(t.de).toLowerCase() === String(estAtual).toLowerCase());
                const boxTr = dom('div', { padding: '7px 9px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '4px' });
                boxTr.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11px' }, `Transições de "${estAtual}" (${transDoEst.length}/${fsm.transicoes.length})`));
                const wb = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
                transDoEst.forEach((tr) => wb.appendChild(ide._btnIde(`--(${tr.evento})--> ${tr.para}`, '#1e293b', '#bae6fd', () => { this._estadoSimuladoFsm[fsm.id] = tr.para; ide.renderizar(); })));
                if (transDoEst.length === 0) wb.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px' }, 'Estado terminal ou sem saídas diretas.'));
                boxTr.appendChild(wb);
                box.appendChild(boxTr);
                return box;
            }

            if (this._subModoGrafo === 'cfg') {
                if (!anCfg || !anCfg.cfg || !Array.isArray(anCfg.cfg.blocos) || anCfg.cfg.blocos.length === 0) {
                    box.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Sem blocos básicos CFG para a rotina selecionada.'));
                    return box;
                }
                const lp = anCfg.automatosLexerParser;
                box.appendChild(dom('div', { padding: '5px 8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#7dd3fc' },
                    `CFG: ${anCfg.cfg.totalBlocos} Blocos Básicos · ${anCfg.cfg.totalArestas} Arestas | Lexer DFA: ${lp.lexerDfa.tokensReconhecidos} tokens | Parser PDA: ${lp.parserPda.modo} (${lp.parserPda.nosAst} nós)`));

                const gridBb = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '6px' });
                const corBb = { entrada: '#38bdf8', saida: '#a78bfa', erro: '#ef4444', paralelo: '#f59e0b', normal: '#10b981' };
                anCfg.cfg.blocos.forEach((b) => {
                    const cardB = dom('div', {
                        padding: '6px 8px', background: '#0b1120', border: '1px solid #1e293b',
                        borderTop: '3px solid ' + (corBb[b.tipo] || '#64748b'), borderRadius: '6px',
                        display: 'flex', flexDirection: 'column', gap: '4px', fontFamily: 'Consolas, monospace'
                    });
                    const cabB = dom('div', { display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: '700', color: '#f8fafc' });
                    cabB.append(dom('span', null, `${b.id} [${b.rotulo || b.tipo || 'bloco'}]`), dom('span', { color: '#94a3b8' }, `L${b.linha || 0}`));
                    cardB.appendChild(cabB);
                    const preB = dom('pre', { margin: '0', padding: '4px', background: '#020617', borderRadius: '4px', fontSize: '9.5px', color: '#cbd5e1', maxHeight: '120px', overflow: 'auto' },
                        (b.instrucoes || []).map((x) => typeof x === 'string' ? x : `${String(x.noId || x.pc || 0).padStart(3, '0')} ${x.tipoNo || x.op || ''}`).join('\n') || '; (vazio)');
                    cardB.appendChild(preB);
                    const saB = anCfg.cfg.arestas.filter((ar) => ar.de === b.id);
                    cardB.appendChild(dom('div', { fontSize: '9.5px', color: '#38bdf8' }, saB.length > 0 ? ('→ ' + saB.map((ar) => `${ar.para} (${ar.rotulo})`).join(' · ')) : '■ FIM'));
                    gridBb.appendChild(cardB);
                });
                box.appendChild(gridBb);
                return box;
            }

            if (this._subModoGrafo === 'ssa_dfg') {
                if (!anCfg) { box.appendChild(dom('div', { padding: '10px', color: '#94a3b8' }, 'Sem análise SSA/DFG disponível.')); return box; }
                const split = dom('div', { display: 'grid', gridTemplateColumns: 'minmax(260px, 1.2fr) minmax(260px, 1fr)', gap: '8px' });
                const bxDfg = dom('div', { padding: '8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '360px', overflowY: 'auto' });
                bxDfg.appendChild(dom('strong', { color: '#5eead4', fontSize: '11px' }, `🧬 DFG — Fluxo & Mutação de Variáveis (${anCfg.totalVariaveis} vars · ${anCfg.totalPhis} nós φ)`));
                (anCfg.dfg || []).forEach((v) => {
                    const rowV = dom('div', { padding: '4px 6px', background: '#020617', borderRadius: '4px', borderLeft: '2px solid #38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10px' });
                    rowV.appendChild(dom('div', { color: '#f8fafc', fontWeight: '700' }, `$${v.variavel} : ${v.tipoInferido}  (v0..v${v.versoes})`));
                    rowV.appendChild(dom('div', { color: '#94a3b8' }, `defs=${(v.defs || []).length} · uses=${(v.uses || []).length} · phi=${(v.phis || []).length}`));
                    bxDfg.appendChild(rowV);
                });
                const preSsa = dom('pre', { margin: '0', padding: '8px', background: '#020617', border: '1px solid #1e293b', borderRadius: '6px', color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10px', maxHeight: '360px', overflow: 'auto' },
                    (anCfg.ssa || []).map((s) => `${s.blocoId.padEnd(4)} ${s.ehPhi ? 'φ ' : '  '}${s.ssa}`).join('\n') || '; Vazio');
                split.append(bxDfg, preSsa);
                box.appendChild(split);
                return box;
            }

            if (this._subModoGrafo === 'callgraph') {
                const cg = rel.callGraph || { nos: [], arestas: [] };
                box.appendChild(dom('div', { padding: '6px 8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#c4b5fd' },
                    `📞 Call Graph do Contexto: ${(cg && cg.nos ? cg.nos.length : 0)} nós (rotinas/eventos/FFI) · ${(cg && cg.arestas ? cg.arestas.length : 0)} chamadas`));
                const lstCg = dom('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '4px', maxHeight: '340px', overflowY: 'auto' });
                const corAr = { evento: '#34d399', subrotina: '#38bdf8', espera: '#fbbf24', ffi: '#c4b5fd' };
                cg.arestas.forEach((ar) => {
                    lstCg.appendChild(dom('div', {
                        padding: '4px 7px', background: '#0b1120', border: '1px solid #1e293b',
                        borderLeft: '3px solid ' + (corAr[ar.tipo] || '#64748b'), borderRadius: '4px',
                        fontFamily: 'Consolas, monospace', fontSize: '10px', color: '#e2e8f0'
                    }, `${ar.de}  --[${ar.tipo}]-->  ${ar.para}`));
                });
                box.appendChild(lstCg);
                return box;
            }

            /* AST Explorer Interativo */
            const astObj = rcAt && rcAt.ast;
            const bxAst = dom('div', { padding: '8px', background: '#020617', border: '1px solid #1e293b', borderRadius: '6px', maxHeight: '380px', overflow: 'auto', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
            const renderNoAst = (no, prof = 0) => {
                if (!no || typeof no !== 'object' || prof > 10) return dom('span', { color: '#64748b' }, String(no));
                const det = document.createElement('details');
                if (prof < 2) det.open = true;
                det.style.marginLeft = (prof > 0 ? 12 : 0) + 'px';
                const sum = document.createElement('summary');
                sum.style.cssText = 'cursor:pointer;color:#7dd3fc;padding:1px 0;';
                const locT = (no.loc && no.loc.linha) ? ` [L${no.loc.linha}:${no.loc.coluna || 1}]` : '';
                const extraT = no.nome ? ` "${no.nome}"` : (no.operador ? ` (${no.operador})` : (no.valor !== undefined && typeof no.valor !== 'object' ? ` = ${JSON.stringify(no.valor)}` : ''));
                sum.textContent = `${no.tipoNo || 'No'}${extraT}${locT}`;
                det.appendChild(sum);
                Object.keys(no).forEach((k) => {
                    if (k === 'tipoNo' || k === 'loc' || k === 'metadados') return;
                    const v = no[k];
                    if (Array.isArray(v)) {
                        v.forEach((it) => { if (it && typeof it === 'object' && it.tipoNo) det.appendChild(renderNoAst(it, prof + 1)); });
                    } else if (v && typeof v === 'object' && v.tipoNo) {
                        det.appendChild(renderNoAst(v, prof + 1));
                    }
                });
                return det;
            };
            if (astObj) bxAst.appendChild(renderNoAst(astObj, 0));
            else bxAst.appendChild(dom('span', { color: '#94a3b8' }, 'Sem AST disponível para esta rotina.'));
            box.appendChild(bxAst);
            return box;
        }

        /* Sub-aba 3: IR Tipada Nível 2 / AST Normalizada + Depurador Ao Vivo na Aba + Modo 1/2 + REPL */
        _renderizarAbaIrAstMotorRepl(ctx, rel) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });
            const idsRot = Object.keys(rel.porRotina || {});

            const bar = dom('div', { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
            bar.appendChild(dom('span', { fontSize: '11px', color: '#94a3b8', fontWeight: '700' }, 'Rotina:'));
            const selR = document.createElement('select');
            selR.style.cssText = 'padding:4px 8px;border-radius:4px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:11px;';
            idsRot.forEach((idR) => {
                const rc = rel.porRotina[idR];
                const o = document.createElement('option');
                o.value = idR; o.textContent = `${rc.rotinaNome}() · ${rc.unidadeIrAst ? (rc.unidadeIrAst.totalNos || 0) : 0} nós IR`;
                if (idR === this._rotinaSelecionadaId) o.selected = true;
                selR.appendChild(o);
            });
            selR.addEventListener('change', () => { this._rotinaSelecionadaId = selR.value; this._resultadoSandboxVm = null; this._indicePassoVm = 0; ide.renderizar(); });
            bar.appendChild(selR);

            const rcAt = rel.porRotina[this._rotinaSelecionadaId];
            if (rcAt && rcAt.unidadeIrAst) {
                const verOk = !rcAt.verificacaoIr || rcAt.verificacaoIr.ok;
                bar.appendChild(dom('span', {
                    padding: '2px 7px', borderRadius: '4px', fontSize: '10px', fontFamily: 'Consolas, monospace', fontWeight: '700',
                    background: verOk ? '#064e3b' : '#7f1d1d', color: verOk ? '#a7f3d0' : '#fecaca'
                }, verOk ? `✓ Verifier OK · prof≤${(rcAt.verificacaoIr && rcAt.verificacaoIr.profundidadeMaxima) || 0} · ${(rcAt.verificacaoIr && rcAt.verificacaoIr.totalSlotsLocais) || 0} slots · ${(rcAt.verificacaoIr && rcAt.verificacaoIr.totalContratosWit) || 0} WIT` : `⛔ Verifier (${rcAt.verificacaoIr.erros.length})`));

                bar.appendChild(ide._btnIde('▶ Modo 1: Totalmente Interpretado', '#059669', '#ffffff', async () => {
                    const pacV = ide._obterPacoteVariaveisContexto(ctx);
                    this._resultadoSandboxVm = await this._pipeline.executarIrAstEmSandbox(rcAt.unidadeIrAst, (pacV && pacV.escalares) || {}, { contextoId: ctx.id, modoExecucao: 'modo1_interpretado', capturarTrilha: true });
                    this._indicePassoVm = 0;
                    ide.renderizar();
                }));
                bar.appendChild(ide._btnIde('⚡ Modo 2: Híbrido (Tiered V8 CWS-Safe)', '#7c3aed', '#ffffff', async () => {
                    const pacV = ide._obterPacoteVariaveisContexto(ctx);
                    this._resultadoSandboxVm = await this._pipeline.executarIrAstEmSandbox(rcAt.unidadeIrAst, (pacV && pacV.escalares) || {}, { contextoId: ctx.id, modoExecucao: 'modo2_hibrido' });
                    this._indicePassoVm = 0;
                    ide.renderizar();
                }));

                if (rcAt.unidadeIrAst) {
                    if (rcAt.unidadeIrAst && rcAt.unidadeIrAst.codigoJsTranspilado) {
                    bar.appendChild(ide._btnIde('⬇ .mjs (JS V8)', '#4c1d95', '#e9d5ff', () => {
                        const blobJs = new Blob([rcAt.unidadeIrAst.codigoJsTranspilado], { type: 'text/javascript;charset=utf-8' });
                        const uJs = URL.createObjectURL(blobJs);
                        const aJs = document.createElement('a'); aJs.href = uJs; aJs.download = `${rcAt.rotinaId}.mjs`;
                        document.body.appendChild(aJs); aJs.click(); document.body.removeChild(aJs); URL.revokeObjectURL(uJs);
                    }));
                }
                bar.appendChild(ide._btnIde('⬇ .ir.json (AST)', '#1e3a8a', '#bfdbfe', () => {
                        const blob = new Blob([JSON.stringify(rcAt.unidadeIrAst, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url; a.download = `${rcAt.rotinaId}.ir.json`;
                        document.body.appendChild(a); a.click(); document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                    }));
                }
            }
            box.appendChild(bar);

            /* ADR-060: Depurador Remoto Ao Vivo na Aba Web Ativa (Executar / Passo a Passo / Pausar / Continuar / Parar + Variáveis em Tempo Real) */
            if (rcAt && rcAt.unidadeIrAst) {
                const stDbg = this._debugRemoto;
                const boxLive = dom('div', {
                    padding: '6px 8px', background: '#0b1120', border: '1px solid #1e3a8a', borderRadius: '6px',
                    display: 'flex', flexDirection: 'column', gap: '5px', fontFamily: 'Consolas, monospace', fontSize: '10.5px'
                });
                const linLive = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                linLive.appendChild(dom('strong', { color: '#60a5fa', marginRight: '4px' }, '🌐 Aba Ativa:'));
                linLive.appendChild(ide._btnIde('▶ Executar na Aba', '#0e639c', '#ffffff', async () => {
                    const IntRun = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
                    if (IntRun && typeof IntRun.auditarContratoContexto === 'function') {
                        const rRun = IntRun.auditarContratoContexto(ctx);
                        if (!rRun.ok) {
                        const msgBloq = `Bloqueado pelo Contrato Universal antes da execução (${rRun.erros.length} erro(s)): ${rRun.erros[0].mensagem}`;
                        stDbg.status = '⚠ ' + msgBloq;
                        if (typeof ide.notificarCentral === 'function') {
                            ide.notificarCentral('erro', msgBloq, { origem: 'executar_aba', codigo: 'CONTRATO_EXEC_ABA', contextoId: ctx && ctx.id });
                        } else {
                            ide.avisoTexto = '⚠ ' + msgBloq; ide.avisoTipo = 'erro'; ide.renderizar();
                        }
                        if (rRun.erros.length > 1 && typeof ide.abrirModalDiagnosticosCamada1 === 'function') {
                            ide.abrirModalDiagnosticosCamada1({ valido: false, erros: rRun.erros.map((e) => ({ linha: 1, codigo: 'CONTRATO', mensagem: `[${e.local}.${e.campo}] ${e.mensagem}` })), avisos: rRun.avisos || [] }, 'executar');
                        }
                        return;
                    }
                    }
                    stDbg.log = []; stDbg.status = '▶ Enviando para aba ativa...';
                    const pacV = ide._obterPacoteVariaveisContexto(ctx);
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_RUN_AST', contextoId: ctx.id, unidadeIrAst: rcAt.unidadeIrAst, debugMode: false, modoExecucao: 'modo2_hibrido', variaveisIniciais: (pacV && pacV.escalares) || {} });
                    ide.renderizar();
                }));
                linLive.appendChild(ide._btnIde('🐞 Depurar Passo a Passo', '#895503', '#ffffff', async () => {
                    stDbg.log = []; stDbg.ativo = true; stDbg.pausado = true; stDbg.status = '🐞 Iniciando depuração passo a passo na aba ativa...';
                    const pacV = ide._obterPacoteVariaveisContexto(ctx);
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_RUN_AST', contextoId: ctx.id, unidadeIrAst: rcAt.unidadeIrAst, debugMode: true, modoExecucao: 'modo1_interpretado', variaveisIniciais: (pacV && pacV.escalares) || {} });
                    ide.renderizar();
                }));
                linLive.appendChild(ide._btnIde('⏮ Voltar', '#5b21b6', '#f5f3ff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_STEP_BACK' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('↻ Repetir', '#5b21b6', '#f5f3ff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_REPEAT_STEP' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('⏭ Linha Inteira', '#1d4ed8', '#ffffff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_STEP_OVER' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('⬇ Entrar', '#b45309', '#ffffff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_STEP_INTO' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('⬆ Sair', '#0369a1', '#ffffff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_STEP_OUT' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('⏸ Pausar', '#334155', '#e2e8f0', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_PAUSE' });
                }, !stDbg.ativo || stDbg.pausado));
                linLive.appendChild(ide._btnIde('▶ Continuar', '#047857', '#ffffff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_RESUME' });
                }, !stDbg.pausado));
                linLive.appendChild(ide._btnIde('⏹ Parar', '#991b1b', '#ffffff', async () => {
                    await this._enviarComandoDebugAbaAtiva({ acao: 'AUTOMATE_DEBUG_STOP' });
                    stDbg.ativo = false; stDbg.pausado = false; stDbg.status = '⏹ Execução interrompida.'; ide.renderizar();
                }, !stDbg.ativo));
                linLive.appendChild(dom('span', { marginLeft: 'auto', color: '#4fc1ff', fontSize: '10px' }, stDbg.status));
                boxLive.appendChild(linLive);
                const ksLive = Object.keys(stDbg.variaveis || {});
                if (ksLive.length > 0 || stDbg.log.length > 0) {
                    const preLive = dom('pre', { margin: '0', padding: '5px 7px', background: '#020617', borderRadius: '4px', color: '#4ec9b0', fontSize: '9.5px', maxHeight: '105px', overflow: 'auto', whiteSpace: 'pre-wrap' },
                        (ksLive.length > 0 ? 'Variáveis ao vivo: ' + JSON.stringify(stDbg.variaveis) + '\n' : '') + (stDbg.log.slice(0, 6).join('\n')));
                    boxLive.appendChild(preLive);
                }
                box.appendChild(boxLive);
            }

            /* Painel de Depuração Passo a Passo + REPL Seguro sobre o estado da VM */
            let varsParaRepl = {};
            if (this._resultadoSandboxVm) {
                const rv = this._resultadoSandboxVm;
                const trilha = Array.isArray(rv.trilhaExecucao) ? rv.trilhaExecucao : [];
                const idxP = Math.max(0, Math.min(this._indicePassoVm, Math.max(0, trilha.length - 1)));
                const snapP = trilha[idxP] || null;
                varsParaRepl = (snapP && snapP.vars) ? snapP.vars : (rv.variaveis || {});

                const boxVmDbg = dom('div', {
                    padding: '7px 9px', borderRadius: '6px', fontFamily: 'Consolas, monospace', fontSize: '10.5px',
                    background: rv.ok ? '#052e16' : '#450a0a',
                    border: '1px solid ' + (rv.ok ? '#10b981' : '#ef4444'),
                    color: rv.ok ? '#a7f3d0' : '#fecaca',
                    display: 'flex', flexDirection: 'column', gap: '5px'
                });
                const linTopVm = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                linTopVm.appendChild(dom('strong', null, rv.ok
                    ? `✓ ${rv.modo === 'modo2_hibrido' ? `Modo 2 Híbrido (promo V8: ${(rv.tiered && rv.tiered.promocoesHibridas) || 0})` : 'Modo 1 Totalmente Interpretado'} executou ${rv.passosExecutados} passo(s) em ${rv.duracaoMs}ms · Retorno: ${JSON.stringify(rv.resultado)}`
                    : `⛔ VM interrompeu (${rv.passosExecutados} ops): ${rv.erro}`));
                if (trilha.length > 0) {
                    const navVm = dom('div', { display: 'inline-flex', gap: '3px', alignItems: 'center' });
                    navVm.appendChild(ide._btnIde('⏮', '#1e293b', '#e2e8f0', () => { this._indicePassoVm = 0; ide.renderizar(); }, idxP <= 0));
                    navVm.appendChild(ide._btnIde('◀ Passo', '#1e293b', '#e2e8f0', () => { this._indicePassoVm = Math.max(0, idxP - 1); ide.renderizar(); }, idxP <= 0));
                    navVm.appendChild(dom('span', { color: '#fbbf24', fontWeight: '700', padding: '0 4px' }, `Step ${idxP + 1}/${trilha.length}`));
                    navVm.appendChild(ide._btnIde('Passo ▶', '#1e293b', '#e2e8f0', () => { this._indicePassoVm = Math.min(trilha.length - 1, idxP + 1); ide.renderizar(); }, idxP >= trilha.length - 1));
                    navVm.appendChild(ide._btnIde('⏭', '#1e293b', '#e2e8f0', () => { this._indicePassoVm = trilha.length - 1; ide.renderizar(); }, idxP >= trilha.length - 1));
                    linTopVm.appendChild(navVm);
                }
                boxVmDbg.appendChild(linTopVm);
                if (snapP) {
                    boxVmDbg.appendChild(dom('div', { color: '#e0f2fe', fontSize: '10px' },
                        `▶ Nó #${String(snapP.noId || snapP.passo || 0).padStart(3, '0')} [L${snapP.linha || 0}]: ${snapP.tipoNo || snapP.op || '?'} <${snapP.especializacao || 'GENERICO'}>`));
                    const ksV = Object.keys(snapP.vars || {}).slice(0, 12);
                    if (ksV.length > 0) {
                        boxVmDbg.appendChild(dom('div', { color: '#fde68a', fontSize: '10px', overflowWrap: 'anywhere' },
                            'Variáveis no passo: ' + ksV.map((k) => `$${k}=${JSON.stringify(snapP.vars[k])}`).join(' · ')));
                    }
                }
                box.appendChild(boxVmDbg);
            } else {
                const pacV0 = ide._obterPacoteVariaveisContexto(ctx);
                varsParaRepl = (pacV0 && pacV0.escalares) || {};
            }

            /* REPL Integrado Seguro (avalia expressões Marca no contexto pausado sem eval) */
            const boxRepl = dom('div', { padding: '6px 8px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '4px' });
            const linRepl = dom('div', { display: 'flex', gap: '5px', alignItems: 'center' });
            linRepl.appendChild(dom('span', { color: '#34d399', fontFamily: 'Consolas, monospace', fontWeight: '700', fontSize: '11px' }, 'REPL >'));
            const inpRepl = dom('input', { flex: '1', padding: '3px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontFamily: 'Consolas, monospace', fontSize: '11px' });
            inpRepl.placeholder = 'Avalie expressão segura no contexto (ex.: Concat("Ctx: ", $v_CFGSelecionar) ou 10 + 32)...';
            inpRepl.value = this._replExpressao;
            inpRepl.dataset.ideFocusId = 'repl-vm-input';
            inpRepl.addEventListener('input', () => { this._replExpressao = inpRepl.value; });
            const replHelpBar = dom('div', { fontSize: '10px', fontFamily: 'Consolas, monospace', color: '#94a3b8', minHeight: '16px' }, '💡 REPL aceita expressões Marca e pipelines Pipe (`|`, `|>`, `-> $Var`, `??`) — Ctrl+Espaço abre 592 funções.');
            const IntRepl = (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) || null;
            const ctrlReplInt = (IntRepl && typeof IntRepl.anexar === 'function')
                ? IntRepl.anexar(inpRepl, {
                    container: boxRepl,
                    helpBar: replHelpBar,
                    validarTempoReal: false,
                    obterIdioma: () => ide.idiomaCodigoAutomate || 'pt_BR',
                    obterVariaveis: () => Object.keys(varsParaRepl || {}).map((k) => '$' + k),
                    aoAlterar: (nv) => { this._replExpressao = nv; }
                })
                : null;
            const executarRepl = async () => {
                const expr = String(this._replExpressao || '').trim();
                if (!expr) return;
                const Av = (typeof window !== 'undefined' && window.JusGovJsTsAvaliador) || null;
                const PipeAsync = (typeof window !== 'undefined' && window.JusGovMarcaPipeAsync) || null;
                let saida = '';
                try {
                    const parecePipe = /(?:^|[^|])\|(?:>|\s*[+-]?[A-Za-zÀ-ÿ_0-9=<>!])/.test(expr) || expr.includes('-> $');
                    if (parecePipe && PipeAsync && typeof PipeAsync.avaliarPipelineAsync === 'function') {
                        const rP = await PipeAsync.avaliarPipelineAsync(expr, undefined, { variaveis: Object.assign({}, varsParaRepl) });
                        saida = `${JSON.stringify(rP)} (${typeof rP})`;
                    } else {
                        if (!Av) throw new Error('Avaliador AST seguro indisponível.');
                        const r = Av.avaliarExpressao(expr, { locais: varsParaRepl, contextoThis: varsParaRepl, resolverVar: (n) => varsParaRepl[String(n || '').replace(/^\$/, '')] });
                        saida = `${JSON.stringify(r)} (${typeof r})`;
                    }
                } catch (eR) {
                    saida = '⛔ ' + String((eR && eR.message) || eR);
                }
                this._replHistorico.unshift({ expr, saida });
                if (this._replHistorico.length > 8) this._replHistorico.length = 8;
                ide.renderizar();
            };
            inpRepl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); executarRepl(); } });
            const btnWizRepl = ide._btnIde('🪄', '#5b21b6', '#f5f3ff', () => { if (ctrlReplInt) ctrlReplInt.abrirWizard(); });
            btnWizRepl.title = 'Abrir Wizard de Fórmulas (90 Categorias / 592 Funções)';
            linRepl.append(inpRepl, btnWizRepl, ide._btnIde('▶ Avaliar', '#0284c7', '#ffffff', executarRepl));
            boxRepl.append(linRepl, replHelpBar);
            if (this._replHistorico.length > 0) {
                this._replHistorico.slice(0, 4).forEach((h) => {
                    boxRepl.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10px', color: '#cbd5e1' }, `> ${h.expr}  =>  ${h.saida}`));
                });
            }
            box.appendChild(boxRepl);

            if (rcAt && rcAt.unidadeIrAst) {
                const gradeBc = dom('div', { display: 'grid', gridTemplateColumns: 'minmax(280px, 1.5fr) minmax(240px, 1fr)', gap: '8px' });
                const preAsm = dom('pre', {
                    margin: '0', padding: '8px', background: '#020617', border: '1px solid #1e293b', borderRadius: '6px',
                    color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10px', maxHeight: '340px', overflow: 'auto', whiteSpace: 'pre'
                }, rcAt.disassembly || '; Sem instruções.');

                const colDir = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '340px', overflowY: 'auto' });
                const boxConst = dom('div', { padding: '7px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '3px' });
                const ot = rcAt.unidadeIrAst.otimizacao || {};
                boxConst.appendChild(dom('strong', { color: '#fbbf24', fontSize: '10.5px' }, `🧬 Slots Locais O(1) (${(rcAt.unidadeIrAst && rcAt.unidadeIrAst.slotsLocais ? rcAt.unidadeIrAst.slotsLocais.length : 0)}) · Otim AOT: -${ot.removidos || 0} nós · ANF: ${ot.anfElevacoes || 0} · CSE: ${ot.cseEliminadas || 0} · WIT: ${(rcAt.unidadeIrAst && rcAt.unidadeIrAst.contratosWitUsados ? rcAt.unidadeIrAst.contratosWitUsados.length : 0)}`));
                ((rcAt.unidadeIrAst && rcAt.unidadeIrAst.slotsLocais) || []).slice(0, 12).forEach((sl, ic) => {
                    boxConst.appendChild(dom('div', { fontSize: '9.5px', fontFamily: 'Consolas, monospace', color: '#7dd3fc' }, `slot[${ic}]: $${sl}`));
                });
                ((rcAt.unidadeIrAst && rcAt.unidadeIrAst.contratosWitUsados) || []).slice(0, 12).forEach((wFn) => {
                    boxConst.appendChild(dom('div', { fontSize: '9.5px', fontFamily: 'Consolas, monospace', color: '#a7f3d0' }, `WIT import: ${wFn}()`));
                });
                colDir.appendChild(boxConst);

                if (rcAt.unidadeIrAst && rcAt.unidadeIrAst.codigoJsTranspilado) {
                    const boxJs = dom('div', { padding: '7px', background: '#020617', border: '1px solid #1e293b', borderRadius: '6px' });
                    boxJs.appendChild(dom('strong', { color: '#c4b5fd', fontSize: '10.5px', display: 'block', marginBottom: '4px' }, `⚡ Preview JS ES2022 Transpilado (Modo 2 Híbrido V8 · ${rcAt.unidadeIrAst.nosPurosCandidatos || 0} subárvore(s) pura(s))`));
                    boxJs.appendChild(dom('pre', { margin: '0', color: '#a7f3d0', fontFamily: 'Consolas, monospace', fontSize: '9px', maxHeight: '160px', overflow: 'auto', whiteSpace: 'pre' }, rcAt.unidadeIrAst.codigoJsTranspilado));
                    colDir.appendChild(boxJs);
                }
                gradeBc.append(preAsm, colDir);
                box.appendChild(gradeBc);
            }
            return box;
        }

        /* Sub-aba 4: Profiler (Hot Spots), Inline Cache, Mestre-Escravo e Capacidades Chrome/Firefox */
        _renderizarAbaProfilerParalelo(ctx, rel) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });

            /* 1) Profiler & Inline Cache da última execução da VM */
            const prof = this._resultadoSandboxVm && this._resultadoSandboxVm.profiler;
            const bxProf = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '5px' });
            bxProf.appendChild(dom('strong', { color: '#fbbf24', fontSize: '11.5px' }, '📈 Profiler em Tempo Real (Hot Spots) & Inline Caching'));
            if (!prof) {
                bxProf.appendChild(dom('div', { color: '#94a3b8', fontSize: '11px' }, 'Clique em "▶ Executar no Modo 1 AST / Modo 2 V8/AST" na aba IR/AST & Modo 1 AST / Modo 2 V8 (ou rode um Isolate) para coletar Hot Spots e taxa de acerto do Inline Cache.'));
            } else {
                const ic = prof.especializacaoTruffle || prof.inlineCache || { sites: 0, monomorficos: 0, polimorficos: 0, megamorficos: 0, hits: 0, misses: 0, hitRatePct: 100 };
                const trd = this._resultadoSandboxVm && this._resultadoSandboxVm.tiered;
                if (trd) bxProf.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#a7f3d0' }, `Modo Híbrido (Tiered V8 CWS-Safe): promoções=${trd.promocoesHibridas || 0} · execuções V8=${trd.execucoesV8Diretas || 0} · bailouts=${trd.bailoutsParaCamada1 || 0}`));
                bxProf.appendChild(dom('div', { fontFamily: 'Consolas, monospace', fontSize: '10.5px', color: '#7dd3fc' },
                    `Inline Cache: ${ic.sites} site(s) · Mono=${ic.monomorficos} · Poli=${ic.polimorficos} · Mega=${ic.megamorficos} · Hit-Rate=${ic.hitRatePct}% (${ic.hits} hits / ${ic.misses} misses)`));
                const maxExec = Math.max(1, ...((prof.hotSpots || []).map((h) => h.execucoes)));
                (prof.hotSpots || []).slice(0, 8).forEach((hs) => {
                    const rowH = dom('div', { display: 'grid', gridTemplateColumns: '150px 1fr 65px', gap: '6px', alignItems: 'center', fontFamily: 'Consolas, monospace', fontSize: '10px' });
                    rowH.appendChild(dom('span', { color: '#e2e8f0' }, `Nó #${String(hs.noId || hs.pc || 0).padStart(3, '0')} [L${hs.linha || 0}] ${hs.tipoNo || hs.op || ''}`));
                    const trilho = dom('div', { height: '7px', background: '#020617', borderRadius: '4px', overflow: 'hidden' });
                    trilho.appendChild(dom('div', { width: `${Math.round((hs.execucoes / maxExec) * 100)}%`, height: '100%', background: '#f59e0b' }));
                    rowH.append(trilho, dom('span', { color: '#fbbf24', textAlign: 'right' }, `${hs.execucoes}×`));
                    bxProf.appendChild(rowH);
                });
            }
            box.appendChild(bxProf);

            /* 2) Coordenador Paralelo Mestre-Escravo */
            const snapRemoto = this._telemetriaRemota && this._telemetriaRemota.mestreEscravo;
            const snapLocal = this._coordDemo ? this._coordDemo.obterSnapshot() : null;
            const snap = (snapRemoto && (snapRemoto.escravos || []).length > 0) ? snapRemoto : snapLocal;

            const bxME = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const barME = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            barME.appendChild(dom('strong', { color: '#38bdf8', fontSize: '11.5px', fontFamily: 'Consolas, monospace' },
                `👑 Paralelismo Mestre-Escravo: ${snap ? snap.estadoMestre : 'OCIOSO'} · Ativos: ${snap ? snap.escravosAtivos : 0}/${snap ? snap.maxEscravos : 8}`));
            const btsME = dom('div', { display: 'flex', gap: '4px' });
            btsME.appendChild(ide._btnIde('▶ Simular allSettled', '#059669', '#ffffff', async () => {
                if (!this._coordDemo) return;
                const u = this._coordDemo.assinarObservador(() => { if (ide.visaoAtual && ide.visaoAtual.tipo === 'pipeline_compilador') ide.renderizar(); });
                await this._coordDemo.simularLoteDemonstracao(ctx.id, 'allSettled');
                u(); ide.renderizar();
            }));
            btsME.appendChild(ide._btnIde('⚡ Simular race', '#b45309', '#ffffff', async () => {
                if (!this._coordDemo) return;
                const u = this._coordDemo.assinarObservador(() => { if (ide.visaoAtual && ide.visaoAtual.tipo === 'pipeline_compilador') ide.renderizar(); });
                await this._coordDemo.simularLoteDemonstracao(ctx.id, 'race');
                u(); ide.renderizar();
            }));
            barME.appendChild(btsME);
            bxME.appendChild(barME);

            const escravos = (snap && Array.isArray(snap.escravos)) ? snap.escravos : [];
            if (escravos.length === 0) {
                bxME.appendChild(dom('div', { color: '#94a3b8', fontSize: '11px' }, 'Nenhum worker registrado ainda. Rode um bloco parallel ou clique nos simuladores acima.'));
            } else {
                escravos.slice(0, 10).forEach((w) => {
                    const corW = w.estado === 'CONCLUIDO' ? '#10b981' : (w.estado === 'ERRO' ? '#ef4444' : (w.estado === 'CANCELADO' ? '#f59e0b' : '#38bdf8'));
                    const rowW = dom('div', { display: 'grid', gridTemplateColumns: '165px 100px 1fr 56px', gap: '6px', alignItems: 'center', padding: '4px 7px', background: '#0b1120', borderLeft: '3px solid ' + corW, borderRadius: '4px', fontFamily: 'Consolas, monospace', fontSize: '10px' });
                    rowW.append(dom('strong', { color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, w.nome || w.escravoId), dom('span', { color: corW, fontWeight: '700' }, w.estado), dom('span', { color: '#94a3b8' }, `${w.progressoPct || 0}% · ${w.etapaAtual || ''}`), dom('span', { color: '#94a3b8', textAlign: 'right' }, `${w.duracaoMs || 0}ms`));
                    bxME.appendChild(rowW);
                });
            }
            box.appendChild(bxME);

            /* 3) Matriz de Portabilidade & Primitivas Web (Chrome MV3 / Firefox WebExtensions) */
            if (this._hypervisor) {
                const env = this._hypervisor.obterAdaptadorNavegador();
                const bxEnv = dom('div', { padding: '8px 10px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '4px' });
                bxEnv.appendChild(dom('strong', { color: '#34d399', fontSize: '11px' }, `🌐 Ambiente WebExtension Detectado: ${env.navegador} (${env.apiNamespace})`));
                const chipsEnv = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
                Object.keys(env.suporte || {}).forEach((k) => {
                    const okK = Boolean(env.suporte[k]);
                    chipsEnv.appendChild(dom('span', {
                        padding: '2px 6px', borderRadius: '4px', fontFamily: 'Consolas, monospace', fontSize: '9.5px',
                        background: okK ? '#064e3b' : '#1e293b', color: okK ? '#a7f3d0' : '#94a3b8'
                    }, `${okK ? '✓' : '○'} ${k}`));
                });
                bxEnv.appendChild(chipsEnv);
                box.appendChild(bxEnv);
            }
            void rel;
            return box;
        }

        /* Sub-aba 5: Isolates, Hypervisor (Capabilities / Snapshots) e Console Inspector Protocol (JSON-RPC) */
        _renderizarAbaIsolatesInspector(ctx, rel) {
            const ide = this.ide;
            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px' });
            const hyp = this._hypervisor;
            const rcAt = rel.porRotina[this._rotinaSelecionadaId];

            if (hyp) {
                const bxIso = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                const barI = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                barI.appendChild(dom('strong', { color: '#7dd3fc', fontSize: '11.5px' }, `🛡️ Hypervisor de Isolates / Realms (${hyp.listarIsolates().length} instâncias · ${hyp.listarSnapshots().length} snapshots)`));
                barI.appendChild(ide._btnIde('+ Spawn Isolate', '#059669', '#ffffff', () => {
                    const pacV = ide._obterPacoteVariaveisContexto(ctx);
                    hyp.spawnIsolate({ nome: `${ctx.id}_iso`, contextoId: ctx.id, variaveisIniciais: (pacV && pacV.escalares) || {} });
                    ide.renderizar();
                }));
                bxIso.appendChild(barI);

                const isos = hyp.listarIsolates();
                if (isos.length === 0) {
                    bxIso.appendChild(dom('div', { color: '#94a3b8', fontSize: '11px' }, 'Clique em "+ Spawn Isolate" para criar uma instância autônoma com heap isolado, cotas Watchdog e Capability-Based Security.'));
                } else {
                    isos.forEach((iso) => {
                        const rowI = dom('div', { padding: '6px 8px', background: '#0b1120', border: '1px solid #1e293b', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '4px', fontFamily: 'Consolas, monospace', fontSize: '10px' });
                        const topI = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                        topI.appendChild(dom('strong', { color: '#f8fafc' }, `📦 ${iso.id} [${iso.estado}] · ${iso.variaveisCount} vars · ${iso.memoriaEstimadaKb}KB · ${iso.execucoes} exec.`));
                        const btsI = dom('div', { display: 'flex', gap: '3px', flexWrap: 'wrap' });
                        if (rcAt && rcAt.unidadeIrAst && iso.estado === 'PRONTO') {
                            btsI.appendChild(ide._btnIde(`▶ Rodar ${rcAt.rotinaNome}()`, '#0284c7', '#ffffff', async () => {
                                this._resultadoSandboxVm = await hyp.executarUnidadeNoIsolate(iso.id, rcAt.unidadeIrAst);
                                ide.renderizar();
                            }));
                        }
                        btsI.appendChild(ide._btnIde('📸 Snapshot', '#334155', '#e2e8f0', () => { hyp.criarSnapshotEstado(iso.id); ide.renderizar(); }));
                        if (iso.estado === 'PAUSADO') btsI.appendChild(ide._btnIde('▶ Retomar', '#065f46', '#ffffff', () => { hyp.resumeIsolate(iso.id); ide.renderizar(); }));
                        else if (iso.estado !== 'ENCERRADO') btsI.appendChild(ide._btnIde('⏸ Pausar', '#78350f', '#fde68a', () => { hyp.pauseIsolate(iso.id); ide.renderizar(); }));
                        if (iso.estado !== 'ENCERRADO') btsI.appendChild(ide._btnIde('✕ Encerrar', '#7f1d1d', '#fecaca', () => { hyp.terminateIsolate(iso.id); ide.renderizar(); }));
                        topI.appendChild(btsI);
                        rowI.appendChild(topI);

                        /* Toggles interativos de Capability-Based Security */
                        const capRow = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' });
                        capRow.appendChild(dom('span', { color: '#94a3b8' }, 'Capabilities:'));
                        Object.keys(iso.capabilities || {}).forEach((capK) => {
                            const atv = Boolean(iso.capabilities[capK]);
                            capRow.appendChild(ide._btnIde(`${atv ? '✓' : '🚫'} ${capK}`, atv ? '#064e3b' : '#450a0a', atv ? '#a7f3d0' : '#fca5a5', () => {
                                hyp.atualizarCapabilities(iso.id, { [capK]: !atv });
                                ide.renderizar();
                            }));
                        });
                        rowI.appendChild(capRow);
                        if (iso.ultimoErro) rowI.appendChild(dom('div', { color: '#fca5a5' }, 'Último erro: ' + iso.ultimoErro));
                        bxIso.appendChild(rowI);
                    });
                }

                const snaps = hyp.listarSnapshots();
                if (snaps.length > 0) {
                    const barSn = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' });
                    barSn.appendChild(dom('span', { fontSize: '10px', color: '#fbbf24', fontWeight: '700' }, 'Snapshots AOT:'));
                    snaps.slice(0, 6).forEach((sn) => {
                        barSn.appendChild(ide._btnIde(`↺ Restaurar ${sn.snapId} (${sn.variaveis}v)`, '#1e293b', '#fde68a', () => {
                            hyp.restaurarSnapshotEstado(sn.snapId);
                            ide.renderizar();
                        }));
                    });
                    bxIso.appendChild(barSn);
                }
                box.appendChild(bxIso);

                /* Console Inspector Protocol JSON-RPC */
                const bxRpc = dom('div', { padding: '8px 10px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '5px' });
                const barRpc = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
                barRpc.appendChild(dom('strong', { color: '#c4b5fd', fontSize: '11.5px' }, '🔌 Inspector Protocol (JSON-RPC 2.0) & Exportação'));
                const presetsRpc = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
                [
                    ['Isolates', '{"method":"Runtime.listIsolates","params":{}}'],
                    ['Browser Caps', '{"method":"Environment.capabilities","params":{}}'],
                    ['Eval Seguro', '{"method":"Runtime.evaluate","params":{"expression":"10 * 4 + 2"}}']
                ].forEach(([rotP, jsonP]) => {
                    presetsRpc.appendChild(ide._btnIde(rotP, '#1e293b', '#cbd5e1', () => {
                        this._rpcComandoTexto = jsonP;
                        this._rpcResposta = hyp.processarComandoInspector(JSON.parse(jsonP));
                        ide.renderizar();
                    }));
                });
                presetsRpc.appendChild(ide._btnIde('⬇ Exportar Auditoria JSON', '#0284c7', '#ffffff', () => {
                    const snapExt = { contextoId: ctx.id, ok: rel.ok, etapas: rel.resumoEtapas, callGraph: rel.callGraph, isolates: hyp.listarIsolates(), ambiente: hyp.obterAdaptadorNavegador() };
                    const blob = new Blob([JSON.stringify(snapExt, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url; a.download = `pipeline-auditoria-${ctx.id}.json`;
                    document.body.appendChild(a); a.click(); document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                }));
                barRpc.appendChild(presetsRpc);
                bxRpc.appendChild(barRpc);

                const linRpc = dom('div', { display: 'flex', gap: '5px' });
                const inpRpc = dom('input', { flex: '1', padding: '4px 7px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                inpRpc.value = this._rpcComandoTexto;
                inpRpc.dataset.ideFocusId = 'rpc-inspector-input';
                inpRpc.addEventListener('input', () => { this._rpcComandoTexto = inpRpc.value; });
                linRpc.append(inpRpc, ide._btnIde('▶ Enviar RPC', '#7c3aed', '#ffffff', () => {
                    try { this._rpcResposta = hyp.processarComandoInspector(JSON.parse(this._rpcComandoTexto)); }
                    catch (eJ) { this._rpcResposta = { error: String((eJ && eJ.message) || eJ) }; }
                    ide.renderizar();
                }));
                bxRpc.appendChild(linRpc);

                if (this._rpcResposta) {
                    bxRpc.appendChild(dom('pre', { margin: '0', padding: '7px', background: '#020617', border: '1px solid #1e293b', borderRadius: '5px', color: '#cbd5e1', fontFamily: 'Consolas, monospace', fontSize: '10px', maxHeight: '220px', overflow: 'auto', whiteSpace: 'pre-wrap' },
                        JSON.stringify(this._rpcResposta, null, 2)));
                }
                box.appendChild(bxRpc);
            }
            return box;
        }
    }

    return JusGovStudioPipeline;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_pipeline";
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
            origem: "src/mod-automate/automate-studio-pipeline.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
