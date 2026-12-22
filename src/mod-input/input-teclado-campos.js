/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Teclado e Mouse
- Origem: src/mod-input/input-teclado-campos.js
- Hash: 0de3f6f2c0971d0d31738e3fceb8fd0f
- Sign: 95c486007059c2647a78ead05a1a3f34a0e082c3ac7f8551f58bf14bf6c651e3
- ============================================================================ */

/*
 * MÓDULO: Grupo 3 - TECLADO/MOUSE: Navegação por Teclado e Botões Laterais
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-input/input-teclado-campos.js
 * - Classe Exportada: NavegacaoTecladoCampos (window.JusGovNavegacaoTecladoCampos)
 * - Métodos Públicos: navegarParaCampo(inputAtual, direcao), tratarEventoTeclado(e), get/set ativo
 * - Eventos DOM: keydown (ArrowUp / ArrowDown em <input> editáveis visíveis)
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.64 (duck-typing cross-realm nodeType===1 && tagName==='INPUT')
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Permite a navegação fluida por teclado entre campos de entrada de formulários (<input>),
 *    utilizando as teclas Seta para Cima (↑) e Seta para Baixo (↓) para avançar ou retroceder
 *    o foco, selecionando todo o conteúdo do campo ao focar para agilizar a digitação e conferência.
 * 2) CONTRATO POO E ENCAPSULAMENTO:
 *    Instancia a classe NavegacaoTecladoCampos com campos privados (#) e métodos
 *    tratarEventoTeclado(evento) e navegarParaProximoCampo(inputAtual, direcao).
 * 3) PASSOS DE RECONSTRUÇÃO DO ZERO (PSEUDOCÓDIGO INTERCALADO):
 *    Passo 1.1: Identificação de evento keydown com teclas ArrowUp / ArrowDown em campo <input>.
 *    Passo 1.2: Coleta de todos os inputs visíveis, habilitados e editáveis do mesmo formulário ou container.
 *    Passo 1.3: Cálculo do índice relativo (anterior ou próximo) e aplicação de foco com .select().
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
        raiz.JusGovNavegacaoTecladoCampos = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class NavegacaoTecladoCampos {
        #ativo = true;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=true] - Se a navegação por setas está ativada
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.ativo === 'boolean') {
                this.#ativo = opcoes.ativo;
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
         * Verifica se o elemento é um input passível de navegação por setas.
         * Emprega duck-typing cross-realm (nodeType === 1 e tagName === 'INPUT') em vez de
         * instanceof HTMLInputElement para suportar subframes/iframes (Seção 6.64 / BUG-08).
         * @param {HTMLElement} el
         * @returns {boolean}
         */
        #ehInputNavegavel(el) {
            if (!el || el.nodeType !== 1 || !el.tagName || el.tagName.toUpperCase() !== 'INPUT') return false;
            if (el.disabled || el.readOnly) return false;
            const tipo = (el.type || 'text').toLowerCase();
            const tiposPermitidos = ['text', 'search', 'tel', 'url', 'email', 'number'];
            return tiposPermitidos.includes(tipo);
        }

        /**
         * Localiza todos os campos de texto válidos no escopo do documento ou formulário
         * @param {HTMLElement} inputOrigem
         * @returns {HTMLInputElement[]}
         */
        #obterCamposCandidatos(inputOrigem) {
            /* Passo 1.2: Coleta de todos os inputs visíveis, habilitados e editáveis do mesmo formulário ou container */
            const doc = (inputOrigem && inputOrigem.ownerDocument) || (typeof document !== 'undefined' ? document : null);
            const container = (inputOrigem && inputOrigem.form) || (inputOrigem && typeof inputOrigem.closest === 'function' && inputOrigem.closest('#containerLinhasEntradaDemo, table, form, .cartao, .container, main, body')) || (doc && doc.body);
            if (!container || typeof container.querySelectorAll !== 'function') return [];
            const todos = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([disabled]):not([readonly])'));
            /* CI-06: Usa fast-path nativo checkVisibility antes de consultar geometria */
            return todos.filter((el) => {
                if (!this.#ehInputNavegavel(el)) return false;
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.elementoVisivelNativo === 'function') {
                    return JusGovBaseModulo.elementoVisivelNativo(el);
                }
                if (typeof el.checkVisibility === 'function') {
                    try { if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; } catch (_) { }
                }
                return el.offsetParent !== null || (typeof el.getClientRects === 'function' && el.getClientRects().length > 0);
            });
        }

        /**
         * Move o foco para o próximo campo ou campo anterior
         * @param {HTMLInputElement} inputAtual
         * @param {number} direcao - 1 para avançar (ArrowDown), -1 para retroceder (ArrowUp)
         * @returns {boolean} True se o foco foi alterado
         */
        navegarParaCampo(inputAtual, direcao) {
            if (!this.#ativo || !this.#ehInputNavegavel(inputAtual)) {
                return false;
            }

            const candidatos = this.#obterCamposCandidatos(inputAtual);
            if (candidatos.length <= 1) return false;

            const idxAtual = candidatos.indexOf(inputAtual);
            if (idxAtual === -1) return false;

            let novoIdx = idxAtual + (direcao > 0 ? 1 : -1);
            if (novoIdx < 0) novoIdx = candidatos.length - 1;
            if (novoIdx >= candidatos.length) novoIdx = 0;

            const alvo = candidatos[novoIdx];
            if (alvo) {
                try {
                    alvo.focus();
                    /* Prioridade nativa Blink via execCommand('selectAll'):
                     * Comando antigo (mantido como fallback): alvo.select(); */
                    const docAlvo = alvo.ownerDocument || (typeof document !== 'undefined' ? document : null);
                    let selecionouNativo = false;
                    try {
                        if (docAlvo && typeof docAlvo.execCommand === 'function') {
                            selecionouNativo = Boolean(docAlvo.execCommand('selectAll', false, null));
                        }
                    } catch (_) { }
                    if (!selecionouNativo && typeof alvo.select === 'function') {
                        alvo.select();
                    }
                    return true;
                } catch (_) { }
            }

            return false;
        }

        /**
         * Trata o evento keydown em inputs
         * @param {KeyboardEvent} e
         * @returns {boolean} True se o evento foi interceptado
         */
        tratarEventoTeclado(e) {
            if (!this.#ativo || !e) return false;
            /* CI-06: Preserva Shift+Seta (selecao textual) e demais modificadores */
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;

            const tecla = e.key;
            if (tecla !== 'ArrowDown' && tecla !== 'ArrowUp' && tecla !== 'Down' && tecla !== 'Up') {
                return false;
            }

            const alvo = e.target;
            if (!this.#ehInputNavegavel(alvo)) return false;
            /* CI-06: Preserva navegacao por setas em campos combobox, autocomplete ou datalist (ex.: PJe) */
            if (alvo.hasAttribute && (
                alvo.getAttribute('role') === 'combobox' ||
                alvo.hasAttribute('aria-autocomplete') ||
                alvo.getAttribute('aria-expanded') === 'true' ||
                alvo.hasAttribute('list')
            )) {
                return false;
            }

            const direcao = (tecla === 'ArrowDown' || tecla === 'Down') ? 1 : -1;
            const sucesso = this.navegarParaCampo(alvo, direcao);

            if (sucesso) {
                try {
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                } catch (_) { }
                return true;
            }

            return false;
        }
    }

    Object.freeze(NavegacaoTecladoCampos.prototype);
    return Object.freeze(NavegacaoTecladoCampos);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "input_teclado_campos";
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
            origem: "src/mod-input/input-teclado-campos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
