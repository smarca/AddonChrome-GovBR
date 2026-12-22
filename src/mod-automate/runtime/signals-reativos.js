/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/signals-reativos.js
- Hash: 93a8a05f027f09d9159f0e5685ce3781
- Sign: edce7541c97356189b40f9b41c03cb96b3fc63c57aa0f211578b63078113cd3b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/signals-reativos.js
 * - Classe Exportada: GerenciadorSignalsReativos (self.JusGovMarcaSignalsReativos)
 * - Responsabilidade: Motor de Reatividade push-pull glitch-free (ordenação topológica real pós-ordem,
 *   pruning automático de dependências obsoletas, batch(), efeito() com coalescing de microtasks,
 *   Computed Signals, Event Sourcing e destruir() ROOT-38).
 * - Referências: ADR-015, ADR-028, ADR-052, ADR-053, ADR-207, ROOT-22, ROOT-23, ROOT-38, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaSignalsReativos = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_SIGNALS = Object.freeze({
        agendarMicrotask: () => { },
        criar: () => null,
        obter: (_, p) => p,
        definir: (_, v) => v,
        computado: () => null,
        efeito: () => (() => { }),
        batch: (fn) => (typeof fn === 'function' ? fn() : undefined),
        observar: () => (() => { }),
        exportarGrafoDependencias: () => ({ nos: [], arestas: [], versaoGlobal: 0 }),
        exportarSnapshot: () => ({}),
        restaurarSnapshot: () => false,
        exportarEventLog: () => [],
        destruir: () => true
    });

    class GerenciadorSignalsReativos {
        static get NULL_OBJECT() { return NULL_SIGNALS; }

        constructor(opcoes = {}) {
            this._sinais = new Map();
            this._onMudancaGlobal = typeof opcoes.onMudancaGlobal === 'function' ? opcoes.onMudancaGlobal : null;
            this._profundidadeBatch = 0;
            this._sujosPendentes = new Set();
            this._rastreioDepsAtual = null;
            this._eventLog = [];
            this._maxEventLog = Math.max(50, Number(opcoes.maxEventLog || 500));
            this._versaoGlobal = 0;
            this._filaMicrotasks = [];
            this._drenandoMicro = false;
            this._destruido = false;
        }

        _registrarEvento(tipo, nome, anterior, atual, origem = 'imperativo') {
            this._versaoGlobal++;
            const ev = { seq: this._versaoGlobal, tipo, nome, anterior, atual, origem, ts: Date.now() };
            this._eventLog.push(ev);
            if (this._eventLog.length > this._maxEventLog) this._eventLog.shift();
            return ev;
        }

        agendarMicrotask(fn) {
            if (this._destruido || typeof fn !== 'function') return;
            this._filaMicrotasks.push(fn);
            if (this._drenandoMicro) return;
            this._drenandoMicro = true;
            const drenar = () => {
                try {
                    while (!this._destruido && this._filaMicrotasks.length > 0) {
                        const job = this._filaMicrotasks.shift();
                        try { job(); } catch (_) { }
                    }
                } finally {
                    this._drenandoMicro = false;
                }
            };
            if (typeof queueMicrotask === 'function') queueMicrotask(drenar);
            else Promise.resolve().then(drenar);
        }

        batch(fn) {
            if (typeof fn !== 'function') return undefined;
            this._profundidadeBatch++;
            try { return fn(); }
            finally {
                this._profundidadeBatch--;
                if (this._profundidadeBatch === 0 && this._sujosPendentes.size > 0) {
                    const pendentes = Array.from(this._sujosPendentes);
                    this._sujosPendentes.clear();
                    this._propagarTopologico(pendentes);
                }
            }
        }

        criar(nome, valorInicial = null) {
            const idOrig = String(nome || '').trim().replace(/^\$/, ''), id = idOrig.toLowerCase();
            if (!id) return null;
            if (!this._sinais.has(id)) {
                this._sinais.set(id, {
                    id, nome: idOrig, valor: valorInicial, versao: 1, atualizadoEm: Date.now(),
                    assinantes: new Set(), dependentes: new Set(), dependencias: new Set(),
                    ehComputado: false, sujo: false, fnComputada: null
                });
            }
            return this._sinais.get(id).valor;
        }

        obter(nome, padrao = undefined) {
            const id = String(nome || '').trim().replace(/^\$/, '').toLowerCase();
            if (!id) return padrao;
            if (this._rastreioDepsAtual) this._rastreioDepsAtual.add(id);
            const s = this._sinais.get(id);
            if (!s) return padrao;
            if (s.ehComputado && s.sujo && typeof s.fnComputada === 'function') this._recalcularComputado(s);
            return s.valor;
        }

        definir(nome, novoValor, origem = 'imperativo') {
            const idOrig = String(nome || '').trim().replace(/^\$/, ''), id = idOrig.toLowerCase();
            if (!id) return undefined;
            if (!this._sinais.has(id)) this.criar(idOrig, novoValor);
            const sig = this._sinais.get(id);
            if (Object.is(sig.valor, novoValor)) return sig.valor;
            const anterior = sig.valor;
            sig.valor = novoValor; sig.versao++; sig.atualizadoEm = Date.now();
            const ev = this._registrarEvento('set', sig.nome, anterior, novoValor, origem);
            sig.assinantes.forEach((fn) => { try { fn(sig.valor, anterior, ev); } catch (_) { } });
            if (this._onMudancaGlobal) { try { this._onMudancaGlobal(ev); } catch (_) { } }
            if (sig.dependentes.size > 0) {
                if (this._profundidadeBatch > 0) sig.dependentes.forEach((dId) => this._sujosPendentes.add(dId));
                else this._propagarTopologico(Array.from(sig.dependentes));
            }
            return sig.valor;
        }

        /* ADR-207: Recalcula computed e poda dependências obsoletas (pruning anti-leak) */
        _recalcularComputado(sig) {
            if (!sig || !sig.ehComputado || typeof sig.fnComputada !== 'function' || sig._calculando) return false;
            sig._calculando = true;
            const depsColetadas = new Set();
            const prevRast = this._rastreioDepsAtual;
            this._rastreioDepsAtual = depsColetadas;
            let novoVal;
            try { novoVal = sig.fnComputada(); } finally { this._rastreioDepsAtual = prevRast; sig._calculando = false; }

            sig.dependencias.forEach((antDepId) => {
                if (!depsColetadas.has(antDepId)) {
                    const depNo = this._sinais.get(antDepId);
                    if (depNo) depNo.dependentes.delete(sig.id);
                    sig.dependencias.delete(antDepId);
                }
            });
            depsColetadas.forEach((dId) => {
                if (dId === sig.id) return;
                if (!this._sinais.has(dId)) this.criar(dId, undefined);
                this._sinais.get(dId).dependentes.add(sig.id);
                sig.dependencias.add(dId);
            });
            sig.sujo = false;
            if (!Object.is(sig.valor, novoVal)) {
                const ant = sig.valor;
                sig.valor = novoVal; sig.versao++; sig.atualizadoEm = Date.now();
                const ev = this._registrarEvento('computed', sig.nome, ant, novoVal, 'reativo_fx');
                sig.assinantes.forEach((fn) => { try { fn(sig.valor, ant, ev); } catch (_) { } });
                if (this._onMudancaGlobal) { try { this._onMudancaGlobal(ev); } catch (_) { } }
                return true;
            }
            return false;
        }

        /* ADR-207: Ordenação topológica pós-ordem invertida (glitch-free em grafos diamante A->B,C->D) */
        _propagarTopologico(idsIniciais) {
            const posOrdem = [], visit = new Set();
            const visitar = (idAtual) => {
                if (visit.has(idAtual)) return;
                visit.add(idAtual);
                const no = this._sinais.get(idAtual);
                if (!no) return;
                if (no.ehComputado) no.sujo = true;
                no.dependentes.forEach((subId) => visitar(subId));
                posOrdem.push(no);
            };
            (idsIniciais || []).forEach((id0) => visitar(id0));
            for (let i = posOrdem.length - 1; i >= 0; i--) {
                const no = posOrdem[i];
                if (no && no.ehComputado && no.sujo) this._recalcularComputado(no);
            }
        }

        computado(nome, dependencias = [], fnCalculo) {
            const idOrig = String(nome || '').trim().replace(/^\$/, ''), id = idOrig.toLowerCase();
            if (!id || typeof fnCalculo !== 'function') return null;
            const deps = Array.isArray(dependencias) ? dependencias.map((d) => String(d).trim().replace(/^\$/, '').toLowerCase()).filter(Boolean) : [];
            const calcular = () => {
                const vals = {};
                deps.forEach((d) => { vals[d] = this.obter(d); });
                return fnCalculo(vals, this);
            };
            const sig = this._sinais.get(id) || {
                id, nome: idOrig, valor: undefined, versao: 0, atualizadoEm: Date.now(),
                assinantes: new Set(), dependentes: new Set(), dependencias: new Set(),
                ehComputado: true, sujo: true, fnComputada: calcular
            };
            sig.ehComputado = true; sig.sujo = true; sig.fnComputada = calcular;
            this._sinais.set(id, sig);
            deps.forEach((d) => {
                if (d === id) return;
                if (!this._sinais.has(d)) this.criar(d, undefined);
                this._sinais.get(d).dependentes.add(id);
                sig.dependencias.add(d);
            });
            this._recalcularComputado(sig);
            return sig.valor;
        }

        /* ADR-207: Efeito com coalescing por microtask (dispara 1x mesmo quando N deps mudam no mesmo batch) */
        efeito(dependencias = [], fnEfeito) {
            if (typeof fnEfeito !== 'function') return () => { };
            let agendado = false, ativo = true;
            const dispararCoalescido = () => {
                if (!ativo || agendado) return;
                agendado = true;
                this.agendarMicrotask(() => {
                    agendado = false;
                    if (!ativo || this._destruido) return;
                    try { fnEfeito(this); } catch (_) { }
                });
            };
            const unsubs = (Array.isArray(dependencias) ? dependencias : []).map((d) => this.observar(d, dispararCoalescido));
            return () => { ativo = false; unsubs.forEach((u) => { try { u(); } catch (_) { } }); };
        }

        observar(nome, callback) {
            const idOrig = String(nome || '').trim().replace(/^\$/, ''), id = idOrig.toLowerCase();
            if (!id || typeof callback !== 'function') return () => { };
            if (!this._sinais.has(id)) this.criar(idOrig, undefined);
            const sig = this._sinais.get(id);
            sig.assinantes.add(callback);
            return () => { try { sig.assinantes.delete(callback); } catch (_) { } };
        }

        exportarGrafoDependencias() {
            const nos = [], arestas = [];
            this._sinais.forEach((s) => {
                nos.push({ id: s.id, nome: s.nome, computado: s.ehComputado, versao: s.versao, valor: s.valor });
                s.dependentes.forEach((dst) => arestas.push({ de: s.id, para: dst }));
            });
            return { nos, arestas, versaoGlobal: this._versaoGlobal };
        }

        exportarEventLog(limite = 100) { return this._eventLog.slice(-Math.max(1, Number(limite || 100))); }

        exportarSnapshot() {
            const out = {};
            this._sinais.forEach((s, k) => { out[k] = { nome: s.nome, valor: s.valor, versao: s.versao, computado: s.ehComputado }; });
            return out;
        }

        restaurarSnapshot(snap = {}) {
            if (!snap || typeof snap !== 'object') return false;
            this.batch(() => {
                Object.keys(snap).forEach((k) => { const it = snap[k]; if (it && !it.computado) this.definir(it.nome || k, it.valor, 'snapshot'); });
            });
            return true;
        }

        destruir() {
            this._destruido = true;
            this._sinais.forEach((s) => { s.assinantes.clear(); s.dependentes.clear(); s.dependencias.clear(); });
            this._sinais.clear();
            this._sujosPendentes.clear();
            this._filaMicrotasks.length = 0;
            this._eventLog.length = 0;
            this._onMudancaGlobal = null;
            return true;
        }
    }

    return GerenciadorSignalsReativos;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'signals_reativos';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/signals-reativos.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
