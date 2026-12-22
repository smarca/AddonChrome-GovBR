/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-estagio3.js
- Hash: bd11c400e2f6b7ff6221c2bda201db6a
- Sign: 62b97a400792d85b4940d7e5968389c1393a30d54873198fa77b0966edff7611
- ============================================================================ */

/*
 * CLASSE: EstagioSentencas
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-estagio3.js
 * - Classe Exportada: EstagioSentencas (window.JusGovEstagioSentencas)
 * - Métodos Públicos: tentarExpandirSentencaPorDoisPontos(texto, idx), expandirFraseAtePontuacaoEstagio3(texto, idx), expandirSentencaCompletaAtePonto(texto, idx)
 * - Dependências Injetadas: window.JusGovConstantes (TABELA_MASCARA_ASCII, MASCARA_CARACTERE, EXPRESSOES_REGULARES)
 * - Regras / Seções: Regra 2.3 (Estágio 3), Seção 6.14 (conectivo dois-pontos ':'), ADR-004, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Implementação do Estágio 3 do Motor de Expansão Contextual:
 * - Expansão de Frases e Sentenças completas até pontuações gramaticais terminativas (. ! ?).
 * - Regra Especial do Conectivo Dois-Pontos (":"): clique no espaço após ":" captura a sentença
 *   inteira conectando a cláusula anterior ao enunciado consequente.
 * - Respeito estrito a delimitadores e quebras de linha para não transbordar para outros parágrafos.
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. O clique sobre espaços intermediários ou conectivos de frase expande a oração sem incluir
 *    pontuações finais externas ("." ou ";"), mantendo o texto limpo para colagem.
 * 2. Em "Atenção: confira o processo.", clicar entre ":" e "confira" seleciona a frase inteira
 *    porque os dois-pontos estabelecem um nexo explicativo indissociável.
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regra 2.3: Estágio 3 - Sentenças e Dois-Pontos)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 3.3: Estágio 3)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004: Modularização em Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovEstagioSentencas) {
        return;
    }

    class EstagioSentencas {
        #constantes;

        constructor(constantes = null) {
            this.#constantes = constantes || (typeof window !== 'undefined' && window.JusGovConstantes ? window.JusGovConstantes : {});
        }

        eEspacoBranco(ch) {
            if (typeof this.#constantes.eEspacoBranco === 'function') return this.#constantes.eEspacoBranco(ch);
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            return c === 160 || /\s/.test(ch);
        }

        eQuebraDeLinha(ch) {
            return typeof this.#constantes.eQuebraDeLinha === 'function' ? this.#constantes.eQuebraDeLinha(ch) : (ch === '\n' || ch === '\r');
        }

        ePontuacaoFim(ch) {
            if (typeof this.#constantes.ePontuacaoFim === 'function') return this.#constantes.ePontuacaoFim(ch);
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            return c === 8212 || c === 8211 || c === 8230 || /[.!?]/.test(ch);
        }

        eDelimitadorPar(ch) {
            if (typeof this.#constantes.eDelimitadorPar === 'function') return this.#constantes.eDelimitadorPar(ch);
            return Boolean(ch) && '()[]{}<>'.indexOf(ch) !== -1;
        }

        eCaractereAspas(ch) {
            if (typeof this.#constantes.eCaractereAspas === 'function') return this.#constantes.eCaractereAspas(ch);
            const aspas = this.#constantes.CARACTERES_ASPAS_TODOS || '';
            return Boolean(ch) && aspas.indexOf(ch) !== -1;
        }

        eAlfanumericoUnicode(ch) {
            if (typeof this.#constantes.eAlfanumericoUnicode === 'function') return this.#constantes.eAlfanumericoUnicode(ch);
            return Boolean(ch) && /[\p{L}\p{N}]/u.test(ch);
        }

        /* EST-02: Detector unificado de terminador forte (ignora decimais e abreviacoes juridicas art./fls./Dr./pág./id.) */
        _ehTerminadorForteSentenca(texto, pos) {
            const c = texto[pos];
            if (c !== '.' && c !== '!' && c !== '?') return false;
            if (c === '.' && pos > 0 && /\d/.test(texto[pos - 1]) && (pos + 1 < texto.length) && /\d/.test(texto[pos + 1])) {
                return false;
            }
            if (c === '.' && pos > 0) {
                const trechoAnt = texto.slice(Math.max(0, pos - 12), pos);
                if (/(?:^|[^\p{L}\p{N}])(?:arts?|fls?|pags?|págs?|pg|pp|p|inc|al|par|n|no|nº|num|núm|drs?|dras?|srs?|sras?|exmos?|exmas?|proc|obs|etc|ref|cit|cap|vol|ed|tel|cel|av|prof|ltda|cfr?|ex|v\.g|id)$/iu.test(trechoAnt)) {
                    return false;
                }
            }
            if (pos + 1 >= texto.length) return true;
            const prox = texto[pos + 1];
            return this.eEspacoBranco(prox) || this.eQuebraDeLinha(prox) || /[\s)\]"'\u201D\u2019]/.test(prox);
        }

        tentarExpandirSentencaPorDoisPontos(texto, idx) {
            if (!texto || typeof idx !== 'number' || idx < 0 || idx > texto.length) return null;
            const ehEspacoSimples = (c) => Boolean(c) && this.eEspacoBranco(c) && !this.eQuebraDeLinha(c);

            let i;
            if (idx < texto.length && ehEspacoSimples(texto[idx])) {
                i = idx;
            } else if (idx > 0 && ehEspacoSimples(texto[idx - 1]) && !this.eAlfanumericoUnicode(texto[idx] || '')) {
                i = idx - 1;
            } else {
                return null;
            }

            // 1) Caso clássico: espaço após dois-pontos (ex: "Atenção: confira o processo...")
            let j = i;
            while (j >= 0 && ehEspacoSimples(texto[j])) j--;
            const ehDoisPontos = (j >= 0 && texto[j] === ':');

            // 2) Paridade BUG-39: espaço antes de delimitador (ex: "Uma frase (definição)")
            let kAbre = i;
            while (kAbre < texto.length && ehEspacoSimples(texto[kAbre])) kAbre++;
            const charSeguinte = kAbre < texto.length ? texto[kAbre] : '';
            const ehDelimitadorAbertura = (charSeguinte === '(' || charSeguinte === '[' || charSeguinte === '{' || charSeguinte === '<');

            if (!ehDoisPontos && !ehDelimitadorAbertura) return null;

            /* EST-02: Reutiliza _ehTerminadorForteSentenca para nao truncar em abreviacoes (art., fls., Dr.) nem decimais (12.016) */
            const ehFimDeSentenca = (p) => this._ehTerminadorForteSentenca(texto, p);

            let ini = i;
            while (ini > 0 && !this.eQuebraDeLinha(texto[ini - 1]) && !ehFimDeSentenca(ini - 1)) ini--;

            let fim = i;
            if (ehDoisPontos) {
                let k = i;
                while (k < texto.length && ehEspacoSimples(texto[k])) k++;
                if (k >= texto.length || this.eQuebraDeLinha(texto[k])) return null;
                fim = k;
                while (fim < texto.length && !this.eQuebraDeLinha(texto[fim]) && !ehFimDeSentenca(fim)) fim++;
            } else if (ehDelimitadorAbertura) {
                // Avança encontrando o fechamento simétrico correspondente
                const pares = { '(': ')', '[': ']', '{': '}', '<': '>' };
                const cFecha = pares[charSeguinte];
                let nivel = 1;
                fim = kAbre + 1;
                while (fim < texto.length) {
                    if (this.eQuebraDeLinha(texto[fim])) break;
                    if (texto[fim] === charSeguinte) nivel++;
                    else if (texto[fim] === cFecha) {
                        nivel--;
                        if (nivel === 0) {
                            fim++; // engloba o delimitador de fechamento
                            break;
                        }
                    }
                    fim++;
                }
            }

            while (ini < fim && this.eEspacoBranco(texto[ini])) ini++;
            while (fim > ini && this.eEspacoBranco(texto[fim - 1])) fim--;
            return (fim > ini) ? { inicio: ini, fim } : null;
        }

        expandirFraseAtePontuacaoEstagio3(texto, idx) {
            if (!texto || typeof idx !== 'number' || idx < 0 || idx > texto.length) return null;

            let ini = idx;
            while (ini > 0) {
                const c = texto[ini - 1];
                if (this.eQuebraDeLinha(c) || this.ePontuacaoFim(c) || c === ':' || this.eDelimitadorPar(c) || this.eCaractereAspas(c)) {
                    break;
                }
                ini--;
            }

            let fim = idx;
            while (fim < texto.length) {
                const c = texto[fim];
                if (this.eQuebraDeLinha(c) || this.ePontuacaoFim(c) || c === ':' || this.eDelimitadorPar(c) || this.eCaractereAspas(c)) {
                    break;
                }
                fim++;
            }

            while (ini < fim && this.eEspacoBranco(texto[ini])) ini++;
            while (fim > ini && this.eEspacoBranco(texto[fim - 1])) fim--;

            return (fim > ini) ? { inicio: ini, fim } : null;
        }

        /**
         * BUG-36 / Seção 6.89: Expande a frase completa do início até a pontuação terminativa (. ! ?),
         * atravessando vírgulas, dois-pontos e delimitadores internos sem truncar prematuramente.
         */
        expandirSentencaCompletaAtePonto(texto, idx) {
            if (!texto || typeof idx !== 'number' || idx < 0 || idx > texto.length) return null;

            const ehTerminadorForte = (pos) => this._ehTerminadorForteSentenca(texto, pos);

            let ini = idx;
            while (ini > 0) {
                const c = texto[ini - 1];
                if (this.eQuebraDeLinha(c)) break;
                if (ehTerminadorForte(ini - 1)) break;
                ini--;
            }

            let fim = idx;
            while (fim < texto.length) {
                const c = texto[fim];
                if (this.eQuebraDeLinha(c)) break;
                if (ehTerminadorForte(fim)) {
                    fim++; // engloba o terminador para corte limpo
                    break;
                }
                fim++;
            }

            // Higienizar extremidades: remover espaços e pontuação terminativa externa (. ! ?)
            while (ini < fim && this.eEspacoBranco(texto[ini])) ini++;
            while (fim > ini && (this.eEspacoBranco(texto[fim - 1]) || texto[fim - 1] === '.' || texto[fim - 1] === '!' || texto[fim - 1] === '?')) {
                fim--;
            }

            return (fim > ini) ? { inicio: ini, fim } : null;
        }
    }

    Object.freeze(EstagioSentencas.prototype);
    window.JusGovEstagioSentencas = Object.freeze(EstagioSentencas);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_estagio3";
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
            origem: "src/mod-copia/copia-estagio3.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
