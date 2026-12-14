/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observabilidade-otel.js
- Hash: 6e32268435382338fdb437d42f6c6d26
- Sign: f4bed43eb11a6a75519e1d25b79b4b0733ee1098f1f7324f895dc4b430049136
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observabilidade-otel.js
 * - Classe Exportada: JusGovAutomateObservabilidade (UMD/IIFE)
 * - Responsabilidade: Camada 4 — Observabilidade Estruturada e Monitoramento de
 *   Resultados estilo OpenTelemetry (Traces, Spans, Métricas P50/P95, Taxa de Sucesso),
 *   Circuit Breaker anti-loop de falhas em portais instáveis, persistência histórica
 *   assíncrona em IndexedDB (sem sobrecarregar chrome.storage) e exportação JSON/CSV.
 * - Referências: ADR-012, ADR-013, ADR-014, ARQ-27.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateObservabilidade = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DB_NOME = 'JusGovAutomateObservabilidadeDB';
    const DB_VERSAO = 1;
    const STORE_RESULTADOS = 'resultados_execucao';

    /**
     * Motor de observabilidade estruturada, SLA/percentis e Circuit Breaker do módulo de automação.
     */
    class JusGovAutomateObservabilidade {
        static get NULL_OBJECT() { return Object.freeze({ iniciarSpan: () => ({ end: () => {} }), registrarResultadoExecucao: () => null, registrarAlertaAutoCura: () => null, obterResumoMetricas: () => ({}), exportarResultadosCsv: () => '' }); }
        constructor(opcoes = {}) {
            this._limiteResultados = Number(opcoes.limiteResultados || 250);
            this._limiteSpans = Number(opcoes.limiteSpans || 400);
            this._limiarFalhasCircuito = Number(opcoes.limiarFalhasCircuito || 5);
            this._cooldownCircuitoMs = Number(opcoes.cooldownCircuitoMs || 45000);
            this._resultados = [];
            this._spans = [];
            this._circuitos = new Map();
            this._alertasAutoCura = [];
            this._seqTrace = 0;
            this._dbPromise = null;
        }

        /**
         * Gera identificador determinístico de trace para correlacionar múltiplos spans e guias.
         */
        gerarTraceId(prefixo = 'tr') {
            return `${prefixo}_${Date.now().toString(36)}_${(++this._seqTrace).toString(36)}`;
        }

        /**
         * Inicia um span cronometrado com alta precisão (performance.now).
         */
        iniciarSpan(nome, atributos = {}, traceId = '') {
            const tId = traceId || this.gerarTraceId('sp');
            const inicioPerf = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            return {
                traceId: tId,
                spanId: this.gerarTraceId('id'),
                nome: String(nome || 'operacao'),
                atributos: Object.assign({}, atributos || {}),
                inicioTs: Date.now(),
                _inicioPerf: inicioPerf,
                finalizar: (ok = true, extras = {}) => {
                    const fimPerf = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                    const duracaoMs = Math.max(0, Math.round((fimPerf - inicioPerf) * 100) / 100);
                    return this.registrarMetricaSpan(nome, duracaoMs, ok, Object.assign({ traceId: tId }, atributos, extras));
                }
            };
        }

        /**
         * Registra um span finalizado no ring buffer de telemetria.
         */
        registrarMetricaSpan(nome, duracaoMs, ok = true, meta = {}) {
            const item = {
                ts: Date.now(),
                nome: String(nome || 'span'),
                duracaoMs: Math.max(0, Number(duracaoMs) || 0),
                ok: Boolean(ok),
                meta: Object.assign({}, meta || {})
            };
            this._spans.push(item);
            if (this._spans.length > this._limiteSpans) {
                this._spans.splice(0, this._spans.length - this._limiteSpans);
            }
            return item;
        }

        /**
         * Registra resultado consolidado de um ciclo/execução de automação, atualizando o Circuit Breaker
         * e persistindo de forma assíncrona no IndexedDB sem bloquear o runtime.
         */
        registrarResultadoExecucao(res = {}) {
            const ctxId = String(res.contextoId || 'padrao');
            const sucesso = res.sucesso !== false;
            const registro = {
                id: this.gerarTraceId('res'),
                ts: Date.now(),
                traceId: String(res.traceId || this.gerarTraceId('tr')),
                contextoId: ctxId,
                rotina: String(res.rotina || 'principal'),
                alvo: String(res.alvo || ''),
                sucesso,
                duracaoMs: Math.max(0, Number(res.duracaoMs) || 0),
                codigoErro: sucesso ? '' : String(res.codigoErro || 'ERR_EXEC'),
                mensagem: String(res.mensagem || ''),
                tabId: Number(res.tabId || 0),
                autoCuraUsada: Boolean(res.autoCuraUsada)
            };

            this._resultados.push(registro);
            if (this._resultados.length > this._limiteResultados) {
                this._resultados.splice(0, this._resultados.length - this._limiteResultados);
            }

            this._atualizarCircuitBreaker(ctxId, sucesso);
            this._persistirResultadoIndexedDb(registro);
            return registro;
        }

        /**
         * Registra alerta de seletor degradado recuperado via Auto-Cura (Self-Healing) para exibição no Studio/Opções.
         */
        registrarAlertaAutoCura(alerta = {}) {
            const reg = {
                ts: Date.now(),
                contextoId: String(alerta.contextoId || ''),
                objetoId: String(alerta.objetoId || ''),
                seletorOriginal: String(alerta.seletorOriginal || ''),
                seletorSugerido: String(alerta.seletorSugerido || ''),
                pontuacao: Number(alerta.pontuacao || 0),
                estrategia: String(alerta.estrategia || 'semantica')
            };
            this._alertasAutoCura.push(reg);
            if (this._alertasAutoCura.length > 60) this._alertasAutoCura.shift();
            return reg;
        }

        /**
         * Circuit Breaker por contexto: abre temporariamente após N falhas consecutivas para evitar
         * rajadas improdutivas contra portais fora do ar ou com layout quebrado.
         */
        _atualizarCircuitBreaker(contextoId, sucesso) {
            const atual = this._circuitos.get(contextoId) || {
                estado: 'FECHADO',
                falhasConsecutivas: 0,
                abertoAteTs: 0,
                ultimaMudancaTs: Date.now()
            };
            if (sucesso) {
                atual.estado = 'FECHADO';
                atual.falhasConsecutivas = 0;
                atual.abertoAteTs = 0;
                atual.ultimaMudancaTs = Date.now();
            } else {
                atual.falhasConsecutivas++;
                if (atual.falhasConsecutivas >= this._limiarFalhasCircuito) {
                    atual.estado = 'ABERTO';
                    atual.abertoAteTs = Date.now() + this._cooldownCircuitoMs;
                    atual.ultimaMudancaTs = Date.now();
                }
            }
            this._circuitos.set(contextoId, atual);
            return atual;
        }

        /**
         * Consulta se o Circuit Breaker permite nova execução imediata no contexto informado.
         */
        podeExecutarNoContexto(contextoId) {
            const c = this._circuitos.get(String(contextoId || 'padrao'));
            if (!c || c.estado === 'FECHADO') return { permitido: true, estado: 'FECHADO' };
            if (Date.now() >= c.abertoAteTs) {
                c.estado = 'MEIO_ABERTO';
                return { permitido: true, estado: 'MEIO_ABERTO' };
            }
            return {
                permitido: false,
                estado: 'ABERTO',
                restanteMs: Math.max(0, c.abertoAteTs - Date.now()),
                falhasConsecutivas: c.falhasConsecutivas
            };
        }

        /**
         * Calcula percentis P50 e P95 e taxa de sucesso (SLA) sobre o histórico em memória.
         */
        resetarCircuitBreaker(contextoId = '') {
            if (!contextoId || contextoId === '*') {
                this._circuitos.clear();
                return true;
            }
            const k = String(contextoId);
            this._circuitos.set(k, { estado: 'FECHADO', falhasConsecutivas: 0, abertoAteTs: 0, ultimaMudancaTs: Date.now() });
            return true;
        }

        obterResumoMetricas() {
            const total = this._resultados.length;
            let sucessos = 0;
            const duracoes = [];
            for (let i = 0; i < total; i++) {
                if (this._resultados[i].sucesso) sucessos++;
                duracoes.push(this._resultados[i].duracaoMs);
            }
            duracoes.sort((a, b) => a - b);
            const percentil = (p) => {
                if (duracoes.length === 0) return 0;
                const idx = Math.min(duracoes.length - 1, Math.floor((p / 100) * duracoes.length));
                return Math.round(duracoes[idx]);
            };
            const media = duracoes.length > 0 ? Math.round(duracoes.reduce((a, b) => a + b, 0) / duracoes.length) : 0;

            const circuitosAbertos = [];
            this._circuitos.forEach((v, k) => {
                if (v && v.estado !== 'FECHADO') circuitosAbertos.push({ contextoId: k, estado: v.estado, falhas: v.falhasConsecutivas });
            });

            return {
                totalExecucoes: total,
                sucessos,
                falhas: total - sucessos,
                taxaSucessoPct: total > 0 ? Math.round((sucessos / total) * 1000) / 10 : 100,
                latenciaMediaMs: media,
                latenciaP50Ms: percentil(50),
                latenciaP95Ms: percentil(95),
                totalSpans: this._spans.length,
                circuitosAbertos,
                totalAlertasAutoCura: this._alertasAutoCura.length,
                alertasAutoCuraRecentes: this._alertasAutoCura.slice(-10),
                resultadosRecentes: this._resultados.slice(-25)
            };
        }

        /**
         * Exporta o histórico recente de resultados em CSV pronto para auditoria ou planilha.
         */
        exportarResultadosCsv() {
            const cab = ['timestamp', 'traceId', 'contextoId', 'rotina', 'alvo', 'sucesso', 'duracaoMs', 'codigoErro', 'autoCuraUsada'];
            const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
            const linhas = [cab.join(';')];
            this._resultados.forEach((r) => {
                linhas.push([
                    new Date(r.ts).toISOString(), r.traceId, r.contextoId, r.rotina,
                    r.alvo, r.sucesso ? 'SIM' : 'NAO', r.duracaoMs, r.codigoErro, r.autoCuraUsada ? 'SIM' : 'NAO'
                ].map(esc).join(';'));
            });
            return linhas.join('\n');
        }

        _abrirIndexedDb() {
            if (this._dbPromise) return this._dbPromise;
            if (typeof indexedDB === 'undefined') return Promise.resolve(null);
            this._dbPromise = new Promise((resolve) => {
                try {
                    const req = indexedDB.open(DB_NOME, DB_VERSAO);
                    req.onupgradeneeded = () => {
                        const db = req.result;
                        if (!db.objectStoreNames.contains(STORE_RESULTADOS)) {
                            const st = db.createObjectStore(STORE_RESULTADOS, { keyPath: 'id' });
                            st.createIndex('ts', 'ts', { unique: false });
                            st.createIndex('contextoId', 'contextoId', { unique: false });
                        }
                    };
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => resolve(null);
                } catch (_) {
                    resolve(null);
                }
            });
            return this._dbPromise;
        }

        _persistirResultadoIndexedDb(registro) {
            this._abrirIndexedDb().then((db) => {
                if (!db) return;
                try {
                    const tx = db.transaction(STORE_RESULTADOS, 'readwrite');
                    tx.objectStore(STORE_RESULTADOS).put(registro);
                } catch (_) { }
            }).catch(() => { });
        }
    }

    return JusGovAutomateObservabilidade;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "observabilidade_otel";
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
            origem: "src/mod-automate/runtime/observabilidade-otel.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
