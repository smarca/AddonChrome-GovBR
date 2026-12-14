/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-watchdog.js
- Hash: 6188df8cdcfd6a878c276ad38732b523
- Sign: ceb323323b9c5b620b764c1c7cabd7f26186de6a63ab3527e3b81e83da91874c
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-watchdog.js
 * - Classe Exportada: JusGovAutomateWatchdog (UMD/IIFE)
 * - Responsabilidade: Cão de Guarda (Watchdog) independente de vivacidade (Liveness)
 *   com mecanismo de Heartbeat/Kick periódico e recuperação automática escalonada
 *   contra travamentos, loops infinitos, sessões órfãs ou hibernação do Service Worker MV3.
 * - Referências: ADR-012, ADR-013, ARQ-23, ARQ-28.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateWatchdog = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CHAVE_STORAGE_WATCHDOG = 'jusgovAutomateWatchdogEstado';

    /**
     * Supervisor independente de vivacidade (Liveness) baseado em Heartbeat / Kick.
     */
    class JusGovAutomateWatchdog {
        constructor(opcoes = {}) {
            this._observer = opcoes.observer || null;
            this._limitePadraoWorkerMs = Number(opcoes.limitePadraoWorkerMs || 120000);
            this._limiteMonitorCoreMs = Number(opcoes.limiteMonitorCoreMs || 180000);
            this._alvos = new Map();
            this._verificacaoEmAndamento = false;
            this._incidentes = [];
            this._totalRecuperacoes = 0;
            this._ultimoTickTs = Date.now();
            this._iniciadoEmTs = Date.now();
            this._estadoGeral = 'saudavel';
        }

        /**
         * Conecta o Watchdog ao barramento Observer para publicar saúde e incidentes.
         */
        definirObserver(observer) {
            this._observer = observer || null;
        }

        /**
         * Restaura histórico recente de incidentes e recuperações após despertar do Service Worker MV3.
         */
        async hidratarDeSessao() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
                    const st = await chrome.storage.session.get([CHAVE_STORAGE_WATCHDOG]).catch(() => ({}));
                    const salvo = st && st[CHAVE_STORAGE_WATCHDOG];
                    if (salvo && typeof salvo === 'object') {
                        this._totalRecuperacoes = Number(salvo.totalRecuperacoes || 0);
                        if (Array.isArray(salvo.incidentes)) {
                            this._incidentes = salvo.incidentes.slice(-40);
                        }
                    }
                }
            } catch (_) { }
            this.alimentar('monitor_core', { tipo: 'core', limiteMs: this._limiteMonitorCoreMs, origem: 'hidratacao' });
        }

        /**
         * Persiste resumo enxuto do Watchdog em chrome.storage.session.
         */
        _persistirSessao() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
                    chrome.storage.session.set({
                        [CHAVE_STORAGE_WATCHDOG]: {
                            estadoGeral: this._estadoGeral,
                            ultimoTickTs: this._ultimoTickTs,
                            totalRecuperacoes: this._totalRecuperacoes,
                            incidentes: this._incidentes.slice(-40)
                        }
                    }).catch(() => { });
                }
            } catch (_) { }
        }

        /**
         * Alimenta (kick) o temporizador de vivacidade de um alvo supervisionado (core ou worker/sessão).
         */
        alimentar(alvoId, meta = {}) {
            try {
                if (this._alvos.size >= 250 && !this._alvos.has(String(alvoId || ''))) {
                    const primK = this._alvos.keys().next().value;
                    if (primK && primK !== 'monitor_core') this._alvos.delete(primK);
                }
            } catch (_) { }
            const id = String(alvoId || '').trim();
            if (!id) return null;
            const agora = Date.now();
            const anterior = this._alvos.get(id) || {};
            const registro = Object.assign({}, anterior, meta, {
                id,
                tipo: String(meta.tipo || anterior.tipo || 'worker'),
                limiteMs: Number(meta.limiteMs || anterior.limiteMs || (id === 'monitor_core' ? this._limiteMonitorCoreMs : this._limitePadraoWorkerMs)),
                ultimoKickTs: agora,
                kicks: Number(anterior.kicks || 0) + 1,
                status: 'ativo'
            });
            this._alvos.set(id, registro);
            return registro;
        }

        /**
         * Remove um alvo supervisionado encerrado normalmente (ex.: usuário clicou em Parar).
         */
        removerAlvo(alvoId) {
            return this._alvos.delete(String(alvoId || '').trim());
        }

        /**
         * Executa varredura periódica de vivacidade (disparada por chrome.alarms ou eventos).
         * Se qualquer alvo exceder seu limite sem heartbeat, aciona a rotina corretiva fornecida.
         */
        async verificarVivacidade(callbacks = {}) {
            if (this._verificacaoEmAndamento) return this.obterResumoSaude();
            this._verificacaoEmAndamento = true;
            try {
                const agora = Date.now();
                this._ultimoTickTs = agora;
                const expirados = [];

                this._alvos.forEach((alvo, id) => {
                    if (!alvo || alvo.status === 'pausado') return;
                    const silencioMs = Math.max(0, agora - Number(alvo.ultimoKickTs || 0));
                    if (silencioMs > alvo.limiteMs) {
                        expirados.push({ id, alvo, silencioMs });
                    }
                });

                const comTimeout = (prom, ms = 8000) => Promise.race([
                    Promise.resolve().then(() => prom),
                    new Promise((_, rej) => setTimeout(() => rej(new Error('watchdog_cb_timeout')), ms))
                ]);

                const processarExpirado = async ({ id, alvo, silencioMs }) => {
                    this._totalRecuperacoes++;
                    const incidente = {
                        ts: agora,
                        alvoId: id,
                        tipo: alvo.tipo,
                        silencioMs,
                        acaoCorretiva: id === 'monitor_core' ? 'reidratar_monitor_core' : 'recuperar_worker_travado'
                    };
                    this._incidentes.push(incidente);
                    if (this._incidentes.length > 40) this._incidentes.shift();

                    try {
                        if (typeof callbacks.aoDetectarTrava === 'function') {
                            await comTimeout(callbacks.aoDetectarTrava({ id, contextoId: alvo.contextoId || '', tabId: Number(alvo.tabId || 0), atrasoMs: silencioMs }), 4000).catch(() => { });
                        }
                        if (id === 'monitor_core' && typeof callbacks.aoRecuperarCore === 'function') {
                            await comTimeout(callbacks.aoRecuperarCore(incidente), 8000);
                            this.alimentar('monitor_core', { origem: 'auto_recuperacao' });
                        } else if (typeof callbacks.aoExpirarWorker === 'function') {
                            const manteveVivo = await comTimeout(callbacks.aoExpirarWorker(id, alvo, incidente), 8000);
                            if (manteveVivo) this.alimentar(id, { origem: 'watchdog_reconfirmado' });
                            else this._alvos.delete(id);
                        } else {
                            if (id !== 'monitor_core') this._alvos.delete(id);
                        }
                    } catch (_) {
                        if (id !== 'monitor_core') this._alvos.delete(id);
                    }

                    try {
                        if (this._observer && typeof this._observer.publicar === 'function') {
                            this._observer.publicar('erros', {
                                origem: 'watchdog',
                                fase: 'liveness',
                                syslogNivel: 4,
                                severidade: 'warning',
                                codigo: 'WDT_TIMEOUT_RECUPERADO',
                                mensagem: `Watchdog recuperou "${id}" após ${Math.round(silencioMs / 1000)}s sem heartbeat.`,
                                contextoId: alvo.contextoId || '',
                                tabId: Number(alvo.tabId || 0)
                            });
                        }
                    } catch (_) { }
                };

                /* Multi-paralelismo controlado: até 6 recuperações simultâneas por lote (Promise.allSettled) */
                const LOTE_PARALELO = 6;
                for (let i = 0; i < expirados.length; i += LOTE_PARALELO) {
                    const fatia = expirados.slice(i, i + LOTE_PARALELO);
                    await Promise.allSettled(fatia.map((item) => processarExpirado(item)));
                }

                this._estadoGeral = expirados.length > 0 ? 'recuperado' : 'saudavel';
                try { this._persistirSessao(); } catch (_) { }
                const resumo = this.obterResumoSaude();
                try {
                    if (this._observer && typeof this._observer.publicar === 'function') {
                        this._observer.publicar('watchdog', resumo);
                    }
                } catch (_) { }
                return resumo;
            } catch (_) {
                return this.obterResumoSaude();
            } finally {
                this._verificacaoEmAndamento = false;
            }
        }

        /**
         * Retorna diagnóstico consolidado de vivacidade para Opções, Studio e Monitor Global.
         */
        obterResumoSaude() {
            const alvosLista = [];
            const agora = Date.now();
            this._alvos.forEach((a) => {
                alvosLista.push({
                    id: a.id,
                    tipo: a.tipo,
                    status: a.status,
                    contextoId: a.contextoId || '',
                    tabId: Number(a.tabId || 0),
                    silencioMs: Math.max(0, agora - Number(a.ultimoKickTs || agora)),
                    limiteMs: a.limiteMs,
                    kicks: Number(a.kicks || 0)
                });
            });
            return {
                estadoGeral: this._estadoGeral,
                ultimoTickTs: this._ultimoTickTs,
                uptimeMs: Math.max(0, agora - this._iniciadoEmTs),
                totalAlvosSupervisionados: this._alvos.size,
                totalRecuperacoes: this._totalRecuperacoes,
                alvos: alvosLista,
                incidentesRecentes: this._incidentes.slice(-10)
            };
        }
    }

    return JusGovAutomateWatchdog;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_watchdog";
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
            origem: "src/mod-automate/automate-watchdog.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
