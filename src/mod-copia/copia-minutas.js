/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-minutas.js
- Hash: c3cfb241638fda71e493e118264afc66
- Sign: a3c85f7153e3a6fefedfb3d68a820c190e8a4845d125ed39c778606efa91aa90
- ============================================================================ */

/*
 * CLASSE: PlaceholdersMinutas
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-minutas.js
 * - Classe Exportada: PlaceholdersMinutas (window.JusGovPlaceholdersMinutas)
 * - Métodos Públicos: definirModo(valor), localizarCampoSimbolosSobCursor(texto, idx), tratarCliqueEmEditorMultilinhaSemCopia(e, dependencias), get modo, get ativo
 * - Dependências Injetadas: window.JusGovConstantes, window.JusGovGeometriaDOM, estágios 1..5
 * - Regras / Seções: Regras 2.14/2.15 (Cópia Silenciosa Zero em editores), Seção 6.31, ADR-004, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Gerenciamento especializado de seleção de placeholders e minutas em editores de texto
 * multilinhas (<textarea> e contêineres contenteditable do PJe, CKEditor, TinyMCE, etc.):
 * - 4 Modos Operacionais: "desabilitado", "placeholders", "ctrl_avancado", "avancado".
 * - Seleção inteligente de tags/marcadores de minutas (ex: <NUMERO_PROCESSO>, @@@DATA@@@,
 *   #####NOME#####, [ASSINATURA]) SEM jamais executar cópia involuntária para o clipboard.
 * - Proteção estrita de integridade: preserva o histórico de Undo/Redo do editor web nativo.
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. Cópia Silenciosa Zero: Em editores de texto editáveis, o clique sobre um placeholder
 *    deve apenas posicionar a seleção visual para que o usuário possa digitar e substituir,
 *    jamais enviando o conteúdo ao clipboard ou exibindo alertas de cópia.
 * 2. Modo Placeholders Simples: Seleciona unicamente o token de placeholder sob o cursor.
 * 3. Modo Avançado / Ctrl+Avançado: Permite acionar o motor de estágios (palavra, expressão,
 *    delimitador, parágrafo em 3 cliques) dentro de minutas ricas de sentença/decisão.
 *
 * RECONSTRUÇÃO CLEAN-ROOM (PSEUDOCÓDIGO INTERCALADO / CONTRATOS):
 * - INVARIANTE DE ESTADO: `definirModo(v)` normaliza 4 enums fechados ('desabilitado',
 *   'placeholders', 'ctrl_avancado', 'avancado'); booleanos legados mapeiam para
 *   'placeholders' (true) ou 'desabilitado' (false).
 * - DETECÇÃO (`localizarCampoSimbolosSobCursor(texto, idx)`):
 *   1) Varre `EXPRESSOES_REGULARES.CAMPO_PLACEHOLDER_EDITAVEL` (`<...>`, `[...]`, `@@@...@@@`, `###...###`)
 *      com índice global `/gu` verificando `idx >= ini && idx <= fim`.
 *   2) Fallback linear: se sob cursor houver símbolo repetido (`@`, `#`, `_`, `-`, `*`, `?`, `.`),
 *      expande esquerda/direita enquanto idêntico e retorna `{ inicio, fim }` se tamanho >= 2.
 * - ORQUESTRAÇÃO (`tratarCliqueEmEditorMultilinhaSemCopia(e, deps)`):
 *   Nunca escreve no Clipboard; bloqueia execução se `#modo === 'desabilitado'`, calcula offset
 *   no bloco via `GeometriaDOM` / `selectionStart`, aplica seleção em TEXTAREA ou `Selection`
 *   preservando integridade da pilha nativa de Undo/Redo do navegador.
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regras 2.14, 2.15: Minutas e Placeholders)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 7: Placeholders e Editores Ricos)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004: Modularização em Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovPlaceholdersMinutas) {
        return;
    }

    class PlaceholdersMinutas {
        #modo;
        #ativo;

        constructor(modoInicial = 'placeholders') {
            this.definirModo(modoInicial);
        }

        get modo() {
            return this.#modo;
        }

        get ativo() {
            return this.#ativo;
        }

        definirModo(valor) {
            if (valor === 'desabilitado' || valor === 'placeholders' || valor === 'ctrl_avancado' || valor === 'avancado') {
                this.#modo = valor;
                this.#ativo = (valor !== 'desabilitado');
            } else {
                this.#ativo = Boolean(valor);
                this.#modo = this.#ativo ? 'placeholders' : 'desabilitado';
            }
        }

        /**
         * Localiza padrão de campo placeholder delimitado por símbolos sob o cursor.
         */
        localizarCampoSimbolosSobCursor(texto, idx) {
            if (!texto || idx < 0 || idx > texto.length) return null;

            const cExt = (typeof window !== 'undefined' && window.JusGovConstantes) ? window.JusGovConstantes : {};
            const rx = cExt.EXPRESSOES_REGULARES || {};
            const rxFonte = rx.CAMPO_PLACEHOLDER_EDITAVEL || rx.CAMPO_MARCADOR_SIMBOLOS;

            if (rxFonte) {
                const regexCampo = new RegExp(rxFonte.source, 'gu');
                let m;
                while ((m = regexCampo.exec(texto)) !== null) {
                    /* SEL-09: Guarda contra loop infinito em regex de largura zero */
                    if (m[0].length === 0) { regexCampo.lastIndex++; continue; }
                    const ini = m.index;
                    const fim = ini + m[0].length;
                    if (idx >= ini && idx <= fim) {
                        return { inicio: ini, fim };
                    }
                }
            }

            const ehSimbolo = (ch) => {
                if (!ch) return false;
                const c = ch.charCodeAt(0);
                if (cExt.TABELA_MASCARA_ASCII && c < 128) {
                    return (cExt.TABELA_MASCARA_ASCII[c] & (cExt.MASCARA_CARACTERE ? cExt.MASCARA_CARACTERE.SIMBOLO_REPETIVEL : 0)) !== 0;
                }
                return rx.CHAR_SIMBOLO_REPETIVEL ? rx.CHAR_SIMBOLO_REPETIVEL.test(ch) : /[#*=_~$@]/.test(ch);
            };

            const ehEspacoOuQuebra = (ch) => {
                return !ch || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\u00A0';
            };

            let pos = idx < texto.length ? idx : texto.length - 1;
            if (pos >= 0 && !ehSimbolo(texto[pos]) && pos > 0 && ehSimbolo(texto[pos - 1])) {
                pos--;
            }
            if (pos >= 0 && ehSimbolo(texto[pos])) {
                let ini = pos;
                while (ini > 0 && !ehEspacoOuQuebra(texto[ini - 1])) {
                    ini--;
                }
                let fim = pos + 1;
                while (fim < texto.length && !ehEspacoOuQuebra(texto[fim])) {
                    fim++;
                }
                if (fim - ini >= 2) {
                    return { inicio: ini, fim };
                }
            }

            return null;
        }

        /**
         * Trata o clique do mouse em editores multilinhas (<textarea> e contenteditable).
         * Executa seleção do placeholder ou expansão contextual SEM copiar nada para o clipboard.
         */
        tratarCliqueEmEditorMultilinhaSemCopia(e, dependencias = {}) {
            const alvo = e.target;
            if (!alvo) return false;

            const docAlvoPre = (alvo && alvo.ownerDocument) ? alvo.ownerDocument : document;
            const textareaCollabora = (alvo.tagName !== 'TEXTAREA' && (alvo.tagName === 'CANVAS' || (alvo.closest && alvo.closest('.leaflet-pane, #document-container'))))
                ? docAlvoPre.querySelector('.clipboard-container textarea')
                : null;
            const alvoTextarea = (alvo.tagName === 'TEXTAREA') ? alvo : textareaCollabora;
            if (alvoTextarea) {
                if (!this.#ativo || (e && e.detail && e.detail > 1)) return false;
                setTimeout(() => {
                    try {
                        /* SEL-09: Garante que o textarea segue conectado e focado antes de alterar a selecao */
                        if (!alvoTextarea.isConnected || docAlvoPre.activeElement !== alvoTextarea) return;
                        if (alvoTextarea.selectionStart !== alvoTextarea.selectionEnd) return;
                        const idx = alvoTextarea.selectionStart;
                        const valor = alvoTextarea.value || '';
                        const spanSimbolo = this.localizarCampoSimbolosSobCursor(valor, idx);
                        if (spanSimbolo) {
                            alvoTextarea.setSelectionRange(spanSimbolo.inicio, spanSimbolo.fim);
                        }
                    } catch (_) { }
                }, textareaCollabora ? 35 : 10);
                return true;
            }

            if (!this.#ativo || this.#modo === 'desabilitado') return false;

            const clientX = e.clientX;
            const clientY = e.clientY;
            const detail = (e && typeof e.detail === 'number') ? e.detail : 1;
            const ctrlPressionado = Boolean(e && (e.ctrlKey || e.metaKey));
            const docAlvo = (alvo && alvo.ownerDocument) ? alvo.ownerDocument : document;
            const winAlvo = (docAlvo && docAlvo.defaultView) ? docAlvo.defaultView : window;

            const geometria = dependencias.geometria || (typeof window !== 'undefined' && window.JusGovGeometriaDOM ? new window.JusGovGeometriaDOM() : null);

            setTimeout(() => {
                try {
                    const selAtual = (winAlvo && typeof winAlvo.getSelection === 'function')
                        ? winAlvo.getSelection()
                        : window.getSelection();
                    if (selAtual && !selAtual.isCollapsed && selAtual.toString().trim().length > 0 && detail === 1) {
                        return;
                    }

                    let ponto = null;
                    if (selAtual && selAtual.rangeCount > 0 && selAtual.isCollapsed) {
                        const rNat = selAtual.getRangeAt(0);
                        if (rNat && rNat.startContainer) {
                            if (rNat.startContainer.nodeType === Node.TEXT_NODE) {
                                ponto = { no: rNat.startContainer, offset: rNat.startOffset };
                            } else if (rNat.startContainer.nodeType === Node.ELEMENT_NODE && rNat.startContainer.childNodes.length > 0) {
                                const idxFilho = Math.min(rNat.startOffset, rNat.startContainer.childNodes.length - 1);
                                let f = rNat.startContainer.childNodes[idxFilho];
                                while (f && f.nodeType === Node.ELEMENT_NODE && f.firstChild) {
                                    f = f.firstChild;
                                }
                                if (f && f.nodeType === Node.TEXT_NODE) {
                                    ponto = { no: f, offset: 0 };
                                }
                            }
                        }
                    }

                    if ((!ponto || !ponto.no) && geometria) {
                        ponto = geometria.obterPontoDoClique(clientX, clientY, docAlvo);
                    }
                    if (!ponto || !ponto.no) return;

                    const mapa = geometria ? geometria.construirMapaTextoBlocoComJanela(ponto.no, ponto.offset) : null;
                    if (!mapa || !mapa.texto) return;

                    const { texto, idxCursor } = mapa;
                    let rangeParaSelecionar = null;

                    const ativarSelecaoAvancada = (this.#modo === 'avancado') ||
                        (this.#modo === 'ctrl_avancado' && ctrlPressionado);

                    if (ativarSelecaoAvancada && dependencias.estagios) {
                        const { estagio1, estagio2, estagio3, estagio4, estagio5 } = dependencias.estagios;

                        if (detail >= 3 && estagio5) {
                            const resTriplo = estagio5.resolverSelecaoTriploClique(mapa, idxCursor) || estagio5.delimitarParagrafoLocalizado(texto, idxCursor);
                            if (resTriplo && geometria) {
                                rangeParaSelecionar = geometria.criarRangeDOMAPartirDeIndices(mapa, resTriplo.inicio, resTriplo.fim);
                            }
                        } else if (detail === 2) {
                            let resIndices = null;
                            if (estagio4) resIndices = estagio4.tentarExpandirDelimitadoresSimetricos(texto, idxCursor, true);
                            if (!resIndices && estagio2) resIndices = estagio2.tentarExpandirPadraoComposto(texto, idxCursor, true, true);
                            if (!resIndices && estagio2) resIndices = estagio2.tentarExpandirBlocoMaiusculasComQuebraSuave(texto, idxCursor);
                            if (!resIndices && estagio2) resIndices = estagio2.tentarExpandirBlocoFormatadoDestaque(mapa, idxCursor);
                            if (!resIndices && estagio3) {
                                resIndices = estagio3.expandirSentencaCompletaAtePonto(texto, idxCursor) || estagio3.expandirFraseAtePontuacaoEstagio3(texto, idxCursor);
                            }

                            if (resIndices && geometria) {
                                rangeParaSelecionar = geometria.criarRangeDOMAPartirDeIndices(mapa, resIndices.inicio, resIndices.fim);
                            }
                        } else {
                            const spanSimbolo = this.localizarCampoSimbolosSobCursor(texto, idxCursor);
                            if (spanSimbolo && geometria) {
                                rangeParaSelecionar = geometria.criarRangeDOMAPartirDeIndices(mapa, spanSimbolo.inicio, spanSimbolo.fim);
                            } else {
                                let resIndices = null;
                                if (estagio2) resIndices = estagio2.tentarExpandirPadraoComposto(texto, idxCursor, false, false);
                                if (!resIndices && estagio1) resIndices = estagio1.expandirUnidadeAtomicaEstagio1(texto, idxCursor);

                                if (resIndices && geometria) {
                                    rangeParaSelecionar = geometria.criarRangeDOMAPartirDeIndices(mapa, resIndices.inicio, resIndices.fim);
                                }
                            }
                        }
                    } else {
                        const spanSimbolo = this.localizarCampoSimbolosSobCursor(mapa.texto, mapa.idxCursor);
                        if (spanSimbolo && geometria) {
                            rangeParaSelecionar = geometria.criarRangeDOMAPartirDeIndices(mapa, spanSimbolo.inicio, spanSimbolo.fim);
                        }
                    }

                    if (rangeParaSelecionar && selAtual) {
                        selAtual.removeAllRanges();
                        selAtual.addRange(rangeParaSelecionar);
                    }
                } catch (_) { }
            }, 10);

            return true;
        }
    }

    Object.freeze(PlaceholdersMinutas.prototype);
    window.JusGovPlaceholdersMinutas = Object.freeze(PlaceholdersMinutas);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_minutas";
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
            origem: "src/mod-copia/copia-minutas.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
