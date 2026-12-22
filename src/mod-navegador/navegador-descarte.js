/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-descarte.js
- Hash: 2cc419c5179a38d0facbe171495c5d49
- Sign: 41f9b2e8deb3f8a86800e5dab08936ca86089e9a6b17b92a247c659e28ce3238
- ============================================================================ */

/*
 * MÓDULO: Grupo 4 - NAVEGADOR: Gerenciamento de Guias e Janelas
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-descarte.js
 * - Classe Exportada: GerenciadorDescarteGuias (self.JusGovGerenciadorDescarteGuias)
 * - Métodos Públicos: descartarInativasAgora, descartarGuiasEmSegundoPlano, executarCicloDescarte,
 *   get/set ativo, get/set tempoInatividadeMinutos
 * - APIs Chrome Usadas: chrome.tabs.query, chrome.tabs.discard
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.47, Seção 6.64 (blindagem POO)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Implementa o "Economizador de Memória" (Tab Discarding via Chrome Tab Discarding API).
 *    Descarrega da memória RAM guias pesadas abertas em segundo plano após um período de
 *    inatividade configurável (5 a 120 minutos), preservando a aba visível na barra com
 *    recuperação instantânea ao clicar.
 * 2) SUPORTE A DESCARTE SOB DEMANDA:
 *    Permite a liberação manual imediata de RAM através do método descartarInativasAgora().
 * 3) CICLO PERIÓDICO SEGURO:
 *    Nunca descarta guias ativas (focadas), fixadas (pinned), emitindo áudio (audible)
 *    ou já descarregadas (discarded).
 *
 * DOCUMENTAÇÃO COMPLEMENTAR:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 14 e 16)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Módulo mod-navegador)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovGerenciadorDescarteGuias = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class GerenciadorDescarteGuias {
        #ativo = false;
        #tempoInatividadeMinutos = 20;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=false]
         * @param {number} [opcoes.tempoInatividadeMinutos=20]
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.ativo === 'boolean') this.#ativo = opcoes.ativo;
            if (typeof opcoes.tempoInatividadeMinutos === 'number' && opcoes.tempoInatividadeMinutos > 0) {
                this.#tempoInatividadeMinutos = opcoes.tempoInatividadeMinutos;
            }
        }

        get ativo() { return this.#ativo; }
        set ativo(v) { this.#ativo = Boolean(v); }

        /* NAV-05 / REV-05: Impede descarte de guias internas, da propria extensao (Options/Studio), autoDiscardable=false ou protegidas (exposto para auditoria) */
        podeDescartarAba(t, abasProtegidas = null) {
            if (!t || !t.id || t.active || t.pinned || t.audible || t.discarded) return false;
            if (t.autoDiscardable === false) return false;
            const u = String(t.url || t.pendingUrl || '').trim().toLowerCase();
            if (!u || /^(?:chrome|edge|devtools|chrome-extension|about):/.test(u)) return false;
            if (abasProtegidas && typeof abasProtegidas.has === 'function' && abasProtegidas.has(t.id)) return false;
            return true;
        }

        get tempoInatividadeMinutos() { return this.#tempoInatividadeMinutos; }
        set tempoInatividadeMinutos(v) {
            const num = Number(v);
            if (!isNaN(num) && num > 0) this.#tempoInatividadeMinutos = num;
        }

        /**
         * Descarrega guias inativas em segundo plano na janela especificada
         * @param {number|null} windowId
         * @param {Object} chromeApi
         * @returns {Promise<number>} Quantidade de guias descartadas
         */
        async descartarInativasAgora(windowId = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.discard !== 'function') return 0;

            try {
                const query = windowId ? { windowId } : { lastFocusedWindow: true };
                const abas = await chromeApi.tabs.query(query);
                if (!abas || abas.length === 0) return 0;

                let descartadas = 0;
                for (const t of abas) {
                    if (!this.podeDescartarAba(t)) continue;
                    try {
                        await chromeApi.tabs.discard(t.id);
                        descartadas++;
                    } catch (_) { }
                }
                return descartadas;
            } catch (_) {
                return 0;
            }
        }

        /**
         * Alias para descartarInativasAgora compatível com background
         * @param {number|null} windowId
         * @param {Object} chromeApi
         */
        async descartarGuiasEmSegundoPlano(windowId = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            return await this.descartarInativasAgora(windowId, chromeApi);
        }

        /**
         * Executa o ciclo periódico do economizador de memória
         * @param {Object} [config]
         * @param {Object} [chromeApi]
         */
        async executarCicloDescarte(config = {}, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const ativo = (typeof config.descarteGuiasInativasAtivo === 'boolean') ? config.descarteGuiasInativasAtivo : this.#ativo;
            if (!ativo) return 0;
            if (!chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.discard !== 'function') return 0;

            try {
                const minutos = Number(config.tempoInatividadeDescarteMinutos) || this.#tempoInatividadeMinutos || 20;
                const limiteTempoMs = minutos * 60 * 1000;
                const agora = Date.now();
                const abas = await chromeApi.tabs.query({});
                if (!Array.isArray(abas)) return 0;

                let descartadas = 0;
                for (const t of abas) {
                    if (!this.podeDescartarAba(t, config && config.abasProtegidas)) continue;
                    const ultimoAcesso = t.lastAccessed || 0;
                    if (ultimoAcesso > 0 && (agora - ultimoAcesso) > limiteTempoMs) {
                        try {
                            await chromeApi.tabs.discard(t.id);
                            descartadas++;
                        } catch (_) { }
                    }
                }
                return descartadas;
            } catch (_) {
                return 0;
            }
        }
    }

    Object.freeze(GerenciadorDescarteGuias.prototype);
    return Object.freeze(GerenciadorDescarteGuias);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_descarte";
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
            origem: "src/mod-navegador/navegador-descarte.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
