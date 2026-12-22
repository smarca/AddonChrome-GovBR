/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/replay-debugger.js
- Hash: a075bd62c4b7d1dbb7fed8f0e9083c79
- Sign: 9ae5f35618c79a137c7579a8198ac416b991ae86f504a0646ffba145e9edb9cf
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/replay-debugger.js
 * - Classe Exportada: JusGovAutomateReplayDebugger (self.JusGovAutomateReplayDebugger)
 * - Métodos Públicos: iniciarGravacaoTrace, registrarPassoSnapshot, registrarFailbackNoTraceAtivo,
 *   registrarAutoCuraNoTraceAtivo, finalizarGravacaoTrace, salvarTraceRecebido, listarTraces,
 *   obterTrace, limparTraces, reconstruirEstadoNoPasso, gerarTraceDemonstracao
 * - Responsabilidade: Motor de Depuração Temporal (Time-Travel Debugging) e Linha do Tempo de
 *   Traces, Spans, Failbacks e Auto-Cura por traceId, persistido em IndexedDB com failback para
 *   chrome.storage.local e memória (zero hardcoding de domínio).
 * - Regras / Seções: ADR-029, ARQ-30, ADR-028 (1 classe por arquivo)
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateReplayDebugger = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NOME_IDB_REPLAY = 'JusGovAutomateReplayDB';
    const STORE_TRACES = 'traces_replay';
    const CHAVE_STORAGE_FALLBACK = 'jusgovAutomateReplayTracesFallback';
    const LIMITE_TRACES = 40;
    const LIMITE_PASSOS_POR_TRACE = 250;
    const LIMITE_VARS_SNAPSHOT = 80;

    /* Sanitiza um valor arbitrário para snapshot enxuto e serializável (sem referências circulares ou nós DOM) */
    function sanitizarValorEnxuto(val, profundidade = 0) {
        if (val === null || val === undefined) return val;
        const tp = typeof val;
        if (tp === 'boolean' || tp === 'number') return Number.isNaN(val) ? null : val;
        if (tp === 'string') return val.length > 240 ? (val.slice(0, 237) + '...') : val;
        if (tp === 'function') return '[Function]';
        if (val instanceof Date) return val.toISOString();
        if (typeof Node !== 'undefined' && val instanceof Node) {
            return `<${String(val.nodeName || 'node').toLowerCase()}>`;
        }
        if (profundidade >= 2) return Array.isArray(val) ? `[Array(${val.length})]` : '[Object]';
        if (Array.isArray(val)) {
            return val.slice(0, 20).map((it) => sanitizarValorEnxuto(it, profundidade + 1));
        }
        if (tp === 'object') {
            const out = {};
            const ks = Object.keys(val).slice(0, 15);
            for (let i = 0; i < ks.length; i++) {
                const k = ks[i];
                if (k.startsWith('__')) continue;
                try { out[k] = sanitizarValorEnxuto(val[k], profundidade + 1); } catch (_) { out[k] = '[Inacessível]'; }
            }
            return out;
        }
        return String(val).slice(0, 120);
    }

    /* Normaliza mapa de variáveis para armazenamento enxuto */
    function sanitizarMapaVariaveis(mapa) {
        const out = {};
        if (!mapa || typeof mapa !== 'object') return out;
        const ks = Object.keys(mapa);
        let cont = 0;
        for (let i = 0; i < ks.length && cont < LIMITE_VARS_SNAPSHOT; i++) {
            const k = ks[i];
            if (!k || k.startsWith('__')) continue;
            out[k] = sanitizarValorEnxuto(mapa[k], 0);
            cont++;
        }
        return out;
    }

    /* Calcula diff mínimo entre dois mapas de variáveis sanitizados */
    function calcularDiffVariaveis(anterior, atual) {
        const diff = {};
        const ant = anterior || {};
        const at = atual || {};
        const chaves = new Set([...Object.keys(ant), ...Object.keys(at)]);
        chaves.forEach((k) => {
            const vA = ant[k];
            const vB = at[k];
            let iguais = (vA === vB);
            if (!iguais && typeof vA === 'object' && typeof vB === 'object') {
                try { iguais = JSON.stringify(vA) === JSON.stringify(vB); } catch (_) { iguais = false; }
            }
            if (!iguais) {
                diff[k] = { antes: vA === undefined ? null : vA, depois: vB === undefined ? null : vB };
            }
        });
        return diff;
    }

    /* Classe principal: gravador, armazenamento IndexedDB/fallback e reconstrutor temporal (ARQ-30) */
    class JusGovAutomateReplayDebugger {
        static get NULL_OBJECT() { return Object.freeze({ registrarEvento: () => null, obterTrilha: () => [], limpar: () => {} }); }
        constructor(opcoes = {}) {
            this._limiteTraces = Math.max(5, Number(opcoes.limiteTraces || LIMITE_TRACES));
            this._limitePassos = Math.max(20, Number(opcoes.limitePassos || LIMITE_PASSOS_POR_TRACE));
            this._tracesAtivos = new Map();
            this._pilhaTracesAtivos = [];
            this._cacheMemoria = [];
            this._dbPromise = null;
        }

        /* Gera identificador único de trace compatível com OpenTelemetry local */
        gerarTraceId(prefixo = 'tt') {
            return `${prefixo}_${Date.now().toString(36)}_${((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)))}`;
        }

        /* Inicia gravação de um novo trace de execução */
        iniciarGravacaoTrace(meta = {}) {
            const traceId = String(meta.traceId || this.gerarTraceId('tt'));
            const agora = Date.now();
            const estadoIni = sanitizarMapaVariaveis(meta.estadoInicial || {});
            const trace = {
                traceId,
                contextoId: String(meta.contextoId || 'padrao'),
                rotinaId: String(meta.rotinaId || 'rotina'),
                rotinaNome: String(meta.rotinaNome || meta.rotinaId || 'Rotina'),
                url: String(meta.url || ((typeof location !== 'undefined' && location.href) ? location.href : '')).slice(0, 260),
                tabId: Number(meta.tabId || 0),
                tsInicio: agora,
                tsFim: 0,
                duracaoTotalMs: 0,
                status: 'executando',
                erroFinal: '',
                estadoInicial: estadoIni,
                _ultimoEstadoRef: Object.assign({}, estadoIni),
                passos: [],
                failbacks: [],
                sugestoesAutoCura: []
            };
            this._tracesAtivos.set(traceId, trace);
            this._pilhaTracesAtivos.push(traceId);
            return traceId;
        }

        /* Retorna o traceId atualmente ativo no topo da pilha */
        obterTraceAtivoId() {
            return this._pilhaTracesAtivos.length > 0 ? this._pilhaTracesAtivos[this._pilhaTracesAtivos.length - 1] : '';
        }

        /* Registra snapshot enxuto de um passo/span dentro do trace em andamento */
        registrarPassoSnapshot(traceId, dados = {}) {
            const idAlvo = traceId || this.obterTraceAtivoId();
            const tr = idAlvo ? this._tracesAtivos.get(idAlvo) : null;
            if (!tr || tr.passos.length >= this._limitePassos) return null;

            const inicioMs = Number(dados.inicioMs || Date.now());
            const duracaoMs = Math.max(0, Math.round(Number(dados.duracaoMs ?? (Date.now() - inicioMs))));
            const offsetMs = Math.max(0, inicioMs - tr.tsInicio);
            const estadoAtual = dados.variaveisAtuais ? sanitizarMapaVariaveis(dados.variaveisAtuais) : tr._ultimoEstadoRef;
            const diffVars = calcularDiffVariaveis(tr._ultimoEstadoRef, estadoAtual);
            tr._ultimoEstadoRef = Object.assign({}, estadoAtual);

            const passoReg = {
                indice: tr.passos.length,
                spanId: `sp_${tr.passos.length + 1}`,
                acao: String(dados.acao || 'PASSO').toUpperCase(),
                resumo: String(dados.resumo || dados.acao || '').slice(0, 160),
                caminhoPasso: String(dados.caminhoPasso || `${tr.passos.length + 1}`),
                offsetMs,
                duracaoMs,
                ok: dados.ok !== false,
                erro: dados.erro ? String(dados.erro).slice(0, 240) : '',
                resultado: sanitizarValorEnxuto(dados.resultado, 0),
                failback: dados.failback ? sanitizarValorEnxuto(dados.failback, 1) : null,
                autoCura: dados.autoCura ? sanitizarValorEnxuto(dados.autoCura, 1) : null,
                diffVars
            };
            tr.passos.push(passoReg);
            if (passoReg.failback) {
                tr.failbacks.push(Object.assign({ indicePasso: passoReg.indice, acao: passoReg.acao, ts: Date.now() }, passoReg.failback));
            }
            if (passoReg.autoCura) {
                tr.sugestoesAutoCura.push(Object.assign({ indicePasso: passoReg.indice, ts: Date.now() }, passoReg.autoCura));
            }
            return passoReg;
        }

        /* Anexa evento de failback disparado por nucleo-failback-ci.js ao trace ativo */
        registrarFailbackNoTraceAtivo(info = {}) {
            const idAtivo = this.obterTraceAtivoId();
            const tr = idAtivo ? this._tracesAtivos.get(idAtivo) : null;
            if (!tr) return false;
            const reg = {
                indicePasso: Math.max(0, tr.passos.length - 1),
                operacao: String(info.operacao || 'operacao'),
                nivelVencedor: Number(info.nivelVencedor || 1),
                nomeNivel: String(info.nomeNivel || `P${Number(info.nivelVencedor || 1) + 1}`),
                totalTentativas: Number(info.totalTentativas || 2),
                ultimoErro: Array.isArray(info.erros) && info.erros.length > 0 ? String(info.erros[info.erros.length - 1]).slice(0, 180) : '',
                ts: Date.now()
            };
            tr.failbacks.push(reg);
            const ultPasso = tr.passos[tr.passos.length - 1];
            if (ultPasso && !ultPasso.failback) ultPasso.failback = reg;
            return true;
        }

        /* Anexa sugestão de Auto-Cura de seletor ao trace ativo */
        registrarAutoCuraNoTraceAtivo(alerta = {}) {
            const idAtivo = this.obterTraceAtivoId();
            const tr = idAtivo ? this._tracesAtivos.get(idAtivo) : null;
            if (!tr) return false;
            const item = {
                indicePasso: Math.max(0, tr.passos.length - 1),
                contextoId: String(alerta.contextoId || tr.contextoId || ''),
                objetoId: String(alerta.objetoId || ''),
                seletorOriginal: String(alerta.seletorOriginal || ''),
                seletorSugerido: String(alerta.seletorSugerido || ''),
                pontuacao: Number(alerta.pontuacao || 0),
                ts: Date.now()
            };
            if (!item.objetoId || !item.seletorSugerido) return false;
            const jaExiste = tr.sugestoesAutoCura.some((s) => s.objetoId === item.objetoId && s.seletorSugerido === item.seletorSugerido);
            if (!jaExiste) tr.sugestoesAutoCura.push(item);
            const ultPasso = tr.passos[tr.passos.length - 1];
            if (ultPasso && !ultPasso.autoCura) ultPasso.autoCura = item;
            return true;
        }

        /* Parte 1.5 (ARQ-142 / ADR-181): Registra marco de Hot-Swap de AST no trace ativo preservando checkpoints anteriores */
        registrarHotSwap(traceId = '', meta = {}) {
            const idAlvo = traceId || this.obterTraceAtivoId();
            const tr = idAlvo ? this._tracesAtivos.get(idAlvo) : null;
            if (!tr) return false;
            if (!Array.isArray(tr.hotSwaps)) tr.hotSwaps = [];
            tr.hotSwaps.push({
                indicePasso: tr.passos.length,
                versao: Number(meta.versao || 1),
                indiceInstrucao: Number(meta.indiceInstrucao || 0),
                totalInstrucoes: Number(meta.totalInstrucoes || 0),
                ts: Date.now()
            });
            return true;
        }

        /* Finaliza trace, persiste em IndexedDB/SW e libera estruturas temporárias */
        async finalizarGravacaoTrace(traceId, fechamento = {}) {
            const idAlvo = traceId || this.obterTraceAtivoId();
            const tr = idAlvo ? this._tracesAtivos.get(idAlvo) : null;
            if (!tr) return null;

            this._tracesAtivos.delete(idAlvo);
            const idxP = this._pilhaTracesAtivos.lastIndexOf(idAlvo);
            if (idxP >= 0) this._pilhaTracesAtivos.splice(idxP, 1);

            tr.tsFim = Date.now();
            tr.duracaoTotalMs = Math.max(1, tr.tsFim - tr.tsInicio);
            const teveErroPasso = tr.passos.some((p) => p && !p.ok);
            tr.erroFinal = fechamento.erro ? String(fechamento.erro).slice(0, 260) : '';
            tr.status = (fechamento.sucesso === false || Boolean(tr.erroFinal) || teveErroPasso) ? 'erro' : 'sucesso';
            delete tr._ultimoEstadoRef;

            /* 1) Envia ao Service Worker para persistência centralizada na origem da extensão (visível ao Studio!) */
            let enviouSw = false;
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('automate', { acao: 'AUTOMATE_REPLAY_SALVAR_TRACE', trace: tr }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                    enviouSw = true;
                } catch (_) { enviouSw = false; }
            }

            /* 2) Persiste também localmente (IndexedDB / memória) para acesso direto ou offline */
            await this.salvarTraceRecebido(tr);
            void enviouSw;
            return tr;
        }

        /* Persiste um trace completo em memória + IndexedDB (com fallback para chrome.storage.local) */
        async salvarTraceRecebido(trace) {
            if (!trace || !trace.traceId) return false;
            const copia = Object.assign({}, trace);
            delete copia._ultimoEstadoRef;

            const idxEx = this._cacheMemoria.findIndex((t) => t && t.traceId === copia.traceId);
            if (idxEx >= 0) this._cacheMemoria[idxEx] = copia;
            else this._cacheMemoria.unshift(copia);
            if (this._cacheMemoria.length > this._limiteTraces) {
                this._cacheMemoria.length = this._limiteTraces;
            }

            let gravouIdb = false;
            try {
                const db = await this._abrirIndexedDb();
                if (db) {
                    await new Promise((resolve) => {
                        const tx = db.transaction(STORE_TRACES, 'readwrite');
                        const st = tx.objectStore(STORE_TRACES);
                        st.put(copia);
                        tx.oncomplete = () => { gravouIdb = true; resolve(); };
                        tx.onerror = () => resolve();
                    });
                    await this._podarIndexedDb(db);
                }
            } catch (_) { gravouIdb = false; }

            if (!gravouIdb && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                try {
                    const listaCompacta = this._cacheMemoria.slice(0, 12);
                    await chrome.storage.local.set({ [CHAVE_STORAGE_FALLBACK]: listaCompacta });
                } catch (_) { }
            }
            return true;
        }

        /* Lista metadados resumidos dos traces gravados (mais recentes primeiro) */
        async listarTraces(opcoes = {}) {
            const todos = await this._carregarTodosTraces();
            const ctxFiltro = String(opcoes.contextoId || '').trim().toLowerCase();
            const statusFiltro = String(opcoes.filtroStatus || 'todos').trim().toLowerCase();
            const lim = Math.max(1, Number(opcoes.limite || this._limiteTraces));

            const filtrados = todos.filter((tr) => {
                if (!tr || !tr.traceId) return false;
                if (ctxFiltro && String(tr.contextoId || '').toLowerCase() !== ctxFiltro) return false;
                if (statusFiltro === 'erro' && tr.status !== 'erro') return false;
                if (statusFiltro === 'sucesso' && tr.status !== 'sucesso') return false;
                if (statusFiltro === 'failback' && (!Array.isArray(tr.failbacks) || tr.failbacks.length === 0)) return false;
                if (statusFiltro === 'autocura' && (!Array.isArray(tr.sugestoesAutoCura) || tr.sugestoesAutoCura.length === 0)) return false;
                return true;
            });

            return filtrados.slice(0, lim).map((tr) => ({
                traceId: tr.traceId,
                contextoId: tr.contextoId || '',
                rotinaId: tr.rotinaId || '',
                rotinaNome: tr.rotinaNome || tr.rotinaId || '',
                tsInicio: tr.tsInicio || 0,
                tsFim: tr.tsFim || 0,
                duracaoTotalMs: Number(tr.duracaoTotalMs || 0),
                status: tr.status || 'sucesso',
                erroFinal: tr.erroFinal || '',
                totalPassos: Array.isArray(tr.passos) ? tr.passos.length : 0,
                totalFailbacks: Array.isArray(tr.failbacks) ? tr.failbacks.length : 0,
                totalAutoCura: Array.isArray(tr.sugestoesAutoCura) ? tr.sugestoesAutoCura.length : 0
            }));
        }

        /* Obtém o trace integral (com todos os passos, spans, diffs, failbacks e auto-cura) */
        async obterTrace(traceId) {
            const id = String(traceId || '').trim();
            if (!id) return null;
            const hitRam = this._cacheMemoria.find((t) => t && t.traceId === id);
            if (hitRam) return hitRam;
            try {
                const db = await this._abrirIndexedDb();
                if (db) {
                    const reg = await new Promise((resolve) => {
                        const tx = db.transaction(STORE_TRACES, 'readonly');
                        const req = tx.objectStore(STORE_TRACES).get(id);
                        req.onsuccess = () => resolve(req.result || null);
                        req.onerror = () => resolve(null);
                    });
                    if (reg) return reg;
                }
            } catch (_) { }
            const todos = await this._carregarTodosTraces();
            return todos.find((t) => t && t.traceId === id) || null;
        }

        /* Limpa todos os traces (ou apenas os de um contexto específico) */
        async limparTraces(contextoId = '') {
            const ctxF = String(contextoId || '').trim().toLowerCase();
            if (!ctxF) {
                this._cacheMemoria = [];
            } else {
                this._cacheMemoria = this._cacheMemoria.filter((t) => t && String(t.contextoId || '').toLowerCase() !== ctxF);
            }
            try {
                const db = await this._abrirIndexedDb();
                if (db) {
                    if (!ctxF) {
                        await new Promise((resolve) => {
                            const tx = db.transaction(STORE_TRACES, 'readwrite');
                            tx.objectStore(STORE_TRACES).clear();
                            tx.oncomplete = () => resolve();
                            tx.onerror = () => resolve();
                        });
                    } else {
                        const todos = await this._carregarTodosTraces();
                        await new Promise((resolve) => {
                            const tx = db.transaction(STORE_TRACES, 'readwrite');
                            const st = tx.objectStore(STORE_TRACES);
                            todos.forEach((t) => {
                                if (t && String(t.contextoId || '').toLowerCase() === ctxF) st.delete(t.traceId);
                            });
                            tx.oncomplete = () => resolve();
                            tx.onerror = () => resolve();
                        });
                    }
                }
            } catch (_) { }
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                try { await chrome.storage.local.set({ [CHAVE_STORAGE_FALLBACK]: this._cacheMemoria.slice(0, 12) }); } catch (_) { }
            }
            return true;
        }

        /* Reconstrói exatamente o estado completo de variáveis em qualquer passo k (Time-Travel) */
        reconstruirEstadoNoPasso(trace, indicePasso = 0) {
            if (!trace || !Array.isArray(trace.passos) || trace.passos.length === 0) {
                return { estado: Object.assign({}, (trace && trace.estadoInicial) || {}), diffAtual: {}, passoAtual: null, indice: 0, totalPassos: 0 };
            }
            const limIdx = Math.max(0, Math.min(Number(indicePasso) || 0, trace.passos.length - 1));
            const estado = Object.assign({}, trace.estadoInicial || {});
            for (let i = 0; i <= limIdx; i++) {
                const ps = trace.passos[i];
                if (ps && ps.diffVars && typeof ps.diffVars === 'object') {
                    const ks = Object.keys(ps.diffVars);
                    for (let j = 0; j < ks.length; j++) {
                        estado[ks[j]] = ps.diffVars[ks[j]].depois;
                    }
                }
            }
            const passoAtual = trace.passos[limIdx];
            return {
                estado,
                diffAtual: (passoAtual && passoAtual.diffVars) || {},
                passoAtual,
                indice: limIdx,
                totalPassos: trace.passos.length
            };
        }

        /* Gera trace genérico de demonstração para validação imediata do painel Time-Travel no Studio */
        gerarTraceDemonstracao(ctx = {}) {
            const agora = Date.now();
            const ctxId = String((ctx && ctx.id) || 'contexto_demo');
            const objsKeys = (ctx && ctx.repositorioObjetos) ? Object.keys(ctx.repositorioObjetos) : [];
            const objExemplo = objsKeys[0] || 'Obj_BotaoConfirmar';
            const selOrig = (ctx && ctx.repositorioObjetos && ctx.repositorioObjetos[objExemplo] && ctx.repositorioObjetos[objExemplo].seletor) || 'button.btn-primario-antigo';
            const trace = {
                traceId: this.gerarTraceId('demo'),
                contextoId: ctxId,
                rotinaId: 'fluxo_simulacao',
                rotinaNome: 'Simulação Time-Travel (Traces, Failbacks e Auto-Cura)',
                url: (Array.isArray(ctx && ctx.urlsBase) && ctx.urlsBase[0]) || 'https://portal.exemplo.local/',
                tabId: 0,
                tsInicio: agora - 1420,
                tsFim: agora,
                duracaoTotalMs: 1420,
                status: 'sucesso',
                erroFinal: '',
                estadoInicial: { v_Etapa: 'inicio', v_Tentativas: 0, v_CodigoItem: '' },
                passos: [
                    {
                        indice: 0, spanId: 'sp_1', acao: 'AGUARDAR_CARREGAMENTO_PAGINA',
                        resumo: 'Aguardar estabilização da página (150ms)', caminhoPasso: '1/5',
                        offsetMs: 0, duracaoMs: 185, ok: true, erro: '', resultado: true, failback: null, autoCura: null,
                        diffVars: { v_Etapa: { antes: 'inicio', depois: 'pagina_pronta' } }
                    },
                    {
                        indice: 1, spanId: 'sp_2', acao: 'GET_ELEMENT_DETAIL',
                        resumo: `Ler texto de @${objExemplo} -> $v_CodigoItem`, caminhoPasso: '2/5',
                        offsetMs: 190, duracaoMs: 310, ok: true, erro: '', resultado: 'REG-2026-0042',
                        failback: { operacao: 'localizarElemento', nivelVencedor: 2, nomeNivel: 'P3_AutoCuraSemantica', totalTentativas: 3, ultimoErro: 'Seletor primário ausente no DOM atual' },
                        autoCura: { contextoId: ctxId, objetoId: objExemplo, seletorOriginal: selOrig, seletorSugerido: 'button[data-testid="confirmar-registro"]', pontuacao: 88 },
                        diffVars: { v_CodigoItem: { antes: '', depois: 'REG-2026-0042' }, v_Etapa: { antes: 'pagina_pronta', depois: 'leitura_ok' } }
                    },
                    {
                        indice: 2, spanId: 'sp_3', acao: 'TAB_READ',
                        resumo: 'Ler registro aberto na guia externa -> $v_CodigoGuia', caminhoPasso: '3/5',
                        offsetMs: 505, duracaoMs: 420, ok: true, erro: '', resultado: 'REG-2026-0042', failback: null, autoCura: null,
                        diffVars: { v_CodigoGuia: { antes: null, depois: 'REG-2026-0042' }, v_Corresponde: { antes: null, depois: true } }
                    },
                    {
                        indice: 3, spanId: 'sp_4', acao: 'WEB_POINTER_CLICK',
                        resumo: `Clique realista em @${objExemplo} (com fallback)`, caminhoPasso: '4/5',
                        offsetMs: 930, duracaoMs: 280, ok: true, erro: '', resultado: true,
                        failback: { operacao: 'clicarElemento', nivelVencedor: 1, nomeNivel: 'P2_ClickDireto', totalTentativas: 2, ultimoErro: 'Elemento coberto durante animação' },
                        autoCura: null,
                        diffVars: { v_Tentativas: { antes: 0, depois: 1 }, v_Etapa: { antes: 'leitura_ok', depois: 'acao_disparada' } }
                    },
                    {
                        indice: 4, spanId: 'sp_5', acao: 'SET_STATUS',
                        resumo: 'Status: Fluxo concluído para REG-2026-0042', caminhoPasso: '5/5',
                        offsetMs: 1215, duracaoMs: 205, ok: true, erro: '', resultado: 'Fluxo concluído', failback: null, autoCura: null,
                        diffVars: { v_Etapa: { antes: 'acao_disparada', depois: 'concluido' } }
                    }
                ],
                failbacks: [
                    { indicePasso: 1, operacao: 'localizarElemento', nivelVencedor: 2, nomeNivel: 'P3_AutoCuraSemantica', totalTentativas: 3, ultimoErro: 'Seletor primário ausente no DOM atual', ts: agora - 920 },
                    { indicePasso: 3, operacao: 'clicarElemento', nivelVencedor: 1, nomeNivel: 'P2_ClickDireto', totalTentativas: 2, ultimoErro: 'Elemento coberto durante animação', ts: agora - 210 }
                ],
                sugestoesAutoCura: [
                    { indicePasso: 1, contextoId: ctxId, objetoId: objExemplo, seletorOriginal: selOrig, seletorSugerido: 'button[data-testid="confirmar-registro"]', pontuacao: 88, ts: agora - 920 }
                ]
            };
            return trace;
        }

        /* Abre banco IndexedDB dedicado de Time-Travel */
        _abrirIndexedDb() {
            if (this._dbPromise) return this._dbPromise;
            if (typeof indexedDB === 'undefined') return Promise.resolve(null);
            this._dbPromise = new Promise((resolve) => {
                try {
                    const req = indexedDB.open(NOME_IDB_REPLAY, 1);
                    req.onupgradeneeded = (ev) => {
                        const db = ev.target.result;
                        if (!db.objectStoreNames.contains(STORE_TRACES)) {
                            const st = db.createObjectStore(STORE_TRACES, { keyPath: 'traceId' });
                            st.createIndex('tsInicio', 'tsInicio', { unique: false });
                            st.createIndex('contextoId', 'contextoId', { unique: false });
                        }
                    };
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => resolve(null);
                } catch (_) { resolve(null); }
            });
            return this._dbPromise;
        }

        /* Remove registros mais antigos excedendo o limite configurado */
        async _podarIndexedDb(db) {
            try {
                const todos = await new Promise((resolve) => {
                    const tx = db.transaction(STORE_TRACES, 'readonly');
                    const req = tx.objectStore(STORE_TRACES).getAll();
                    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
                    req.onerror = () => resolve([]);
                });
                if (todos.length <= this._limiteTraces) return;
                todos.sort((a, b) => Number(b.tsInicio || 0) - Number(a.tsInicio || 0));
                const remover = todos.slice(this._limiteTraces);
                await new Promise((resolve) => {
                    const tx = db.transaction(STORE_TRACES, 'readwrite');
                    const st = tx.objectStore(STORE_TRACES);
                    remover.forEach((r) => { if (r && r.traceId) st.delete(r.traceId); });
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                });
            } catch (_) { }
        }

        /* Carrega todos os traces consolidando IndexedDB + fallback storage + RAM */
        async _carregarTodosTraces() {
            const mapa = new Map();
            try {
                const db = await this._abrirIndexedDb();
                if (db) {
                    const listaIdb = await new Promise((resolve) => {
                        const tx = db.transaction(STORE_TRACES, 'readonly');
                        const req = tx.objectStore(STORE_TRACES).getAll();
                        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
                        req.onerror = () => resolve([]);
                    });
                    listaIdb.forEach((t) => { if (t && t.traceId) mapa.set(t.traceId, t); });
                }
            } catch (_) { }

            if (mapa.size === 0 && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                try {
                    const st = await chrome.storage.local.get([CHAVE_STORAGE_FALLBACK]);
                    const arr = Array.isArray(st && st[CHAVE_STORAGE_FALLBACK]) ? st[CHAVE_STORAGE_FALLBACK] : [];
                    arr.forEach((t) => { if (t && t.traceId) mapa.set(t.traceId, t); });
                } catch (_) { }
            }

            this._cacheMemoria.forEach((t) => { if (t && t.traceId) mapa.set(t.traceId, t); });
            const lista = Array.from(mapa.values());
            lista.sort((a, b) => Number(b.tsInicio || 0) - Number(a.tsInicio || 0));
            this._cacheMemoria = lista.slice(0, this._limiteTraces);
            return this._cacheMemoria;
        }
        /* ADR-235 (ROOT-38): Limpeza determinística de traces e recursos do ReplayDebugger */
        destruir() {
            if (this._traces && typeof this._traces.clear === 'function') this._traces.clear();
            if (this._gravacoes && typeof this._gravacoes.clear === 'function') this._gravacoes.clear();
            return true;
        }
    }

    return JusGovAutomateReplayDebugger;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "replay_debugger";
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
            origem: "src/mod-automate/runtime/replay-debugger.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
