/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/options-pomodoro-inteligente.js
- Hash: ecc3f836d8c9f9f0ba467cecb49adc94
- Sign: bbaad06b8e07aa29ed784c825141a1f5dbe69d36d69402b01e5cfe66e3ea6a3a
- ============================================================================ */

/*
 * MÓDULO: Options UI - Controlador do Pomodoro Inteligente (3 Cercadinhos, 16 Planos e Reset Oculto)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/options-pomodoro-inteligente.js
 * - Classe Exportada: JusGovOptionsPomodoroInteligente (window.JusGovOptionsPomodoroInteligente)
 * - Responsabilidade: Gerenciar a seleção dos 16 planos adaptativos em options.html, alternância entre
 *   Plano Comum e Painel Adaptativo (telemetria biomecânica, badges de refeição/reunião, contexto de nuvem
 *   e mini-log) e o reset total oculto via Alt/Shift/Ctrl + clique no botão 🔄.
 * - Isolamento: 100% isolado (*-inteligente.js / PINT-01).
 * - Regras / Seções: FEAT-101 (Seção 6.257), PINT-03, PINT-08
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovOptionsPomodoroInteligente = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const TEXTO_CANONICO_AJUDA = 'Opera no Plano Comum (parâmetros manuais) ou por algoritmo contínuo (sem parâmetros estáticos engessados) baseado em ritmos ultradianos, curva de fadiga acumulada e recuperação homeostática, com coleta e decisões assíncronas em segundo plano (zero uso de CPU durante suas tarefas), prevenindo a fadiga pontual (cliques, distância do mouse, rolagem e alternância entre múltiplas guias) para prolongar o trabalho sustentável durante todo o dia.';

    /* Classe principal do módulo: JusGovOptionsPomodoroInteligente */
    class JusGovOptionsPomodoroInteligente {
        constructor() {
            this.motor = (raiz && typeof raiz.JusGovPomodoroInteligente === 'function')
                ? new raiz.JusGovPomodoroInteligente()
                : null;
            this.db = (raiz && typeof raiz.JusGovEstatisticaInteligenteDB === 'function')
                ? new raiz.JusGovEstatisticaInteligenteDB()
                : null;
        }

        /* Método: inicializar */
        async inicializar() {
            if (typeof document === 'undefined') return false;
            const selPlano = document.getElementById('optPomodoroPlanoInteligente');
            if (!selPlano || !this.motor) return false;

            this._popularSelect16Planos(selPlano);
            if (this.db) await this.db.carregarEstado();

            const planoSalvo = await this._lerPlanoSalvo();
            selPlano.value = planoSalvo;
            this._atualizarVisaoPlano(planoSalvo);

            /* PROD-09: Guarda idempotente impede duplicacao de listener change */
            if (!selPlano.dataset.pintSelectLigado) {
                selPlano.dataset.pintSelectLigado = '1';
                selPlano.addEventListener('change', async () => {
                    const novo = selPlano.value || 'comum';
                    await this._salvarPlano(novo);
                    this._atualizarVisaoPlano(novo);
                });
            }

            const btnReset = document.getElementById('btnResetarContadoresTrabalho');
            if (btnReset && !btnReset.dataset.pintHookAtivo) {
                btnReset.dataset.pintHookAtivo = 'true';
                btnReset.addEventListener('click', async (ev) => {
                    if ((ev.altKey || ev.shiftKey || ev.ctrlKey) && this.db) {
                        ev.stopImmediatePropagation();
                        ev.preventDefault();
                        const ok = typeof window.confirm === 'function'
                            ? window.confirm('Apagar TODOS os dados históricos, médias e telemetria do Pomodoro Inteligente (local e nuvem)?')
                            : true;
                        if (ok) {
                            await this.db.resetarTotalOculto();
                            this._atualizarVisaoPlano(selPlano.value || 'comum');
                        }
                    } else if (this.db) {
                        await this.db.resetarSimples();
                        this._atualizarVisaoPlano(selPlano.value || 'comum');
                    }
                }, true);
            }
            return true;
        }

        /* Método: popular Select16 Planos */
        _popularSelect16Planos(sel) {
            while (sel.firstChild) sel.removeChild(sel.firstChild);
            const catalogo = raiz.JusGovPomodoroInteligente.CATALOGO_PLANOS || [];
            const grupos = new Map();
            catalogo.forEach((p) => {
                if (!grupos.has(p.grupo)) grupos.set(p.grupo, []);
                grupos.get(p.grupo).push(p);
            });
            grupos.forEach((itens, nomeGrupo) => {
                const og = document.createElement('optgroup');
                og.label = nomeGrupo;
                itens.forEach((p) => {
                    const opt = document.createElement('option');
                    opt.value = p.id;
                    opt.textContent = p.nome;
                    og.appendChild(opt);
                });
                sel.appendChild(og);
            });
        }

        /* Método: ler Plano Salvo */
        async _lerPlanoSalvo() {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const st = await new Promise((res) => chrome.storage.local.get(['pomodoroPlanoInteligente'], (r) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    res(r || {});
                }));
                if (st && st.pomodoroPlanoInteligente) return String(st.pomodoroPlanoInteligente);
            }
            return 'comum';
        }

        /* Método: salvar Plano */
        async _salvarPlano(planoId) {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((res) => chrome.storage.local.set({ pomodoroPlanoInteligente: planoId }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    res();
                }));
            }
        }

        /* Método: atualizar Visao Plano */
        _atualizarVisaoPlano(planoId) {
            const grpComum = document.getElementById('grupoParametrosComunsPomodoro');
            const painelAdapt = document.getElementById('painelParametrosAdaptativosInteligente');
            const ehComum = !planoId || planoId === 'comum';
            if (grpComum) grpComum.style.display = ehComum ? 'inline-flex' : 'none';
            if (!painelAdapt) return;
            painelAdapt.style.display = ehComum ? 'none' : 'flex';
            if (ehComum) return;

            while (painelAdapt.firstChild) painelAdapt.removeChild(painelAdapt.firstChild);
            const resumo = this.db ? this.db.obterResumoDia() : { totaisDia: {}, mediasHistoricas: {}, miniLog: [], contextoNuvem: 'trabalho' };
            const snap = this.motor.avaliarDecisaoERotaAssincrona(planoId, resumo, true);
            const t = resumo.totaisDia || {};
            const med = resumo.mediasHistoricas || {};

            const linha1 = document.createElement('div');
            linha1.style.cssText = 'font-size:12px;font-weight:600;color:var(--texto-principal);';
            linha1.textContent = `🧠 Rota Ativa: Foco ${snap.focoMin}m · Prop ${snap.proporcao}:1 · Alívio ${snap.alivioMin}m · ${snap.ciclos} ciclos · Descanso ${snap.pausaMaiorMin}m | ⚡ Energia ${snap.energiaHomeostaticaPct}% · Fadiga 5m ${snap.fadigaPontualPct}% · Diária ${snap.fadigaDiariaPct}%`;
            painelAdapt.appendChild(linha1);

            const linha2 = document.createElement('div');
            linha2.style.cssText = 'font-size:11.5px;color:var(--texto-secundario);';
            linha2.textContent = `📊 Contexto: ${resumo.contextoNuvem || 'trabalho'} | Meta Corrido/Ativo: ${med.corridoMinDia || 480}m / ${med.ativoMinDia || 360}m | Bio: ${t.cliques || 0} cliques · ${t.mouseM || 0}m mouse · ${t.rolagemM || 0}m scroll · ${t.teclas || 0} teclas · ${t.trocasGuia || 0} trocas guia` + (snap.precisaMiniPausa ? ' · ⚠️ Mini-Pausa Preventiva recomendada!' : '');
            painelAdapt.appendChild(linha2);

            const ajuda = document.createElement('div');
            ajuda.style.cssText = 'font-size:11px;color:var(--texto-secundario);font-style:italic;';
            ajuda.textContent = TEXTO_CANONICO_AJUDA;
            painelAdapt.appendChild(ajuda);

            const log = Array.isArray(resumo.miniLog) ? resumo.miniLog.slice(0, 5) : [];
            if (log.length > 0) {
                const bxLog = document.createElement('div');
                bxLog.style.cssText = 'font-size:10.5px;font-family:Consolas,monospace;color:var(--texto-secundario);';
                bxLog.textContent = '📝 Mini-Log: ' + log.map((l) => `[${l.hora}] ${l.msg}`).join(' | ');
                painelAdapt.appendChild(bxLog);
            }
        }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const iniciar = () => {
            if (document.getElementById('optPomodoroPlanoInteligente')) {
                window.__jusgovOptionsPomodoroInteligente = new JusGovOptionsPomodoroInteligente();
                window.__jusgovOptionsPomodoroInteligente.inicializar();
            }
        };
        if (typeof window.JusGovAguardarMontagemUI === 'function') window.JusGovAguardarMontagemUI(iniciar); else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true }); else iniciar();
    }

    return JusGovOptionsPomodoroInteligente;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "options_pomodoro_inteligente";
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
            origem: "src/mod-produt/options-pomodoro-inteligente.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
