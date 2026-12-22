/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-urls-normalizacao.js
- Hash: 7892967eb3bccc920bec97071369c4db
- Sign: 179da90ab83decf2769f678716b51d1c3d38b3f911d62d12db717f0f12dc8136
- ============================================================================ */

/*
 * MÓDULO: Navegador - Normalização de URLs e Desempate Anti-Duplicação
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-urls-normalizacao.js
 * - Classe Exportada: NavegadorUrlsNormalizacao (self.JusGovNavegadorUrlsNormalizacao) extends BaseModulo
 * - Métodos Públicos: normalizarUrl, normalizarUrlParaComparacao, selecionarEleitaPorDesempate, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovNavegadorUrlsNormalizacao = fabrica(raiz);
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

    class NavegadorUrlsNormalizacao extends Base {
        constructor() {
            super('NavegadorUrlsNormalizacao');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(NavegadorUrlsNormalizacao.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(NavegadorUrlsNormalizacao.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        /**
         * Normaliza URLs para comparação descartando fragmentos de hash e parâmetros irrelevantes
         * @param {string} urlStr
         * @returns {string}
         */
        normalizarUrl(urlStr) {
            if (!urlStr || typeof urlStr !== 'string') return '';
            try {
                const u = new URL(urlStr);
                return (u.origin + u.pathname).toLowerCase().replace(/\/+$/, '');
            } catch (_) {
                return urlStr.split('#')[0].split('?')[0].toLowerCase().trim().replace(/\/+$/, '');
            }
        }

        /**
         * FUNÇÃO: normalizarUrlParaComparacao
         * OBJETIVO DE RECONSTRUÇÃO: Sanitizar URLs removendo barras finais, ordenando parâmetros
         * de busca e eliminando tokens efêmeros de rastreamento (tracking como utm_* e fbclid)
         * a fim de comparar com precisão cirúrgica URLs originais e atuais de abas judiciais.
         * @param {string} urlStr
         * @returns {string}
         */
        normalizarUrlParaComparacao(urlStr) {
            if (!urlStr || typeof urlStr !== 'string') return '';
            try {
                const u = new URL(urlStr);
                let caminho = u.pathname;
                if (caminho.length > 1 && caminho.endsWith('/')) {
                    caminho = caminho.slice(0, -1);
                }
                /* Remove parâmetros efêmeros de rastreamento que geram falsos negativos em tribunais */
                const rs = (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterRegrasSistema === 'function')
                    ? JusGovCfgDefaults.obterRegrasSistema()
                    : (typeof self !== 'undefined' ? self.__JUSGOV_REGRAS_SISTEMA_JSON__ : null);
                const paramsParaRemover = (rs && rs.antiDuplicacao && Array.isArray(rs.antiDuplicacao.paramsRemover))
                    ? rs.antiDuplicacao.paramsRemover
                    : ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', '_cid', 'ts', 'ca'];
                const params = new URLSearchParams(u.search);
                paramsParaRemover.forEach(p => params.delete(p));
                const removerLower = new Set(['ca']);
                const ehPjeProcesso = caminho.toLowerCase().includes('/pje/') || caminho.toLowerCase().includes('listautosdigitais.seam');
                if (ehPjeProcesso) removerLower.add('idtaskinstance');
                Array.from(params.keys()).forEach((k) => {
                    if (removerLower.has(String(k).toLowerCase())) params.delete(k);
                });
                params.sort();
                const buscaLimpa = params.toString() ? ('?' + params.toString()) : '';
                return (u.origin + caminho + buscaLimpa).toLowerCase();
            } catch (_) {
                return urlStr.trim().toLowerCase();
            }
        }

        /**
         * FEAT-74: Desempate estrito em duplicidade ->
         * 1) guia protegida (active/pinned); 2) mais recentemente navegada (ultimoAcessoNavegacao);
         * 3) mais recentemente acessada (tab.lastAccessed / ultimoAcessoFoco).
         * @param {Array<Object>} candidatas
         * @returns {Object|null}
         */
        selecionarEleitaPorDesempate(candidatas) {
            if (!Array.isArray(candidatas) || candidatas.length === 0) return null;
            const protegidas = candidatas.filter(t => t.active || t.pinned);
            const basePool = protegidas.length > 0 ? protegidas : candidatas;
            let melhor = basePool[0];
            for (let idx = 1; idx < basePool.length; idx++) {
                const atual = basePool[idx];
                if (atual.active && !melhor.active) { melhor = atual; continue; }
                if (melhor.active && !atual.active) continue;
                const regA = this._p_mapaAbasUrls.get(atual.id);
                const regM = this._p_mapaAbasUrls.get(melhor.id);
                const navA = Number((regA && regA.ultimoAcessoNavegacao) ?? atual.ultimoAcessoNavegacao) || 0;
                const navM = Number((regM && regM.ultimoAcessoNavegacao) ?? melhor.ultimoAcessoNavegacao) || 0;
                if (navA !== navM) {
                    if (navA > navM) melhor = atual;
                    continue;
                }
                const accA = Number(atual.lastAccessed) || (regA && Number(regA.ultimoAcessoFoco)) || 0;
                const accM = Number(melhor.lastAccessed) || (regM && Number(regM.ultimoAcessoFoco)) || 0;
                if (accA > accM) {
                    melhor = atual;
                }
            }
            return melhor;
        }
    }

    Object.freeze(NavegadorUrlsNormalizacao.prototype);
    return Object.freeze(NavegadorUrlsNormalizacao);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_urls_normalizacao";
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
            origem: "src/mod-navegador/navegador-urls-normalizacao.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
