/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-synccfg.js
- Hash: c09459ca0114bc03a9f2f65a406d5690
- Sign: 750602a36efc564950ef187ac7af74a667289000eb3a8dfa9f430b40c33c9112
- ============================================================================ */

/*
 * MÓDULO: MOD-COPIA - Sincronização de Configurações e IPC (DRY + Herança)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-synccfg.js
 * - Classe Exportada: CopiaSyncCfg (window.JusGovCopiaSyncCfg)
 * - Herança: extends BaseSyncCfg (src/lib/lib-base-modulo.js)
 * - Null Object: JusGovCopiaSyncCfg.NULL_OBJECT
 * - Métodos Públicos: inicializar(), aplicarPacoteConfig(pacote), removerOuvintes(), destruir()
 * - Regras / Seções: ENG-00 (Prioridade -1: <módulo>-synccfg.js), ARQ-10 (Seção 6.262)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) RESPONSABILIDADE ÚNICA (ENG-00):
 *    Isola 100% da leitura inicial (`storage.sync` + `storage.local`), escuta reativa
 *    (`chrome.storage.onChanged`) e mensagens runtime (`chrome.runtime.onMessage`) de
 *    `mod-copia`, unificando em um único método DRY `aplicarPacoteConfig(pacote)`.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovCopiaSyncCfg = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const gGlobal = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : {});
    const BasePai = (typeof gGlobal.JusGovBaseSyncCfg === 'function')
        ? gGlobal.JusGovBaseSyncCfg
        : class {
            registrarOuvintesIpc() { return false; }
            removerOuvintes() { return false; }
            destruir() { return true; }
        };

    const CHAVES_SYNC_COPIA = Object.freeze([
        'modoTurbo', 'urlsTurbo', 'urlsTurboExcecoes', 'manterFormatacaoBasica', 'nivelFiltroFormatacao',
        'padronizarFonteCopiaAtivo', 'fontePadraoCopia', 'tamanhoFontePadraoCopia',
        'selecaoEditavelAtiva', 'modoPlaceholdersMinutasHtml', 'placeholdersMinutasHtmlAtivo',
        'colagemBotaoDireitoAtiva', 'capturaBotoesMouse4e5Ativa', 'colarBotaoMeioAtivo',
        'navegacaoTecladoCamposAtiva', 'caixaEntradaRapidaAtiva', 'validacaoMatematicaAtiva',
        'tempoConferenciaDocumentosMs', 'modoExibicaoValidacao', 'posicaoAvisosValidacao',
        'tempoFlashBorderMs', 'corFlashBorder', 'tipoContornoFlashBorder', 'marcadorConteudoColadoAtivo',
        'presetMarcadorColado', 'corContornoMarcadorColado', 'corFundoMarcadorColado',
        'opacidadeFundoMarcadorColado', 'estiloBadgeMarcadorColado', 'tipoContornoMarcadorColado',
        'modoRetirarSelecao', 'minimoCaracteresInterface', 'separadorAcumulador',
        'incluirSeparadorFinalAcumulador', 'separadorTabelas', 'modoShiftCnj',
        'promptF1Gemini', 'converterCabecalhoPjeAtivo', 'atalhoF1GeminiAtivo',
        'ativoAmpuletas', 'tempoExibicaoAlertaMs', 'regrasMapeamentoElementos'
    ]);

    const CHAVES_LOCAL_CLIPBOARD = Object.freeze([
        'ultimoClipboardInterno', 'ultimoClipboardAnteriorInterno', 'historicoClipboardInterno'
    ]);

    const NULL_SYNC_CFG = Object.freeze({
        inicializar: () => false,
        aplicarPacoteConfig: () => false,
        removerOuvintes: () => false,
        destruir: () => true
    });

    /* Classe principal do módulo: CopiaSyncCfg */
    class CopiaSyncCfg extends BasePai {
        #deps = {};

        constructor(deps = {}) {
            super('CopiaSyncCfg');
            this.#deps = deps && typeof deps === 'object' ? deps : {};
        }

        static get NULL_OBJECT() {
            return NULL_SYNC_CFG;
        }

        static get CHAVES_SYNC() {
            return CHAVES_SYNC_COPIA;
        }

        /* Método: aplicar Pacote Config */
        aplicarPacoteConfig(pacote) {
            if (!pacote || typeof pacote !== 'object') return false;
            if (typeof this.#deps.aplicarEstadoConfig === 'function') {
                try {
                    this.#deps.aplicarEstadoConfig(pacote);
                    return true;
                } catch (_) { }
            }
            return false;
        }

        /* Método privado: tratar Storage Changed */
        #tratarStorageChanged(changes, area) {
            if (!changes || typeof changes !== 'object') return;
            if (area === 'sync') {
                const pacoteDelta = {};
                let temMudanca = false;
                const chaves = Object.keys(changes);
                for (let i = 0; i < chaves.length; i++) {
                    const k = chaves[i];
                    if (changes[k] && Object.prototype.hasOwnProperty.call(changes[k], 'newValue')) {
                        pacoteDelta[k] = changes[k].newValue;
                        temMudanca = true;
                    }
                }
                if (temMudanca) {
                    this.aplicarPacoteConfig(pacoteDelta);
                }
                return;
            }
            if (area === 'local') {
                if (changes.jusgovConfigSyncPendente && changes.jusgovConfigSyncPendente.newValue && typeof changes.jusgovConfigSyncPendente.newValue === 'object') {
                    this.aplicarPacoteConfig(changes.jusgovConfigSyncPendente.newValue);
                }
                if (changes.ultimoClipboardInterno && changes.ultimoClipboardInterno.newValue) {
                    window.__JUSGOV_ULTIMO_CLIPBOARD__ = changes.ultimoClipboardInterno.newValue;
                }
                if (changes.ultimoClipboardAnteriorInterno && changes.ultimoClipboardAnteriorInterno.newValue) {
                    window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__ = changes.ultimoClipboardAnteriorInterno.newValue;
                }
                if (changes.historicoClipboardInterno && Array.isArray(changes.historicoClipboardInterno.newValue)) {
                    window.__JUSGOV_HISTORICO_CLIPBOARD__ = changes.historicoClipboardInterno.newValue.slice(0, 2);
                }
                if (changes.ultimaNotificacaoCopiaGlobal && changes.ultimaNotificacaoCopiaGlobal.newValue) {
                    const notifCopia = changes.ultimaNotificacaoCopiaGlobal.newValue;
                    const meuId = (typeof window !== 'undefined') ? window.__JUSGOV_ID_INSTANCIA_FRAME__ : null;
                    if (notifCopia && (!meuId || notifCopia.idOrigem !== meuId) && typeof this.#deps.limparFlashBorder === 'function') {
                        this.#deps.limparFlashBorder();
                    }
                }
                if (changes.ultimaColagemConfirmadaGlobal && changes.ultimaColagemConfirmadaGlobal.newValue) {
                    const notifColagem = changes.ultimaColagemConfirmadaGlobal.newValue;
                    const meuId = (typeof window !== 'undefined') ? window.__JUSGOV_ID_INSTANCIA_FRAME__ : null;
                    if (notifColagem && (!meuId || notifColagem.idOrigem !== meuId) && typeof this.#deps.confirmarColagemRemota === 'function') {
                        this.#deps.confirmarColagemRemota(notifColagem.texto || '');
                    }
                }
            }
        }

        /* Método privado: tratar Mensagem Runtime */
        #tratarMensagemRuntime(msg) {
            if (!msg || typeof msg !== 'object') return false;
            if (msg.acao === 'executarDeselecaoGeral') {
                if (typeof this.#deps.executarDeselecaoRemota === 'function') {
                    this.#deps.executarDeselecaoRemota();
                }
                return false;
            }
            if (msg.acao === 'exibirMiniTipGlobal') {
                if (typeof window !== 'undefined' && window === window.top && typeof this.#deps.projetarMiniTip === 'function') {
                    this.#deps.projetarMiniTip(String(msg.mensagem || ''), String(msg.corBorda || '#2563eb'));
                }
                return false;
            }
            if (msg.acao === 'atualizarEstadoModulo') {
                this.aplicarPacoteConfig(msg);
                return false;
            }
            return false;
        }

        /* Método: inicializar */
        inicializar() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(CHAVES_LOCAL_CLIPBOARD, (resClip) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (!resClip) return;
                        if (resClip.ultimoClipboardInterno && !window.__JUSGOV_ULTIMO_CLIPBOARD__) {
                            window.__JUSGOV_ULTIMO_CLIPBOARD__ = resClip.ultimoClipboardInterno;
                        }
                        if (resClip.ultimoClipboardAnteriorInterno && !window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__) {
                            window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__ = resClip.ultimoClipboardAnteriorInterno;
                        }
                        if (Array.isArray(resClip.historicoClipboardInterno) && !Array.isArray(window.__JUSGOV_HISTORICO_CLIPBOARD__)) {
                            window.__JUSGOV_HISTORICO_CLIPBOARD__ = resClip.historicoClipboardInterno.slice(0, 2);
                        }
                    });
                }
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                    chrome.storage.sync.get(CHAVES_SYNC_COPIA, (cfg) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (cfg) this.aplicarPacoteConfig(cfg);
                        if (chrome.storage.local) {
                            chrome.storage.local.get(['jusgovConfigSyncPendente'], (resPend) => {
                                if (chrome.runtime && chrome.runtime.lastError) return;
                                if (resPend && resPend.jusgovConfigSyncPendente && typeof resPend.jusgovConfigSyncPendente === 'object') {
                                    this.aplicarPacoteConfig(resPend.jusgovConfigSyncPendente);
                                }
                            });
                        }
                    });
                }
                this.registrarOuvintesIpc(
                    (changes, area) => this.#tratarStorageChanged(changes, area),
                    (msg) => this.#tratarMensagemRuntime(msg)
                );
            } catch (_) { }
            return true;
        }
    }

    Object.freeze(CopiaSyncCfg.prototype);
    return Object.freeze(CopiaSyncCfg);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_synccfg";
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
            origem: "src/mod-copia/copia-synccfg.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
