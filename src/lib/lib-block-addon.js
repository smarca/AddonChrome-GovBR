/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-block-addon.js
- Hash: f8c97bb5fdbda7f3f752af7dcccab93f
- Sign: c6d670e0a703cfdd8086cb4001ef2705f6a10b976faa29d653278c29b6321885
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Biblioteca de Casulo, Proteção de Acesso Externo e Roteador Seguro
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-block-addon.js
 * - Classe Exportada: JusGovBlockAddon (self.JusGovBlockAddon / window.JusGovBlockAddon)
 * - Métodos Públicos:
 *     rotearUrlNavegacao(url, prefixoExtensao),
 *     obterAbaPorParametro(urlOuSearch),
 *     validarContexto(windowObj),
 *     aplicarCasulo(windowObj)
 * - Padrão Arquitetural: UMD (Universal Module Definition) para compatibilidade cruzada
 *   com Service Worker (Background MV3), Options, Popup e suíte de testes.
 * - Regras / Seções: Diretrizes 1/4/11/16, Seção 6.106 (SEC-01 / ARQ-04), Diretriz Root 5.19
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Casulo de proteção do addon contra acessos indevidos externos e roteador inteligente de navegação:
 *    - Roteamento inteligente na raiz da extensão:
 *      * chrome-extension://<id>/ ou chrome-extension://<id> -> Redireciona para src/cfg/options.html
 *      * chrome-extension://<id>/?config -> Abre a aba de Configurações
 *      * chrome-extension://<id>/?ajuda -> Abre a aba Central de Ajuda
 *      * chrome-extension://<id>/?lab -> Abre a aba do Laboratório de Testes
 *    - Bloqueio de acesso direto digitado na barra de navegação para scripts (.js), estilos (.css)
 *      ou manifestos (.json), redirecionando compulsoriamente para src/cfg/options.html.
 *    - Detecção e seleção de abas automática na inicialização da página de opções.
 * 2) PERFORMANCE E SOBRECARGA ZERO:
 *    Funções estáticas puras, imutáveis (Object.freeze), sem alocações dinâmicas repetitivas
 *    e sem listeners desnecessários, preservando latência zero no navegador.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovBlockAddon = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class JusGovBlockAddon {
        constructor() {
            /* Padrão POO selado */
        }

        /**
         * Roteia uma URL direcionada à extensão, bloqueando acesso direto a arquivos de scripts
         * ou direcionando parâmetros do casulo (?config, ?ajuda, ?lab) para options.html.
         * @param {string} url - URL completa da navegação
         * @param {string} [prefixoExtensao=""] - Prefixo 'chrome-extension://<id>/'
         * @returns {string|null} URL de destino autorizada ou null se a URL já estiver correta
         */
        static rotearUrlNavegacao(url, prefixoExtensao = '') {
            if (!url || typeof url !== 'string') return null;

            /* Identifica o prefixo caso não tenha sido explicitamente fornecido */
            let prefixo = prefixoExtensao;
            if (!prefixo) {
                const matchPrefixo = url.match(/^(chrome-extension:\/\/[a-z0-9_-]+)\/?/i);
                if (matchPrefixo) {
                    prefixo = matchPrefixo[1] + '/';
                }
            }
            if (!prefixo || !url.startsWith(prefixo.replace(/\/$/, ''))) return null;

            /* Normalização do caminho relativo à extensão */
            let caminhoRelativo = url.slice(prefixo.length);
            if (caminhoRelativo.startsWith('/')) caminhoRelativo = caminhoRelativo.slice(1);

            const optionsUrl = prefixo + 'src/cfg/options.html';

            /* Caso 1: Acesso direto à raiz da extensão (chrome-extension://<id> ou chrome-extension://<id>/) */
            if (!caminhoRelativo || caminhoRelativo === '' || caminhoRelativo === '/' || caminhoRelativo.startsWith('?')) {
                const aba = JusGovBlockAddon.obterAbaPorParametro(caminhoRelativo);
                if (aba && aba !== 'abaConfiguracoes') {
                    const hashAba = (aba === 'abaAjuda') ? '#ajuda' : ((aba === 'abaLaboratorio') ? '#laboratorio' : ((aba === 'abaBeta') ? '#beta' : ((aba === 'abaKernel') ? '#kernel' : '#configuracoes')));
                    return optionsUrl + hashAba;
                }
                return optionsUrl;
            }

            /* Caso 2: Bloqueio de acesso direto a arquivos de scripts, estilos ou dados digitados na URL */
            const padraoArquivoProtegido = /\.(?:js|css|json)(?:[?#].*)?$/i;
            if (padraoArquivoProtegido.test(caminhoRelativo)) {
                return optionsUrl;
            }

            /* Caso 3: Acesso ao options com parâmetros de consulta */
            if (caminhoRelativo.startsWith('src/cfg/options.html?')) {
                const query = caminhoRelativo.slice('src/cfg/options.html'.length);
                const aba = JusGovBlockAddon.obterAbaPorParametro(query);
                if (aba) {
                    const hashAba = (aba === 'abaAjuda') ? '#ajuda' : ((aba === 'abaLaboratorio') ? '#laboratorio' : ((aba === 'abaBeta') ? '#beta' : ((aba === 'abaKernel') ? '#kernel' : '#configuracoes')));
                    const destinoComHash = optionsUrl + hashAba;
                    if (destinoComHash !== url) {
                        return destinoComHash;
                    }
                }
            }

            return null;
        }

        /**
         * Identifica a aba correspondente do options.html a partir de parâmetros de consulta ou hash.
         * @param {string} urlOuSearch - String de busca (?config) ou hash (#ajuda)
         * @returns {string} ID da aba: 'abaConfiguracoes', 'abaAjuda' ou 'abaLaboratorio'
         */
        static obterAbaPorParametro(urlOuSearch) {
            if (!urlOuSearch || typeof urlOuSearch !== 'string') {
                return 'abaConfiguracoes';
            }
            const s = urlOuSearch.toLowerCase();

            if (s.includes('ajuda') || s.includes('help')) {
                return 'abaAjuda';
            }
            if (s.includes('lab') || s.includes('test') || s.includes('sandbox')) {
                return 'abaLaboratorio';
            }
            if (s.includes('beta')) {
                return 'abaBeta';
            }
            if (s.includes('kernel') || s.includes('nucleo') || s.includes('núcleo')) {
                return 'abaKernel';
            }
            if (s.includes('config') || s.includes('opcao') || s.includes('options') || s.includes('preferencia')) {
                return 'abaConfiguracoes';
            }

            return 'abaConfiguracoes';
        }

        /**
         * Valida se o contexto de execução atual é uma página legítima do addon.
         * @param {Window|Object} [windowObj]
         * @returns {boolean} True se autorizado
         */
        static validarContexto(windowObj = (typeof window !== 'undefined' ? window : null)) {
            if (!windowObj || !windowObj.location) return false;
            return windowObj.location.protocol === 'chrome-extension:';
        }

        /**
         * Aplica a proteção em tempo de execução dentro de páginas do addon.
         * @param {Window|Object} [windowObj]
         * @returns {string|null} Aba ativada ou null
         */
        static aplicarCasulo(windowObj = (typeof window !== 'undefined' ? window : null)) {
            if (!windowObj || !windowObj.location) return null;
            if (windowObj.location.protocol !== 'chrome-extension:') return null;

            const searchOuHash = (windowObj.location.search || '') + (windowObj.location.hash || '');
            return JusGovBlockAddon.obterAbaPorParametro(searchOuHash);
        }
    }

    Object.freeze(JusGovBlockAddon.prototype);
    return Object.freeze(JusGovBlockAddon);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_block_addon";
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
            origem: "src/lib/lib-block-addon.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
