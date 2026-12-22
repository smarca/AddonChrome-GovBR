/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-ui-componentes.js
- Hash: c72fe59adaeb24ba2f632f4ffd31d674
- Sign: c5692508783134585279decf3ab5c4c11693c7d467593446b1299fead2ba06a9
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Fábrica Compartilhada de Overlays, Posicionamento e Arraste
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-componentes.js
 * - Classe Exportada: JusGovLibUiComponentes (self.JusGovLibUiComponentes / window.JusGovLibUiComponentes)
 * - Métodos Públicos: criarHostTopLayer, posicionarCentroEvitandoCursor, habilitarArraste
 * - Padrão Arquitetural: UMD + extends BaseModulo + NULL_OBJECT (ENG-00 / ARQ-17 / ROOT-NIVEL-MENOS-1)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        /* ENG-03 / Parte 2.1 (ADR-181): Guarda de idempotência preservando _sombrasFechadasPorHost em re-injeções */
        if (raiz && typeof raiz.JusGovLibUiComponentes === 'function') return;
        raiz.JusGovLibUiComponentes = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const Base = (typeof self !== 'undefined' && typeof self.JusGovBaseModulo === 'function')
        ? self.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibUiComponentes'; } };

    /* AUD-23: Mapa fraco de Shadow Roots fechados por host (evita DOMException em reuso de host Top-Layer) */
    const _sombrasFechadasPorHost = new WeakMap();

    /* Classe principal do módulo: JusGovLibUiComponentes */
    class JusGovLibUiComponentes extends Base {
        constructor() {
            super('LibUiComponentes');
        }

        /* Método: criar Host Top Layer */
        static criarHostTopLayer(opcoes = {}) {
            const doc = opcoes.doc || (typeof document !== 'undefined' ? document : null);
            const raizMontagem = doc && (doc.documentElement || doc.body);
            if (!doc || !raizMontagem) return null;
            const id = String(opcoes.id || 'jusgov-ui-top-layer-host');
            let host = doc.getElementById(id);
            if (!host) {
                host = doc.createElement('div');
                host.id = id;
                host.setAttribute('data-jusgov-ignore', 'true');
                if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                    host.setAttribute('popover', 'manual');
                }
                host.style.cssText = 'position: fixed !important; inset: 0 !important; pointer-events: none !important; background: transparent !important; border: none !important; margin: 0 !important; padding: 0 !important; z-index: 2147483647 !important; overflow: visible !important;';
                /* AUD-24: Injecao obrigatoria na raiz HTML (document.documentElement) */
                raizMontagem.appendChild(host);
            }
            let shadow = _sombrasFechadasPorHost.get(host) || host.shadowRoot || null;
            if (!shadow) {
                shadow = host.attachShadow({ mode: opcoes.mode || 'closed' });
                _sombrasFechadasPorHost.set(host, shadow);
            }
            const temaLib = (typeof self !== 'undefined' && self.JusGovLibUiTema) ? self.JusGovLibUiTema : null;
            const cssTokens = temaLib ? temaLib.obterCssTokensShadow(opcoes.tema || 'auto', opcoes.densidade || 'compacto') : '';
            const cssCompFinal = cssTokens + '\n' + String(opcoes.cssExtra || '');
            let usouSheetComp = false;
            try {
                if (typeof CSSStyleSheet === 'function' && shadow && Array.isArray(shadow.adoptedStyleSheets)) {
                    if (!shadow.__jgSheetTokens) shadow.__jgSheetTokens = new CSSStyleSheet();
                    shadow.__jgSheetTokens.replaceSync(cssCompFinal);
                    if (!shadow.adoptedStyleSheets.includes(shadow.__jgSheetTokens)) {
                        shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, shadow.__jgSheetTokens];
                    }
                    usouSheetComp = true;
                }
            } catch (_) { usouSheetComp = false; }
            if (!usouSheetComp) {
                let stEl = shadow.getElementById('jg-ui-tokens-style');
                if (!stEl) {
                    stEl = doc.createElement('style');
                    stEl.id = 'jg-ui-tokens-style';
                    shadow.appendChild(stEl);
                }
                stEl.textContent = cssCompFinal;
            }
            if (typeof host.showPopover === 'function') {
                try { if (!host.matches || !host.matches(':popover-open')) host.showPopover(); } catch (_) { }
            }
            return { host, shadow };
        }

        /* Método: posicionar Centro Evitando Cursor */
        static posicionarCentroEvitandoCursor(largura, altura, cursorX, cursorY, vw, vh, margem = 10) {
            const w = Math.max(120, Number(largura) || 360);
            const h = Math.max(60, Number(altura) || 180);
            const maxW = Math.max(320, Number(vw) || 1024);
            const maxH = Math.max(240, Number(vh) || 768);
            const m = Math.max(4, Number(margem) || 10);
            let left = Math.round((maxW - w) / 2);
            let top = Math.round((maxH - h) / 2);

            const temCursor = Number.isFinite(cursorX) && Number.isFinite(cursorY) && cursorX >= 0 && cursorY >= 0;
            const folga = 24;
            if (temCursor && cursorX >= left - folga && cursorX <= left + w + folga && cursorY >= top - folga && cursorY <= top + h + folga) {
                const espDir = maxW - (cursorX + folga) - m;
                const espEsq = (cursorX - folga) - m;
                const espBaixo = maxH - (cursorY + folga) - m;
                const espCima = (cursorY - folga) - m;
                if (espDir >= w) left = Math.round(cursorX + folga);
                else if (espEsq >= w) left = Math.round(cursorX - folga - w);
                else if (espBaixo >= h) top = Math.round(cursorY + folga);
                else if (espCima >= h) top = Math.round(cursorY - folga - h);
                else left = espDir >= espEsq ? (maxW - w - m) : m;
            }
            left = Math.max(m, Math.min(left, maxW - w - m));
            top = Math.max(m, Math.min(top, maxH - h - m));
            return { left, top };
        }

        /* Método: habilitar Arraste */
        static habilitarArraste(alcaEl, alvoEl, opcoes = {}) {
            if (!alcaEl || !alvoEl) return () => { };
            const doc = opcoes.doc || alcaEl.ownerDocument || document;
            const win = opcoes.win || (doc && doc.defaultView) || window;
            const usarImp = opcoes.usarImportant !== false;
            let arrastando = false;
            let offX = 0;
            let offY = 0;

            const definirPos = (x, y) => {
                if (usarImp) {
                    alvoEl.style.setProperty('left', `${Math.round(x)}px`, 'important');
                    alvoEl.style.setProperty('top', `${Math.round(y)}px`, 'important');
                } else {
                    alvoEl.style.left = `${Math.round(x)}px`;
                    alvoEl.style.top = `${Math.round(y)}px`;
                }
            };

            const aoMover = (ev) => {
                if (!arrastando) return;
                const rect = alvoEl.getBoundingClientRect();
                const vw = Math.max(win.innerWidth || 0, 320);
                const vh = Math.max(win.innerHeight || 0, 240);
                const nx = Math.max(6, Math.min(ev.clientX - offX, vw - (rect.width || 200) - 6));
                const ny = Math.max(6, Math.min(ev.clientY - offY, vh - (rect.height || 80) - 6));
                definirPos(nx, ny);
                if (typeof opcoes.onMover === 'function') opcoes.onMover({ left: Math.round(nx), top: Math.round(ny) });
            };

            const aoSoltar = () => {
                if (!arrastando) return;
                arrastando = false;
                doc.removeEventListener('mousemove', aoMover, true);
                doc.removeEventListener('mouseup', aoSoltar, true);
                if (typeof opcoes.onFim === 'function') {
                    const r = alvoEl.getBoundingClientRect();
                    opcoes.onFim({ left: Math.round(r.left), top: Math.round(r.top) });
                }
            };

            const aoBaixar = (ev) => {
                if (ev.button !== 0) return;
                ev.preventDefault();
                ev.stopPropagation();
                const r = alvoEl.getBoundingClientRect();
                offX = ev.clientX - r.left;
                offY = ev.clientY - r.top;
                arrastando = true;
                doc.addEventListener('mousemove', aoMover, true);
                doc.addEventListener('mouseup', aoSoltar, true);
            };

            alcaEl.addEventListener('mousedown', aoBaixar);
            return () => {
                alcaEl.removeEventListener('mousedown', aoBaixar);
                doc.removeEventListener('mousemove', aoMover, true);
                doc.removeEventListener('mouseup', aoSoltar, true);
            };
        }

        /* Getter NULL_OBJECT: retorna o valor atual de null object */
        static get NULL_OBJECT() {
            return Object.freeze({
                criarHostTopLayer: () => null,
                posicionarCentroEvitandoCursor: () => ({ left: 10, top: 10 }),
                habilitarArraste: () => (() => { })
            });
        }
    }

    return JusGovLibUiComponentes;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_ui_componentes";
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
            origem: "src/lib/lib-ui-componentes.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
