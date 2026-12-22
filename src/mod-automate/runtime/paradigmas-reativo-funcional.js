/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/paradigmas-reativo-funcional.js
- Hash: 95c6e55164bbfbdaa34673dd1e54a8ea
- Sign: 223c88437f3ac62b9ee54f5059e9a23ca38f42d9889fff93caf4cd0c5c5ed899
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/paradigmas-reativo-funcional.js
 * - Classe Exportada: JusGovMarcaParadigmas (UMD/IIFE)
 * - Responsabilidade: Fachada unificada de paradigmas Funcional (PF pura, imutável, groupBy seguro
 *   contra prototype pollution) e Reativo (FRP via GerenciadorSignalsReativos), com NULL_OBJECT 1:1
 *   e destruir() ROOT-38.
 * - Referências: ADR-015, ADR-028, ADR-208, ROOT-22, ROOT-38, TB-17.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaParadigmas = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function congelarProfundo(valor, vistos = new WeakSet()) {
        if (!valor || typeof valor !== 'object' || vistos.has(valor)) return valor;
        vistos.add(valor);
        Object.keys(valor).forEach((k) => congelarProfundo(valor[k], vistos));
        return Object.freeze(valor);
    }

    const FuncionalPura = Object.freeze({
        freeze(valor) { return congelarProfundo(valor); },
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
        pipe(valorInicial, ...funcoes) { return funcoes.reduce((acc, fn) => (typeof fn === 'function' ? fn(acc) : acc), valorInicial); },
        compose(...funcoes) { return (valorInicial) => funcoes.reduceRight((acc, fn) => (typeof fn === 'function' ? fn(acc) : acc), valorInicial); },
        unique(lista, chaveProp = '') {
            const arr = Array.isArray(lista) ? lista : [], vistos = new Set();
            return arr.filter((it) => { const k = (chaveProp && it && typeof it === 'object') ? it[chaveProp] : it; if (vistos.has(k)) return false; vistos.add(k); return true; });
        },
        /* ADR-208: Object.create(null) previne colisão com Object.prototype ('toString', 'constructor') */
        groupBy(lista, chaveProp) {
            const arr = Array.isArray(lista) ? lista : [], acc = Object.create(null);
            for (let i = 0; i < arr.length; i++) {
                const it = arr[i];
                const k = typeof chaveProp === 'function' ? String(chaveProp(it)) : String((it && typeof it === 'object' ? it[chaveProp] : it) ?? '');
                if (!acc[k]) acc[k] = [];
                acc[k].push(it);
            }
            return acc;
        },
        sortBy(lista, chaveProp = '', decrescente = false) {
            const arr = Array.isArray(lista) ? lista.slice() : [], mult = decrescente ? -1 : 1;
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
            (Array.isArray(chaves) ? chaves : []).forEach((k) => { if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k]; });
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

    const FALLBACK_SIGNALS = Object.freeze({
        criar: () => null, obter: (_, p) => p, definir: (_, v) => v,
        computado: () => null, efeito: () => (() => { }),
        batch: (fn) => (typeof fn === 'function' ? fn() : undefined),
        observar: () => (() => { }), exportarSnapshot: () => ({}),
        restaurarSnapshot: () => false, exportarEventLog: () => [], destruir: () => true
    });

    const ResolverSignals = () => (typeof self !== 'undefined' && typeof self.JusGovMarcaSignalsReativos === 'function')
        ? self.JusGovMarcaSignalsReativos
        : ((typeof require === 'function') ? (() => { try { return require('./signals-reativos.js'); } catch (_) { return null; } })() : null);

    class JusGovMarcaParadigmas {
        static get NULL_OBJECT() { return Object.freeze({ fn: FuncionalPura, signals: FALLBACK_SIGNALS, destruir: () => true }); }

        constructor(opcoes = {}) {
            this.fn = FuncionalPura;
            const ClsSig = ResolverSignals();
            this.signals = ClsSig ? new ClsSig(opcoes) : FALLBACK_SIGNALS;
        }

        destruir() {
            if (this.signals && typeof this.signals.destruir === 'function') { try { this.signals.destruir(); } catch (_) { } }
            return true;
        }
    }

    JusGovMarcaParadigmas.Funcional = FuncionalPura;
    Object.defineProperty(JusGovMarcaParadigmas, 'GerenciadorSignals', { get: () => ResolverSignals() });
    return JusGovMarcaParadigmas;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'paradigmas_reativo_funcional';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/paradigmas-reativo-funcional.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
