/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-ui-tema.js
- Hash: 7895f86bf7d15ed2ebe16bfb24a9f26a
- Sign: 07209fd0e1e18ee0089229427f231b6af130abce86810286845293bb812c0171
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Gerenciador Compartilhado de Temas e Densidade de UI
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-tema.js
 * - Classe Exportada: JusGovLibUiTema (self.JusGovLibUiTema / window.JusGovLibUiTema)
 * - Métodos Públicos: resolverTemaEfetivo, aplicarTema, obterTokensCss, obterCssTokensShadow, observarTema
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / ARQ-17 / ROOT-NIVEL-MENOS-1)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovLibUiTema = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const Base = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibUiTema'; } };

    /* Classe principal do módulo: JusGovLibUiTema */
    class JusGovLibUiTema extends Base {
        constructor() {
            super('LibUiTema');
        }

        /* Método: resolver Tema Efetivo */
        static resolverTemaEfetivo(preferencia = 'auto') {
            const p = String(preferencia || 'auto').trim().toLowerCase();
            if (p === 'escuro' || p === 'dark') return 'escuro';
            if (p === 'claro' || p === 'light') return 'claro';
            try {
                if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
                    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
                }
            } catch (_) { }
            return 'claro';
        }

        /* Método: aplicar Tema */
        static aplicarTema(raizEl, preferencia = 'auto', densidade = 'normal') {
            if (!raizEl || typeof raizEl.setAttribute !== 'function') return 'claro';
            const pref = String(preferencia || 'auto').trim().toLowerCase();
            const efetivo = JusGovLibUiTema.resolverTemaEfetivo(pref);
            if (pref === 'escuro' || pref === 'claro') {
                raizEl.setAttribute('data-tema', pref);
            } else {
                raizEl.removeAttribute('data-tema');
            }
            raizEl.setAttribute('data-tema-efetivo', efetivo);
            raizEl.setAttribute('data-densidade', densidade === 'compacto' ? 'compacto' : 'normal');
            return efetivo;
        }

        /* Método: obter Tokens Css */
        static obterTokensCss(temaEfetivo = 'claro', densidade = 'compacto') {
            const esc = temaEfetivo === 'escuro';
            const comp = densidade === 'compacto';
            return {
                colorScheme: esc ? 'dark' : 'light',
                bgPagina: esc ? '#202124' : '#f8f9fa',
                bgSuperficie: esc ? '#292a2d' : '#ffffff',
                bgSubcartao: esc ? '#303134' : '#f1f3f4',
                bgHover: esc ? '#3c4043' : '#e8eaed',
                bgElevado: esc ? '#292a2d' : '#ffffff',
                bgInput: esc ? '#202124' : '#ffffff',
                fg: esc ? '#e8eaed' : '#202124',
                fgSecundario: esc ? '#9aa0a6' : '#5f6368',
                fgSuave: esc ? '#9aa0a6' : '#70757a',
                borda: esc ? '#3c4043' : '#dadce0',
                bordaDestaque: esc ? '#8ab4f8' : '#1a73e8',
                acento: esc ? '#8ab4f8' : '#1a73e8',
                acentoTexto: esc ? '#202124' : '#ffffff',
                acentoFundo: esc ? 'rgba(138, 180, 248, 0.16)' : '#e8f0fe',
                ok: esc ? '#81c995' : '#188038',
                alerta: esc ? '#fdd663' : '#f29900',
                erro: esc ? '#f28b82' : '#d93025',
                sombra: esc ? '0 8px 24px rgba(0, 0, 0, 0.55)' : '0 4px 16px rgba(60, 64, 67, 0.22)',
                padY: comp ? '4px' : '10px',
                padX: comp ? '8px' : '14px',
                fontBase: comp ? '11.5px' : '13px'
            };
        }

        /* Método: obter Css Tokens Shadow */
        static obterCssTokensShadow(preferencia = 'auto', densidade = 'compacto') {
            const t = JusGovLibUiTema.obterTokensCss(JusGovLibUiTema.resolverTemaEfetivo(preferencia), densidade);
            return `:host { color-scheme: ${t.colorScheme}; --jg-bg: ${t.bgSuperficie}; --jg-bg-elev: ${t.bgElevado}; --jg-fg: ${t.fg}; --jg-fg-muted: ${t.fgSecundario}; --jg-border: ${t.borda}; --jg-accent: ${t.acento}; --jg-ok: ${t.ok}; --jg-warn: ${t.alerta}; --jg-err: ${t.erro}; --jg-shadow: ${t.sombra}; --jg-font: ${t.fontBase}; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: var(--jg-fg); } *, *::before, *::after { scrollbar-width: thin; scrollbar-color: var(--jg-border) transparent; } ::-webkit-scrollbar { width: 5px; height: 5px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: var(--jg-border); border-radius: 999px; } ::-webkit-scrollbar-thumb:hover { background: var(--jg-fg-muted); } ::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; } ::-webkit-scrollbar-corner { background: transparent; }`;
        }

        /* Método: observar Tema */
        static observarTema(raizEl, preferencia = 'auto', densidade = 'normal', cb = null) {
            JusGovLibUiTema.aplicarTema(raizEl, preferencia, densidade);
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => { };
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const aoMudar = () => {
                const ef = JusGovLibUiTema.aplicarTema(raizEl, preferencia, densidade);
                if (typeof cb === 'function') cb(ef);
            };
            try { mq.addEventListener('change', aoMudar); } catch (_) { }
            return () => { try { mq.removeEventListener('change', aoMudar); } catch (_) { } };
        }

        /* Método: traduzir Estilo Inline Studio */
        static traduzirEstiloInlineStudio(estilos) {
            if (!estilos || typeof estilos !== 'object') return estilos;
            const mapa = {
                '#020617': 'var(--st-bg-deep)',
                '#060b16': 'var(--st-bg-deep)',
                '#070d19': 'var(--st-bg-deep)',
                '#0b1120': 'var(--st-bg-deep)',
                '#0f172a': 'var(--st-bg-card)',
                '#1e293b': 'var(--st-bg-sub)',
                '#334155': 'var(--st-border)',
                '#475569': 'var(--st-border-strong)',
                '#f8fafc': 'var(--st-fg)',
                '#e2e8f0': 'var(--st-fg-soft)',
                '#cbd5e1': 'var(--st-fg-soft)',
                '#94a3b8': 'var(--st-fg-muted)',
                '#64748b': 'var(--st-fg-dim)',
                '#38bdf8': 'var(--st-cyan)',
                '#60a5fa': 'var(--st-blue)',
                '#34d399': 'var(--st-green)',
                '#6ee7b7': 'var(--st-green-soft)',
                '#fbbf24': 'var(--st-amber)',
                '#fde68a': 'var(--st-amber)',
                '#fca5a5': 'var(--st-red-soft)',
                '#c084fc': 'var(--st-purple)',
                '#050914': 'var(--st-bg-deep)',
                '#090f1d': 'var(--st-bg-deep)',
                '#0b172a': 'var(--st-bg-deep)',
                '#0c1324': 'var(--st-bg-deep)',
                '#111827': 'var(--st-bg-card)',
                '#172033': 'var(--st-bg-sub)',
                '#7dd3fc': 'var(--st-cyan)',
                '#22d3ee': 'var(--st-cyan)',
                '#2dd4bf': 'var(--st-green)',
                '#a3e635': 'var(--st-green)',
                '#818cf8': 'var(--st-purple)',
                '#c4b5fd': 'var(--st-purple)',
                '#f472b6': 'var(--st-purple)',
                '#f87171': 'var(--st-red)'
            };
            const propsCor = {
                background: 1, backgroundColor: 1, color: 1,
                border: 1, borderColor: 1, borderTop: 1, borderBottom: 1,
                borderLeft: 1, borderRight: 1, outline: 1
            };
            const out = Object.assign({}, estilos);
            const chaves = Object.keys(out);
            for (let i = 0; i < chaves.length; i++) {
                const k = chaves[i];
                if (!propsCor[k]) continue;
                const v = out[k];
                if (typeof v === 'string' && v.includes('#')) {
                    out[k] = v.replace(/#[0-9a-f]{6}\b/gi, (m) => mapa[m.toLowerCase()] || m);
                }
            }
            return out;
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                resolverTemaEfetivo: () => 'claro',
                aplicarTema: () => 'claro',
                obterTokensCss: () => ({}),
                obterCssTokensShadow: () => '',
                observarTema: () => (() => { }),
                traduzirEstiloInlineStudio: (e) => e
            });
        }
    }

    return JusGovLibUiTema;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_ui_tema";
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
            origem: "src/lib/lib-ui-tema.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
