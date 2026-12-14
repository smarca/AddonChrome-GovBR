/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/coordenador-paralelo-mestre-escravo.js
- Hash: caae37c72750c7b854ac8666d6f0864f
- Sign: 1d330028d326ea99f7fefe0895ca433cdb27889793ffc4993593e29586a3b3e9
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/coordenador-paralelo-mestre-escravo.js
 * - Classe Exportada: JusGovCoordenadorMestreEscravo (self.JusGovCoordenadorMestreEscravo)
 * - Métodos Públicos: executarLoteParalelo, registrarTarefaIndividual, concluirTarefaIndividual,
 *   pausarEscravo, retomarEscravo, cancelarEscravo, cancelarLote, obterSnapshot, assinarObservador,
 *   simularLoteDemonstracao
 * - Responsabilidade: Implementação formal do padrão Mestre-Escravo (Master-Slave / Supervisor-Worker)
 *   para computação paralela no runtime, com fila de tarefas, alocação de escravos, políticas de barreira
 *   (allSettled, race, quorum), cancelamento estruturado via AbortController, controle de locks e
 *   publicação de telemetria em tempo real para o Monitor Global e a interface do Studio.
 * - Regras / Seções: ADR-035, ARQ-55, ADR-028 (1 classe por arquivo, 100% genérico)
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovCoordenadorMestreEscravo = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ESTADOS_ESCRAVO = Object.freeze({
        OCIOSO: 'OCIOSO',
        ALOCADO: 'ALOCADO',
        EXECUTANDO: 'EXECUTANDO',
        PAUSADO: 'PAUSADO',
        AGUARDANDO_LOCK: 'AGUARDANDO_LOCK',
        CONCLUIDO: 'CONCLUIDO',
        ERRO: 'ERRO',
        CANCELADO: 'CANCELADO'
    });

    /* Coordenador Mestre-Escravo de Computação Paralela do Runtime (ADR-035) */
    class JusGovCoordenadorMestreEscravo {
        static get NULL_OBJECT() { return Object.freeze({ executarLoteParalelo: async () => ({ ok: true, resultados: [] }), obterResumoEstado: () => ({ ativos: 0, concluidos: 0 }) }); }
        constructor(opcoes = {}) {
            this._mestreId = String(opcoes.mestreId || ('mestre_' + Date.now().toString(36)));
            this._contextoId = String(opcoes.contextoId || 'padrao');
            this._maxEscravos = Math.max(1, Number(opcoes.maxEscravos || 8));
            this._escravos = new Map();
            this._lotesAtivos = new Map();
            this._filaPendentes = [];
            this._historico = [];
            this._observadores = new Set();
            this._seqLote = 0;
            this._seqEscravo = 0;
            this._estadoMestre = 'OCIOSO';
            this._metricas = {
                totalLotes: 0,
                totalTarefasExecutadas: 0,
                totalSucessos: 0,
                totalErros: 0,
                totalCancelamentos: 0,
                ultimaAtualizacaoTs: Date.now()
            };
        }

        /* Permite assinar atualizações em tempo real (Studio, Monitor ou API externa) */
        assinarObservador(fn) {
            if (typeof fn !== 'function') return () => { };
            this._observadores.add(fn);
            return () => { try { this._observadores.delete(fn); } catch (_) { } };
        }

        /* Notifica observadores locais e o barramento central do Service Worker */
        _publicarTelemetria(eventoTipo = 'snapshot') {
            this._metricas.ultimaAtualizacaoTs = Date.now();
            const snap = this.obterSnapshot();
            this._observadores.forEach((cb) => {
                try { cb({ tipo: eventoTipo, snapshot: snap }); } catch (_) { }
            });
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_PIPELINE_PUBLICAR_TELEMETRIA',
                        origem: 'mestre_escravo',
                        contextoId: this._contextoId,
                        eventoTipo,
                        mestreEscravo: snap
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                } catch (_) { }
            }
        }

        /* Atualiza o contexto associado ao Mestre */
        definirContexto(contextoId) {
            if (contextoId) this._contextoId = String(contextoId);
        }

        /* Executa um lote paralelo sob supervisão Mestre-Escravo com política allSettled, race ou quorum */
        async executarLoteParalelo(tarefasSpec = [], opcoes = {}) {
            const lista = Array.isArray(tarefasSpec) ? tarefasSpec : [];
            if (lista.length === 0) return { ok: true, loteId: '', modo: 'allSettled', resultados: [] };

            const loteId = `lote_${++this._seqLote}_${Date.now().toString(36).slice(-4)}`;
            const modo = String(opcoes.modo || 'allSettled').toLowerCase();
            const timeoutMs = Math.max(200, Number(opcoes.timeoutMs || 20000));
            const quorumAlvo = Math.max(1, Number(opcoes.quorum || Math.ceil(lista.length / 2)));
            const ctxId = String(opcoes.contextoId || this._contextoId || 'padrao');
            this._contextoId = ctxId;

            const ctrlLote = typeof AbortController === 'function' ? new AbortController() : null;
            const regLote = {
                loteId,
                contextoId: ctxId,
                origem: String(opcoes.origem || 'PARALLEL'),
                modo,
                totalTarefas: lista.length,
                concluidas: 0,
                erros: 0,
                tsInicio: Date.now(),
                tsFim: 0,
                status: 'EXECUTANDO',
                ctrl: ctrlLote,
                escravosIds: []
            };
            this._lotesAtivos.set(loteId, regLote);
            this._estadoMestre = 'ORQUESTRANDO';
            this._metricas.totalLotes++;
            this._publicarTelemetria('lote_iniciado');

            const criarEscravo = (spec, idx) => {
                const escravoId = `worker_${++this._seqEscravo}`;
                const ctrlEsc = typeof AbortController === 'function' ? new AbortController() : null;
                const esc = {
                    escravoId,
                    loteId,
                    indice: idx,
                    nome: String((spec && spec.nome) || `Escravo #${idx + 1}`),
                    rotina: String((spec && spec.rotina) || 'ramo_paralelo'),
                    estado: ESTADOS_ESCRAVO.ALOCADO,
                    progressoPct: 0,
                    etapaAtual: 'alocado',
                    tsInicio: Date.now(),
                    tsFim: 0,
                    duracaoMs: 0,
                    erro: '',
                    pausado: false,
                    cancelado: false,
                    _resolverPausa: null,
                    _ctrl: ctrlEsc
                };
                this._escravos.set(escravoId, esc);
                regLote.escravosIds.push(escravoId);
                return esc;
            };

            const aguardarSePausado = async (esc) => {
                while (esc.pausado && !esc.cancelado && !(ctrlLote && ctrlLote.signal && ctrlLote.signal.aborted)) {
                    await new Promise((res) => { esc._resolverPausa = res; setTimeout(res, 120); });
                }
            };

            const executarUmEscravo = async (spec, idx) => {
                const esc = criarEscravo(spec, idx);
                esc.estado = ESTADOS_ESCRAVO.EXECUTANDO;
                esc.etapaAtual = 'executando';
                this._metricas.totalTarefasExecutadas++;
                this._publicarTelemetria('escravo_iniciado');

                const apiEscravo = {
                    escravoId: esc.escravoId,
                    loteId,
                    signal: (esc._ctrl && esc._ctrl.signal) || (ctrlLote && ctrlLote.signal) || null,
                    estaCancelado: () => Boolean(esc.cancelado || (ctrlLote && ctrlLote.signal && ctrlLote.signal.aborted)),
                    aguardarSePausado: () => aguardarSePausado(esc),
                    atualizarProgresso: (pct, etapaTxt = '') => {
                        esc.progressoPct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
                        if (etapaTxt) esc.etapaAtual = String(etapaTxt).slice(0, 90);
                        this._publicarTelemetria('escravo_progresso');
                    },
                    marcarAguardandoLock: (nomeLock) => {
                        esc.estado = ESTADOS_ESCRAVO.AGUARDANDO_LOCK;
                        esc.etapaAtual = `lock:${nomeLock || 'recurso'}`;
                        this._publicarTelemetria('escravo_lock');
                    },
                    marcarExecutando: (etapaTxt = '') => {
                        esc.estado = ESTADOS_ESCRAVO.EXECUTANDO;
                        if (etapaTxt) esc.etapaAtual = String(etapaTxt).slice(0, 90);
                        this._publicarTelemetria('escravo_executando');
                    }
                };

                let timerTo = null;
                try {
                    const promTarefa = Promise.resolve().then(() => spec.executar(apiEscravo));
                    const promTimeout = new Promise((_, rej) => {
                        timerTo = setTimeout(() => rej(new Error(`Timeout no escravo ${esc.nome} (${timeoutMs}ms)`)), timeoutMs);
                    });
                    const valor = await Promise.race([promTarefa, promTimeout]);
                    if (esc.cancelado) {
                        esc.estado = ESTADOS_ESCRAVO.CANCELADO;
                        this._metricas.totalCancelamentos++;
                        return { ramo: idx + 1, escravoId: esc.escravoId, ok: false, cancelado: true, erro: 'Cancelado pelo Mestre' };
                    }
                    esc.estado = ESTADOS_ESCRAVO.CONCLUIDO;
                    esc.progressoPct = 100;
                    esc.etapaAtual = 'concluído';
                    this._metricas.totalSucessos++;
                    regLote.concluidas++;
                    return { ramo: idx + 1, escravoId: esc.escravoId, ok: true, valor };
                } catch (err) {
                    const msg = String((err && err.message) || err || 'Erro no escravo');
                    esc.estado = esc.cancelado ? ESTADOS_ESCRAVO.CANCELADO : ESTADOS_ESCRAVO.ERRO;
                    esc.erro = msg.slice(0, 200);
                    esc.etapaAtual = esc.cancelado ? 'cancelado' : 'erro';
                    if (esc.cancelado) this._metricas.totalCancelamentos++;
                    else { this._metricas.totalErros++; regLote.erros++; }
                    return { ramo: idx + 1, escravoId: esc.escravoId, ok: false, erro: msg };
                } finally {
                    if (timerTo) clearTimeout(timerTo);
                    esc.tsFim = Date.now();
                    esc.duracaoMs = Math.max(1, esc.tsFim - esc.tsInicio);
                    this._publicarTelemetria('escravo_concluido');
                }
            };

            const promessas = lista.map((sp, i) => executarUmEscravo(sp, i));
            let resultados;

            if (modo === 'race') {
                const primeiro = await Promise.race(promessas);
                this.cancelarLote(loteId);
                resultados = primeiro;
            } else if (modo === 'quorum') {
                resultados = await new Promise((resolve) => {
                    const coletados = [];
                    let sucessosQ = 0;
                    let resolvido = false;
                    promessas.forEach((p) => {
                        p.then((r) => {
                            coletados.push(r);
                            if (r && r.ok) sucessosQ++;
                            if (!resolvido && (sucessosQ >= quorumAlvo || coletados.length >= promessas.length)) {
                                resolvido = true;
                                if (sucessosQ >= quorumAlvo) this.cancelarLote(loteId);
                                resolve(coletados);
                            }
                        });
                    });
                });
            } else {
                resultados = await Promise.all(promessas);
            }

            regLote.tsFim = Date.now();
            regLote.status = regLote.erros > 0 ? 'CONCLUIDO_COM_ERROS' : 'CONCLUIDO';
            this._lotesAtivos.delete(loteId);
            this._historico.unshift({
                loteId,
                contextoId: ctxId,
                origem: regLote.origem,
                modo,
                totalTarefas: regLote.totalTarefas,
                concluidas: regLote.concluidas,
                erros: regLote.erros,
                duracaoMs: Math.max(1, regLote.tsFim - regLote.tsInicio),
                status: regLote.status,
                tsInicio: regLote.tsInicio,
                tsFim: regLote.tsFim
            });
            if (this._historico.length > 30) this._historico.length = 30;
            this._estadoMestre = this._lotesAtivos.size > 0 ? 'ORQUESTRANDO' : 'OCIOSO';
            this._publicarTelemetria('lote_concluido');

            /* Poda escravos antigos mantendo os últimos 32 visíveis no monitor */
            if (this._escravos.size > 32) {
                const chaves = Array.from(this._escravos.keys());
                for (let k = 0; k < chaves.length - 32; k++) {
                    const eAnt = this._escravos.get(chaves[k]);
                    if (eAnt && (eAnt.estado === ESTADOS_ESCRAVO.CONCLUIDO || eAnt.estado === ESTADOS_ESCRAVO.ERRO || eAnt.estado === ESTADOS_ESCRAVO.CANCELADO)) {
                        this._escravos.delete(chaves[k]);
                    }
                }
            }
            return { ok: regLote.erros === 0, loteId, modo, resultados };
        }

        /* Registra uma chamada paralela avulsa (spawn / execucaoParalela) sob supervisão do Mestre */
        registrarTarefaIndividual(nome, rotina = '', contextoId = '') {
            const escravoId = `worker_${++this._seqEscravo}`;
            if (contextoId) this._contextoId = String(contextoId);
            const esc = {
                escravoId,
                loteId: 'avulso',
                indice: 0,
                nome: String(nome || escravoId),
                rotina: String(rotina || nome || 'rotina'),
                estado: ESTADOS_ESCRAVO.EXECUTANDO,
                progressoPct: 10,
                etapaAtual: 'executando',
                tsInicio: Date.now(),
                tsFim: 0,
                duracaoMs: 0,
                erro: '',
                pausado: false,
                cancelado: false,
                _resolverPausa: null,
                _ctrl: typeof AbortController === 'function' ? new AbortController() : null
            };
            this._escravos.set(escravoId, esc);
            this._estadoMestre = 'ORQUESTRANDO';
            this._metricas.totalTarefasExecutadas++;
            this._publicarTelemetria('escravo_iniciado');
            return escravoId;
        }

        /* Conclui uma tarefa individual supervisionada */
        concluirTarefaIndividual(escravoId, ok = true, erro = '') {
            const esc = this._escravos.get(escravoId);
            if (!esc) return false;
            esc.tsFim = Date.now();
            esc.duracaoMs = Math.max(1, esc.tsFim - esc.tsInicio);
            esc.progressoPct = ok ? 100 : esc.progressoPct;
            esc.estado = esc.cancelado ? ESTADOS_ESCRAVO.CANCELADO : (ok ? ESTADOS_ESCRAVO.CONCLUIDO : ESTADOS_ESCRAVO.ERRO);
            esc.etapaAtual = ok ? 'concluído' : (erro ? String(erro).slice(0, 80) : 'erro');
            esc.erro = erro ? String(erro).slice(0, 200) : '';
            if (ok) this._metricas.totalSucessos++;
            else if (!esc.cancelado) this._metricas.totalErros++;
            const haAtivos = Array.from(this._escravos.values()).some((x) => x.estado === ESTADOS_ESCRAVO.EXECUTANDO || x.estado === ESTADOS_ESCRAVO.ALOCADO || x.estado === ESTADOS_ESCRAVO.PAUSADO);
            this._estadoMestre = (this._lotesAtivos.size > 0 || haAtivos) ? 'ORQUESTRANDO' : 'OCIOSO';
            this._publicarTelemetria('escravo_concluido');
            return true;
        }

        /* Comandos externos de gerenciamento sobre escravos */
        pausarEscravo(escravoId) {
            const esc = this._escravos.get(escravoId);
            if (!esc || esc.estado !== ESTADOS_ESCRAVO.EXECUTANDO) return false;
            esc.pausado = true;
            esc.estado = ESTADOS_ESCRAVO.PAUSADO;
            esc.etapaAtual = 'pausado pelo operador';
            this._publicarTelemetria('escravo_pausado');
            return true;
        }

        retomarEscravo(escravoId) {
            const esc = this._escravos.get(escravoId);
            if (!esc || !esc.pausado) return false;
            esc.pausado = false;
            esc.estado = ESTADOS_ESCRAVO.EXECUTANDO;
            esc.etapaAtual = 'retomado';
            if (typeof esc._resolverPausa === 'function') { try { esc._resolverPausa(); } catch (_) { } esc._resolverPausa = null; }
            this._publicarTelemetria('escravo_retomado');
            return true;
        }

        cancelarEscravo(escravoId) {
            const esc = this._escravos.get(escravoId);
            if (!esc) return false;
            esc.cancelado = true;
            esc.pausado = false;
            if (esc._ctrl) { try { esc._ctrl.abort(); } catch (_) { } }
            if (typeof esc._resolverPausa === 'function') { try { esc._resolverPausa(); } catch (_) { } esc._resolverPausa = null; }
            if (esc.estado === ESTADOS_ESCRAVO.EXECUTANDO || esc.estado === ESTADOS_ESCRAVO.PAUSADO || esc.estado === ESTADOS_ESCRAVO.ALOCADO) {
                esc.estado = ESTADOS_ESCRAVO.CANCELADO;
                esc.etapaAtual = 'cancelado';
                this._metricas.totalCancelamentos++;
            }
            this._publicarTelemetria('escravo_cancelado');
            return true;
        }

        cancelarLote(loteId) {
            const lote = this._lotesAtivos.get(loteId);
            if (!lote) return false;
            if (lote.ctrl) { try { lote.ctrl.abort(); } catch (_) { } }
            (lote.escravosIds || []).forEach((idE) => {
                const e = this._escravos.get(idE);
                if (e && (e.estado === ESTADOS_ESCRAVO.EXECUTANDO || e.estado === ESTADOS_ESCRAVO.ALOCADO || e.estado === ESTADOS_ESCRAVO.PAUSADO)) {
                    this.cancelarEscravo(idE);
                }
            });
            return true;
        }

        /* Snapshot serializável em tempo real para o Studio e API Externa */
        obterSnapshot() {
            const escravos = Array.from(this._escravos.values()).map((e) => ({
                escravoId: e.escravoId,
                loteId: e.loteId,
                indice: e.indice,
                nome: e.nome,
                rotina: e.rotina,
                estado: e.estado,
                progressoPct: e.progressoPct,
                etapaAtual: e.etapaAtual,
                tsInicio: e.tsInicio,
                tsFim: e.tsFim,
                duracaoMs: e.tsFim ? e.duracaoMs : Math.max(0, Date.now() - e.tsInicio),
                erro: e.erro
            })).reverse();

            const lotesAtivos = Array.from(this._lotesAtivos.values()).map((l) => ({
                loteId: l.loteId,
                origem: l.origem,
                modo: l.modo,
                totalTarefas: l.totalTarefas,
                concluidas: l.concluidas,
                erros: l.erros,
                status: l.status,
                tsInicio: l.tsInicio
            }));

            return {
                mestreId: this._mestreId,
                contextoId: this._contextoId,
                estadoMestre: this._estadoMestre,
                maxEscravos: this._maxEscravos,
                escravosAtivos: escravos.filter((e) => e.estado === ESTADOS_ESCRAVO.EXECUTANDO || e.estado === ESTADOS_ESCRAVO.ALOCADO || e.estado === ESTADOS_ESCRAVO.PAUSADO || e.estado === ESTADOS_ESCRAVO.AGUARDANDO_LOCK).length,
                lotesAtivos,
                escravos,
                historico: this._historico.slice(0, 15),
                metricas: Object.assign({}, this._metricas)
            };
        }

        /* Simula um lote Mestre-Escravo real (3 escravos concorrentes) para depuração ao vivo no Studio */
        async simularLoteDemonstracao(contextoId = 'demo', modo = 'allSettled') {
            const tarefas = [
                {
                    nome: 'Escravo #1 (Leitura DOM)',
                    rotina: 'sincronizar_tela',
                    executar: async (w) => {
                        w.atualizarProgresso(25, 'lendo elementos');
                        await new Promise((r) => setTimeout(r, 180));
                        await w.aguardarSePausado();
                        if (w.estaCancelado()) return null;
                        w.atualizarProgresso(70, 'normalizando dados');
                        await new Promise((r) => setTimeout(r, 180));
                        return { itensLidos: 12 };
                    }
                },
                {
                    nome: 'Escravo #2 (Validação & Lock)',
                    rotina: 'validar_regras',
                    executar: async (w) => {
                        w.marcarAguardandoLock('s_recurso_compartilhado');
                        await new Promise((r) => setTimeout(r, 140));
                        w.marcarExecutando('validando esquema');
                        w.atualizarProgresso(55, 'checando consistência');
                        await new Promise((r) => setTimeout(r, 220));
                        await w.aguardarSePausado();
                        if (w.estaCancelado()) return null;
                        return { valido: true };
                    }
                },
                {
                    nome: 'Escravo #3 (Sincronização Guia)',
                    rotina: 'consultar_guia_externa',
                    executar: async (w) => {
                        w.atualizarProgresso(35, 'consultando guia');
                        await new Promise((r) => setTimeout(r, 260));
                        await w.aguardarSePausado();
                        if (w.estaCancelado()) return null;
                        w.atualizarProgresso(85, 'consolidando resposta');
                        await new Promise((r) => setTimeout(r, 140));
                        return { sincronizado: true };
                    }
                }
            ];
            return await this.executarLoteParalelo(tarefas, { contextoId, modo, origem: 'SIMULACAO_STUDIO', timeoutMs: 10000 });
        }
    }

    JusGovCoordenadorMestreEscravo.ESTADOS_ESCRAVO = ESTADOS_ESCRAVO;
    return JusGovCoordenadorMestreEscravo;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "coordenador_paralelo_mestre_escravo";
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
            origem: "src/mod-automate/runtime/coordenador-paralelo-mestre-escravo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
