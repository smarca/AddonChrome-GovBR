/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-supervisor-fachadas.js
- Hash: 07f2de60e0c28e5ec8f733443fbfae34
- Sign: 1fccc2b558789f3b2de4f12e78ed00aa8b53b553d603971bebd2d93fd14a35f4
- ============================================================================ */


/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-supervisor-fachadas.js
 * - Classes Exportadas: JusGovHealthCentral, JusGovWatchdogParalelo, JusGovAutomateWatchdog,
 *   JusGovAutomateBarramentoObserver, JusGovAutomateMonitorGlobal (e aliases JusGovKernel*).
 * - Responsabilidade: Fachadas públicas passivas (ENG-00 / ROOT-41) sobre JusGovAutomateSupervisor,
 *   com isolamento real para clones (registrarSingleton: false), contratos de comunicação,
 *   políticas, avisos de entrega, receptores e integração com a Tríade.
 * - Referências: ENG-00 (<= 500 L), ROOT-41, ADR-121, ADR-126, ADR-275.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const SupCls = root && root.JusGovAutomateSupervisor;
        if (!SupCls) return;
        const inst = root.JusGovInstanciaAutomateSupervisor || (root.JusGovInstanciaAutomateSupervisor = new SupCls());
        const exp = factory(root);
        if (!root.JusGovHealthCentral) root.JusGovKernelHealthCentral = root.JusGovHealthCentral = exp.criarFachadaHealth(inst);
        if (!root.JusGovWatchdogParalelo) root.JusGovKernelWatchdogParalelo = root.JusGovWatchdogParalelo = exp.criarFachadaWatchdogParalelo(inst);
        if (!root.JusGovAutomateWatchdog) root.JusGovKernelWatchdog = root.JusGovAutomateWatchdog = exp.criarFachadaWatchdog(inst);
        if (!root.JusGovAutomateBarramentoObserver) root.JusGovKernelBarramentoObserver = root.JusGovAutomateBarramentoObserver = exp.criarFachadaObserver(inst);
        if (!root.JusGovAutomateMonitorGlobal) root.JusGovKernelMonitorGlobal = root.JusGovAutomateMonitorGlobal = exp.criarFachadaMonitorGlobal(inst);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'SupervisorFachada'; } inicializar() { return true; } destruir() { return true; } };
    const AutomateSupervisor = root && root.JusGovAutomateSupervisor;
    function _inferirGrupo(idRaw) {
        const id = String(idRaw || '').toLowerCase();
        if (/^(?:monitor|observer|watchdog|health|kernel_supervisor|observador_|observabilidade_)/.test(id)) return 'Observadores';
        if (/^(?:kernel_|mod_kernel|comunicador|lib_|offscreen|central_mensagens)/.test(id)) return 'Infraestrutura';
        if (/^(?:interpretador_|pipe_|browser_hal|pipeline_|signals_|automatos_|replay_|barramento_|ponte_wit)/.test(id)) return 'Motores';
        return 'Módulos';
    }
    function _obterCoordSup() { return (root && root.__JUSGOV_TRIADE_COORD__) || null; }
    function _vincularCicloVidaFachada(inst, modId, globalKey, fnReat, regSing = true) {
        inst._destruido = false; inst._registrarSingleton = regSing !== false;
        const c = _obterCoordSup();
        if (inst._registrarSingleton && c && typeof c.registrarInstancia === 'function') c.registrarInstancia(modId, inst);
        inst.estaVivo = () => inst._destruido !== true;
        inst.tentarAutoRecuperacao = (motivo = 'auto_recuperacao_interna') => {
            try { inst._destruido = false; if (inst._registrarSingleton && globalKey && root && !root[globalKey]) root[globalKey] = inst; if (typeof fnReat === 'function') fnReat(inst, motivo); const c2 = _obterCoordSup(); if (inst._registrarSingleton && c2 && typeof c2.registrarInstancia === 'function') c2.registrarInstancia(modId, inst, { recuperado: true }); return inst.estaVivo(); } catch (_) { return false; }
        };
        inst.destruir = (opcoes = {}) => {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {}, intencional = Boolean(opts.intencional === true), motivo = String(opts.motivo || (intencional ? 'encerramento_intencional' : 'fechamento_inesperado')), c2 = _obterCoordSup();
            try {
                if (inst._registrarSingleton && c2 && typeof c2.notificarPreFechamento === 'function') c2.notificarPreFechamento(modId, { intencional, motivo, silencioso: Boolean(opts.silencioso) });
                inst._destruido = true;
                if (intencional && opts.encerrarSubmodulos === true) { ['watchdog', 'observer'].forEach((kSub) => { if (inst[kSub] && typeof inst[kSub].destruir === 'function') { try { inst[kSub].destruir({ intencional: true, silencioso: true, motivo }); } catch (_) { } } }); }
                if (globalKey && root && root[globalKey] === inst) root[globalKey] = null;
                if (inst._registrarSingleton && c2 && typeof c2.desregistrarInstancia === 'function') c2.desregistrarInstancia(modId, inst);
                if (inst._registrarSingleton && !intencional && opts.autoRecuperar !== false && c2 && typeof c2.executarRecuperacaoCoordenada === 'function') { c2.executarRecuperacaoCoordenada(modId, { origem: `auto_recuperacao_${modId}`, motivo, fnInterna: () => inst.tentarAutoRecuperacao(motivo) }).catch(() => { }); }
                return true;
            } catch (errD) { if (inst._registrarSingleton && c2 && typeof c2.registrarFalhaFechamento === 'function') c2.registrarFalhaFechamento(modId, errD); return false; }
        };
    }

    /* Seleciona instancia isolada para clones (registrarSingleton:false) ou supervisor compartilhado */
    function _resolverSup(supPadrao, op = {}) {
        if (op && op._sup) return op._sup;
        if (op && op.observer && op.observer._sup) return op.observer._sup;
        if (op && op.monitorGlobal && op.monitorGlobal._sup) return op.monitorGlobal._sup;
        if (op && op.registrarSingleton === false) return new AutomateSupervisor();
        return supPadrao;
    }

    function criarFachadaObserver(sup) {
        return class JusGovAutomateBarramentoObserver extends BasePai {
            static get NULL_OBJECT() { return Object.freeze({ estaVivo: () => false, publicar: () => 0, registrarPorta: () => null, conectarPorta: () => null, conectarConsumidorPorta: () => null, possuiAssinantes: () => false, registrarReceptor: () => false, registrarReceptorModulo: () => false, removerReceptorModulo: () => false, negociarPoliticaComunicacao: () => ({ ok: false }), consultarAvisoEntrega: () => ({ ok: false, encontrado: false, obsoleto: true }), enviarComunicacao: () => ({ ok: false, ackRecebimento: false }), podarMemoriaInterna: () => ({ ok: true, removidos: 0 }), limparFila: () => true, obterEstatisticasConexoes: () => ({ totalPortas: 0 }), destruir: () => true }); }
            constructor(op = {}) {
                super('ObserverFachadaPassiva');
                this._sup = _resolverSup(sup, op);
                this._politicas = new Map();
                this._uidsComunicacao = new Map();
                this._avisosEntrega = new Map();
                this._statsCom = { enviadas: 0, deduplicadas: 0, consultasPassivas: 0 };
                this._receptoresModulos = this._sup.obterMapaReceptores();
                _vincularCicloVidaFachada(this, 'observer_barramento', null, (selfObs) => {
                    if (!selfObs._registrarSingleton) return;
                    const m = root && root.JusGovInstanciaMonitorAutomateGlobal;
                    if (m && m._destruido !== true) { m.observer = selfObs; if (m.watchdog && typeof m.watchdog.definirObserver === 'function') m.watchdog.definirObserver(selfObs); }
                }, op.registrarSingleton !== false);
                this._ouvintesTopico = new Map();
                const _destOrig = this.destruir;
                this.destruir = (o = {}) => { this._uidsComunicacao.clear(); this._avisosEntrega.clear(); this._politicas.clear(); this._ouvintesTopico.clear(); return _destOrig.call(this, o); };
            }
            async inicializar() { this._destruido = false; return true; }
            assinar(topico, fn) {
                if (this._destruido || typeof fn !== 'function') return () => false;
                const k = String(topico || '*').trim() || '*';
                if (!this._ouvintesTopico.has(k)) this._ouvintesTopico.set(k, new Set());
                this._ouvintesTopico.get(k).add(fn);
                return () => { const s = this._ouvintesTopico.get(k); return s ? s.delete(fn) : false; };
            }
            _registrarPonteObs(acao, msg = {}, canal = 'Observer · Memória') { const com = root && root.JusGovComunicador; if (com && typeof com.registrarTrafegoPonte === 'function') com.registrarTrafegoPonte({ owner: (msg && (msg.owner || msg.origem)) || 'observer', destino: (msg && (msg.destinoFinal || msg.destino)) || '', destinos: msg && msg.destinos, acao: String(acao || (msg && msg.acao) || 'evento'), canal, prioridade: msg && msg.prioridade, tipo: msg && (msg.tipoTrafego || msg.tipo), eventoUid: msg && msg.eventoUid, monitorInterno: Boolean(msg && msg._monitorInterno === true), modoPainel: (msg && msg._modoPainel) || '' }); }
            negociarPoliticaComunicacao(modId, cfg = {}) {
                if (this._destruido) return { ok: false, motivo: 'observer_destruido' };
                const k = String(modId || '').trim().toLowerCase();
                if (!k) return { ok: false, motivo: 'modulo_invalido' };
                const c = (cfg && typeof cfg === 'object') ? cfg : {};
                const pol = { moduloId: k, modoAvisoEntrega: c.modoAvisoEntrega === 'ativo' ? 'ativo' : 'passivo', ttlAvisoMs: Math.max(1000, Math.min(120000, Number(c.ttlAvisoMs || 30000))), maxFilaAvisos: Math.max(1, Math.min(100, Number(c.maxFilaAvisos || 50))) };
                this._politicas.set(k, pol);
                return { ok: true, politicaNegociada: pol };
            }
            consultarAvisoEntrega(uid) {
                if (this._destruido) return { ok: false, encontrado: false, obsoleto: true, erro: 'observer_destruido' };
                this._statsCom.consultasPassivas++;
                const k = String(uid || '').trim();
                const av = k ? this._avisosEntrega.get(k) : null;
                return av ? { ok: true, encontrado: true, aviso: av } : { ok: true, encontrado: false, aviso: null };
            }
            registrarReceptor(modId, fn) { return this._destruido ? false : this._sup.registrarReceptor(modId, fn); }
            registrarReceptorModulo(modId, fn) { return this.registrarReceptor(modId, fn); }
            removerReceptorModulo(modId) { return this._sup.removerReceptor(modId); }
            enviarComunicacao(msg = {}) {
                if (this._destruido) return { ok: false, ackRecebimento: false, motivo: 'observer_destruido' };
                const m = (msg && typeof msg === 'object') ? msg : {};
                const uid = String(m.eventoUid || '').trim();
                if (uid && this._uidsComunicacao.has(uid)) {
                    this._statsCom.deduplicadas++;
                    return { ok: true, ackRecebimento: true, deduplicado: true, eventoUid: uid, owner: String(m.owner || m.origem || 'desconhecido') };
                }
                this._registrarPonteObs(m.acao || 'comunicacao', m, 'Observer · Memória');
                const res = this._sup.enviarComunicacao(m);
                this._statsCom.enviadas++;
                const uidFinal = (res && res.eventoUid) || uid;
                if (uidFinal) {
                    this._uidsComunicacao.set(uidFinal, Date.now());
                    while (this._uidsComunicacao.size > 500) { const k0 = this._uidsComunicacao.keys().next().value; if (k0 === undefined) break; this._uidsComunicacao.delete(k0); }
                    this._avisosEntrega.set(uidFinal, { eventoUid: uidFinal, owner: res.owner, destino: String(m.destino || '*'), acao: String(m.acao || 'evento'), ts: Date.now() });
                    while (this._avisosEntrega.size > 200) { const kA = this._avisosEntrega.keys().next().value; if (kA === undefined) break; this._avisosEntrega.delete(kA); }
                }
                return res;
            }
            enviarComPrioridade(msg = {}) { return this._destruido ? Promise.resolve({ ok: false, ackRecebimento: false, motivo: 'observer_destruido' }) : Promise.resolve(this.enviarComunicacao(msg)); }
            publicar(topico, dados) {
                if (this._destruido) return 0;
                const top = String(topico || 'evento');
                const d = (dados && typeof dados === 'object') ? dados : {};
                this._registrarPonteObs(`OBSERVER:${top}`, Object.assign({ origem: d.origem || 'observer', destino: d.destino || 'monitor' }, d), 'Observer · Pub/Sub');
                [top, '*'].forEach((k) => { const s = this._ouvintesTopico.get(k); if (s) s.forEach((fn) => { try { fn(dados, top); } catch (_) { } }); });
                return this._sup.publicar(top, dados);
            }
            conectarConsumidorPorta(p, perfil = 'studio', filtro = null) { return this._destruido ? null : this._sup.conectarPorta(p, perfil, filtro); }
            registrarPorta(p, perfil = 'studio', filtro = null) { return this.conectarConsumidorPorta(p, perfil, filtro); }
            conectarPorta(p, perfil = 'studio', filtro = null) { return this.conectarConsumidorPorta(p, perfil, filtro); }
            possuiAssinantes(topico = '*') {
                if (this._destruido) return false;
                const top = String(topico || '*');
                const ouv = this._ouvintesTopico && (this._ouvintesTopico.get(top) || this._ouvintesTopico.get('*'));
                if (ouv && ouv.size > 0) return true;
                return Boolean(this._sup && typeof this._sup.possuiAssinantes === 'function' && this._sup.possuiAssinantes(top));
            }
            limparFila() { return this._destruido ? false : this._sup.limparIncidentes(); }
            atualizarTopicosPorta(pid, topicos) { return this._destruido ? false : this._sup.atualizarTopicosPorta(pid, topicos); }
            ativarModoBatchPorta(pid, ativo = true) { return this._destruido ? false : this._sup.ativarModoBatchPorta(pid, ativo); }
            podarMemoriaInterna(op = {}) {
                if (this._destruido) return { ok: false, removidos: 0 };
                let rem = 0; const lim = (op && op.agressivo) ? 0 : 150;
                while (this._uidsComunicacao.size > lim) { const k0 = this._uidsComunicacao.keys().next().value; if (k0 === undefined) break; this._uidsComunicacao.delete(k0); rem++; }
                while (this._avisosEntrega.size > lim) { const k1 = this._avisosEntrega.keys().next().value; if (k1 === undefined) break; this._avisosEntrega.delete(k1); rem++; }
                const rSup = this._sup.podarMemoriaInterna(op);
                return { ok: true, removidos: rem + Number((rSup && rSup.removidos) || 0) };
            }
            obterContagemCache() { return this._uidsComunicacao.size + this._avisosEntrega.size + this._sup.obterContagemCache(); }
            obterEstatisticasConexoes() { const r = this._sup.obterResumo(); return Object.assign({ ok: !this._destruido, passivo: true, portas: r.portasConectadas, totalMensagens: r.totalIncidentes }, r.observer || {}); }
            obterResumoSaude() { return this._sup.obterResumo(); }
        };
    }

    function criarFachadaHealth(sup) {
        return class JusGovHealthCentral extends BasePai {
            static get NULL_OBJECT() { return Object.freeze({ estaVivo: () => false, receberRelatoPassivo: () => null, executarSondagemParalela: async () => ({ ok: false }), executarSondaAtivaTriade: async () => ({ ok: false }), obterCatalogoModulos: () => [], registrarCatalogoModulos: () => 0, obterInventarioModulos: () => [], obterResumo: () => ({ ok: false }), obterStatusPublicoErros: () => ({ ok: false, haErrosAtivos: false, totalErrosAtivos: 0, modulosComErro: [] }), podarMemoriaInterna: () => ({ ok: true, removidos: 0 }), destruir: () => true }); }
            constructor(op = {}) {
                super('HealthFachadaPassiva');
                this._sup = _resolverSup(sup, op);
                this._deps = (op && typeof op === 'object') ? Object.assign({}, op) : {};
                this._catalogo = new Map();
                this._cacheStatusPubErr = null;
                this._triade = { self: 'health', prioridade: 1, modo: 'ativo+passivo', pares: { watchdog: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0 }, comunicador: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0 } } };
                if (op && op.observer && typeof op.observer.registrarReceptorModulo === 'function') {
                    op.observer.registrarReceptorModulo('health_central', (ev) => { if (!this._destruido && ev) this.receberRelatoPassivo(ev.moduloId || ev.origem || 'observer', ev); });
                }
                _vincularCicloVidaFachada(this, 'health_central', 'JusGovInstanciaHealthCentral', null, op.registrarSingleton !== false);
                const _destOrig = this.destruir;
                this.destruir = (o = {}) => {
                    this._cacheStatusPubErr = null;
                    if (this._deps && this._deps.observer && typeof this._deps.observer.removerReceptorModulo === 'function') this._deps.observer.removerReceptorModulo('health_central');
                    return _destOrig.call(this, o);
                };
            }
            async inicializar() { this._destruido = false; return true; }
            vincularDependencias(deps = {}) { if (this._destruido) return false; if (deps && typeof deps === 'object') Object.assign(this._deps, deps); const c = _obterCoordSup(); if (this._registrarSingleton && c && typeof c.registrarRecuperadorExterno === 'function') [['watchdog_primario', 'recuperarWatchdogPrimario'], ['watchdog_paralelo', 'recuperarWatchdogParalelo'], ['monitor_global', 'recuperarMonitorGlobal'], ['observer_barramento', 'recuperarObserver']].forEach(([id, k]) => { if (typeof this._deps[k] === 'function') c.registrarRecuperadorExterno(id, this._deps[k]); }); return true; }
            registrarCatalogoModulos(lista = []) { if (this._destruido || !Array.isArray(lista)) return 0; let n = 0; lista.forEach((m) => { if (m && m.id) { this._catalogo.set(String(m.id), Object.assign({ grupo: _inferirGrupo(m.id) }, m)); n++; } }); return n; }
            obterCatalogoModulos() { return Array.from(this._catalogo.values()); }
            receberSinalTriade(origem, payload = {}) { if (this._destruido) return { ok: false, self: 'health', prioridade: 1, motivo: 'health_destruido' }; const k = String(origem || '').toLowerCase(); if (this._triade.pares[k]) { this._triade.pares[k].ultimoPassivoTs = Date.now(); this._triade.pares[k].ok = payload.ok !== false; } return { ok: true, self: 'health', prioridade: 1 }; }
            obterStatusTriade() { return this._triade; }
            receberRelatoPassivo(modId, payload) { if (this._destruido) return null; this._cacheStatusPubErr = null; return this._sup.registrarRelato(modId, payload); }
            registrarSondaAtiva(id, fn) { return Boolean(!this._destruido && id && typeof fn === 'function'); }
            async executarSondaAtivaTriade() { if (this._destruido) return { ok: false, motivo: 'health_destruido' }; return { ok: true, passivo: true, triade: this._triade, ts: Date.now() }; }
            async executarSondagemParalela(snap) { if (this._destruido) return { ok: false, motivo: 'health_destruido' }; const c = _obterCoordSup(); if (this._registrarSingleton && c && typeof c.verificarDisponibilidadeRedundante === 'function') await c.verificarDisponibilidadeRedundante(['watchdog_primario', 'watchdog_paralelo', 'monitor_global', 'observer_barramento', 'comunicador']); if (this._destruido) return { ok: false, motivo: 'health_destruido' }; return await this._sup.executarSondagem(snap); }
            podarMemoriaInterna(op = {}) { this._cacheStatusPubErr = null; return this._destruido ? { ok: false, removidos: 0 } : this._sup.podarMemoriaInterna(op); }
            obterInventarioModulos(janMs) { return this._sup.obterInventario(janMs); }
            obterResumo(janMs) { return this._sup.obterResumo(janMs); }
            obterStatusPublicoErros() { const r = this._sup.obterStatusPublicoErros(); r.triade = this._triade; this._cacheStatusPubErr = r; return r; }
        };
    }

    function criarFachadaWatchdogParalelo(sup) {
        return class JusGovWatchdogParalelo extends BasePai {
            static get NULL_OBJECT() { return Object.freeze({ estaVivo: () => false, registrarProcessoCritico: () => false, executarCicloParalelo: async () => ({ ok: false }), receberSinalTriade: () => ({ ok: false }), obterStatusPublicoModulos: () => ({ ok: false, ativos: 0, totalModulos: 0, inativos: 0, modulos: [] }), podarMemoriaInterna: () => ({ ok: true, removidos: 0 }), obterResumo: () => ({ ok: false }), destruir: () => true }); }
            constructor(op = {}) {
                super('WatchdogParaleloFachadaPassiva');
                this._sup = _resolverSup(sup, op);
                this._ultimoCicloTs = 0;
                this._ultimoRelatorioCiclo = null;
                this._monitorGlobal = (op && op.monitorGlobal) || null;
                this._observer = (op && op.observer) || null;
                this._triade = { self: 'watchdog', prioridade: 1, modo: 'ativo+passivo', pares: { health: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0 }, comunicador: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0 } } };
                if (this._observer && typeof this._observer.registrarReceptorModulo === 'function') {
                    this._observer.registrarReceptorModulo('watchdog_paralelo', (ev) => { if (!this._destruido && ev) this.registrarFechamentoIndevido(ev.moduloId || ev.origem || 'observer', ev.motivo || ev.mensagem || 'abort', ev); });
                }
                _vincularCicloVidaFachada(this, 'watchdog_paralelo', 'JusGovInstanciaWatchdogParalelo', null, op.registrarSingleton !== false);
                const _destOrig = this.destruir;
                this.destruir = (o = {}) => {
                    this._ultimoRelatorioCiclo = null;
                    this._ultimoCicloTs = 0;
                    if (this._observer && typeof this._observer.removerReceptorModulo === 'function') this._observer.removerReceptorModulo('watchdog_paralelo');
                    return _destOrig.call(this, o);
                };
            }
            async inicializar() { this._destruido = false; return true; }
            vincularMonitorGlobal(mon) { if (this._destruido) return false; if (mon) this._monitorGlobal = mon; return true; }
            receberSinalTriade(origem, payload = {}) { if (this._destruido) return { ok: false, self: 'watchdog', prioridade: 1, motivo: 'watchdog_destruido' }; const k = String(origem || '').toLowerCase(); if (this._triade.pares[k]) { this._triade.pares[k].ultimoPassivoTs = Date.now(); this._triade.pares[k].ok = payload.ok !== false; } return { ok: true, self: 'watchdog', prioridade: 1 }; }
            obterStatusTriade() { return this._triade; }
            async executarSondaAtivaTriade() { if (this._destruido) return { ok: false, motivo: 'watchdog_destruido' }; return { ok: true, passivo: true, triade: this._triade, ts: Date.now() }; }
            registrarProcessoCritico(id, cfg) { if (this._destruido) return false; const c = _obterCoordSup(); if (this._registrarSingleton && c && cfg && typeof cfg === 'object' && cfg.nuncaFechar && typeof cfg.recuperar === 'function') { if (typeof cfg.sonda === 'function') c.registrarSondaExterna(id, cfg.sonda); c.registrarRecuperadorExterno(id, cfg.recuperar); } return this._sup.registrarProcesso(id, cfg); }
            alimentarProcesso(id, cfg) { return this._destruido ? false : this._sup.registrarProcesso(id, cfg); }
            registrarFechamentoIndevido(modId, mot, det) { return this._destruido ? null : this._sup.registrarAbort(modId, mot, det); }
            receberEventoObservadorInterface(ev) { return this._destruido ? null : this._sup.registrarEventoInterface(ev); }
            async executarCicloParalelo(cbs) { if (this._destruido) return { ok: false, motivo: 'watchdog_destruido' }; const c = _obterCoordSup(); const r = await this._sup.executarCicloProcessos(cbs); if (this._registrarSingleton && c && typeof c.verificarDisponibilidadeRedundante === 'function') await c.verificarDisponibilidadeRedundante(); if (!this._destruido) { this._ultimoCicloTs = Date.now(); this._ultimoRelatorioCiclo = r; } return r; }
            podarMemoriaInterna(op = {}) { return this._destruido ? { ok: false, removidos: 0 } : this._sup.podarMemoriaInterna(op); }
            limparLogsIndevidos() { return this._destruido ? false : this._sup.limparAborts(); }
            obterResumo() { return this._sup.obterResumo(); }
            obterStatusPublicoModulos() { const r = this._sup.obterStatusPublicoModulos(); r.triade = this._triade; return r; }
        };
    }

    function criarFachadaWatchdog(sup) {
        return class JusGovAutomateWatchdog extends BasePai {
            static get NULL_OBJECT() { return Object.freeze({ estaVivo: () => false, definirObserver: () => false, alimentar: () => false, removerAlvo: () => false, verificarVivacidade: async () => ({ ok: false, estadoGeral: 'inativo' }), obterResumoSaude: () => ({ estadoGeral: 'inativo' }), destruir: () => true }); }
            constructor(op = {}) {
                super('WatchdogFachadaPassiva');
                this._sup = _resolverSup(sup, op);
                this._observer = (op && op.observer) || null;
                this._ultimoTickTs = 0;
                _vincularCicloVidaFachada(this, 'watchdog_primario', null, (selfWd) => {
                    if (!selfWd._registrarSingleton) return;
                    const m = root && root.JusGovInstanciaMonitorAutomateGlobal;
                    if (m && m._destruido !== true) m.watchdog = selfWd;
                }, op.registrarSingleton !== false);
                const _destOrig = this.destruir;
                this.destruir = (o = {}) => { this._ultimoTickTs = 0; return _destOrig.call(this, o); };
            }
            async inicializar() { this._destruido = false; return true; }
            definirObserver(obs) { if (this._destruido) return false; this._observer = obs || null; return true; }
            async hidratarDeSessao() { return !this._destruido; }
            alimentar(id, meta = {}) { if (this._destruido) return false; this._ultimoTickTs = Date.now(); return this._sup.registrarProcesso(id || 'worker', Object.assign({ ativo: true }, meta || {})); }
            removerAlvo() { return !this._destruido; }
            async verificarVivacidade(cbs) { return this._destruido ? { ok: false, estadoGeral: 'inativo', incidentesRecentes: [] } : this._sup.executarCicloProcessos(cbs); }
            registrarHeartbeat(id) { return this.alimentar(id, { ativo: true }); }
            obterResumoSaude() { return this._sup.obterResumo().watchdog; }
            obterResumo() { return this._sup.obterResumo(); }
        };
    }

    function criarFachadaMonitorGlobal(sup) {
        const obterObsCls = () => (root && typeof root.JusGovAutomateBarramentoObserver === 'function') ? root.JusGovAutomateBarramentoObserver : criarFachadaObserver(sup);
        const obterWdtCls = () => (root && typeof root.JusGovAutomateWatchdog === 'function') ? root.JusGovAutomateWatchdog : criarFachadaWatchdog(sup);
        return class JusGovAutomateMonitorGlobal extends BasePai {
            static get NULL_OBJECT() { return Object.freeze({ estaVivo: () => false, registrarDiagnostico: () => null, publicarEstadoSessoes: () => null, obterResumoSaude: () => ({ ok: false }), destruir: () => true }); }
            constructor(op = {}) {
                super('MonitorGlobalFachadaPassiva');
                this._sup = _resolverSup(sup, op);
                const rs = op.registrarSingleton !== false;
                const ObsC = obterObsCls(), WdtC = obterWdtCls();
                this.observer = (op && op.observer) ? op.observer : new ObsC({ registrarSingleton: rs, _sup: this._sup });
                this.watchdog = (op && op.watchdog) ? op.watchdog : new WdtC({ registrarSingleton: rs, _sup: this._sup });
                if (typeof this.watchdog.definirObserver === 'function') this.watchdog.definirObserver(this.observer);
                this.observabilidade = { registrarSpan: () => true, obterResumo: () => this._sup.obterResumo().observabilidade };
                this._ultimaAssinaturaEstado = '';
                this._ultimoAstPorContexto = this._sup.obterUltimosAst();
                _vincularCicloVidaFachada(this, 'monitor_global', 'JusGovInstanciaMonitorAutomateGlobal', (selfMon) => selfMon.garantirSubmodulosVivos(), rs);
                const _destOrig = this.destruir;
                this.destruir = (o = {}) => { this._ultimaAssinaturaEstado = ''; return _destOrig.call(this, o); };
            }
            garantirSubmodulosVivos() { const rs = this._registrarSingleton !== false; if (!this.observer || this.observer._destruido) { const ObsC = obterObsCls(); this.observer = new ObsC({ registrarSingleton: rs, _sup: this._sup }); } if (!this.watchdog || this.watchdog._destruido) { const WdtC = obterWdtCls(); this.watchdog = new WdtC({ registrarSingleton: rs, _sup: this._sup }); } if (typeof this.watchdog.definirObserver === 'function') this.watchdog.definirObserver(this.observer); return Boolean(this.observer && this.watchdog); }
            async inicializar() { this._destruido = false; this.garantirSubmodulosVivos(); return true; }
            definirProvedorObservabilidade(p) { if (this._destruido) return false; if (p) this.observabilidade = p; return true; }
            registrarCatalogoModulos(lista = []) { return this._destruido ? 0 : (Array.isArray(lista) ? lista.length : 0); }
            publicarTelemetriaSeAssinado(dados) { if (this._destruido) return false; return Boolean(this.observer && typeof this.observer.publicar === 'function' && this.observer.publicar('telemetria', dados || {})); }
            enviarComunicacao(m) { return this._destruido ? { ok: false, ackRecebimento: false, motivo: 'monitor_destruido' } : this.observer.enviarComunicacao(m); }
            enviarComPrioridade(m) { return this._destruido ? Promise.resolve({ ok: false, ackRecebimento: false, motivo: 'monitor_destruido' }) : this.observer.enviarComPrioridade(m); }
            conectarConsumidorPorta(p, perfil = 'studio', filtro = null) { return this._destruido ? null : this.observer.conectarConsumidorPorta(p, perfil, filtro); }
            executarCicloWatchdog(cbs) { return this._destruido ? Promise.resolve(null) : this._sup.executarCicloProcessos(cbs); }
            obterInventarioModulosOnline(janMs) { return this._sup.obterInventario(janMs); }
            obterResumoSaude(janMs) { return this._sup.obterResumo(janMs); }
            publicarEstadoSessoes(s, op = {}) {
                if (this._destruido) return null;
                const snap = this._sup.definirSessoes(s);
                if (op && op.emitirObserver === false) return snap;
                const sig = JSON.stringify({ e: snap.executando, d: snap.dormindo });
                if (sig !== this._ultimaAssinaturaEstado) {
                    this._ultimaAssinaturaEstado = sig;
                    if (this.observer && typeof this.observer.publicar === 'function') this.observer.publicar('estado', snap);
                    else this._sup.publicar('estado', snap);
                }
                return snap;
            }
            publicarResultadoCompilacao(ctxId, res) { return this._destruido ? null : this._sup.publicarCompilacao(ctxId, res); }
            registrarResultadoExecucao(r) { return this._destruido ? false : this._sup.registrarResultado(r); }
            registrarDiagnostico(d) {
                if (this._destruido) return null;
                const r = this._sup.registrarRelato((d && (d.moduloId || d.origem)) || 'diagnostico', d);
                return (r && r.item) ? Object.assign({ ok: true }, r.item, { circuitoAberto: r.circuitoAberto }) : r;
            }
            registrarAlertaAutoCura(a) { return this._destruido ? null : this._sup.registrarAlertaAutoCura(a); }
            registrarHeartbeatWorker(id, m) { return this._destruido ? false : this._sup.registrarProcesso(id || 'worker', m || {}); }
            encerrarSupervisaoWorker(id) { return this._destruido ? null : this._sup.publicar('worker.fim', { id }); }
            exportarResultadosCsv() { return this._sup.exportarCsv(); }
            resetarCircuitBreaker(id) { return this._destruido ? false : this._sup.resetarCircuito(id); }
            silenciarCodigo(c, ativo = true) { return this._destruido ? false : this._sup.silenciar(c, ativo); }
            limparSilenciados() { return this._destruido ? false : this._sup.limparSilenciados(); }
            limparFila() { return this._destruido ? false : this._sup.limparIncidentes(); }
        };
    }
    return { criarFachadaHealth, criarFachadaWatchdogParalelo, criarFachadaWatchdog, criarFachadaObserver, criarFachadaMonitorGlobal };
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126 / ENG-14) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_supervisor_fachadas';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _pS = 0, _seqS = 0;
        const _hashEv = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _sFac = (ab, m, ctx) => {
            if (_pS >= 2) return null;
            _pS++;
            try {
                const msg = String((m && m.message) || m || (ab ? 'abort_fachadas' : 'erro_fachadas')).slice(0, 500);
                const codigo = ab ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO';
                const eventHash = _hashEv(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqS}_${eventHash}`;
                const sp = rootRes.JusGovInstanciaAutomateSupervisor;
                const pl = Object.assign({ ehBugProprio: true, codigo, mensagem: msg, eventoUid, eventHash, ts: Date.now() }, (ctx && typeof ctx === 'object') ? ctx : {});
                if (sp && sp.estaVivo && sp.estaVivo()) { ab ? sp.registrarAbort(MOD_ID, msg, pl) : sp.registrarRelato(MOD_ID, pl); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local' };
            } catch (_) { return null; } finally { _pS = Math.max(0, _pS - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-supervisor-fachadas.js', reportarErro: (e, c) => _sFac(false, e, c), reportarAbort: (m, c) => _sFac(true, m, c) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));