/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Cliente Unificado de Sincronização de UI - Micro-Batch + rAF)
- Origem: src/lib/lib-ui-sync-cliente.js
- Hash: fc3103490bef1693f636dd2b00efc009
- Sign: 4558f36ea1747ba41eae35fd76fdbfeed24422743438963d94b659e636c574ca
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-sync-cliente.js
 * - Classe Exportada: JusGovUiSyncCliente (self.JusGovUiSyncCliente)
 * - Responsabilidade: Cliente único leve para todas as UIs da extensão (`popup`, `options`,
 *   `sidepanel` e `studio`), conectando-se via `Port` persistente (`JUSGOV_OBSERVER::<perfil>`)
 *   ao Motor de Fila Priorizada P0/P1/P2 em Micro-Batch (`__jusgovBatch`), com hidratação única
 *   imediata, consultas passivas sob demanda com failback via `JusGovComunicador`, reconexão com
 *   backoff + jitter e coalescência de renderização por `requestAnimationFrame` (60 FPS, Zero-CPU oculto).
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ADR-116, ADR-126, ADR-127, ADR-128.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovUiSyncCliente = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const NULL_UI_SYNC_CLIENTE = Object.freeze({
        conectar: () => false,
        destruir: () => true,
        assinar: () => () => { },
        solicitar: async () => ({ ok: false, erro: 'null_object' }),
        atualizarTopicos: () => false,
        obterStatus: () => ({ conectado: false, perfil: 'null', lotesRecebidos: 0, itensRecebidos: 0 })
    });

    class JusGovUiSyncCliente {
        static get NULL_OBJECT() {
            return NULL_UI_SYNC_CLIENTE;
        }

        constructor(opcoes = {}) {
            this._perfil = String(opcoes.perfil || 'popup').trim().toLowerCase();
            this._topicos = Array.isArray(opcoes.topicos) ? opcoes.topicos.slice() : null;
            this._onEvento = typeof opcoes.onEvento === 'function' ? opcoes.onEvento : null;
            this._onQuadroRender = typeof opcoes.onQuadroRender === 'function' ? opcoes.onQuadroRender : null;
            this._assinantes = new Map();
            this._port = null;
            this._destruido = false;
            this._tentativasReconexao = 0;
            this._timerReconexao = null;
            this._reqSeq = 0;
            this._reqsPendentes = new Map();
            this._dirtyFlags = new Set();
            this._rafAgendado = false;
            this._lotesRecebidos = 0;
            this._itensRecebidos = 0;
            this._ultimoTs = 0;
            this._onVisChange = null;
            this._onUnload = null;
            this._canalCom = (root && root.JusGovComunicador && typeof root.JusGovComunicador.obterCanal === 'function')
                ? root.JusGovComunicador.obterCanal(this._perfil === 'opcoes' ? 'options' : (this._perfil === 'studio' || this._perfil === 'popup' || this._perfil === 'sidepanel' ? this._perfil : 'comunicador'))
                : null;
        }

        obterStatus() {
            return {
                conectado: Boolean(this._port),
                perfil: this._perfil,
                lotesRecebidos: this._lotesRecebidos,
                itensRecebidos: this._itensRecebidos,
                ultimoTs: this._ultimoTs,
                tentativasReconexao: this._tentativasReconexao
            };
        }

        assinar(topico, fn) {
            try {
                const tp = String(topico || '*').trim().toLowerCase();
                if (typeof fn !== 'function') return () => { };
                if (!this._assinantes.has(tp)) this._assinantes.set(tp, new Set());
                this._assinantes.get(tp).add(fn);
                return () => { try { const s = this._assinantes.get(tp); if (s) s.delete(fn); } catch (_) { } };
            } catch (_) {
                return () => { };
            }
        }

        _marcarSujoEAgendarQuadro(topico) {
            this._dirtyFlags.add(String(topico || 'estado'));
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            if (this._rafAgendado || !this._onQuadroRender) return;
            this._rafAgendado = true;
            const agendar = (typeof requestAnimationFrame === 'function')
                ? requestAnimationFrame
                : (cb) => setTimeout(cb, 16);
            agendar(() => {
                this._rafAgendado = false;
                if (this._destruido || this._dirtyFlags.size === 0) return;
                const flags = Array.from(this._dirtyFlags);
                this._dirtyFlags.clear();
                try { this._onQuadroRender(flags); } catch (_) { }
            });
        }

        _despacharItem(item) {
            if (!item || typeof item !== 'object') return;
            const topico = String(item.topico || 'estado');
            const dados = item.dados;
            this._itensRecebidos++;
            this._ultimoTs = Number(item.ts || Date.now());
            try { if (this._onEvento) this._onEvento(topico, dados, item); } catch (_) { }
            const setEsp = this._assinantes.get(topico);
            if (setEsp) setEsp.forEach((fn) => { try { fn(dados, item); } catch (_) { } });
            const setAll = this._assinantes.get('*');
            if (setAll) setAll.forEach((fn) => { try { fn(topico, dados, item); } catch (_) { } });
            this._marcarSujoEAgendarQuadro(topico);
            try {
                const uiCtl = (typeof window !== 'undefined' && window.JusGovInterfaceUsuario) || (typeof self !== 'undefined' && self.JusGovInterfaceUsuario) || null;
                if (uiCtl && typeof uiCtl.pulsarTodosIndicadores === 'function') {
                    const stInf = topico === 'erros' ? 'erro' : (topico === 'watchdog' && dados && dados.alerta ? 'alerta' : null);
                    const emIdleInf = (dados && typeof dados.emIdle === 'boolean')
                        ? dados.emIdle
                        : (topico === 'execucao' ? Boolean(dados && dados.executando === false) : undefined);
                    uiCtl.pulsarTodosIndicadores(stInf, { topico, perfil: this._perfil, emIdle: emIdleInf });
                }
            } catch (_) { }
        }

        conectar() {
            if (this._destruido || this._port) return Boolean(this._port);
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return false;
            try {
                const port = chrome.runtime.connect({ name: `JUSGOV_OBSERVER::${this._perfil}` });
                this._port = port;
                this._tentativasReconexao = 0;

                port.onMessage.addListener((msg) => {
                    try {
                        if (!msg || typeof msg !== 'object') return;
                        if (msg.__jusgovRespPassiva && msg.reqId && this._reqsPendentes.has(msg.reqId)) {
                            const pend = this._reqsPendentes.get(msg.reqId);
                            this._reqsPendentes.delete(msg.reqId);
                            clearTimeout(pend.timer);
                            pend.resolve(msg.dados || { ok: Boolean(msg.ok) });
                            return;
                        }
                        if (msg.__jusgovBatch && Array.isArray(msg.itens)) {
                            this._lotesRecebidos++;
                            for (let i = 0; i < msg.itens.length; i++) this._despacharItem(msg.itens[i]);
                            return;
                        }
                        if (msg.__jusgovObserver) {
                            this._lotesRecebidos++;
                            this._despacharItem(msg);
                        }
                    } catch (_) { }
                });

                port.onDisconnect.addListener(() => {
                    this._port = null;
                    this._reqsPendentes.forEach((pend) => {
                        clearTimeout(pend.timer);
                        try { pend.resolve({ ok: false, erro: 'porta_desconectada' }); } catch (_) { }
                    });
                    this._reqsPendentes.clear();
                    if (!this._destruido) this._agendarReconexao();
                });

                try {
                    const _assinarPktPort = (obj) => {
                        const com = (typeof self !== 'undefined' && self.JusGovComunicador) || (typeof window !== 'undefined' && window.JusGovComunicador) || null;
                        if (com && typeof com.assinarDados === 'function') {
                            const meta = com.obterMetadadosSeguranca ? com.obterMetadadosSeguranca() : {};
                            obj.secMode = meta.secMode || 'sessao';
                            obj.secKeyFp = meta.secKeyFp || '';
                            obj.secSig = com.assinarDados(`${obj.acao || ''}|${obj.perfil || ''}|${obj.reqId || ''}`, 'observer_port', obj.secMode);
                        }
                        return obj;
                    };
                    port.postMessage(_assinarPktPort({ acao: 'OBSERVER_ATIVAR_BATCH', perfil: this._perfil, topicos: this._topicos }));
                    port.postMessage(_assinarPktPort({ acao: 'OBSERVER_HIDRATAR_UNICO', perfil: this._perfil }));
                } catch (_) { }

                if (typeof document !== 'undefined' && !this._onVisChange) {
                    this._onVisChange = () => {
                        if (document.visibilityState === 'visible' && this._dirtyFlags.size > 0) {
                            this._marcarSujoEAgendarQuadro('visibilidade');
                        }
                    };
                    document.addEventListener('visibilitychange', this._onVisChange, { passive: true });
                }
                if (typeof window !== 'undefined' && !this._onUnload) {
                    this._onUnload = () => { this.destruir(); };
                    window.addEventListener('beforeunload', this._onUnload, { once: true });
                }
                return true;
            } catch (_) {
                this._port = null;
                this._agendarReconexao();
                return false;
            }
        }

        _agendarReconexao() {
            if (this._destruido || this._timerReconexao) return;
            this._tentativasReconexao++;
            const baseMs = Math.min(10000, 400 * Math.pow(1.6, Math.min(8, this._tentativasReconexao - 1)));
            const jitter = Math.floor(Math.random() * 250);
            this._timerReconexao = setTimeout(() => {
                this._timerReconexao = null;
                if (!this._destruido) this.conectar();
            }, baseMs + jitter);
        }

        atualizarTopicos(listaTopicos) {
            try {
                if (!Array.isArray(listaTopicos)) return false;
                this._topicos = listaTopicos.slice();
                if (this._port && typeof this._port.postMessage === 'function') {
                    this._port.postMessage({ acao: 'OBSERVER_ATUALIZAR_FILTRO', topicos: this._topicos });
                    return true;
                }
            } catch (_) { }
            return false;
        }

        solicitar(acao, payload = {}, timeoutMs = 4000) {
            const ms = Math.max(500, Math.min(15000, Number(timeoutMs) || 4000));
            const viaComunicador = () => new Promise((resolve) => {
                let fim = false;
                const t = setTimeout(() => { if (!fim) { fim = true; resolve({ ok: false, erro: 'timeout_ipc' }); } }, ms);
                const concluir = (r) => { if (fim) return; fim = true; clearTimeout(t); resolve(r || { ok: false }); };
                if (this._canalCom && typeof this._canalCom.enviarRuntime === 'function') {
                    try { this._canalCom.enviarRuntime(Object.assign({ acao }, payload || {}), concluir); return; } catch (_) { }
                }
                if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
                    concluir({ ok: false, erro: 'runtime_indisponivel' }); return;
                }
                try {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('interface_usuario', Object.assign({ acao }, payload || {}), (r) => {
                        if (chrome.runtime && chrome.runtime.lastError) { concluir({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                        concluir(r);
                    });
                } catch (e) { concluir({ ok: false, erro: String((e && e.message) || e) }); }
            });

            if (this._port && typeof this._port.postMessage === 'function') {
                return new Promise((resolve) => {
                    const reqId = `ui_${Date.now().toString(36)}_${++this._reqSeq}`;
                    const timer = setTimeout(() => {
                        this._reqsPendentes.delete(reqId);
                        viaComunicador().then(resolve);
                    }, Math.min(ms, 2500));
                    this._reqsPendentes.set(reqId, { resolve, timer });
                    try {
                        this._port.postMessage({ acao: 'OBSERVER_SOLICITAR_PASSIVO', reqId, subacao: acao, payload: payload || {} });
                    } catch (_) {
                        clearTimeout(timer);
                        this._reqsPendentes.delete(reqId);
                        viaComunicador().then(resolve);
                    }
                });
            }
            return viaComunicador();
        }

        destruir() {
            this._destruido = true;
            try { if (this._timerReconexao) clearTimeout(this._timerReconexao); } catch (_) { }
            this._timerReconexao = null;
            try { if (this._port) this._port.disconnect(); } catch (_) { }
            this._port = null;
            try { if (this._onVisChange && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this._onVisChange); } catch (_) { }
            this._onVisChange = null;
            this._dirtyFlags.clear();
            this._assinantes.clear();
            return true;
        }
    }

    return JusGovUiSyncCliente;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_ui_sync_cliente";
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
            origem: "src/lib/lib-ui-sync-cliente.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
