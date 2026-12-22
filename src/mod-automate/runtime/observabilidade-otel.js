/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observabilidade-otel.js
- Hash: 56384655346c9975f85ca3e729602993
- Sign: a7635b088c2841d76fa37513c3f15471ac48d33e9e5b6cf7bcb7d6acc679e4a7
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observabilidade-otel.js
 * - Classe Exportada: JusGovAutomateObservabilidade (UMD/IIFE)
 * - Responsabilidade: Observabilidade estruturada estilo OpenTelemetry (Traces, Spans com finalizar/end,
 *   P50/P95, Circuit Breaker, IndexedDB com reconexão em falha e fechamento limpo destruir(),
 *   e exportação CSV blindada contra Formula Injection).
 * - Referências: ADR-012, ADR-013, ADR-014, ADR-208, ARQ-27, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovAutomateObservabilidade = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DB_NOME = 'JusGovAutomateObservabilidadeDB';
    const DB_VERSAO = 1;
    const STORE_RESULTADOS = 'resultados_execucao';

    const NULL_SPAN = Object.freeze({ traceId: '', spanId: '', nome: '', finalizar: () => null, end: () => null });
    const NULL_OBS_OTEL = Object.freeze({
        gerarTraceId: () => '',
        iniciarSpan: () => NULL_SPAN,
        registrarMetricaSpan: () => null,
        registrarResultadoExecucao: () => null,
        registrarAlertaAutoCura: () => null,
        podeExecutarNoContexto: () => ({ permitido: true, estado: 'FECHADO' }),
        resetarCircuitBreaker: () => true,
        obterResumoMetricas: () => ({ totalExecucoes: 0, sucessos: 0, falhas: 0, taxaSucessoPct: 100, latenciaMediaMs: 0, latenciaP50Ms: 0, latenciaP95Ms: 0, totalSpans: 0, circuitosAbertos: [], totalAlertasAutoCura: 0, alertasAutoCuraRecentes: [], resultadosRecentes: [] }),
        exportarResultadosCsv: () => '',
        destruir: () => true
    });

    class JusGovAutomateObservabilidade {
        static get NULL_OBJECT() { return NULL_OBS_OTEL; }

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
            this._dbInst = null;
            this._destruido = false;
        }

        gerarTraceId(prefixo = 'tr') {
            return `${prefixo}_${Date.now().toString(36)}_${(++this._seqTrace).toString(36)}`;
        }

        iniciarSpan(nome, atributos = {}, traceId = '') {
            const tId = traceId || this.gerarTraceId('sp');
            const inicioPerf = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            let encerradoSpan = false, ultimoReg = null;
            const finalizarFn = (ok = true, extras = {}) => {
                if (encerradoSpan) return ultimoReg;
                encerradoSpan = true;
                const fimPerf = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                const duracaoMs = Math.max(0, Math.round((fimPerf - inicioPerf) * 100) / 100);
                ultimoReg = this.registrarMetricaSpan(nome, duracaoMs, ok, Object.assign({ traceId: tId }, atributos, extras));
                return ultimoReg;
            };
            return {
                traceId: tId, spanId: this.gerarTraceId('id'), nome: String(nome || 'operacao'),
                atributos: Object.assign({}, atributos || {}), inicioTs: Date.now(), _inicioPerf: inicioPerf,
                finalizar: finalizarFn, end: finalizarFn
            };
        }

        registrarMetricaSpan(nome, duracaoMs, ok = true, meta = {}) {
            const item = { ts: Date.now(), nome: String(nome || 'span'), duracaoMs: Math.max(0, Number(duracaoMs) || 0), ok: Boolean(ok), meta: Object.assign({}, meta || {}) };
            this._spans.push(item);
            if (this._spans.length > this._limiteSpans) this._spans.splice(0, this._spans.length - this._limiteSpans);
            return item;
        }

        registrarResultadoExecucao(res = {}) {
            const ctxId = String(res.contextoId || 'padrao'), sucesso = res.sucesso !== false;
            const registro = {
                id: this.gerarTraceId('res'), ts: Date.now(), traceId: String(res.traceId || this.gerarTraceId('tr')),
                contextoId: ctxId, rotina: String(res.rotina || 'principal'), alvo: String(res.alvo || ''),
                sucesso, duracaoMs: Math.max(0, Number(res.duracaoMs) || 0),
                codigoErro: sucesso ? '' : String(res.codigoErro || 'ERR_EXEC'),
                mensagem: String(res.mensagem || ''), tabId: Number(res.tabId || 0), autoCuraUsada: Boolean(res.autoCuraUsada)
            };
            this._resultados.push(registro);
            if (this._resultados.length > this._limiteResultados) this._resultados.splice(0, this._resultados.length - this._limiteResultados);
            this._atualizarCircuitBreaker(ctxId, sucesso);
            this._persistirResultadoIndexedDb(registro);
            return registro;
        }

        registrarAlertaAutoCura(alerta = {}) {
            const reg = { ts: Date.now(), contextoId: String(alerta.contextoId || ''), objetoId: String(alerta.objetoId || ''), seletorOriginal: String(alerta.seletorOriginal || ''), seletorSugerido: String(alerta.seletorSugerido || ''), pontuacao: Number(alerta.pontuacao || 0), estrategia: String(alerta.estrategia || 'semantica') };
            this._alertasAutoCura.push(reg);
            if (this._alertasAutoCura.length > 60) this._alertasAutoCura.shift();
            return reg;
        }

        _atualizarCircuitBreaker(contextoId, sucesso) {
            if (!this._circuitos.has(contextoId) && this._circuitos.size >= 200) {
                const k0 = this._circuitos.keys().next().value;
                if (k0 !== undefined) this._circuitos.delete(k0);
            }
            const atual = this._circuitos.get(contextoId) || { estado: 'FECHADO', falhasConsecutivas: 0, abertoAteTs: 0, ultimaMudancaTs: Date.now() };
            if (sucesso) { atual.estado = 'FECHADO'; atual.falhasConsecutivas = 0; atual.abertoAteTs = 0; atual.ultimaMudancaTs = Date.now(); }
            else {
                atual.falhasConsecutivas++;
                if (atual.falhasConsecutivas >= this._limiarFalhasCircuito) { atual.estado = 'ABERTO'; atual.abertoAteTs = Date.now() + this._cooldownCircuitoMs; atual.ultimaMudancaTs = Date.now(); }
            }
            this._circuitos.set(contextoId, atual);
            return atual;
        }

        podeExecutarNoContexto(contextoId) {
            const c = this._circuitos.get(String(contextoId || 'padrao'));
            if (!c || c.estado === 'FECHADO') return { permitido: true, estado: 'FECHADO' };
            if (Date.now() >= c.abertoAteTs) { c.estado = 'MEIO_ABERTO'; return { permitido: true, estado: 'MEIO_ABERTO' }; }
            return { permitido: false, estado: 'ABERTO', restanteMs: Math.max(0, c.abertoAteTs - Date.now()), falhasConsecutivas: c.falhasConsecutivas };
        }

        resetarCircuitBreaker(contextoId = '') {
            if (!contextoId || contextoId === '*') { this._circuitos.clear(); return true; }
            this._circuitos.set(String(contextoId), { estado: 'FECHADO', falhasConsecutivas: 0, abertoAteTs: 0, ultimaMudancaTs: Date.now() });
            return true;
        }

        obterResumoMetricas() {
            const total = this._resultados.length, duracoes = []; let sucessos = 0;
            for (let i = 0; i < total; i++) { if (this._resultados[i].sucesso) sucessos++; duracoes.push(this._resultados[i].duracaoMs); }
            duracoes.sort((a, b) => a - b);
            const percentil = (p) => (duracoes.length === 0 ? 0 : Math.round(duracoes[Math.min(duracoes.length - 1, Math.floor((p / 100) * duracoes.length))]));
            const media = duracoes.length > 0 ? Math.round(duracoes.reduce((a, b) => a + b, 0) / duracoes.length) : 0;
            const circuitosAbertos = [];
            this._circuitos.forEach((v, k) => { if (v && v.estado !== 'FECHADO') circuitosAbertos.push({ contextoId: k, estado: v.estado, falhas: v.falhasConsecutivas }); });
            return { totalExecucoes: total, sucessos, falhas: total - sucessos, taxaSucessoPct: total > 0 ? Math.round((sucessos / total) * 1000) / 10 : 100, latenciaMediaMs: media, latenciaP50Ms: percentil(50), latenciaP95Ms: percentil(95), totalSpans: this._spans.length, circuitosAbertos, totalAlertasAutoCura: this._alertasAutoCura.length, alertasAutoCuraRecentes: this._alertasAutoCura.slice(-10), resultadosRecentes: this._resultados.slice(-25) };
        }

        /* ADR-208: Neutraliza CSV Formula Injection (=, +, -, @) no início de células */
        exportarResultadosCsv() {
            const cab = ['timestamp', 'traceId', 'contextoId', 'rotina', 'alvo', 'sucesso', 'duracaoMs', 'codigoErro', 'autoCuraUsada'];
            const esc = (v) => {
                let s = String(v ?? '').replace(/[\r\n]+/g, ' ');
                if (/^[ \t]*[=+\-@]/.test(s)) s = "'" + s;
                return `"${s.replace(/"/g, '""')}"`;
            };
            const linhas = [cab.join(';')];
            this._resultados.forEach((r) => {
                linhas.push([new Date(r.ts).toISOString(), r.traceId, r.contextoId, r.rotina, r.alvo, r.sucesso ? 'SIM' : 'NAO', r.duracaoMs, r.codigoErro, r.autoCuraUsada ? 'SIM' : 'NAO'].map(esc).join(';'));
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
                    req.onsuccess = () => {
                        if (this._destruido) { try { req.result.close(); } catch (_) { } resolve(null); return; }
                        this._dbInst = req.result; resolve(req.result);
                    };
                    req.onerror = () => { this._dbPromise = null; resolve(null); };
                } catch (_) { this._dbPromise = null; resolve(null); }
            });
            return this._dbPromise;
        }

        _persistirResultadoIndexedDb(registro) {
            if (this._destruido) return;
            this._abrirIndexedDb().then((db) => {
                if (!db || this._destruido) return;
                try { const tx = db.transaction(STORE_RESULTADOS, 'readwrite'); tx.objectStore(STORE_RESULTADOS).put(registro); } catch (_) { }
            }).catch(() => { });
        }

        destruir() {
            this._destruido = true;
            if (this._dbInst && typeof this._dbInst.close === 'function') { try { this._dbInst.close(); } catch (_) { } }
            this._dbInst = null;
            this._dbPromise = null;
            this._resultados.length = 0;
            this._spans.length = 0;
            this._alertasAutoCura.length = 0;
            this._circuitos.clear();
            return true;
        }
    }

    return JusGovAutomateObservabilidade;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'observabilidade_otel';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/observabilidade-otel.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
