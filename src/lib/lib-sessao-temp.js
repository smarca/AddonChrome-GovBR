/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Estado Temporário Centralizado de Sessão)
- Origem: src/lib/lib-sessao-temp.js
- Hash: 180f82c3a7e2c36244f52535c34c52ae
- Sign: a5c1f25cd95ed39cb2fbb6b1866d93fa69fbcf347c5ddcaf9988822524f650a5
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-sessao-temp.js
 * - Exportado: self.JusGovSessaoTemporaria (CHAVE_RAIZ_SESSAO_TEMP, CHAVES_TEMPORARIAS_SESSION,
 *   CHAVES_TEMPORARIAS_LOCAL, criarEstadoVazio, obterTudo, obterSecao, definirChave, atualizarSecao,
 *   limparSecao, limparTudoSessao)
 * - Responsabilidade: Repositório único e centralizado para todos os dados temporários válidos
 *   apenas durante a sessão atual do navegador (ex.: grupos do Popup usados na prática, alvo
 *   temporário do Painel Lateral, flags efêmeras de UI/runtime), resetados automaticamente ao
 *   iniciar o navegador (`onStartup`), no auto-reset em modo desenvolvimento/beta e no botão
 *   lixeira de limpeza total de fábrica (`limparTodasConfiguracoesFabrica`).
 * - Referências: ROOT-00 (Prioridade -99 CWS MV3), ADR-074, ARQ-106.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovSessaoTemporaria = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CHAVE_RAIZ_SESSAO_TEMP = 'jusgovSessaoTemporaria';

    /* Chaves efêmeras em chrome.storage.session que devem ser zeradas em qualquer reset de sessão */
    const CHAVES_TEMPORARIAS_SESSION = Object.freeze([
        CHAVE_RAIZ_SESSAO_TEMP,
        'jusgovSessoesAutomateAtivas',
        'jusgovMapaGenealogiaGuias',
        'jusgovAutomateTarefasGlobais',
        'jusgovAutomateMonitorGlobaisSnapshot',
        'jusgovAutomateWatchdog',
        'mapaAbasUrlsSession',
        'jusgovHistoricoAbasAtivas',
        'jusgovSwBootToken',
        'jusgovSwMotivoBoot'
    ]);

    /* Chaves efêmeras legadas ou espelhadas em chrome.storage.local que também pertencem apenas à sessão */
    const CHAVES_TEMPORARIAS_LOCAL = Object.freeze([
        'jusgovSidePanelDebugAlvo',
        'jusgovSidePanelUltimoAlvo',
        'jusgovAutomateMonitorSessao'
    ]);

    function obterApiChrome(chromeApi) {
        return chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
    }

    function obterAreaSessao(chromeApi) {
        const api = obterApiChrome(chromeApi);
        if (!api || !api.storage) return null;
        return api.storage.session || api.storage.local || null;
    }

    function criarEstadoVazio(motivo = 'init') {
        return {
            versao: 1,
            iniciadaEm: Date.now(),
            motivoReset: String(motivo || 'init'),
            gruposPopup: {},
            sidePanel: {},
            uiTemporaria: {},
            flags: {}
        };
    }

    function normalizarEstado(bruto) {
        const base = criarEstadoVazio('hidratado');
        if (!bruto || typeof bruto !== 'object') return base;
        return {
            versao: 1,
            iniciadaEm: Number(bruto.iniciadaEm) || base.iniciadaEm,
            motivoReset: String(bruto.motivoReset || 'hidratado'),
            gruposPopup: (bruto.gruposPopup && typeof bruto.gruposPopup === 'object') ? { ...bruto.gruposPopup } : {},
            sidePanel: (bruto.sidePanel && typeof bruto.sidePanel === 'object') ? { ...bruto.sidePanel } : {},
            uiTemporaria: (bruto.uiTemporaria && typeof bruto.uiTemporaria === 'object') ? { ...bruto.uiTemporaria } : {},
            flags: (bruto.flags && typeof bruto.flags === 'object') ? { ...bruto.flags } : {}
        };
    }

    async function obterTudo(chromeApi = null) {
        const area = obterAreaSessao(chromeApi);
        if (!area || typeof area.get !== 'function') return criarEstadoVazio('memoria');
        try {
            const res = await area.get([CHAVE_RAIZ_SESSAO_TEMP]);
            return normalizarEstado(res && res[CHAVE_RAIZ_SESSAO_TEMP]);
        } catch (_) {
            return criarEstadoVazio('erro_leitura');
        }
    }

    async function salvarTudo(estado, chromeApi = null) {
        const area = obterAreaSessao(chromeApi);
        if (!area || typeof area.set !== 'function') return false;
        try {
            const norm = normalizarEstado(estado);
            await area.set({ [CHAVE_RAIZ_SESSAO_TEMP]: norm });
            return true;
        } catch (_) {
            return false;
        }
    }

    async function obterSecao(secao, padrao = {}, chromeApi = null) {
        const nomeSec = String(secao || '').trim();
        if (!nomeSec) return padrao;
        const tudo = await obterTudo(chromeApi);
        const val = tudo[nomeSec];
        return (val && typeof val === 'object') ? val : padrao;
    }

    async function definirChave(secao, chave, valor, chromeApi = null) {
        const nomeSec = String(secao || '').trim();
        const nomeCh = String(chave || '').trim();
        if (!nomeSec || !nomeCh) return false;
        const tudo = await obterTudo(chromeApi);
        if (!tudo[nomeSec] || typeof tudo[nomeSec] !== 'object') tudo[nomeSec] = {};
        if (valor === undefined) delete tudo[nomeSec][nomeCh];
        else tudo[nomeSec][nomeCh] = valor;
        return salvarTudo(tudo, chromeApi);
    }

    async function atualizarSecao(secao, patch = {}, chromeApi = null) {
        const nomeSec = String(secao || '').trim();
        if (!nomeSec || !patch || typeof patch !== 'object') return false;
        const tudo = await obterTudo(chromeApi);
        tudo[nomeSec] = Object.assign({}, (tudo[nomeSec] && typeof tudo[nomeSec] === 'object') ? tudo[nomeSec] : {}, patch);
        return salvarTudo(tudo, chromeApi);
    }

    async function limparSecao(secao, chromeApi = null) {
        const nomeSec = String(secao || '').trim();
        if (!nomeSec) return false;
        const tudo = await obterTudo(chromeApi);
        tudo[nomeSec] = {};
        return salvarTudo(tudo, chromeApi);
    }

    /**
     * Limpeza centralizada e rápida de TODOS os dados temporários de sessão (Startup / Beta Reload / Lixeira).
     * @param {string} [motivo='reset']
     * @param {Object} [chromeApi]
     * @param {Object} [opcoes]
     * @param {boolean} [opcoes.limparCacheConfig=false] Se true, limpa também `cacheConfigJusGov` e toda `storage.session`.
     */
    async function limparTudoSessao(motivo = 'reset', chromeApi = null, opcoes = {}) {
        const api = obterApiChrome(chromeApi);
        const limparCacheCfg = Boolean(opcoes && opcoes.limparCacheConfig);
        const novoEstado = criarEstadoVazio(motivo);
        if (!api || !api.storage) return { ok: false, motivo, estado: novoEstado };

        try {
            if (api.storage.session) {
                if (limparCacheCfg && typeof api.storage.session.clear === 'function') {
                    await api.storage.session.clear().catch(() => { });
                } else if (typeof api.storage.session.remove === 'function') {
                    await api.storage.session.remove(Array.from(CHAVES_TEMPORARIAS_SESSION)).catch(() => { });
                }
                if (typeof api.storage.session.set === 'function') {
                    await api.storage.session.set({ [CHAVE_RAIZ_SESSAO_TEMP]: novoEstado }).catch(() => { });
                }
            }
            if (api.storage.local && typeof api.storage.local.remove === 'function') {
                await api.storage.local.remove(Array.from(CHAVES_TEMPORARIAS_LOCAL)).catch(() => { });
            }
            return { ok: true, motivo, estado: novoEstado };
        } catch (err) {
            return { ok: false, motivo, erro: String((err && err.message) || err), estado: novoEstado };
        }
    }

    return Object.freeze({
        CHAVE_RAIZ_SESSAO_TEMP,
        CHAVES_TEMPORARIAS_SESSION,
        CHAVES_TEMPORARIAS_LOCAL,
        criarEstadoVazio,
        obterTudo,
        salvarTudo,
        obterSecao,
        definirChave,
        atualizarSecao,
        limparSecao,
        limparTudoSessao
    });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_sessao_temp";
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
            origem: "src/lib/lib-sessao-temp.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
