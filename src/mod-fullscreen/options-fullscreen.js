/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Modo Tela Cheia
- Origem: src/mod-fullscreen/options-fullscreen.js
- Hash: 9841c39349fc94cc71b7cb27a2b928ff
- Sign: 9942db2c75ae6c6068d625433c411d700ae4188841b659adcabbc488dbe4d7d8
- ============================================================================ */

/*
 * MÓDULO: Options UI - Controlador de Configurações do Modo Tela Cheia (F11)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/options-fullscreen.js
 * - Classe Exportada: JusGovOptionsFullscreen (window.JusGovOptionsFullscreen)
 * - Responsabilidade: Persistir e sincronizar as opções do módulo isolado src/mod-fullscreen/
 *   (Guias, Endereços, Favoritos, Tela Home, Nova Janela, Iniciar Tela Cheia, 3 modos por barra,
 *   posicionamento, ocultação em mídia e atalho Alt+T).
 * - Isolamento: 100% independente.
 * - Regras / Seções: FEAT-109 (Seção 6.293)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovOptionsFullscreen = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CAMPOS = [
        { id: 'optFsModuloAtivo', chave: 'fsModuloAtivo', tipo: 'chk', padrao: true },
        { id: 'optFsComGuias', chave: 'fsComGuias', tipo: 'chk', padrao: true },
        { id: 'optFsComBarraEnderecos', chave: 'fsComBarraEnderecos', tipo: 'chk', padrao: false },
        { id: 'optFsEnderecosPrimeiro', chave: 'fsEnderecosPrimeiro', tipo: 'chk', padrao: false },
        { id: 'optFsComFavoritos', chave: 'fsComFavoritos', tipo: 'chk', padrao: false },
        { id: 'optFsFavoritosEmbaixo', chave: 'fsFavoritosEmbaixo', tipo: 'chk', padrao: false },
        { id: 'optFsTelaHome', chave: 'fsTelaHome', tipo: 'chk', padrao: true },
        { id: 'optFsIniciarTelaCheia', chave: 'fsIniciarTelaCheia', tipo: 'chk', padrao: false },
        { id: 'optFsOcultarEmMidia', chave: 'fsOcultarEmMidia', tipo: 'chk', padrao: true },
        { id: 'optFsOcultarGruposRecolhidos', chave: 'fsOcultarGruposRecolhidos', tipo: 'chk', padrao: false },
        { id: 'optFsNovaJanelaModo', chave: 'fsNovaJanelaModo', tipo: 'val', padrao: 'vazia' },
        { id: 'optFsModoGuias', chave: 'fsModoGuias', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoEnderecos', chave: 'fsModoEnderecos', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoFavoritos', chave: 'fsModoFavoritos', tipo: 'val', padrao: 'hover' },
        { id: 'optFsModoNavegacao', chave: 'fsModoNavegacao', tipo: 'val', padrao: 'hover' },
        { id: 'optFsPosicaoBarra', chave: 'fsPosicaoBarra', tipo: 'val', padrao: 'topo' },
        { id: 'optFsAtalhoAlternar', chave: 'fsAtalhoAlternar', tipo: 'val', padrao: 'Alt+T' }
    ];

    /* Classe principal do módulo: JusGovOptionsFullscreen */
    class JusGovOptionsFullscreen {
        /* Método: inicializar */
        inicializar() {
            if (typeof document === 'undefined' || !document.getElementById('optFsModuloAtivo')) return false;
            const chaves = CAMPOS.map((c) => c.chave);
            const aplicar = (st) => {
                CAMPOS.forEach((c) => {
                    const el = document.getElementById(c.id);
                    if (!el) return;
                    const val = (st && st[c.chave] !== undefined) ? st[c.chave] : c.padrao;
                    if (c.tipo === 'chk') el.checked = Boolean(val);
                    else el.value = String(val);
                    /* NAV-06: Guarda contra duplo binding + .catch() defensivo em storage.local.set */
                    if (el.dataset && el.dataset.jgFsLigado === '1') return;
                    if (el.dataset) el.dataset.jgFsLigado = '1';
                    el.addEventListener('change', () => {
                        const novo = c.tipo === 'chk' ? el.checked : el.value;
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            const promFs = chrome.storage.local.set({ [c.chave]: novo });
                            if (promFs && typeof promFs.catch === 'function') promFs.catch(() => { });
                        }
                    });
                });
            };
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(chaves, (st) => aplicar(st || {}));
            } else {
                aplicar({});
            }
            return true;
        }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const iniciar = () => {
            if (document.getElementById('optFsModuloAtivo')) {
                window.__jusgovOptionsFullscreen = new JusGovOptionsFullscreen();
                window.__jusgovOptionsFullscreen.inicializar();
            }
        };
        if (typeof window.JusGovAguardarMontagemUI === 'function') window.JusGovAguardarMontagemUI(iniciar); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true }); else iniciar();
    }

    return JusGovOptionsFullscreen;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "options_fullscreen";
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
            origem: "src/mod-fullscreen/options-fullscreen.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
