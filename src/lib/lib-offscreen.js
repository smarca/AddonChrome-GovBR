/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Offscreen Modular Sob Demanda)
- Origem: src/lib/lib-offscreen.js
- Hash: 6e003d072c48ad3fb6e68e47673691af
- Sign: 9118b2b4afcf3fb7508395f1b0f28957559732c87955764765e88f51bd3b4cf8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-offscreen.js
 * - Classe Exportada: JusGovOffscreenManager (self.JusGovOffscreenManager) extends BaseModulo
 * - Responsabilidade: Gerenciador central único do Offscreen Document do addon (`src/cfg/offscreen.html`),
 *   eliminando o conflito de limite de 1 documento Offscreen no Chrome MV3 entre módulos (Pomodoro,
 *   Automação, Clipboard, DOM Parser e Pipe Engine). Ativa ESTRITAMENTE sob demanda, controla lock
 *   anti-corrida na criação, contador de tarefas ativas (impede fechamento prematuro), timeout com
 *   retry único em queda de canal e encerramento automático por ociosidade (Zero-RAM).
 * - Referências: ROOT-00 (Prioridade -99 CWS MV3), ROOT-22 (NULL_OBJECT), ADR-059, ADR-118, ARQ-90.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovOffscreenManager = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'JusGovOffscreenManager'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const URL_OFFSCREEN_REL = 'src/cfg/offscreen.html';
    const ACOES_PASSIVAS_OFFSCREEN = new Set([
        'OFFSCREEN_PING',
        'OFFSCREEN_NUCLEO_WORKER_STATUS',
        'OFFSCREEN_KEEPALIVE_AVALIAR',
        'OFFSCREEN_AUTOMATE_STATUS_SESSOES'
    ]);
    const ALARME_OCIOSIDADE = 'JUSGOV_OFFSCREEN_IDLE_1M';
    const TEMPO_OCIOSIDADE_MS = 60000;
    const TIMEOUT_ENVIO_PADRAO_MS = 30000;
    const REASONS_UNIFICADOS = Object.freeze([
        'AUDIO_PLAYBACK',
        'WORKERS',
        'DOM_PARSER',
        'CLIPBOARD'
    ]);

    const NULL_OFFSCREEN_MANAGER = Object.freeze({
        obterStatus: () => ({ url: URL_OFFSCREEN_REL, modulosAtivos: [], ultimoUsoTs: 0, tarefasEmAndamento: 0, totalEnvios: 0, totalErros: 0 }),
        garantirAtivo: async () => ({ ok: false, motivo: 'null_object' }),
        enviarParaModulo: async () => ({ ok: false, motivo: 'null_object' }),
        fecharSeOcioso: async () => false,
        liberarLeaseModulo: () => false
    });

    /* Classe JusGovOffscreenManager: encapsula a logica e o estado de jus gov offscreen manager */
    class JusGovOffscreenManager extends Base {
        #promessaCriacao = null;
        #modulosRequisitados = new Set();
        #timerOciosidade = null;
        #ultimoUsoTs = 0;
        #tarefasEmAndamento = 0;
        #totalEnvios = 0;
        #totalErros = 0;
        #falhasPorModulo = new Map();
        #leasesSobrevida = new Map();
        #nucleoWorkerAtivo = false;

        constructor() {
            super('JusGovOffscreenManager');
        }

        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() {
            return NULL_OFFSCREEN_MANAGER;
        }

        /* Getter URL_DOCUMENTO: retorna o valor atual de url documento */
        static get URL_DOCUMENTO() {
            return URL_OFFSCREEN_REL;
        }

        /* Getter ALARME_OCIOSIDADE: retorna o valor atual de alarme ociosidade */
        static get ALARME_OCIOSIDADE() {
            return ALARME_OCIOSIDADE;
        }

        /* Rotina auxiliar: renovar lease modulo */
        renovarLeaseModulo(moduloId, ttlMs = 30000) {
            const k = String(moduloId || 'modulo').trim().toLowerCase();
            const ttlClamp = Math.max(5000, Math.min(180000, Number(ttlMs) || 30000));
            const exp = Date.now() + ttlClamp;
            this.#leasesSobrevida.set(k, { id: k, expiraEmTs: exp, ttlMs: ttlClamp });
            return exp;
        }

        liberarLeaseModulo(moduloId) {
            const k = String(moduloId || 'modulo').trim().toLowerCase();
            return this.#leasesSobrevida.delete(k);
        }

        obterLeasesAtivos(agoraTs = Date.now()) {
            const ativos = [];
            this.#leasesSobrevida.forEach((v, k) => {
                if (v.expiraEmTs > agoraTs) ativos.push(v);
                else this.#leasesSobrevida.delete(k);
            });
            return ativos;
        }

        /* Definir Modo Nucleo Worker mantendo consistencia do estado */
        definirModoNucleoWorker(ativo = true) {
            this.#nucleoWorkerAtivo = Boolean(ativo);
            return this.#nucleoWorkerAtivo;
        }

        /* Obter Status no escopo do modulo */
        obterStatus() {
            const leases = this.obterLeasesAtivos();
            return {
                url: URL_OFFSCREEN_REL,
                modulosAtivos: Array.from(this.#modulosRequisitados),
                ultimoUsoTs: this.#ultimoUsoTs,
                tarefasEmAndamento: this.#tarefasEmAndamento,
                totalEnvios: this.#totalEnvios,
                totalErros: this.#totalErros,
                nucleoWorkerAtivo: this.#nucleoWorkerAtivo,
                leasesSobrevidaAtivos: leases.length
            };
        }

        /* Rotina auxiliar: existe documento */
        async _existeDocumento(chromeApi) {
            if (!chromeApi || !chromeApi.offscreen) return false;
            try {
                if (chromeApi.runtime && typeof chromeApi.runtime.getContexts === 'function') {
                    const urlAbs = chromeApi.runtime.getURL(URL_OFFSCREEN_REL);
                    const ctxs = await chromeApi.runtime.getContexts({
                        contextTypes: ['OFFSCREEN_DOCUMENT'],
                        documentUrls: [urlAbs]
                    });
                    return Array.isArray(ctxs) && ctxs.length > 0;
                }
                if (typeof chromeApi.offscreen.hasDocument === 'function') {
                    return Boolean(await chromeApi.offscreen.hasDocument());
                }
            } catch (_) { }
            return false;
        }

        /**
         * Garante que o Offscreen Document unificado exista SOMENTE quando um módulo solicitar.
         * Declara todas as reasons unificadas na criação para evitar conflito entre módulos.
         */
        async garantirAtivo(moduloId = 'pomodoro', chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!chromeApi || !chromeApi.offscreen || typeof chromeApi.offscreen.createDocument !== 'function') {
                return { ok: false, motivo: 'offscreen_api_indisponivel' };
            }
            const modNorm = String(moduloId || 'pomodoro').trim().toLowerCase();
            this.#modulosRequisitados.add(modNorm);
            this.#ultimoUsoTs = Date.now();
            this._reagendarFechamentoOcioso(chromeApi);

            if (await this._existeDocumento(chromeApi)) {
                return { ok: true, reutilizado: true, modulo: modNorm };
            }

            if (this.#promessaCriacao) {
                await this.#promessaCriacao;
                return { ok: true, aguardouLock: true, modulo: modNorm };
            }

            let erroCriacao = null;
            this.#promessaCriacao = (async () => {
                try {
                    await chromeApi.offscreen.createDocument({
                        url: URL_OFFSCREEN_REL,
                        reasons: Array.from(REASONS_UNIFICADOS),
                        justification: 'Host Offscreen modular sob demanda para áudio Pomodoro, área de transferência, DOMParser e execução isolada CSP-safe do módulo Automate/Pipe.'
                    });
                } catch (eCr) {
                    erroCriacao = eCr;
                }
            })();

            try {
                await this.#promessaCriacao;
            } finally {
                this.#promessaCriacao = null;
            }
            /* KRN-02: Se createDocument lancou erro, confirma existencia real antes de reportar sucesso */
            if (erroCriacao && !(await this._existeDocumento(chromeApi))) {
                return { ok: false, criado: false, modulo: modNorm, motivo: 'falha_criar_offscreen', erro: String((erroCriacao && erroCriacao.message) || erroCriacao) };
            }
            return { ok: true, criado: true, modulo: modNorm };
        }

        /* Executa rotina operacional: despachar mensagem com timeout */
        _despacharMensagemComTimeout(chromeApi, envelope, timeoutMs) {
            return new Promise((resolve) => {
                let concluido = false;
                const timer = setTimeout(() => {
                    if (concluido) return;
                    concluido = true;
                    resolve({ ok: false, timeout: true, erro: `Timeout de ${timeoutMs}ms aguardando Offscreen Document.` });
                }, timeoutMs);
                try {
                    chromeApi.runtime.sendMessage(envelope, (resp) => {
                        if (concluido) return;
                        concluido = true;
                        clearTimeout(timer);
                        if (chromeApi.runtime && chromeApi.runtime.lastError) {
                            resolve({ ok: false, erro: chromeApi.runtime.lastError.message || 'lastError' });
                            return;
                        }
                        resolve(resp !== undefined ? resp : { ok: false, erro: 'resposta_vazia' });
                    });
                } catch (e) {
                    if (concluido) return;
                    concluido = true;
                    clearTimeout(timer);
                    resolve({ ok: false, erro: String((e && e.message) || e) });
                }
            });
        }

        /**
         * Ativa sob demanda o Offscreen Unificado e despacha mensagem com controle de concorrência,
         * timeout e retry automático único caso o documento tenha sido encerrado entre a checagem e o envio.
         */
        async enviarParaModulo(moduloId, acao, payload = {}, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const modKey = String(moduloId || 'pomodoro').toLowerCase();
            const regF = this.#falhasPorModulo.get(modKey);
            if (regF && regF.consecutivas >= 5 && (Date.now() - regF.ultimoTs) < 30000) {
                return { ok: false, isoladoPorFalha: true, modulo: modKey, erro: `Módulo "${modKey}" isolado temporariamente (30s) para proteger os demais módulos no Offscreen.` };
            }
            const g = await this.garantirAtivo(moduloId, chromeApi);
            if (!g.ok) return g;
            if (!chromeApi || !chromeApi.runtime || typeof chromeApi.runtime.sendMessage !== 'function') {
                return { ok: false, motivo: 'runtime_indisponivel' };
            }

            const timeoutMs = Math.max(2000, Math.min(180000, Number((payload && payload.timeoutMs) || TIMEOUT_ENVIO_PADRAO_MS)));
            /* BUG-210.10c: Campos reservados do envelope offscreen tem precedencia sobre chaves do payload */
            const envelope = Object.assign({}, payload || {}, {
                destinoOffscreen: true,
                moduloOffscreen: String(moduloId || 'pomodoro').toLowerCase(),
                acao
            });

            this.#tarefasEmAndamento++;
            this.#totalEnvios++;
            this.#ultimoUsoTs = Date.now();
            if (typeof this.registrarTrabalho === 'function' && !ACOES_PASSIVAS_OFFSCREEN.has(String(acao || ''))) {
                this.registrarTrabalho(String(acao || 'offscreen_envio'), `modulo=${moduloId || 'geral'}`);
            }
            try {
                let resp = await this._despacharMensagemComTimeout(chromeApi, envelope, timeoutMs);
                if (resp && resp.ok === false && typeof resp.erro === 'string' && /Receiving end does not exist|message port closed/i.test(resp.erro)) {
                    await this.garantirAtivo(moduloId, chromeApi);
                    resp = await this._despacharMensagemComTimeout(chromeApi, envelope, timeoutMs);
                }
                if (resp && resp.ok === false) {
                    this.#totalErros++;
                    const fAt = this.#falhasPorModulo.get(modKey) || { consecutivas: 0, ultimoTs: 0 };
                    fAt.consecutivas++;
                    fAt.ultimoTs = Date.now();
                    this.#falhasPorModulo.set(modKey, fAt);
                } else {
                    this.#falhasPorModulo.delete(modKey);
                }
                return resp;
            } finally {
                this.#tarefasEmAndamento = Math.max(0, this.#tarefasEmAndamento - 1);
                this.#ultimoUsoTs = Date.now();
                this._reagendarFechamentoOcioso(chromeApi);
            }
        }

        async fecharSeOcioso(chromeApi = (typeof chrome !== 'undefined' ? chrome : null), forcar = false) {
            if (!chromeApi || !chromeApi.offscreen || typeof chromeApi.offscreen.closeDocument !== 'function') return false;
            /* AUD-05: Protege o documento Offscreen enquanto houver tarefas em curso ou o Dedicated Web Worker obrigatorio do Nucleo estiver ativo */
            if (!forcar && (this.#tarefasEmAndamento > 0 || this.#nucleoWorkerAtivo)) {
                this._reagendarFechamentoOcioso(chromeApi);
                return false;
            }
            const agoraF = Date.now();
            const leasesAtv = this.obterLeasesAtivos(agoraF);
            if (!forcar && (leasesAtv.length > 0 || (agoraF - this.#ultimoUsoTs) < (TEMPO_OCIOSIDADE_MS - 5000))) {
                if (leasesAtv.length > 0) this._reagendarFechamentoOcioso(chromeApi);
                return false;
            }
            if (await this._existeDocumento(chromeApi)) {
                try {
                    await chromeApi.offscreen.closeDocument();
                    this.#modulosRequisitados.clear();
                    this.#leasesSobrevida.clear();
                    this.#nucleoWorkerAtivo = false;
                    return true;
                } catch (_) { }
            }
            return false;
        }

        /* Rotina auxiliar: reagendar fechamento ocioso */
        _reagendarFechamentoOcioso(chromeApi) {
            try {
                if (this.#timerOciosidade) clearTimeout(this.#timerOciosidade);
                this.#timerOciosidade = setTimeout(() => {
                    this.fecharSeOcioso(chromeApi, false).catch(() => { });
                }, TEMPO_OCIOSIDADE_MS);
                if (chromeApi && chromeApi.alarms && typeof chromeApi.alarms.create === 'function') {
                    Promise.resolve(chromeApi.alarms.create(ALARME_OCIOSIDADE, { delayInMinutes: 1.5 })).catch(() => { });
                }
            } catch (_) { }
        }

        /* KRN-02: Limpeza deterministica do timer de ociosidade no teardown */
        destruir() {
            if (this.#timerOciosidade) {
                clearTimeout(this.#timerOciosidade);
                this.#timerOciosidade = null;
            }
            this.#leasesSobrevida.clear();
            return super.destruir ? super.destruir() : true;
        }
    }

    return JusGovOffscreenManager;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_offscreen";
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
            origem: "src/lib/lib-offscreen.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
