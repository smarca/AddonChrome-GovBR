/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-barramento-observer.js
- Hash: 0a8b28b977832b1edcf3a287afa4612f
- Sign: 4287447404a2acc862514bc81b1676079150d448e7d92053d40745a41c74061f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-barramento-observer.js
 * - Classe Exportada: JusGovAutomateBarramentoObserver (UMD/IIFE)
 * - Responsabilidade: Padrão Observador (Subject/Publisher) com assinatura seletiva
 *   por tópico e por perfil de consumidor (popup, ministatus, opcoes, studio),
 *   comunicação 100% assíncrona/reativa (zero polling) e revogação automática ao
 *   desconectar portas (custo zero de CPU quando o Studio estiver fechado).
 * - Referências: ADR-012, ADR-013, ARQ-23, ARQ-28.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovAutomateBarramentoObserver = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Perfis oficiais de assinatura seletiva por superfície de interface (ADR-013) */
    const PERFIS_TOPICOS_PERMITIDOS = Object.freeze({
        popup: Object.freeze(['estado']),
        ministatus: Object.freeze(['estado', 'telemetria']),
        opcoes: Object.freeze(['estado', 'watchdog', 'erros']),
        studio: Object.freeze(['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog']),
        sidepanel: Object.freeze(['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog']),
        interno: Object.freeze(['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog'])
    });

    const TOPICOS_VALIDOS = Object.freeze(['estado', 'telemetria', 'erros', 'debug', 'ast', 'watchdog']);

    /**
     * Barramento reativo desacoplado (Padrão Observador) para o subsistema de automação.
     * Mantém snapshots recentes e filas circulares limitadas sem conhecer a UI dos assinantes.
     */
    function _sanitizarPayloadSeguro(valor, profundidade = 0, vistos = null) {
        if (valor === null || valor === undefined) return valor;
        const tp = typeof valor;
        if (tp === 'string') return valor.length > 4000 ? (valor.slice(0, 4000) + '...[truncado]') : valor;
        if (tp === 'number' || tp === 'boolean') return valor;
        if (tp === 'bigint') return String(valor);
        if (tp === 'function' || tp === 'symbol') return undefined;
        if (profundidade >= 6) return '[profundidade_max]';
        const setV = vistos || new WeakSet();
        if (setV.has(valor)) return '[ciclo_detectado]';
        setV.add(valor);
        try {
            if (Array.isArray(valor)) {
                const lim = Math.min(valor.length, 100);
                const arr = new Array(lim);
                for (let i = 0; i < lim; i++) arr[i] = _sanitizarPayloadSeguro(valor[i], profundidade + 1, setV);
                return arr;
            }
            const out = {};
            const ks = Object.keys(valor);
            const limK = Math.min(ks.length, 80);
            for (let i = 0; i < limK; i++) {
                const k = ks[i];
                try {
                    const v = _sanitizarPayloadSeguro(valor[k], profundidade + 1, setV);
                    if (v !== undefined) out[k] = v;
                } catch (_) { out[k] = '[erro_leitura]'; }
            }
            return out;
        } finally {
            setV.delete(valor);
        }
    }

    /* ADR-124: Limites rígidos e política padrão do Módulo de Comunicação (Aviso de Entrega Ativo/Passivo) */
    /* ADR-126 / ENG-15: Direto-First (In-Memory no Comunicador) com IPC como Failback/Cross-Contexto */
    const POLITICA_TRANSPORTE_COMUNICACAO = Object.freeze({
        transportePrimario: 'direto_no_comunicador',
        transporteFailback: 'ipc',
        planoControleVital: 'direto_first_ipc_failback',
        proibirComunicacaoDiretaOutrosModulos: true,
        paresDiretosAutorizados: Object.freeze([
            'health_central<->watchdog_paralelo',
            'health_central<->watchdog_primario'
        ])
    });

    const LIMITES_COMUNICACAO = Object.freeze({
        modosPermitidos: Object.freeze(['nenhum', 'ativo', 'passivo', 'ambos']),
        ttlMinMs: 2000,
        ttlPadraoMs: 30000,
        ttlMaxMs: 120000,
        timeoutRepasseMinMs: 500,
        timeoutRepassePadraoMs: 5000,
        timeoutRepasseMaxMs: 30000,
        maxFilaAvisosGlobal: 400,
        maxFilaPorModuloMin: 5,
        maxFilaPorModuloPadrao: 40,
        maxFilaPorModuloMax: 100
    });

    function _normalizarModoAviso(modoRaw, fallback = 'nenhum') {
        const m = String(modoRaw || '').trim().toLowerCase();
        return LIMITES_COMUNICACAO.modosPermitidos.includes(m) ? m : fallback;
    }

    function _clampNum(val, min, max, padrao) {
        const n = Number(val);
        if (!Number.isFinite(n)) return padrao;
        return Math.max(min, Math.min(max, Math.floor(n)));
    }

    let _seqUidObs = 0;

    function _calcularHashEventoObs(topico, dados) {
        try {
            let base = String(topico || '') + '|';
            if (dados && typeof dados === 'object') {
                const cod = String(dados.codigo || dados.tipo || '');
                const msg = String(dados.mensagem || dados.erro || dados.motivo || '').slice(0, 240);
                const ctx = String(dados.contextoId || dados.processoId || '');
                const tab = String(dados.tabId || '');
                base += `${cod}|${msg}|${ctx}|${tab}`;
            } else {
                base += String(dados ?? '').slice(0, 240);
            }
            let h1 = 0x811c9dc5;
            let h2 = 0x01000193;
            for (let i = 0; i < base.length; i++) {
                const c = base.charCodeAt(i);
                h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
                h2 = Math.imul((h2 + c + i) >>> 0, 0x85ebca6b) >>> 0;
            }
            return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
        } catch (_) {
            return '0000000000000000';
        }
    }

    function _gerarUidEventoObs(hashHex) {
        _seqUidObs = (_seqUidObs + 1) % 1000000;
        return `ev_${Date.now().toString(36)}_${_seqUidObs}_${String(hashHex || '00000000').slice(0, 8)}`;
    }

    class JusGovAutomateBarramentoObserver {
        static get NULL_OBJECT() {
            return Object.freeze({ possuiAssinantes: () => false, assinar: () => () => {}, publicar: () => 0, conectarPorta: () => null, obterSnapshot: () => [], obterEstatisticasConexoes: () => ({ portas: 0, assinantes: 0 }) });
        }
        constructor(opcoes = {}) {
            this._limiteErros = Number(opcoes.limiteErros || 150);
            this._limiteTelemetria = Number(opcoes.limiteTelemetria || 120);
            this._assinantesLocais = new Map();
            this._profundidadePublicacao = 0;
            this._filaReentrada = [];
            this._drenandoReentrada = false;
            this._dedupCrossModulo = new Map();
            this._totalDeduplicadosCrossModulo = 0;
            this._receptoresModulos = new Map();
            this._uidsComunicacao = new Map();
            this._dlqCom = [];
            this._statsCom = { latenciaTotalMs: 0, latenciaAmostras: 0, recebidas: 0, repassadas: 0, falhasRepasse: 0, deduplicadasUid: 0, avisosAtivos: 0, consultasPassivas: 0, avisosExpirados: 0, descartesFilaCheia: 0 };
            this._avisosEntrega = new Map();
            this._politicasModulos = new Map();
            this._portas = new Map();
            this._ultimosSnapshots = new Map();
            this._filaErros = [];
            this._filaTelemetria = [];
            this._seqPorta = 0;

            TOPICOS_VALIDOS.forEach((t) => {
                this._assinantesLocais.set(t, new Set());
            });
        }

        /**
         * Verifica se existe ao menos um assinante local ou remoto (Port) para o tópico informado.
         * Permite curto-circuito Zero-CPU em runtime quando ninguém consome telemetria/debug/ast.
         */
        possuiAssinantes(topico) {
            const setLocal = this._assinantesLocais.get(topico);
            if (setLocal && setLocal.size > 0) return true;
            for (const reg of this._portas.values()) {
                if (reg && reg.topicos && reg.topicos.has(topico)) return true;
            }
            return false;
        }

        /**
         * Registra assinante interno em memória e retorna função de cancelamento idempotente.
         */
        assinar(topico, callback) {
            if (!TOPICOS_VALIDOS.includes(topico) || typeof callback !== 'function') {
                return () => {};
            }
            const conj = this._assinantesLocais.get(topico);
            conj.add(callback);
            return () => {
                try { conj.delete(callback); } catch (_) { }
            };
        }

        /**
         * Registra uma conexão Chrome MV3 Port respeitando a lista de tópicos permitidos pelo perfil.
         * Envia imediatamente o último snapshot disponível (replay) sem exigir polling.
         */
        registrarPorta(port, perfil = 'popup', filtroOpcional = null) {
            if (!port || typeof port.postMessage !== 'function') return null;
            const perfilNorm = Object.prototype.hasOwnProperty.call(PERFIS_TOPICOS_PERMITIDOS, perfil) ? perfil : 'popup';
            const topicos = new Set(PERFIS_TOPICOS_PERMITIDOS[perfilNorm]);
            const id = `porta_${++this._seqPorta}_${perfilNorm}`;
            const registro = {
                id,
                port,
                perfil: perfilNorm,
                topicos,
                filtro: filtroOpcional && typeof filtroOpcional === 'object' ? Object.assign({}, filtroOpcional) : null,
                conectadaEm: Date.now()
            };
            this._portas.set(id, registro);

            if (port.onDisconnect && typeof port.onDisconnect.addListener === 'function') {
                port.onDisconnect.addListener(() => {
                    this._portas.delete(id);
                });
            }

            /* Replay imediato dos snapshots permitidos para o consumidor conectado */
            topicos.forEach((tp) => {
                if (tp === 'erros') {
                    this._enviarSeguroParaPorta(registro, 'erros', {
                        tipo: 'replay',
                        itens: this._filaErros.slice(-40),
                        total: this._filaErros.length
                    });
                } else if (tp === 'telemetria') {
                    this._enviarSeguroParaPorta(registro, 'telemetria', {
                        tipo: 'replay',
                        itens: this._filaTelemetria.slice(-30)
                    });
                } else if (this._ultimosSnapshots.has(tp)) {
                    this._enviarSeguroParaPorta(registro, tp, this._ultimosSnapshots.get(tp));
                }
            });

            return id;
        }

        /**
         * Publica um evento/snapshot em um tópico específico, notificando apenas assinantes interessados.
         */
        publicar(topico, payload) {
            if (!TOPICOS_VALIDOS.includes(topico)) return 0;
            /* Proteção anti-stackoverflow: limita reentrância síncrona e difere excesso para microtask */
            if (this._profundidadePublicacao >= 8) {
                if (this._filaReentrada.length < 64) {
                    this._filaReentrada.push({ topico, payload });
                    this._agendarDrenagemReentrada();
                }
                return 0;
            }
            this._profundidadePublicacao++;
            try {
                const dadosSeguros = _sanitizarPayloadSeguro(payload);
                const agoraPub = Date.now();
                const eventHash = (dadosSeguros && typeof dadosSeguros === 'object' && dadosSeguros.eventHash)
                    ? String(dadosSeguros.eventHash)
                    : _calcularHashEventoObs(topico, dadosSeguros);
                const eventoUid = (dadosSeguros && typeof dadosSeguros === 'object' && dadosSeguros.eventoUid)
                    ? String(dadosSeguros.eventoUid)
                    : _gerarUidEventoObs(eventHash);
                const origemEv = (dadosSeguros && typeof dadosSeguros === 'object' && dadosSeguros.origem) ? String(dadosSeguros.origem) : 'anonimo';

                /* ADR-121: Filtro cross-módulo de mensagens duplicadas sobre o mesmo evento via UID/Hash */
                if (topico === 'erros' || topico === 'watchdog' || topico === 'debug') {
                    const regDedup = this._dedupCrossModulo.get(eventHash);
                    if (regDedup && (agoraPub - regDedup.ts) <= 2500) {
                        regDedup.ocorrencias++;
                        regDedup.ts = agoraPub;
                        if (origemEv && !regDedup.origens.includes(origemEv)) regDedup.origens.push(origemEv);
                        if (regDedup.refFila) {
                            regDedup.refFila.ocorrencias = regDedup.ocorrencias;
                            regDedup.refFila.origens = regDedup.origens.slice(0, 8);
                        }
                        this._totalDeduplicadosCrossModulo++;
                        return 0;
                    }
                    const novoDedup = { ts: agoraPub, ocorrencias: 1, origens: [origemEv], eventoUid, refFila: null };
                    this._dedupCrossModulo.set(eventHash, novoDedup);
                    if (this._dedupCrossModulo.size > 300) {
                        const primK = this._dedupCrossModulo.keys().next().value;
                        if (primK) this._dedupCrossModulo.delete(primK);
                    }
                }
                if (dadosSeguros && typeof dadosSeguros === 'object') {
                    dadosSeguros.eventHash = eventHash;
                    dadosSeguros.eventoUid = eventoUid;
                }
                const envelope = { topico, ts: agoraPub, eventHash, eventoUid, dados: dadosSeguros };

                if (topico === 'erros') {
                    const itemErro = Object.assign({ ts: envelope.ts, eventHash, eventoUid, ocorrencias: 1, origens: [origemEv] }, (dadosSeguros && typeof dadosSeguros === 'object') ? dadosSeguros : { mensagem: String(dadosSeguros || '') });
                    this._filaErros.push(itemErro);
                    const rdRef = this._dedupCrossModulo.get(eventHash); if (rdRef) rdRef.refFila = itemErro;
                    if (this._filaErros.length > this._limiteErros) {
                        this._filaErros.splice(0, this._filaErros.length - this._limiteErros);
                    }
                } else if (topico === 'telemetria') {
                    this._filaTelemetria.push(Object.assign({ ts: envelope.ts }, (dadosSeguros && typeof dadosSeguros === 'object') ? dadosSeguros : { valor: dadosSeguros }));
                    if (this._filaTelemetria.length > this._limiteTelemetria) {
                        this._filaTelemetria.splice(0, this._filaTelemetria.length - this._limiteTelemetria);
                    }
                } else {
                    this._ultimosSnapshots.set(topico, dadosSeguros);
                }

                let entregues = 0;
                const locais = this._assinantesLocais.get(topico);
                if (locais && locais.size > 0) {
                    Array.from(locais).forEach((fn) => {
                        try {
                            const rFn = fn(dadosSeguros, envelope);
                            if (rFn && typeof rFn.catch === 'function') rFn.catch(() => { });
                            entregues++;
                        } catch (_) { }
                    });
                }

                const portasSnap = Array.from(this._portas.values());
                for (let i = 0; i < portasSnap.length; i++) {
                    const reg = portasSnap[i];
                    if (!reg || !reg.topicos || !reg.topicos.has(topico)) continue;
                    if (reg.filtro && reg.filtro.tabId && dadosSeguros && dadosSeguros.tabId && Number(reg.filtro.tabId) !== Number(dadosSeguros.tabId)) {
                        continue;
                    }
                    if (this._enviarSeguroParaPorta(reg, topico, dadosSeguros)) entregues++;
                }
                return entregues;
            } catch (_) {
                return 0;
            } finally {
                this._profundidadePublicacao = Math.max(0, this._profundidadePublicacao - 1);
            }
        }

        _agendarDrenagemReentrada() {
            if (this._drenandoReentrada) return;
            this._drenandoReentrada = true;
            Promise.resolve().then(() => {
                try {
                    let passos = 0;
                    while (this._filaReentrada.length > 0 && passos < 32) {
                        const item = this._filaReentrada.shift();
                        passos++;
                        if (item) this.publicar(item.topico, item.payload);
                    }
                } catch (_) { } finally {
                    this._drenandoReentrada = false;
                    if (this._filaReentrada.length > 0) this._agendarDrenagemReentrada();
                }
            });
        }

        _enviarSeguroParaPorta(registro, topico, dados) {
            try {
                registro.port.postMessage({
                    __jusgovObserver: true,
                    topico,
                    ts: Date.now(),
                    dados
                });
                return true;
            } catch (_) {
                this._portas.delete(registro.id);
                return false;
            }
        }

        /**
         * Retorna o último snapshot armazenado para o tópico ou a fila histórica limitada.
         */
        atualizarTopicosPorta(portId, listaTopicos) {
            const reg = this._portas.get(portId);
            if (!reg || !Array.isArray(listaTopicos)) return false;
            const permitidos = PERFIS_TOPICOS_PERMITIDOS[reg.perfil] || TOPICOS_VALIDOS;
            reg.topicos = new Set(listaTopicos.filter((t) => permitidos.includes(t)));
            return true;
        }

        obterSnapshot(topico) {
            if (topico === 'erros') return this._filaErros.slice();
            if (topico === 'telemetria') return this._filaTelemetria.slice();
            return this._ultimosSnapshots.get(topico) || null;
        }

        /**
         * Limpa fila de erros/telemetria (ex.: após reset ou atualização de script por data).
         */
        limparFila(topico = 'erros') {
            if (topico === 'erros') this._filaErros = [];
            else if (topico === 'telemetria') this._filaTelemetria = [];
        }

        /**
         * Retorna resumo da topologia de assinantes ativos agrupados por perfil.
         */
        /**
         * ADR-123: Registra um módulo como receptor oficial no barramento de comunicação inter-módulos.
         */
        registrarReceptorModulo(moduloId, handlerFn) {
            try {
                const id = String(moduloId || '').trim().toLowerCase();
                if (!id || typeof handlerFn !== 'function') return () => { };
                this._receptoresModulos.set(id, handlerFn);
                return () => { try { if (this._receptoresModulos.get(id) === handlerFn) this._receptoresModulos.delete(id); } catch (_) { } };
            } catch (_) {
                return () => { };
            }
        }

        /**
         * ADR-124: Negocia política padrão de comunicação de um módulo dentro dos limites rígidos do comunicador.
         */
        negociarPoliticaComunicacao(moduloIdRaw, proposta = {}) {
            try {
                const moduloId = String(moduloIdRaw || '').trim().toLowerCase();
                if (!moduloId) return { ok: false, erro: 'moduloId_obrigatorio', limites: LIMITES_COMUNICACAO };
                const modoSol = _normalizarModoAviso(proposta.modoAvisoEntrega || proposta.modo, 'nenhum');
                const ttlSol = _clampNum(proposta.ttlAvisoMs ?? proposta.ttlMs, LIMITES_COMUNICACAO.ttlMinMs, LIMITES_COMUNICACAO.ttlMaxMs, LIMITES_COMUNICACAO.ttlPadraoMs);
                const toSol = _clampNum(proposta.timeoutRepasseMs, LIMITES_COMUNICACAO.timeoutRepasseMinMs, LIMITES_COMUNICACAO.timeoutRepasseMaxMs, LIMITES_COMUNICACAO.timeoutRepassePadraoMs);
                const maxFilaSol = _clampNum(proposta.maxFilaAvisos, LIMITES_COMUNICACAO.maxFilaPorModuloMin, LIMITES_COMUNICACAO.maxFilaPorModuloMax, LIMITES_COMUNICACAO.maxFilaPorModuloPadrao);

                const ajustadoPorLimite = Boolean(
                    (proposta.ttlAvisoMs !== undefined && Number(proposta.ttlAvisoMs) !== ttlSol)
                    || (proposta.timeoutRepasseMs !== undefined && Number(proposta.timeoutRepasseMs) !== toSol)
                    || (proposta.maxFilaAvisos !== undefined && Number(proposta.maxFilaAvisos) !== maxFilaSol)
                );
                const politica = Object.freeze({
                    moduloId,
                    modoAvisoEntrega: modoSol,
                    ttlAvisoMs: ttlSol,
                    timeoutRepasseMs: toSol,
                    maxFilaAvisos: maxFilaSol,
                    negociadaEm: Date.now()
                });
                this._politicasModulos.set(moduloId, politica);
                return { ok: true, moduloId, politicaNegociada: politica, ajustadoPorLimite, limites: LIMITES_COMUNICACAO };
            } catch (eN) {
                return { ok: false, erro: String((eN && eN.message) || eN), limites: LIMITES_COMUNICACAO };
            }
        }

        _purgarAvisosObsoletos(agora = Date.now()) {
            if (this._ultimaPurgaAvisosTs && (agora - this._ultimaPurgaAvisosTs) < 5000) return;
            this._ultimaPurgaAvisosTs = agora;
            try {
                this._avisosEntrega.forEach((av, uid) => {
                    if (!av || agora > Number(av.expiraEm || 0)) {
                        this._avisosEntrega.delete(uid);
                        this._statsCom.avisosExpirados++;
                    }
                });
                while (this._avisosEntrega.size > LIMITES_COMUNICACAO.maxFilaAvisosGlobal) {
                    const primK = this._avisosEntrega.keys().next().value;
                    if (!primK) break;
                    this._avisosEntrega.delete(primK);
                    this._statsCom.descartesFilaCheia++;
                }
            } catch (_) { }
        }

        /**
         * ADR-124: Consulta PASSIVA (pull) do status de entrega de uma mensagem pré-agendada pelo UID.
         */
        consultarAvisoEntrega(eventoUidRaw, consumir = false) {
            try {
                const agora = Date.now();
                this._purgarAvisosObsoletos(agora);
                this._statsCom.consultasPassivas++;
                const uid = String(eventoUidRaw || '').trim();
                if (!uid) return { ok: false, encontrado: false, obsoleto: false, erro: 'uid_vazio' };
                const reg = this._avisosEntrega.get(uid);
                if (!reg) return { ok: true, encontrado: false, obsoleto: true, eventoUid: uid, status: 'nao_encontrado_ou_expirado' };
                const copia = Object.assign({ ok: true, encontrado: true, obsoleto: false, restanteMs: Math.max(0, reg.expiraEm - agora) }, reg);
                if (consumir && reg.status !== 'pendente') this._avisosEntrega.delete(uid);
                return copia;
            } catch (eQ) {
                return { ok: false, encontrado: false, erro: String((eQ && eQ.message) || eQ) };
            }
        }

        /**
         * ADR-123 / ADR-124: Roteador inter-módulos com UID/Hash anti-duplicidade, ACK_RECEBIMENTO imediato
         * e Aviso de Entrega pré-agendado (`nenhum` | `ativo` | `passivo` | `ambos`) com TTL e fila limitada.
         */
        obterMetricasComunicacao() {
            const st = this._statsCom || {};
            const am = Number(st.latenciaAmostras || 0);
            return {
                stats: Object.assign({}, st),
                latenciaMediaMs: am > 0 ? Math.round((Number(st.latenciaTotalMs || 0) / am) * 100) / 100 : 0,
                dlqCount: Array.isArray(this._dlqCom) ? this._dlqCom.length : 0,
                ultimasDlq: Array.isArray(this._dlqCom) ? this._dlqCom.slice(-10) : []
            };
        }

        enviarComunicacao(opcoes = {}) {
            try {
                const agora = Date.now();
                this._purgarAvisosObsoletos(agora);
                const origem = String(opcoes.origem || 'anonimo').trim().toLowerCase();
                const owner = String(opcoes.owner || opcoes.ownerMensagem || opcoes.moduloOrigem || origem || 'sistema').trim();
                const destino = String(opcoes.destino || '*').trim().toLowerCase();
                const acao = String(opcoes.acao || 'evento').trim();
                const polMod = this._politicasModulos.get(origem) || null;

                /* Pré-agendamento do estilo de aviso de entrega (por mensagem ou herdado da política negociada) */
                const modoPadrao = polMod ? polMod.modoAvisoEntrega : (opcoes.solicitarConfirmacaoRepasse || typeof opcoes.onRepasse === 'function' ? 'ativo' : 'nenhum');
                const modoAviso = opcoes.modoAvisoEntrega !== undefined
                    ? _normalizarModoAviso(opcoes.modoAvisoEntrega, modoPadrao)
                    : modoPadrao;
                const querAtivo = (modoAviso === 'ativo' || modoAviso === 'ambos');
                const querPassivo = (modoAviso === 'passivo' || modoAviso === 'ambos');
                const ttlAvisoMs = _clampNum(
                    opcoes.ttlAvisoMs ?? (polMod && polMod.ttlAvisoMs),
                    LIMITES_COMUNICACAO.ttlMinMs,
                    LIMITES_COMUNICACAO.ttlMaxMs,
                    LIMITES_COMUNICACAO.ttlPadraoMs
                );
                const timeoutRepasseMs = _clampNum(
                    opcoes.timeoutRepasseMs ?? (polMod && polMod.timeoutRepasseMs),
                    LIMITES_COMUNICACAO.timeoutRepasseMinMs,
                    LIMITES_COMUNICACAO.timeoutRepasseMaxMs,
                    LIMITES_COMUNICACAO.timeoutRepassePadraoMs
                );

                const payloadSeguro = _sanitizarPayloadSeguro(opcoes.payload || {});
                const eventHash = opcoes.eventHash ? String(opcoes.eventHash) : _calcularHashEventoObs(`${destino}:${acao}`, payloadSeguro);
                const eventoUid = opcoes.eventoUid ? String(opcoes.eventoUid) : _gerarUidEventoObs(eventHash);
                const dataMensagemTs = agora;
                const dataMensagemIso = new Date(agora).toISOString();
                const dataMensagemFmt = new Date(agora).toLocaleString('pt-BR');
                const latMs = Math.max(0, Date.now() - agora);
                this._statsCom.latenciaTotalMs = (this._statsCom.latenciaTotalMs || 0) + latMs;
                this._statsCom.latenciaAmostras = (this._statsCom.latenciaAmostras || 0) + 1;
                const chaveDedup = `${eventoUid}|${eventHash}`;

                this._statsCom.recebidas++;
                const jaVisto = this._uidsComunicacao.get(chaveDedup) || this._uidsComunicacao.get(eventoUid);
                if (jaVisto && (agora - jaVisto.ts) <= 5000) {
                    this._statsCom.deduplicadasUid++;
                    const ackDup = {
                        ok: true,
                        ackRecebimento: true,
                        deduplicado: true,
                        modoAvisoEntrega: modoAviso,
                        eventoUid,
                        eventHash,
                        tsRecebimento: agora
                    };
                    if (querAtivo) {
                        const repDup = { ackRepasse: true, ok: true, entregue: true, deduplicado: true, destino, eventoUid, eventHash, tsRepasse: agora };
                        if (typeof opcoes.onRepasse === 'function') { try { opcoes.onRepasse(repDup); } catch (_) { } }
                        ackDup.promessaRepasse = Promise.resolve(repDup);
                    }
                    return ackDup;
                }

                const regUid = { ts: agora, origem, destino, acao, eventoUid, eventHash };
                this._uidsComunicacao.set(chaveDedup, regUid);
                this._uidsComunicacao.set(eventoUid, regUid);
                if (this._uidsComunicacao.size > 500) {
                    const k0 = this._uidsComunicacao.keys().next().value;
                    if (k0) this._uidsComunicacao.delete(k0);
                }

                /* Registra entrada pendente na fila limitada se o modo incluir consulta passiva */
                let regAviso = null;
                if (querPassivo) {
                    const maxMod = polMod ? polMod.maxFilaAvisos : LIMITES_COMUNICACAO.maxFilaPorModuloPadrao;
                    let qtdMod = 0;
                    let primUidMod = null;
                    this._avisosEntrega.forEach((v, k) => {
                        if (v && v.origem === origem) {
                            qtdMod++;
                            if (!primUidMod) primUidMod = k;
                        }
                    });
                    if (qtdMod >= maxMod && primUidMod) {
                        this._avisosEntrega.delete(primUidMod);
                        this._statsCom.descartesFilaCheia++;
                    }
                    regAviso = {
                        eventoUid,
                        eventHash,
                        origem,
                        destino,
                        acao,
                        modoAvisoEntrega: modoAviso,
                        status: 'pendente',
                        entregue: false,
                        criadoEm: agora,
                        tsRepasse: 0,
                        expiraEm: agora + ttlAvisoMs,
                        erro: ''
                    };
                    this._avisosEntrega.set(eventoUid, regAviso);
                }

                const envelopeCom = { origem, destino, acao, payload: payloadSeguro, eventoUid, eventHash, ts: agora };

                /* 1) ACK_RECEBIMENTO imediato */
                const ack = {
                    ok: true,
                    ackRecebimento: true,
                    deduplicado: false,
                    modoAvisoEntrega: modoAviso,
                    ttlAvisoMs: querPassivo ? ttlAvisoMs : 0,
                    timeoutRepasseMs,
                    eventoUid,
                    eventHash,
                    owner,
                    dataMensagemTs,
                    dataMensagemIso,
                    dataMensagemFmt,
                    tsRecebimento: agora
                };

                /* 2) Repasse assíncrono isolado com timeout + Aviso Ativo e/ou Atualização Passiva */
                const executarRepasse = async () => {
                    let entregue = false;
                    let erroRep = '';
                    const comTimeoutRep = (fn) => Promise.race([
                        Promise.resolve().then(fn),
                        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout_repasse')), timeoutRepasseMs))
                    ]);
                    try {
                        await comTimeoutRep(async () => {
                            if (destino === '*') {
                                const handlers = Array.from(this._receptoresModulos.entries());
                                await Promise.allSettled(handlers.map(async ([idR, fnR]) => {
                                    if (idR === origem) return;
                                    try { await fnR(envelopeCom); entregue = true; } catch (_) { }
                                }));
                            } else {
                                const fnDest = this._receptoresModulos.get(destino);
                                if (typeof fnDest === 'function') {
                                    await fnDest(envelopeCom);
                                    entregue = true;
                                } else {
                                    const topFb = destino.includes('watchdog') ? 'watchdog' : 'telemetria';
                                    entregue = this.publicar(topFb, envelopeCom) > 0;
                                }
                            }
                        });
                        if (entregue) this._statsCom.repassadas++;
                        else this._statsCom.falhasRepasse++;
                    } catch (eR) {
                        this._statsCom.falhasRepasse++;
                        erroRep = String((eR && eR.message) || eR);
                    }

                    const tsFim = Date.now();
                    const confRepasse = {
                        ackRepasse: true,
                        ok: entregue && !erroRep,
                        entregue,
                        status: (entregue && !erroRep) ? 'entregue' : (erroRep === 'timeout_repasse' ? 'timeout' : 'falha'),
                        destino,
                        eventoUid,
                        eventHash,
                        tsRepasse: tsFim,
                        erro: erroRep
                    };

                    if (regAviso) {
                        regAviso.status = confRepasse.status;
                        regAviso.entregue = confRepasse.entregue;
                        regAviso.tsRepasse = tsFim;
                        regAviso.erro = erroRep;
                    }

                    if (querAtivo) {
                        this._statsCom.avisosAtivos++;
                        if (typeof opcoes.onRepasse === 'function') {
                            try { opcoes.onRepasse(confRepasse); } catch (_) { }
                        }
                        /* Se o remetente também é um receptor registrado, envia aviso ativo de entrega para ele */
                        const fnOrigem = this._receptoresModulos.get(origem);
                        if (typeof fnOrigem === 'function' && opcoes.notificarReceptorOrigem !== false && origem !== destino) {
                            try {
                                Promise.resolve(fnOrigem({
                                    origem: 'comunicacao',
                                    destino: origem,
                                    acao: 'aviso_entrega',
                                    payload: confRepasse,
                                    eventoUid: `ack_${eventoUid}`,
                                    eventHash,
                                    ts: tsFim
                                })).catch(() => { });
                            } catch (_) { }
                        }
                    }
                    return confRepasse;
                };

                const prom = Promise.resolve().then(executarRepasse);
                prom.catch(() => { });
                if (querAtivo) ack.promessaRepasse = prom;
                return ack;
            } catch (eC) {
                return { ok: false, ackRecebimento: false, erro: String((eC && eC.message) || eC) };
            }
        }

        /**
         * ADR-126 / ENG-15: Despacha comunicação com prioridade máxima via barramento local (Direto-First,
         * latência zero e sem serialização) quando o receptor está no mesmo processo; aciona IPC
         * (`AUTOMATE_COMUNICACAO_ENVIAR`) como failback/ponte quando o alvo está em outro contexto ou falha.
         */
        enviarComPrioridade(opcoes = {}) {
            try {
                const destino = String(opcoes.destino || '*').trim().toLowerCase();
                const temReceptorLocal = destino === '*'
                    ? (this._receptoresModulos.size > 0)
                    : this._receptoresModulos.has(destino);
                if (temReceptorLocal) {
                    const ackLoc = this.enviarComunicacao(opcoes);
                    if (ackLoc && ackLoc.ok) {
                        return Promise.resolve(Object.assign({ via: 'direto_local_primario' }, ackLoc));
                    }
                }
                /* Failback / Ponte Cross-Contexto via IPC */
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const payloadIpc = {
                        acao: 'AUTOMATE_COMUNICACAO_ENVIAR',
                        origem: String(opcoes.origem || 'anonimo').trim().toLowerCase(),
                        destino,
                        subacao: String(opcoes.acao || 'evento').trim(),
                        payload: opcoes.payload || {},
                        eventoUid: opcoes.eventoUid || '',
                        eventHash: opcoes.eventHash || '',
                        modoAvisoEntrega: opcoes.modoAvisoEntrega,
                        ttlAvisoMs: opcoes.ttlAvisoMs,
                        timeoutRepasseMs: opcoes.timeoutRepasseMs,
                        solicitarConfirmacaoRepasse: Boolean(opcoes.solicitarConfirmacaoRepasse)
                    };
                    return new Promise((resolve) => {
                        let concluido = false;
                        const tOut = setTimeout(() => {
                            if (concluido) return;
                            concluido = true;
                            resolve(Object.assign({ via: 'failback_ipc_timeout_local' }, this.enviarComunicacao(opcoes)));
                        }, 3000);
                        try {
                            chrome.runtime.sendMessage(payloadIpc, (resp) => {
                                if (concluido) return;
                                concluido = true;
                                clearTimeout(tOut);
                                if ((chrome.runtime && chrome.runtime.lastError) || !resp || resp.ok === false) {
                                    resolve(Object.assign({ via: 'failback_local_pos_ipc' }, this.enviarComunicacao(opcoes)));
                                    return;
                                }
                                resolve(Object.assign({ via: 'ipc_failback_cross_context' }, resp));
                            });
                        } catch (_) {
                            if (concluido) return;
                            concluido = true;
                            clearTimeout(tOut);
                            resolve(Object.assign({ via: 'failback_local_excecao_ipc' }, this.enviarComunicacao(opcoes)));
                        }
                    });
                }
                return Promise.resolve(Object.assign({ via: 'direto_local_unico' }, this.enviarComunicacao(opcoes)));
            } catch (eP) {
                return Promise.resolve({ ok: false, erro: String((eP && eP.message) || eP) });
            }
        }

        enviarViaIpcComFailback(opcoes = {}) {
            return this.enviarComPrioridade(opcoes);
        }

        obterEstatisticasComunicacao() {
            this._purgarAvisosObsoletos();
            return {
                recebidas: this._statsCom.recebidas,
                repassadas: this._statsCom.repassadas,
                falhasRepasse: this._statsCom.falhasRepasse,
                deduplicadasUid: this._statsCom.deduplicadasUid,
                avisosAtivos: this._statsCom.avisosAtivos,
                consultasPassivas: this._statsCom.consultasPassivas,
                avisosExpirados: this._statsCom.avisosExpirados,
                descartesFilaCheia: this._statsCom.descartesFilaCheia,
                avisosEmFila: this._avisosEntrega.size,
                politicasNegociadas: this._politicasModulos.size,
                limites: LIMITES_COMUNICACAO,
                politicaTransporte: POLITICA_TRANSPORTE_COMUNICACAO,
                receptoresAtivos: Array.from(this._receptoresModulos.keys())
            };
        }

        obterEstatisticasConexoes() {
            const porPerfil = { popup: 0, ministatus: 0, opcoes: 0, studio: 0, interno: 0 };
            this._portas.forEach((reg) => {
                if (reg && Object.prototype.hasOwnProperty.call(porPerfil, reg.perfil)) {
                    porPerfil[reg.perfil]++;
                }
            });
            return {
                totalPortas: this._portas.size,
                studioConectado: porPerfil.studio > 0,
                porPerfil,
                totalErrosEmBuffer: this._filaErros.length,
                totalTelemetriaEmBuffer: this._filaTelemetria.length,
                totalDeduplicadosCrossModulo: this._totalDeduplicadosCrossModulo,
                comunicacao: this.obterEstatisticasComunicacao()
            };
        }
    }

    JusGovAutomateBarramentoObserver.PERFIS_TOPICOS_PERMITIDOS = PERFIS_TOPICOS_PERMITIDOS;
    JusGovAutomateBarramentoObserver.TOPICOS_VALIDOS = TOPICOS_VALIDOS;
    return JusGovAutomateBarramentoObserver;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_barramento_observer";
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
            origem: "src/mod-automate/automate-barramento-observer.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
