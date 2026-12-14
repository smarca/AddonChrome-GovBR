/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/produt-barra-backdrop.js
- Hash: 5cdee2a7212320c1a3a23c21d8ef437f
- Sign: 717750672dedb228baf0319e497f3e5f98dc0a01db66cb33d7960fd67aa3c86c
- ============================================================================ */

/*
 * MÓDULO: Produtividade - Controlador POO do Backdrop / Screensaver em Tela Cheia
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-barra-backdrop.js
 * - Classe Exportada: ProdutBarraBackdrop (self.JusGovProdutBarraBackdrop) extends BaseModulo
 * - Responsabilidade: Encapsular as folhas de estilo de animação de descanso (#000000 OLED/LED),
 *   retorno_rajada e retorno_trabalho, desacoplando a lógica de screensaver de produt-barra-injecao.js.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), ARQ-12 (Seção 6.292), FEAT-108 (Seção 6.291)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovProdutBarraBackdrop = fabrica(raiz);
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

    const CSS_KEYFRAMES_BACKDROP = [
        '@keyframes jusgov-descanso-fade-lento{0%,100%{opacity:0.22;backdrop-filter:blur(1px)}45%,55%{opacity:1;backdrop-filter:none}}',
        '@keyframes jusgov-retorno-blink-tela{0%,100%{opacity:0.18;background:rgba(22,163,74,0.10);box-shadow:inset 0 0 28px rgba(74,222,128,0.28)}50%{opacity:1;background:rgba(34,197,94,0.36);box-shadow:inset 0 0 115px rgba(74,222,128,0.85)}}',
        '@keyframes jusgov-retorno-rajada{0%,100%{opacity:0.25;background:rgba(22,163,74,0.12);box-shadow:inset 0 0 40px rgba(74,222,128,0.35)}45%{opacity:1;background:rgba(134,239,172,0.50);box-shadow:inset 0 0 145px rgba(255,255,255,0.90)}70%{opacity:0.92;background:rgba(34,197,94,0.44);box-shadow:inset 0 0 120px rgba(74,222,128,0.92)}}'
    ].join('');

    /* Classe principal do módulo: ProdutBarraBackdrop */
    class ProdutBarraBackdrop extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({ obterCssKeyframes: () => '', obterConfiguracaoModo: () => null });
        }

        constructor() {
            super('ProdutBarraBackdrop');
        }

        /* Método: obter Css Keyframes */
        obterCssKeyframes() {
            return CSS_KEYFRAMES_BACKDROP;
        }

        /* Método: obter Configuracao Modo */
        obterConfiguracaoModo(modo) {
            if (modo === 'descanso_calmo') {
                return { background: '#000000', boxShadow: 'none', animation: 'jusgov-descanso-fade-lento 6.5s ease-in-out infinite' };
            }
            if (modo === 'retorno_rajada') {
                return { backdropFilter: 'none', animation: 'jusgov-retorno-rajada 0.55s ease-in-out infinite' };
            }
            if (modo === 'retorno_trabalho') {
                return { backdropFilter: 'none', animation: 'jusgov-retorno-blink-tela 1.8s ease-in-out infinite' };
            }
            return null;
        }
    }

    Object.freeze(ProdutBarraBackdrop.prototype);
    return ProdutBarraBackdrop;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "produt_barra_backdrop";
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
            origem: "src/mod-produt/produt-barra-backdrop.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
