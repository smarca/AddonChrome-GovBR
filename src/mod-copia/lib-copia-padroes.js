/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/lib-copia-padroes.js
- Hash: 4b17cc9d6ea055906b70dbae8748abc7
- Sign: d6fbfc04dd7407d13a2772b57b86b0d6f2ab5eddafadd698c4b1527ab4ddad45
- ============================================================================ */

/*
 * CLASSE: PadroesReconhecidosCopia
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/lib-copia-padroes.js
 * - Classe Exportada: PadroesReconhecidosCopia (window.JusGovPadroesCopia)
 * - Métodos Públicos: aplicarLimpezaNumericaComTravaAlfabetica(texto, modoShiftCnj), verificarSeTextoEhBlocoOuPalavraUnica(texto), ehTextoBlocoMultiSegmento(texto), identificarGrupoPadraoNoTexto(texto), obterCatalogoPadroesCopia()
 * - Dependências Injetadas: window.JusGovConstantes (EXPRESSOES_REGULARES, CATALOGO_PADROES_JURIDICOS, REGEX_AUDITORIA)
 * - Regras / Seções: ENG-02 (lib-<módulo>-*), Regra de Ouro da Formatação, Seção 6.26 (Trava Alfabética Shift), ARQ-09 / FEAT-73
 *
 * FINALIDADE:
 * Biblioteca interna exclusiva do módulo de Cópia responsável pelo catálogo de padrões
 * reconhecidos automaticamente no pipeline de cópia/seleção (CNJ, CPF, CNPJ alfanumérico,
 * datas/horários, benefícios INSS, IDs curtos, sequências espaçadas e trava alfabética).
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovPadroesCopia) {
        return;
    }

    class PadroesReconhecidosCopia {
        constructor(constantesExt = null) {
            this.constantes = constantesExt ||
                (typeof window !== 'undefined' && window.JusGovConstantes ? window.JusGovConstantes : {});
        }

        #obterConstantes() {
            if (this.constantes && this.constantes.EXPRESSOES_REGULARES) {
                return this.constantes;
            }
            return (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
        }

        obterCatalogoPadroesCopia() {
            const cExt = this.#obterConstantes();
            return Array.isArray(cExt.CATALOGO_PADROES_JURIDICOS) ? cExt.CATALOGO_PADROES_JURIDICOS : [];
        }

        ehTextoBlocoMultiSegmento(texto) {
            if (!texto) return false;
            const t = String(texto).trim();
            if (!t || t.length > 128 || /\s/.test(t)) return false;
            return /[\p{L}\p{N}]+[^\p{L}\p{N}\s]+[\p{L}\p{N}]+/u.test(t);
        }

        /**
         * Regra de Limpeza Numérica Estrita para Shift + Botão Esquerdo/Cópia:
         * Extrai dígitos de documentos/datas/CNJ (com zero-pad conforme modoShiftCnj) mantendo
         * Trava Alfabética (retorna null se restarem letras fora de CNPJ alfanumérico ou prefixo INSS).
         */
        aplicarLimpezaNumericaComTravaAlfabetica(textoBruto, modoShiftCnj = 'padrao') {
            if (typeof textoBruto !== 'string') return null;
            const textoTrim = textoBruto.trim();
            if (!textoTrim) return null;

            const cExt = this.#obterConstantes();
            const regexAud = cExt.REGEX_AUDITORIA || {};
            const rx = cExt.EXPRESSOES_REGULARES || {};

            if (regexAud.CNPJ_ISOLADO && regexAud.CNPJ_ISOLADO.test(textoTrim)) {
                const cnpjLimpo = textoTrim.toUpperCase().replace(/[^0-9A-Z]/g, '');
                return cnpjLimpo.length > 0 ? cnpjLimpo : null;
            }

            const matchInssComEsp = textoTrim.match(/^(\d{2})\/(\d{10}|\d{1,3}\.\d{3}\.\d{3}-\d)$/i);
            if (matchInssComEsp) {
                const nbLimpo = matchInssComEsp[2].replace(/\D+/g, '');
                return nbLimpo.length > 0 ? nbLimpo : null;
            }

            const semPontuacaoESimbolos = textoTrim.replace(/[\s\u00A0\p{P}\p{S}]+/gu, '');
            if (!semPontuacaoESimbolos) return null;

            if (/[\p{L}]/u.test(semPontuacaoESimbolos)) {
                return null;
            }

            if (!/^\d+$/.test(semPontuacaoESimbolos)) {
                return null;
            }

            let digitosPuros = semPontuacaoESimbolos;
            if (rx.ESTRUTURA_CNJ_COMPLETA_OU_PARCIAL) {
                const matchCnj = textoTrim.match(rx.ESTRUTURA_CNJ_COMPLETA_OU_PARCIAL);
                if (matchCnj && matchCnj[0] === textoTrim && modoShiftCnj !== 'semZeros') {
                    const seqPreenchida = matchCnj[1].padStart(7, '0');
                    digitosPuros = seqPreenchida + digitosPuros.substring(matchCnj[1].length);
                }
            }

            return digitosPuros;
        }

        identificarGrupoPadraoNoTexto(textoAlvo) {
            if (!textoAlvo || typeof textoAlvo !== 'string') return null;
            const textoTrim = textoAlvo.trim();
            if (!textoTrim) return null;

            const catalogo = this.obterCatalogoPadroesCopia();
            for (let i = 0; i < catalogo.length; i++) {
                const entry = catalogo[i];
                if (!entry || !entry.regexes) continue;
                for (let j = 0; j < entry.regexes.length; j++) {
                    const match = textoTrim.match(entry.regexes[j]);
                    if (match && match[0] === textoTrim) {
                        return entry.grupo || entry.id || 'PADRAO_CATALOGO';
                    }
                }
            }
            return null;
        }

        /**
         * Regra de Ouro da Formatação:
         * Blocos forenses isolados (datas, CPF, CNPJ, CNJ, moedas, IDs curtos "id 12345",
         * palavras únicas e pequenas frases nominais <= 2 palavras / <= 18 chars) devem
         * sempre ir para a área de transferência como texto puro (text/plain), facilitando a colagem.
         */
        verificarSeTextoEhBlocoOuPalavraUnica(textoAlvo) {
            if (!textoAlvo || typeof textoAlvo !== 'string') return false;
            const textoTrim = textoAlvo.trim();
            if (!textoTrim) return false;

            const cExt = this.#obterConstantes();
            const rx = cExt.EXPRESSOES_REGULARES || {};
            const regexAud = cExt.REGEX_AUDITORIA || {};

            if (rx.CONTEM_ESPACO) {
                if (!rx.CONTEM_ESPACO.test(textoTrim)) return true;
            } else if (!/[\s\u00A0]/.test(textoTrim)) {
                return true;
            }

            if (this.identificarGrupoPadraoNoTexto(textoTrim)) {
                return true;
            }

            if (
                (regexAud.DATA_NUMERICA_COM_HORARIO_AUDITORIA && regexAud.DATA_NUMERICA_COM_HORARIO_AUDITORIA.test(textoTrim)) ||
                (regexAud.HORARIO_ISOLADO && regexAud.HORARIO_ISOLADO.test(textoTrim)) ||
                (regexAud.DATA_EXTENSO_OU_ABREV && regexAud.DATA_EXTENSO_OU_ABREV.test(textoTrim)) ||
                (regexAud.DATA_ISOLADA && regexAud.DATA_ISOLADA.test(textoTrim)) ||
                (regexAud.CPF_ISOLADO && regexAud.CPF_ISOLADO.test(textoTrim)) ||
                (regexAud.CNPJ_ISOLADO && regexAud.CNPJ_ISOLADO.test(textoTrim)) ||
                (regexAud.CNJ_ISOLADO && regexAud.CNJ_ISOLADO.test(textoTrim)) ||
                (regexAud.BENEFICIO_INSS_COM_ESPECIE && regexAud.BENEFICIO_INSS_COM_ESPECIE.test(textoTrim)) ||
                (regexAud.BENEFICIO_INSS_ISOLADO && regexAud.BENEFICIO_INSS_ISOLADO.test(textoTrim))
            ) {
                return true;
            }

            if (rx.MULTIPLOS_NUMEROS_ESPACADOS) {
                const mEspacado = textoTrim.match(rx.MULTIPLOS_NUMEROS_ESPACADOS);
                if (mEspacado && mEspacado[0] === textoTrim) return true;
            }

            if (/^(?:id|doc|fls?|p[gá]\.?|reg|proc|protocolo|ref|cod|matr[ií]cula|n[úuº°\.]{0,3})\s*[:#\-]?\s*\d[\d\.\-\/]*$/i.test(textoTrim)) {
                return true;
            }

            const palavrasCurtas = textoTrim.split(/\s+/).filter(Boolean);
            if (palavrasCurtas.length <= 2 && textoTrim.length <= 18 && !/[.!?;,]/.test(textoTrim)) {
                return true;
            }

            return false;
        }
    }

    Object.freeze(PadroesReconhecidosCopia.prototype);
    window.JusGovPadroesCopia = Object.freeze(PadroesReconhecidosCopia);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_copia_padroes";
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
            origem: "src/mod-copia/lib-copia-padroes.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
