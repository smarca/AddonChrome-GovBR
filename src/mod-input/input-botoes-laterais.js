/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Teclado e Mouse
- Origem: src/mod-input/input-botoes-laterais.js
- Hash: 7c2c99787999b0d04684756be4447100
- Sign: 4d8d605bd31e8ab68548ae8db70d5a6d8d4f99d914d937eaa552d6d930e596a2
- ============================================================================ */

/*
 * MÓDULO: Grupo 3 - TECLADO/MOUSE: Navegação por Teclado e Botões Laterais
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-input/input-botoes-laterais.js
 * - Classe Exportada: BotoesLateraisMouse (window.JusGovBotoesLateraisMouse)
 * - Métodos Públicos: processarEventoMouse(e), simularDisparo(numeroBotao), get/set ativo
 * - Canais IPC: chrome.runtime.sendMessage({ acao: 'TROCAR_GUIA_ULTIMA_ATIVA' | 'TROCAR_GUIA_PROXIMA' })
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.46, Seção 6.53, Seção 6.64, Seção 6.118 (BUG-48)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Captura e tratamento exclusivo dos botões físicos laterais do mouse (Botão 4: Voltar;
 *    Botão 5: Avançar) para permitir a alternância entre abas no navegador:
 *    - Botão 4 (Voltar): Alterna entre as duas guias usadas mais recentemente (ciclo ping-pong LRU).
 *    - Botão 5 (Avançar): Avança para a próxima aba aberta à direita no índice da janela.
 *    - Opera via comando direto da API nativa do Chrome neutralizando rigorosamente o retorno de
 *      histórico nativo da página em mousedown, mouseup, pointerdown e auxclick.
 * 2) CONTRATO POO E ENCAPSULAMENTO:
 *    Instancia a classe BotoesLateraisMouse com campos privados (#) e método público
 *    processarEventoMouse(evento). Blindagem contra exceções de DOM e desacoplamento via IPC.
 * 3) PASSOS DE RECONSTRUÇÃO DO ZERO (PSEUDOCÓDIGO INTERCALADO):
 *    Passo 1.1: Identificação rápida do botão através de event.button (3 para botão 4; 4 para botão 5)
 *               e máscara de bits event.buttons (8 para botão 4; 16 para botão 5).
 *    Passo 1.2: Neutralização imediata da propagação (preventDefault, stopPropagation e stopImmediatePropagation)
 *               em todas as fases de evento para impedir que o navegador execute a ação nativa de histórico voltar/avançar.
 *    Passo 1.3: Envio de mensagem assíncrona ao Service Worker (background.js) com as ações
 *               'TROCAR_GUIA_ULTIMA_ATIVA' (Botão 4) ou 'TROCAR_GUIA_PROXIMA' (Botão 5).
 *    Passo 1.4: Tratamento de tolerância a falhas caso o runtime do Chrome esteja indisponível.
 *
 * DOCUMENTAÇÃO COMPLEMENTAR:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 14 e 16)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Módulo mod-input)
 * - docs/03_BACKLOG_TAREFAS_E_FEATURES.md (Seção 6.46, 6.53 e 6.118 / BUG-48)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovBotoesLateraisMouse = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class BotoesLateraisMouse {
        #ativo = true;
        #ultimoDisparoTimestamp = 0;
        #intervaloMinimoDisparoMs = 80;

        /**
         * @param {Object} [opcoes={}]
         * @param {boolean} [opcoes.ativo=true] - Estado inicial de ativação do recurso
         * @param {number} [opcoes.intervaloMinimoDisparoMs=80] - Debounce mínimo entre cliques rápidos
         */
        constructor(opcoes = {}) {
            /* Passo 1.1: Inicialização defensiva de parâmetros */
            if (typeof opcoes.ativo === 'boolean') {
                this.#ativo = opcoes.ativo;
            }
            if (typeof opcoes.intervaloMinimoDisparoMs === 'number' && opcoes.intervaloMinimoDisparoMs >= 0) {
                this.#intervaloMinimoDisparoMs = opcoes.intervaloMinimoDisparoMs;
            }
        }

        /**
         * @returns {boolean} Se o monitoramento está ativado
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
         * Determina se o evento do mouse corresponde ao Botão Lateral 4 (Voltar / Aba Mais Recente)
         * @param {MouseEvent} e
         * @returns {boolean}
         */
        #ehBotao4Voltar(e) {
            /* Passo 1.2 / CI-08: Checagem padrao W3C (BrowserBack, button 3 ou bitmask 8 sem keyCode/which obsoletos) */
            if (!e) return false;
            if (e.type === 'keydown' || e.type === 'keyup') {
                return e.key === 'BrowserBack' || e.code === 'BrowserBack';
            }
            return e.button === 3 || (typeof e.buttons === 'number' && (e.buttons & 8) === 8);
        }

        /**
         * Determina se o evento do mouse corresponde ao Botão Lateral 5 (Avançar / Próxima Aba à Direita)
         * @param {MouseEvent} e
         * @returns {boolean}
         */
        #ehBotao5Avancar(e) {
            /* Passo 1.3 / CI-08: Checagem padrao W3C (BrowserForward, button 4 ou bitmask 16 sem keyCode/which obsoletos) */
            if (!e) return false;
            if (e.type === 'keydown' || e.type === 'keyup') {
                return e.key === 'BrowserForward' || e.code === 'BrowserForward';
            }
            return e.button === 4 || (typeof e.buttons === 'number' && (e.buttons & 16) === 16);
        }

        /**
         * Processa o evento de mouse e despacha a troca de guias caso corresponda aos botões laterais
         * @param {MouseEvent} e
         * @returns {boolean} True se o evento foi interceptado e tratado; False caso contrário
         */
        processarEventoMouse(e) {
            /* Passo 2.1: Guarda de ativação e integridade do evento */
            const ehEventoTecladoBotao = Boolean(e && (e.type === 'keydown' || e.type === 'keyup'));
            if (!this.#ativo || !e || (!ehEventoTecladoBotao && typeof e.button !== 'number')) {
                return false;
            }

            const ehVoltar = this.#ehBotao4Voltar(e);
            const ehAvancar = this.#ehBotao5Avancar(e);

            if (!ehVoltar && !ehAvancar) {
                return false;
            }

            /* Passo 2.2: Cancelamento absoluto de propagação e ação nativa do navegador */
            try {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            } catch (_) { }

            /* Em eventos de soltura (up) ou auxclick, apenas neutralizamos a ação nativa e encerramos */
            if (e.type === 'mouseup' || e.type === 'pointerup' || e.type === 'keyup' || e.type === 'auxclick') {
                return true;
            }

            /* Passo 2.3: Debounce de proteção contra múltiplos disparos mecânicos de hardware */
            const agora = Date.now();
            if (agora - this.#ultimoDisparoTimestamp < this.#intervaloMinimoDisparoMs) {
                return true;
            }
            this.#ultimoDisparoTimestamp = agora;

            /* Passo 2.4 (FEAT-29 / BUG-56): Despacho de ação para Botão 4 e Botão 5 via API nativa chrome.tabs.update.
             * Botão 4 sem Ctrl: Alterna entre as duas abas mais recentes (LRU ping-pong).
             * Botão 4 com Ctrl: Retrocede continuamente para a guia anterior à esquerda.
             * Botão 5: Avança para a próxima aba aberta à direita. */
            const payload = (ehVoltar && e.ctrlKey)
                ? { acao: 'navegarAba', direcao: 'anterior' }
                : { acao: ehVoltar ? 'TROCAR_GUIA_ULTIMA_ATIVA' : 'TROCAR_GUIA_PROXIMA' };
            try {
                if (typeof window !== 'undefined' && window.__JUSGOV_AUDITORIA_EM_CURSO__) return true;
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const promessa = ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('input', payload);
                    if (promessa && typeof promessa.catch === 'function') {
                        promessa.catch(() => { });
                    }
                }
            } catch (_) { }

            return true;
        }

        /**
         * Executa o teste de diagnóstico simulando os botões laterais
         * @param {number} numeroBotao - 4 para voltar/última recente, 5 para avançar/próxima à direita
         * @returns {{ ok: boolean, acao: string }}
         */
        simularDisparo(numeroBotao) {
            if (!this.#ativo) {
                return { ok: false, acao: 'INATIVO' };
            }
            const acao = (numeroBotao === 4 ? 'TROCAR_GUIA_ULTIMA_ATIVA' : 'TROCAR_GUIA_PROXIMA');
            return { ok: true, acao };
        }
    }

    Object.freeze(BotoesLateraisMouse.prototype);
    return Object.freeze(BotoesLateraisMouse);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "input_botoes_laterais";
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
            origem: "src/mod-input/input-botoes-laterais.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
