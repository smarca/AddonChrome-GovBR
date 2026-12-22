/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-ui-autoaprendizado.js
- Hash: f8cf13c197eed31053ec2b9428f8599a
- Sign: ca9fd75cdf802b6d1343233c82a45bf4dbebe2d9e35d5ea9ed0165520e025b57
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-ui-autoaprendizado.js
 * - Classe Exportada: JusGovUiAutoAprendizado (UMD/IIFE)
 * - Responsabilidade: Motor reutilizável de Interface Adaptativa (Self-Learning UI)
 *   para o Studio e demais painéis da extensão (preservando intactos o Minipopup
 *   do botão da extensão e o Seletor XPath Ctrl+Alt+Shift).
 *   Implementa:
 *   1) Separação Coleta vs. Aplicação (Princípio da Menor Surpresa: coleta contínua
 *      silenciosa, aplicação assíncrona apenas entre sessões/reloads);
 *   2) Amortecimento (Damping) com Exponential Moving Average (EMA) + Limiar de
 *      consistência (>= 3 usos/dia em >= 4 dias distintos);
 *   3) Proteção de Controles Críticos (nunca movidos ou ocultados);
 *   4) Soberania do Usuário (fixar layout manualmente, pausar, reverter padrão)
 *      e Transparência (dicas explicativas);
 *   5) Persistência resiliente com fallback estático e sincronização cross-tab.
 * - Referências: ADR-017, ARQ-36, ARQ-37, TB-09.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovUiAutoAprendizado = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CHAVE_STORAGE = 'jusgovUiAutoAprendizadoV1';
    const CONTROLES_CRITICOS_IMUTAVEIS = Object.freeze(new Set([
        'voltar', 'salvar', 'online', 'testar', 'configuracoes', 'fechar', 'sair', 'parar'
    ]));

    function hojeChaveDia() {
        const d = new Date();
        const p = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }

    /**
     * Motor resiliente de Autoaprendizado de Interfaces com EMA, Limiar, Soberania e Fallback.
     */
    class JusGovUiAutoAprendizado {
        constructor(opcoes = {}) {
            this._escopo = String(opcoes.escopo || 'studio');
            this._alfaEma = Number(opcoes.alfaEma || 0.35);
            this._limiarCliquesDia = Number(opcoes.limiarCliquesDia || 3);
            this._limiarDiasConsistencia = Number(opcoes.limiarDiasConsistencia || 4);
            this._padraoLayout = Object.assign({
                nivelDetalhe: 'sintese',
                tudoExpandido: false,
                orientacao: 'horizontal'
            }, (opcoes && opcoes.padraoLayout && typeof opcoes.padraoLayout === 'object') ? opcoes.padraoLayout : {});
            this._estado = this._criarEstadoPadraoFabrica();
            /* Snapshot congelado no início da sessão: garante o Princípio da Menor Surpresa */
            this._snapshotSessao = null;
            this._timerPersistencia = null;
            this._inicializado = false;
            this._vincularSyncEntreAbas();
        }

        _criarEstadoPadraoFabrica() {
            return {
                versao: 1,
                ativo: true,
                fixadoManual: false,
                preferenciasLayout: Object.assign({}, this._padraoLayout || {
                    nivelDetalhe: 'sintese',
                    tudoExpandido: false,
                    orientacao: 'horizontal'
                }),
                metricasPorItem: {},
                itensPromovidos: [],
                atualizadoEm: Date.now()
            };
        }

        /**
         * Carrega estado salvo com fallback estático imediato caso o JSON esteja corrompido.
         */
        async carregar() {
            try {
                let bruto = null;
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const st = await chrome.storage.local.get([CHAVE_STORAGE]).catch(() => ({}));
                    bruto = st && st[CHAVE_STORAGE] && st[CHAVE_STORAGE][this._escopo];
                } else if (typeof localStorage !== 'undefined') {
                    const txt = localStorage.getItem(`${CHAVE_STORAGE}_${this._escopo}`);
                    if (txt) bruto = JSON.parse(txt);
                }
                if (bruto && typeof bruto === 'object' && bruto.metricasPorItem) {
                    this._estado = Object.assign(this._criarEstadoPadraoFabrica(), bruto);
                    this._estado.preferenciasLayout = Object.assign(
                        this._criarEstadoPadraoFabrica().preferenciasLayout,
                        bruto.preferenciasLayout || {}
                    );
                } else {
                    this._estado = this._criarEstadoPadraoFabrica();
                }
            } catch (_) {
                /* Camada de fallback estático garantindo layout íntegro */
                this._estado = this._criarEstadoPadraoFabrica();
            }

            /* Congela o snapshot estrutural para esta sessão (aplicação assíncrona entre sessões) */
            this._recalcularPromovidosNosBastidores();
            this._snapshotSessao = ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : structuredClone)({
                ativo: this._estado.ativo,
                fixadoManual: this._estado.fixadoManual,
                itensPromovidos: this._estado.itensPromovidos.slice()
            });
            this._inicializado = true;
            return this.obterPreferenciasLayout();
        }

        /**
         * Registra interação do usuário de forma silenciosa (Coleta contínua).
         * Nunca altera o layout da sessão corrente (Princípio da Menor Surpresa).
         */
        registrarUso(itemId, duracaoMs = 0) {
            const id = String(itemId || '').trim();
            if (!id || !this._estado.ativo || this._estado.fixadoManual) return false;
            if (CONTROLES_CRITICOS_IMUTAVEIS.has(id.toLowerCase())) return false;

            const dia = hojeChaveDia();
            const reg = this._estado.metricasPorItem[id] || {
                totalCliques: 0,
                emaPeso: 0,
                diasPorData: {},
                ultimoUsoTs: 0,
                tempoTotalMs: 0
            };

            reg.totalCliques++;
            reg.diasPorData[dia] = Number(reg.diasPorData[dia] || 0) + 1;
            reg.tempoTotalMs = Number(reg.tempoTotalMs || 0) + Math.max(0, Number(duracaoMs) || 0);
            reg.ultimoUsoTs = Date.now();

            /* Mantém janela de 14 dias para amortecimento temporal */
            const chavesDias = Object.keys(reg.diasPorData).sort();
            if (chavesDias.length > 14) {
                chavesDias.slice(0, chavesDias.length - 14).forEach((kAnt) => { delete reg.diasPorData[kAnt]; });
            }

            /* Exponential Moving Average (EMA) equilibrando uso recente e consistência histórica */
            const valorDiaAtual = Number(reg.diasPorData[dia] || 1);
            reg.emaPeso = Number(((this._alfaEma * valorDiaAtual) + ((1 - this._alfaEma) * Number(reg.emaPeso || 0))).toFixed(3));

            this._estado.metricasPorItem[id] = reg;
            this._recalcularPromovidosNosBastidores();
            this._agendarPersistencia();
            return true;
        }

        /**
         * Atualiza lista interna de itens promovidos somente quando atingem o limiar de consistência
         * (ex.: >= 3 usos/dia em >= 4 dias distintos). Só entra em vigor na próxima sessão.
         */
        _recalcularPromovidosNosBastidores() {
            const elegiveis = [];
            Object.keys(this._estado.metricasPorItem || {}).forEach((id) => {
                if (CONTROLES_CRITICOS_IMUTAVEIS.has(id.toLowerCase())) return;
                const m = this._estado.metricasPorItem[id];
                if (!m || !m.diasPorData) return;
                const diasQualificados = Object.values(m.diasPorData).filter((qtd) => Number(qtd) >= this._limiarCliquesDia).length;
                if (diasQualificados >= this._limiarDiasConsistencia) {
                    elegiveis.push({ id, emaPeso: Number(m.emaPeso || 0), diasQualificados });
                }
            });
            elegiveis.sort((a, b) => b.emaPeso - a.emaPeso);
            this._estado.itensPromovidos = elegiveis.map((e) => e.id);
        }

        /**
         * Verifica se um item tem destaque adaptativo ativo na sessão atual (baseado no snapshot congelado).
         */
        itemPromovidoNaSessao(itemId) {
            const snap = this._snapshotSessao;
            if (!snap || !snap.ativo || snap.fixadoManual) return false;
            return Array.isArray(snap.itensPromovidos) && snap.itensPromovidos.includes(String(itemId || ''));
        }

        obterDicaTransparencia(itemId) {
            if (!this.itemPromovidoNaSessao(itemId)) return '';
            return 'Destacado com base no seu uso recente (autoaprendizado). Use o botão 🧠 no cabeçalho para fixar ou reverter.';
        }

        obterPreferenciasLayout() {
            return Object.assign({}, this._estado.preferenciasLayout);
        }

        salvarPreferenciaLayout(patch = {}) {
            this._estado.preferenciasLayout = Object.assign({}, this._estado.preferenciasLayout, patch || {});
            this._agendarPersistencia();
            return this.obterPreferenciasLayout();
        }

        /**
         * Soberania do Usuário: alterna ciclicamente modo Auto -> Fixado Manual -> Padrão de Fábrica.
         */
        obterModoControle() {
            if (this._estado.fixadoManual) return 'fixado';
            return this._estado.ativo ? 'auto' : 'pausado';
        }

        definirFixadoManual(fixar = true) {
            this._estado.fixadoManual = Boolean(fixar);
            if (this._snapshotSessao) this._snapshotSessao.fixadoManual = this._estado.fixadoManual;
            this._agendarPersistencia();
            return this.obterModoControle();
        }

        resetarParaPadraoFabrica() {
            this._estado = this._criarEstadoPadraoFabrica();
            this._snapshotSessao = { ativo: true, fixadoManual: false, itensPromovidos: [] };
            this._agendarPersistencia(true);
            return this.obterPreferenciasLayout();
        }

        _agendarPersistencia(imediato = false) {
            if (this._timerPersistencia) clearTimeout(this._timerPersistencia);
            const gravar = () => {
                this._estado.atualizadoEm = Date.now();
                try {
                    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                        chrome.storage.local.get([CHAVE_STORAGE], (st) => {
                            const mapa = Object.assign({}, (st && st[CHAVE_STORAGE]) || {});
                            mapa[this._escopo] = this._estado;
                            chrome.storage.local.set({ [CHAVE_STORAGE]: mapa }).catch?.(() => { });
                        });
                    } else if (typeof localStorage !== 'undefined') {
                        localStorage.setItem(`${CHAVE_STORAGE}_${this._escopo}`, JSON.stringify(this._estado));
                    }
                } catch (_) { }
            };
            if (imediato) gravar();
            else this._timerPersistencia = setTimeout(gravar, 450);
        }

        _vincularSyncEntreAbas() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                    chrome.storage.onChanged.addListener((changes, area) => {
                        if (area !== 'local' || !changes[CHAVE_STORAGE]) return;
                        const novo = changes[CHAVE_STORAGE].newValue && changes[CHAVE_STORAGE].newValue[this._escopo];
                        if (novo && typeof novo === 'object' && Number(novo.atualizadoEm || 0) > Number(this._estado.atualizadoEm || 0)) {
                            /* Atualiza estado em segundo plano sem alterar o snapshot visual da sessão aberta */
                            this._estado = Object.assign(this._criarEstadoPadraoFabrica(), novo);
                        }
                    });
                }
            } catch (_) { }
        }
    }

    JusGovUiAutoAprendizado.CONTROLES_CRITICOS_IMUTAVEIS = CONTROLES_CRITICOS_IMUTAVEIS;
    return JusGovUiAutoAprendizado;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_ui_autoaprendizado";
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
            origem: "src/lib/lib-ui-autoaprendizado.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
