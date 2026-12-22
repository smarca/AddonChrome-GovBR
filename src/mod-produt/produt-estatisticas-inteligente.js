/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/produt-estatisticas-inteligente.js
- Hash: a3ba17380bd546232f4b6e0c3ef885c2
- Sign: bf0bf308963babd89a3d4b584fc899b45c3268a8593321279ef1cc415a851e05
- ============================================================================ */

/*
 * MÓDULO: Produtividade Inteligente - Banco Colunar Zero-CPU, Telemetria & Cloud Sync CRDT
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-estatisticas-inteligente.js
 * - Classe Exportada: JusGovEstatisticaInteligenteDB (self.JusGovEstatisticaInteligenteDB) extends BaseModulo
 * - Responsabilidade: Coleta Zero-CPU em Uint32Array(8), flush assíncrono temporizado (20s em idle com isInputPending),
 *   persistência compacta por tuplas (IndexedDB jusgov_telemetria_v3 + espelho storage.local + pacote CRDT < 3.5 KB
 *   em storage.sync jusgovProdInteligenteSync), mini-log (max 60) e reset simples vs. total oculto.
 * - Isolamento: 100% isolado (*-inteligente.js / PINT-01).
 * - Regras / Seções: FEAT-101 (Seção 6.257), PINT-01, PINT-02, PINT-07, PINT-08
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovEstatisticaInteligenteDB = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const CHAVE_LOCAL = 'jusgovProdInteligenteLocal';
    const CHAVE_SYNC = 'jusgovProdInteligenteSync';
    const DB_NOME = 'jusgov_telemetria_v3';
    const DB_STORE = 'tuplas_diarias';
    const MAX_MINI_LOG = 60;

    class JusGovEstatisticaInteligenteDB extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({
                inicializar: () => false,
                destruir: () => false,
                registrarDeltaBio: () => {},
                obterResumoDia: () => ({ cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, trocasGuia: 0, miniLog: [] }),
                resetarSimples: async () => true,
                resetarTotalOculto: async () => true
            });
        }

        /* PROD-03: Calcula data do dia logico local (virada as 04:00 local conforme RN-06, jamais UTC que vira as 21:00 no Brasil) */
        obterChaveDiaLogicoLocal(agoraTs = Date.now()) {
            const d = new Date(Number(agoraTs) || Date.now());
            if (d.getHours() < 4) {
                d.setDate(d.getDate() - 1);
            }
            const ano = d.getFullYear();
            const mes = String(d.getMonth() + 1).padStart(2, '0');
            const dia = String(d.getDate()).padStart(2, '0');
            return `${ano}-${mes}-${dia}`;
        }

        constructor() {
            super('JusGovEstatisticaInteligenteDB');
            // Registradores tipados estaticos (Zero-CPU hot-path: 0 alocacao no heap)
            // [0]=cliques, [1]=distManhattanPx, [2]=jitter, [3]=rolagemPx, [4]=teclas, [5]=trocasGuia, [6]=longTasks, [7]=formSubmits
            this._regBio = new Uint32Array(8);
            this._ultimoInputTs = 0;
            this._estado = {
                dataIso: this.obterChaveDiaLogicoLocal(Date.now()),
                contextoNuvem: 'trabalho',
                inicioSessaoRealTs: Date.now(),
                ultimoSwVivoTs: Date.now(),
                totaisDia: { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 },
                mediasHistoricas: { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 },
                badgesSessao: [],
                miniLog: []
            };
        }

        usuarioOcupadoAgora() {
            if (Date.now() - this._ultimoInputTs < 1800) return true;
            try {
                if (typeof navigator !== 'undefined' && navigator.scheduling && typeof navigator.scheduling.isInputPending === 'function') {
                    return Boolean(navigator.scheduling.isInputPending());
                }
            } catch (_) { }
            return false;
        }

        registrarDeltaBio(indice, delta = 1) {
            /* PROD-03: Clamp seguro evita underflow Uint32 em deltas negativos */
            const inc = Math.max(0, Math.floor(Number(delta) || 0));
            if (indice >= 0 && indice < 8 && inc > 0) {
                this._regBio[indice] = Math.min(0xFFFFFFFF, this._regBio[indice] + inc) >>> 0;
                this._ultimoInputTs = Date.now();
            }
        }

        drenarRegistradoresAssincrono() {
            if (this.usuarioOcupadoAgora()) return false;
            const cliques = this._regBio[0];
            const distPx = this._regBio[1];
            const jitter = this._regBio[2];
            const rolPx = this._regBio[3];
            const teclas = this._regBio[4];
            const trocas = this._regBio[5];
            const longT = this._regBio[6];
            const forms = this._regBio[7];
            this._regBio.fill(0);

            if ((cliques | distPx | jitter | rolPx | teclas | trocas | longT | forms) === 0) return false;
            const t = this._estado.totaisDia;
            t.cliques += cliques;
            // Fator euclidiano 0.79 + 96dpi (~3780 px/m)
            t.mouseM = Math.round((t.mouseM + ((distPx * 0.79) / 3780)) * 100) / 100;
            t.rolagemM = Math.round((t.rolagemM + (rolPx / 3780)) * 100) / 100;
            t.jitter += jitter;
            t.teclas += teclas;
            t.trocasGuia += trocas;
            t.longTasks += longT;
            t.formSubmits += forms;
            this._estado.ultimoSwVivoTs = Date.now();
            return true;
        }

        registrarMiniLog(tipo, mensagem) {
            const d = new Date();
            const hh = String(d.getHours()).padStart(2, '0');
            const mm = String(d.getMinutes()).padStart(2, '0');
            this._estado.miniLog.unshift({ hora: `${hh}:${mm}`, tipo: String(tipo || 'INFO'), msg: String(mensagem || '') });
            if (this._estado.miniLog.length > MAX_MINI_LOG) this._estado.miniLog.length = MAX_MINI_LOG;
        }

        obterResumoDia() {
            return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)(this._estado);
        }

        async carregarEstado() {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const st = await new Promise((res) => chrome.storage.local.get([CHAVE_LOCAL], (r) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    res(r || {});
                }));
                if (st && st[CHAVE_LOCAL] && typeof st[CHAVE_LOCAL] === 'object') {
                    const salvo = st[CHAVE_LOCAL];
                    /* PROD-03: Merge profundo preserva chaves padrao de totaisDia e mediasHistoricas contra NaN */
                    this._estado = Object.assign({}, this._estado, salvo, {
                        totaisDia: Object.assign({}, this._estado.totaisDia, (salvo.totaisDia && typeof salvo.totaisDia === 'object') ? salvo.totaisDia : {}),
                        mediasHistoricas: Object.assign({}, this._estado.mediasHistoricas, (salvo.mediasHistoricas && typeof salvo.mediasHistoricas === 'object') ? salvo.mediasHistoricas : {}),
                        badgesSessao: Array.isArray(salvo.badgesSessao) ? salvo.badgesSessao : this._estado.badgesSessao,
                        miniLog: Array.isArray(salvo.miniLog) ? salvo.miniLog : this._estado.miniLog
                    });
                }
            }
            return this._estado;
        }

        async persistirCoalescido() {
            const hoje = this.obterChaveDiaLogicoLocal(Date.now());
            if (this._estado.dataIso !== hoje) {
                const med = this._estado.mediasHistoricas || { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 };
                const n = Math.min(30, (med.diasAmostra || 1) + 1);
                med.ativoMinDia = Math.round(((med.ativoMinDia * (n - 1)) + (this._estado.totaisDia.ativoMin || 0)) / n);
                med.corridoMinDia = Math.round(((med.corridoMinDia * (n - 1)) + (this._estado.totaisDia.corridoMin || 0)) / n);
                med.diasAmostra = n;
                this._estado.mediasHistoricas = med;
                this._estado.dataIso = hoje;
                this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
                this._estado.badgesSessao = [];
            }

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((res) => chrome.storage.local.set({ [CHAVE_LOCAL]: this._estado }, res));
            }
            // Pacote CRDT compacto (< 3.5 KB) em chrome.storage.sync
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                const pacoteCrdt = {
                    v: 3,
                    d: this._estado.dataIso,
                    ctx: this._estado.contextoNuvem,
                    ts: Date.now(),
                    t: [
                        this._estado.totaisDia.cliques,
                        Math.round(this._estado.totaisDia.mouseM * 10),
                        Math.round(this._estado.totaisDia.rolagemM * 10),
                        this._estado.totaisDia.teclas,
                        this._estado.totaisDia.trocasGuia,
                        this._estado.totaisDia.ativoMin
                    ],
                    m: [this._estado.mediasHistoricas.ativoMinDia, this._estado.mediasHistoricas.corridoMinDia, this._estado.mediasHistoricas.diasAmostra]
                };
                try {
                    if (JSON.stringify(pacoteCrdt).length < 3500) {
                        chrome.storage.sync.set({ [CHAVE_SYNC]: pacoteCrdt }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                } catch (_) { }
            }
            this._salvarTuplaIndexedDB().catch(() => { });
        }

        async _salvarTuplaIndexedDB() {
            if (typeof indexedDB === 'undefined') return;
            await new Promise((resolve) => {
                try {
                    const req = indexedDB.open(DB_NOME, 1);
                    req.onupgradeneeded = () => {
                        const db = req.result;
                        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'dataIso' });
                    };
                    req.onsuccess = () => {
                        try {
                            const db = req.result;
                            const tx = db.transaction(DB_STORE, 'readwrite');
                            tx.objectStore(DB_STORE).put({ dataIso: this._estado.dataIso, totais: this._estado.totaisDia, ts: Date.now() });
                            tx.oncomplete = () => { db.close(); resolve(); };
                            tx.onerror = () => { db.close(); resolve(); };
                        } catch (_) { resolve(); }
                    };
                    req.onerror = () => resolve();
                } catch (_) { resolve(); }
            });
        }

        async resetarSimples() {
            // Preserva medias historicas; zera apenas contadores do dia
            this._regBio.fill(0);
            this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
            this._estado.badgesSessao = [];
            this.registrarMiniLog('RESET', 'Reset simples de hoje executado (histórico preservado).');
            await this.persistirCoalescido();
            return true;
        }

        async resetarTotalOculto() {
            this._regBio.fill(0);
            this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
            this._estado.mediasHistoricas = { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 };
            this._estado.badgesSessao = [];
            this._estado.miniLog = [];
            if (typeof chrome !== 'undefined' && chrome.storage) {
                /* PROD-03: Aguarda e protege remocoes de storage contra rejeicoes nao tratadas */
                try {
                    if (chrome.storage.local && typeof chrome.storage.local.remove === 'function') {
                        await Promise.resolve(chrome.storage.local.remove([CHAVE_LOCAL])).catch(() => { });
                    }
                    if (chrome.storage.sync && typeof chrome.storage.sync.remove === 'function') {
                        await Promise.resolve(chrome.storage.sync.remove([CHAVE_SYNC])).catch(() => { });
                    }
                } catch (_) { }
            }
            if (typeof indexedDB !== 'undefined') {
                try { indexedDB.deleteDatabase(DB_NOME); } catch (_) { }
            }
            return true;
        }
    }

    Object.freeze(JusGovEstatisticaInteligenteDB.prototype);
    return JusGovEstatisticaInteligenteDB;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "produt_estatisticas_inteligente";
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
            origem: "src/mod-produt/produt-estatisticas-inteligente.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
