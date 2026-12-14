/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/lib-seletor-pad.js
- Hash: 8ea1f32f453f39fb50923878899cdc92
- Sign: e2d320439eac7a97762985b4e25976970c7c67b7ffacb0c48cdf69c6e071d977
- ============================================================================ */

/*
 * MÓDULO: Automate - Parser e Avaliador de Seletores PAD Customizados
 *
 * @MAPA-IA:
 * - Arquivo: src/lib-seletor/lib-seletor-pad.js
 * - Classe Exportada: AutomateSeletoresPad (self.JusGovAutomateSeletoresPad) extends BaseModulo
 * - Métodos Públicos: executarSeletorPadCustom, _tokenizarSeletorPad, _filtrarDescendentesPad, _avaliarPredicadosPad, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        const exp = fabrica(raiz);
        raiz.JusGovLibSeletorPad = exp;
        raiz.JusGovAutomateSeletoresPad = exp;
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

    class AutomateSeletoresPad extends Base {
        constructor() {
            super('AutomateSeletoresPad');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(AutomateSeletoresPad.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(AutomateSeletoresPad.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        /**
         * Executa um seletor no formato hibrido híbrido estendido (`pad_custom`),
         * suportando pseudo-seletores `:eq(N)`, `[Text="..."]`, `[Text*="..."]`, `[Text@="regex"]`,
         * `[Title@="regex"]` e encadeamento hierarquico.
         * @param {string} expressaoPad
         * @param {Document|Element} contextoDOM
         * @returns {Array<Element>}
         */
        executarSeletorPadCustom(expressaoPad, contextoDOM) {
            if (!expressaoPad || !contextoDOM) return [];

            // Extrai predicados especiais do PAD antes de consultar via querySelectorAll por etapas
            // Divide por '>' ou espacos fora de colchetes/aspas para processar :eq(N) e predicados customizados
            const tokens = this._tokenizarSeletorPad(expressaoPad);
            let nosAtuais = [contextoDOM];

            for (let t = 0; t < tokens.length; t++) {
                const token = tokens[t];
                if (!token) continue;
                if (token.combinador === '>') {
                    nosAtuais = this._filtrarDescendentesPad(nosAtuais, token.expressao, true);
                } else {
                    nosAtuais = this._filtrarDescendentesPad(nosAtuais, token.expressao, false);
                }
                if (nosAtuais.length === 0) break;
            }

            return nosAtuais.filter(el => el && el.nodeType === 1);
        }

        /**
         * Tokeniza uma expressao PAD-Custom preservando colchetes `[]` e parenteses `()`.
         * @private
         */
        _tokenizarSeletorPad(expressaoPad) {
            const tokens = [];
            let buffer = '';
            let nivelColchetes = 0;
            let nivelParenteses = 0;
            let aspasAtiva = null;
            let combinadorPendente = ' ';

            const empurrarBuffer = () => {
                const limpo = buffer.trim();
                if (limpo) {
                    tokens.push({ combinador: combinadorPendente, expressao: limpo });
                    combinadorPendente = ' ';
                }
                buffer = '';
            };

            for (let i = 0; i < expressaoPad.length; i++) {
                const ch = expressaoPad[i];
                if (aspasAtiva) {
                    buffer += ch;
                    if (ch === aspasAtiva && expressaoPad[i - 1] !== '\\') {
                        aspasAtiva = null;
                    }
                    continue;
                }
                if (ch === '"' || ch === "'") {
                    aspasAtiva = ch;
                    buffer += ch;
                    continue;
                }
                if (ch === '[') { nivelColchetes++; buffer += ch; continue; }
                if (ch === ']') { nivelColchetes = Math.max(0, nivelColchetes - 1); buffer += ch; continue; }
                if (ch === '(') { nivelParenteses++; buffer += ch; continue; }
                if (ch === ')') { nivelParenteses = Math.max(0, nivelParenteses - 1); buffer += ch; continue; }

                if (nivelColchetes === 0 && nivelParenteses === 0) {
                    if (ch === '>') {
                        empurrarBuffer();
                        combinadorPendente = '>';
                        continue;
                    }
                    if (/\s/.test(ch)) {
                        empurrarBuffer();
                        continue;
                    }
                }
                buffer += ch;
            }
            empurrarBuffer();
            return tokens;
        }

        /**
         * Resolve um segmento individual de seletor PAD-Custom sobre os nos pais atuais.
         * @private
         */
        _filtrarDescendentesPad(nosPais, segmentoBruto, apenasFilhosDiretos) {
            let segmento = segmentoBruto;
            let indiceEq = null;
            const predicadosCustom = [];

            // 1. Extrai :eq(N)
            segmento = segmento.replace(/:eq\(\s*(\d+)\s*\)/gi, (_, numStr) => {
                indiceEq = parseInt(numStr, 10);
                return '';
            });

            // 2. Extrai predicados especiais [Text...], [Title@=...], ou converte [Id=...] / [Class=...]
            segmento = segmento.replace(/\[\s*([A-Za-z0-9_-]+)\s*([*@~^$]?=)\s*(['"]?)([\s\S]*?)\3\s*\]/g, (match, prop, op, quote, val) => {
                const propLower = prop.toLowerCase();
                if (propLower === 'text' || op === '@=') {
                    predicadosCustom.push({ prop: propLower, op, val });
                    return '';
                }
                // Normaliza atributos capitalizados do PAD (ex: [Id='x'] -> [id='x'], [Class*='y'] -> [class*='y'])
                return `[${propLower}${op}"${val.replace(/"/g, '\\"')}"]`;
            });

            const seletorCssBase = segmento.trim() || '*';
            const candidatos = [];

            for (let i = 0; i < nosPais.length; i++) {
                const pai = nosPais[i];
                if (!pai || typeof pai.querySelectorAll !== 'function') continue;
                let encontrados = [];
                try {
                    encontrados = Array.from(pai.querySelectorAll(seletorCssBase));
                } catch (eCss) {
                    encontrados = [];
                }
                if (apenasFilhosDiretos) {
                    encontrados = encontrados.filter(el => el.parentNode === pai);
                }
                for (let j = 0; j < encontrados.length; j++) {
                    const el = encontrados[j];
                    if (this._avaliarPredicadosPad(el, predicadosCustom)) {
                        if (!candidatos.includes(el)) {
                            candidatos.push(el);
                        }
                    }
                }
            }

            if (indiceEq !== null && !Number.isNaN(indiceEq)) {
                return (indiceEq >= 0 && indiceEq < candidatos.length) ? [candidatos[indiceEq]] : [];
            }
            return candidatos;
        }

        /**
         * Avalia predicados customizados híbrido estendido (`[Text="..."]`, `[Text@="regex"]`, `[Title@="regex"]`).
         * @private
         */
        _avaliarPredicadosPad(elemento, predicados) {
            if (!predicados || predicados.length === 0) return true;
            for (let i = 0; i < predicados.length; i++) {
                const p = predicados[i];
                const fonteValor = (p.prop === 'text')
                    ? this.extrairTextoElemento(elemento, false)
                    : String(elemento.getAttribute(p.prop) || '');

                if (p.op === '=') {
                    if (fonteValor.trim() !== p.val.trim()) return false;
                } else if (p.op === '*=') {
                    if (!fonteValor.toLowerCase().includes(p.val.toLowerCase())) return false;
                } else if (p.op === '^=') {
                    if (!fonteValor.toLowerCase().startsWith(p.val.toLowerCase())) return false;
                } else if (p.op === '$=') {
                    if (!fonteValor.toLowerCase().endsWith(p.val.toLowerCase())) return false;
                } else if (p.op === '@=') {
                    try {
                        const rx = new RegExp(p.val, 'i');
                        if (!rx.test(fonteValor)) return false;
                    } catch (e) {
                        if (!fonteValor.includes(p.val)) return false;
                    }
                }
            }
            return true;
        }
    }

    Object.freeze(AutomateSeletoresPad.prototype);
    return Object.freeze(AutomateSeletoresPad);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_seletor_pad";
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
            origem: "src/lib-seletor/lib-seletor-pad.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
