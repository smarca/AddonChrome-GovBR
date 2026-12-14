/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/nucleo-failback-ci.js
- Hash: 221f2e2c3ad5ca69295f31554770510a
- Sign: 5f4e91c603a3738f68f12da7156f0c55ee345c44109eeb53238a74e8f4dda255
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/nucleo-failback-ci.js
 * - Classe Exportada: JusGovAutomateResiliencia (UMD/IIFE)
 * - Responsabilidade: Núcleo transversal de base do módulo de automação:
 *   1) Resolução 100% Case-Insensitive (CI) para variáveis, funções, métodos,
 *      objetos DOM, contextos, eventos, tabelas, FSMs e signals (tenta match
 *      exato O(1) primeiro e cai para busca CI preservando a caixa canônica);
 *   2) Orquestrador de Failbacks Múltiplos em Ordem de Prioridade (síncrono e
 *      assíncrono) com estatísticas, guarda contra abortamento e reporte ao
 *      Monitoramento Global sempre que uma camada de contingência salvar a execução.
 * - Referências: ADR-019, ARQ-39, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateResiliencia = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const _metricasFailbacks = new Map();

    /**
     * Utilitários estáticos de Case-Insensitivity e Cadeias de Failbacks Prioritários.
     */
    class JusGovAutomateResiliencia {
        static get NULL_OBJECT() { return Object.freeze({ executarComFailback: async (fn) => (typeof fn === 'function' ? await fn() : null), registrarFalha: () => {} }); }
        static normalizarChaveCI(chave) {
            return String(chave ?? '').trim().toLowerCase();
        }

        /**
         * Localiza a chave real de um objeto de forma case-insensitive (match exato O(1) primeiro).
         */
        static buscarChaveCI(obj, chave) {
            if (!obj || typeof obj !== 'object') return null;
            const k = String(chave ?? '').trim();
            if (!k) return null;
            if (Object.prototype.hasOwnProperty.call(obj, k)) return k;
            const low = k.toLowerCase();
            const chaves = Object.keys(obj);
            for (let i = 0; i < chaves.length; i++) {
                if (chaves[i].toLowerCase() === low) return chaves[i];
            }
            return null;
        }

        static possuiPropCI(obj, chave) {
            return this.buscarChaveCI(obj, chave) !== null;
        }

        static obterPropCI(obj, chave, padrao = undefined) {
            const real = this.buscarChaveCI(obj, chave);
            return real !== null ? obj[real] : padrao;
        }

        /**
         * Grava propriedade preservando a caixa original caso já exista em outra capitalização.
         */
        static definirPropCI(obj, chave, valor) {
            if (!obj || typeof obj !== 'object') return valor;
            const k = String(chave ?? '').trim();
            if (!k) return valor;
            const existente = this.buscarChaveCI(obj, k);
            obj[existente || k] = valor;
            return valor;
        }

        /**
         * Busca entrada em Map de forma case-insensitive (match exato O(1) primeiro).
         */
        static buscarChaveMapCI(mapa, chave) {
            if (!(mapa instanceof Map)) return null;
            const k = String(chave ?? '').trim();
            if (!k) return null;
            if (mapa.has(k)) return k;
            const low = k.toLowerCase();
            for (const mk of mapa.keys()) {
                if (String(mk).toLowerCase() === low) return mk;
            }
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

        /**
         * Registra estatística interna de qual nível de failback atendeu a operação.
         */
        static _registrarMetricaFailback(operacao, nivelVencedor, nomeNivel, totalTentativas, erros = []) {
            const op = String(operacao || 'operacao');
            const reg = _metricasFailbacks.get(op) || {
                total: 0,
                sucessosPrimario: 0,
                sucessosFailback: 0,
                falhasTotais: 0,
                ultimoNivelVencedor: '',
                ultimoErro: ''
            };
            reg.total++;
            if (nivelVencedor === 0) reg.sucessosPrimario++;
            else if (nivelVencedor > 0) reg.sucessosFailback++;
            else reg.falhasTotais++;
            reg.ultimoNivelVencedor = nomeNivel || '';
            if (erros.length > 0) reg.ultimoErro = String(erros[erros.length - 1] || '');
            if (nivelVencedor > 0 && _ouvintesFailback.size > 0) {
                _ouvintesFailback.forEach((cb) => { try { cb({ operacao, nivelVencedor, nomeNivel, totalTentativas, erros }); } catch (_) { } });
            }
            _metricasFailbacks.set(op, reg);

            /* Reporta silenciosamente ao Monitoramento Global quando um failback precisou salvar o fluxo */
            if (nivelVencedor > 0 && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO',
                        diagnostico: {
                            origem: 'cadeia_failback',
                            fase: op,
                            severidade: 'aviso',
                            codigo: 'FBK_ATIVADO',
                            mensagem: `Failback #${nivelVencedor + 1} (${nomeNivel}) recuperou "${op}" após ${totalTentativas} tentativa(s).`
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                } catch (_) { }
            }
        }

        /**
         * Executa cadeia síncrona de estratégias em ordem estrita de prioridade (P1 -> P2 -> ... -> Pn).
         * @param {string} nomeOperacao
         * @param {Array<{ nome: string, prioridade?: number, fn: Function }>} estrategias
         * @param {{ aceitar?: Function, valorPadrao?: * }} [opcoes]
         */
        static executarCadeiaSincrona(nomeOperacao, estrategias = [], opcoes = {}) {
            const lista = (Array.isArray(estrategias) ? estrategias : [])
                .filter((e) => e && typeof e.fn === 'function')
                .slice()
                .sort((a, b) => (Number(a.prioridade) || 99) - (Number(b.prioridade) || 99));
            const aceitar = typeof opcoes.aceitar === 'function'
                ? opcoes.aceitar
                : (v) => v !== undefined && v !== null && v !== false;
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
                    erros.push(`${est.nome || 'P' + (i + 1)}: ${String(err && err.message || err)}`);
                }
            }
            this._registrarMetricaFailback(nomeOperacao, -1, 'nenhum', lista.length, erros);
            return { ok: false, valor: opcoes.valorPadrao, nivel: -1, estrategia: '', erros };
        }

        /**
         * Executa cadeia assíncrona de estratégias em ordem estrita de prioridade (P1 -> P2 -> ... -> Pn).
         * Suporta AbortSignal para cancelamento imediato sem continuar tentando failbacks.
         */
        static async executarCadeiaAssincrona(nomeOperacao, estrategias = [], opcoes = {}) {
            const lista = (Array.isArray(estrategias) ? estrategias : [])
                .filter((e) => e && typeof e.fn === 'function')
                .slice()
                .sort((a, b) => (Number(a.prioridade) || 99) - (Number(b.prioridade) || 99));
            const aceitar = typeof opcoes.aceitar === 'function'
                ? opcoes.aceitar
                : (v) => v !== undefined && v !== null && v !== false;
            const signal = opcoes.signal || null;
            const erros = [];

            for (let i = 0; i < lista.length; i++) {
                if (signal && signal.aborted) {
                    return { ok: false, abortado: true, valor: opcoes.valorPadrao, nivel: -1, estrategia: '', erros };
                }
                const est = lista[i];
                try {
                    const res = await est.fn();
                    if (aceitar(res)) {
                        this._registrarMetricaFailback(nomeOperacao, i, est.nome || `P${i + 1}`, i + 1, erros);
                        return { ok: true, valor: res, nivel: i, estrategia: est.nome || `P${i + 1}`, erros };
                    }
                } catch (err) {
                    if (err && (err.__jusgovReturnSignal || err.__jusgovStopFlowSignal || err.__jusgovBreakSignal || err.__jusgovContinueSignal)) {
                        throw err;
                    }
                    erros.push(`${est.nome || 'P' + (i + 1)}: ${String(err && err.message || err)}`);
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
    }

    return JusGovAutomateResiliencia;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "nucleo_failback_ci";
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
            origem: "src/mod-automate/runtime/nucleo-failback-ci.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
