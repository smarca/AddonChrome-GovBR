/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core (Host Web Worker do Núcleo)
- Origem: src/lib/lib-worker-nucleo-host.js
- Hash: 82d03a8520c2b45e2e6901b495ccab04
- Sign: 69413a05a010e24c5c29abcbdb4092bf03da57a7b79a11e6beadabc78473e7fe
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-worker-nucleo-host.js
 * - Classe Exportada: WorkerNucleoHost (self.JusGovWorkerNucleoHost) extends BaseModulo
 * - Responsabilidade: Instancia e gerencia obrigatoriamente o Dedicated Web Worker real
 *   (`src/lib/lib-nucleo-worker.js`) a partir do Offscreen Document (`offscreen.html`) ou pagina de extensao,
 *   com correlacao assincrona Request/Reply, timeout nativo (`AbortSignal.timeout`), auto-restart
 *   tolerante a falhas (ADR-132) e fallback deterministico in-process apenas quando o ambiente
 *   nao oferecer `Worker` (ex.: runner headless `file://`).
 * - Regras / Secoes: ARQ-133, ADR-132, ADR-136, ADR-138, ROOT-00, ENG-14.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovWorkerNucleoHost = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'WorkerNucleoHost'; }
            registrarHistorico() { return null; }
            registrarTrabalho() { return Date.now(); }
            marcarInicializado() { }
        };

    const CAMINHO_WORKER_REL = '../lib/lib-nucleo-worker.js';
    const MAX_RESTARTS_WORKER = 5;
    const TIMEOUT_CMD_PADRAO_MS = 6000;
    const COMANDOS_PASSIVOS_WORKER = new Set(['PING', 'STATUS', 'KEEPALIVE_AVALIAR']);

    /* Resolver Url Worker no escopo do modulo */
    function resolverUrlWorker(dockerTag = '00-nucleo/root-7dominios', dominio = 'todos') {
        const tag = encodeURIComponent(String(dockerTag || '00-nucleo/root-7dominios'));
        const dom = encodeURIComponent(String(dominio || 'todos'));
        const qs = `?docker=${tag}&dominio=${dom}`;
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
                return chrome.runtime.getURL('src/lib/lib-nucleo-worker.js') + qs;
            }
        } catch (_) { }
        return CAMINHO_WORKER_REL + qs;
    }

    /* Classe WorkerNucleoHost: encapsula a logica e o estado de worker nucleo host */
    class WorkerNucleoHost extends Base {
        constructor(opcoes = {}) {
            super('WorkerNucleoHost');
            this._worker = null;
            this._portaDireta = null;
            this._engineLocalFallback = null;
            this._emThreadReal = false;
            this._pronto = false;
            this._restarts = 0;
            this._timeoutsConsecutivos = 0;
            this._seqReq = 0;
            this._pendentes = new Map();
            this._forcarFallbackLocal = Boolean(opcoes.forcarFallbackLocal);
            this._timerBackoffRestart = null;
            /* ADR-139: Pool dinamico de Dedicated Web Workers por Dominio/Modulo (visiveis no Task Manager do Chrome sob demanda e terminados em idle) */
            this._workersDinamicos = new Map();
            this._timerLimpezaDinamicos = null;
            this._maxWorkersDinamicos = Math.max(2, Math.min(8, Number(opcoes.maxWorkersDinamicos || ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? Math.min(6, Math.max(2, Math.floor(navigator.hardwareConcurrency / 2))) : 4))));
        }

        /* Getter emThreadWorkerReal: retorna o valor atual de em thread worker real */
        get emThreadWorkerReal() {
            return this._emThreadReal;
        }

        /* Executa rotina operacional: iniciar */
        iniciar() {
            if (this._worker) return true;
            if (this._timerBackoffRestart) return Boolean(this._engineLocalFallback || this._pronto);
            if (this._engineLocalFallback && (this._forcarFallbackLocal || this._restarts >= MAX_RESTARTS_WORKER)) return true;
            const podeWorkerReal = !this._forcarFallbackLocal && typeof Worker === 'function' && !(typeof location !== 'undefined' && location && location.protocol === 'file:');
            if (podeWorkerReal) {
                try {
                    const urlW = resolverUrlWorker('00-nucleo/root-7dominios', 'todos');
                    const w = new Worker(urlW, { name: 'JusGovBR::00-nucleo/root-7dominios' });
                    w.onmessage = (ev) => this._tratarMensagemWorker(ev && ev.data);
                    w.onerror = (evErr) => this._tratarErroWorker(evErr);
                    this._worker = w;
                    this._emThreadReal = true;
                    this._pronto = true;
                    /* ADR-140 / ARQ-135: Estabelece canal ponto-a-ponto nativo via MessageChannel/MessagePort */
                    const infraW = raiz && raiz.JusGovInfraNativa;
                    if (infraW && typeof infraW.criarParPortasNativas === 'function') {
                        const parP = infraW.criarParPortasNativas();
                        if (parP && parP.port1 && parP.port2) {
                            parP.port1.onmessage = (evP) => this._tratarMensagemWorker(evP && evP.data);
                            try {
                                w.postMessage({ tipo: 'WORKER_VINCULAR_PORTA', ts: Date.now() }, [parP.port2]);
                                this._portaDireta = parP.port1;
                            } catch (_) {
                                try { parP.port1.close(); } catch (_c) { }
                                this._portaDireta = null;
                            }
                        }
                    }
                    if (this._engineLocalFallback && typeof this._engineLocalFallback.destruir === 'function') {
                        try { this._engineLocalFallback.destruir(); } catch (_) { }
                    }
                    this._engineLocalFallback = null;
                    this.marcarInicializado(true);
                    /* Boot inicial preserva estado idle ate receber comando ativo */
                    return true;
                } catch (errInit) {
                    this.registrarHistorico('worker_init_fallback', { mensagem: String((errInit && errInit.message) || errInit) }, { tipo: 'erro', recuperado: true });
                }
            }
            const EngCls = raiz && raiz.JusGovNucleoWorkerEngine;
            if (typeof EngCls === 'function') {
                this._engineLocalFallback = new EngCls({ emThreadWorkerReal: false });
                this._emThreadReal = false;
                this._pronto = true;
                this.marcarInicializado(true);
                /* Boot inicial preserva estado idle ate receber comando ativo */
                return true;
            }
            return false;
        }

        /* Executa rotina operacional: tratar mensagem worker */
        _tratarMensagemWorker(msg) {
            if (!msg || typeof msg !== 'object') return;
            if (msg.tipo === 'WORKER_NUCLEO_PRONTO' || msg.tipo === 'WORKER_PORTA_PRONTA') {
                this._pronto = true;
                return;
            }
            const reqId = msg.reqId;
            if (reqId && this._pendentes.has(reqId)) {
                this._timeoutsConsecutivos = 0;
                const p = this._pendentes.get(reqId);
                this._pendentes.delete(reqId);
                if (p.timer) clearTimeout(p.timer);
                if (msg.ok === false) p.resolve({ ok: false, erro: msg.erro || 'erro_worker' });
                else p.resolve(msg.dados !== undefined ? msg.dados : { ok: true });
            }
        }

        /* Executa rotina operacional: tratar erro worker */
        _tratarErroWorker(evErr) {
            const msg = String((evErr && evErr.message) || 'erro_thread_worker');
            this.registrarHistorico('worker_nucleo_erro', { mensagem: msg }, { tipo: 'erro', recuperado: true });
            this._rejeitarPendentes(`Worker reiniciando apos falha: ${msg}`);
            if (this._portaDireta) {
                try { this._portaDireta.close(); } catch (_) { }
                this._portaDireta = null;
            }
            if (this._worker) {
                try { this._worker.terminate(); } catch (_) { }
                this._worker = null;
            }
            this._emThreadReal = false;
            /* BUG-210.4 + BUG-210.9: Backoff exponencial com contingencia in-process transparente durante a janela de recuperacao */
            const EngCls = raiz && raiz.JusGovNucleoWorkerEngine;
            if (!this._engineLocalFallback && typeof EngCls === 'function') {
                this._engineLocalFallback = new EngCls({ emThreadWorkerReal: false, dockerTag: '00-nucleo/contingencia-backoff' });
                this._pronto = true;
            }
            if (this._restarts < MAX_RESTARTS_WORKER) {
                this._restarts++;
                const atrasoMs = Math.min(4000, 200 * Math.pow(2, this._restarts - 1));
                if (this._timerBackoffRestart) clearTimeout(this._timerBackoffRestart);
                this._timerBackoffRestart = setTimeout(() => {
                    this._timerBackoffRestart = null;
                    this.iniciar();
                }, atrasoMs);
            } else if (this._engineLocalFallback) {
                this._engineLocalFallback.dockerTag = '00-nucleo/fallback-in-process';
            }
        }

        /* Rotina auxiliar: rejeitar pendentes */
        _rejeitarPendentes(motivo) {
            this._pendentes.forEach((p) => {
                if (p.timer) clearTimeout(p.timer);
                try { p.resolve({ ok: false, erro: motivo }); } catch (_) { }
            });
            this._pendentes.clear();
        }

        /* Executa rotina operacional: enviar comando */
        async enviarComando(tipo, payload = {}, opcoes = {}) {
            if (!this._pronto) this.iniciar();
            const tipoNorm = String(tipo || 'PING').trim().toUpperCase();
            if (!COMANDOS_PASSIVOS_WORKER.has(tipoNorm)) {
                this.registrarTrabalho(`cmd_${tipoNorm.toLowerCase()}`);
            }

            if (this._worker && this._emThreadReal) {
                const reqId = `wreq_${Date.now().toString(36)}_${++this._seqReq}`;
                const timeoutMs = Math.max(500, Number((opcoes && opcoes.timeoutMs) || TIMEOUT_CMD_PADRAO_MS));
                return await new Promise((resolve) => {
                    const timer = setTimeout(() => {
                        this._pendentes.delete(reqId);
                        /* AUD-09: Degrada MessagePort no 1o timeout e aciona auto-restart apos 3 timeouts silenciosos consecutivos */
                        this._timeoutsConsecutivos++;
                        if (this._portaDireta) {
                            try { this._portaDireta.close(); } catch (_) { }
                            this._portaDireta = null;
                        }
                        if (this._timeoutsConsecutivos >= 3) {
                            this._timeoutsConsecutivos = 0;
                            this._tratarErroWorker({ message: `timeout_silencioso_worker (${tipo})` });
                        }
                        resolve({ ok: false, erro: `Timeout (${timeoutMs}ms) no Web Worker do Nucleo (${tipo})` });
                    }, timeoutMs);
                    /* BUG-210.11: workerId canonicamente 'root_nucleo' em enviarComando (evita ReferenceError: id is not defined) */
                    this._pendentes.set(reqId, { resolve, timer, workerId: 'root_nucleo' });
                    try {
                        const envW = { reqId, tipo, payload: payload || {}, meta: { ts: Date.now() } };
                        const infraT = raiz && raiz.JusGovInfraNativa;
                        const transf = (infraT && typeof infraT.extrairTransferiveis === 'function') ? infraT.extrairTransferiveis(envW.payload) : [];
                        const canalEnvio = this._portaDireta || this._worker;
                        if (transf.length > 0) canalEnvio.postMessage(envW, transf);
                        else canalEnvio.postMessage(envW);
                    } catch (errPost) {
                        clearTimeout(timer);
                        this._pendentes.delete(reqId);
                        resolve({ ok: false, erro: String((errPost && errPost.message) || errPost) });
                    }
                });
            }

            if (this._engineLocalFallback && typeof this._engineLocalFallback.processarComando === 'function') {
                return this._engineLocalFallback.processarComando(tipo, payload || {}, opcoes || {});
            }
            return { ok: false, erro: 'WorkerNucleoHost indisponivel' };
        }

        /* ADR-139: Instancia Dedicated Worker sob demanda para um modulo/dominio (aparece no Chrome Task Manager com URL hierarquica) */
        escalarWorkerDinamico(dockerIdRaw, opcoes = {}) {
            const id = String(dockerIdRaw || 'modulo').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
            const agora = Date.now();
            const existente = this._workersDinamicos.get(id);
            if (existente) {
                existente.ultimoUsoTs = agora;
                existente.expiraEmTs = agora + Math.max(10000, Number(opcoes.ttlMs || 30000));
                return { ok: true, id, reutilizado: true, dockerTag: existente.dockerTag, emThreadReal: existente.emThreadReal };
            }
            /* Pressao de threads: se atingir teto, hiberna o worker dinamico mais ocioso antes de subir novo */
            if (this._workersDinamicos.size >= this._maxWorkersDinamicos) {
                this.hibernarWorkersDinamicosOciosos(agora, true);
            }
            const grupo = opcoes.ehNucleo ? '01-nucleo' : '02-modulos';
            const dockerTag = `${grupo}/${id}`;
            const ttlMs = Math.max(10000, Number(opcoes.ttlMs || 30000));
            const podeWorkerReal = !this._forcarFallbackLocal && typeof Worker === 'function' && !(typeof location !== 'undefined' && location && location.protocol === 'file:');
            let wInst = null;
            let emReal = false;
            if (podeWorkerReal) {
                try {
                    const urlD = resolverUrlWorker(dockerTag, id);
                    wInst = new Worker(urlD, { name: `JusGovBR::${dockerTag}` });
                    wInst.onmessage = (ev) => this._tratarMensagemWorker(ev && ev.data);
                    wInst.onerror = () => { this.hibernarWorkerDinamico(id, 'erro_thread'); };
                    emReal = true;
                } catch (_) { wInst = null; emReal = false; }
            }
            const regD = { id, dockerTag, worker: wInst, emThreadReal: emReal, criadoEmTs: agora, ultimoUsoTs: agora, expiraEmTs: agora + ttlMs };
            this._workersDinamicos.set(id, regD);
            this._reagendarLimpezaWorkersDinamicos(agora);
            this.registrarTrabalho('worker_dinamico_escalado', dockerTag);
            return { ok: true, id, reutilizado: false, dockerTag, emThreadReal: emReal };
        }

        /* BUG-210.5: Despacha comando diretamente para o Dedicated Worker dinamico do modulo/dominio quando ativo */
        async enviarParaWorkerDinamico(dockerIdRaw, tipo, payload = {}, opcoes = {}) {
            const id = String(dockerIdRaw || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
            const reg = this._workersDinamicos.get(id);
            if (reg) {
                reg.ultimoUsoTs = Date.now();
                reg.expiraEmTs = reg.ultimoUsoTs + Math.max(10000, Number((opcoes && opcoes.ttlMs) || 30000));
                this._reagendarLimpezaWorkersDinamicos(reg.ultimoUsoTs);
            }
            if (!reg || !reg.worker || !reg.emThreadReal) {
                return await this.enviarComando(tipo, payload, opcoes);
            }
            const tipoNorm = String(tipo || 'PING').trim().toUpperCase();
            if (!COMANDOS_PASSIVOS_WORKER.has(tipoNorm)) {
                this.registrarTrabalho(`dyn_${id}_${tipoNorm.toLowerCase()}`);
            }
            const reqId = `dwreq_${Date.now().toString(36)}_${++this._seqReq}`;
            const timeoutMs = Math.max(500, Number((opcoes && opcoes.timeoutMs) || TIMEOUT_CMD_PADRAO_MS));
            return await new Promise((resolve) => {
                const timer = setTimeout(() => {
                    this._pendentes.delete(reqId);
                    resolve({ ok: false, erro: `Timeout (${timeoutMs}ms) no Worker dinamico ${reg.dockerTag} (${tipoNorm})` });
                }, timeoutMs);
                this._pendentes.set(reqId, { resolve, timer, workerId: id });
                try {
                    const envDyn = { reqId, tipo: tipoNorm, payload: payload || {}, meta: { ts: Date.now(), dockerTag: reg.dockerTag } };
                    const infraD = raiz && raiz.JusGovInfraNativa;
                    const transfD = (infraD && typeof infraD.extrairTransferiveis === 'function') ? infraD.extrairTransferiveis(envDyn.payload) : [];
                    if (transfD.length > 0) reg.worker.postMessage(envDyn, transfD);
                    else reg.worker.postMessage(envDyn);
                } catch (errPost) {
                    clearTimeout(timer);
                    this._pendentes.delete(reqId);
                    resolve({ ok: false, erro: String((errPost && errPost.message) || errPost) });
                }
            });
        }

        _reagendarLimpezaWorkersDinamicos(agoraTs = Date.now()) {
            if (this._timerLimpezaDinamicos) {
                clearTimeout(this._timerLimpezaDinamicos);
                this._timerLimpezaDinamicos = null;
            }
            let menorExp = 0;
            this._workersDinamicos.forEach((r) => {
                if (r.expiraEmTs > 0 && (menorExp === 0 || r.expiraEmTs < menorExp)) menorExp = r.expiraEmTs;
            });
            if (menorExp > 0) {
                const atraso = Math.max(500, Math.min(60000, menorExp - agoraTs));
                this._timerLimpezaDinamicos = setTimeout(() => {
                    this._timerLimpezaDinamicos = null;
                    this.hibernarWorkersDinamicosOciosos(Date.now(), false);
                    this._reagendarLimpezaWorkersDinamicos(Date.now());
                }, atraso);
            }
        }

        /* Executa rotina operacional: hibernar worker dinamico (KRN-05: reagendar opcional para lotes O(N)) */
        hibernarWorkerDinamico(dockerIdRaw, motivo = 'idle', reagendar = true) {
            const id = String(dockerIdRaw || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
            const reg = this._workersDinamicos.get(id);
            if (!reg) return false;
            /* BUG-210.9b: Fail-fast de pendencias em voo para este worker dinamico antes de terminar a thread */
            for (const [reqId, p] of Array.from(this._pendentes.entries())) {
                if (p && p.workerId === id) {
                    this._pendentes.delete(reqId);
                    if (p.timer) clearTimeout(p.timer);
                    try { p.resolve({ ok: false, erro: `Worker dinamico ${reg.dockerTag} encerrado (${motivo})` }); } catch (_) { }
                }
            }
            if (reg.worker) { try { reg.worker.terminate(); } catch (_) { } }
            this._workersDinamicos.delete(id);
            if (reagendar) this._reagendarLimpezaWorkersDinamicos(Date.now());
            return true;
        }

        hibernarWorkersDinamicosOciosos(agoraTs = Date.now(), forcarMaisAntigo = false) {
            const removidos = [];
            /* KRN-05: Snapshot seguro evita mutacao durante iteracao e reagenda 1 unica vez ao final */
            for (const [id, reg] of Array.from(this._workersDinamicos.entries())) {
                if (agoraTs >= reg.expiraEmTs) {
                    if (this.hibernarWorkerDinamico(id, 'ttl_expirado', false)) removidos.push(id);
                }
            }
            if (forcarMaisAntigo && this._workersDinamicos.size >= this._maxWorkersDinamicos) {
                const ord = Array.from(this._workersDinamicos.values()).sort((a, b) => a.ultimoUsoTs - b.ultimoUsoTs);
                if (ord[0] && this.hibernarWorkerDinamico(ord[0].id, 'teto_threads', false)) removidos.push(ord[0].id);
            }
            if (removidos.length > 0) this._reagendarLimpezaWorkersDinamicos(agoraTs);
            return removidos;
        }

        /* Listar Workers Ativos no escopo do modulo */
        listarWorkersAtivos() {
            const lista = [{
                id: 'root_nucleo',
                dockerTag: '00-nucleo/root-7dominios',
                emThreadReal: this._emThreadReal,
                obrigatorio: true
            }];
            this._workersDinamicos.forEach((r) => {
                lista.push({
                    id: r.id,
                    dockerTag: r.dockerTag,
                    emThreadReal: r.emThreadReal,
                    obrigatorio: false,
                    expiraEmTs: r.expiraEmTs
                });
            });
            return lista;
        }

        /* Obter Status no escopo do modulo */
        async obterStatus() {
            this.hibernarWorkersDinamicosOciosos(Date.now(), false);
            const st = await this.enviarComando('STATUS', {});
            const wks = this.listarWorkersAtivos();
            return Object.assign({
                hostPronto: this._pronto,
                emThreadWorkerReal: this._emThreadReal,
                portaDiretaAtiva: Boolean(this._portaDireta),
                restartsWorker: this._restarts,
                pendentes: this._pendentes.size,
                maxWorkersDinamicos: this._maxWorkersDinamicos,
                totalWorkersAtivos: wks.length,
                workersAtivos: wks
            }, (st && typeof st === 'object') ? st : { ok: false });
        }

        /* Executa rotina operacional: encerrar */
        encerrar() {
            if (this._timerLimpezaDinamicos) { clearTimeout(this._timerLimpezaDinamicos); this._timerLimpezaDinamicos = null; }
            if (this._timerBackoffRestart) { clearTimeout(this._timerBackoffRestart); this._timerBackoffRestart = null; }
            Array.from(this._workersDinamicos.keys()).forEach((idD) => this.hibernarWorkerDinamico(idD, 'encerrar_host'));
            this._rejeitarPendentes('WorkerNucleoHost encerrado');
            if (this._portaDireta) {
                try { this._portaDireta.close(); } catch (_) { }
                this._portaDireta = null;
            }
            if (this._worker) {
                try { this._worker.terminate(); } catch (_) { }
                this._worker = null;
            }
            if (this._engineLocalFallback && typeof this._engineLocalFallback.destruir === 'function') {
                this._engineLocalFallback.destruir();
            }
            this._engineLocalFallback = null;
            this._emThreadReal = false;
            this._pronto = false;
            return true;
        }
    }

    return WorkerNucleoHost;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_worker_nucleo_host";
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
            origem: "src/lib/lib-worker-nucleo-host.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
