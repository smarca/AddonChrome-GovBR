/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/copia-estagio6.js
- Hash: 7ab030de0028be878fca73f2a4470686
- Sign: 0ec4497998147c6b941e1ab5e7fe746506f384f52b6e8d37111ca0f1956911b6
- ============================================================================ */

/*
 * CLASSE: EstagioTabelas
 * 
 * @MAPA-IA:
 * - Arquivo: src/mod-copia/copia-estagio6.js
 * - Classe Exportada: EstagioTabelas (window.JusGovEstagioTabelas)
 * - Métodos Públicos: isCelulaTabelaDadosLeitura(el), obterLinhaTabelaAncestral(el), obterCelulaTabelaAncestral(el), acumularSelecaoTabela(celulaOuLinha, modo, modoBaralhoShift), get/set acumulador
 * - Dependências Injetadas: window.JusGovAcumuladorInstancia (AcumuladorCopia)
 * - Regras / Seções: Regra 2.6 (Estágio 6 - células de leitura vs controles), ADR-004, Seção 6.64 (blindagem POO)
 * 
 * FINALIDADE:
 * Implementação do Estágio 6 do Motor de Expansão Contextual:
 * - Seleção inteligente e estruturada em Tabelas de Dados (`<table>`, `<tr>`, `<td>`, `<th>`).
 * - Distinção precisa entre células de leitura de dados e controles interativos embutidos (botões, links).
 * - Integração nativa com o Acumulador de Cópia (`copia-acumulador.js`):
 *   * Modo Coluna: Alt + Clique no cabeçalho ou célula acumula a coluna vertical inteira.
 *   * Modo Linha: Alt + Clique na linha acumula o registro horizontal completo formatado.
 *   * Modo Baralho com Shift (ordem cronológica de clique) vs. Ordem Crescente Natural do documento.
 * 
 * REGRAS DE NEGÓCIO E PORQUÊS:
 * 1. Células de dados de tabelas (ex: extratos previdenciários CNIS, cálculos de liquidação,
 *    tabelas de custas) mantêm a seleção ativa no DOM para conferência visual.
 * 2. Se a célula contiver um botão de ação rápida (ex: ícone de exclusão ou edição no PJe),
 *    o clique prioritário não deve ser interceptado como seleção de texto puro.
 *
 * RECONSTRUÇÃO CLEAN-ROOM (INVARIANTE E ALGORITMO DE 3 PASSOS):
 * - INVARIANTE CRÍTICA: Nunca selecionar célula/linha se o alvo ou qualquer ancestral
 *   até o container `td, th, [role="cell"], [role="gridcell"], .rich-table-cell` for
 *   BUTTON, A, INPUT, SELECT, TEXTAREA, LABEL ou possuir `role="button"|"link"`.
 * - PASSO 1 (`isCelulaTabelaDadosLeitura`): Partir de `parentElement` se TEXT_NODE;
 *   localizar ancestral via `.closest(...)`; percorrer até `celula` bloqueando interativos.
 * - PASSO 2 (`obterLinhaTabelaAncestral` / `obterCelulaTabelaAncestral`): Mapear linha
 *   (`tr, [role="row"]`) ou célula para delimitação de eixo horizontal/vertical.
 * - PASSO 3 (`acumularSelecaoTabela`): Delegar ao Acumulador a coleta da coluna inteira
 *   (por `cellIndex`) ou linha completa, respeitando `modoBaralhoShift` (FIFO vs DOM order).
 * 
 * DOCUMENTAÇÃO RELACIONADA:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Regra 2.6: Estágio 6 - Tabelas e Acumulador)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Seção 3.6: Estágio 6 e Acumulador)
 * - docs/05_DECISOES_ARQUITETURAIS_ADR.md (ADR-004: Modularização em Classes POO)
 */

(function () {
    'use strict';

    if (typeof window !== 'undefined' && window.JusGovEstagioTabelas) {
        return;
    }

    class EstagioTabelas {
        #acumulador;

        constructor(acumulador = null) {
            this.#acumulador = acumulador || (typeof window !== 'undefined' && window.JusGovAcumuladorInstancia ? window.JusGovAcumuladorInstancia : null);
        }

        get acumulador() {
            return this.#acumulador;
        }

        set acumulador(instancia) {
            this.#acumulador = instancia;
        }

        /**
         * Identifica se um elemento DOM reside dentro de uma célula de tabela de dados de leitura legítima.
         */
        isCelulaTabelaDadosLeitura(el) {
            if (!el) return false;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return false;

            const tagBase = (base.tagName || '').toUpperCase();
            if (
                tagBase === 'BUTTON' || tagBase === 'A' || tagBase === 'INPUT' ||
                tagBase === 'SELECT' || tagBase === 'TEXTAREA' || tagBase === 'LABEL'
            ) {
                return false;
            }
            if (base.getAttribute && (base.getAttribute('role') === 'button' || base.getAttribute('role') === 'link')) {
                return false;
            }

            const celula = (typeof base.closest === 'function')
                ? base.closest('td, th, [role="cell"], [role="gridcell"], .rich-table-cell')
                : null;
            if (!celula) return false;

            let curr = base;
            while (curr && curr !== celula) {
                if (curr.nodeType === Node.ELEMENT_NODE) {
                    const t = (curr.tagName || '').toUpperCase();
                    if (t === 'BUTTON' || t === 'A' || t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA' || t === 'LABEL') {
                        return false;
                    }
                    const r = (curr.getAttribute && curr.getAttribute('role')) || '';
                    if (r === 'button' || r === 'link') {
                        return false;
                    }
                }
                curr = curr.parentElement;
            }

            return true;
        }

        /**
         * Localiza a linha `<tr>` ancestral de uma célula ou elemento.
         */
        obterLinhaTabelaAncestral(el) {
            if (!el) return null;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return null;
            /* EST-05: Alinha com tabelas RichFaces PJe 1.x */
            return (typeof base.closest === 'function') ? base.closest('tr, [role="row"], .rich-table-row') : null;
        }

        /**
         * Localiza a célula `<td>`/`<th>` ancestral de um elemento.
         */
        obterCelulaTabelaAncestral(el) {
            if (!el) return null;
            const base = (el.nodeType === Node.TEXT_NODE) ? el.parentElement : el;
            if (!base) return null;
            /* EST-05: Paridade integral com isCelulaTabelaDadosLeitura (.rich-table-cell) */
            return (typeof base.closest === 'function') ? base.closest('td, th, [role="cell"], [role="gridcell"], .rich-table-cell') : null;
        }

        /**
         * Acumula seleção de coluna ou linha de tabela no módulo acumulador.
         */
        acumularSelecaoTabela(celulaOuLinha, modo = 'COLUNA', modoBaralhoShift = false) {
            if (!this.#acumulador || typeof this.#acumulador.acumularSelecaoTabelaPorColunasOuLinhas !== 'function') {
                return false;
            }
            return this.#acumulador.acumularSelecaoTabelaPorColunasOuLinhas(celulaOuLinha, modo, modoBaralhoShift);
        }
    }

    Object.freeze(EstagioTabelas.prototype);
    window.JusGovEstagioTabelas = Object.freeze(EstagioTabelas);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "copia_estagio6";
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
            origem: "src/mod-copia/copia-estagio6.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
