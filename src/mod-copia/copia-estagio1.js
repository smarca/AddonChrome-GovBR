/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-estagio1.js
- Hash: 87f552247869593a03e4f25a6a0b2ffe
- Sign: 19bed9625a6c39b8066594e8975067db00400f3cf1c1877cad116510fd36fbc4
- ============================================================================ */

/*
 * CLASSE: EstagioUnidadeAtomica
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-estagio1.js
 * - Classe Exportada: EstagioUnidadeAtomica (window.JusGovEstagioUnidadeAtomica)
 * - Métodos Públicos: eAlfanumericoUnicode(ch), eSimboloRepetivel(ch), eConectorDeUnidade(ch), expandirUnidadeAtomicaEstagio1(texto, idx)
 * - Dependências Injetadas: window.JusGovConstantes (TABELA_MASCARA_ASCII, MASCARA_CARACTERE, EXPRESSOES_REGULARES)
 * - Regras / Seções: Regra 2.1 (Estágio 1), ADR-003 (Bitmask O(1)), ADR-004 (Classes POO), Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Implementação do Estágio 1 do Motor de Expansão Contextual:
 * - Resolução da Unidade Atômica e Tokens Elementares (palavras, números, identificadores).
 * - Tratamento de pontuações internas de numerações (CPF/CNPJ/CNJ como '.', '/', '-').
 * - Tratamento de vírgula decimal entre dígitos ("0,25", "1.233,00").
 * - Tratamento de sinais unários numéricos (+ ou -) no início de valores ("+0,25", "-10").
 * - Sequências contíguas de símbolos repetíveis ("#####", "*****", "@@@@@").
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. O clique simples sobre uma palavra não deve selecionar pontuações sintáticas externas
 *    (vírgula, ponto final, dois pontos), mas DEVE preservar pontuações internas de identidade.
 * 2. Prefixos e sufixos de unidades (%, º, ª, °) são aglutinados à unidade numérica atômica.
 * 3. Consulta O(1) de bitmask na tabela ASCII de 128 bytes antes de invocar a engine regex.
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regra 2.1: Estágio 1 - Unidade Atômica)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 3.1: Estágio 1)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-003: Bitmask O(1) e ADR-004: Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovEstagioUnidadeAtomica) {
        return;
    }

    class EstagioUnidadeAtomica {
        #constantes;

        constructor(constantes = null) {
            this.#constantes = constantes || (typeof window !== 'undefined' && window.JusGovConstantes ? window.JusGovConstantes : {});
        }

        eAlfanumericoUnicode(ch) {
            if (typeof this.#constantes.eAlfanumericoUnicode === 'function') {
                return this.#constantes.eAlfanumericoUnicode(ch);
            }
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            const tab = this.#constantes.TABELA_MASCARA_ASCII;
            const masc = this.#constantes.MASCARA_CARACTERE || {};
            if (tab && c < 128) return (tab[c] & (masc.DIGITO | masc.LETRA_ASCII)) !== 0;
            return /[\p{L}\p{N}]/u.test(ch);
        }

        eSimboloRepetivel(ch) {
            if (typeof this.#constantes.eSimboloRepetivel === 'function') {
                return this.#constantes.eSimboloRepetivel(ch);
            }
            if (!ch) return false;
            const c = ch.charCodeAt(0);
            const tab = this.#constantes.TABELA_MASCARA_ASCII;
            const masc = this.#constantes.MASCARA_CARACTERE || {};
            if (tab && c < 128 && (tab[c] & masc.SIMBOLO_REPETIVEL) !== 0) return true;
            return /[#*=_~$@]/.test(ch);
        }

        /**
         * Expande a unidade atômica sob a posição idx no texto fornecido.
         * Retorna { inicio, fim } ou null.
         */
        expandirUnidadeAtomicaEstagio1(texto, idx) {
            if (!texto || typeof idx !== 'number') return null;
            let pos = idx;
            if (pos >= texto.length) pos = texto.length - 1;
            if (pos < 0) return null;

            if (!this.eAlfanumericoUnicode(texto[pos]) && !this.eSimboloRepetivel(texto[pos])) {
                if (pos > 0 && (this.eAlfanumericoUnicode(texto[pos - 1]) || this.eSimboloRepetivel(texto[pos - 1]))) {
                    pos--;
                } else if ((texto[pos] === '+' || texto[pos] === '-' || texto[pos] === '\u2212' || texto[pos] === '\u2013') &&
                    (pos + 1) < texto.length && texto[pos + 1] >= '0' && texto[pos + 1] <= '9') {
                    pos++;
                }
            }

            if (this.eSimboloRepetivel(texto[pos])) {
                let ini = pos;
                while (ini > 0 && this.eSimboloRepetivel(texto[ini - 1])) ini--;
                let fim = pos + 1;
                while (fim < texto.length && this.eSimboloRepetivel(texto[fim])) fim++;
                return { inicio: ini, fim };
            }

            if (!this.eAlfanumericoUnicode(texto[pos])) return null;

            let ini = pos;
            while (ini > 0) {
                const chAnt = texto[ini - 1];
                if (this.eAlfanumericoUnicode(chAnt)) {
                    ini--;
                } else if ((chAnt === '-' || chAnt === '_' || chAnt === '.' || chAnt === '/') && ini >= 2 && this.eAlfanumericoUnicode(texto[ini - 2])) {
                    ini--;
                } else if (chAnt === ',' && ini >= 2 && texto[ini - 2] >= '0' && texto[ini - 2] <= '9' && ini < texto.length && texto[ini] >= '0' && texto[ini] <= '9') {
                    ini--;
                /* SEL-10: Absorve sinal unario (+/-) apenas quando precede digito (ex.: -15.79, +55), evitando grudar hifen de lista em palavras */
                } else if ((chAnt === '+' || chAnt === '-' || chAnt === '\u2212' || chAnt === '\u2013') && (ini === 1 || !this.eAlfanumericoUnicode(texto[ini - 2])) && texto[ini] >= '0' && texto[ini] <= '9') {
                    ini--;
                    break;
                } else {
                    break;
                }
            }

            let fim = pos + 1;
            while (fim < texto.length) {
                const chProx = texto[fim];
                if (this.eAlfanumericoUnicode(chProx) || chProx === '\u00BA' || chProx === '\u00AA' || chProx === '\u00B0' || chProx === '%') {
                    fim++;
                } else if ((chProx === '-' || chProx === '_' || chProx === '.' || chProx === '/') && (fim + 1) < texto.length && this.eAlfanumericoUnicode(texto[fim + 1])) {
                    fim++;
                } else if (chProx === ',' && (fim + 1) < texto.length && texto[fim - 1] >= '0' && texto[fim - 1] <= '9' && texto[fim + 1] >= '0' && texto[fim + 1] <= '9') {
                    fim++;
                } else {
                    break;
                }
            }

            return { inicio: ini, fim };
        }
    }

    Object.freeze(EstagioUnidadeAtomica.prototype);
    window.JusGovEstagioUnidadeAtomica = Object.freeze(EstagioUnidadeAtomica);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_estagio1";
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
            origem: "src/mod-copia/copia-estagio1.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
