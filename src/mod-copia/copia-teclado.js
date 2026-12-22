/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-teclado.js
- Hash: 90ec7ef50a6175320921d5f4b11f9597
- Sign: 060d9c49264e59fbf3462cbb758c6289b440c4426ec84c1eb87a235221d14068
- ============================================================================ */

/*
 * MÓDULO: MOD-COPIA - Controlador de Teclado e Desseleção Universal (Esc/Esc+Esc/F1)
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-teclado.js
 * - Classe Exportada: CopiaControladorTeclado (window.JusGovCopiaTeclado)
 * - Herança: extends BaseModulo (src/lib/lib-base-modulo.js)
 * - Null Object: JusGovCopiaTeclado.NULL_OBJECT
 * - Métodos Públicos:
 *     deselecionarTudoEmContexto(win, doc), executarDeselecaoUniversal(origemRemota, preservarMiniTip),
 *     aoPressionarTecla(e), aoSoltarTecla(e)
 * - Regras / Seções: ENG-00 (Prioridade -1), ARQ-10 (Seção 6.262), FEAT-102 (Esc+Esc via LibUiTela)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) RESPONSABILIDADE ÚNICA (ENG-00):
 *    Isola de `copia-selecionar.js` toda a lógica de teclado (`Escape`, `Esc+Esc`,
 *    `Ctrl+C`, `F1`, `ArrowUp/ArrowDown` em inputs, `Ins+Ins`, proteção `Ctrl+C/A`) e
 *    a desseleção universal profunda multi-frame.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovCopiaTeclado = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const gGlobal = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : {});
    const BasePai = (typeof gGlobal.JusGovBaseModulo === 'function')
        ? gGlobal.JusGovBaseModulo
        : class { destruir() { return true; } };

    const NULL_TECLADO = Object.freeze({
        deselecionarTudoEmContexto: () => { },
        executarDeselecaoUniversal: () => { },
        aoPressionarTecla: () => { },
        aoSoltarTecla: () => { }
    });

    /* Classe principal do módulo: CopiaControladorTeclado */
    class CopiaControladorTeclado extends BasePai {
        #deps = {};
        #ultimoTimestampEsc = 0;

        constructor(deps = {}) {
            super('CopiaControladorTeclado');
            this.#deps = deps && typeof deps === 'object' ? deps : {};
        }

        static get NULL_OBJECT() {
            return NULL_TECLADO;
        }

        /* Método: deselecionar Tudo Em Contexto */
        deselecionarTudoEmContexto(win, doc) {
            if (!win || !doc) return;
            try {
                if (doc.documentElement) {
                    doc.documentElement.setAttribute('data-jusgov-permitir-desselecao', '1');
                }
                const sel = typeof win.getSelection === 'function' ? win.getSelection() : null;
                if (sel) {
                    try { if (typeof sel.empty === 'function') sel.empty(); } catch (_) { }
                    try { if (typeof sel.removeAllRanges === 'function') sel.removeAllRanges(); } catch (_) { }
                    try { if (!sel.isCollapsed && typeof sel.collapseToStart === 'function') sel.collapseToStart(); } catch (_) { }
                }
                try { if (typeof doc.execCommand === 'function') doc.execCommand('unselect', false, null); } catch (_) { }
                try {
                    const ativo = doc.activeElement;
                    if (ativo && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA')) {
                        if (typeof ativo.setSelectionRange === 'function') {
                            const pos = typeof ativo.selectionEnd === 'number' ? ativo.selectionEnd : 0;
                            ativo.setSelectionRange(pos, pos);
                        }
                    }
                } catch (_) { }
                try {
                    if (doc.querySelectorAll) {
                        /* COP-10: Isola try/catch por campo e filtra apenas inputs textuais com suporte a selectionStart */
                        const campos = doc.querySelectorAll('input, textarea');
                        const tiposSelecionaveis = new Set(['', 'text', 'search', 'url', 'tel', 'password']);
                        for (let i = 0; i < campos.length; i++) {
                            try {
                                const c = campos[i];
                                if (!c) continue;
                                const ehTextarea = (c.tagName || '').toUpperCase() === 'TEXTAREA';
                                if (!ehTextarea && !tiposSelecionaveis.has(String(c.type || '').toLowerCase())) continue;
                                if (typeof c.selectionStart === 'number' && typeof c.selectionEnd === 'number' && c.selectionStart !== c.selectionEnd) {
                                    if (typeof c.setSelectionRange === 'function') {
                                        c.setSelectionRange(c.selectionEnd, c.selectionEnd);
                                    }
                                }
                            } catch (_) { }
                        }
                    }
                } catch (_) { }
            } catch (_) {
            } finally {
                try {
                    if (doc && doc.documentElement) {
                        doc.documentElement.removeAttribute('data-jusgov-permitir-desselecao');
                    }
                } catch (_) { }
            }
        }

        /* Método: executar Deselecao Universal */
        executarDeselecaoUniversal(origemRemota = false, preservarMiniTip = false) {
            this.deselecionarTudoEmContexto(window, document);

            try {
                if (document.querySelectorAll) {
                    const quadros = document.querySelectorAll('iframe, frame');
                    for (let i = 0; i < quadros.length; i++) {
                        try {
                            const q = quadros[i];
                            const docQ = q.contentDocument || (q.contentWindow && q.contentWindow.document);
                            const winQ = q.contentWindow;
                            if (winQ && docQ) {
                                this.deselecionarTudoEmContexto(winQ, docQ);
                                if (docQ.querySelectorAll) {
                                    const subQuadros = docQ.querySelectorAll('iframe, frame');
                                    for (let j = 0; j < subQuadros.length; j++) {
                                        try {
                                            const sq = subQuadros[j];
                                            const subDoc = sq.contentDocument || (sq.contentWindow && sq.contentWindow.document);
                                            const subWin = sq.contentWindow;
                                            if (subWin && subDoc) this.deselecionarTudoEmContexto(subWin, subDoc);
                                        } catch (_) { }
                                    }
                                }
                            }
                        } catch (_) { }
                    }
                }
            } catch (_) { }

            try {
                if (window.parent && window.parent !== window) {
                    this.deselecionarTudoEmContexto(window.parent, window.parent.document);
                }
            } catch (_) { }
            try {
                if (window.top && window.top !== window && window.top !== window.parent) {
                    this.deselecionarTudoEmContexto(window.top, window.top.document);
                }
            } catch (_) { }

            if (typeof this.#deps.limparEstadosAposDeselecao === 'function') {
                this.#deps.limparEstadosAposDeselecao(Boolean(origemRemota || preservarMiniTip));
            }

            if (!origemRemota) {
                try {
                    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                        ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('copia', { acao: 'broadcastDeselecionarGeral' }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) { }
                        });
                    }
                } catch (_) { }
            }
        }

        /* Método: ao Pressionar Tecla */
        aoPressionarTecla(e) {
            const d = this.#deps;
            const estado = (typeof d.obterEstado === 'function') ? d.obterEstado() : {};
            const teclasAtivas = estado.teclasPressionadasAtivas;

            if (e && e.key && e.key !== 'Escape' && teclasAtivas && typeof teclasAtivas.add === 'function') {
                teclasAtivas.add(String(e.key).toLowerCase());
            }

            const fachadaInput = (typeof d.obterFachadaInput === 'function') ? d.obterFachadaInput() : null;
            if (estado.caixaEntradaRapidaAtiva && fachadaInput && fachadaInput.caixaRapida && typeof fachadaInput.caixaRapida.tratarEventoTeclado === 'function') {
                fachadaInput.caixaRapida.ativo = true;
                if (fachadaInput.caixaRapida.tratarEventoTeclado(e)) return;
            }

            if (e && e.key === 'Escape') {
                if (typeof d.ocultarInspetor === 'function') d.ocultarInspetor();
                if (typeof d.limparFlash === 'function') d.limparFlash();
                if (typeof d.limparAvisos === 'function') d.limparAvisos();
            } else if (e && e.key === 'Enter') {
                if (estado.tempoFlashBorderMs !== -1 && typeof d.limparFlash === 'function') d.limparFlash();
                if (typeof d.limparAvisos === 'function') d.limparAvisos();
            }

            if ((e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') && !e.repeat) {
                if (e.key === 'Shift' && !e.ctrlKey && !e.altKey && !e.metaKey && typeof d.definirAncoraShift === 'function') {
                    const sel = window.getSelection();
                    if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
                        const r = sel.getRangeAt(0);
                        d.definirAncoraShift({
                            no: sel.anchorNode || r.startContainer,
                            offset: typeof sel.anchorOffset === 'number' ? sel.anchorOffset : r.startOffset
                        });
                    }
                }
                return;
            }

            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'c' || e.key === 'C')) {
                if (typeof d.sincronizarCopiaManual === 'function') {
                    d.sincronizarCopiaManual(null);
                    setTimeout(() => { try { d.sincronizarCopiaManual(null); } catch (_) { } }, 25);
                }
            }

            if (e.key === 'F1' || e.code === 'F1') {
                if (!estado.atalhoF1GeminiAtivo) return;
                e.preventDefault();
                e.stopPropagation();
                if (typeof d.executarAtalhoF1Gemini === 'function') d.executarAtalhoF1Gemini();
                return;
            }

            if (e.key === 'Escape') {
                if (e.repeat) return;
                /* COP-02: Restaura atalho Duplo Esc (60ms a janelaDuploEscMs/420ms) para alternar Somente Texto <-> Manter Formatacao */
                const agoraEsc = Date.now();
                const janelaMaxEsc = Math.max(150, Number(estado.janelaDuploEscMs) || 420);
                const deltaEsc = agoraEsc - this.#ultimoTimestampEsc;
                const ehDuploEsc = Boolean(this.#ultimoTimestampEsc > 0 && deltaEsc >= 60 && deltaEsc <= janelaMaxEsc);
                if (ehDuploEsc) {
                    this.#ultimoTimestampEsc = 0;
                    if (typeof d.limparCampoSimplesNoEsc === 'function') d.limparCampoSimplesNoEsc(e);
                    this.executarDeselecaoUniversal(false, true);
                    if (typeof d.alternarModoFormatacaoDuploEsc === 'function') {
                        d.alternarModoFormatacaoDuploEsc();
                    }
                    return;
                }
                this.#ultimoTimestampEsc = agoraEsc;
                if (typeof d.limparCampoSimplesNoEsc === 'function') d.limparCampoSimplesNoEsc(e);
                this.executarDeselecaoUniversal(false);
                return;
            }

            if (e.key === 'Pause' || e.code === 'Pause') {
                if (e.repeat) return;
                e.preventDefault();
                if (typeof d.alternarModoFormatacaoDuploEsc === 'function') {
                    d.alternarModoFormatacaoDuploEsc();
                }
                return;
            }

            if (e && !e.altKey && !e.shiftKey && typeof d.verificarUrlPermitida === 'function' && d.verificarUrlPermitida() &&
                typeof d.ehContextoEditavelOuExtensao === 'function' && !d.ehContextoEditavelOuExtensao(e.target)) {
                const teclaLower = String(e.key || '').toLowerCase();
                const ehCopiaOuSelectAll = ((e.ctrlKey || e.metaKey) && (teclaLower === 'c' || teclaLower === 'a')) ||
                    (e.ctrlKey && e.key === 'Insert');
                if (ehCopiaOuSelectAll) {
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                }
            }
        }

        /* Método: ao Soltar Tecla */
        aoSoltarTecla(e) {
            const d = this.#deps;
            const estado = (typeof d.obterEstado === 'function') ? d.obterEstado() : {};
            const teclasAtivas = estado.teclasPressionadasAtivas;
            if (teclasAtivas && typeof teclasAtivas.delete === 'function') {
                if (e && e.key) teclasAtivas.delete(String(e.key).toLowerCase());
                if (e && !e.ctrlKey) teclasAtivas.delete('control');
                if (e && !e.altKey) teclasAtivas.delete('alt');
                if (e && !e.shiftKey) teclasAtivas.delete('shift');
                if (e && !e.metaKey) teclasAtivas.delete('meta');
            }
            if (e && e.key === 'Shift' && typeof d.definirAncoraShift === 'function') {
                d.definirAncoraShift(null);
            }
            if (typeof window !== 'undefined') {
                window.__JUSGOV_MODO_BARALHO__ = Boolean(e && e.ctrlKey && e.altKey && e.shiftKey);
            }
        }
    }

    Object.freeze(CopiaControladorTeclado.prototype);
    return Object.freeze(CopiaControladorTeclado);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_teclado";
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
            origem: "src/mod-copia/copia-teclado.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
