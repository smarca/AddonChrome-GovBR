/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-memoria.js
- Hash: 9928dd71ed11d1e21b63cc186e8291ee
- Sign: 634b7e96458a6c8743a9f6ea328b7e62e51ce3706470fa7e0609dcbc91a6b47c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-memoria.js
 * - Classe Exportada: JusGovKernelMemoria (self.JusGovKernelMemoria) extends BaseModulo
 * - Responsabilidade: Monitoramento ativo/passivo de uso de memória, pressão de caches/buffers
 *   do Comunicador, Observer, Health, Watchdog e módulos registrados, executando podas seguras
 *   e prevenção de vazamentos com ciclo de vida resiliente (singleton, pré-fechamento, auto-recuperação).
 * - Referências: ADR-250, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38, ADR-121, ADR-244.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelMemoria = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'JusGovKernelMemoria'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_MEMORIA = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        registrarPodador: () => false,
        removerPodador: () => false,
        registrarMedidorMemoria: () => false,
        removerMedidorMemoria: () => false,
        coletarDiagnostico: () => ({ ok: false, nivel: 'inativo', heapMb: null, totalItensCache: 0, totalOtimizacoes: 0 }),
        otimizarMemoria: async () => ({ ok: false, itensRemovidos: 0 }),
        verificarETratarAutomatico: async () => ({ ok: false, acao: 'nenhuma' }),
        tentarAutoRecuperacao: () => false,
        destruir: () => true
    });

    class JusGovKernelMemoria extends Base {
        static get NULL_OBJECT() { return NULL_MEMORIA; }

        constructor(opcoes = {}) {
            super('JusGovKernelMemoria');
            this._opcoes = opcoes || {};
            this._podadores = new Map();
            this._medidores = new Map();
            this._destruido = false;
            this._inicializado = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._limiarAtencaoPct = Math.max(50, Math.min(90, Number(this._opcoes.limiarAtencaoPct || 75)));
            this._limiarCriticoPct = Math.max(this._limiarAtencaoPct + 5, Math.min(98, Number(this._opcoes.limiarCriticoPct || 88)));
            this._otimizacaoEmAndamento = null;
            this._totalOtimizacoes = 0;
            this._totalItensPodados = 0;
            this._ultimaOtimizacaoTs = 0;
            this._ultimoDiagnostico = null;
            this._registrarPodadoresPadrao();
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_memoria', this);
            }
        }

        _registrarPodadoresPadrao() {
            /* Cooperação 100% por contrato público (zero acesso a propriedades privadas de outros módulos) */
            this.registrarPodador('comunicador', (opts) => {
                const com = root && root.JusGovComunicador;
                return (com && typeof com.podarCachesMemoria === 'function') ? com.podarCachesMemoria(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('observer_barramento', (opts) => {
                const mon = root && root.JusGovInstanciaMonitorAutomateGlobal;
                const obs = mon && mon.observer;
                return (obs && typeof obs.podarMemoriaInterna === 'function') ? obs.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('health_central', (opts) => {
                const hc = root && root.JusGovInstanciaHealthCentral;
                return (hc && typeof hc.podarMemoriaInterna === 'function') ? hc.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('watchdog_paralelo', (opts) => {
                const wp = root && root.JusGovInstanciaWatchdogParalelo;
                return (wp && typeof wp.podarMemoriaInterna === 'function') ? wp.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_storage_sync', (opts) => {
                const st = root && root.JusGovInstanciaKernelStorageSync;
                return (st && typeof st.podarCache === 'function') ? st.podarCache(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_contexto_abas', (opts) => {
                const ab = root && root.JusGovInstanciaKernelContextoAbas;
                return (ab && typeof ab.podarFechadas === 'function') ? ab.podarFechadas(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_permissoes', () => {
                const pr = root && root.JusGovInstanciaKernelPermissoes;
                return (pr && typeof pr.podarJanelas === 'function') ? pr.podarJanelas() : { ok: true, removidos: 0 };
            });
            this.registrarPodador('supervisor', (opts) => {
                const sp = root && root.JusGovInstanciaAutomateSupervisor;
                return (sp && typeof sp.podarMemoriaInterna === 'function') ? sp.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_event_bus', (opts) => {
                const eb = root && root.JusGovInstanciaKernelEventBus;
                return (eb && typeof eb.podarMemoriaInterna === 'function') ? eb.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_runtime_manager', () => {
                const rt = root && root.JusGovInstanciaKernelRuntimeManager;
                return (rt && typeof rt.podarEncerrados === 'function') ? rt.podarEncerrados() : { ok: true, removidos: 0 };
            });
            this.registrarPodador('kernel_resiliencia_clone', (opts) => {
                const cl = root && root.JusGovInstanciaKernelResilienciaClone;
                return (cl && typeof cl.podarMemoriaInterna === 'function') ? cl.podarMemoriaInterna(opts) : { ok: true, removidos: 0 };
            });
        }

        async inicializar() {
            this._destruido = false;
            this._inicializado = true;
            this.coletarDiagnostico();
            return true;
        }

        estaVivo() {
            return Boolean(!this._destruido && this._podadores);
        }

        registrarPodador(idRaw, fn) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim().toLowerCase();
            if (!k || typeof fn !== 'function') return false;
            this._podadores.set(k, fn);
            return true;
        }

        removerPodador(idRaw) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim().toLowerCase();
            return k ? this._podadores.delete(k) : false;
        }

        registrarMedidorMemoria(idRaw, fn) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim().toLowerCase();
            if (!k || typeof fn !== 'function') return false;
            this._medidores.set(k, fn);
            return true;
        }

        removerMedidorMemoria(idRaw) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim().toLowerCase();
            return k ? this._medidores.delete(k) : false;
        }

        _lerHeapNavegador() {
            try {
                const perf = (typeof performance !== 'undefined' && performance) || (root && root.performance) || null;
                const mem = perf && perf.memory;
                if (!mem || !Number.isFinite(mem.usedJSHeapSize) || !Number.isFinite(mem.jsHeapSizeLimit) || mem.jsHeapSizeLimit <= 0) {
                    return null;
                }
                const usadoMb = Math.round((mem.usedJSHeapSize / 1048576) * 10) / 10;
                const totalMb = Math.round((mem.totalJSHeapSize / 1048576) * 10) / 10;
                const limiteMb = Math.round((mem.jsHeapSizeLimit / 1048576) * 10) / 10;
                const usoPct = Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 1000) / 10;
                return { usadoMb, totalMb, limiteMb, usoPct };
            } catch (_) { return null; }
        }

        coletarDiagnostico() {
            if (this._destruido) {
                return { ok: false, nivel: 'inativo', heapMb: null, heapTotalMb: null, heapLimiteMb: null, heapUsoPct: null, cachesComunicador: null, totalItensCache: 0, containersAtivos: 0, podadoresRegistrados: 0, totalOtimizacoes: this._totalOtimizacoes, totalItensPodados: this._totalItensPodados, ultimaOtimizacaoTs: this._ultimaOtimizacaoTs, atualizadoEmTs: Date.now() };
            }
            const agora = Date.now();
            const heap = this._lerHeapNavegador();
            const com = root && root.JusGovComunicador;
            const estCom = (com && typeof com.obterEstatisticaMemoria === 'function') ? com.obterEstatisticaMemoria() : null;
            let extrasMedidos = 0;
            this._medidores.forEach((fnM) => { try { const v = Number(fnM() || 0); if (Number.isFinite(v) && v > 0) extrasMedidos += v; } catch (_) { } });
            const stK = !this._medidores.has('kernel_storage_sync') && root && root.JusGovInstanciaKernelStorageSync;
            const abK = !this._medidores.has('kernel_contexto_abas') && root && root.JusGovInstanciaKernelContextoAbas;
            const prK = !this._medidores.has('kernel_permissoes') && root && root.JusGovInstanciaKernelPermissoes;
            const extrasKernel = extrasMedidos
                + Number((stK && typeof stK.obterMetricas === 'function' && stK.obterMetricas().itensCache) || 0)
                + Number((abK && typeof abK.obterMetricas === 'function' && abK.obterMetricas().abasFechadasCache) || 0)
                + Number((prK && typeof prK.obterMetricas === 'function' && prK.obterMetricas().janelasAtivas) || 0);
            const totalItensCom = extrasKernel + (estCom
                ? (Number(estCom.ultimas || 0) + Number(estCom.ultimasPainel || 0) + Number(estCom.dlq || 0) + Number(estCom.dedup || 0) + Number(estCom.cacheAbas || 0) + Number(estCom.subchaves || 0) + Number(estCom.canais || 0))
                : 0);
            const containersAtivos = this._medidores.size;

            let nivel = 'saudavel';
            if (heap) {
                if (heap.usoPct >= this._limiarCriticoPct) nivel = 'critico';
                else if (heap.usoPct >= this._limiarAtencaoPct) nivel = 'atencao';
            } else if (totalItensCom > 480) {
                nivel = 'atencao';
            }

            const diag = {
                ok: nivel !== 'critico',
                nivel,
                heapMb: heap ? heap.usadoMb : null,
                heapTotalMb: heap ? heap.totalMb : null,
                heapLimiteMb: heap ? heap.limiteMb : null,
                heapUsoPct: heap ? heap.usoPct : null,
                cachesComunicador: estCom,
                totalItensCache: totalItensCom,
                containersAtivos,
                podadoresRegistrados: this._podadores.size,
                totalOtimizacoes: this._totalOtimizacoes,
                totalItensPodados: this._totalItensPodados,
                ultimaOtimizacaoTs: this._ultimaOtimizacaoTs,
                atualizadoEmTs: agora
            };
            this._ultimoDiagnostico = diag;
            return diag;
        }

        async otimizarMemoria(opcoes = {}) {
            if (this._destruido) {
                if (!this._registrarSingleton) return { ok: false, motivo: 'memoria_destruida', itensRemovidos: 0 };
                this.tentarAutoRecuperacao('otimizacao_sob_demanda');
            }
            if (this._otimizacaoEmAndamento) return await this._otimizacaoEmAndamento;
            const executar = async () => {
                const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
                const antes = this.coletarDiagnostico();
                let itensRemovidos = 0;
                const detalhes = {};
                for (const [idP, fnP] of Array.from(this._podadores.entries())) {
                    if (this._destruido) break;
                    try {
                        const r = await fnP(opts);
                        if (this._destruido) break;
                        const q = Number((r && r.removidos) || 0);
                        itensRemovidos += q;
                        detalhes[idP] = { ok: true, removidos: q };
                    } catch (errP) {
                        detalhes[idP] = { ok: false, erro: String((errP && errP.message) || errP) };
                    }
                }
                if (this._destruido) return { ok: false, motivo: 'memoria_destruida', itensRemovidos, antes, detalhes };
                this._totalOtimizacoes++;
                this._totalItensPodados += itensRemovidos;
                this._ultimaOtimizacaoTs = Date.now();
                const depois = this.coletarDiagnostico();
                const com = root && root.JusGovComunicador;
                if (com && typeof com.registrarTrafegoPonte === 'function') {
                    com.registrarTrafegoPonte({
                        owner: 'memoria',
                        destinos: ['health', 'monitor'],
                        canal: 'Comunicador · Memória',
                        acao: `KERNEL_MEMORIA_OTIMIZADA (${itensRemovidos} item(ns))`,
                        prioridade: opts.agressivo ? 'alta' : 'normal',
                        tipo: 'info'
                    });
                }
                return { ok: true, itensRemovidos, antes, depois, detalhes, ts: this._ultimaOtimizacaoTs };
            };
            this._otimizacaoEmAndamento = executar();
            try { return await this._otimizacaoEmAndamento; }
            finally { this._otimizacaoEmAndamento = null; }
        }

        async verificarETratarAutomatico() {
            if (this._destruido) return { ok: false, otimizado: false, motivo: 'memoria_destruida' };
            const diag = this.coletarDiagnostico();
            if (diag.nivel === 'critico' || diag.nivel === 'atencao') {
                return await this.otimizarMemoria({ agressivo: diag.nivel === 'critico', automatico: true });
            }
            return { ok: true, otimizado: false, diagnostico: diag };
        }

        tentarAutoRecuperacao(motivo = 'auto_recuperacao_interna') {
            try {
                this._destruido = false;
                if (!this._podadores || this._podadores.size === 0) {
                    this._podadores = new Map();
                    this._registrarPodadoresPadrao();
                }
                if (this._registrarSingleton && root && !root.JusGovInstanciaKernelMemoria) root.JusGovInstanciaKernelMemoria = this;
                const coord = root && root.__JUSGOV_TRIADE_COORD__;
                if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                    coord.registrarInstancia('kernel_memoria', this, { recuperado: true });
                }
                return this.estaVivo();
            } catch (_) { return false; }
        }

        destruir(opcoes = {}) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const intencional = Boolean(opts.intencional === true);
            const motivo = String(opts.motivo || (intencional ? 'encerramento_intencional' : 'fechamento_inesperado'));
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            try {
                if (this._registrarSingleton && coord && typeof coord.notificarPreFechamento === 'function') {
                    coord.notificarPreFechamento('kernel_memoria', { intencional, motivo, silencioso: Boolean(opts.silencioso) });
                }
                this._destruido = true;
                this._inicializado = false;
                if (intencional && this._podadores) this._podadores.clear();
                if (intencional && this._medidores) this._medidores.clear();
                if (root && root.JusGovInstanciaKernelMemoria === this) root.JusGovInstanciaKernelMemoria = null;
                if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_memoria', this);
                if (this._registrarSingleton && !intencional && opts.autoRecuperar !== false && coord && typeof coord.executarRecuperacaoCoordenada === 'function') {
                    coord.executarRecuperacaoCoordenada('kernel_memoria', {
                        origem: 'auto_recuperacao_kernel_memoria', motivo,
                        fnInterna: () => this.tentarAutoRecuperacao(motivo)
                    }).catch(() => { });
                }
                return true;
            } catch (errD) {
                if (this._registrarSingleton && coord && typeof coord.registrarFalhaFechamento === 'function') coord.registrarFalhaFechamento('kernel_memoria', errD);
                return false;
            }
        }
    }

    return JusGovKernelMemoria;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_memoria';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-memoria.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
