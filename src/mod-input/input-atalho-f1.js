/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Teclado e Mouse
- Origem: src/mod-input/input-atalho-f1.js
- Hash: 5b74deaeba350bd90ed8850743202b37
- Sign: 5ed8f98476ecd62c85034c05cf1eb67968ba6639c23a93b81acc7e608ccf39d8
- ============================================================================ */

/*
 * MÓDULO: Grupo 3 - TECLADO/MOUSE: Navegação por Teclado e Botões Laterais
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-input/input-atalho-f1.js
 * - Classe Exportada: AtalhoF1Gemini (window.JusGovAtalhoF1Gemini)
 * - Métodos Públicos: obterPromptFormatado(texto), montarUrlGemini(texto), tratarEventoTeclado(e, textoPreviamenteSelecionado), get/set ativo, get/set promptPadrao
 * - Canais IPC: chrome.runtime.sendMessage({ acao: 'ABRIR_PAINEL_F1_GEMINI', texto })
 * - Variáveis Globais Lidas: window.__JUSGOV_ULTIMO_CLIPBOARD__ (fallback de seleção)
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.47 (suporte duplo {{TEXTO}} e {SELECAO}), Seção 6.64 (blindagem POO)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Captura do atalho de teclado F1 (keydown) para acionar o assistente de inteligência artificial.
 *    Ao ser acionado sobre uma seleção ativa ou texto em foco, envia mensagem assíncrona ao
 *    Service Worker para abrir ou focar a aba do Google Gemini e pré-preencher o comando estruturado
 *    substituindo {{TEXTO}} pelo texto selecionado, sem sobrescrever o clipboard do usuário.
 * 2) CONTRATO POO E ENCAPSULAMENTO:
 *    Instancia a classe AtalhoF1Gemini com campos privados (#) e método público
 *    tratarEventoTeclado(evento, textoSelecionadoOpcional).
 * 3) PASSOS DE RECONSTRUÇÃO DO ZERO (PSEUDOCÓDIGO INTERCALADO):
 *    Passo 1.1: Checagem estrita de e.key === 'F1' e guarda de ativação.
 *    Passo 1.2: Cancelamento de preventDefault para suprimir a Ajuda nativa do Windows/Chrome.
 *    Passo 1.3: Extração do texto selecionado no DOM via window.getSelection().
 *    Passo 1.4: Despacho de mensagem para background.js ({ acao: 'ABRIR_PAINEL_F1_GEMINI', texto }).
 *
 * DOCUMENTAÇÃO COMPLEMENTAR:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 14 e 16)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovAtalhoF1Gemini = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class AtalhoF1Gemini {
        #ativo = true;
        #promptPadrao = "'{{TEXTO}}' :  [SE_NORMATIVO] Transcrever os normativos aplicaveis; [SE_TEXTO_COMUM] Identificar e transcrever de forma condensada as leis aplicaveis ao caso e aplica-las a frase; Explicar de forma sucinta e bem condensada; Apontar jurisprudencias superiores a respeito;";
        #ultimoDisparoTimestamp = 0;
        #intervaloMinimoDisparoMs = 300;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=true]
         * @param {string} [opcoes.promptPadrao]
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.ativo === 'boolean') {
                this.#ativo = opcoes.ativo;
            }
            if (typeof opcoes.promptPadrao === 'string' && opcoes.promptPadrao.trim().length > 0) {
                this.#promptPadrao = opcoes.promptPadrao;
            }
        }

        /**
         * @returns {boolean}
         */
        get ativo() {
            return this.#ativo;
        }

        /**
         * @param {boolean} valor
         */
        set ativo(valor) {
            this.#ativo = Boolean(valor);
        }

        /**
         * @returns {string}
         */
        get promptPadrao() {
            return this.#promptPadrao;
        }

        /**
         * @param {string} valor
         */
        set promptPadrao(valor) {
            if (typeof valor === 'string' && valor.trim().length > 0) {
                this.#promptPadrao = valor;
            }
        }

        /**
         * Retorna o prompt formatado substituindo os marcadores {{TEXTO}} ou {SELECAO}
         * de forma determinística e sem acoplamento ao DOM externo.
         * O porquê (Seção 6.47): O contrato padrão do storage e da Central de Opções utiliza
         * o marcador '{{TEXTO}}', enquanto suítes de homologação legadas também empregam
         * '{SELECAO}'. Suportar ambos preserva retrocompatibilidade total em 100% dos fluxos.
         * @param {string} [texto=""]
         * @returns {string}
         */
        /* CI-07: Usa callback () => limpo para evitar interpretacao de padroes especiais ($&, $', $$) em valores como "R$ 1.500,00" */
        obterPromptFormatado(texto = '') {
            const limpo = String(texto || '').trim();
            if (this.#promptPadrao.includes('{{TEXTO}}')) {
                return this.#promptPadrao.replace(/\{\{TEXTO\}\}/g, () => limpo);
            }
            if (this.#promptPadrao.includes('{SELECAO}')) {
                return this.#promptPadrao.replace(/\{SELECAO\}/g, () => limpo);
            }
            return (this.#promptPadrao + ' ' + limpo).trim();
        }

        /**
         * Monta a URL de busca direta no Google Gemini
         * @param {string} [texto=""]
         * @returns {string}
         */
        montarUrlGemini(texto = '') {
            const prompt = this.obterPromptFormatado(texto);
            return 'https://gemini.google.com/app?q=' + encodeURIComponent(prompt);
        }

        /**
         * Trata o evento keydown para a tecla F1
         * @param {KeyboardEvent} e
         * @param {string} [textoPreviamenteSelecionado=""]
         * @returns {boolean} True se o atalho F1 foi tratado
         */
        tratarEventoTeclado(e, textoPreviamenteSelecionado = '') {
            /* Passo 1.1: Checagem estrita de e.key === 'F1' e guarda de ativação */
            if (!this.#ativo || !e) return false;
            if (e.key !== 'F1') return false;

            /* Passo 1.2: Cancela o popup nativo de Ajuda do Chrome/Windows */
            try {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
            } catch (_) { }

            const agora = Date.now();
            if (agora - this.#ultimoDisparoTimestamp < this.#intervaloMinimoDisparoMs) {
                return true;
            }
            this.#ultimoDisparoTimestamp = agora;

            /* Passo 1.3 / CI-07: Captura selecao ativa em <input>/<textarea> e na selecao DOM */
            let texto = textoPreviamenteSelecionado;
            if (!texto && typeof document !== 'undefined' && document.activeElement) {
                try {
                    const atv = document.activeElement;
                    const tagAtv = atv.tagName ? atv.tagName.toUpperCase() : '';
                    if ((tagAtv === 'INPUT' || tagAtv === 'TEXTAREA') && typeof atv.selectionStart === 'number' && typeof atv.selectionEnd === 'number' && atv.selectionEnd > atv.selectionStart) {
                        texto = String(atv.value || '').slice(atv.selectionStart, atv.selectionEnd).trim();
                    }
                } catch (_) { }
            }
            if (!texto && typeof window !== 'undefined' && window.getSelection) {
                try {
                    const sel = window.getSelection();
                    texto = sel ? sel.toString().trim() : '';
                } catch (_) { }
            }

            /* Se não houver seleção na janela, recorre ao buffer da última cópia em memória */
            if (!texto && typeof window !== 'undefined' && window.__JUSGOV_ULTIMO_CLIPBOARD__) {
                texto = typeof window.__JUSGOV_ULTIMO_CLIPBOARD__ === 'string'
                    ? window.__JUSGOV_ULTIMO_CLIPBOARD__
                    : (window.__JUSGOV_ULTIMO_CLIPBOARD__.texto || window.__JUSGOV_ULTIMO_CLIPBOARD__.txt || '');
            }

            /* Passo 1.4: Despacha a mensagem ao service worker para abrir o Gemini */
            try {
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('input', {
                        acao: 'ABRIR_PAINEL_F1_GEMINI',
                        texto: texto || ''
                    }).catch(() => { });
                }
            } catch (_) { }

            return true;
        }
    }

    Object.freeze(AtalhoF1Gemini.prototype);
    return Object.freeze(AtalhoF1Gemini);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "input_atalho_f1";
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
            origem: "src/mod-input/input-atalho-f1.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
