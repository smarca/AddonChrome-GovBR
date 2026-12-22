/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core (Web Worker do Núcleo)
- Origem: src/lib/lib-nucleo-worker.js
- Hash: 438b95f5049bb0fbd99533bf051f9bd6
- Sign: 21dae2876eaad34a7eac8e6e4a798ff9ae8dda1b1f3240d2ddbd4f31d7bb3568
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-nucleo-worker.js
 * - Classe Exportada: NucleoWorkerEngine (self.JusGovNucleoWorkerEngine)
 * - Responsabilidade: Thread dedicada (Dedicated Web Worker hospedado no Offscreen Document)
 *   obrigatoria para os 7 dominios do nucleo:
 *     1. comunicacao (roteamento Produtor/Consumidor, deduplicacao, DLQ);
 *     2. interface_usuario (maquina de estado de notificacoes, paleta e bolinha/rosquinha);
 *     3. watchdog (monitoramento de processos/modulos e deteccao de aborts);
 *     4. health (saude, bugs proprios vs erros funcionais, estado ativo vs idle);
 *     5. monitoramento (sessoes, rotas, observadores e telemetria global);
 *     6. gerenciador_dockers (controle dos containers assincronos e filas);
 *     7. sincronismo_root_browser (coordenacao nucleo <-> Service Worker <-> guias/paginas).
 *   Tambem executa o motor de Sobrevida Dinamica (Keepalive Adaptativo) para os demais modulos,
 *   com 1 unico timer agendado para o proximo vencimento (Zero-CPU em idle), pressao adaptativa
 *   de RAM/CPU e despertar sob demanda (wake-on-demand).
 * - Regras / Secoes: ARQ-133, ADR-131, ADR-132, ADR-134, ADR-136, ADR-137, ADR-138, ROOT-00, ENG-14.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        const exp = fabrica(raiz);
        raiz.JusGovNucleoWorkerEngine = exp.NucleoWorkerEngine;
        raiz.JusGovNucleoWorkerConstantes = exp.CONSTANTES;
        /* Auto-bootstrap quando carregado diretamente dentro de um Dedicated Web Worker real */
        const ehDedicatedWorker = (
            typeof WorkerGlobalScope !== 'undefined' &&
            typeof self !== 'undefined' &&
            self instanceof WorkerGlobalScope
        );
        if (ehDedicatedWorker) {
            let dockerTag = '00-nucleo/root-7dominios';
            let dominioFoco = 'todos';
            try {
                if (typeof self !== 'undefined' && self.location && self.location.search) {
                    const qs = new URLSearchParams(self.location.search);
                    if (qs.get('docker')) dockerTag = String(qs.get('docker')).slice(0, 80);
                    if (qs.get('dominio')) dominioFoco = String(qs.get('dominio')).slice(0, 48);
                }
            } catch (_) { }
            const eng = new exp.NucleoWorkerEngine({ emThreadWorkerReal: true, dockerTag, dominioFoco });
            raiz.__JUSGOV_NUCLEO_WORKER_INST__ = eng;
            const _despacharEntrada = (ev, alvoResposta) => {
                const msg = ev && ev.data;
                if (!msg || typeof msg !== 'object') return;
                /* ADR-140 / ARQ-135: Handshake de MessageChannel/MessagePort dedicado ponto-a-ponto */
                if (msg.tipo === 'WORKER_VINCULAR_PORTA' && ev.ports && ev.ports[0]) {
                    const porta = ev.ports[0];
                    eng.portaDiretaAtiva = true;
                    porta.onmessage = (evP) => _despacharEntrada(evP, porta);
                    try { porta.postMessage({ tipo: 'WORKER_PORTA_PRONTA', ok: true, dockerTag, ts: Date.now() }); } catch (_) { }
                    return;
                }
                const reqId = msg.reqId || null;
                Promise.resolve()
                    .then(() => eng.processarComando(msg.tipo || msg.acao, msg.payload || {}, msg.meta || {}))
                    .then((resp) => {
                        alvoResposta.postMessage({ ok: true, reqId, tipo: msg.tipo || msg.acao, dados: resp, ts: Date.now() });
                    })
                    .catch((err) => {
                        alvoResposta.postMessage({ ok: false, reqId, tipo: msg.tipo || msg.acao, erro: String((err && err.message) || err || 'erro_worker'), ts: Date.now() });
                    });
            };
            self.onmessage = (ev) => _despacharEntrada(ev, self);
            try {
                self.postMessage({ tipo: 'WORKER_NUCLEO_PRONTO', ok: true, emThreadWorkerReal: true, ts: Date.now(), obrigatorios: exp.CONSTANTES.DOMINIOS_OBRIGATORIOS });
            } catch (_) { }
        }
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DOMINIOS_OBRIGATORIOS = Object.freeze([
        'comunicacao',
        'interface_usuario',
        'watchdog',
        'health',
        'monitoramento',
        'gerenciador_dockers',
        'sincronismo_root_browser'
    ]);

    const MODULOS_OBRIGATORIOS_MAPA = Object.freeze({
        comunicacao: Object.freeze(['lib_comunicador']),
        interface_usuario: Object.freeze(['lib_interface_usuario', 'lib_ui_sync_cliente']),
        watchdog: Object.freeze(['watchdog_primario', 'watchdog_paralelo']),
        health: Object.freeze(['health_central']),
        monitoramento: Object.freeze(['monitor_global', 'observer_barramento', 'barramento_protocolo']),
        gerenciador_dockers: Object.freeze(['lib_container_modulo', 'orquestrador_isolates']),
        sincronismo_root_browser: Object.freeze(['background_root', 'offscreen_host', 'lib_offscreen', 'lib_sessao_temp', 'lib_config_presenca'])
    });

    const ORCAMENTO_KEEPALIVE_PADRAO = Object.freeze({
        ttlMinMs: 12000,
        ttlBaseMs: 25000,
        ttlMaxMs: 180000,
        maxAtivosNaoNucleo: 6,
        maxPesoMemoriaGlobal: 18,
        janelaIdlePadraoMs: 15000
    });

    const MAX_LOG_COMUNICACAO = 120;
    const MAX_FILA_UI = 40;
    const MAX_DLQ_WORKER = 60;

    /* Rotina auxiliar: clonar leve */
    function clonarLeve(v) {
        if (v === null || typeof v !== 'object') return v;
        try { return structuredClone(v); } catch (_) { }
        try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; }
    }

    /* Rotina auxiliar: norm id */
    function normId(raw) {
        return String(raw || 'modulo').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') || 'modulo';
    }

    /* Classe NucleoWorkerEngine: encapsula a logica e o estado de nucleo worker engine */
    class NucleoWorkerEngine {
        constructor(opcoes = {}) {
            this.emThreadWorkerReal = Boolean(opcoes.emThreadWorkerReal);
            this.dockerTag = String(opcoes.dockerTag || '00-nucleo/root-7dominios');
            this.dominioFoco = String(opcoes.dominioFoco || 'todos');
            this.portaDiretaAtiva = false;
            this.iniciadoEmTs = Date.now();
            this.orcamento = Object.assign({}, ORCAMENTO_KEEPALIVE_PADRAO, opcoes.orcamento || {});

            /* 1. Dominios obrigatorios do nucleo */
            this.dominios = new Map();
            DOMINIOS_OBRIGATORIOS.forEach((domId) => {
                this.dominios.set(domId, {
                    id: domId,
                    obrigatorio: true,
                    ativo: true,
                    emIdle: true,
                    totalOperacoes: 0,
                    ultimoTrabalhoTs: 0,
                    ultimoHeartbeatTs: Date.now(),
                    erros: 0,
                    modulosVinculados: Array.from(MODULOS_OBRIGATORIOS_MAPA[domId] || [])
                });
            });

            /* 2. Comunicacao (roteamento, deduplicacao, DLQ) */
            this.comunicacao = {
                totalMensagens: 0,
                totalDedup: 0,
                uidsVistos: new Map(),
                historico: [],
                dlq: []
            };

            /* 3. Interface do Usuario (estado puro sem DOM: indicadores bolinha/rosquinha + fila toasts) */
            this.interfaceUi = {
                indicadores: new Map(),
                filaNotificacoes: [],
                totalPulsos: 0,
                ultimoRefreshTs: 0
            };

            /* 4. Watchdog & Health */
            this.watchdog = {
                processos: new Map(),
                totalAborts: 0,
                totalRecuperacoes: 0,
                ultimoCheckTs: Date.now()
            };
            this.health = {
                modulos: new Map(),
                totalRelatos: 0
            };

            /* 5. Monitoramento & Sincronismo Root <-> Browser */
            this.monitoramento = {
                sessoesAtivas: 0,
                abasMonitoradas: 0,
                ultimoSyncRootTs: 0,
                ultimoSnapshotResumo: null
            };

            /* 6. Gerenciador de Dockers & Sobrevida Dinamica (Keepalive Adaptativo dos demais modulos) */
            this.sobrevidaModulos = new Map();
            this.totalHibernacoes = 0;
            this.totalDespertares = 0;
            this._timerProximoVencimento = null;
            this._proximoVencimentoTs = 0;
        }

        _marcarDominioAtivo(domId, agoraTs = Date.now()) {
            const reg = this.dominios.get(domId);
            if (!reg) return;
            reg.totalOperacoes++;
            reg.ultimoTrabalhoTs = agoraTs;
            reg.ultimoHeartbeatTs = agoraTs;
            reg.emIdle = false;
        }

        /* Registra ou atualiza perfil de sobrevida dinamica (keepalive) de qualquer modulo/docker */
        registrarModuloSobrevida(moduloIdRaw, opcoes = {}, agoraTs = Date.now()) {
            this._marcarDominioAtivo('gerenciador_dockers', agoraTs);
            const id = normId(moduloIdRaw);
            const ant = this.sobrevidaModulos.get(id);
            const obrigatorio = Boolean(opcoes.obrigatorio || (ant && ant.obrigatorio));
            const ttlMinMs = Math.max(3000, Number(opcoes.ttlMinMs || (ant && ant.ttlMinMs) || this.orcamento.ttlMinMs));
            const ttlBaseMs = Math.max(ttlMinMs, Number(opcoes.ttlBaseMs || (ant && ant.ttlBaseMs) || this.orcamento.ttlBaseMs));
            const ttlMaxMs = Math.max(ttlBaseMs, Number(opcoes.ttlMaxMs || (ant && ant.ttlMaxMs) || this.orcamento.ttlMaxMs));
            const reg = {
                id,
                nome: String(opcoes.nome || (ant && ant.nome) || id),
                obrigatorio,
                estado: obrigatorio ? 'ativo' : String(opcoes.estado || (ant && ant.estado) || 'ativo'),
                pesoMemoria: Math.max(1, Math.min(10, Number(opcoes.pesoMemoria || (ant && ant.pesoMemoria) || 2))),
                pesoCpu: Math.max(1, Math.min(10, Number(opcoes.pesoCpu || (ant && ant.pesoCpu) || 1))),
                ttlMinMs,
                ttlBaseMs,
                ttlMaxMs,
                ttlAtualMs: obrigatorio ? ttlMaxMs : Number((ant && ant.ttlAtualMs) || ttlBaseMs),
                ultimoTrabalhoTs: Number(opcoes.ultimoTrabalhoTs || (ant && ant.ultimoTrabalhoTs) || agoraTs),
                expiraEmTs: obrigatorio ? 0 : (agoraTs + ttlBaseMs),
                rajadasRecentes: Number((ant && ant.rajadasRecentes) || 0),
                totalTrabalhos: Number((ant && ant.totalTrabalhos) || 0),
                totalHibernacoes: Number((ant && ant.totalHibernacoes) || 0),
                totalDespertares: Number((ant && ant.totalDespertares) || 0)
            };
            this.sobrevidaModulos.set(id, reg);
            this._reagendarProximoVencimento(agoraTs);
            return clonarLeve(reg);
        }

        /* Renova sobrevida dinamicamente (estende lease com uso real, acorda se hibernado) */
        registrarAtividadeSobrevida(moduloIdRaw, detalhes = {}, agoraTs = Date.now()) {
            this._marcarDominioAtivo('gerenciador_dockers', agoraTs);
            const id = normId(moduloIdRaw);
            let reg = this.sobrevidaModulos.get(id);
            if (!reg) {
                this.registrarModuloSobrevida(id, detalhes, agoraTs);
                reg = this.sobrevidaModulos.get(id);
            }
            let acordou = false;
            if (reg.estado === 'hibernado') {
                reg.estado = 'ativo';
                reg.totalDespertares++;
                this.totalDespertares++;
                acordou = true;
            } else {
                reg.estado = 'ativo';
            }
            const deltaAnt = Math.max(0, agoraTs - Number(reg.ultimoTrabalhoTs || 0));
            if (deltaAnt <= reg.ttlBaseMs) {
                reg.rajadasRecentes = Math.min(10, reg.rajadasRecentes + 1);
            } else {
                reg.rajadasRecentes = Math.max(1, Math.floor(reg.rajadasRecentes / 2));
            }
            reg.ultimoTrabalhoTs = agoraTs;
            reg.totalTrabalhos++;

            if (!reg.obrigatorio) {
                /* Formula adaptativa: cresce proporcional a rajadas reais, limitado pelo peso de memoria/CPU */
                const fatorUso = 1 + (reg.rajadasRecentes * 0.35);
                const fatorPeso = Math.max(0.5, 1.25 - ((reg.pesoMemoria + reg.pesoCpu) * 0.08));
                const ttlCalc = Math.round(reg.ttlBaseMs * fatorUso * fatorPeso);
                reg.ttlAtualMs = Math.max(reg.ttlMinMs, Math.min(reg.ttlMaxMs, ttlCalc));
                reg.expiraEmTs = agoraTs + reg.ttlAtualMs;
            }
            this._reagendarProximoVencimento(agoraTs);
            return { ok: true, id: reg.id, estado: reg.estado, acordou, ttlAtualMs: reg.ttlAtualMs, expiraEmTs: reg.expiraEmTs };
        }

        /* Avalia sobrevida sem polling fixo: hiberna vencidos e reduz TTL se houver pressao de RAM/CPU */
        avaliarSobrevidaDinamica(agoraTs = Date.now()) {
            this._marcarDominioAtivo('gerenciador_dockers', agoraTs);
            const hibernadosAgora = [];
            const ativosNaoNucleo = [];
            let pesoMemAtivo = 0;

            this.sobrevidaModulos.forEach((reg) => {
                if (reg.obrigatorio) {
                    reg.estado = 'ativo';
                    return;
                }
                if (reg.estado !== 'hibernado' && reg.expiraEmTs > 0 && agoraTs >= reg.expiraEmTs) {
                    reg.estado = 'hibernado';
                    reg.rajadasRecentes = 0;
                    reg.ttlAtualMs = reg.ttlMinMs;
                    reg.totalHibernacoes++;
                    this.totalHibernacoes++;
                    hibernadosAgora.push(reg.id);
                    return;
                }
                if (reg.estado !== 'hibernado') {
                    ativosNaoNucleo.push(reg);
                    pesoMemAtivo += reg.pesoMemoria;
                }
            });

            /* Pressao de memoria/concorrencia: se ultrapassar orcamento, hiberna primeiro os mais ociosos e pesados */
            const sobPressao = (ativosNaoNucleo.length > this.orcamento.maxAtivosNaoNucleo) || (pesoMemAtivo > this.orcamento.maxPesoMemoriaGlobal);
            if (sobPressao && ativosNaoNucleo.length > 0) {
                ativosNaoNucleo.sort((a, b) => {
                    const scoreA = (agoraTs - a.ultimoTrabalhoTs) * (a.pesoMemoria + a.pesoCpu);
                    const scoreB = (agoraTs - b.ultimoTrabalhoTs) * (b.pesoMemoria + b.pesoCpu);
                    return scoreB - scoreA;
                });
                while (
                    ativosNaoNucleo.length > 0 &&
                    (ativosNaoNucleo.length > this.orcamento.maxAtivosNaoNucleo || pesoMemAtivo > this.orcamento.maxPesoMemoriaGlobal)
                ) {
                    const vitima = ativosNaoNucleo.shift();
                    if (!vitima) break;
                    /* Nunca hiberna quem acabou de trabalhar ha menos de 3s */
                    if ((agoraTs - vitima.ultimoTrabalhoTs) < 3000) {
                        vitima.ttlAtualMs = Math.max(vitima.ttlMinMs, Math.round(vitima.ttlAtualMs * 0.6));
                        vitima.expiraEmTs = Math.min(vitima.expiraEmTs, agoraTs + vitima.ttlAtualMs);
                        continue;
                    }
                    vitima.estado = 'hibernado';
                    vitima.rajadasRecentes = 0;
                    vitima.ttlAtualMs = vitima.ttlMinMs;
                    vitima.totalHibernacoes++;
                    this.totalHibernacoes++;
                    pesoMemAtivo = Math.max(0, pesoMemAtivo - vitima.pesoMemoria);
                    hibernadosAgora.push(vitima.id);
                }
            }

            this._reagendarProximoVencimento(agoraTs);
            return {
                ok: true,
                hibernadosAgora,
                ativosNaoNucleo: ativosNaoNucleo.length,
                pesoMemAtivo,
                sobPressao,
                proximoVencimentoTs: this._proximoVencimentoTs
            };
        }

        _reagendarProximoVencimento(agoraTs = Date.now()) {
            if (this._timerProximoVencimento) {
                clearTimeout(this._timerProximoVencimento);
                this._timerProximoVencimento = null;
            }
            let menorExpira = 0;
            this.sobrevidaModulos.forEach((reg) => {
                if (reg.obrigatorio || reg.estado === 'hibernado' || !reg.expiraEmTs) return;
                if (menorExpira === 0 || reg.expiraEmTs < menorExpira) menorExpira = reg.expiraEmTs;
            });
            this._proximoVencimentoTs = menorExpira;
            if (menorExpira > 0 && this.emThreadWorkerReal) {
                const delay = Math.max(500, Math.min(60000, menorExpira - agoraTs));
                this._timerProximoVencimento = setTimeout(() => {
                    this._timerProximoVencimento = null;
                    this.avaliarSobrevidaDinamica(Date.now());
                }, delay);
            }
        }

        /* Roteador principal de comandos dos 7 dominios obrigatorios no Web Worker */
        processarComando(tipoRaw, payload = {}, meta = {}) {
            const tipo = String(tipoRaw || '').trim().toUpperCase();
            const agora = Number((meta && meta.agoraTs) || Date.now());

            if (tipo === 'PING' || tipo === 'STATUS') {
                return this.obterResumoCompleto(agora);
            }
            if (tipo === 'COMUNICACAO_ROTEAR') {
                this._marcarDominioAtivo('comunicacao', agora);
                const uid = String(payload.eventoUid || payload.requestId || '');
                if (uid && this.comunicacao.uidsVistos.has(uid)) {
                    this.comunicacao.totalDedup++;
                    return { ok: true, deduplicado: true, uid };
                }
                if (uid) {
                    this.comunicacao.uidsVistos.set(uid, agora);
                    if (this.comunicacao.uidsVistos.size > 400) {
                        const firstK = this.comunicacao.uidsVistos.keys().next().value;
                        this.comunicacao.uidsVistos.delete(firstK);
                    }
                }
                this.comunicacao.totalMensagens++;
                const regMsg = {
                    uid: uid || `wk_${this.comunicacao.totalMensagens}`,
                    origem: normId(payload.origem || 'anon'),
                    destino: normId(payload.destino || '*'),
                    acao: String(payload.acao || 'evento').slice(0, 80),
                    ts: agora
                };
                this.comunicacao.historico.push(regMsg);
                if (this.comunicacao.historico.length > MAX_LOG_COMUNICACAO) this.comunicacao.historico.shift();
                /* Acorda destino automaticamente se for modulo sob sobrevida dinamica */
                if (regMsg.destino !== '*' && this.sobrevidaModulos.has(regMsg.destino)) {
                    this.registrarAtividadeSobrevida(regMsg.destino, { origem: regMsg.origem }, agora);
                }
                return { ok: true, roteado: true, registro: regMsg };
            }
            if (tipo === 'UI_ESTADO_ATUALIZAR') {
                this._marcarDominioAtivo('interface_usuario', agora);
                const idInd = String(payload.id || 'global');
                const antInd = this.interfaceUi.indicadores.get(idInd) || { id: idInd, faseBrilho: 0 };
                const faseNova = (antInd.faseBrilho + 1) % 2;
                const emIdle = Boolean(payload.emIdle);
                const st = {
                    id: idInd,
                    status: String(payload.status || antInd.status || 'conectado'),
                    emIdle,
                    forma: emIdle ? 'rosquinha' : 'solida',
                    faseBrilho: faseNova,
                    ts: agora
                };
                this.interfaceUi.indicadores.set(idInd, st);
                this.interfaceUi.totalPulsos++;
                if (payload.notificacao) {
                    this.interfaceUi.filaNotificacoes.push({
                        modulo: String(payload.modulo || 'Sistema'),
                        texto: String(payload.notificacao).slice(0, 220),
                        ts: agora
                    });
                    if (this.interfaceUi.filaNotificacoes.length > MAX_FILA_UI) this.interfaceUi.filaNotificacoes.shift();
                }
                return { ok: true, indicador: st };
            }
            if (tipo === 'WATCHDOG_PULSO' || tipo === 'WATCHDOG_ABORT') {
                this._marcarDominioAtivo('watchdog', agora);
                const idProc = normId(payload.moduloId || payload.id || 'processo');
                const regW = this.watchdog.processos.get(idProc) || { id: idProc, aborts: 0, ativo: true, ultimoTs: 0 };
                regW.ultimoTs = agora;
                if (tipo === 'WATCHDOG_ABORT') {
                    regW.aborts++;
                    regW.ativo = false;
                    this.watchdog.totalAborts++;
                } else {
                    regW.ativo = true;
                }
                this.watchdog.processos.set(idProc, regW);
                this.watchdog.ultimoCheckTs = agora;
                return { ok: true, processo: clonarLeve(regW) };
            }
            if (tipo === 'HEALTH_RELATO') {
                this._marcarDominioAtivo('health', agora);
                const idMod = normId(payload.moduloId || payload.id || 'modulo');
                const regH = this.health.modulos.get(idMod) || { id: idMod, funcional: true, rodando: true, bugsProprios: 0, errosFuncionais: 0, ultimoTrabalhoTs: 0, ultimoHeartbeatTs: 0 };
                if (typeof payload.funcional === 'boolean') regH.funcional = payload.funcional;
                if (typeof payload.rodando === 'boolean') regH.rodando = payload.rodando;
                regH.ultimoHeartbeatTs = agora;
                if (payload.trabalho === true || Number(payload.ultimoTrabalhoTs || 0) > 0) {
                    regH.ultimoTrabalhoTs = Number(payload.ultimoTrabalhoTs || agora);
                    this.registrarAtividadeSobrevida(idMod, {}, agora);
                }
                if (payload.ehBugProprio) regH.bugsProprios++;
                else if (payload.erroFuncional) regH.errosFuncionais++;
                this.health.modulos.set(idMod, regH);
                this.health.totalRelatos++;
                return { ok: true, modulo: clonarLeve(regH) };
            }
            if (tipo === 'MONITOR_SYNC_ROOT') {
                this._marcarDominioAtivo('monitoramento', agora);
                this._marcarDominioAtivo('sincronismo_root_browser', agora);
                this.monitoramento.sessoesAtivas = Number(payload.sessoesAtivas ?? this.monitoramento.sessoesAtivas);
                this.monitoramento.abasMonitoradas = Number(payload.abasMonitoradas ?? this.monitoramento.abasMonitoradas);
                this.monitoramento.ultimoSyncRootTs = agora;
                if (payload.resumo) this.monitoramento.ultimoSnapshotResumo = clonarLeve(payload.resumo);
                if (payload.snapshotSw && typeof payload.snapshotSw === 'object') {
                    Object.keys(payload.snapshotSw).forEach((kM) => {
                        const it = payload.snapshotSw[kM];
                        if (it && typeof it === 'object') {
                            this.processarComando('HEALTH_RELATO', Object.assign({ moduloId: kM }, it), { agoraTs: agora });
                        }
                    });
                }
                return { ok: true, sincronizadoEmTs: agora, resumo: this.obterResumoCompleto(agora) };
            }
            if (tipo === 'KEEPALIVE_REGISTRAR') {
                return { ok: true, registro: this.registrarModuloSobrevida(payload.moduloId || payload.id, payload, agora) };
            }
            if (tipo === 'KEEPALIVE_RENOVAR') {
                return this.registrarAtividadeSobrevida(payload.moduloId || payload.id, payload, agora);
            }
            if (tipo === 'KEEPALIVE_AVALIAR') {
                return this.avaliarSobrevidaDinamica(agora);
            }
            if (tipo === 'CPU_TAREFA_PARALELA') {
                this._marcarDominioAtivo('gerenciador_dockers', agora);
                const modId = normId(payload.moduloId || 'cpu_generico');
                this.registrarAtividadeSobrevida(modId, { pesoCpu: 3 }, agora);
                return { ok: true, processadoNoWorker: true, emThreadWorkerReal: this.emThreadWorkerReal, moduloId: modId, tipoTarefa: String(payload.tipoTarefa || 'cpu'), ts: agora };
            }

            this.comunicacao.dlq.push({ tipo, ts: agora, erro: 'comando_desconhecido' });
            if (this.comunicacao.dlq.length > MAX_DLQ_WORKER) this.comunicacao.dlq.shift();
            return { ok: false, erro: `Comando de nucleo desconhecido: ${tipo}` };
        }

        obterResumoCompleto(agoraTs = Date.now()) {
            const janIdle = this.orcamento.janelaIdlePadraoMs;
            const doms = [];
            this.dominios.forEach((d) => {
                const emIdleD = !(d.ultimoTrabalhoTs > 0 && (agoraTs - d.ultimoTrabalhoTs) <= janIdle);
                d.emIdle = emIdleD;
                doms.push(Object.assign({}, d, { formaIndicador: emIdleD ? 'rosquinha' : 'solida' }));
            });
            const listaSobrevida = Array.from(this.sobrevidaModulos.values()).map((r) => clonarLeve(r));
            const ativosNaoNucleo = listaSobrevida.filter((r) => !r.obrigatorio && r.estado !== 'hibernado').length;
            const hibernados = listaSobrevida.filter((r) => r.estado === 'hibernado').length;
            const temTrabalhoAtivo = doms.some((d) => !d.emIdle) || ativosNaoNucleo > 0;
            return {
                ok: true,
                emThreadWorkerReal: this.emThreadWorkerReal,
                dockerTag: this.dockerTag,
                dominioFoco: this.dominioFoco,
                portaDiretaAtiva: this.portaDiretaAtiva,
                uptimeMs: Math.max(0, agoraTs - this.iniciadoEmTs),
                dominiosObrigatorios: doms,
                totalDominiosObrigatorios: doms.length,
                comunicacao: {
                    totalMensagens: this.comunicacao.totalMensagens,
                    totalDedup: this.comunicacao.totalDedup,
                    dlqQtd: this.comunicacao.dlq.length
                },
                interfaceUi: {
                    totalIndicadores: this.interfaceUi.indicadores.size,
                    totalPulsos: this.interfaceUi.totalPulsos,
                    filaNotificacoes: this.interfaceUi.filaNotificacoes.length
                },
                watchdog: {
                    totalProcessos: this.watchdog.processos.size,
                    totalAborts: this.watchdog.totalAborts
                },
                health: {
                    totalModulos: this.health.modulos.size,
                    totalRelatos: this.health.totalRelatos
                },
                monitoramento: {
                    sessoesAtivas: this.monitoramento.sessoesAtivas,
                    abasMonitoradas: this.monitoramento.abasMonitoradas,
                    ultimoSyncRootTs: this.monitoramento.ultimoSyncRootTs
                },
                sobrevidaDinamica: {
                    totalRegistrados: listaSobrevida.length,
                    ativosNaoNucleo,
                    hibernados,
                    totalHibernacoes: this.totalHibernacoes,
                    totalDespertares: this.totalDespertares,
                    proximoVencimentoTs: this._proximoVencimentoTs,
                    temTrabalhoAtivo,
                    modulos: listaSobrevida
                }
            };
        }

        /* Executa rotina operacional: destruir */
        destruir() {
            if (this._timerProximoVencimento) {
                clearTimeout(this._timerProximoVencimento);
                this._timerProximoVencimento = null;
            }
            return true;
        }
    }

    const CONSTANTES = Object.freeze({
        DOMINIOS_OBRIGATORIOS,
        MODULOS_OBRIGATORIOS_MAPA,
        ORCAMENTO_KEEPALIVE_PADRAO
    });

    return Object.freeze({ NucleoWorkerEngine, CONSTANTES });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_nucleo_worker";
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
                return { ok: true, eventoUid, eventHash, transporte: 'worker_isolado' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib/lib-nucleo-worker.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
