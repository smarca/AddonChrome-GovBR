/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-event-bus.js
- Hash: 651ee1dcef276231ee9c57f79196c3e4
- Sign: 19ff0b878ca2722d46c816077d4fe42a0640aab37a15e02a11ac084a1090d482
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-event-bus.js
 * - Classe Exportada: JusGovKernelEventBus (self.JusGovKernelEventBus) extends BaseModulo
 * - Responsabilidade: Barramento de eventos interno 100% genérico e síncrono/assíncrono (Pub/Sub O(1))
 *   com suporte a wildcards ('prefixo:*', '*'), retenção opcional do último evento por tópico (replay),
 *   guarda anti-reentrância (profundidade <= 4) e poda integrada a JusGovKernelMemoria (zero polling).
 * - Referências: ADR-264, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelEventBus = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelEventBus'; } inicializar() { return true; } destruir() { return true; } };

    const MAX_RETIDOS = 80;
    const MAX_PROFUNDIDADE = 4;

    const NULL_EVENT_BUS = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        assinar: () => () => {},
        assinarUmaVez: () => () => {},
        emitir: () => ({ ok: false, entregues: 0 }),
        obterUltimoEvento: () => null,
        podarMemoriaInterna: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, totalTopicos: 0, totalAssinantes: 0, totalEmitidos: 0, totalErros: 0 }),
        destruir: () => true
    });

    class JusGovKernelEventBus extends Base {
        static get NULL_OBJECT() { return NULL_EVENT_BUS; }

        constructor(opcoes = {}) {
            super('JusGovKernelEventBus');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._ouvintes = new Map();
            this._retidos = new Map();
            this._profundidade = 0;
            this._seq = 0;
            this._stats = { totalEmitidos: 0, totalEntregas: 0, totalErros: 0, totalDescartesProfundidade: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_event_bus', this);
            }
        }

        async inicializar() {
            this._destruido = false;
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_event_bus', (opts) => this.podarMemoriaInterna(opts));
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_event_bus', () => this._retidos.size);
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        assinar(topicoRaw, fn, opcoes = {}) {
            if (this._destruido) return () => {};
            const topico = String(topicoRaw || '').trim();
            if (!topico || typeof fn !== 'function') return () => {};
            let conj = this._ouvintes.get(topico);
            if (!conj) { conj = new Set(); this._ouvintes.set(topico, conj); }
            conj.add(fn);
            if (opcoes && opcoes.replay === true && this._retidos.has(topico)) {
                const ult = this._retidos.get(topico);
                try { fn(ult.dados, ult); } catch (_) { this._stats.totalErros++; }
            }
            return () => {
                const s = this._ouvintes.get(topico);
                if (s) { s.delete(fn); if (s.size === 0) this._ouvintes.delete(topico); }
            };
        }

        assinarUmaVez(topicoRaw, fn) {
            if (this._destruido || typeof fn !== 'function') return () => {};
            let unsub = () => {};
            unsub = this.assinar(topicoRaw, (dados, meta) => {
                unsub();
                fn(dados, meta);
            });
            return unsub;
        }

        emitir(topicoRaw, dados = {}, opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'event_bus_destruido', entregues: 0 };
            const topico = String(topicoRaw || '').trim();
            if (!topico) return { ok: false, motivo: 'topico_invalido', entregues: 0 };
            if (this._profundidade >= MAX_PROFUNDIDADE) {
                this._stats.totalDescartesProfundidade++;
                return { ok: false, motivo: 'profundidade_reentrancia_excedida', entregues: 0 };
            }
            const env = { topico, seq: ++this._seq, ts: Date.now(), origem: String((opcoes && opcoes.origem) || 'kernel'), dados };
            if (opcoes && opcoes.reter === true) {
                if (this._retidos.size >= MAX_RETIDOS && !this._retidos.has(topico)) {
                    const k0 = this._retidos.keys().next().value;
                    if (k0 !== undefined) this._retidos.delete(k0);
                }
                this._retidos.set(topico, env);
            }
            this._stats.totalEmitidos++;
            const alvos = [];
            const exato = this._ouvintes.get(topico);
            if (exato) exato.forEach((f) => alvos.push(f));
            const idxDoisPts = topico.indexOf(':');
            if (idxDoisPts > 0) {
                const pref = this._ouvintes.get(topico.slice(0, idxDoisPts) + ':*');
                if (pref) pref.forEach((f) => alvos.push(f));
            }
            if (topico !== '*') {
                const glob = this._ouvintes.get('*');
                if (glob) glob.forEach((f) => alvos.push(f));
            }
            let entregues = 0;
            this._profundidade++;
            try {
                for (let i = 0; i < alvos.length; i++) {
                    try { alvos[i](dados, env); entregues++; }
                    catch (_) { this._stats.totalErros++; }
                }
            } finally {
                this._profundidade = Math.max(0, this._profundidade - 1);
            }
            this._stats.totalEntregas += entregues;
            return { ok: true, topico, seq: env.seq, entregues };
        }

        obterUltimoEvento(topicoRaw) {
            const topico = String(topicoRaw || '').trim();
            return topico ? (this._retidos.get(topico) || null) : null;
        }

        podarMemoriaInterna(opcoes = {}) {
            const agr = Boolean(opcoes && opcoes.agressivo);
            let removidos = 0;
            if (agr) { removidos = this._retidos.size; this._retidos.clear(); }
            else {
                const agora = Date.now();
                this._retidos.forEach((v, k) => { if (!v || (agora - (v.ts || 0)) > 600000) { this._retidos.delete(k); removidos++; } });
            }
            return { ok: true, removidos };
        }

        obterMetricas() {
            let totalAssinantes = 0;
            this._ouvintes.forEach((s) => { totalAssinantes += s.size; });
            return Object.assign({
                ok: !this._destruido,
                totalTopicos: this._ouvintes.size,
                totalAssinantes,
                eventosRetidos: this._retidos.size
            }, this._stats);
        }

        destruir() {
            this._destruido = true;
            this._ouvintes.clear();
            this._retidos.clear();
            /* M1: Desregistra podador/medidor no Kernel Memoria ao encerrar singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_event_bus');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_event_bus');
            }
            if (root && root.JusGovInstanciaKernelEventBus === this) root.JusGovInstanciaKernelEventBus = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_event_bus', this);
            return true;
        }
    }

    return JusGovKernelEventBus;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_event_bus';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-event-bus.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
