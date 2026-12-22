/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-container-modulo.js
- Hash: 38915e851db77aac636c52ec3c498f8d
- Sign: 3debaf8c80805fbf29f969ccbef98f7f5e6398cb2894d568a487d9fcb61e8884
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-container-modulo.js
 * - Classes Exportadas: ContainerModulo (self.JusGovContainerModulo), BrokerContainers (self.JusGovBrokerContainers)
 * - Responsabilidade: Runtime estilo container/ator para modulos com vida propria 100% assincrona
 *   (init -> start -> rodando/idle -> pause -> restart -> stop), mailbox prioritaria com backpressure,
 *   sincronizacao por comunicacao Produtor/Consumidor (Pub/Sub paralelo e Request/Reply com ACK e timeout),
 *   isolamento de falhas (ADR-132), rastreamento automatico de trabalho nao-idle (ADR-134 -> bolinha/rosquinha)
 *   e offload paralelo pronto para Offscreen/Web Workers reais em ambientes multi-processados (ARQ-133 / ADR-137).
 * - Regras / Secoes: ARQ-133, ADR-131, ADR-132, ADR-134, ADR-136, ADR-137, ROOT-00, ENG-14, ENG-15.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        const exp = fabrica(raiz);
        raiz.JusGovContainerModulo = exp.ContainerModulo;
        raiz.JusGovBrokerContainers = exp.BrokerContainers;
        raiz.JusGovContainersApi = exp;
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'BaseModulo'; }
            get nomeModulo() { return this._nome; }
            registrarHistorico() { return null; }
            registrarTrabalho() { return Date.now(); }
            estaEmIdle() { return true; }
            static clonarSeguro(v) { try { return structuredClone(v); } catch (_) { try { return JSON.parse(JSON.stringify(v)); } catch (_e2) { return v; } } }
            static criarSinalTimeout() { return null; }
        };

    const Conc = (raiz && raiz.JusGovConcorrenciaAssincrona) || null;
    const CHAVE_SESSAO_CONTAINERS = 'jusgovContainersEstadoSessao';
    const MAX_DLQ_BROKER = 50;
    const MAX_FILA_PADRAO = 200;
    const TIMEOUT_REQ_PADRAO_MS = 8000;

    /* Rotina auxiliar: clonar isolado */
    function clonarIsolado(dados) {
        if (typeof Base.clonarSeguro === 'function') return Base.clonarSeguro(dados);
        try { return structuredClone(dados); } catch (_) { }
        try { return JSON.parse(JSON.stringify(dados)); } catch (_) { return dados; }
    }

    /* ENG-00.2 / NAT-08: Delega cooperacao de thread a BaseModulo.cederAoNavegador() (scheduler.yield nativo) */
    function cederAssincrono() {
        if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.cederAoNavegador === 'function') {
            return JusGovBaseModulo.cederAoNavegador();
        }
        if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
            try { return scheduler.yield(); } catch (_) { }
        }
        return Promise.resolve();
    }

    /* Container autonomo de modulo com mailbox assincrona, concorrencia configuravel e ciclo de vida proprio */
    class ContainerModulo extends Base {
        constructor(id, opcoes = {}) {
            const idNorm = String(id || 'container_anonimo').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') || 'container_anonimo';
            super(opcoes.nome || idNorm);
            this.id = idNorm;
            this.nome = String(opcoes.nome || idNorm);
            this.concorrenciaMin = Math.max(1, Math.min(4, Number(opcoes.concorrenciaMin || 1)));
            this.concorrenciaTeto = Math.max(this.concorrenciaMin, Math.min(8, Number(opcoes.concorrenciaTeto || opcoes.concorrenciaMax || 4)));
            this.concorrenciaMax = Math.max(this.concorrenciaMin, Math.min(this.concorrenciaTeto, Number(opcoes.concorrenciaMax || 2)));
            this.autoScaling = opcoes.autoScaling !== false;
            this.dominio = String(opcoes.dominio || (opcoes.obrigatorio ? 'gerenciador_dockers' : 'modulos_funcionais'));
            this.maxFila = Math.max(10, Math.min(2000, Number(opcoes.maxFila || MAX_FILA_PADRAO)));
            /* ADR-139: Circuit Breaker isolado por container (impede falha em cascata entre modulos) */
            this._falhasConsecutivas = 0;
            this._limiarCircuito = Math.max(3, Number(opcoes.limiarCircuito || 5));
            this._circuitoAbertoAteTs = 0;
            this._escalamentosCima = 0;
            this._escalamentosBaixo = 0;
            this._promessaRestart = null;
            this.autoRestart = opcoes.autoRestart !== false;
            this.maxRestarts = Math.max(0, Number(opcoes.maxRestarts ?? 3));
            this.janelaIdleMs = Math.max(1000, Number(opcoes.janelaIdleMs || 15000));
            this.modoExecucao = String(opcoes.modoExecucao || 'async_local'); /* async_local | offscreen_worker */
            /* ADR-138: Politica de sobrevida dinamica (keepalive adaptativo) - Zero-CPU/RAM em idle */
            this.obrigatorio = Boolean(opcoes.obrigatorio);
            this.pesoMemoria = Math.max(1, Math.min(10, Number(opcoes.pesoMemoria || 2)));
            this.pesoCpu = Math.max(1, Math.min(10, Number(opcoes.pesoCpu || 1)));
            this.ttlMinMs = Math.max(3000, Number(opcoes.ttlMinMs || 12000));
            this.ttlBaseMs = Math.max(this.ttlMinMs, Number(opcoes.ttlBaseMs || 25000));
            this.ttlMaxMs = Math.max(this.ttlBaseMs, Number(opcoes.ttlMaxMs || 180000));
            this.ttlAtualMs = this.obrigatorio ? this.ttlMaxMs : this.ttlBaseMs;
            this.expiraSobrevidaTs = this.obrigatorio ? 0 : (Date.now() + this.ttlBaseMs);
            this._rajadasUso = 0;
            this._totalHibernacoes = 0;
            this._totalDespertares = 0;

            this._estado = 'criado';
            this._handlers = new Map();
            this._fila = (Conc && typeof Conc.FilaPrioritariaComAging === 'function')
                ? new Conc.FilaPrioritariaComAging({ capacidadeMax: this.maxFila })
                : null;
            this._filaSimples = [];
            this._emExecucao = 0;
            this._drenando = false;
            this._pausado = false;
            this._restarts = 0;
            this._broker = null;
            this._hooks = {
                onInit: typeof opcoes.onInit === 'function' ? opcoes.onInit : null,
                onStart: typeof opcoes.onStart === 'function' ? opcoes.onStart : null,
                onStop: typeof opcoes.onStop === 'function' ? opcoes.onStop : null,
                onHibernate: typeof opcoes.onHibernate === 'function' ? opcoes.onHibernate : null,
                onWake: typeof opcoes.onWake === 'function' ? opcoes.onWake : null
            };
            this._metricas = {
                recebidas: 0,
                processadas: 0,
                falhas: 0,
                descartadasBackpressure: 0,
                somaLatenciaMs: 0,
                ultimaMensagemTs: 0,
                criadoEmTs: Date.now()
            };
        }

        /* Getter estado: retorna o valor atual de estado */
        get estado() {
            if (this._estado === 'rodando' && this._emExecucao === 0 && this.tamanhoFila() === 0 && this.estaEmIdle(this.janelaIdleMs)) {
                return 'idle';
            }
            return this._estado;
        }

        /* Rotina auxiliar: tamanho fila */
        tamanhoFila() {
            if (this._fila) { if (typeof this._fila.tamanho === 'function') return this._fila.tamanho(); if (typeof this._fila.tamanho === 'number') return this._fila.tamanho; }
            return this._filaSimples.length;
        }

        /* Registrar Consumidor mantendo consistencia do estado */
        registrarConsumidor(acaoOuTopico, handlerAsync) {
            const k = String(acaoOuTopico || '').trim();
            if (!k || typeof handlerAsync !== 'function') return false;
            this._handlers.set(k, handlerAsync);
            return true;
        }

        /* Executa rotina operacional: remover consumidor */
        removerConsumidor(acaoOuTopico) {
            return this._handlers.delete(String(acaoOuTopico || '').trim());
        }

        /* Executa rotina operacional: iniciar */
        async iniciar() {
            if (this._estado === 'rodando') return true;
            this._estado = 'iniciando';
            this._pausado = false;
            try {
                if (this._hooks.onInit) await this._hooks.onInit(this);
                if (this._hooks.onStart) await this._hooks.onStart(this);
                this._estado = 'rodando';
                this.marcarInicializado(true);
                this.ativo = true;
                this._agendarDrenagem();
                return true;
            } catch (err) {
                this._estado = 'erro';
                this.registrarHistorico('container_falha_inicio', { mensagem: String((err && err.message) || err) }, { tipo: 'erro', recuperado: false });
                while (this.tamanhoFila() > 0) {
                    const itErr = this._desenfileirarItem();
                    if (itErr && typeof itErr.reject === 'function') {
                        try { itErr.reject(new Error(`Container ${this.id} falhou ao iniciar`)); } catch (_) { }
                    }
                }
                return false;
            }
        }

        renovarSobrevida(agoraTs = Date.now()) {
            if (this._estado === 'hibernado') {
                this._estado = 'rodando';
                this._pausado = false;
                this._totalDespertares++;
                if (this._hooks.onWake) { try { this._hooks.onWake(this); } catch (_) { } }
            }
            if (this.obrigatorio) {
                this.ttlAtualMs = this.ttlMaxMs;
                this.expiraSobrevidaTs = 0;
                return this.ttlAtualMs;
            }
            const delta = Math.max(0, agoraTs - Number(this._metricas.ultimaMensagemTs || 0));
            this._rajadasUso = (delta <= this.ttlBaseMs) ? Math.min(10, this._rajadasUso + 1) : Math.max(1, Math.floor(this._rajadasUso / 2));
            const fatorUso = 1 + (this._rajadasUso * 0.35);
            const fatorPeso = Math.max(0.5, 1.25 - ((this.pesoMemoria + this.pesoCpu) * 0.08));
            this.ttlAtualMs = Math.max(this.ttlMinMs, Math.min(this.ttlMaxMs, Math.round(this.ttlBaseMs * fatorUso * fatorPeso)));
            this.expiraSobrevidaTs = agoraTs + this.ttlAtualMs;
            return this.ttlAtualMs;
        }

        /* Executa rotina operacional: hibernar */
        hibernar(motivo = 'idle_expirado') {
            if (this.obrigatorio || this._estado === 'parado' || this._estado === 'hibernado') return false;
            if (this._emExecucao > 0 || this.tamanhoFila() > 0) return false;
            this._estado = 'hibernado';
            this._rajadasUso = 0;
            this.ttlAtualMs = this.ttlMinMs;
            this._totalHibernacoes++;
            if (this._hooks.onHibernate) { try { this._hooks.onHibernate(this, motivo); } catch (_) { } }
            return true;
        }

        /* Executa rotina operacional: pausar */
        pausar() {
            this._pausado = true;
            if (this._estado === 'rodando' || this._estado === 'idle') this._estado = 'pausado';
            return true;
        }

        /* Executa rotina operacional: retomar */
        retomar() {
            this._pausado = false;
            if (this._estado === 'pausado') this._estado = 'rodando';
            this._agendarDrenagem();
            return true;
        }

        /* Executa rotina operacional: reiniciar */
        async reiniciar(motivo = 'manual') {
            if (this._promessaRestart) return await this._promessaRestart;
            this._estado = 'reiniciando';
            this._restarts++;
            this._promessaRestart = (async () => {
                try {
                    await this.parar(motivo, false);
                    return await this.iniciar();
                } finally {
                    this._promessaRestart = null;
                }
            })();
            return await this._promessaRestart;
        }

        /* Executa rotina operacional: parar */
        async parar(motivo = 'manual', limparFila = true) {
            this._pausado = true;
            this._drenando = false;
            this._estado = 'parado';
            this.ativo = false;
            if (limparFila) {
                while (this.tamanhoFila() > 0) {
                    const it = this._desenfileirarItem();
                    if (it && typeof it.reject === 'function') {
                        try { it.reject(new Error(`Container ${this.id} parado (${motivo})`)); } catch (_) { }
                    }
                }
            }
            try {
                if (this._hooks.onStop) await this._hooks.onStop(this, motivo);
            } catch (_) { }
            return true;
        }

        /* Enfileira mensagem de produtor na mailbox assincrona com isolamento profundo e backpressure */
        escalarConcorrenciaDinamica() {
            if (!this.autoScaling) return this.concorrenciaMax;
            const fila = this.tamanhoFila();
            if (fila >= (this.concorrenciaMax * 2) && this.concorrenciaMax < this.concorrenciaTeto && this._falhasConsecutivas === 0) {
                this.concorrenciaMax = Math.min(this.concorrenciaTeto, this.concorrenciaMax + 1);
                this._escalamentosCima++;
            } else if (fila === 0 && this._emExecucao === 0 && this.concorrenciaMax > this.concorrenciaMin) {
                this.concorrenciaMax = Math.max(this.concorrenciaMin, this.concorrenciaMax - 1);
                this._escalamentosBaixo++;
            }
            return this.concorrenciaMax;
        }

        /* Rotina auxiliar: enfileirar mensagem */
        enfileirarMensagem(envelope) {
            if (this._estado === 'parado') {
                return Promise.reject(new Error(`Container ${this.id} esta parado`));
            }
            const agoraEnq = Date.now();
            if (this._circuitoAbertoAteTs > agoraEnq) {
                return Promise.reject(new Error(`Circuito aberto isolado no container ${this.id} (auto-protecao)`));
            }
            /* BUG-210.4: Auto-iniciar se o container ainda estava em estado 'criado' */
            if (this._estado === 'criado') {
                this._estado = 'rodando';
                this._pausado = false;
                this.marcarInicializado(true);
                this.ativo = true;
            }
            /* ADR-138: Wake-on-demand imediato ao receber nova mensagem de produtor */
            this.renovarSobrevida(agoraEnq);
            if (this.tamanhoFila() >= this.maxFila) {
                this._metricas.descartadasBackpressure++;
                return Promise.reject(new Error(`Backpressure: mailbox do container ${this.id} atingiu limite (${this.maxFila})`));
            }
            const envIsolado = clonarIsolado(envelope || {});
            const prio = Math.max(0, Math.min(3, Number(envIsolado.prioridade ?? 1)));
            this._metricas.recebidas++;
            this._metricas.ultimaMensagemTs = Date.now();

            return new Promise((resolve, reject) => {
                const item = { envelope: envIsolado, resolve, reject, enfileiradoTs: Date.now() };
                if (this._fila && typeof this._fila.enfileirar === 'function') {
                    this._fila.enfileirar(item, { prioridade: prio });
                } else {
                    this._filaSimples.push({ item, prio });
                    this._filaSimples.sort((a, b) => a.prio - b.prio);
                }
                this.escalarConcorrenciaDinamica();
                this._agendarDrenagem();
            });
        }

        /* Rotina auxiliar: desenfileirar item */
        _desenfileirarItem() {
            if (this._fila && typeof this._fila.desenfileirar === 'function') {
                const res = this._fila.desenfileirar();
                return res ? res.payload : null;
            }
            const first = this._filaSimples.shift();
            return first ? first.item : null;
        }

        /* Rotina auxiliar: agendar drenagem */
        _agendarDrenagem() {
            if (this._pausado || this._estado === 'parado' || this._drenando) return;
            if (this._emExecucao >= this.concorrenciaMax || this.tamanhoFila() === 0) return;
            this._drenando = true;
            cederAssincrono().then(() => {
                this._drenando = false;
                this._drenarFila();
            });
        }

        /* Rotina auxiliar: drenar fila */
        _drenarFila() {
            while (!this._pausado && this._estado !== 'parado' && this._emExecucao < this.concorrenciaMax && this.tamanhoFila() > 0) {
                const item = this._desenfileirarItem();
                if (!item) break;
                this._executarItemAssincrono(item);
            }
        }

        /* Executa rotina operacional: executar item assincrono */
        async _executarItemAssincrono(item) {
            this._emExecucao++;
            const inicioTs = Date.now();
            const env = item.envelope || {};
            const acao = String(env.acao || env.topico || '');
            try {
                const handler = this._handlers.get(acao) || this._handlers.get('*') || null;
                if (!handler) {
                    throw new Error(`Consumidor ausente em ${this.id} para "${acao}"`);
                }
                this.registrarTrabalho(acao || 'consumir_mensagem', `origem=${env.origem || 'anon'}`);
                const resultado = await handler(env.payload, env, this);
                this._falhasConsecutivas = 0;
                this._circuitoAbertoAteTs = 0;
                this._metricas.processadas++;
                this._metricas.somaLatenciaMs += Math.max(0, Date.now() - inicioTs);
                item.resolve({ ok: true, containerId: this.id, acao, dados: clonarIsolado(resultado), duracaoMs: Math.max(0, Date.now() - inicioTs) });
            } catch (err) {
                this._falhasConsecutivas++;
                this._metricas.falhas++;
                const msgErr = String((err && err.message) || err || 'erro_consumidor');
                this.registrarHistorico(`falha_${acao || 'msg'}`, { mensagem: msgErr, origem: env.origem }, { tipo: 'erro', recuperado: true });
                if (this._falhasConsecutivas >= this._limiarCircuito) {
                    this._circuitoAbertoAteTs = Date.now() + 10000;
                    this._falhasConsecutivas = 0;
                }
                if (this.autoRestart && !this._promessaRestart && this._estado !== 'reiniciando' && this._metricas.falhas > 0 && (this._metricas.falhas % 5 === 0) && this._restarts < this.maxRestarts) {
                    this.reiniciar('auto_recovery').catch(() => { });
                }
                item.reject(err instanceof Error ? err : new Error(msgErr));
            } finally {
                this._emExecucao = Math.max(0, this._emExecucao - 1);
                if (!this._pausado && this.tamanhoFila() > 0) {
                    this._agendarDrenagem();
                } else {
                    this.escalarConcorrenciaDinamica();
                }
            }
        }

        /* ADR-140 / ARQ-135: Execucao exclusiva protegida por Web Locks API (navigator.locks) - liberacao automatica em caso de kill/crash */
        async executarExclusivo(chaveRecurso, fnAsync, timeoutMs = 8000) {
            const infra = raiz && raiz.JusGovInfraNativa;
            const nomeLock = `${this.id}:${String(chaveRecurso || 'default')}`;
            if (infra && typeof infra.executarComTravaDistribuida === 'function') {
                return await infra.executarComTravaDistribuida(nomeLock, fnAsync, { timeoutMs });
            }
            return await fnAsync({ name: nomeLock, fallback: true });
        }

        /* Offload assincrono pronto para Offscreen/Web Workers reais quando disponivel (fallback cooperativo CWS-safe) */
        async despacharCpuParalelo(tipoTarefa, payload, fallbackLocalFn = null) {
            this.registrarTrabalho(`cpu_${tipoTarefa || 'tarefa'}`);
            const offMgr = raiz && (raiz.JusGovInstanciaOffscreen || raiz.instanciaOffscreen);
            if (this.modoExecucao === 'offscreen_worker' && offMgr && typeof offMgr.enviarParaModulo === 'function') {
                try {
                    const resOff = await offMgr.enviarParaModulo('nucleo_worker', 'OFFSCREEN_NUCLEO_WORKER_EXEC', {
                        tipoComando: 'CPU_TAREFA_PARALELA',
                        payload: { moduloId: this.id, tipoTarefa: String(tipoTarefa || 'cpu'), dados: clonarIsolado(payload) }
                    });
                    if (resOff && resOff.ok !== false) return resOff;
                } catch (_) { }
            }
            await cederAssincrono();
            if (typeof fallbackLocalFn === 'function') {
                return await fallbackLocalFn(clonarIsolado(payload));
            }
            return { ok: true, fallbackLocal: true, dados: clonarIsolado(payload) };
        }

        /* Obter Status no escopo do modulo */
        obterStatus() {
            const proc = this._metricas.processadas;
            const emIdle = (this._emExecucao === 0 && this.tamanhoFila() === 0 && this.estaEmIdle(this.janelaIdleMs));
            return {
                id: this.id,
                nome: this.nome,
                estado: this.estado,
                emIdle,
                trabalhandoAtivo: !emIdle,
                dominio: this.dominio,
                concorrenciaMin: this.concorrenciaMin,
                concorrenciaMax: this.concorrenciaMax,
                concorrenciaTeto: this.concorrenciaTeto,
                autoScaling: this.autoScaling,
                escalamentosCima: this._escalamentosCima,
                escalamentosBaixo: this._escalamentosBaixo,
                circuitoAberto: this._circuitoAbertoAteTs > Date.now(),
                emExecucao: this._emExecucao,
                filaPendente: this.tamanhoFila(),
                maxFila: this.maxFila,
                obrigatorio: this.obrigatorio,
                ttlAtualMs: this.ttlAtualMs,
                expiraSobrevidaTs: this.expiraSobrevidaTs,
                hibernacoes: this._totalHibernacoes,
                despertares: this._totalDespertares,
                restarts: this._restarts,
                consumidores: Array.from(this._handlers.keys()),
                metricas: Object.assign({}, this._metricas, {
                    latenciaMediaMs: proc > 0 ? Math.round((this._metricas.somaLatenciaMs / proc) * 10) / 10 : 0
                })
            };
        }
    }

    /* Broker central de Produtores & Consumidores (Pub/Sub paralelo + Request/Reply com ACK, timeout e DLQ) */
    class BrokerContainers extends Base {
        constructor(opcoes = {}) {
            super('BrokerContainers');
            this._containers = new Map();
            this._assinaturasTopico = new Map();
            this._dlq = [];
            this._seqMsg = 0;
            this._totais = { produzidas: 0, entregues: 0, falhas: 0, timeouts: 0 };
            this._persistirSessao = opcoes.persistirSessao !== false;
            this._reidratadoEmTs = 0;
            /* ADR-140 / ARQ-135: BroadcastChannel nativo com camada fina HMAC-SHA256 + IndexedDB/Gzip para aliviar heap V8 */
            const infraB = raiz && raiz.JusGovInfraNativa;
            this._canalBroadcast = (opcoes.usarBroadcastNativo !== false && infraB && typeof infraB.criarCanalBroadcast === 'function')
                ? infraB.criarCanalBroadcast('jusgov_containers_pubsub_v1', (payloadExt, envExt) => {
                    if (envExt && envExt.topico) {
                        this.publicar(envExt.topico, payloadExt, { origem: `bc:${envExt.origemId || 'ext'}`, evitarRebroadcast: true }).catch(() => { });
                    }
                })
                : null;
            this._idbTelemetria = (opcoes.persistirIdb !== false && infraB && typeof infraB.RepositorioIdbTelemetria === 'function')
                ? new infraB.RepositorioIdbTelemetria({ maxRegistros: 300 })
                : null;
        }

        /* ADR-140 / ARQ-135: Reidrata checkpoint apos hibernacao/kill de 30s do Service Worker MV3 */
        async reidratarDeSessao(chromeApi = null) {
            const infraR = raiz && raiz.JusGovInfraNativa;
            if (!infraR || typeof infraR.restaurarCheckpointSessao !== 'function') return null;
            const chk = await infraR.restaurarCheckpointSessao(CHAVE_SESSAO_CONTAINERS, chromeApi);
            if (chk && chk.ts) this._reidratadoEmTs = Date.now();
            return chk;
        }

        /* Registrar Container mantendo consistencia do estado */
        registrarContainer(container, iniciarAgora = true) {
            if (!container || !container.id) return false;
            container._broker = this;
            this._containers.set(container.id, container);
            if (iniciarAgora && container._estado === 'criado') {
                container.iniciar().catch(() => { });
            }
            this._espelharSessaoLeve();
            return true;
        }

        /* Obter Container no escopo do modulo */
        obterContainer(id) {
            return this._containers.get(String(id || '').trim().toLowerCase()) || null;
        }

        /* Executa rotina operacional: remover container */
        async removerContainer(id, motivo = 'removido') {
            const c = this.obterContainer(id);
            if (!c) return false;
            await c.parar(motivo, true);
            this._containers.delete(c.id);
            this._assinaturasTopico.forEach((setIds) => setIds.delete(c.id));
            this._espelharSessaoLeve();
            return true;
        }

        /* Assina um container consumidor em um topico de produtor */
        inscrever(containerId, topico, handlerAsync = null) {
            const c = this.obterContainer(containerId);
            const t = String(topico || '').trim();
            if (!c || !t) return false;
            if (typeof handlerAsync === 'function') c.registrarConsumidor(t, handlerAsync);
            if (!this._assinaturasTopico.has(t)) this._assinaturasTopico.set(t, new Set());
            this._assinaturasTopico.get(t).add(c.id);
            return true;
        }

        /* Rotina auxiliar: desinscrever */
        desinscrever(containerId, topico) {
            const setIds = this._assinaturasTopico.get(String(topico || '').trim());
            if (!setIds) return false;
            return setIds.delete(String(containerId || '').trim().toLowerCase());
        }

        /* Montar Envelope na interface do usuario */
        _montarEnvelope(origem, destino, acaoOuTopico, payload, opcoes = {}) {
            const idMsg = `cmsg_${Date.now().toString(36)}_${++this._seqMsg}`;
            const env = {
                requestId: idMsg,
                origem: String(origem || 'produtor'),
                destino: String(destino || '*'),
                acao: String(acaoOuTopico || ''),
                topico: String(acaoOuTopico || ''),
                prioridade: Number(opcoes.prioridade ?? 1),
                payload: clonarIsolado(payload),
                ts: Date.now()
            };
            const com = raiz && raiz.JusGovComunicador;
            if (com && typeof com.assinarDados === 'function') {
                try {
                    const metaSec = typeof com.obterMetadadosSeguranca === 'function' ? com.obterMetadadosSeguranca() : null;
                    env.secSig = com.assinarDados(`${env.requestId}|${env.origem}|${env.destino}|${env.acao}|${env.ts}`, 'container_broker');
                    if (metaSec && metaSec.secKeyFp) env.secKeyFp = metaSec.secKeyFp;
                } catch (_) { }
            }
            return env;
        }

        /* Registrar Dlq mantendo consistencia do estado */
        _registrarDlq(env, erroMsg) {
            this._dlq.push({
                requestId: env && env.requestId,
                origem: env && env.origem,
                destino: env && env.destino,
                acao: env && env.acao,
                erro: String(erroMsg || 'falha_entrega').slice(0, 260),
                ts: Date.now()
            });
            if (this._dlq.length > MAX_DLQ_BROKER) {
                const descartado = this._dlq.shift();
                /* ADR-140: Alivia heap V8 arquivando estouros da DLQ compactados (gzip) no IndexedDB */
                if (this._idbTelemetria && typeof this._idbTelemetria.gravar === 'function') {
                    this._idbTelemetria.gravar('dlq_container', descartado, true).catch(() => { });
                }
            }
        }

        /* Produtor -> Consumidor (Request/Reply assincrono com timeout nativo AbortSignal e DLQ) */
        async requisitar(destinoId, acao, payload = {}, opcoes = {}) {
            const dest = this.obterContainer(destinoId);
            const env = this._montarEnvelope(opcoes.origem || 'produtor', destinoId, acao, payload, opcoes);
            this._totais.produzidas++;
            this.registrarTrabalho(`req_${acao || 'msg'}`, `destino=${destinoId}`);
            if (!dest) {
                this._totais.falhas++;
                this._registrarDlq(env, `Container destino nao encontrado: ${destinoId}`);
                return { ok: false, erro: `Container destino nao encontrado: ${destinoId}`, requestId: env.requestId };
            }

            const timeoutMs = Math.max(50, Number(opcoes.timeoutMs || TIMEOUT_REQ_PADRAO_MS));
            /* KRN-03: Verifica opcoes.signal diretamente (elimina alocacao redundante de AbortSignal.timeout a cada requisicao) */
            const sigExt = (opcoes && opcoes.signal) ? opcoes.signal : null;
            if (sigExt && sigExt.aborted) {
                this._totais.timeouts++;
                this._registrarDlq(env, `Requisicao ja abortada antes do enfileiramento em ${dest.id}.${acao}`);
                return { ok: false, erro: `Requisicao abortada antes do envio (${dest.id}.${acao})`, requestId: env.requestId };
            }

            const promEntrega = dest.enfileirarMensagem(env);
            promEntrega.catch(() => { });
            let onAbortExt = null;
            const promCorrida = (sigExt && typeof sigExt.addEventListener === 'function')
                ? Promise.race([
                    promEntrega,
                    new Promise((_, reject) => {
                        onAbortExt = () => reject(new Error(`Requisicao abortada (${dest.id}.${acao})`));
                        sigExt.addEventListener('abort', onAbortExt, { once: true });
                    })
                ])
                : promEntrega;
            const infraCnt = (typeof globalThis !== 'undefined' && globalThis.JusGovInfraNativa) || null;
            const rotuloTo = `Timeout (${timeoutMs}ms) em ${dest.id}.${acao}`;
            let timerFallback = null;
            try {
                const resp = (infraCnt && typeof infraCnt.executarComTimeoutSeguro === 'function')
                    ? await infraCnt.executarComTimeoutSeguro(promCorrida, timeoutMs, rotuloTo)
                    : await Promise.race([promCorrida, new Promise((_, reject) => { timerFallback = setTimeout(() => reject(new Error(rotuloTo)), timeoutMs); })]);
                this._totais.entregues++;
                return Object.assign({ ok: true, requestId: env.requestId }, resp);
            } catch (err) {
                const msg = String((err && err.message) || err || 'erro_requisicao');
                if (msg.includes('Timeout')) this._totais.timeouts++;
                else this._totais.falhas++;
                this._registrarDlq(env, msg);
                return { ok: false, erro: msg, requestId: env.requestId };
            } finally {
                if (timerFallback) clearTimeout(timerFallback);
                if (sigExt && onAbortExt && typeof sigExt.removeEventListener === 'function') {
                    try { sigExt.removeEventListener('abort', onAbortExt); } catch (_) { }
                }
            }
        }

        /* Produtor -> Multiplos Consumidores em paralelo (Pub/Sub sem bloquear o emissor) */
        async publicar(topico, payload = {}, opcoes = {}) {
            const t = String(topico || '').trim();
            const inscritos = this._assinaturasTopico.get(t);
            const listaDestinos = inscritos ? Array.from(inscritos) : [];
            this._totais.produzidas++;
            this.registrarTrabalho(`pub_${t}`, `consumidores=${listaDestinos.length}`);
            if (listaDestinos.length === 0) {
                return { ok: true, topico: t, entregues: 0, falhas: 0, resultados: [] };
            }
            if (this._canalBroadcast && this._canalBroadcast.ativo && !(opcoes && opcoes.evitarRebroadcast)) {
                this._canalBroadcast.publicar(t, payload);
            }
            const promessas = listaDestinos.map((cid) => this.requisitar(cid, t, payload, opcoes));
            const liquidados = await Promise.allSettled(promessas);
            const resultados = liquidados.map((s) => (s.status === 'fulfilled' ? s.value : { ok: false, erro: String(s.reason || 'erro') }));
            const entregues = resultados.filter((r) => r && r.ok).length;
            return {
                ok: entregues === resultados.length,
                topico: t,
                entregues,
                falhas: resultados.length - entregues,
                resultados
            };
        }

        /* Rotina auxiliar: espelhar sessao leve */
        _espelharSessaoLeve() {
            if (!this._persistirSessao) return;
            try {
                const resumoCurto = {
                    ts: Date.now(),
                    containers: Array.from(this._containers.values()).map((c) => ({ id: c.id, estado: c.estado, fila: c.tamanhoFila() }))
                };
                const infraS = raiz && raiz.JusGovInfraNativa;
                if (infraS && typeof infraS.salvarCheckpointSessao === 'function') {
                    infraS.salvarCheckpointSessao(CHAVE_SESSAO_CONTAINERS, resumoCurto).catch(() => { });
                } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session && typeof chrome.storage.session.set === 'function') {
                    chrome.storage.session.set({ [CHAVE_SESSAO_CONTAINERS]: resumoCurto }).catch(() => { });
                }
            } catch (_) { }
        }

        /* ADR-138: Varredura sob demanda de sobrevida dinamica (sem polling fixo) */
        executarVarreduraSobrevida(agoraTs = Date.now(), maxAtivosNaoNucleo = 6) {
            const hibernadosAgora = [];
            const naoObrigatoriosAtivos = [];
            this._containers.forEach((c) => {
                if (c.obrigatorio || c._estado === 'parado' || c._estado === 'hibernado') return;
                if (c.expiraSobrevidaTs > 0 && agoraTs >= c.expiraSobrevidaTs) {
                    if (c.hibernar('ttl_expirado')) hibernadosAgora.push(c.id);
                    return;
                }
                naoObrigatoriosAtivos.push(c);
            });
            if (naoObrigatoriosAtivos.length > maxAtivosNaoNucleo) {
                naoObrigatoriosAtivos.sort((a, b) => ((agoraTs - b._metricas.ultimaMensagemTs) * b.pesoMemoria) - ((agoraTs - a._metricas.ultimaMensagemTs) * a.pesoMemoria));
                while (naoObrigatoriosAtivos.length > maxAtivosNaoNucleo) {
                    const vit = naoObrigatoriosAtivos.shift();
                    if (vit && (agoraTs - vit._metricas.ultimaMensagemTs) >= 3000 && vit.hibernar('pressao_memoria')) {
                        hibernadosAgora.push(vit.id);
                    }
                }
            }
            if (hibernadosAgora.length > 0) this._espelharSessaoLeve();
            return { ok: true, hibernadosAgora, ativosRestantes: naoObrigatoriosAtivos.length };
        }

        /* Obter Resumo Global no escopo do modulo */
        obterResumoGlobal() {
            const lista = Array.from(this._containers.values()).map((c) => c.obterStatus());
            const ativos = lista.filter((c) => c.trabalhandoAtivo).length;
            const hibernados = lista.filter((c) => c.estado === 'hibernado').length;
            const emIdle = lista.filter((c) => c.emIdle && c.estado !== 'parado' && c.estado !== 'hibernado').length;
            const filaTotal = lista.reduce((acc, c) => acc + Number(c.filaPendente || 0), 0);
            return {
                ok: true,
                totalContainers: lista.length,
                trabalhandoAtivo: ativos,
                emIdle,
                hibernados,
                filaTotal,
                totais: Object.assign({}, this._totais),
                dlqQtd: this._dlq.length,
                dlqRecentes: this._dlq.slice(-10),
                topicos: Array.from(this._assinaturasTopico.keys()),
                reidratadoEmTs: this._reidratadoEmTs,
                broadcastAtivo: Boolean(this._canalBroadcast && this._canalBroadcast.ativo),
                infraNativa: (raiz && raiz.JusGovInfraNativa && typeof raiz.JusGovInfraNativa.obterResumoInfraNativa === 'function')
                    ? raiz.JusGovInfraNativa.obterResumoInfraNativa()
                    : null,
                containers: lista
            };
        }

        /* KRN-03: Encerramento limpo do Broker (fecha BroadcastChannel e para todos os containers) */
        destruir() {
            if (this._canalBroadcast && typeof this._canalBroadcast.fechar === 'function') {
                try { this._canalBroadcast.fechar(); } catch (_) { }
            }
            this._canalBroadcast = null;
            this._containers.forEach((c) => {
                try { if (typeof c.parar === 'function') c.parar('broker_destruido'); } catch (_) { }
            });
            this._containers.clear();
            this._assinaturasTopico.clear();
            return super.destruir ? super.destruir() : true;
        }
    }

    return Object.freeze({ ContainerModulo, BrokerContainers });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_container_modulo";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || 'BUG_INTERNO_MODULO'),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg, motivo: msg, eventHash, eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib/lib-container-modulo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
