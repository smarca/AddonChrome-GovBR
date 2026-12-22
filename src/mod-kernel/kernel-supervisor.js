/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-supervisor.js
- Hash: e0029740db75f0c850d316adc979a32b
- Sign: 5d761148ffe3ff56fd68437d3267378a1f6249f1530f5b52667b232230ad5ec8
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-supervisor.js
 * - Classes Exportadas: AutomateSupervisor (self.JusGovAutomateSupervisor) + Fachadas Passivas ENG-14
 *   (JusGovHealthCentral, JusGovWatchdogParalelo, JusGovAutomateWatchdog, JusGovAutomateBarramentoObserver,
 *   JusGovAutomateMonitorGlobal) alinhadas aos protocolos JUSGOV_OBSERVER::, Studio e Comunicador.
 * - Responsabilidade: Supervisão 100% passiva (zero polling/setInterval) usando Error.isError(),
 *   crypto.randomUUID() e Map.prototype.getOrInsertComputed() (Chromium 159+) para incidentes, aborts,
 *   circuit breaker, processos críticos, compilação AST, comunicação com ACK e telemetria completa.
 * - Referências: ARQ-142, ADR-181, ADR-188, ROOT-22, ROOT-28, ROOT-34, ROOT-38, ROOT-41, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando registros ativos em re-injeções */
        if (root && typeof root.JusGovAutomateSupervisor === 'function') return;
        const exp = factory(root);
        root.JusGovKernelSupervisor = root.JusGovAutomateSupervisor = exp.AutomateSupervisor;
        if (!root.JusGovInstanciaAutomateSupervisor) root.JusGovInstanciaAutomateSupervisor = new exp.AutomateSupervisor();
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'AutomateSupervisor'; } inicializar() { return true; } destruir() { return true; } };

    const MAX_INCIDENTES = 120;
    const MAX_RESULTADOS = 80;
    const LIMITE_CIRCUITO = 5;
    let _seqUidLocal = 0;

    /* Helper nativo Chromium 159+: Map.prototype.getOrInsertComputed() com fallback seguro */
    function _mapGetOrInsert(mapa, chave, fabrica) {
        if (typeof mapa.getOrInsertComputed === 'function') return mapa.getOrInsertComputed(chave, fabrica);
        if (!mapa.has(chave)) mapa.set(chave, fabrica(chave));
        return mapa.get(chave);
    }

    /* Gera UID unico usando crypto.randomUUID() nativo (ROOT-34) */
    function _gerarUid(pref = 'sup') {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return `${pref}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
            }
        } catch (_) { }
        return `${pref}_${Date.now().toString(36)}_${(++_seqUidLocal).toString(36)}`;
    }

    /* Hash FNV-1a curto para rastreabilidade de eventos e ENG-14 */
    function _hashFnv(txt) {
        let h = 0x811c9dc5;
        const s = String(txt || '').slice(0, 240);
        for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
        return h.toString(16).padStart(8, '0');
    }

    /* Normaliza severidade syslog (RFC 5424: 0..7) */
    const MAPA_SEV = Object.freeze({
        emerg: 0, fatal: 0, panic: 0, alert: 1, crit: 2, critical: 2, err: 3, error: 3, erro: 3,
        warning: 4, warn: 4, aviso: 4, alerta: 4, notice: 5, info: 6, ok: 6, debug: 7
    });
    const NOMES_SEV = Object.freeze(['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug']);
    function _normSev(payload) {
        const p = (payload && typeof payload === 'object') ? payload : {};
        if (typeof p.syslogNivel === 'number' && Number.isFinite(p.syslogNivel)) {
            const nv = Math.max(0, Math.min(7, Math.floor(p.syslogNivel)));
            return { nivel: nv, nome: NOMES_SEV[nv] };
        }
        const temSinalErro = Boolean(p.ehBugProprio === true || p.ehAbort === true || p.ehErroFuncional === true || p.erro || p.codigo || p.mensagem || p.message);
        const s = String(p.severidade || (p.ehAbort ? 'alert' : (temSinalErro ? 'err' : 'info'))).trim().toLowerCase();
        const nv = Object.prototype.hasOwnProperty.call(MAPA_SEV, s) ? MAPA_SEV[s] : 6;
        return { nivel: nv, nome: NOMES_SEV[nv] };
    }

    /* Classifica grupo funcional do modulo para filtros do Inventario Online */
    function _inferirGrupo(idRaw) {
        const id = String(idRaw || '').toLowerCase();
        if (/^(?:monitor|observer|watchdog|health|kernel_supervisor|observador_|observabilidade_)/.test(id)) return 'Observadores';
        if (/^(?:kernel_|mod_kernel|comunicador|lib_|offscreen|central_mensagens)/.test(id)) return 'Infraestrutura';
        if (/^(?:interpretador_|pipe_|browser_hal|pipeline_|signals_|automatos_|replay_|barramento_|ponte_wit)/.test(id)) return 'Motores';
        return 'Módulos';
    }

    /* Normaliza erro usando Error.isError() nativo Chromium 159+ */
    function _normalizarErro(err, fallback = 'erro_interno') {
        if (typeof Error.isError === 'function' ? Error.isError(err) : (err instanceof Error)) {
            return { mensagem: String(err.message || fallback).slice(0, 500), codigo: String(err.codigo || err.name || 'ERRO') };
        }
        if (err && typeof err === 'object') {
            return { mensagem: String(err.mensagem || err.message || err.motivo || fallback).slice(0, 500), codigo: String(err.codigo || 'EVENTO') };
        }
        return { mensagem: String(err || fallback).slice(0, 500), codigo: 'EVENTO' };
    }

    const NULL_SUPERVISOR = Object.freeze({
        inicializar: async () => true, estaVivo: () => false, destruir: () => true,
        registrarRelato: () => ({ ok: false, motivo: 'supervisor_indisponivel' }),
        registrarAbort: () => ({ ok: false, motivo: 'supervisor_indisponivel' }),
        enviarComunicacao: () => ({ ok: false, ackRecebimento: false, motivo: 'supervisor_indisponivel' }),
        publicarCompilacao: () => null,
        obterResumo: () => ({ ok: false, passivo: true, totalModulos: 0, incidentesRecentes: [], errosRecentes: [] })
    });

    class AutomateSupervisor extends BasePai {
        #modulos = new Map();
        #incidentes = [];
        #aborts = [];
        #processos = new Map();
        #resultados = [];
        #silenciados = new Set();
        #portas = new Map();
        #receptores = new Map();
        #ultimosAst = new Map();
        #sessoesSnapshot = { executando: [], dormindo: [], totalExecutando: 0, totalDormindo: 0, ts: 0 };
        #observadorInterface = { abasObservadas: Object.create(null), ultimoHeartbeatTs: 0 };
        #iniciadoEm = Date.now();
        #seqMsg = 0;
        #totalCiclosAtivos = 0;
        #totalRelatosPassivos = 0;
        #totalCiclosProcessos = 0;
        #totalRecuperacoes = 0;
        #totalAlertasAutoCura = 0;
        #totalComEnviadas = 0;

        constructor() { super('AutomateSupervisor'); }
        static get NULL_OBJECT() { return NULL_SUPERVISOR; }

        async inicializar() { this._destruido = false; return true; }
        estaVivo() { return this._destruido !== true; }
        destruir(op = {}) {
            this._destruido = true;
            this.#portas.forEach((reg) => { try { if (reg && reg.port && typeof reg.port.disconnect === 'function') reg.port.disconnect(); } catch (_) { } });
            this.#portas.clear();
            if (op && op.intencional) {
                this.#modulos.clear(); this.#processos.clear(); this.#receptores.clear(); this.#ultimosAst.clear();
                this.#incidentes.length = 0; this.#aborts.length = 0; this.#resultados.length = 0; this.#silenciados.clear();
                this.#sessoesSnapshot = { executando: [], dormindo: [], totalExecutando: 0, totalDormindo: 0, ts: 0 };
                this.#observadorInterface = { abasObservadas: Object.create(null), ultimoHeartbeatTs: 0 };
            }
            return true;
        }

        #obterOuCriarModulo(moduloId) {
            const id = String(moduloId || 'desconhecido').trim() || 'desconhecido';
            return _mapGetOrInsert(this.#modulos, id, (k) => ({
                id: k, nome: k, grupo: _inferirGrupo(k), status: 'saudavel', funcional: true, rodando: true,
                erros: 0, totalErrosFuncionais: 0, aborts: 0, circuitoAberto: false,
                ultimoTs: Date.now(), ultimoTrabalhoTs: 0, totalTrabalhos: 0, ultimaAcaoTrabalho: '',
                ultimaMensagem: '', ultimoBugProprioTs: 0, ultimoBugProprioMsg: ''
            }));
        }

        registrarRelato(moduloId, payload = {}) {
            if (this._destruido) return { ok: false, motivo: 'supervisor_destruido' };
            this.#totalRelatosPassivos++;
            const p = (payload && typeof payload === 'object') ? payload : {};
            const norm = _normalizarErro(payload, 'relato_modulo');
            if (this.#silenciados.has(norm.codigo)) return { ok: true, silenciado: true };
            const reg = this.#obterOuCriarModulo(moduloId);
            const agora = Date.now();
            reg.ultimoTs = agora;
            if (p.nome) reg.nome = String(p.nome);
            if (p.grupo) reg.grupo = String(p.grupo);
            if (typeof p.funcional === 'boolean') reg.funcional = p.funcional;
            if (typeof p.rodando === 'boolean') reg.rodando = p.rodando;
            else if (typeof p.heartbeat === 'boolean') reg.rodando = p.heartbeat;
            if (p.trabalho === true || Number(p.ultimoTrabalhoTs || 0) > 0) {
                const tsTr = Number(p.ultimoTrabalhoTs || agora);
                if (tsTr >= Number(reg.ultimoTrabalhoTs || 0)) reg.ultimoTrabalhoTs = tsTr;
                reg.totalTrabalhos = Math.max(Number(reg.totalTrabalhos || 0) + (p.trabalho === true && !p.totalTrabalhos ? 1 : 0), Number(p.totalTrabalhos || 0));
                if (p.ultimaAcaoTrabalho) reg.ultimaAcaoTrabalho = String(p.ultimaAcaoTrabalho).slice(0, 80);
            }
            const sev = _normSev(p);
            const temFalhaExplicita = Boolean(p.ehBugProprio === true || p.ehErroFuncional === true || p.ehAbort === true || p.erro || p.codigo || p.mensagem || p.message || (p.severidade && sev.nivel <= 4));
            if (!temFalhaExplicita || (p.heartbeat === true && !p.erro && !p.codigo && p.ehBugProprio !== true && p.ehAbort !== true)) {
                if (!reg.circuitoAberto) reg.status = 'saudavel';
                return { ok: true, moduloId: reg.id, heartbeat: Boolean(p.heartbeat), circuitoAberto: reg.circuitoAberto };
            }
            const ehBugHeuristico = p.ehAbort === true || /BUG_INTERNO|ERRO_INTERNO|EXCECAO|CRASH/i.test(norm.codigo) || /(?:TypeError|ReferenceError|RangeError|SyntaxError|Cannot read)/i.test(norm.mensagem);
            const ehBugProp = p.ehBugProprio === true || (p.ehBugProprio !== false && p.ehErroFuncional !== true && (ehBugHeuristico || Boolean(p.erro) || (sev.nivel <= 3 && !/CONTRATO_|PARAMETRO|VALIDACAO|AVISO/i.test(norm.codigo))));
            reg.ultimaMensagem = norm.mensagem;
            if (ehBugProp) {
                reg.erros++;
                reg.ultimoBugProprioTs = agora;
                reg.ultimoBugProprioMsg = norm.mensagem;
                reg.status = reg.erros >= LIMITE_CIRCUITO ? 'degradado' : 'alerta';
                if (reg.erros >= LIMITE_CIRCUITO) reg.circuitoAberto = true;
            } else {
                reg.totalErrosFuncionais++;
            }
            const item = {
                moduloId: reg.id, origem: String(p.origem || reg.id), fase: String(p.fase || 'execucao'),
                severidade: sev.nome, syslogNivel: sev.nivel, codigo: norm.codigo, mensagem: norm.mensagem,
                contextoId: String(p.contextoId || ''), tabId: Number(p.tabId || 0), linha: Number(p.linha || 0),
                ehBugProprio: ehBugProp, ts: agora, eventoUid: p.eventoUid || _gerarUid('ev')
            };
            this.#incidentes.unshift(item);
            if (this.#incidentes.length > MAX_INCIDENTES) this.#incidentes.length = MAX_INCIDENTES;
            this.publicar('erros', item);
            this.publicar('health.relato', item);
            return { ok: true, moduloId: reg.id, circuitoAberto: reg.circuitoAberto, item };
        }

        registrarAbort(moduloId, motivo = '', detalhes = {}) {
            if (this._destruido) return { ok: false, motivo: 'supervisor_destruido' };
            const norm = _normalizarErro(motivo || detalhes, 'abort_modulo');
            const reg = this.#obterOuCriarModulo(moduloId);
            const agora = Date.now();
            reg.aborts++; reg.ultimoTs = agora; reg.ultimaMensagem = norm.mensagem; reg.status = 'alerta';
            const recup = Boolean(detalhes && detalhes.recuperado);
            const procRef = this.#processos.get(reg.id);
            if (procRef) {
                procRef.ativo = recup;
                procRef.status = recup ? 'recuperado' : 'fechado_indevidamente';
                procRef.ultimoTs = agora;
            }
            const item = { moduloId: reg.id, processoId: reg.id, codigo: norm.codigo, motivo: norm.mensagem, recuperado: recup, ts: agora };
            this.#aborts.unshift(item);
            if (this.#aborts.length > MAX_INCIDENTES) this.#aborts.length = MAX_INCIDENTES;
            this.publicar('watchdog.abort', item);
            return { ok: true, moduloId: reg.id };
        }

        registrarProcesso(id, meta = {}) {
            if (this._destruido) return false;
            const k = String(id || '').trim();
            if (!k) return false;
            const atual = _mapGetOrInsert(this.#processos, k, (key) => ({ id: key, nome: key, ativo: true, status: 'ativo', nuncaFechar: false, ultimoTs: Date.now() }));
            Object.assign(atual, meta, { id: k, ativo: true, status: 'ativo', ultimoTs: Date.now() });
            return true;
        }

        registrarEventoInterface(ev = {}) {
            if (this._destruido) return null;
            const agora = Date.now();
            this.#observadorInterface.ultimoHeartbeatTs = agora;
            const tabKey = String((ev && (ev.tabId || ev.abaId || ev.url)) || 'geral');
            this.#observadorInterface.abasObservadas[tabKey] = { ts: agora, tipo: String((ev && ev.tipo) || 'evento') };
            const chaves = Object.keys(this.#observadorInterface.abasObservadas);
            if (chaves.length > 50) delete this.#observadorInterface.abasObservadas[chaves[0]];
            return this.publicar('ui.evento', ev || {});
        }

        async executarSondagem(snapshotExterno = null) {
            if (this._destruido) return { ok: false, passivo: true, motivo: 'supervisor_destruido' };
            this.#totalCiclosAtivos++;
            if (snapshotExterno && typeof snapshotExterno === 'object') {
                Object.keys(snapshotExterno).forEach((k) => {
                    const reg = this.#obterOuCriarModulo(k);
                    const info = snapshotExterno[k];
                    reg.ultimoTs = Date.now();
                    if (info && typeof info === 'object') {
                        if (typeof info.funcional === 'boolean') reg.funcional = info.funcional;
                        if (typeof info.rodando === 'boolean') reg.rodando = info.rodando;
                        if (Number(info.ultimoTrabalhoTs || 0) > Number(reg.ultimoTrabalhoTs || 0)) reg.ultimoTrabalhoTs = Number(info.ultimoTrabalhoTs);
                        if (info.status) reg.status = String(info.status);
                        else if (reg.funcional && !reg.circuitoAberto) reg.status = 'saudavel';
                    }
                });
            }
            return this.obterResumo();
        }

        async executarCicloProcessos(callbacks = {}) {
            if (this._destruido) return { ok: false, passivo: true, processos: [], ts: Date.now() };
            this.#totalCiclosProcessos++;
            const cbs = (callbacks && typeof callbacks === 'object') ? callbacks : {};
            const rel = [];
            for (const [id, p] of Array.from(this.#processos.entries())) {
                if (this._destruido) break;
                let ok = true;
                try { if (typeof p.sonda === 'function') ok = Boolean(await p.sonda()); } catch (_) { ok = false; }
                if (this._destruido) break;
                const agora = Date.now();
                p.ativo = ok;
                p.status = ok ? 'ativo' : 'fechado_indevidamente';
                if (!ok && typeof cbs.aoDetectarTrava === 'function') {
                    try { cbs.aoDetectarTrava(Object.assign({ atrasoMs: Math.max(0, agora - Number(p.ultimoTs || agora)) }, p)); } catch (_) { }
                }
                p.ultimoTs = agora;
                if (!ok && typeof p.recuperar === 'function') {
                    const c = _obterCoordSup();
                    try {
                        const recOk = (c && typeof c.executarRecuperacaoCoordenada === 'function')
                            ? Boolean((await c.executarRecuperacaoCoordenada(id, { origem: 'supervisor', motivo: 'sonda_processo_falhou', fnExterna: p.recuperar })).ok)
                            : Boolean(await p.recuperar());
                        if (recOk) { p.ativo = true; p.status = 'recuperado'; this.#totalRecuperacoes++; }
                    } catch (_) { }
                    if (this._destruido) break;
                }
                rel.push({ id, nome: p.nome || id, ativo: p.ativo, status: p.status, nuncaFechar: Boolean(p.nuncaFechar), ts: p.ultimoTs });
            }
            return { ok: true, passivo: true, processos: rel, ts: Date.now() };
        }
        /* C1: Publica no formato oficial JUSGOV_OBSERVER:: (__jusgovObserver / __jusgovBatch) respeitando filtro por porta */
        publicar(topico, dados = {}) {
            if (this._destruido) return { ok: false, entregues: 0, seq: this.#seqMsg };
            const top = String(topico || 'evento');
            const seq = ++this.#seqMsg;
            const ts = Date.now();
            let entregues = 0;
            this.#portas.forEach((reg, pid) => {
                if (!reg || !reg.port || typeof reg.port.postMessage !== 'function') { this.#portas.delete(pid); return; }
                if (reg.topicos && !reg.topicos.has('*') && !reg.topicos.has(top)) return;
                const env = reg.batch
                    ? { __jusgovBatch: true, __jusgovObserver: true, tipo: 'SUPERVISOR_EVENTO', seq, ts, itens: [{ topico: top, ts, prioridade: 'P1', dados }] }
                    : { __jusgovObserver: true, tipo: 'SUPERVISOR_EVENTO', topico: top, seq, ts, dados };
                try { reg.port.postMessage(env); entregues++; }
                catch (_) { this.#portas.delete(pid); }
            });
            return { ok: true, entregues, seq };
        }

        /* Verifica se ha alguma porta conectada interessada no topico informado */
        possuiAssinantes(topico = '*') {
            if (this._destruido || this.#portas.size === 0) return false;
            const top = String(topico || '*');
            if (top === '*') return true;
            for (const reg of this.#portas.values()) {
                if (!reg || !reg.port) continue;
                if (!reg.topicos || reg.topicos.has('*') || reg.topicos.has(top)) return true;
            }
            return false;
        }

        conectarPorta(porta, perfil = 'studio', filtro = null) {
            if (this._destruido || !porta) return null;
            const portId = _gerarUid('prt');
            const topicos = (Array.isArray(filtro) && filtro.length > 0 && !filtro.includes('*')) ? new Set(filtro.map((t) => String(t))) : null;
            this.#portas.set(portId, { id: portId, port: porta, perfil: String(perfil || 'studio'), topicos, batch: false });
            try { if (porta.onDisconnect && typeof porta.onDisconnect.addListener === 'function') porta.onDisconnect.addListener(() => this.#portas.delete(portId)); } catch (_) { }
            return portId;
        }

        ativarModoBatchPorta(portId, ativo = true) {
            if (this._destruido) return false;
            const reg = this.#portas.get(String(portId || ''));
            if (!reg) return false;
            reg.batch = Boolean(ativo);
            return true;
        }

        atualizarTopicosPorta(portId, topicos = []) {
            if (this._destruido) return false;
            const reg = this.#portas.get(String(portId || ''));
            if (!reg) return false;
            reg.topicos = (Array.isArray(topicos) && topicos.length > 0 && !topicos.includes('*')) ? new Set(topicos.map((t) => String(t))) : null;
            return true;
        }

        registrarReceptor(moduloId, fn) {
            if (this._destruido || !moduloId || typeof fn !== 'function') return false;
            this.#receptores.set(String(moduloId).trim().toLowerCase(), fn);
            return true;
        }
        removerReceptor(moduloId) {
            if (!moduloId) return false;
            return this.#receptores.delete(String(moduloId).trim().toLowerCase());
        }
        obterMapaReceptores() { return this.#receptores; }
        obterUltimosAst() { return this.#ultimosAst; }

        /* C4: Roteamento real com ACK, eventoUid, eventHash, owner e suporte a confirmacao de repasse */
        enviarComunicacao(msg = {}) {
            if (this._destruido) return { ok: false, ackRecebimento: false, motivo: 'supervisor_destruido' };
            this.#totalComEnviadas++;
            const m = (msg && typeof msg === 'object') ? msg : {};
            const owner = String(m.owner || m.origem || 'desconhecido').trim() || 'desconhecido';
            const destino = String(m.destino || '*').trim().toLowerCase() || '*';
            const acao = String(m.acao || m.subacao || 'evento').trim();
            const payload = (m.payload && typeof m.payload === 'object') ? m.payload : m;
            const eventHash = String(m.eventHash || _hashFnv(`${owner}|${destino}|${acao}|${Date.now()}`));
            const eventoUid = String(m.eventoUid || `${_gerarUid('com')}_${eventHash}`);
            const dataMensagemIso = new Date().toISOString();
            let respRepasse = { ok: true, destino, acao };
            let promessaRepasse = null;
            try {
                if (destino === 'health_central' && acao === 'relato_passivo') {
                    this.registrarRelato(payload.moduloId || owner, payload);
                } else if (destino === 'watchdog_paralelo' && acao === 'registrar_fechamento_indevido') {
                    this.registrarAbort(payload.moduloId || owner, payload.motivo || payload.mensagem || acao, payload);
                } else {
                    const fnRec = this.#receptores.get(destino) || (destino === '*' ? null : this.#receptores.get('*'));
                    if (typeof fnRec === 'function') {
                        const rLoc = fnRec(Object.assign({ origem: owner, destino, acao, eventoUid, eventHash }, payload));
                        if (rLoc && typeof rLoc.then === 'function') {
                            promessaRepasse = rLoc.then((v) => ({ ok: true, resposta: v })).catch((e) => ({ ok: false, erro: String((e && e.message) || e) }));
                        } else {
                            respRepasse = { ok: true, resposta: rLoc };
                        }
                    }
                }
            } catch (eR) {
                respRepasse = { ok: false, erro: String((eR && eR.message) || eR) };
            }
            const pub = this.publicar(acao, Object.assign({ owner, origem: owner, destino, eventoUid, eventHash }, payload));
            if (m.solicitarConfirmacaoRepasse && !promessaRepasse) promessaRepasse = Promise.resolve(respRepasse);
            return { ok: true, ackRecebimento: true, deduplicado: false, eventoUid, eventHash, owner, dataMensagemIso, entregues: pub.entregues, seq: pub.seq, promessaRepasse };
        }

        /* C2: Publica compilacao no topico 'ast' e erros como incidentes sem poluir SLA/CSV de execucoes */
        publicarCompilacao(ctxId, res = {}) {
            if (this._destruido) return null;
            const id = String(ctxId || 'padrao');
            const payload = Object.assign({ contextoId: id, ts: Date.now() }, (res && typeof res === 'object') ? res : { resultado: res });
            this.#ultimosAst.set(id, payload);
            while (this.#ultimosAst.size > 40) { const k0 = this.#ultimosAst.keys().next().value; if (k0 === undefined) break; this.#ultimosAst.delete(k0); }
            this.publicar('ast', payload);
            if (Array.isArray(payload.erros)) {
                payload.erros.slice(0, 15).forEach((e) => {
                    this.registrarRelato('compilador_camada1', { origem: 'compilador_camada1', fase: (e && e.fase) || 'sintatico', severidade: 'erro', codigo: (e && e.codigo) || 'COMP_ERRO', mensagem: (e && e.mensagem) || String(e || ''), contextoId: id, linha: Number((e && e.linha) || 0), ehBugProprio: false });
                });
            }
            return payload;
        }

        registrarAlertaAutoCura(alerta = {}) { if (this._destruido) return null; this.#totalAlertasAutoCura++; return this.publicar('autocura', alerta); }
        registrarResultado(payload = {}) { if (this._destruido) return false; this.#resultados.unshift(Object.assign({ ts: Date.now() }, (payload && typeof payload === 'object') ? payload : { valor: payload })); if (this.#resultados.length > MAX_RESULTADOS) this.#resultados.length = MAX_RESULTADOS; return true; }
        exportarCsv() { const linhas = ['ts;contextoId;status;duracaoMs;detalhe']; this.#resultados.forEach((r) => linhas.push(`${r.ts || 0};${String(r.contextoId || '').replace(/;/g, ',')};${String(r.status || (r.ok !== false ? 'ok' : 'erro'))};${Number(r.duracaoMs || 0)};${String(r.erro || r.mensagem || '').replace(/[;\r\n]+/g, ' ')}`)); return linhas.join('\n'); }
        resetarCircuito(moduloId = '') { if (this._destruido) return false; if (moduloId) { const m = this.#modulos.get(String(moduloId)); if (m) { m.erros = 0; m.circuitoAberto = false; m.status = 'saudavel'; } return true; } this.#modulos.forEach((m) => { m.erros = 0; m.circuitoAberto = false; m.status = 'saudavel'; }); return true; }
        silenciar(cod, ativo = true) { if (this._destruido || !cod) return false; const k = String(cod); if (ativo === false) this.#silenciados.delete(k); else this.#silenciados.add(k); return true; }
        limparSilenciados() { if (this._destruido) return false; this.#silenciados.clear(); return true; }
        limparAborts() { if (this._destruido) return false; this.#aborts.length = 0; return true; }
        limparIncidentes() { if (this._destruido) return false; this.#incidentes.length = 0; return true; }
        podarMemoriaInterna(op = {}) {
            if (this._destruido) return { ok: false, removidos: 0, motivo: 'supervisor_destruido' };
            const agr = Boolean(op && op.agressivo);
            let rem = this.#purgarExpirados();
            if (agr) {
                rem += this.#incidentes.length + this.#aborts.length + this.#resultados.length + this.#ultimosAst.size;
                this.#incidentes.length = 0; this.#aborts.length = 0; this.#resultados.length = 0; this.#ultimosAst.clear();
            }
            return { ok: true, removidos: rem };
        }
        obterContagemCache() { return this.#incidentes.length + this.#aborts.length + this.#resultados.length; }
        definirSessoes(snap) {
            if (this._destruido) return false;
            const s = (snap && typeof snap === 'object') ? snap : {};
            const execArr = Array.isArray(s.executando) ? s.executando : [];
            const dormArr = Array.isArray(s.dormindo) ? s.dormindo : [];
            this.#sessoesSnapshot = Object.assign({ ts: Date.now() }, s, { executando: execArr, dormindo: dormArr, totalExecutando: execArr.length || Number(s.totalExecutando || 0), totalDormindo: dormArr.length || Number(s.totalDormindo || 0) });
            return this.#sessoesSnapshot;
        }
        #fmtTs(ts) { if (!ts) return 'agora'; const d = new Date(ts); const z = (n) => String(n).padStart(2, '0'); return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; }
        obterInventario(janelaIdleMs = 15000) {
            const agora = Date.now(), jan = Math.max(1000, Number(janelaIdleMs) || 15000);
            return Array.from(this.#modulos.values()).map((m) => {
                const ultTr = Number(m.ultimoTrabalhoTs || 0);
                const trabAtv = Boolean(m.funcional !== false && ultTr > 0 && (agora - ultTr) <= jan);
                return Object.assign({}, m, { grupo: m.grupo || _inferirGrupo(m.id), trabalhandoAtivo: trabAtv, emIdle: !trabAtv, totalBugsProprios: Number(m.erros || 0), totalErrosFuncionais: Number(m.totalErrosFuncionais || 0), ultimoTrabalhoFmt: ultTr > 0 ? this.#fmtTs(ultTr) : 'ocioso' });
            });
        }
        #purgarExpirados(agora = Date.now()) {
            const exp = (ts) => { const t = Number(ts || 0); if (!t) return true; if ((agora - t) > 300000) return true; if (t >= this.#iniciadoEm && (t - this.#iniciadoEm) <= 60000 && (agora - this.#iniciadoEm) > 60000) return true; return false; };
            let rem = 0;
            for (let i = this.#incidentes.length - 1; i >= 0; i--) { if (exp(this.#incidentes[i] && this.#incidentes[i].ts)) { this.#incidentes.splice(i, 1); rem++; } }
            for (let i = this.#aborts.length - 1; i >= 0; i--) { if (exp(this.#aborts[i] && this.#aborts[i].ts)) { this.#aborts.splice(i, 1); rem++; } }
            this.#modulos.forEach((m) => { if ((m.erros > 0 || m.circuitoAberto) && exp(m.ultimoTs)) { m.erros = 0; m.circuitoAberto = false; m.status = 'saudavel'; m.funcional = true; m.ultimaMensagem = ''; } });
            return rem;
        }
        /* C2: Resumo completo alinhado ao Studio, Opcoes, Ministatus e background.js */
        obterResumo(janelaIdleMs = 15000) {
            const agora = Date.now();
            this.#purgarExpirados(agora);
            const mods = this.obterInventario(janelaIdleMs);
            const comErro = mods.filter((m) => m.erros > 0 || m.circuitoAberto).length;
            const circAb = mods.filter((m) => m.circuitoAberto).map((m) => m.id);
            const trabalhandoAtivo = mods.filter((m) => m.trabalhandoAtivo).length;
            const emIdle = Math.max(0, mods.length - trabalhandoAtivo);
            const totRes = this.#resultados.length;
            const okRes = this.#resultados.filter((r) => r && r.ok !== false).length;
            const taxaOk = totRes > 0 ? Math.round((okRes / totRes) * 100) : 100;
            const durs = this.#resultados.map((r) => Number(r && r.duracaoMs)).filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
            const p50 = durs.length > 0 ? Math.round(durs[Math.floor((durs.length - 1) * 0.5)]) : 0;
            const p95 = durs.length > 0 ? Math.round(durs[Math.floor((durs.length - 1) * 0.95)]) : 0;
            const uiBridge = root && root.JusGovInstanciaKernelUiBridgeHost;
            const totalUis = (uiBridge && typeof uiBridge.obterResumo === 'function') ? Number(uiBridge.obterResumo().totalUisAbertas || 0) : 0;
            const contagemPorSeveridade = { emerg: 0, alert: 0, crit: 0, err: 0, warning: 0, notice: 0, info: 0, debug: 0 };
            this.#incidentes.forEach((it) => { const n = _normSev(it).nome; if (Object.prototype.hasOwnProperty.call(contagemPorSeveridade, n)) contagemPorSeveridade[n]++; });
            const procsArr = Array.from(this.#processos.values()).map((p) => ({
                id: p.id, nome: p.nome || p.id, ativo: Boolean(p.ativo), status: p.status || (p.ativo ? 'ativo' : 'fechado_indevidamente'),
                nuncaFechar: Boolean(p.nuncaFechar), silencioSeg: Math.max(0, Math.round((agora - Number(p.ultimoTs || agora)) / 1000)), ts: p.ultimoTs || agora
            }));
            const criticosCaidos = procsArr.filter((p) => !p.ativo).length;
            const estadoGeral = criticosCaidos > 0 ? 'alerta' : (comErro > 0 ? 'atencao' : 'saudavel');
            return {
                ok: true, passivo: true, estado: estadoGeral, uptimeMs: Math.max(0, agora - this.#iniciadoEm),
                totalModulos: mods.length, totalTrabalhandoAtivo: trabalhandoAtivo, totalEmIdle: emIdle, modulosComErro: comErro,
                totalIncidentes: this.#incidentes.length, totalAborts: this.#aborts.length, totalProcessos: procsArr.length,
                criticosCaidos, totalCiclos: this.#totalCiclosProcessos, totalRecuperacoes: this.#totalRecuperacoes,
                totalCiclosAtivos: this.#totalCiclosAtivos, totalRelatosPassivos: this.#totalRelatosPassivos, totalRecuperacoesWatchdog: this.#totalRecuperacoes,
                portasConectadas: this.#portas.size + totalUis,
                incidentesRecentes: this.#incidentes.slice(0, 40), errosRecentes: this.#incidentes.slice(0, 40),
                abortsRecentes: this.#aborts.slice(0, 20), fechamentosIndevidos: this.#aborts.slice(0, 20), totalFechamentosIndevidos: this.#aborts.length,
                processos: procsArr, observadorInterface: this.#observadorInterface,
                contagemPorSeveridade, codigosSilenciados: Array.from(this.#silenciados),
                sessoes: this.#sessoesSnapshot, estadoSessoes: this.#sessoesSnapshot,
                watchdog: { estadoGeral, totalAlvos: procsArr.length, totalAlvosSupervisionados: procsArr.length, alvosTravados: criticosCaidos },
                observer: { totalPortas: this.#portas.size + totalUis, consumidoresConectados: (this.#portas.size + totalUis) > 0, totalErrosEmBuffer: this.#incidentes.length, comunicacao: { totalEnviadas: this.#totalComEnviadas, lotes: this.#seqMsg, coalescidos: 0, deduplicadas: 0, avisosFila: 0 } },
                observabilidade: { taxaSucessoPct: taxaOk, totalExecucoes: totRes, latenciaP50Ms: p50, latenciaP95Ms: p95, p50Ms: p50, p95Ms: p95, circuitosAbertos: circAb, totalAlertasAutoCura: this.#totalAlertasAutoCura },
                ts: agora
            };
        }
        obterStatusPublicoErros() {
            this.#purgarExpirados();
            const listaErr = this.obterInventario().filter((m) => m.erros > 0 || m.circuitoAberto || m.funcional === false);
            const ult = this.#incidentes[0] || null;
            const modulosComErro = listaErr.map((m) => ({ id: m.id, nome: (this.#processos.get(m.id) && this.#processos.get(m.id).nome) || m.nome || m.id, funcional: m.funcional !== false, totalBugsProprios: m.erros, ultimoErroMsg: m.ultimaMensagem || 'Falha registrada', ultimoErroFmt: this.#fmtTs(m.ultimoTs) }));
            const ultErrFmt = ult ? this.#fmtTs(ult.ts) : (listaErr[0] ? this.#fmtTs(listaErr[0].ultimoTs) : 'sem erros');
            return { ok: true, haErrosAtivos: listaErr.length > 0, houveErros: this.#incidentes.length > 0, totalErrosAtivos: listaErr.length, totalErrosHistoricos: this.#incidentes.length, ultimoErroFmt: ultErrFmt, total: this.#incidentes.length, erros: this.#incidentes.slice(0, 30), modulosComErro, ts: Date.now() };
        }
        obterStatusPublicoModulos() {
            this.#purgarExpirados();
            const mods = this.obterInventario(), procs = Array.from(this.#processos.values());
            const idsM = new Set(mods.map((m) => m.id));
            const base = mods.concat(procs.filter((p) => p && !idsM.has(p.id)));
            const modulosNorm = base.map((x) => {
                const pRef = this.#processos.get(x.id);
                const statusProc = pRef ? String(pRef.status || '') : '';
                const saudavel = pRef ? Boolean(pRef.ativo) : (('funcional' in x) ? (x.funcional !== false && x.status !== 'degradado' && !x.circuitoAberto) : Boolean(x.ativo));
                const est = statusProc === 'recuperado' ? 'recuperado' : (x.circuitoAberto ? 'degradado' : (!saudavel ? 'inativo' : (x.rodando === false ? 'passivo' : 'ativo')));
                return { id: x.id, nome: (pRef && pRef.nome) || x.nome || x.id, ativo: saudavel, funcional: x.funcional !== false, rodando: Boolean(x.rodando ?? x.ativo), estado: est, ultimaMudancaFmt: this.#fmtTs(x.ultimoTs), ultimoTs: x.ultimoTs || Date.now() };
            });
            const ativos = modulosNorm.filter((m) => m.ativo).length;
            return { ok: true, ativos, totalModulos: modulosNorm.length, inativos: Math.max(0, modulosNorm.length - ativos), atualizadoEmFmt: this.#fmtTs(Date.now()), modulos: modulosNorm, processos: procs.map((p) => ({ id: p.id, nome: p.nome, ativo: p.ativo, ts: p.ultimoTs })), ts: Date.now() };
        }
    }

    function _obterCoordSup() { return (root && root.__JUSGOV_TRIADE_COORD__) || null; }
    return { AutomateSupervisor };
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126 / ENG-14) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_supervisor';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _pS = 0, _seqS = 0;
        const _hashEv = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _sSup = (ab, m, ctx) => {
            if (_pS >= 2) return null;
            _pS++;
            try {
                const msg = String((m && m.message) || m || (ab ? 'abort_supervisor' : 'erro_supervisor')).slice(0, 500);
                const codigo = ab ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO';
                const eventHash = _hashEv(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqS}_${eventHash}`;
                const sp = rootRes.JusGovInstanciaAutomateSupervisor;
                const pl = Object.assign({ ehBugProprio: true, codigo, mensagem: msg, eventoUid, eventHash, ts: Date.now() }, (ctx && typeof ctx === 'object') ? ctx : {});
                if (sp && sp.estaVivo && sp.estaVivo()) { ab ? sp.registrarAbort(MOD_ID, msg, pl) : sp.registrarRelato(MOD_ID, pl); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local' };
            } catch (_) { return null; } finally { _pS = Math.max(0, _pS - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-supervisor.js', reportarErro: (e, c) => _sSup(false, e, c), reportarAbort: (m, c) => _sSup(true, m, c) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));