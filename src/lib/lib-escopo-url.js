/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-escopo-url.js
- Hash: 4dc38e5aba1e13303890cd419a424e3a
- Sign: f1d5482c41a74e1bad3a502e568b7eba8682f403af0b16ef64f6ae3cde0ccf5a
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Escopo de URL, Contexto Editável e Proteção DOM
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-escopo-url.js
 * - Classe Exportada: GerenciadorEscopoUrl (self.JusGovLibEscopoUrl / window.JusGovLibEscopoUrl)
 * - Herança: extends BaseModulo (src/lib/lib-base-modulo.js)
 * - Null Object: JusGovLibEscopoUrl.NULL_OBJECT
 * - Métodos Públicos:
 *     aplicarConfig({ modoExecucao, listaUrlsPermitidas }),
 *     obterUrlEfetiva(), verificarUrlPermitida(),
 *     ehDocumentoEditorRicoIsolado(docRef), ehContextoEditavelOuExtensao(noAlvo),
 *     ehDominioPjeOuJusGov(urlStr), sincronizarProtecaoLeituraDom()
 * - Regras / Seções: ENG-00 (Prioridade -1), ARQ-10 (Seção 6.262), BUG-122, BUG-128
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) REUSO TRANSVERSAL (ENG-00 / ENG-02):
 *    Extrai de `copia-selecionar.js` todas as verificações transversais de escopo de URL,
 *    herança de URL em iframes `about:blank`/`about:srcdoc`, detecção O(1) de documentos
 *    de editores ricos (`body.cke_editable` / `designMode`), contexto editável/extensão
 *    e injeção do estilo global de desbloqueio de leitura (`#jusgov-desbloqueio-selecao-global`).
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovLibEscopoUrl = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const gGlobal = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : {});
    const BasePai = (typeof gGlobal.JusGovBaseModulo === 'function')
        ? gGlobal.JusGovBaseModulo
        : class { aplicarConfig() { return true; } destruir() { return true; } };

    const NULL_ESCOPO_URL = Object.freeze({
        aplicarConfig: () => false,
        obterUrlEfetiva: () => '',
        verificarUrlPermitida: () => false,
        ehDocumentoEditorRicoIsolado: () => false,
        ehContextoEditavelOuExtensao: () => false,
        ehDominioPjeOuJusGov: () => false,
        sincronizarProtecaoLeituraDom: () => false
    });

    const RX_ESCAPE_META = /[.+?^${}()|[\]\\]/g;
    const RX_CURINGA = /\*/g;
    const SELETOR_EDITAVEL_CONHECIDO = '[contenteditable="true"], [contenteditable=""], [role="textbox"], .cke_editable, .ck-editor__editable, .ProseMirror, .CodeMirror, .monaco-editor, .tox-edit-area';

    /* Classe principal do módulo: GerenciadorEscopoUrl */
    class GerenciadorEscopoUrl extends BasePai {
        #modoExecucao = 'global';
        #listaUrlsPermitidas = [];
        #listaUrlsExcecoes = [];

        constructor(opcoes = {}) {
            super('GerenciadorEscopoUrl');
            this.aplicarConfig(opcoes);
        }

        static get NULL_OBJECT() {
            return NULL_ESCOPO_URL;
        }

        /* Método: aplicar Config */
        aplicarConfig(cfg = {}) {
            if (!cfg || typeof cfg !== 'object') return false;
            if (typeof cfg.modoExecucao === 'string') {
                this.#modoExecucao = cfg.modoExecucao;
            }
            if (Array.isArray(cfg.listaUrlsPermitidas)) {
                this.#listaUrlsPermitidas = cfg.listaUrlsPermitidas;
            }
            if (Array.isArray(cfg.listaUrlsExcecoes)) {
                this.#listaUrlsExcecoes = cfg.listaUrlsExcecoes;
            }
            return true;
        }

        /* Método: obter Url Efetiva */
        obterUrlEfetiva() {
            let urlAtual = '';
            try {
                urlAtual = (typeof window !== 'undefined' && window.location && window.location.href) ? window.location.href : '';
                if (!urlAtual || urlAtual === 'about:blank' || urlAtual.startsWith('about:srcdoc')) {
                    try {
                        if (window.top && window.top !== window && window.top.location && window.top.location.href && window.top.location.href !== 'about:blank') {
                            urlAtual = window.top.location.href;
                        }
                    } catch (_) { }
                    if (!urlAtual || urlAtual === 'about:blank' || urlAtual.startsWith('about:srcdoc')) {
                        try {
                            if (window.parent && window.parent !== window && window.parent.location && window.parent.location.href && window.parent.location.href !== 'about:blank') {
                                urlAtual = window.parent.location.href;
                            }
                        } catch (_) { }
                    }
                    if ((!urlAtual || urlAtual === 'about:blank' || urlAtual.startsWith('about:srcdoc')) && typeof document !== 'undefined' && document.referrer) {
                        urlAtual = document.referrer;
                    }
                }
            } catch (_) { }
            return urlAtual;
        }

        /* Método: corresponde Lista Padroes */
        _correspondeListaPadroes(urlAtual, lista) {
            if (!Array.isArray(lista) || lista.length === 0) return false;
            const BaseRef = (typeof globalThis !== 'undefined' && globalThis.JusGovBaseModulo) || null;
            for (let i = 0; i < lista.length; i++) {
                const padrao = lista[i];
                if (!padrao || padrao === '' || padrao === '<all_urls>') continue;
                if (padrao === '*://*/*') return true;
                const patTrim = String(padrao).trim();
                /* ENG-00.1 / ROOT-34: Fast-path nativo via URLPattern (C++ Blink) com fallback RegExp */
                if (typeof URLPattern === 'function' && BaseRef && typeof BaseRef.testarUrlNativo === 'function') {
                    try {
                        if (BaseRef.testarUrlNativo(urlAtual, patTrim)) return true;
                    } catch (_) { }
                }
                try {
                    const regexStr = '^' + patTrim
                        .replace(RX_ESCAPE_META, '\\$&')
                        .replace(RX_CURINGA, '.*') + '$';
                    if (new RegExp(regexStr, 'i').test(urlAtual)) return true;
                } catch (_) {
                    continue;
                }
            }
            return false;
        }

        /* Método: verificar Url Permitida */
        verificarUrlPermitida(modoOverride = null, urlsOverride = null, excecoesOverride = null) {
            const modo = (typeof modoOverride === 'string') ? modoOverride : this.#modoExecucao;
            const lista = Array.isArray(urlsOverride) ? urlsOverride : this.#listaUrlsPermitidas;
            const listaExc = Array.isArray(excecoesOverride) ? excecoesOverride : this.#listaUrlsExcecoes;

            if (modo === 'desligado') return false;

            const urlAtual = this.obterUrlEfetiva();
            if (urlAtual.startsWith('chrome-extension://')) return true;

            if (modo === 'global') {
                return !this._correspondeListaPadroes(urlAtual, listaExc);
            }

            return this._correspondeListaPadroes(urlAtual, lista);
        }

        /* Método: eh Documento Editor Rico Isolado */
        ehDocumentoEditorRicoIsolado(docRef = null) {
            try {
                const doc = docRef || (typeof document !== 'undefined' ? document : null);
                if (!doc) return false;
                if (doc.designMode === 'on') return true;
                if (doc.body && (doc.body.isContentEditable || (doc.body.classList && doc.body.classList.contains('cke_editable')))) {
                    return true;
                }
            } catch (_) { }
            return false;
        }

        /* Método: eh Contexto Editavel Ou Extensao */
        ehContextoEditavelOuExtensao(noAlvo) {
            try {
                if (this.ehDocumentoEditorRicoIsolado(noAlvo && noAlvo.ownerDocument ? noAlvo.ownerDocument : null)) {
                    return true;
                }
                const seExtensao = (n) => {
                    const el = (n && n.nodeType === 1) ? n : (n ? n.parentElement : null);
                    return Boolean(el && typeof el.closest === 'function' && el.closest('[data-jusgov-ignore="true"]'));
                };
                const checarNo = (n) => {
                    const el = (n && n.nodeType === 1) ? n : (n ? n.parentElement : null);
                    if (!el || el.nodeType !== 1) return false;
                    const tag = el.tagName ? el.tagName.toUpperCase() : '';
                    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
                    if (el.isContentEditable) return true;
                    return Boolean(typeof el.closest === 'function' && el.closest(SELETOR_EDITAVEL_CONHECIDO));
                };
                const doc = (typeof document !== 'undefined') ? document : null;
                if (seExtensao(noAlvo) || (doc && seExtensao(doc.activeElement))) return true;
                if (checarNo(noAlvo) || (doc && checarNo(doc.activeElement))) return true;
                const sel = (typeof window !== 'undefined' && typeof window.getSelection === 'function') ? window.getSelection() : null;
                if (sel && (checarNo(sel.anchorNode) || checarNo(sel.focusNode))) return true;
            } catch (_) { }
            return false;
        }

        /* Método: eh Dominio Pje Ou Jus Gov */
        ehDominioPjeOuJusGov(urlStr) {
            try {
                const u = new URL(urlStr, (typeof window !== 'undefined' && window.location) ? window.location.href : undefined);
                const host = (u.hostname || '').toLowerCase();
                if (/\.jus\.br$|\.gov\.br$/i.test(host)) return true;
                if (/(?:^|\.)pje/i.test(host) || /\/pje(?:\/|$)/i.test(u.pathname || '')) return true;
            } catch (_) { }
            return false;
        }

        /* Método: sincronizar Protecao Leitura Dom */
        sincronizarProtecaoLeituraDom(modoOverride = null, urlsOverride = null, excecoesOverride = null) {
            try {
                if (typeof window !== 'undefined' && window.__TESTE_HEADLESS__) return false;
                const doc = typeof document !== 'undefined' ? document : null;
                if (!doc) return false;
                if (this.ehDocumentoEditorRicoIsolado(doc)) return false;

                const permitido = this.verificarUrlPermitida(modoOverride, urlsOverride, excecoesOverride);
                if (doc.documentElement) {
                    doc.documentElement.setAttribute('data-jusgov-ativo', permitido ? '1' : '0');
                }
                const idEstiloGlobal = 'jusgov-desbloqueio-selecao-global';
                const estiloExistente = doc.getElementById(idEstiloGlobal);
                if (!permitido) {
                    if (estiloExistente && estiloExistente.parentNode) {
                        estiloExistente.parentNode.removeChild(estiloExistente);
                    }
                    return false;
                }
                if (!estiloExistente) {
                    const alvoCss = doc.head || doc.documentElement;
                    if (alvoCss) {
                        const st = doc.createElement('style');
                        st.id = idEstiloGlobal;
                        st.setAttribute('data-jusgov-ignore', 'true');
                        st.textContent = 'html body p, html body article, html body section, html body main, html body blockquote, html body pre, html body code, html body h1, html body h2, html body h3, html body h4, html body h5, html body h6, html body li, html body dd, html body dt, html body td, html body th, html body figcaption, [unselectable], [onselectstart], [oncopy], [onbeforecopy] { -webkit-user-select: text !important; user-select: text !important; }';
                        alvoCss.appendChild(st);
                    }
                }
                return true;
            } catch (_) {
                return false;
            }
        }
    }

    Object.freeze(GerenciadorEscopoUrl.prototype);
    return Object.freeze(GerenciadorEscopoUrl);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_escopo_url";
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
            origem: "src/lib/lib-escopo-url.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
