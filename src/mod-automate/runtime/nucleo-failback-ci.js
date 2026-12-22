/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/nucleo-failback-ci.js
- Hash: a8175e80b8a766175c35645da1045403
- Sign: 924d895c78b96c6fd3234fa973dee30f15756c3d41d5456c7c771f580c7c181e
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/nucleo-failback-ci.js
 * - Classe Exportada: JusGovAutomateResiliencia (UMD/IIFE)
 * - Responsabilidade: Núcleo transversal de resolução 100% Case-Insensitive (CI) e orquestrador
 *   de cadeias de failbacks prioritários (síncrono e assíncrono com AbortSignal), telemetria
 *   limitada, ouvintes seguros (_ouvintesFailback), NULL_OBJECT 1:1 e destruir() ROOT-38.
 * - Referências: ADR-019, ADR-210, ARQ-39, ROOT-22, ROOT-38, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovAutomateResiliencia = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LIMITE_METRICAS_FAILBACK = 200;
    const _metricasFailbacks = new Map();
    /* ADR-210: Declaração explícita de _ouvintesFailback (corrige ReferenceError ao acionar failback/ouvinte) */
    const _ouvintesFailback = new Set();

    const NULL_RESILIENCIA = Object.freeze({
        normalizarChaveCI: (c) => String(c ?? '').trim().toLowerCase(),
        buscarChaveCI: () => null,
        possuiPropCI: () => false,
        obterPropCI: (_o, _c, p) => p,
        definirPropCI: (_o, _c, v) => v,
        buscarChaveMapCI: () => null,
        obterMapCI: (_m, _c, p) => p,
        definirMapCI: (_m, _c, v) => v,
        executarCadeiaSincrona: (_n, _e, op = {}) => ({ ok: false, valor: op.valorPadrao, nivel: -1, estrategia: '', erros: [] }),
        executarCadeiaAssincrona: async (_n, _e, op = {}) => ({ ok: false, valor: op.valorPadrao, nivel: -1, estrategia: '', erros: [] }),
        registrarOuvinteFailback: () => (() => { }),
        obterEstatisticasFailbacks: () => ({}),
        limparMetricas: () => 0,
        destruir: () => true
    });

    class JusGovAutomateResiliencia {
        static get NULL_OBJECT() { return NULL_RESILIENCIA; }

        static normalizarChaveCI(chave) { return String(chave ?? '').trim().toLowerCase(); }

        static buscarChaveCI(obj, chave) {
            if (!obj || typeof obj !== 'object') return null;
            const k = String(chave ?? '').trim();
            if (!k) return null;
            if (Object.prototype.hasOwnProperty.call(obj, k)) return k;
            const low = k.toLowerCase(), chaves = Object.keys(obj);
            for (let i = 0; i < chaves.length; i++) if (chaves[i].toLowerCase() === low) return chaves[i];
            return null;
        }

        static possuiPropCI(obj, chave) { return this.buscarChaveCI(obj, chave) !== null; }

        static obterPropCI(obj, chave, padrao = undefined) {
            const real = this.buscarChaveCI(obj, chave);
            return real !== null ? obj[real] : padrao;
        }

        static definirPropCI(obj, chave, valor) {
            if (!obj || typeof obj !== 'object') return valor;
            const k = String(chave ?? '').trim();
            if (!k) return valor;
            const existente = this.buscarChaveCI(obj, k);
            obj[existente || k] = valor;
            return valor;
        }

        static buscarChaveMapCI(mapa, chave) {
            if (!(mapa instanceof Map)) return null;
            const k = String(chave ?? '').trim();
            if (!k) return null;
            if (mapa.has(k)) return k;
            const low = k.toLowerCase();
            for (const mk of mapa.keys()) if (String(mk).toLowerCase() === low) return mk;
            return null;
        }

        static obterMapCI(mapa, chave, padrao = undefined) {
            const real = this.buscarChaveMapCI(mapa, chave);
            return real !== null ? mapa.get(real) : padrao;
        }

        static definirMapCI(mapa, chave, valor) {
            if (!(mapa instanceof Map)) return valor;
            const k = String(chave ?? '').trim();
            if (!k) return valor;
            const real = this.buscarChaveMapCI(mapa, k);
            mapa.set(real || k, valor);
            return valor;
        }

        static _registrarMetricaFailback(operacao, nivelVencedor, nomeNivel, totalTentativas, erros = []) {
            const op = String(operacao || 'operacao');
            if (!_metricasFailbacks.has(op) && _metricasFailbacks.size >= LIMITE_METRICAS_FAILBACK) {
                const k0 = _metricasFailbacks.keys().next().value;
                if (k0 !== undefined) _metricasFailbacks.delete(k0);
            }
            const reg = _metricasFailbacks.get(op) || {
                total: 0, sucessosPrimario: 0, sucessosFailback: 0, falhasTotais: 0, ultimoNivelVencedor: '', ultimoErro: ''
            };
            reg.total++;
            if (nivelVencedor === 0) reg.sucessosPrimario++;
            else if (nivelVencedor > 0) reg.sucessosFailback++;
            else reg.falhasTotais++;
            reg.ultimoNivelVencedor = nomeNivel || '';
            if (erros.length > 0) reg.ultimoErro = String(erros[erros.length - 1] || '');
            _metricasFailbacks.set(op, reg);

            if (nivelVencedor > 0 && _ouvintesFailback.size > 0) {
                _ouvintesFailback.forEach((cb) => { try { cb({ operacao: op, nivelVencedor, nomeNivel, totalTentativas, erros }); } catch (_) { } });
            }
            if (nivelVencedor > 0 && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const enviar = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    enviar('automate', {
                        acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                        diagnostico: {
                            origem: 'cadeia_failback', fase: op, severidade: 'aviso', codigo: 'FBK_ATIVADO',
                            mensagem: `Failback #${nivelVencedor + 1} (${nomeNivel}) recuperou "${op}" após ${totalTentativas} tentativa(s).`
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                } catch (_) { }
            }
        }

        static executarCadeiaSincrona(nomeOperacao, estrategias = [], opcoes = {}) {
            const lista = (Array.isArray(estrategias) ? estrategias : []).filter((e) => e && typeof e.fn === 'function').slice().sort((a, b) => (Number(a.prioridade) || 99) - (Number(b.prioridade) || 99));
            const aceitar = typeof opcoes.aceitar === 'function' ? opcoes.aceitar : (v) => v !== undefined && v !== null && v !== false;
            const erros = [];
            for (let i = 0; i < lista.length; i++) {
                const est = lista[i];
                try {
                    const res = est.fn();
                    if (aceitar(res)) {
                        this._registrarMetricaFailback(nomeOperacao, i, est.nome || `P${i + 1}`, i + 1, erros);
                        return { ok: true, valor: res, nivel: i, estrategia: est.nome || `P${i + 1}`, erros };
                    }
                } catch (err) {
                    erros.push(`${est.nome || 'P' + (i + 1)}: ${String((err && err.message) || err)}`);
                }
            }
            this._registrarMetricaFailback(nomeOperacao, -1, 'nenhum', lista.length, erros);
            return { ok: false, valor: opcoes.valorPadrao, nivel: -1, estrategia: '', erros };
        }

        static async executarCadeiaAssincrona(nomeOperacao, estrategias = [], opcoes = {}) {
            const lista = (Array.isArray(estrategias) ? estrategias : []).filter((e) => e && typeof e.fn === 'function').slice().sort((a, b) => (Number(a.prioridade) || 99) - (Number(b.prioridade) || 99));
            const aceitar = typeof opcoes.aceitar === 'function' ? opcoes.aceitar : (v) => v !== undefined && v !== null && v !== false;
            const signal = opcoes.signal || null, erros = [];
            for (let i = 0; i < lista.length; i++) {
                if (signal && signal.aborted) return { ok: false, abortado: true, valor: opcoes.valorPadrao, nivel: -1, estrategia: '', erros };
                const est = lista[i];
                try {
                    const res = await est.fn();
                    if (aceitar(res)) {
                        this._registrarMetricaFailback(nomeOperacao, i, est.nome || `P${i + 1}`, i + 1, erros);
                        return { ok: true, valor: res, nivel: i, estrategia: est.nome || `P${i + 1}`, erros };
                    }
                } catch (err) {
                    if (err && (err.__jusgovReturnSignal || err.__jusgovStopFlowSignal || err.__jusgovBreakSignal || err.__jusgovContinueSignal)) throw err;
                    erros.push(`${est.nome || 'P' + (i + 1)}: ${String((err && err.message) || err)}`);
                }
            }
            this._registrarMetricaFailback(nomeOperacao, -1, 'nenhum', lista.length, erros);
            return { ok: false, valor: opcoes.valorPadrao, nivel: -1, estrategia: '', erros };
        }

        static registrarOuvinteFailback(fn) {
            if (typeof fn !== 'function') return () => { };
            _ouvintesFailback.add(fn);
            return () => { try { _ouvintesFailback.delete(fn); } catch (_) { } };
        }

        static obterEstatisticasFailbacks() {
            const out = {};
            _metricasFailbacks.forEach((v, k) => { out[k] = Object.assign({}, v); });
            return out;
        }

        static limparMetricas() {
            const qtd = _metricasFailbacks.size;
            _metricasFailbacks.clear();
            return qtd;
        }

        static destruir() {
            _metricasFailbacks.clear();
            _ouvintesFailback.clear();
            return true;
        }
    }

    return JusGovAutomateResiliencia;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'nucleo_failback_ci';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/nucleo-failback-ci.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
