/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-base-modulo.js
- Hash: 96fa9fc4593f7cd0eb6ec4d63954636c
- Sign: e50e408927cae5b6a04cb58cf39b266fc16ecbe4dcd98270aa1ceb2ca3d136fe
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Classes-Base POO Reutilizáveis (Herança & Polimorfismo)
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-base-modulo.js
 * - Classes Exportadas:
 *     BaseModulo (self.JusGovBaseModulo / window.JusGovBaseModulo),
 *     BaseSyncCfg (self.JusGovBaseSyncCfg / window.JusGovBaseSyncCfg),
 *     BaseDomListeners (self.JusGovBaseDomListeners / window.JusGovBaseDomListeners)
 * - Métodos Polimórficos: inicializar(), aplicarConfig(cfg), registrarEventos(signal), destruir()
 * - Regras / Seções: ENG-00 (Prioridade -1: 15 Pilares POO - Herança extends, Polimorfismo,
 *   Encapsulamento, Abstração, Reusabilidade), ARQ-10 (Seção 6.262)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) HERANÇA REAL (`extends`) E POLIMORFISMO:
 *    Fornece 3 classes-base abstratas reutilizáveis por todos os módulos do projeto:
 *    - `BaseModulo`: ciclo de vida padronizado (`inicializar`, `aplicarConfig`, `destruir`),
 *      verificação segura de contexto vivo da extensão e encapsulamento de estado `#ativo`.
 *    - `BaseSyncCfg extends BaseModulo`: gerencia `chrome.storage.onChanged` e
 *      `chrome.runtime.onMessage` com teardown determinístico (`removerOuvintes()`),
 *      eliminando duplicação de boilerplate de sincronização entre módulos.
 *    - `BaseDomListeners extends BaseModulo`: gerencia `AbortController`, guarda
 *      `protegerContexto(fn)` e desmontagem atômica via `destruir()`.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        const exp = fabrica();
        raiz.JusGovBaseModulo = exp.BaseModulo;
        raiz.JusGovBaseSyncCfg = exp.BaseSyncCfg;
        raiz.JusGovBaseDomListeners = exp.BaseDomListeners;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Classe principal do módulo: BaseModulo */
    class BaseModulo {
        #nome = 'BaseModulo';
        #inicializado = false;
        #ativo = true;

        constructor(nome = 'BaseModulo') {
            this.#nome = String(nome || 'BaseModulo');
        }

        get nomeModulo() {
            return this.#nome;
        }

        get inicializado() {
            return this.#inicializado;
        }

        get ativo() {
            return this.#ativo;
        }

        set ativo(v) {
            this.#ativo = Boolean(v);
        }

        /* Método: marcar Inicializado */
        marcarInicializado(valor = true) {
            this.#inicializado = Boolean(valor);
        }

        /* Método: verificar Contexto Extensao Vivo */
        verificarContextoExtensaoVivo() {
            try {
                if (typeof chrome === 'undefined' || !chrome.runtime) return true;
                return Boolean(chrome.runtime.id);
            } catch (_) {
                return false;
            }
        }

        /* Método: inicializar */
        inicializar() {
            this.#inicializado = true;
            return true;
        }

        /* Método: aplicar Config */
        aplicarConfig(_cfg) {
            return true;
        }

        /* Método: destruir */
        destruir() {
            this.#inicializado = false;
            return true;
        }
    }

    /* Classe principal do módulo: BaseSyncCfg */
    class BaseSyncCfg extends BaseModulo {
        #ouvinteStorage = null;
        #ouvinteMensagem = null;
        #ouvintesRegistrados = false;

        constructor(nome = 'BaseSyncCfg') {
            super(nome);
        }

        get ouvintesRegistrados() {
            return this.#ouvintesRegistrados;
        }

        /* Método: registrar Ouvintes Ipc */
        registrarOuvintesIpc(aoMudarStorageFn, aoReceberMensagemFn) {
            this.removerOuvintes();
            if (typeof chrome === 'undefined') return false;
            try {
                if (typeof aoMudarStorageFn === 'function' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                    this.#ouvinteStorage = (changes, area) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return;
                        }
                        try { aoMudarStorageFn(changes, area); } catch (_) { }
                    };
                    chrome.storage.onChanged.addListener(this.#ouvinteStorage);
                }
                if (typeof aoReceberMensagemFn === 'function' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
                    this.#ouvinteMensagem = (msg, sender, sendResponse) => {
                        if (!this.verificarContextoExtensaoVivo()) {
                            this.removerOuvintes();
                            return false;
                        }
                        try { return aoReceberMensagemFn(msg, sender, sendResponse); } catch (_) { return false; }
                    };
                    chrome.runtime.onMessage.addListener(this.#ouvinteMensagem);
                }
                this.#ouvintesRegistrados = true;
                return true;
            } catch (_) {
                return false;
            }
        }

        /* Método: remover Ouvintes */
        removerOuvintes() {
            if (!this.#ouvintesRegistrados) return false;
            this.#ouvintesRegistrados = false;
            try {
                if (this.#ouvinteStorage && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.removeListener === 'function') {
                    chrome.storage.onChanged.removeListener(this.#ouvinteStorage);
                }
            } catch (_) { }
            try {
                if (this.#ouvinteMensagem && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.removeListener === 'function') {
                    chrome.runtime.onMessage.removeListener(this.#ouvinteMensagem);
                }
            } catch (_) { }
            this.#ouvinteStorage = null;
            this.#ouvinteMensagem = null;
            return true;
        }

        /* Método: destruir */
        destruir() {
            this.removerOuvintes();
            return super.destruir();
        }
    }

    /* Classe principal do módulo: BaseDomListeners */
    class BaseDomListeners extends BaseModulo {
        #abortController = null;

        constructor(nome = 'BaseDomListeners') {
            super(nome);
        }

        get signal() {
            return this.#abortController ? this.#abortController.signal : null;
        }

        /* Método: criar Novo Ciclo Abort */
        criarNovoCicloAbort() {
            this.abortarCicloAtual();
            this.#abortController = new AbortController();
            return this.#abortController.signal;
        }

        abortarCicloAtual() {
            if (this.#abortController) {
                try { this.#abortController.abort(); } catch (_) { }
                this.#abortController = null;
            }
        }

        protegerContexto(fn, aoInvalidar = null) {
            return (...args) => {
                if (!this.verificarContextoExtensaoVivo()) {
                    if (typeof aoInvalidar === 'function') {
                        try { aoInvalidar(); } catch (_) { }
                    }
                    return;
                }
                return fn(...args);
            };
        }

        registrarEventos(_signal) {
            return true;
        }

        destruir() {
            this.abortarCicloAtual();
            return super.destruir();
        }
    }

    return Object.freeze({
        BaseModulo: Object.freeze(BaseModulo),
        BaseSyncCfg: Object.freeze(BaseSyncCfg),
        BaseDomListeners: Object.freeze(BaseDomListeners)
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_base_modulo";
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
            origem: "src/lib/lib-base-modulo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));

/* === FACHADA UNICA DE COMUNICACAO DAS UIs (ENG-15 / Direto-First Ultra-Baixa CPU + IPC Melhorado + DLQ) === */
(function (root) {
    if (!root || (root.JusGovComunicacaoUi && typeof root.JusGovComunicacaoUi.obterMetricas === 'function' && root.JusGovComunicacaoUi._cpuOptV2)) return;
    let _seqComUi = 0;
    let _isoSegCache = -1;
    let _isoStrCache = '';
    const _ultimas = [];
    const _handlers = new Map();
    const _dedupMap = new Map();
    const _dlq = [];
    const _stats = { totalMemoria: 0, totalIpc: 0, totalDedup: 0, totalFalhas: 0, clonesRapidos: 0, latenciaTotalMs: 0, latenciaAmostras: 0, porOwner: {} };

    const _obterIsoRapido = (agora) => {
        const seg = Math.floor(agora / 1000);
        if (seg !== _isoSegCache) {
            _isoSegCache = seg;
            _isoStrCache = new Date(agora).toISOString();
        }
        return _isoStrCache;
    };

    const _hashLeve = (txt) => {
        let h = 2166136261;
        const s = String(txt || '');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = (h * 16777619) >>> 0;
        }
        return h.toString(36);
    };

    const _clonarSeguro = (obj) => {
        if (obj === null || typeof obj !== 'object') return obj;
        if (!Array.isArray(obj)) {
            const rasa = {};
            let temAninhado = false;
            const chaves = Object.keys(obj);
            for (let i = 0; i < chaves.length; i++) {
                const k = chaves[i];
                const v = obj[k];
                if (v !== null && typeof v === 'object') { temAninhado = true; break; }
                rasa[k] = v;
            }
            if (!temAninhado) { _stats.clonesRapidos++; return rasa; }
        }
        try { if (typeof structuredClone === 'function') return structuredClone(obj); } catch (_) { }
        try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return obj; }
    };

    const _triadeCom = {
        self: 'comunicador',
        prioridade: 2,
        modo: 'ativo+passivo+ocioso_cpu_opt',
        ultimoPulsoOciosoTs: 0,
        ultimaAtividadeTs: 0,
        totalPulsosOciosos: 0,
        pulsosPoupados: 0,
        backoffMs: 15000,
        pares: {
            health: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' },
            watchdog: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' }
        }
    };

    const _registrarDlq = (owner, acao, eventoUid, erro) => {
        _stats.totalFalhas++;
        _triadeCom.backoffMs = 15000;
        _dlq.push({
            owner: String(owner || 'ui'),
            acao: String(acao || 'msg'),
            eventoUid: String(eventoUid || ''),
            dataMensagemIso: _obterIsoRapido(Date.now()),
            erro: String((erro && erro.message) || erro || 'falha_comunicacao')
        });
        if (_dlq.length > 50) _dlq.shift();
    };

    const _contarOwner = (owner) => {
        const ow = String(owner || 'ui');
        _stats.porOwner[ow] = (_stats.porOwner[ow] || 0) + 1;
    };

    const envelopar = (owner, msg) => {
        if (!msg || typeof msg !== 'object') return msg;
        const agora = Date.now();
        _triadeCom.ultimaAtividadeTs = agora;
        const uid = msg.eventoUid ? String(msg.eventoUid) : (`com_${agora.toString(36)}_${++_seqComUi}`);
        const ow = String(msg.owner || owner || 'ui').trim();
        const acaoStr = String(msg.acao || msg.tipo || 'msg');
        const eHash = msg.eventHash ? String(msg.eventHash) : _hashLeve(`${ow}|${acaoStr}|${uid}`);
        const env = Object.assign({}, msg, {
            owner: ow,
            eventoUid: uid,
            eventHash: eHash,
            prioridade: msg.prioridade || 'normal',
            dataMensagemTs: msg.dataMensagemTs || agora,
            dataMensagemIso: msg.dataMensagemIso || _obterIsoRapido(agora),
            viaComunicacao: true
        });
        _contarOwner(ow);
        _ultimas.push({ owner: ow, acao: acaoStr, eventoUid: uid, ts: agora });
        if (_ultimas.length > 50) _ultimas.shift();
        return env;
    };

    const registrarHandler = (acao, fn, opcoes = {}) => {
        const k = String(acao || '').trim();
        if (!k || typeof fn !== 'function') return false;
        if (!_handlers.has(k)) _handlers.set(k, []);
        _handlers.get(k).push({ fn, owner: String((opcoes && opcoes.owner) || 'local') });
        return true;
    };

    const removerHandler = (acao, fn) => {
        const k = String(acao || '').trim();
        const arr = _handlers.get(k);
        if (!arr) return false;
        const idx = arr.findIndex((h) => h.fn === fn);
        if (idx >= 0) arr.splice(idx, 1);
        return idx >= 0;
    };

    const despacharLocal = (env, cb) => {
        const lista = env && env.acao ? _handlers.get(String(env.acao)) : null;
        if (!lista || lista.length === 0) return { atendido: false };
        const t0 = Date.now();
        try {
            const payloadIsolado = _clonarSeguro(env);
            const resp = lista[0].fn(payloadIsolado, { owner: env.owner, eventoUid: env.eventoUid, transporte: 'memoria' });
            _stats.totalMemoria++;
            _stats.latenciaTotalMs += Math.max(0, Date.now() - t0);
            _stats.latenciaAmostras++;
            if (typeof cb === 'function') {
                if (resp && typeof resp.then === 'function') resp.then((r) => cb(r)).catch((e) => { _registrarDlq(env.owner, env.acao, env.eventoUid, e); cb({ ok: false }); });
                else cb(resp);
            }
            return { atendido: true, resultado: (typeof cb === 'function') ? undefined : Promise.resolve(resp) };
        } catch (e) {
            _registrarDlq(env.owner, env.acao, env.eventoUid, e);
            if (typeof cb === 'function') { cb({ ok: false, erro: String((e && e.message) || e) }); return { atendido: true }; }
            return { atendido: true, resultado: Promise.reject(e) };
        }
    };

    const receberSinalTriade = (origem, payload = {}) => {
        const k = String(origem || '').toLowerCase();
        if (_triadeCom.pares[k]) {
            _triadeCom.pares[k].ultimoPassivoTs = Date.now();
            _triadeCom.pares[k].ok = payload.ok !== false;
            _triadeCom.pares[k].ultimoTipo = String(payload.tipo || 'sinal');
        }
        return { ok: true, self: 'comunicador', prioridade: 2 };
    };

    const enviarPulsoOciosoTudoCerto = (deadline = null) => {
        if (typeof document !== 'undefined' && document.hidden) { _triadeCom.pulsosPoupados++; return _triadeCom; }
        if (deadline && typeof deadline.timeRemaining === 'function' && deadline.timeRemaining() < 4) { _triadeCom.pulsosPoupados++; return _triadeCom; }
        const agora = Date.now();
        if (_triadeCom.totalPulsosOciosos > 0 && (agora - _triadeCom.ultimaAtividadeTs) < 10000) {
            _triadeCom.pulsosPoupados++;
            _triadeCom.backoffMs = Math.min(120000, _triadeCom.backoffMs * 2);
            return _triadeCom;
        }
        _triadeCom.ultimoPulsoOciosoTs = agora;
        _triadeCom.totalPulsosOciosos++;
        _triadeCom.backoffMs = Math.min(120000, _triadeCom.backoffMs * 2);
        const hc = root.JusGovInstanciaHealthCentral;
        if (hc && typeof hc.receberSinalTriade === 'function') {
            hc.receberSinalTriade('comunicador', { tipo: 'tudo_certo', prioridade: 2, owner: 'comunicador', ok: true });
            _triadeCom.pares.health.ultimoAtivoTs = agora;
            _triadeCom.pares.health.ok = true;
        }
        const wd = root.JusGovInstanciaWatchdogParalelo;
        if (wd && typeof wd.receberSinalTriade === 'function') {
            wd.receberSinalTriade('comunicador', { tipo: 'tudo_certo', prioridade: 2, owner: 'comunicador', ok: true });
            _triadeCom.pares.watchdog.ultimoAtivoTs = agora;
            _triadeCom.pares.watchdog.ok = true;
        }
        return _triadeCom;
    };

    if (typeof root.requestIdleCallback === 'function') {
        try { root.requestIdleCallback((dl) => enviarPulsoOciosoTudoCerto(dl), { timeout: 5000 }); } catch (_) { }
    } else if (typeof setTimeout === 'function') {
        try { setTimeout(() => enviarPulsoOciosoTudoCerto(null), 15000); } catch (_) { }
    }

    root.JusGovComunicacaoUi = {
        _cpuOptV2: true,
        envelopar,
        registrarHandler,
        removerHandler,
        receberSinalTriade,
        enviarPulsoOciosoTudoCerto,
        obterStatusTriade() { return _triadeCom; },
        ultimasMensagens: _ultimas,
        obterMetricas() {
            const media = _stats.latenciaAmostras > 0 ? Math.round((_stats.latenciaTotalMs / _stats.latenciaAmostras) * 100) / 100 : 0;
            return {
                totalMemoria: _stats.totalMemoria,
                totalIpc: _stats.totalIpc,
                totalDedup: _stats.totalDedup,
                totalFalhas: _stats.totalFalhas,
                clonesRapidos: _stats.clonesRapidos,
                pulsosPoupados: _triadeCom.pulsosPoupados,
                dlqCount: _dlq.length,
                latenciaMediaMs: media,
                porOwner: Object.assign({}, _stats.porOwner),
                dlq: _dlq.slice(-10)
            };
        },
        enviarRuntime(owner, msg, cb) {
            const env = envelopar(owner, msg);
            if (env && env.dedup) {
                const agora = Date.now();
                if (_dedupMap.size > 64) {
                    _dedupMap.forEach((ts, k) => { if ((agora - ts) > 1000) _dedupMap.delete(k); });
                }
                const chD = `${env.eventoUid}|${env.eventHash}`;
                const ant = _dedupMap.get(chD);
                if (ant && (agora - ant) < 250) {
                    _stats.totalDedup++;
                    if (typeof cb === 'function') { cb({ ok: true, deduplicado: true }); return undefined; }
                    return Promise.resolve({ ok: true, deduplicado: true });
                }
                _dedupMap.set(chD, agora);
            }
            const local = despacharLocal(env, cb);
            if (local.atendido) return local.resultado;
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return undefined;
            _stats.totalIpc++;
            const t0 = Date.now();
            if (typeof cb === 'function') {
                return chrome.runtime.sendMessage(env, (r) => {
                    _stats.latenciaTotalMs += Math.max(0, Date.now() - t0);
                    _stats.latenciaAmostras++;
                    if (chrome.runtime && chrome.runtime.lastError) _registrarDlq(env.owner, env.acao, env.eventoUid, chrome.runtime.lastError.message);
                    cb(r);
                });
            }
            const p = chrome.runtime.sendMessage(env);
            if (p && typeof p.then === 'function') {
                p.then(() => { _stats.latenciaTotalMs += Math.max(0, Date.now() - t0); _stats.latenciaAmostras++; })
                 .catch((e) => _registrarDlq(env.owner, env.acao, env.eventoUid, e));
            }
            return p;
        },
        enviarAba(owner, tabId, msg, arg3, arg4) {
            const env = envelopar(owner, msg);
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.sendMessage !== 'function') return undefined;
            _stats.totalIpc++;
            if (arg4 !== undefined) return chrome.tabs.sendMessage(tabId, env, arg3, arg4);
            if (arg3 !== undefined) return chrome.tabs.sendMessage(tabId, env, arg3);
            return chrome.tabs.sendMessage(tabId, env);
        }
    };
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window));
