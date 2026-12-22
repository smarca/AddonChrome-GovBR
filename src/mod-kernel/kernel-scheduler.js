/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-scheduler.js
- Hash: 6d19c0ed59889e2d6fa812bdf8916a75
- Sign: 6e184b979d2bbf49565947788bca16dac2acf57ab376f1f452c32e20cf46dcf2
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-scheduler.js
 * - Classe Exportada: JusGovKernelScheduler (self.JusGovKernelScheduler) extends BaseModulo
 * - Responsabilidade: Orquestrador único 100% event-driven sobre chrome.alarms nativo
 *   (zero setInterval no SW): registro declarativo de tarefas periódicas, coalescência
 *   anti-tempestade ao despertar do sleep do SO, backoff exponencial em erros consecutivos
 *   e telemetria de execução para o painel do Kernel.
 * - Referências: ADR-252, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelScheduler = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelScheduler'; } inicializar() { return true; } destruir() { return true; } };

    const NULL_SCHED = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        registrarTarefa: () => false,
        removerTarefa: () => false,
        processarAlarme: async () => ({ ok: false, encontrada: false }),
        executarAgora: async () => ({ ok: false, encontrada: false }),
        obterMetricas: () => ({ ok: false, totalTarefas: 0, totalExecucoes: 0, totalErros: 0, emAndamento: 0 }),
        destruir: () => true
    });

    class JusGovKernelScheduler extends Base {
        static get NULL_OBJECT() { return NULL_SCHED; }

        constructor(opcoes = {}) {
            super('JusGovKernelScheduler');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._tarefas = new Map();
            this._emAndamento = new Set();
            this._onAlarmRef = null;
            this._stats = { totalExecucoes: 0, totalCoalescidas: 0, totalBackoffPuladas: 0, totalErros: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_scheduler', this);
            }
        }

        async inicializar() {
            this._destruido = false;
            if (!this._onAlarmRef && typeof chrome !== 'undefined' && chrome.alarms && chrome.alarms.onAlarm && typeof chrome.alarms.onAlarm.addListener === 'function') {
                this._onAlarmRef = (alarme) => {
                    if (this._destruido || !alarme || !alarme.name) return;
                    if (this._tarefas.has(alarme.name)) this.processarAlarme(alarme.name).catch(() => { });
                };
                chrome.alarms.onAlarm.addListener(this._onAlarmRef);
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        registrarTarefa(nomeRaw, cfg = {}) {
            if (this._destruido) return false;
            const nome = String(nomeRaw || '').trim();
            if (!nome || !cfg || typeof cfg.handler !== 'function') return false;
            const periodoMin = Math.max(0.5, Number(cfg.periodoMin || 1));
            const reg = {
                nome,
                periodoMin,
                handler: cfg.handler,
                backoffEmErro: cfg.backoffEmErro !== false,
                errosConsecutivos: 0,
                proximaPermitidaTs: 0,
                ultimaExecTs: 0,
                ultimaDuracaoMs: 0,
                totalExecucoes: 0,
                ultimoErro: ''
            };
            this._tarefas.set(nome, reg);
            if (cfg.agendarNativo !== false && typeof chrome !== 'undefined' && chrome.alarms && typeof chrome.alarms.create === 'function') {
                try {
                    chrome.alarms.get(nome, (ex) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (this._destruido || this._tarefas.get(nome) !== reg) return;
                        if (!ex || ex.periodInMinutes !== periodoMin) {
                            const delayMin = cfg.delayInicialMin !== undefined ? Math.max(0.1, Number(cfg.delayInicialMin)) : periodoMin;
                            try { chrome.alarms.create(nome, { delayInMinutes: delayMin, periodInMinutes: periodoMin }); } catch (_) { }
                        }
                    });
                } catch (_) { }
            }
            return true;
        }

        removerTarefa(nomeRaw) {
            if (this._destruido) return false;
            const nome = String(nomeRaw || '').trim();
            const ok = this._tarefas.delete(nome);
            if (ok && typeof chrome !== 'undefined' && chrome.alarms && typeof chrome.alarms.clear === 'function') {
                try { chrome.alarms.clear(nome); } catch (_) { }
            }
            return ok;
        }

        async executarAgora(nomeRaw) { return await this.processarAlarme(nomeRaw, { forcar: true }); }

        async processarAlarme(nomeRaw, opcoes = {}) {
            if (this._destruido) return { ok: false, encontrada: false, motivo: 'scheduler_destruido' };
            const nome = String(nomeRaw || '').trim();
            const reg = this._tarefas.get(nome);
            if (!reg) return { ok: false, encontrada: false };
            const agora = Date.now();
            if (this._emAndamento.has(nome)) {
                this._stats.totalCoalescidas++;
                return { ok: true, encontrada: true, coalescida: true };
            }
            if (!(opcoes && opcoes.forcar) && reg.proximaPermitidaTs > agora) {
                this._stats.totalBackoffPuladas++;
                return { ok: true, encontrada: true, puladaBackoff: true, aguardarMs: reg.proximaPermitidaTs - agora };
            }
            this._emAndamento.add(nome);
            const t0 = Date.now();
            try {
                await reg.handler({ nome, ts: t0 });
                if (this._destruido || this._tarefas.get(nome) !== reg) return { ok: false, encontrada: false, motivo: this._destruido ? 'scheduler_destruido' : 'tarefa_removida' };
                reg.errosConsecutivos = 0;
                reg.proximaPermitidaTs = 0;
                reg.ultimoErro = '';
                reg.ultimaExecTs = Date.now();
                reg.ultimaDuracaoMs = Math.max(0, reg.ultimaExecTs - t0);
                reg.totalExecucoes++;
                this._stats.totalExecucoes++;
                return { ok: true, encontrada: true, duracaoMs: reg.ultimaDuracaoMs };
            } catch (err) {
                const msgErr = String((err && err.message) || err);
                if (this._destruido || this._tarefas.get(nome) !== reg) return { ok: false, encontrada: false, erro: msgErr, motivo: this._destruido ? 'scheduler_destruido' : 'tarefa_removida' };
                reg.errosConsecutivos++;
                reg.ultimoErro = msgErr;
                reg.ultimaExecTs = Date.now();
                reg.ultimaDuracaoMs = Math.max(0, reg.ultimaExecTs - t0);
                this._stats.totalErros++;
                if (reg.backoffEmErro) {
                    const backoffMs = Math.min(900000, 30000 * Math.pow(2, Math.min(5, reg.errosConsecutivos - 1)));
                    reg.proximaPermitidaTs = Date.now() + backoffMs;
                }
                if (reg.errosConsecutivos >= 3 && root && root.JusGovInstanciaHealthCentral && typeof root.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    root.JusGovInstanciaHealthCentral.receberRelatoPassivo('kernel_scheduler', { codigo: 'SCHEDULER_TAREFA_FALHANDO', mensagem: `Tarefa ${nome}: ${reg.ultimoErro}`, ehBugProprio: false, severidade: 'warn' });
                }
                return { ok: false, encontrada: true, erro: reg.ultimoErro, errosConsecutivos: reg.errosConsecutivos };
            } finally {
                this._emAndamento.delete(nome);
            }
        }

        obterMetricas() {
            const tarefas = [];
            this._tarefas.forEach((r) => tarefas.push({
                nome: r.nome, periodoMin: r.periodoMin, totalExecucoes: r.totalExecucoes,
                ultimaExecTs: r.ultimaExecTs, ultimaDuracaoMs: r.ultimaDuracaoMs,
                errosConsecutivos: r.errosConsecutivos, ultimoErro: r.ultimoErro
            }));
            return Object.assign({ ok: !this._destruido, totalTarefas: this._tarefas.size, emAndamento: this._emAndamento.size, tarefas }, this._stats);
        }

        destruir() {
            if (this._onAlarmRef && typeof chrome !== 'undefined' && chrome.alarms && chrome.alarms.onAlarm && typeof chrome.alarms.onAlarm.removeListener === 'function') {
                try { chrome.alarms.onAlarm.removeListener(this._onAlarmRef); } catch (_) { }
            }
            this._onAlarmRef = null;
            this._destruido = true;
            this._emAndamento.clear();
            this._tarefas.clear();
            if (root && root.JusGovInstanciaKernelScheduler === this) root.JusGovInstanciaKernelScheduler = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_scheduler', this);
            return true;
        }
    }

    return JusGovKernelScheduler;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_scheduler';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-scheduler.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
