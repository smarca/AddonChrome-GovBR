/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-janela-unica.js
- Hash: 3199c326d16d1aa0560d61cfe3162642
- Sign: 1ee46950b5ca2f0535087d16de15e56a3c8c959513bbcf905244677106815580
- ============================================================================ */

/*
 * MÓDULO: Grupo 4 - NAVEGADOR: Gerenciamento de Guias e Janelas
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-janela-unica.js
 * - Classe Exportada: GerenciadorJanelaUnica (self.JusGovGerenciadorJanelaUnica)
 * - Métodos Públicos: ehJanelaDeAutenticacao(janela, urlStr, tituloStr), processarNovaJanela(novaJanela, chromeApi), get/set bloquearNovasJanelas, get/set preservarJanelasAutenticacao
 * - APIs Chrome Usadas: chrome.windows.getAll, chrome.windows.remove, chrome.windows.update, chrome.tabs.query, chrome.tabs.move, chrome.tabs.update
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.47, Seção 6.64 (blindagem POO)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Implementa a funcionalidade de "Janela Única" (Single Window): bloqueia a abertura de
 *    novas janelas avulsas e popups no navegador, forçando sua conversão automática em novas
 *    guias na mesma janela principal ativa.
 * 2) PRESERVAÇÃO DE CERTIFICADOS DIGITAIS E AUTENTICAÇÃO:
 *    Identifica e preserva janelas essenciais de autenticação governamental e certificados
 *    digitais (Gov.br, ICP-Brasil, PJEOffice, SSO, Shodô), permitindo que abram em janelas
 *    modais próprias sem serem forçadas em guias comuns.
 * 3) PASSOS DE RECONSTRUÇÃO DO ZERO (PSEUDOCÓDIGO INTERCALADO):
 *    Passo 1.1: Guarda de ativação e identificação de tipo de janela (windowTypes: normal).
 *    Passo 1.2: Checagem de exceção de autenticação (ehJanelaDeAutenticacao).
 *    Passo 1.3: Migração de abas da nova janela para a janela principal e fechamento da janela avulsa.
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
        raiz.JusGovGerenciadorJanelaUnica = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class GerenciadorJanelaUnica {
        #bloquearNovasJanelas = true;
        #preservarJanelasAutenticacao = true;
        #cacheRegexAuthSrc = '';
        #cacheRegexAuth = null;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.bloquearNovasJanelas=true]
         * @param {boolean} [opcoes.preservarJanelasAutenticacao=true]
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.bloquearNovasJanelas === 'boolean') {
                this.#bloquearNovasJanelas = opcoes.bloquearNovasJanelas;
            }
            if (typeof opcoes.preservarJanelasAutenticacao === 'boolean') {
                this.#preservarJanelasAutenticacao = opcoes.preservarJanelasAutenticacao;
            }
        }

        get bloquearNovasJanelas() { return this.#bloquearNovasJanelas; }
        set bloquearNovasJanelas(v) { this.#bloquearNovasJanelas = Boolean(v); }

        get preservarJanelasAutenticacao() { return this.#preservarJanelasAutenticacao; }
        set preservarJanelasAutenticacao(v) { this.#preservarJanelasAutenticacao = Boolean(v); }

        /**
         * Identifica se uma janela recém-criada corresponde a autenticação/certificado que não deve ser convertida
         * @param {Object} janela
         * @param {string} [urlStr='']
         * @param {string} [tituloStr='']
         * @returns {boolean}
         */
        ehJanelaDeAutenticacao(janela, urlStr = '', tituloStr = '') {
            if (!this.#preservarJanelasAutenticacao) return false;
            let alvoUrl = urlStr;
            let alvoJanela = janela;
            if (typeof janela === 'string') {
                alvoUrl = janela;
                alvoJanela = { type: 'normal' };
            }
            if (!alvoJanela) return false;

            const rs = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterRegrasSistema === 'function')
                ? JusGovCfgDefaults.obterRegrasSistema()
                : (typeof self !== 'undefined' ? self.__JUSGOV_REGRAS_SISTEMA_JSON__ : null);
            const exc = (rs && rs.excecoesAutenticacao) ? rs.excecoesAutenticacao : null;

            /* Janelas popup ou painéis do sistema com dimensões típicas de login */
            if (alvoJanela.type === 'popup' || alvoJanela.type === 'panel') {
                const w = alvoJanela.width || 0;
                const h = alvoJanela.height || 0;
                const maxW = (exc && typeof exc.larguraMaxPopup === 'number') ? exc.larguraMaxPopup : 820;
                const maxH = (exc && typeof exc.alturaMaxPopup === 'number') ? exc.alturaMaxPopup : 750;
                if (w > 0 && w <= maxW && h > 0 && h <= maxH) {
                    return true;
                }
            }

            const urlLower = String(alvoUrl || '').toLowerCase();
            const titLower = String(tituloStr || '').toLowerCase();
            /* NAV-02: Preserva popups/janelas acopladas da propria extensao (ex.: Painel Lateral/Studio) e DevTools */
            if (urlLower.startsWith('chrome-extension://') || urlLower.startsWith('devtools://')) {
                return true;
            }

            /* Endpoints estritos e ferramentas de autenticação/certificados digitais */
            const dominiosAuth = (exc && Array.isArray(exc.dominiosAuth) && exc.dominiosAuth.length > 0)
                ? exc.dominiosAuth
                : ['sso.acesso.gov.br', 'acesso.gov.br', 'icp-brasil.org.br', 'portal.icp-brasil.org.br', 'pjeoffice', 'shodo', 'shodô', 'assinador'];
            if (dominiosAuth.some(d => urlLower.includes(d))) return true;

            /* Padrões de protocolo/caminho com fronteira estrita de delimitadores (cacheado para evitar recompilacao por evento) */
            const rxSrc = (exc && typeof exc.regexFronteiraAuth === 'string' && exc.regexFronteiraAuth) ? exc.regexFronteiraAuth : '';
            if (rxSrc && rxSrc !== this.#cacheRegexAuthSrc) {
                try {
                    this.#cacheRegexAuth = new RegExp(rxSrc, 'i');
                    this.#cacheRegexAuthSrc = rxSrc;
                } catch (_) {
                    this.#cacheRegexAuth = null;
                    this.#cacheRegexAuthSrc = '';
                }
            }
            const regexFronteiraAuth = this.#cacheRegexAuth || /(?:^|[./?&=_\s-])(?:sso|oauth|openid|saml|login|auth|autenticacao|certificado|token|validar)(?:[./?&=_\s-]|$)/i;
            if (regexFronteiraAuth.test(urlLower) || regexFronteiraAuth.test(titLower)) {
                return true;
            }

            return false;
        }

        /**
         * Processa o evento chrome.windows.onCreated para converter a nova janela em abas na janela principal
         * @param {Object} novaJanela
         * @param {Object} chromeApi - Objeto chrome com APIs windows e tabs
         * @returns {Promise<boolean>} True se a janela foi convertida
         */
        async processarNovaJanela(novaJanela, chromeApi = (typeof chrome !== 'undefined' ? chrome : null), config = {}, aoMoverCallback = null) {
            /* Passo 1.1: Guarda de ativação e validação de APIs */
            if (!this.#bloquearNovasJanelas || !novaJanela || !chromeApi || !chromeApi.windows || !chromeApi.tabs) {
                return false;
            }

            if (novaJanela.type !== 'normal' && novaJanela.type !== 'popup') {
                return false;
            }

            try {
                /* Passo 1.2: Localiza todas as janelas normais abertas */
                /* NAV-02: Isola estritamente perfil normal vs incognito (Chrome proibe tabs.move entre perfis distintos) */
                const ehIncognito = Boolean(novaJanela.incognito);
                const todas = (await chromeApi.windows.getAll({ windowTypes: ['normal'] }))
                    .filter((w) => w && w.id !== novaJanela.id && Boolean(w.incognito) === ehIncognito);
                const janelaPrincipal = todas.find((w) => w.focused) || todas[0];

                if (!janelaPrincipal) {
                    /* É a única janela aberta; permite abertura normal */
                    return false;
                }

                /* Passo 1.3: Checagem prévia de abas dentro da nova janela */
                const abasNovaJanela = await chromeApi.tabs.query({ windowId: novaJanela.id });
                if (!abasNovaJanela || abasNovaJanela.length === 0) {
                    return false;
                }

                const primeiraAba = abasNovaJanela[0];
                const urlAba = primeiraAba.url || primeiraAba.pendingUrl || '';
                const tituloAba = primeiraAba.title || '';

                if (this.ehJanelaDeAutenticacao(novaJanela, urlAba, tituloAba)) {
                    /* Preserva a janela de autenticação/certificado */
                    return false;
                }

                const abasPrincipal = await chromeApi.tabs.query({ windowId: janelaPrincipal.id, active: true }).catch(() => []);
                const abaAtivaOrigemId = (Array.isArray(abasPrincipal) && abasPrincipal[0] && typeof abasPrincipal[0].id === 'number')
                    ? abasPrincipal[0].id
                    : undefined;

                const emPrimeiroPlano = (config.abaEmPrimeiroPlano !== undefined)
                    ? Boolean(config.abaEmPrimeiroPlano)
                    : (config.abaEmSegundoPlano !== undefined ? (config.abaEmSegundoPlano === false) : true);
                /* Passo 1.4: Move as abas para a janela principal e notifica ordenação/hierarquia */
                for (const aba of abasNovaJanela) {
                    await chromeApi.tabs.move(aba.id, { windowId: janelaPrincipal.id, index: -1 });
                    if (emPrimeiroPlano) {
                        await chromeApi.tabs.update(aba.id, { active: true });
                    }
                    if (typeof aoMoverCallback === 'function') {
                        await aoMoverCallback({ ...aba, windowId: janelaPrincipal.id }, abaAtivaOrigemId);
                    }
                }

                /* Fecha a janela avulsa esvaziada */
                await chromeApi.windows.remove(novaJanela.id).catch(() => { });
                await chromeApi.windows.update(janelaPrincipal.id, { focused: true }).catch(() => { });
                return true;
            } catch (_) {
                return false;
            }
        }
    }

    Object.freeze(GerenciadorJanelaUnica.prototype);
    return Object.freeze(GerenciadorJanelaUnica);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_janela_unica";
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
            origem: "src/mod-navegador/navegador-janela-unica.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
