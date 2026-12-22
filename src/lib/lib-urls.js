/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-urls.js
- Hash: c158ae5a25f190391615c95d527a3db9
- Sign: 2cb16daee108b91063cf7dd11c2c75f8193b41032283875c4ee37d1bb912e15f
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Biblioteca de Roteamento, Máscaras e Correspondência de URLs
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-urls.js
 * - Classe Exportada: JusGovUrls (self.JusGovUrls / window.JusGovUrls)
 * - Métodos Públicos: sanitizarParaMatches(urls), urlCorrespondeAosPadroes(url, padroes), ehDominioPjeOuJusGov(url)
 * - Padrão Arquitetural: UMD (Universal Module Definition) para compatibilidade cruzada
 *   com Service Worker (Background MV3), Content Scripts, Popups/Options e ambiente Node/Jest.
 * - Regras / Seções: Diretrizes 1/4/11/16, Seção 2 (BP-06 / ARQ-01)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Biblioteca pura de sanitização e compatibilização de URLs com a gramática estrita
 *    de Match Patterns da API chrome.scripting (esquema://host/caminho) e checagem
 *    de URLs contra máscaras com curingas para injeção seletiva.
 * 2) COMPATIBILIDADE TURBOFAN (V8):
 *    Utiliza regex pré-validadas e estruturas de Set nativas para deduplicação O(1).
 * 3) PRESERVAÇÃO DOCUMENTAL:
 *    Comentários e passos de reconstrução originais 100% preservados.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovUrls = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class JusGovUrls {
        constructor() {
            /* Padrão POO selado */
        }

        /*
         * FUNCAO / MÉTODO: sanitizarParaMatches
         * OBJETIVO DE RECONSTRUCAO: Converter a lista de URLs digitada pelo usuario na
         * pagina de Opcoes em Match Patterns estritamente validos segundo a gramatica
         * da API C++ chrome.scripting (esquema://host/caminho), descartando entradas
         * vazias e normalizando curingas de subdominio (ex: "*pje*.jus.br" -> "*.jus.br").
         */
        sanitizarParaMatches(urls) {
            /* Passo 2.1: Validar se a entrada e um array nao-vazio */
            if (!Array.isArray(urls) || urls.length === 0) return [];
            const limpos = new Set();

            /* Passo 2.2: Iterar sobre cada mascara, higienizar espacos e validar sintaxe */
            for (let i = 0; i < urls.length; i++) {
                const bruta = urls[i];
                if (!bruta || typeof bruta !== 'string') continue;

                const url = bruta.trim();
                if (url === '') continue;

                if (url === '<all_urls>' || url === '*://*/*') {
                    limpos.add('<all_urls>');
                    continue;
                }

                const regex = /^(\*|https?|file|ftp):\/\/([^\/]+)(\/.*)?$/i;
                const match = url.match(regex);

                if (match) {
                    const protocolo = match[1].toLowerCase();
                    let host = match[2].toLowerCase();
                    const path = match[3] || '/*';

                    /* O Chrome exige que '*' no host seja o unico caractere ou seguido por '.' */
                    if (host.includes('*') && host !== '*') {
                        const ultimoAsterisco = host.lastIndexOf('*');
                        const pontoAposAsterisco = host.indexOf('.', ultimoAsterisco);
                        if (pontoAposAsterisco !== -1) {
                            host = '*' + host.substring(pontoAposAsterisco);
                        } else {
                            host = '*';
                        }
                    }
                    limpos.add(`${protocolo}://${host}${path}`);
                } else if (!url.includes('://')) {
                    /* Se o usuario digitou apenas o dominio (ex: "*.trf1.jus.br"), adiciona esquema e path */
                    let hostLimpo = url.replace(/\/.*$/, '').toLowerCase();
                    if (hostLimpo.includes('*') && hostLimpo !== '*') {
                        const ultimoAsterisco = hostLimpo.lastIndexOf('*');
                        const pontoAposAsterisco = hostLimpo.indexOf('.', ultimoAsterisco);
                        if (pontoAposAsterisco !== -1) {
                            hostLimpo = '*' + hostLimpo.substring(pontoAposAsterisco);
                        } else {
                            hostLimpo = '*';
                        }
                    }
                    limpos.add(`*://${hostLimpo}/*`);
                }
            }

            return Array.from(limpos);
        }

        /*
         * FUNCAO / MÉTODO: urlCorrespondeAosPadroes
         * OBJETIVO DE RECONSTRUCAO: Verificar em JavaScript se a URL de uma aba aberta
         * e compativel com a lista de mascaras configurada antes de realizar injecao
         * retroativa via chrome.scripting.executeScript.
         */
        urlCorrespondeAosPadroes(url, padroes) {
            /* Passo 2.3: Bloquear esquemas internos protegidos do navegador onde a injecao e proibida */
            if (!url || typeof url !== 'string') return false;
            if (/^(?:chrome|edge|about|devtools|view-source|chrome-extension):/i.test(url)) {
                return false;
            }
            if (!Array.isArray(padroes) || padroes.length === 0) return false;

            /* Passo 2.4: Fast-path nativo URLPattern (ENG-00.1 / ROOT-34) + fallback RegExp com subdominio opcional */
            const BaseUrlRef = (typeof globalThis !== 'undefined' && globalThis.JusGovBaseModulo) || null;
            for (let i = 0; i < padroes.length; i++) {
                const padrao = padroes[i];
                if (!padrao) continue;
                if (padrao === '<all_urls>' || padrao === '*://*/*') return true;
                const patLimpo = String(padrao).trim();
                if (typeof URLPattern === 'function' && BaseUrlRef && typeof BaseUrlRef.testarUrlNativo === 'function') {
                    try {
                        if (BaseUrlRef.testarUrlNativo(url, patLimpo)) return true;
                    } catch (_) { }
                }

                try {
                    const regexEscapada = patLimpo.replace(/[.+^${}()|[\]\\]/g, '\\$&');
                    const regexComSubdominioOpcional = regexEscapada
                        .replace(/^\*:\/\//, '[^/:]+://')
                        .replace(/:\/\/\*\\\./g, '://(?:[^/]+\\.)?');
                    const regexStr = regexComSubdominioOpcional.replace(/\*/g, '.*');
                    const regex = new RegExp('^' + regexStr + '$', 'i');
                    if (regex.test(url)) return true;
                } catch (_) {
                    continue;
                }
            }
            return false;
        }

        /*
         * FUNCAO / MÉTODO: ehDominioPjeOuJusGov
         * OBJETIVO DE RECONSTRUCAO: Avalia se uma URL pertence a dominios governamentais,
         * judiciais ou sistemas processuais brasileiros (.jus.br, .gov.br, .leg.br, .mp.br,
         * ou hosts contendo pje, eproc, projudi, seeu, saj).
         */
        ehDominioPjeOuJusGov(url) {
            if (!url || typeof url !== 'string') return false;
            try {
                const parsed = new URL(url);
                const host = parsed.hostname.toLowerCase();
                const rs = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterDominiosJusGov === 'function')
                    ? JusGovCfgDefaults.obterDominiosJusGov()
                    : ((typeof globalThis !== 'undefined' && globalThis.__JUSGOV_REGRAS_SISTEMA_JSON__ && globalThis.__JUSGOV_REGRAS_SISTEMA_JSON__.dominiosJusGov)
                        ? globalThis.__JUSGOV_REGRAS_SISTEMA_JSON__.dominiosJusGov
                        : null);
                if (!rs) return false;
                const sufixos = Array.isArray(rs.sufixosHost) ? rs.sufixosHost : [];
                const exatos = Array.isArray(rs.hostsExatos) ? rs.hostsExatos : [];
                const subs = Array.isArray(rs.substringsHost) ? rs.substringsHost : [];
                return (
                    sufixos.some((s) => s && host.endsWith(String(s).toLowerCase())) ||
                    exatos.some((e) => e && host === String(e).toLowerCase()) ||
                    subs.some((sub) => sub && host.includes(String(sub).toLowerCase()))
                );
            } catch (_) {
                return false;
            }
        }
    }

    Object.freeze(JusGovUrls.prototype);
    return Object.freeze(JusGovUrls);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_urls";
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
            origem: "src/lib/lib-urls.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
