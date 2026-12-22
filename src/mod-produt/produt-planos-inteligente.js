/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/produt-planos-inteligente.js
- Hash: 599c06771b494c27628297f7cf3b45c0
- Sign: 79e94c2f03704815633909fc515420ce1b0a20285ead3f7d8143f3265397f08f
- ============================================================================ */

/*
 * MÓDULO: Produtividade Inteligente - Catálogo dos 16 Planos & Motor Bifásico Assíncrono
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-planos-inteligente.js
 * - Classe Exportada: JusGovPomodoroInteligente (self.JusGovPomodoroInteligente) extends BaseModulo
 * - Responsabilidade: Prover o catálogo dos 16 planos adaptativos (PINT-04), o motor assíncrono temporizado
 *   (180s + histerese) que publica snapshotDecisaoAtiva em O(1), o modelo bifásico (Fadiga Pontual 5m +
 *   Fadiga Diária + Recuperação Homeostática + Mini-Pausas) e o detector de turnos/refeições por ciclo de vida.
 * - Isolamento: 100% isolado (*-inteligente.js / PINT-01).
 * - Regras / Seções: FEAT-101 (Seção 6.257), PINT-04, PINT-05, PINT-06
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovPomodoroInteligente = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const CATALOGO_16_PLANOS = Object.freeze([
        { id: 'comum', grupo: 'Padrão', nome: 'Plano Comum (Parâmetros Manuais)', foco0: 45, minF: 25, maxF: 90, prop0: 4.5, minP: 3.0, maxP: 5.0, ciclos0: 4, minC: 2, maxC: 10, alpha: 0.00, gamma: 1.00, sErg: 1.00, sGuias: 1.00, kPm: 1.00 },
        { id: 'tdah_antidistracao', grupo: 'TDAH', nome: 'TDAH - Anti-Distração & Ignição Rápida', foco0: 32, minF: 18, maxF: 38, prop0: 4.0, minP: 2.6, maxP: 4.2, ciclos0: 4, minC: 3, maxC: 4, alpha: 0.38, gamma: 0.85, sErg: 0.88, sGuias: 0.68, kPm: 0.90 },
        { id: 'tdah_hiperfoco', grupo: 'TDAH', nome: 'TDAH - Controle de Hiperfoco & Anti-Exaustão', foco0: 52, minF: 22, maxF: 58, prop0: 4.6, minP: 2.8, maxP: 4.8, ciclos0: 3, minC: 2, maxC: 4, alpha: 0.48, gamma: 1.25, sErg: 0.80, sGuias: 0.75, kPm: 1.15 },
        { id: 'tea_sensorial', grupo: 'TEA (Autismo)', nome: 'TEA - Anti-Sobrecarga Sensorial (Anti-Cansaço)', foco0: 40, minF: 22, maxF: 45, prop0: 3.8, minP: 2.4, maxP: 4.0, ciclos0: 3, minC: 2, maxC: 4, alpha: 0.42, gamma: 1.00, sErg: 0.78, sGuias: 0.70, kPm: 1.20 },
        { id: 'tea_monotropismo', grupo: 'TEA (Autismo)', nome: 'TEA - Fluxo Monotrópico & Custo de Alternância', foco0: 50, minF: 26, maxF: 55, prop0: 4.2, minP: 2.6, maxP: 4.4, ciclos0: 3, minC: 2, maxC: 3, alpha: 0.36, gamma: 1.15, sErg: 0.85, sGuias: 0.62, kPm: 1.25 },
        { id: 'dislexia_leitura', grupo: 'Dislexia & Comorbidades', nome: 'Dislexia - Anti-Saturação Visual & Leitura Forense', foco0: 34, minF: 20, maxF: 40, prop0: 3.6, minP: 2.5, maxP: 3.8, ciclos0: 4, minC: 3, maxC: 4, alpha: 0.40, gamma: 0.95, sErg: 0.76, sGuias: 0.74, kPm: 1.05 },
        { id: 'comorb_audhd', grupo: 'Dislexia & Comorbidades', nome: 'AuDHD - TDAH + TEA Combinados', foco0: 36, minF: 20, maxF: 42, prop0: 3.8, minP: 2.5, maxP: 4.0, ciclos0: 3, minC: 2, maxC: 4, alpha: 0.44, gamma: 1.00, sErg: 0.78, sGuias: 0.65, kPm: 1.15 },
        { id: 'comorb_ansiedade_burnout', grupo: 'Dislexia & Comorbidades', nome: 'Ansiedade & Prevenção de Burnout (Baixa Pressão)', foco0: 30, minF: 18, maxF: 35, prop0: 3.4, minP: 2.2, maxP: 3.6, ciclos0: 3, minC: 2, maxC: 3, alpha: 0.45, gamma: 0.80, sErg: 0.75, sGuias: 0.70, kPm: 1.20 },
        { id: 'comorb_fadiga_dor', grupo: 'Dislexia & Comorbidades', nome: 'Fadiga Crônica, Fibromialgia & Enxaqueca Visual', foco0: 28, minF: 16, maxF: 34, prop0: 3.2, minP: 2.0, maxP: 3.5, ciclos0: 3, minC: 2, maxC: 3, alpha: 0.46, gamma: 0.85, sErg: 0.65, sGuias: 0.72, kPm: 1.25 },
        { id: 'comorb_ler_dort', grupo: 'Dislexia & Comorbidades', nome: 'Prevenção L.E.R. / D.O.R.T. & Túnel do Carpo', foco0: 32, minF: 18, maxF: 38, prop0: 3.4, minP: 2.2, maxP: 3.7, ciclos0: 3, minC: 2, maxC: 4, alpha: 0.40, gamma: 0.90, sErg: 0.55, sGuias: 0.82, kPm: 1.15 },
        { id: 'jovem_sprint', grupo: 'Jovens (16-29)', nome: 'Jovens - Sprint Dinâmico & Multi-Tarefa Controlada', foco0: 44, minF: 25, maxF: 50, prop0: 4.8, minP: 3.2, maxP: 5.0, ciclos0: 4, minC: 3, maxC: 5, alpha: 0.32, gamma: 1.10, sErg: 1.10, sGuias: 0.90, kPm: 0.95 },
        { id: 'jovem_imersao', grupo: 'Jovens (16-29)', nome: 'Jovens - Imersão Profunda (Estudo / Faculdade / Dev)', foco0: 54, minF: 30, maxF: 60, prop0: 4.6, minP: 3.0, maxP: 4.8, ciclos0: 4, minC: 3, maxC: 4, alpha: 0.35, gamma: 1.15, sErg: 1.05, sGuias: 0.85, kPm: 1.05 },
        { id: 'adulto_ultradiano', grupo: 'Adultos (30-59)', nome: 'Adultos - Ciclo Ultradiano Balanceado (90-110m)', foco0: 46, minF: 26, maxF: 52, prop0: 4.4, minP: 2.9, maxP: 4.6, ciclos0: 4, minC: 3, maxC: 4, alpha: 0.36, gamma: 1.00, sErg: 1.00, sGuias: 0.88, kPm: 1.00 },
        { id: 'adulto_decisorio', grupo: 'Adultos (30-59)', nome: 'Adultos - Alta Carga Decisória & Análise Multi-Autos', foco0: 42, minF: 24, maxF: 48, prop0: 4.2, minP: 2.6, maxP: 4.4, ciclos0: 3, minC: 2, maxC: 4, alpha: 0.42, gamma: 1.05, sErg: 0.90, sGuias: 0.76, kPm: 1.10 },
        { id: 'idoso_ergonomico', grupo: 'Idosos / Sênior (60+)', nome: 'Sênior / Idosos - Vitalidade, Conforto Ocular & Mobilidade', foco0: 34, minF: 20, maxF: 40, prop0: 3.5, minP: 2.3, maxP: 3.8, ciclos0: 3, minC: 2, maxC: 3, alpha: 0.40, gamma: 0.90, sErg: 0.70, sGuias: 0.75, kPm: 1.15 },
        { id: 'idoso_sereno', grupo: 'Idosos / Sênior (60+)', nome: 'Sênior / Idosos - Cadência Serena & Sustentável', foco0: 30, minF: 18, maxF: 36, prop0: 3.2, minP: 2.1, maxP: 3.5, ciclos0: 3, minC: 2, maxC: 3, alpha: 0.38, gamma: 0.85, sErg: 0.68, sGuias: 0.72, kPm: 1.20 }
    ]);

    /* Rotina auxiliar: clamp */
    function clamp(v, mn, mx) {
        return Math.max(mn, Math.min(mx, v));
    }

    /* Classe principal do módulo: JusGovPomodoroInteligente */
    class JusGovPomodoroInteligente extends Base {
        static get CATALOGO_PLANOS() {
            return CATALOGO_16_PLANOS;
        }

        static get NULL_OBJECT() {
            return Object.freeze({
                obterPlano: () => CATALOGO_16_PLANOS[0],
                avaliarDecisaoERotaAssincrona: () => null,
                obterSnapshotDecisaoAtiva: () => null,
                classificarPausaTurno: () => null
            });
        }

        constructor() {
            super('JusGovPomodoroInteligente');
            this.snapshotDecisaoAtiva = null;
            this._ultimaAvaliacaoTs = 0;
        }

        /* Método: obter Plano */
        obterPlano(planoId) {
            return CATALOGO_16_PLANOS.find((p) => p.id === planoId) || CATALOGO_16_PLANOS[0];
        }

        /* Método: obter Snapshot Decisao Ativa */
        obterSnapshotDecisaoAtiva() {
            return this.snapshotDecisaoAtiva;
        }

        /* Método: avaliar Decisao ERota Assincrona */
        avaliarDecisaoERotaAssincrona(planoId, resumoDia = {}, forcar = false) {
            const agora = Date.now();
            const plano = this.obterPlano(planoId);
            /* PROD-04: Invalida cache imediatamente se o usuario trocou de plano */
            if (!forcar && this.snapshotDecisaoAtiva && this.snapshotDecisaoAtiva.planoId === plano.id && (agora - this._ultimaAvaliacaoTs) < 180000) {
                return this.snapshotDecisaoAtiva;
            }
            const t = (resumoDia && resumoDia.totaisDia) || {};
            /* PROD-04: Clamp >= 0 evita NaN em Math.pow(negativo, plano.gamma fracionario) */
            const ativoMin = Math.max(0, Number(t.ativoMin) || 0);
            const cliques = Math.max(0, Number(t.cliques) || 0);
            const mouseM = Math.max(0, Number(t.mouseM) || 0);
            const rolM = Math.max(0, Number(t.rolagemM) || 0);
            const trocas = Math.max(0, Number(t.trocasGuia) || 0);

            // Modelo bifasico continuo (PINT-05): Fadiga Pontual (5m) + Fadiga Diaria + Energia Homeostatica
            const cargaBio = ((cliques / 400) + (mouseM / 25) + (rolM / 18)) / Math.max(0.4, plano.sErg);
            const cargaGuias = (trocas / 60) / Math.max(0.4, plano.sGuias);
            const fadigaPontual = clamp((cargaBio * 0.55) + (cargaGuias * 0.45), 0, 1);
            const fadigaDiaria = clamp(Math.pow(ativoMin / 420, plano.gamma) * (0.65 + plano.alpha), 0, 1);
            const energiaHomeostatica = Math.round(clamp(1 - (fadigaDiaria * 0.72) - (fadigaPontual * 0.28), 0.1, 1) * 100);

            const focoCalc = Math.round(clamp(plano.foco0 * (1 - (plano.alpha * fadigaDiaria * 0.65) - (fadigaPontual * 0.18)), plano.minF, plano.maxF));
            const propCalc = Math.round(clamp(plano.prop0 * (1 - (fadigaDiaria * 0.22)), plano.minP, plano.maxP) * 10) / 10;
            const alivioCalc = Math.max(4, Math.round(focoCalc / propCalc));
            const ciclosCalc = Math.round(clamp(plano.ciclos0 - (fadigaDiaria > 0.65 ? 1 : 0), plano.minC, plano.maxC));
            const pausaMaiorCalc = Math.max(15, Math.round(alivioCalc * ciclosCalc * plano.kPm));
            const precisaMiniPausa = fadigaPontual >= 0.72;

            this.snapshotDecisaoAtiva = {
                planoId: plano.id,
                planoNome: plano.nome,
                focoMin: focoCalc,
                proporcao: propCalc,
                alivioMin: alivioCalc,
                ciclos: ciclosCalc,
                pausaMaiorMin: pausaMaiorCalc,
                fadigaPontualPct: Math.round(fadigaPontual * 100),
                fadigaDiariaPct: Math.round(fadigaDiaria * 100),
                energiaHomeostaticaPct: energiaHomeostatica,
                precisaMiniPausa,
                avaliadoEm: agora
            };
            this._ultimaAvaliacaoTs = agora;
            return this.snapshotDecisaoAtiva;
        }

        /* Método: classificar Pausa Turno */
        classificarPausaTurno(duracaoParadaMin, tauSubturnoMin, opcoes = {}) {
            const audioAtivo = Boolean(opcoes.tabAudible);
            const hora = Number.isFinite(opcoes.horaLocal) ? opcoes.horaLocal : new Date().getHours();
            if (audioAtivo && duracaoParadaMin >= 5) {
                return { codigo: 'ATIVIDADE_AUDITIVA_PASSIVA', rotulo: '🎧 Reunião / Audiência / Videoaula em Andamento', abateFadiga: 0 };
            }
            if (opcoes.trocouContextoOuDispositivo && duracaoParadaMin >= 25 && duracaoParadaMin <= 180) {
                return { codigo: 'TRANSICAO_CONTEXTO_DESLOCAMENTO', rotulo: '🚗 Transição de Turno / Deslocamento (Escritório → Casa/Estudo)', abateFadiga: 0.72 };
            }
            if (duracaoParadaMin >= 151 && duracaoParadaMin <= 360) {
                return { codigo: 'HIATO_INTER_TURNOS_SONO_CURTO', rotulo: '🌙 Complemento na Madrugada / Hiato Inter-Turnos', abateFadiga: 0.88 };
            }
            if (duracaoParadaMin >= 39 && duracaoParadaMin <= 150 && tauSubturnoMin >= 100) {
                const lbl = (hora >= 11 && hora < 16) ? '🍽️ Provável Almoço' : ((hora >= 18 && hora <= 23) ? '🍲 Provável Jantar' : '🍽️ Refeição Principal do Turno');
                return { codigo: 'REFEICAO_PRINCIPAL_TURNO', rotulo: lbl, abateFadiga: 0.82 };
            }
            if (duracaoParadaMin >= 14 && duracaoParadaMin <= 38 && tauSubturnoMin >= 45) {
                const lbl = (hora >= 6 && hora < 12) ? '☕ Provável Lanche da Manhã' : ((hora >= 14 && hora < 19) ? '🥪 Provável Lanche da Tarde' : '☕ Pausa de Lanche / Café do Turno');
                return { codigo: 'PAUSA_CURTA_LANCHE', rotulo: lbl, abateFadiga: 0.42 };
            }
            return null;
        }
    }

    Object.freeze(JusGovPomodoroInteligente.prototype);
    return JusGovPomodoroInteligente;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "produt_planos_inteligente";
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
            origem: "src/mod-produt/produt-planos-inteligente.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
