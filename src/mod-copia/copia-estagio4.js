/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-estagio4.js
- Hash: 79615e7fdc4a9e045c803200339f7ad2
- Sign: 7a074a9c8fa8dfcdfd42915cba4ab5b4f5f0d9961809d43f702cef01deeded76
- ============================================================================ */

/*
 * CLASSE: EstagioDelimitadores
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-estagio4.js
 * - Classe Exportada: EstagioDelimitadores (window.JusGovEstagioDelimitadores)
 * - Métodos Públicos: tentarExpandirDelimitadoresSimetricos(texto, idx, incluirDelimitadoresExternos)
 * - Dependências Injetadas: window.JusGovConstantes (PARES_ABERTURA, PARES_FECHAMENTO, CARACTERES_ASPAS_TODOS)
 * - Regras / Seções: Regra 2.4 (Estágio 4 - 1 clique miolo vs 2 cliques externo), ADR-004, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Implementação do Estágio 4 do Motor de Expansão Contextual:
 * - Expansão de Delimitadores Simétricos em pares: parênteses (), colchetes [], chaves {}, sinais <>.
 * - Expansão de Aspas Tipográficas e Retas: aspas duplas (" "), aspas simples (' '), angulares (« »), curvas (“ ” / ‘ ’).
 * - Alternância 1 Clique vs. 2 Cliques:
 *   * 1 Clique captura estritamente o MIOLO INTERNO sem os delimitadores/aspas.
 *   * 2 Cliques (ou Alt + Clique em espaço) captura INCLUINDO os delimitadores/aspas externos.
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. O clique simples dentro de um texto entre aspas ou parênteses prioriza a citação interna.
 * 2. Quando o cursor está sobre caractere alfanumérico no corpo de uma palavra adjacente,
 *    o raio de busca é reduzido a zero para não capturar inadvertidamente parênteses vizinhos.
 * 3. Suporte a aninhamento de múltiplos níveis de parênteses com pilha (stack balanceado).
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regra 2.4: Estágio 4 - Delimitadores e Aspas)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 3.4: Estágio 4)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004: Modularização em Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovEstagioDelimitadores) {
        return;
    }

    /* Classe principal do módulo: EstagioDelimitadores */
    class EstagioDelimitadores {
        #constantes;

        constructor(constantes = null) {
            this.#constantes = constantes || (typeof window !== 'undefined' && window.JusGovConstantes ? window.JusGovConstantes : {});
        }

        /* Método: e Alfanumerico Unicode */
        eAlfanumericoUnicode(ch) {
            if (typeof this.#constantes.eAlfanumericoUnicode === 'function') return this.#constantes.eAlfanumericoUnicode(ch);
            return Boolean(ch) && /[\p{L}\p{N}]/u.test(ch);
        }

        /* Método: e Espaco Branco */
        eEspacoBranco(ch) {
            if (typeof this.#constantes.eEspacoBranco === 'function') return this.#constantes.eEspacoBranco(ch);
            return Boolean(ch) && (ch.charCodeAt(0) === 160 || /\s/.test(ch));
        }

        /* Método: e Quebra De Linha */
        eQuebraDeLinha(ch) {
            return typeof this.#constantes.eQuebraDeLinha === 'function' ? this.#constantes.eQuebraDeLinha(ch) : (ch === '\n' || ch === '\r');
        }

        /* Método: e Delimitador Par */
        eDelimitadorPar(ch) {
            if (typeof this.#constantes.eDelimitadorPar === 'function') return this.#constantes.eDelimitadorPar(ch);
            return Boolean(ch) && '()[]{}<>'.indexOf(ch) !== -1;
        }

        /* Método: e Caractere Aspas */
        eCaractereAspas(ch) {
            if (typeof this.#constantes.eCaractereAspas === 'function') return this.#constantes.eCaractereAspas(ch);
            const aspas = this.#constantes.CARACTERES_ASPAS_TODOS || '';
            return Boolean(ch) && aspas.indexOf(ch) !== -1;
        }

        /* Método: tentar Expandir Delimitadores Simetricos */
        tentarExpandirDelimitadoresSimetricos(texto, idx, incluirDelimitadoresExternos = false) {
            if (!texto || typeof idx !== 'number') return null;

            const paresAbertura = this.#constantes.PARES_ABERTURA || { '(': ')', '[': ']', '{': '}', '<': '>' };
            const paresFechamento = this.#constantes.PARES_FECHAMENTO || { ')': '(', ']': '[', '}': '{', '>': '<' };

            const charCursor = (idx >= 0 && idx < texto.length) ? texto[idx] : '';
            const raioBusca = this.eAlfanumericoUnicode(charCursor) ? 0 : 1;

            for (let delta = 0; delta <= raioBusca; delta++) {
                const candidatos = delta === 0 ? [idx] : [idx - delta, idx + delta];
                for (let cIdx = 0; cIdx < candidatos.length; cIdx++) {
                    const pos = candidatos[cIdx];
                    if (pos < 0 || pos >= texto.length) continue;
                    const ch = texto[pos];

                    if (paresAbertura[ch]) {
                        const charFechamento = paresAbertura[ch];
                        let nivel = 1;
                        for (let i = pos + 1; i < texto.length; i++) {
                            if (this.eQuebraDeLinha(texto[i])) break;
                            if (texto[i] === ch) nivel++;
                            else if (texto[i] === charFechamento) {
                                nivel--;
                                if (nivel === 0) {
                                    // Se o clique foi no próprio caractere delimitador (pos === idx), inclui os delimitadores
                                    const incluir = incluirDelimitadoresExternos || (pos === idx);
                                    return incluir
                                        ? { inicio: pos, fim: i + 1 }
                                        : { inicio: pos + 1, fim: i };
                                }
                            }
                        }
                    }

                    if (paresFechamento[ch]) {
                        const charAbertura = paresFechamento[ch];
                        let nivel = 1;
                        for (let i = pos - 1; i >= 0; i--) {
                            if (this.eQuebraDeLinha(texto[i])) break;
                            if (texto[i] === ch) nivel++;
                            else if (texto[i] === charAbertura) {
                                nivel--;
                                if (nivel === 0) {
                                    // Se o clique foi no próprio caractere delimitador (pos === idx), inclui os delimitadores
                                    const incluir = incluirDelimitadoresExternos || (pos === idx);
                                    return incluir
                                        ? { inicio: i, fim: pos + 1 }
                                        : { inicio: i + 1, fim: pos };
                                }
                            }
                        }
                    }

                    /* SEL-06: Casamento exato por par de aspas (retas e tipograficas) evita fechar " em ' interno */
                    if (this.eCaractereAspas(ch)) {
                        const mapaAspasAbre = { '"': '"', "'": "'", '`': '`', '“': '”', '‘': '’', '«': '»' };
                        const mapaAspasFecha = { '"': '"', "'": "'", '`': '`', '”': '“', '’': '‘', '»': '«' };
                        const incluirAsp = incluirDelimitadoresExternos || (pos === idx);
                        const ehAberturaExplicita = (ch === '“' || ch === '‘' || ch === '«');
                        const ehFechamentoExplicito = (ch === '”' || ch === '’' || ch === '»');
                        const antesEhEspacoOuInicio = ehAberturaExplicita || (!ehFechamentoExplicito && (pos === 0 || this.eEspacoBranco(texto[pos - 1]) || this.eDelimitadorPar(texto[pos - 1])));
                        if (antesEhEspacoOuInicio) {
                            const parFecha = mapaAspasAbre[ch] || ch;
                            for (let i = pos + 1; i < texto.length; i++) {
                                if (this.eQuebraDeLinha(texto[i])) break;
                                if (texto[i] === parFecha) {
                                    return incluirAsp
                                        ? { inicio: pos, fim: i + 1 }
                                        : { inicio: pos + 1, fim: i };
                                }
                            }
                        } else {
                            const parAbre = mapaAspasFecha[ch] || ch;
                            for (let i = pos - 1; i >= 0; i--) {
                                if (this.eQuebraDeLinha(texto[i])) break;
                                if (texto[i] === parAbre) {
                                    return incluirAsp
                                        ? { inicio: i, fim: pos + 1 }
                                        : { inicio: i + 1, fim: pos };
                                }
                            }
                        }
                    }
                }
            }

            let posAbre = -1;
            let charAbre = '';
            const pilhaDireita = [];

            for (let i = idx - 1; i >= 0; i--) {
                const c = texto[i];
                if (this.eQuebraDeLinha(c)) break;
                if (paresFechamento[c]) {
                    pilhaDireita.push(paresFechamento[c]);
                } else if (paresAbertura[c]) {
                    if (pilhaDireita.length > 0 && pilhaDireita[pilhaDireita.length - 1] === c) {
                        pilhaDireita.pop();
                    } else {
                        posAbre = i;
                        charAbre = c;
                        break;
                    }
                }
            }

            if (posAbre !== -1 && charAbre) {
                const charFecha = paresAbertura[charAbre];
                let nivel = 1;
                for (let i = posAbre + 1; i < texto.length; i++) {
                    if (this.eQuebraDeLinha(texto[i])) break;
                    if (texto[i] === charAbre) nivel++;
                    else if (texto[i] === charFecha) {
                        nivel--;
                        if (nivel === 0 && i >= idx) {
                            return incluirDelimitadoresExternos
                                ? { inicio: posAbre, fim: i + 1 }
                                : { inicio: posAbre + 1, fim: i };
                        }
                    }
                }
            }

            /* SEL-06: Detecta tambem quando o clique ocorre NO INTERIOR de citacao entre aspas ("...", “...”, «...») */
            const paresAspasInternas = [
                ['"', '"'],
                ['“', '”'],
                ['«', '»'],
                ["'", "'"],
                ['‘', '’']
            ];
            let melhorAsp = null;
            for (let pIdx = 0; pIdx < paresAspasInternas.length; pIdx++) {
                const [chA, chF] = paresAspasInternas[pIdx];
                const ehApostrofo = (posAp) => (
                    chA === "'" && posAp > 0 && this.eAlfanumericoUnicode(texto[posAp - 1]) &&
                    (posAp + 1 < texto.length) && this.eAlfanumericoUnicode(texto[posAp + 1])
                );
                let iniAsp = -1;
                if (chA === chF) {
                    /* EST-03: Paridade obrigatoria na linha atual (evita casar texto FORA entre duas citacoes distintas: "oi" e "tchau") */
                    let qtdAntes = 0;
                    for (let i = idx - 1; i >= 0; i--) {
                        if (this.eQuebraDeLinha(texto[i])) break;
                        if (texto[i] === chA && !ehApostrofo(i)) {
                            if (iniAsp === -1) iniAsp = i;
                            qtdAntes++;
                        }
                    }
                    if ((qtdAntes % 2) !== 1) iniAsp = -1;
                } else {
                    for (let i = idx - 1; i >= 0; i--) {
                        if (this.eQuebraDeLinha(texto[i])) break;
                        if (texto[i] === chA) {
                            iniAsp = i;
                            break;
                        }
                        if (texto[i] === chF) break;
                    }
                }
                if (iniAsp === -1) continue;
                let fimAsp = -1;
                for (let i = Math.max(idx, iniAsp + 1); i < texto.length; i++) {
                    if (this.eQuebraDeLinha(texto[i])) break;
                    if (texto[i] === chF) {
                        if (chF === "'" && i > 0 && this.eAlfanumericoUnicode(texto[i - 1]) && (i + 1 < texto.length) && this.eAlfanumericoUnicode(texto[i + 1])) continue;
                        fimAsp = i;
                        break;
                    }
                }
                if (fimAsp > iniAsp + 1 && idx >= iniAsp && idx <= fimAsp) {
                    const cand = incluirDelimitadoresExternos
                        ? { inicio: iniAsp, fim: fimAsp + 1 }
                        : { inicio: iniAsp + 1, fim: fimAsp };
                    if (!melhorAsp || (cand.fim - cand.inicio) < (melhorAsp.fim - melhorAsp.inicio)) {
                        melhorAsp = cand;
                    }
                }
            }
            if (melhorAsp) return melhorAsp;

            return null;
        }
    }

    Object.freeze(EstagioDelimitadores.prototype);
    window.JusGovEstagioDelimitadores = Object.freeze(EstagioDelimitadores);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_estagio4";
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
            origem: "src/mod-copia/copia-estagio4.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
