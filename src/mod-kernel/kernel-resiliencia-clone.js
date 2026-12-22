/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-resiliencia-clone.js
- Hash: 2bd9c464085cb5dabb2633a1c64a8812
- Sign: 5317854818666e66ad3fe261f27f7bf2148da4ad68e264d530bc048feb2743fd
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-resiliencia-clone.js
 * - Classe Exportada: JusGovKernelResilienciaClone (self.JusGovKernelResilienciaClone) extends BaseModulo
 * - Responsabilidade: Execução isolada de operações críticas em clones efêmeros de submódulos
 *   (registrarSingleton: false, zero colisão com o singleton principal) com structuredClone() nativo,
 *   AbortController nativo, concorrência escalável não-travante (yield ao event loop),
 *   commit atômico por versão (CAS / Compare-And-Swap) e rollback automático em falha/timeout.
 * - Referências: ADR-253, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelResilienciaClone = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelResilienciaClone'; } inicializar() { return true; } destruir() { return true; } };

    /* ROOT-34: Clona exclusivamente via structuredClone() nativo do Chromium 159+ */
    const _clonarNativo = (val) => {
        if (val === null || val === undefined || typeof val !== 'object') return val;
        try { return structuredClone(val); } catch (_) { return val; }
    };

    const _cederEventLoop = () => {
        if (typeof scheduler !== 'undefined' && scheduler && typeof scheduler.yield === 'function') return scheduler.yield();
        return new Promise((r) => setTimeout(r, 0));
    };

    const NULL_CLONE = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        executarEmCloneSeguro: async () => ({ ok: false, motivo: 'clone_indisponivel' }),
        executarLoteParaleloNaoTravante: async () => ({ ok: false, resultados: [] }),
        obterVersaoRecurso: () => 0,
        podarMemoriaInterna: () => ({ ok: true, removidos: 0 }),
        obterMetricas: () => ({ ok: false, clonesCriados: 0, commitsCas: 0, rollbacks: 0, conflitosCas: 0 }),
        destruir: () => true
    });

    class JusGovKernelResilienciaClone extends Base {
        static get NULL_OBJECT() { return NULL_CLONE; }

        constructor(opcoes = {}) {
            super('JusGovKernelResilienciaClone');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._versoesPorRecurso = new Map();
            this._recursosAtivos = new Map();
            this._locksCommit = new Set();
            this._timersAtivos = new Set();
            this._abortControllersAtivos = new Set();
            this._canceladoresAtivos = new Set();
            this._concorrenciaPadrao = Math.max(1, Math.min(8, Number(this._opcoes.concorrenciaPadrao || 4)));
            this._clonesAtivos = 0;
            this._stats = { clonesCriados: 0, clonesEncerrados: 0, commitsCas: 0, conflitosCas: 0, rollbacks: 0, timeouts: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_resiliencia_clone', this);
            }
        }

        async inicializar() {
            this._destruido = false;
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem && typeof mem.registrarPodador === 'function') {
                mem.registrarPodador('kernel_resiliencia_clone', (opts) => this.podarMemoriaInterna(opts));
                if (typeof mem.registrarMedidorMemoria === 'function') mem.registrarMedidorMemoria('kernel_resiliencia_clone', () => this._versoesPorRecurso.size);
            }
            return true;
        }

        /* A3: Nunca remove versões de recursos com clones ativos ou commit CAS em curso (anti-ABA) */
        podarMemoriaInterna(opcoes = {}) {
            const agr = Boolean(opcoes && opcoes.agressivo);
            const lim = agr ? 0 : 100;
            let removidos = 0;
            const protegido = (k) => (this._recursosAtivos.get(k) || 0) > 0 || this._locksCommit.has(k);
            if (lim === 0) {
                Array.from(this._versoesPorRecurso.keys()).forEach((k) => {
                    if (!protegido(k)) { this._versoesPorRecurso.delete(k); removidos++; }
                });
            } else {
                for (const k of Array.from(this._versoesPorRecurso.keys())) {
                    if (this._versoesPorRecurso.size <= lim) break;
                    if (!protegido(k)) { this._versoesPorRecurso.delete(k); removidos++; }
                }
            }
            return { ok: true, removidos };
        }
        estaVivo() { return !this._destruido; }

        _definirVersaoRecurso(recursoId, novaVersao) {
            if (this._versoesPorRecurso.size >= 200 && !this._versoesPorRecurso.has(recursoId)) {
                for (const k0 of this._versoesPorRecurso.keys()) {
                    if ((this._recursosAtivos.get(k0) || 0) === 0 && !this._locksCommit.has(k0)) {
                        this._versoesPorRecurso.delete(k0);
                        break;
                    }
                }
            }
            this._versoesPorRecurso.set(recursoId, novaVersao);
        }

        obterVersaoRecurso(recursoId) {
            return Number(this._versoesPorRecurso.get(String(recursoId || 'padrao')) || 0);
        }

        async executarEmCloneSeguro(opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'clone_destruido' };
            const o = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const recursoId = String(o.recursoId || o.moduloId || 'padrao');
            const timeoutMs = Math.max(100, Math.min(30000, Number(o.timeoutMs || 5000)));
            const versaoInicio = this.obterVersaoRecurso(recursoId);
            const estadoClonado = _clonarNativo(o.estadoInicial);
            const ac = (typeof AbortController === 'function') ? new AbortController() : null;
            if (ac) this._abortControllersAtivos.add(ac);
            let timerOut = 0;
            let cloneInst = null;
            let finalizado = false;
            const encerrarClone = (inst) => {
                if (inst && typeof inst.destruir === 'function') {
                    try { inst.destruir({ intencional: true, silencioso: true, autoRecuperar: false, motivo: 'fim_clone_efemero' }); } catch (_) { }
                }
            };
            this._clonesAtivos++;
            this._recursosAtivos.set(recursoId, (this._recursosAtivos.get(recursoId) || 0) + 1);
            this._stats.clonesCriados++;

            let cancelarClone = null;
            try {
                const promTimeout = new Promise((_, rej) => {
                    cancelarClone = () => rej(new Error('clone_destruido'));
                    this._canceladoresAtivos.add(cancelarClone);
                    timerOut = setTimeout(() => {
                        this._timersAtivos.delete(timerOut);
                        if (cancelarClone) { this._canceladoresAtivos.delete(cancelarClone); cancelarClone = null; }
                        if (!this._destruido) this._stats.timeouts++;
                        if (ac) { try { ac.abort('timeout_clone_kernel'); } catch (_) { } }
                        rej(new Error(`timeout_clone_kernel:${recursoId}:${timeoutMs}ms`));
                    }, timeoutMs);
                    this._timersAtivos.add(timerOut);
                });
                const promExec = (async () => {
                    if (typeof o.fabricaClone === 'function') {
                        const criado = await o.fabricaClone(estadoClonado, ac ? ac.signal : null);
                        if (finalizado) { encerrarClone(criado); return null; }
                        cloneInst = criado;
                    }
                    return typeof o.tarefa === 'function' ? await o.tarefa(cloneInst, estadoClonado, ac ? ac.signal : null) : null;
                })();
                promExec.catch(() => { });
                const resultado = await Promise.race([promExec, promTimeout]);
                clearTimeout(timerOut); this._timersAtivos.delete(timerOut); timerOut = 0;

                await _cederEventLoop();
                if (this._destruido) return { ok: false, motivo: 'clone_destruido', recursoId };

                const exigirCas = o.exigirCas !== false;
                const versaoAtual = this.obterVersaoRecurso(recursoId);
                if (exigirCas && (versaoAtual !== versaoInicio || this._locksCommit.has(recursoId))) {
                    this._stats.conflitosCas++;
                    if (this._locksCommit.has(recursoId)) {
                        return { ok: false, motivo: 'conflito_cas_versao', detalhe: 'commit_em_andamento', recursoId, versaoInicio, versaoAtual };
                    }
                    if (typeof o.aoConflitoCas === 'function') {
                        this._locksCommit.add(recursoId);
                        try {
                            const resMerge = await o.aoConflitoCas(resultado, versaoInicio, versaoAtual);
                            if (this._destruido) return { ok: false, motivo: 'clone_destruido', recursoId };
                            this._definirVersaoRecurso(recursoId, versaoAtual + 1);
                            this._stats.commitsCas++;
                            return { ok: true, recursoId, resultado: resMerge, mescladoCas: true, versao: versaoAtual + 1 };
                        } finally {
                            this._locksCommit.delete(recursoId);
                        }
                    }
                    return { ok: false, motivo: 'conflito_cas_versao', recursoId, versaoInicio, versaoAtual };
                }

                if (exigirCas) this._locksCommit.add(recursoId);
                try {
                    if (this._destruido) return { ok: false, motivo: 'clone_destruido', recursoId };
                    if (typeof o.commit === 'function') await o.commit(resultado, versaoInicio);
                    if (this._destruido) return { ok: false, motivo: 'clone_destruido', recursoId };
                    if (exigirCas) {
                        this._definirVersaoRecurso(recursoId, versaoAtual + 1);
                    }
                    this._stats.commitsCas++;
                    return { ok: true, recursoId, resultado, versao: exigirCas ? (versaoAtual + 1) : versaoAtual };
                } finally {
                    if (exigirCas) this._locksCommit.delete(recursoId);
                }
            } catch (err) {
                if (timerOut) { clearTimeout(timerOut); this._timersAtivos.delete(timerOut); timerOut = 0; }
                if (this._destruido) return { ok: false, motivo: 'clone_destruido', recursoId };
                this._stats.rollbacks++;
                if (typeof o.rollback === 'function') {
                    try { await o.rollback(err, estadoClonado); } catch (_) { }
                }
                return { ok: false, rollbackExecutado: true, recursoId, erro: String((err && err.message) || err) };
            } finally {
                if (timerOut) { clearTimeout(timerOut); this._timersAtivos.delete(timerOut); timerOut = 0; }
                if (cancelarClone) { this._canceladoresAtivos.delete(cancelarClone); cancelarClone = null; }
                if (ac) this._abortControllersAtivos.delete(ac);
                finalizado = true;
                encerrarClone(cloneInst);
                cloneInst = null;
                const qtdAtv = (this._recursosAtivos.get(recursoId) || 1) - 1;
                if (qtdAtv > 0) this._recursosAtivos.set(recursoId, qtdAtv);
                else this._recursosAtivos.delete(recursoId);
                this._clonesAtivos = Math.max(0, this._clonesAtivos - 1);
                this._stats.clonesEncerrados++;
            }
        }

        async executarLoteParaleloNaoTravante(tarefas, opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'clone_destruido', total: 0, sucessos: 0, falhas: 0, resultados: [] };
            const lista = Array.isArray(tarefas) ? tarefas : [];
            const maxConc = Math.max(1, Math.min(8, Number((opcoes && opcoes.concorrencia) || this._concorrenciaPadrao)));
            const resultados = new Array(lista.length);
            let proximo = 0;

            const worker = async () => {
                while (proximo < lista.length) {
                    if (this._destruido) break;
                    const idx = proximo++;
                    const item = lista[idx];
                    resultados[idx] = await this.executarEmCloneSeguro(typeof item === 'function' ? { recursoId: `lote_${idx}`, tarefa: item, exigirCas: false } : item);
                    await _cederEventLoop();
                }
            };

            const pool = [];
            for (let i = 0; i < Math.min(maxConc, lista.length); i++) pool.push(worker());
            await Promise.allSettled(pool);
            return {
                ok: resultados.every((r) => r && r.ok),
                total: lista.length,
                sucessos: resultados.filter((r) => r && r.ok).length,
                falhas: resultados.filter((r) => !r || !r.ok).length,
                resultados
            };
        }

        obterMetricas() {
            return Object.assign({ ok: !this._destruido, clonesAtivos: this._clonesAtivos, recursosVersionados: this._versoesPorRecurso.size }, this._stats);
        }

        destruir() {
            this._destruido = true;
            this._timersAtivos.forEach((t) => { try { clearTimeout(t); } catch (_) { } });
            this._timersAtivos.clear();
            this._abortControllersAtivos.forEach((a) => { try { a.abort('clone_destruido'); } catch (_) { } });
            this._abortControllersAtivos.clear();
            this._canceladoresAtivos.forEach((rejFn) => { try { rejFn(); } catch (_) { } });
            this._canceladoresAtivos.clear();
            this._versoesPorRecurso.clear();
            this._recursosAtivos.clear();
            this._locksCommit.clear();
            /* M1: Desregistra podador/medidor no Kernel Memoria ao encerrar singleton */
            const mem = root && root.JusGovInstanciaKernelMemoria;
            if (this._registrarSingleton && mem) {
                if (typeof mem.removerPodador === 'function') mem.removerPodador('kernel_resiliencia_clone');
                if (typeof mem.removerMedidorMemoria === 'function') mem.removerMedidorMemoria('kernel_resiliencia_clone');
            }
            if (root && root.JusGovInstanciaKernelResilienciaClone === this) root.JusGovInstanciaKernelResilienciaClone = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_resiliencia_clone', this);
            return true;
        }
    }

    return JusGovKernelResilienciaClone;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_resiliencia_clone';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-resiliencia-clone.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
