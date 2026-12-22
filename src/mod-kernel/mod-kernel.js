/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/mod-kernel.js
- Hash: ff24c08fdf6488b96141e8b69919449e
- Sign: b180d63a0077621722cecf16666210442cf11594a61ff94e9da45a21e3b713b5
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/mod-kernel.js
 * - Classe Exportada: JusGovModuloKernel (self.JusGovModuloKernel) extends BaseModulo
 * - Responsabilidade: Orquestrador raiz independente do módulo mod-kernel (Tríade de Resiliência,
 *   Comunicação, Observação, Monitoramento e Tratamento de Memória). Fornece ponte ativa e passiva
 *   entre contextos sem comunicação direta (Popup, Opções, Painel Lateral, Pomodoro, Abas, Offscreen e Studio).
 * - Referências: ADR-250, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38, ADR-121, ADR-244.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovModuloKernel = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'JusGovModuloKernel'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_KERNEL = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        obterMemoria: () => null,
        obterStorage: () => null,
        obterContextoAbas: () => null,
        obterScheduler: () => null,
        obterPermissoes: () => null,
        obterDiagnostico: () => null,
        obterUiBridgeHost: () => null,
        obterResilienciaClone: () => null,
        obterEventBus: () => null,
        obterRuntimeManager: () => null,
        encaminharPonte: async () => ({ ok: false, motivo: 'kernel_indisponivel' }),
        registrarReceptorLocal: () => false,
        removerReceptorLocal: () => false,
        obterResumoConsolidado: () => ({ ok: false, ativo: false }),
        tentarAutoRecuperacao: () => false,
        destruir: () => true
    });

    class JusGovModuloKernel extends Base {
        static get NULL_OBJECT() { return NULL_KERNEL; }

        constructor(opcoes = {}) {
            super('JusGovModuloKernel');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._inicializado = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._receptoresLocais = new Map();
            this._transitoriosCriados = [];
            this._memoria = opcoes.memoria || (this._registrarSingleton && root && root.JusGovInstanciaKernelMemoria) || null;
            if (!this._memoria && root && typeof root.JusGovKernelMemoria === 'function') {
                this._memoria = new root.JusGovKernelMemoria({ registrarSingleton: this._registrarSingleton });
                if (this._registrarSingleton && !root.JusGovInstanciaKernelMemoria) root.JusGovInstanciaKernelMemoria = this._memoria;
                else if (!this._registrarSingleton) this._transitoriosCriados.push(this._memoria);
            }
            const vivo = (x) => Boolean(x && typeof x === 'object' && x._destruido !== true && (typeof x.estaVivo !== 'function' || x.estaVivo()));
            const instSub = (chaveOp, globInst, globCls) => {
                let inst = (opcoes && vivo(opcoes[chaveOp]) && opcoes[chaveOp]) || (this._registrarSingleton && root && vivo(root[globInst]) && root[globInst]) || null;
                if (!inst && root && typeof root[globCls] === 'function') {
                    inst = new root[globCls]({ registrarSingleton: this._registrarSingleton });
                    if (this._registrarSingleton) root[globInst] = inst;
                    else this._transitoriosCriados.push(inst);
                }
                return inst;
            };
            this._storage = instSub('storage', 'JusGovInstanciaKernelStorageSync', 'JusGovKernelStorageSync');
            this._contextoAbas = instSub('contextoAbas', 'JusGovInstanciaKernelContextoAbas', 'JusGovKernelContextoAbas');
            this._scheduler = instSub('scheduler', 'JusGovInstanciaKernelScheduler', 'JusGovKernelScheduler');
            this._permissoes = instSub('permissoes', 'JusGovInstanciaKernelPermissoes', 'JusGovKernelPermissoes');
            this._diagnostico = instSub('diagnostico', 'JusGovInstanciaKernelDiagnostico', 'JusGovKernelDiagnostico');
            this._uiBridge = instSub('uiBridge', 'JusGovInstanciaKernelUiBridgeHost', 'JusGovKernelUiBridgeHost');
            this._resilienciaClone = instSub('resilienciaClone', 'JusGovInstanciaKernelResilienciaClone', 'JusGovKernelResilienciaClone');
            this._eventBus = instSub('eventBus', 'JusGovInstanciaKernelEventBus', 'JusGovKernelEventBus');
            this._runtimeManager = instSub('runtimeManager', 'JusGovInstanciaKernelRuntimeManager', 'JusGovKernelRuntimeManager');
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('mod_kernel', this);
            }
        }

        async inicializar() {
            this._destruido = false;
            this._inicializado = true;
            /* BUG-K12 (MV3): Dispara todos em paralelo (Promise.all) garantindo que listeners chrome.alarms/tabs/storage/permissions sejam registrados no turno síncrono 0 do SW antes de qualquer await */
            const subs = [this._memoria, this._storage, this._contextoAbas, this._scheduler, this._permissoes, this._diagnostico, this._uiBridge, this._resilienciaClone, this._eventBus, this._runtimeManager];
            await Promise.all(subs.map((s) => (s && typeof s.inicializar === 'function') ? s.inicializar() : null));
            return true;
        }

        estaVivo() {
            return Boolean(!this._destruido);
        }

        obterStorage() { return this._storage || (this._registrarSingleton && root && root.JusGovInstanciaKernelStorageSync) || null; }
        obterContextoAbas() { return this._contextoAbas || (this._registrarSingleton && root && root.JusGovInstanciaKernelContextoAbas) || null; }
        obterScheduler() { return this._scheduler || (this._registrarSingleton && root && root.JusGovInstanciaKernelScheduler) || null; }
        obterPermissoes() { return this._permissoes || (this._registrarSingleton && root && root.JusGovInstanciaKernelPermissoes) || null; }
        obterDiagnostico() { return this._diagnostico || (this._registrarSingleton && root && root.JusGovInstanciaKernelDiagnostico) || null; }
        obterUiBridgeHost() { return this._uiBridge || (this._registrarSingleton && root && root.JusGovInstanciaKernelUiBridgeHost) || null; }
        obterResilienciaClone() { return this._resilienciaClone || (this._registrarSingleton && root && root.JusGovInstanciaKernelResilienciaClone) || null; }
        obterEventBus() { return this._eventBus || (this._registrarSingleton && root && root.JusGovInstanciaKernelEventBus) || null; }
        obterRuntimeManager() { return this._runtimeManager || (this._registrarSingleton && root && root.JusGovInstanciaKernelRuntimeManager) || null; }

        obterMemoria() {
            if (this._destruido && !this._registrarSingleton) return null;
            if (this._memoria && (typeof this._memoria.estaVivo !== 'function' || this._memoria.estaVivo())) return this._memoria;
            if (this._registrarSingleton && root && root.JusGovInstanciaKernelMemoria && root.JusGovInstanciaKernelMemoria._destruido !== true) {
                this._memoria = root.JusGovInstanciaKernelMemoria;
                return this._memoria;
            }
            if (root && typeof root.JusGovKernelMemoria === 'function') {
                this._memoria = new root.JusGovKernelMemoria({ registrarSingleton: this._registrarSingleton });
                if (this._registrarSingleton) root.JusGovInstanciaKernelMemoria = this._memoria;
                else this._transitoriosCriados.push(this._memoria);
                return this._memoria;
            }
            return null;
        }

        registrarReceptorLocal(moduloId, fn) {
            if (this._destruido) return false;
            const k = String(moduloId || '').trim().toLowerCase();
            if (!k || typeof fn !== 'function') return false;
            this._receptoresLocais.set(k, fn);
            return true;
        }

        removerReceptorLocal(moduloId) {
            if (this._destruido) return false;
            const k = String(moduloId || '').trim().toLowerCase();
            return k ? this._receptoresLocais.delete(k) : false;
        }

        async encaminharPonte(opcoes = {}) {
            if (this._destruido) {
                if (!this._registrarSingleton) return { ok: false, motivo: 'kernel_destruido', entreguesLocais: [], remoto: null };
                this.tentarAutoRecuperacao('ponte_em_uso');
            }
            const o = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const origem = String(o.origem || o.owner || 'kernel').trim().toLowerCase();
            const destinos = Array.isArray(o.destinos) && o.destinos.length > 0
                ? o.destinos.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean)
                : [String(o.destino || 'background').trim().toLowerCase()];
            const acao = String(o.acao || 'evento').trim();
            const payload = (o.payload && typeof o.payload === 'object') ? o.payload : {};
            const com = root && root.JusGovComunicador;

            const entreguesLocais = [];
            const pendentesRemotos = [];
            for (const dest of destinos) {
                const fnLoc = this._receptoresLocais.get(dest);
                if (typeof fnLoc === 'function') {
                    try {
                        const rL = await fnLoc(Object.assign({ origem, destino: dest, acao }, payload));
                        entreguesLocais.push({ destino: dest, ok: true, resposta: rL });
                    } catch (eL) {
                        entreguesLocais.push({ destino: dest, ok: false, erro: String((eL && eL.message) || eL) });
                    }
                } else {
                    pendentesRemotos.push(dest);
                }
            }

            if (entreguesLocais.length > 0 && com && typeof com.registrarTrafegoPonte === 'function') {
                com.registrarTrafegoPonte({
                    owner: origem,
                    destinos: entreguesLocais.map((x) => x.destino),
                    canal: 'Comunicador · Memória (Kernel)',
                    acao,
                    prioridade: o.prioridade || 'normal',
                    tipo: o.tipo || 'info'
                });
            }

            let respRemoto = null;
            if (!this._destruido && pendentesRemotos.length > 0) {
                const pktRem = {
                    acao: 'KERNEL_PONTE_ENCAMINHAR',
                    origem,
                    destinos: pendentesRemotos,
                    destinoFinal: pendentesRemotos.join(', '),
                    subacao: acao,
                    payload,
                    tabIdAlvo: Number(o.tabIdAlvo || 0),
                    prioridade: o.prioridade || 'normal',
                    tipoTrafego: o.tipo || ''
                };
                if (com && typeof com.enviarRuntimeSegura === 'function') {
                    respRemoto = await new Promise((resolve) => {
                        try { com.enviarRuntimeSegura(origem, pktRem, (r) => resolve(r || { ok: false })); }
                        catch (eR) { resolve({ ok: false, erro: String((eR && eR.message) || eR) }); }
                    });
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    respRemoto = await new Promise((resolve) => {
                        try { chrome.runtime.sendMessage(pktRem, (r) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; resolve(r || { ok: false }); }); }
                        catch (eR) { resolve({ ok: false, erro: String((eR && eR.message) || eR) }); }
                    });
                }
            }

            return {
                ok: entreguesLocais.some((x) => x.ok) || Boolean(respRemoto && respRemoto.ok),
                origem,
                destinos,
                entreguesLocais,
                remoto: respRemoto,
                ts: Date.now()
            };
        }

        obterResumoConsolidado() {
            const com = root && root.JusGovComunicador;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            const mem = this.obterMemoria();
            return {
                ok: this.estaVivo(),
                ativo: this.estaVivo(),
                memoria: mem ? mem.coletarDiagnostico() : null,
                storageSync: this._storage && typeof this._storage.obterMetricas === 'function' ? this._storage.obterMetricas() : null,
                contextoAbas: this._contextoAbas && typeof this._contextoAbas.obterMetricas === 'function' ? this._contextoAbas.obterMetricas() : null,
                scheduler: this._scheduler && typeof this._scheduler.obterMetricas === 'function' ? this._scheduler.obterMetricas() : null,
                permissoes: this._permissoes && typeof this._permissoes.obterMetricas === 'function' ? this._permissoes.obterMetricas() : null,
                uiBridge: this._uiBridge && typeof this._uiBridge.obterResumo === 'function' ? this._uiBridge.obterResumo() : null,
                resilienciaClone: this._resilienciaClone && typeof this._resilienciaClone.obterMetricas === 'function' ? this._resilienciaClone.obterMetricas() : null,
                eventBus: this._eventBus && typeof this._eventBus.obterMetricas === 'function' ? this._eventBus.obterMetricas() : null,
                runtimeManager: this._runtimeManager && typeof this._runtimeManager.obterMetricas === 'function' ? this._runtimeManager.obterMetricas() : null,
                diagnostico: { ok: Boolean(this._diagnostico && (typeof this._diagnostico.estaVivo !== 'function' || this._diagnostico.estaVivo())) },
                comunicador: com && typeof com.obterMetricas === 'function' ? com.obterMetricas() : null,
                triade: com && typeof com.obterStatusTriade === 'function' ? com.obterStatusTriade() : null,
                resiliencia: coord && typeof coord.obterResumoResiliencia === 'function' ? coord.obterResumoResiliencia() : null,
                receptoresLocais: Array.from(this._receptoresLocais.keys()),
                ts: Date.now()
            };
        }

        tentarAutoRecuperacao(motivo = 'auto_recuperacao_interna') {
            try {
                this._destruido = false;
                this.obterMemoria();
                if (this._registrarSingleton && root && !root.JusGovInstanciaKernel) root.JusGovInstanciaKernel = this;
                const coord = root && root.__JUSGOV_TRIADE_COORD__;
                if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                    coord.registrarInstancia('mod_kernel', this, { recuperado: true });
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
                    coord.notificarPreFechamento('mod_kernel', { intencional, motivo, silencioso: Boolean(opts.silencioso) });
                }
                this._destruido = true;
                this._inicializado = false;
                if (intencional || !this._registrarSingleton) this._receptoresLocais.clear();
                if (!this._registrarSingleton && Array.isArray(this._transitoriosCriados)) {
                    this._transitoriosCriados.forEach((s) => { try { if (s && typeof s.destruir === 'function') s.destruir({ intencional: true, silencioso: true, autoRecuperar: false }); } catch (_) { } });
                    this._transitoriosCriados.length = 0;
                }
                if (root && root.JusGovInstanciaKernel === this) root.JusGovInstanciaKernel = null;
                if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('mod_kernel', this);
                if (this._registrarSingleton && !intencional && opts.autoRecuperar !== false && coord && typeof coord.executarRecuperacaoCoordenada === 'function') {
                    coord.executarRecuperacaoCoordenada('mod_kernel', {
                        origem: 'auto_recuperacao_mod_kernel', motivo,
                        fnInterna: () => this.tentarAutoRecuperacao(motivo)
                    }).catch(() => { });
                }
                return true;
            } catch (errD) {
                if (this._registrarSingleton && coord && typeof coord.registrarFalhaFechamento === 'function') coord.registrarFalhaFechamento('mod_kernel', errD);
                return false;
            }
        }
    }

    return JusGovModuloKernel;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'mod_kernel';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/mod-kernel.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
