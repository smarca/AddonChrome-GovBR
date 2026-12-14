/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Watchdog Paralelo de Processos Críticos)
- Origem: src/mod-automate/automate-watchdog-paralelo.js
- Hash: 1f65f6a87df04a7867093e030bd8079a
- Sign: 6f871b2b771ea12b0d3a8a91549d4cea431468fc47c0b2d44e9d9ad8da3b70b7
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-watchdog-paralelo.js
 * - Classe Exportada: JusGovWatchdogParalelo (self.JusGovWatchdogParalelo)
 * - Responsabilidade: Guardião paralelo multi-concorrente para processos críticos que nunca podem
 *   ser fechados indevidamente (Monitor Global, Barramento Observer, Watchdog Primário, Offscreen,
 *   Observador de Interface e sessões vitais). Executa sondas e recuperações em lotes paralelos
 *   (`Promise.allSettled`), registra log persistente de fechamentos indevidos (`FECHAMENTO_INDEVIDO`),
 *   comunica-se bidirecionalmente com o Observador de Interface e com a Central de Mensagens (`syslogd`).
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ADR-116, ADR-118, ADR-119.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovWatchdogParalelo = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const CHAVE_STORAGE = 'jusgovWatchdogParaleloEstadoV1';
    const MAX_PROCESSOS = 150;
    const MAX_LOGS_INDEVIDOS = 200;
    const LOTE_PARALELO_PADRAO = 8;
    const TIMEOUT_SONDA_MS = 5000;
    const TIMEOUT_RECUPERACAO_MS = 8000;
    const JANELA_BACKOFF_MS = 60000;
    const MAX_RECUPERACOES_POR_JANELA = 5;

    function _sanitizarSeguro(val, prof = 0, vistos = null) {
        if (val === null || val === undefined) return val;
        const tp = typeof val;
        if (tp === 'string') return val.length > 1500 ? (val.slice(0, 1500) + '...') : val;
        if (tp === 'number' || tp === 'boolean') return val;
        if (tp === 'bigint') return String(val);
        if (tp === 'function' || tp === 'symbol') return undefined;
        if (prof >= 5) return '[profundidade_max]';
        const setV = vistos || new WeakSet();
        if (setV.has(val)) return '[ciclo]';
        setV.add(val);
        try {
            if (Array.isArray(val)) {
                const lim = Math.min(val.length, 50);
                const outA = new Array(lim);
                for (let i = 0; i < lim; i++) outA[i] = _sanitizarSeguro(val[i], prof + 1, setV);
                return outA;
            }
            const outO = {};
            const ks = Object.keys(val);
            const limK = Math.min(ks.length, 40);
            for (let i = 0; i < limK; i++) {
                const k = ks[i];
                try {
                    const v = _sanitizarSeguro(val[k], prof + 1, setV);
                    if (v !== undefined) outO[k] = v;
                } catch (_) { outO[k] = '[erro]'; }
            }
            return outO;
        } finally {
            setV.delete(val);
        }
    }

    function _comTimeout(fnOuProm, ms, rotulo = 'timeout') {
        return Promise.race([
            Promise.resolve().then(() => (typeof fnOuProm === 'function' ? fnOuProm() : fnOuProm)),
            new Promise((_, rej) => setTimeout(() => rej(new Error(rotulo)), Math.max(200, Number(ms) || 5000)))
        ]);
    }

    const NULL_WATCHDOG_PARALELO = Object.freeze({
        inicializar: async () => false,
        vincularMonitorGlobal: () => false,
        registrarProcessoCritico: () => null,
        removerProcessoCritico: () => false,
        alimentarProcesso: () => false,
        registrarFechamentoIndevido: () => null,
        receberEventoObservadorInterface: () => null,
        executarCicloParalelo: async () => ({ estado: 'inativo', totalProcessos: 0, fechamentosIndevidos: [] }),
        limparLogsIndevidos: () => false,
        obterResumo: () => ({ estado: 'inativo', totalProcessos: 0, processos: [], fechamentosIndevidos: [], observadorInterface: null })
    });

    class JusGovWatchdogParalelo {
        static get NULL_OBJECT() {
            return NULL_WATCHDOG_PARALELO;
        }

        constructor(opcoes = {}) {
            this._monitorGlobal = opcoes.monitorGlobal || null;
            this._observer = opcoes.observer || (this._monitorGlobal && this._monitorGlobal.observer) || null;
            this._processos = new Map();
            this._fechamentosIndevidos = [];
            this._estadoInterface = { ultimoHeartbeatTs: 0, abasObservadas: {}, totalEventosUi: 0, ultimoErroUi: '' };
            this._cicloEmAndamento = false;
            this._profundidadeEvento = 0;
            this._totalCiclos = 0;
            this._totalRecuperacoes = 0;
            this._ultimoCicloTs = 0;
            this._inicializado = false;
            this._uidsRecebidosWdt = new Map();
        }

        vincularMonitorGlobal(monitorGlobal) {
            try {
                if (!monitorGlobal) return false;
                this._monitorGlobal = monitorGlobal;
                if (monitorGlobal.observer) {
                    this._observer = monitorGlobal.observer;
                    if (typeof this._observer.registrarReceptorModulo === 'function') {
                        this._observer.registrarReceptorModulo('watchdog_paralelo', (env) => {
                            if (!env || !env.payload) return;
                            if (env.eventoUid && this._uidsRecebidosWdt.has(env.eventoUid)) return;
                            if (env.eventoUid) {
                                this._uidsRecebidosWdt.set(env.eventoUid, Date.now());
                                if (this._uidsRecebidosWdt.size > 300) {
                                    const k0 = this._uidsRecebidosWdt.keys().next().value;
                                    if (k0) this._uidsRecebidosWdt.delete(k0);
                                }
                            }
                            if (env.acao === 'registrar_fechamento_indevido') {
                                this.registrarFechamentoIndevido(env.payload.id || env.origem, env.payload.motivo || 'via_secundaria', Object.assign({ eventoUid: env.eventoUid }, env.payload));
                            } else if (env.acao === 'alimentar_processo') {
                                this.alimentarProcesso(env.payload.id || env.origem, env.payload);
                            }
                        });
                    }
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        async inicializar() {
            if (this._inicializado) return true;
            this._inicializado = true;
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session && typeof chrome.storage.session.get === 'function') {
                    const st = await chrome.storage.session.get([CHAVE_STORAGE]).catch(() => ({}));
                    const salvo = st && st[CHAVE_STORAGE];
                    if (salvo && Array.isArray(salvo.fechamentosIndevidos)) {
                        this._fechamentosIndevidos = salvo.fechamentosIndevidos.slice(-MAX_LOGS_INDEVIDOS);
                    }
                    if (salvo && salvo.estadoInterface && typeof salvo.estadoInterface === 'object') {
                        this._estadoInterface = Object.assign(this._estadoInterface, salvo.estadoInterface);
                    }
                }
            } catch (_) { }
            return true;
        }

        _persistirSeguro() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session && typeof chrome.storage.session.set === 'function') {
                    chrome.storage.session.set({
                        [CHAVE_STORAGE]: {
                            fechamentosIndevidos: this._fechamentosIndevidos.slice(-MAX_LOGS_INDEVIDOS),
                            estadoInterface: _sanitizarSeguro(this._estadoInterface),
                            ts: Date.now()
                        }
                    }).catch(() => { });
                }
            } catch (_) { }
        }

        /**
         * Registra um processo crítico/vital que não deve ser fechado indevidamente.
         */
        registrarProcessoCritico(idRaw, opcoes = {}) {
            try {
                const id = String(idRaw || '').trim();
                if (!id) return null;
                if (this._processos.size >= MAX_PROCESSOS && !this._processos.has(id)) {
                    const primK = this._processos.keys().next().value;
                    if (primK) this._processos.delete(primK);
                }
                const existente = this._processos.get(id);
                const agora = Date.now();
                const reg = {
                    id,
                    nome: String(opcoes.nome || (existente && existente.nome) || id),
                    categoria: String(opcoes.categoria || (existente && existente.categoria) || 'sistema'),
                    nuncaFechar: opcoes.nuncaFechar !== false,
                    limiteSilencioMs: Math.max(5000, Number(opcoes.limiteSilencioMs || (existente && existente.limiteSilencioMs) || 90000)),
                    tabId: Number(opcoes.tabId ?? (existente && existente.tabId) ?? 0),
                    contextoId: String(opcoes.contextoId || (existente && existente.contextoId) || ''),
                    sonda: typeof opcoes.sonda === 'function' ? opcoes.sonda : (existente ? existente.sonda : null),
                    recuperar: typeof opcoes.recuperar === 'function' ? opcoes.recuperar : (existente ? existente.recuperar : null),
                    ultimoHeartbeatTs: agora,
                    status: 'ativo',
                    falhasConsecutivas: existente ? existente.falhasConsecutivas : 0,
                    recuperacoesJanela: existente ? existente.recuperacoesJanela : [],
                    criadoEm: existente ? existente.criadoEm : agora
                };
                this._processos.set(id, reg);
                return reg;
            } catch (_) {
                return null;
            }
        }

        removerProcessoCritico(idRaw) {
            try {
                return this._processos.delete(String(idRaw || '').trim());
            } catch (_) {
                return false;
            }
        }

        alimentarProcesso(idRaw, meta = {}) {
            try {
                const id = String(idRaw || '').trim();
                if (!id) return false;
                const reg = this._processos.get(id);
                if (!reg) {
                    this.registrarProcessoCritico(id, meta);
                    return true;
                }
                reg.ultimoHeartbeatTs = Date.now();
                reg.status = 'ativo';
                reg.falhasConsecutivas = 0;
                if (meta && meta.tabId !== undefined) reg.tabId = Number(meta.tabId) || 0;
                if (meta && meta.contextoId) reg.contextoId = String(meta.contextoId);
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * Registra fechamento indevido de processo vital, notifica Central de Mensagens (`syslogd ALERT`)
         * e publica no Barramento Observer com proteção contra recursão/stackoverflow.
         */
        registrarFechamentoIndevido(idRaw, motivo = 'encerramento_inesperado', detalhes = {}) {
            if (this._profundidadeEvento >= 4) return null;
            if (detalhes && detalhes.eventoUid && this._uidsRecebidosWdt.has(detalhes.eventoUid)) return null;
            if (detalhes && detalhes.eventoUid) this._uidsRecebidosWdt.set(detalhes.eventoUid, Date.now());
            this._profundidadeEvento++;
            try {
                const id = String(idRaw || 'desconhecido').trim();
                const agora = Date.now();
                const reg = this._processos.get(id);
                if (reg) {
                    reg.status = 'fechado_indevidamente';
                    reg.falhasConsecutivas++;
                }
                const entrada = {
                    ts: agora,
                    processoId: id,
                    nome: (reg && reg.nome) || String(detalhes.nome || id),
                    categoria: (reg && reg.categoria) || String(detalhes.categoria || 'sistema'),
                    motivo: String(motivo || 'encerramento_inesperado').slice(0, 300),
                    tabId: Number(detalhes.tabId ?? (reg && reg.tabId) ?? 0),
                    contextoId: String(detalhes.contextoId || (reg && reg.contextoId) || ''),
                    recuperado: Boolean(detalhes.recuperado),
                    meta: _sanitizarSeguro(detalhes)
                };
                this._fechamentosIndevidos.push(entrada);
                if (this._fechamentosIndevidos.length > MAX_LOGS_INDEVIDOS) {
                    this._fechamentosIndevidos.splice(0, this._fechamentosIndevidos.length - MAX_LOGS_INDEVIDOS);
                }
                this._persistirSeguro();

                const msgCentral = `Fechamento indevido detectado no processo crítico "${entrada.nome}" (${id}): ${entrada.motivo}.`;
                try {
                    if (this._monitorGlobal && typeof this._monitorGlobal.registrarDiagnostico === 'function') {
                        this._monitorGlobal.registrarDiagnostico({
                            origem: 'watchdog_paralelo',
                            fase: 'protecao_processos',
                            syslogNivel: 1,
                            severidade: 'alert',
                            codigo: 'WDT_PARALELO_FECHAMENTO_INDEVIDO',
                            contextoId: entrada.contextoId,
                            tabId: entrada.tabId,
                            mensagem: msgCentral
                        });
                    } else if (this._observer && typeof this._observer.publicar === 'function') {
                        this._observer.publicar('erros', {
                            origem: 'watchdog_paralelo',
                            syslogNivel: 1,
                            severidade: 'alert',
                            codigo: 'WDT_PARALELO_FECHAMENTO_INDEVIDO',
                            mensagem: msgCentral,
                            ts: agora
                        });
                    }
                } catch (_) { }

                try {
                    if (this._observer && typeof this._observer.publicar === 'function') {
                        this._observer.publicar('watchdog', { tipo: 'fechamento_indevido', entrada, resumoParalelo: this.obterResumo() });
                    }
                } catch (_) { }
                return entrada;
            } catch (errF) {
                try { console.warn('[JusGovWatchdogParalelo Failback]', errF); } catch (_) { }
                return null;
            } finally {
                this._profundidadeEvento = Math.max(0, this._profundidadeEvento - 1);
            }
        }

        /**
         * Recebe heartbeats, eventos de saúde ou alertas de desconexão do Observador de Interface (`observador-objetos-reativo.js`).
         */
        receberEventoObservadorInterface(evento = {}, tabId = 0) {
            try {
                const agora = Date.now();
                const tipo = String(evento.tipo || 'heartbeat').trim().toLowerCase();
                const chaveAba = String(tabId || evento.tabId || 'global');
                this._estadoInterface.ultimoHeartbeatTs = agora;
                this._estadoInterface.totalEventosUi++;
                this._estadoInterface.abasObservadas[chaveAba] = {
                    tabId: Number(tabId || evento.tabId || 0),
                    ativo: tipo !== 'fechamento_indevido' && tipo !== 'parado',
                    totalObjetos: Number(evento.totalObjetosObservados || 0),
                    ultimoTs: agora,
                    tipo
                };
                /* Limita mapa de abas para evitar crescimento ilimitado */
                const ksAba = Object.keys(this._estadoInterface.abasObservadas);
                if (ksAba.length > 60) delete this._estadoInterface.abasObservadas[ksAba[0]];

                this.alimentarProcesso('observador_interface', { tabId: Number(tabId || evento.tabId || 0) });

                if (tipo === 'fechamento_indevido' || tipo === 'erro_critico') {
                    this._estadoInterface.ultimoErroUi = String(evento.motivo || evento.erro || tipo);
                    this.registrarFechamentoIndevido('observador_interface', this._estadoInterface.ultimoErroUi, {
                        tabId: Number(tabId || evento.tabId || 0),
                        categoria: 'interface_dom',
                        totalObjetos: Number(evento.totalObjetosObservados || 0)
                    });
                } else {
                    this._persistirSeguro();
                }
                return { ok: true, ts: agora };
            } catch (_) {
                return { ok: false };
            }
        }

        _podeRecuperarAgora(reg, agora) {
            reg.recuperacoesJanela = (reg.recuperacoesJanela || []).filter((ts) => (agora - ts) < JANELA_BACKOFF_MS);
            return reg.recuperacoesJanela.length < MAX_RECUPERACOES_POR_JANELA;
        }

        /**
         * Executa varredura multi-paralela em lotes (`Promise.allSettled`) de todos os processos críticos.
         */
        async executarCicloParalelo(opcoes = {}) {
            if (!opcoes.forcar && this._ultimoRelatorioCiclo && (Date.now() - (this._ultimoCicloTs || 0)) < 5000) return this._ultimoRelatorioCiclo;
            if (this._cicloEmAndamento) return this.obterResumo();
            this._cicloEmAndamento = true;
            try {
                const agora = Date.now();
                this._ultimoCicloTs = agora;
                this._totalCiclos++;
                const lista = Array.from(this._processos.values());
                const loteTam = Math.max(1, Math.min(16, Number(opcoes.concorrencia || LOTE_PARALELO_PADRAO)));

                const auditarUm = async (reg) => {
                    try {
                        let vivo = true;
                        let motivoQueda = '';
                        if (typeof reg.sonda === 'function') {
                            try {
                                const resSonda = await _comTimeout(() => reg.sonda(reg), TIMEOUT_SONDA_MS, 'sonda_timeout');
                                if (resSonda === false || (resSonda && resSonda.ok === false)) {
                                    vivo = false;
                                    motivoQueda = (resSonda && resSonda.motivo) ? String(resSonda.motivo) : 'sonda_falhou';
                                } else {
                                    reg.ultimoHeartbeatTs = Date.now();
                                }
                            } catch (eS) {
                                vivo = false;
                                motivoQueda = String((eS && eS.message) || 'excecao_sonda');
                            }
                        } else {
                            const silencio = Math.max(0, agora - Number(reg.ultimoHeartbeatTs || 0));
                            if (silencio > reg.limiteSilencioMs) {
                                vivo = false;
                                motivoQueda = `sem_heartbeat_${Math.round(silencio / 1000)}s`;
                            }
                        }

                        if (!vivo && reg.nuncaFechar) {
                            let recuperado = false;
                            const locksGlob = (root && (root.__jusgovRecoveryLocks || (root.__jusgovRecoveryLocks = new Map()))) || null;
                            const recHash = `${reg.id}:${Math.floor(agora / 15000)}`;
                            const lockAtivo = locksGlob && locksGlob.get(reg.id);
                            const jaEmRecup = Boolean(lockAtivo && (agora - lockAtivo.ts) < 10000);
                            if (!jaEmRecup && typeof reg.recuperar === 'function' && this._podeRecuperarAgora(reg, agora)) {
                                if (locksGlob) locksGlob.set(reg.id, { ts: agora, recHash, dono: 'watchdog_paralelo' });
                                reg.recuperacoesJanela.push(agora);
                                try {
                                    const rRec = await _comTimeout(() => reg.recuperar(reg, motivoQueda), TIMEOUT_RECUPERACAO_MS, 'recuperacao_timeout');
                                    recuperado = rRec !== false;
                                    if (recuperado) {
                                        this._totalRecuperacoes++;
                                        reg.status = 'recuperado';
                                        reg.ultimoHeartbeatTs = Date.now();
                                        reg.falhasConsecutivas = 0;
                                    }
                                } catch (_) {
                                    recuperado = false;
                                } finally {
                                    try { if (locksGlob) locksGlob.delete(reg.id); } catch (_) { }
                                }
                            }
                            this.registrarFechamentoIndevido(reg.id, motivoQueda, { recuperado, tabId: reg.tabId, contextoId: reg.contextoId });
                        } else if (vivo) {
                            reg.status = 'ativo';
                            reg.falhasConsecutivas = 0;
                        }
                    } catch (_) { }
                };

                for (let i = 0; i < lista.length; i += loteTam) {
                    const fatia = lista.slice(i, i + loteTam);
                    await Promise.allSettled(fatia.map((reg) => auditarUm(reg)));
                }

                this._persistirSeguro();
                const resumo = this.obterResumo();
                this._ultimoRelatorioCiclo = resumo;
                try {
                    if (this._observer && typeof this._observer.publicar === 'function') {
                        this._observer.publicar('watchdog', { tipo: 'ciclo_paralelo', resumoParalelo: resumo });
                    }
                } catch (_) { }
                return resumo;
            } catch (_) {
                return this.obterResumo();
            } finally {
                this._cicloEmAndamento = false;
            }
        }

        limparLogsIndevidos() {
            try {
                this._fechamentosIndevidos = [];
                this._persistirSeguro();
                return true;
            } catch (_) {
                return false;
            }
        }

        _formatarDataHoraLocal(ts) {
            const n = Number(ts || 0);
            if (!Number.isFinite(n) || n <= 0) return '';
            const d = new Date(n);
            const p2 = (v) => String(v).padStart(2, '0');
            return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
        }

        /* Status publico datado+hora do Watchdog sobre modulos ativos/inativos (ARQ-131) */
        _garantirEstadoTriade() {
            if (!this._triade) {
                this._triade = {
                    self: 'watchdog',
                    prioridade: 1,
                    modo: 'ativo+passivo',
                    pares: {
                        health: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' },
                        comunicador: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' }
                    }
                };
            }
            return this._triade;
        }

        receberSinalTriade(origem, payload = {}) {
            const tr = this._garantirEstadoTriade();
            const k = String(origem || '').toLowerCase();
            if (tr.pares[k]) {
                tr.pares[k].ultimoPassivoTs = Date.now();
                tr.pares[k].ok = payload.ok !== false;
                tr.pares[k].ultimoTipo = String(payload.tipo || 'sinal');
            }
            return { ok: true, self: 'watchdog', prioridade: 1 };
        }

        executarSondaAtivaTriade(forcar = false) {
            const JANELA_PASSIVA_OK_MS = 15000;
            const tr = this._garantirEstadoTriade();
            const g = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window);
            const agora = Date.now();
            const hc = g.JusGovInstanciaHealthCentral;
            if (!forcar && tr.pares.health.ok && (agora - tr.pares.health.ultimoPassivoTs) < JANELA_PASSIVA_OK_MS) {
                tr.sondasPoupadas = (tr.sondasPoupadas || 0) + 1;
            } else
            if (hc && typeof hc.receberSinalTriade === 'function') {
                hc.receberSinalTriade('watchdog', { tipo: 'ping_ativo', prioridade: 1, ok: true });
                tr.pares.health.ultimoAtivoTs = agora;
                tr.pares.health.ok = true;
            } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'AUTOMATE_HEALTH_STATUS_PUBLICO', origemTriade: 'watchdog' }, (r) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    tr.pares.health.ultimoAtivoTs = Date.now();
                    tr.pares.health.ok = Boolean(r);
                });
            }
            const com = g.JusGovComunicacaoUi;
            if (com && typeof com.receberSinalTriade === 'function') {
                com.receberSinalTriade('watchdog', { tipo: 'ping_ativo', prioridade: 1, ok: true });
                tr.pares.comunicador.ultimoAtivoTs = agora;
                tr.pares.comunicador.ok = true;
            }
            return this.obterStatusTriade();
        }

        obterStatusTriade() {
            return this._garantirEstadoTriade();
        }

        obterStatusPublicoModulos() {
            const agora = Date.now();
            if (this._cacheStatusPubMod && (agora - (this._cacheStatusPubModTs || 0)) < 2000) return this._cacheStatusPubMod;
            const modulos = [];
            let ativos = 0;
            let inativos = 0;
            this._processos.forEach((r) => {
                const ativo = r.status === 'ativo' || r.status === 'saudavel' || r.status === 'recuperado';
                if (ativo) ativos++; else inativos++;
                const verTs = Number(r.ultimoHeartbeatTs || agora);
                const mudTs = Number(r.ultimaMudancaTs || r.ultimoHeartbeatTs || agora);
                modulos.push({
                    id: r.id,
                    nome: r.nome,
                    categoria: r.categoria,
                    ativo,
                    estado: r.status,
                    ultimaVerificacaoTs: verTs,
                    ultimaVerificacaoIso: new Date(verTs).toISOString(),
                    ultimaVerificacaoFmt: this._formatarDataHoraLocal(verTs),
                    ultimaMudancaTs: mudTs,
                    ultimaMudancaIso: new Date(mudTs).toISOString(),
                    ultimaMudancaFmt: this._formatarDataHoraLocal(mudTs)
                });
            });
            this._cacheStatusPubModTs = agora;
            this._cacheStatusPubMod = {
                atualizadoEmTs: agora,
                triade: this.obterStatusTriade(),
                atualizadoEmIso: new Date(agora).toISOString(),
                atualizadoEmFmt: this._formatarDataHoraLocal(agora),
                totalModulos: modulos.length,
                ativos,
                inativos,
                modulos
            };
            return this._cacheStatusPubMod;
        }

        obterResumo() {
            const agora = Date.now();
            const processos = [];
            let criticosCaidos = 0;
            this._processos.forEach((r) => {
                if (r.status === 'fechado_indevidamente') criticosCaidos++;
                processos.push({
                    id: r.id,
                    nome: r.nome,
                    categoria: r.categoria,
                    nuncaFechar: r.nuncaFechar,
                    status: r.status,
                    silencioSeg: Math.round(Math.max(0, agora - Number(r.ultimoHeartbeatTs || agora)) / 1000),
                    falhasConsecutivas: r.falhasConsecutivas,
                    tabId: r.tabId
                });
            });
            return {
                estado: criticosCaidos > 0 ? 'alerta' : 'saudavel',
                totalProcessos: processos.length,
                criticosCaidos,
                totalCiclos: this._totalCiclos,
                totalRecuperacoes: this._totalRecuperacoes,
                ultimoCicloTs: this._ultimoCicloTs,
                processos,
                fechamentosIndevidos: this._fechamentosIndevidos.slice(-30),
                totalFechamentosIndevidos: this._fechamentosIndevidos.length,
                atualizadoEmFmt: this._formatarDataHoraLocal(agora),
                statusPublicoModulos: this.obterStatusPublicoModulos(),
                observadorInterface: _sanitizarSeguro(this._estadoInterface)
            };
        }
    }

    return JusGovWatchdogParalelo;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_watchdog_paralelo";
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
            origem: "src/mod-automate/automate-watchdog-paralelo.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
