/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/paradigmas-reativo-funcional.js
- Hash: 918b79b041aa665fa57336ce6c713afb
- Sign: 6728c50a6243767e11c4230965b2529b9ea29af40b1303661c7627f697e48f55
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/paradigmas-reativo-funcional.js
 * - Classe Exportada: JusGovMarcaParadigmas (UMD/IIFE)
 * - Responsabilidade: Suporte nativo de primeira classe aos paradigmas
 *   Funcional (PF: funções puras, imutabilidade, map/filter/reduce/pipe/compose)
 *   e Reativo (FRP: Signals, Computed Streams e propagação automática zero-polling)
 *   em todos os níveis do módulo de automação (VM, Motor Declarativo e Studio).
 * - Referências: ADR-015, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaParadigmas = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Congela recursivamente objetos/arrays para garantir imutabilidade funcional estrita.
     */
    function congelarProfundo(valor, vistos = new WeakSet()) {
        if (!valor || typeof valor !== 'object' || vistos.has(valor)) return valor;
        vistos.add(valor);
        Object.keys(valor).forEach((k) => congelarProfundo(valor[k], vistos));
        return Object.freeze(valor);
    }

    /**
     * Biblioteca Funcional Pura (sem efeitos colaterais, sempre retornando novas coleções).
     */
    const FuncionalPura = Object.freeze({
        freeze(valor) {
            return congelarProfundo(valor);
        },
        map(lista, fnOuProp) {
            const arr = Array.isArray(lista) ? lista : [];
            if (typeof fnOuProp === 'function') return arr.map((it, idx) => fnOuProp(it, idx, arr));
            const prop = String(fnOuProp || '');
            return arr.map((it) => (it && typeof it === 'object' ? it[prop] : it));
        },
        filter(lista, predOuObj) {
            const arr = Array.isArray(lista) ? lista : [];
            if (typeof predOuObj === 'function') return arr.filter((it, idx) => Boolean(predOuObj(it, idx, arr)));
            if (predOuObj && typeof predOuObj === 'object') {
                const chaves = Object.keys(predOuObj);
                return arr.filter((it) => it && typeof it === 'object' && chaves.every((k) => it[k] === predOuObj[k]));
            }
            const termo = String(predOuObj || '').toLowerCase();
            return arr.filter((it) => String(it ?? '').toLowerCase().includes(termo));
        },
        reduce(lista, fnOuModo, inicial = 0) {
            const arr = Array.isArray(lista) ? lista : [];
            if (typeof fnOuModo === 'function') return arr.reduce(fnOuModo, inicial);
            const modo = String(fnOuModo || 'sum').toLowerCase();
            if (modo === 'sum') return arr.reduce((acc, v) => acc + (Number(v) || 0), Number(inicial) || 0);
            if (modo === 'count') return arr.length;
            if (modo === 'join') return arr.join(String(inicial || ', '));
            return inicial;
        },
        pipe(valorInicial, ...funcoes) {
            return funcoes.reduce((acc, fn) => (typeof fn === 'function' ? fn(acc) : acc), valorInicial);
        },
        compose(...funcoes) {
            return (valorInicial) => funcoes.reduceRight((acc, fn) => (typeof fn === 'function' ? fn(acc) : acc), valorInicial);
        },
        unique(lista, chaveProp = '') {
            const arr = Array.isArray(lista) ? lista : [];
            const vistos = new Set();
            return arr.filter((it) => {
                const k = (chaveProp && it && typeof it === 'object') ? it[chaveProp] : it;
                if (vistos.has(k)) return false;
                vistos.add(k);
                return true;
            });
        },
        groupBy(lista, chaveProp) {
            const arr = Array.isArray(lista) ? lista : [];
            return arr.reduce((acc, it) => {
                const k = typeof chaveProp === 'function'
                    ? String(chaveProp(it))
                    : String((it && typeof it === 'object' ? it[chaveProp] : it) ?? '');
                if (!acc[k]) acc[k] = [];
                acc[k].push(it);
                return acc;
            }, {});
        },
        sortBy(lista, chaveProp = '', decrescente = false) {
            const arr = Array.isArray(lista) ? lista.slice() : [];
            const mult = decrescente ? -1 : 1;
            return arr.sort((a, b) => {
                const va = chaveProp && a && typeof a === 'object' ? a[chaveProp] : a;
                const vb = chaveProp && b && typeof b === 'object' ? b[chaveProp] : b;
                if (va === vb) return 0;
                return (va > vb ? 1 : -1) * mult;
            });
        },
        pick(obj, chaves = []) {
            const out = {};
            if (!obj || typeof obj !== 'object') return out;
            (Array.isArray(chaves) ? chaves : []).forEach((k) => {
                if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];
            });
            return out;
        },
        omit(obj, chaves = []) {
            const out = {};
            if (!obj || typeof obj !== 'object') return out;
            const bloq = new Set(Array.isArray(chaves) ? chaves : []);
            Object.keys(obj).forEach((k) => { if (!bloq.has(k)) out[k] = obj[k]; });
            return out;
        }
    });

    /* Classe GerenciadorSignalsReativos separada em runtime/signals-reativos.js (ADR-028 / ARQ-49) */
    const ResolverSignals = () => (typeof self !== 'undefined' && typeof self.JusGovMarcaSignalsReativos === 'function')
        ? self.JusGovMarcaSignalsReativos
        : ((typeof require === 'function') ? (() => { try { return require('./signals-reativos.js'); } catch (_) { return null; } })() : null);

    /**
     * Fachada unificada de paradigmas multi-estilo (Funcional + Reativo/Signals).
     */
    class JusGovMarcaParadigmas {
        static get NULL_OBJECT() { return Object.freeze({ transformar: (e) => e, validarSchema: () => ({ valido: true, erros: [] }) }); }
        constructor(opcoes = {}) {
            this.fn = FuncionalPura;
            const ClsSig = ResolverSignals();
            this.signals = ClsSig ? new ClsSig(opcoes) : { criar: () => null, obter: () => undefined, definir: () => undefined, computado: () => null, observar: () => (() => { }), exportarSnapshot: () => ({}) };
        }
    }

    JusGovMarcaParadigmas.Funcional = FuncionalPura;
    Object.defineProperty(JusGovMarcaParadigmas, 'GerenciadorSignals', { get: () => ResolverSignals() });
    return JusGovMarcaParadigmas;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "paradigmas_reativo_funcional";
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
            origem: "src/mod-automate/runtime/paradigmas-reativo-funcional.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
